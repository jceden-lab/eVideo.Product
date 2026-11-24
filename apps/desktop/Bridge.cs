using System;
using System.IO;
using System.Text;
using System.Net;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Diagnostics;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Threading.Tasks;

namespace EVideo {
[DataContract] internal sealed class BootInfo {
 [DataMember] public int v {get;set;}[DataMember] public int pid {get;set;}[DataMember] public int port {get;set;}[DataMember] public string instance {get;set;}
}
[DataContract] internal sealed class RuntimeState { [DataMember] public string state {get;set;}[DataMember] public string instance {get;set;} }
[DataContract] internal sealed class Envelope { [DataMember] public int v {get;set;}[DataMember] public bool ok {get;set;}[DataMember] public string code {get;set;}[DataMember] public RuntimeState data {get;set;} }
internal sealed class BridgeFailure:Exception {internal BridgeFailure(string code):base(code){} }
internal static class Wire {
 internal static T Read<T>(string s){if(s==null || s.Length>8192)throw new BridgeFailure("PROTOCOL_ERROR");
   try{using(var m=new MemoryStream(Encoding.UTF8.GetBytes(s)))return (T)new DataContractJsonSerializer(typeof(T)).ReadObject(m);}catch{throw new BridgeFailure("PROTOCOL_ERROR");}}
 internal static string Secret(){var b=new byte[32];using(var rng=RandomNumberGenerator.Create())rng.GetBytes(b);return Convert.ToBase64String(b);}
}
// Fixed capability surface. No URL, verb, raw path, headers or token exposed to the form.
internal interface IDesktopBridge {Task<RuntimeState> Health();Task<RuntimeState> Diagnostics();}
internal sealed class LocalClient:IDesktopBridge,IDisposable {
 readonly HttpClient client;readonly string session,csrf,id;
 internal LocalClient(int port,string session,string csrf,string id,int timeoutMs=1800){
   if(port<1 || port>65535)throw new BridgeFailure("PROTOCOL_ERROR");this.session=session;this.csrf=csrf;this.id=id;
   client=new HttpClient(new HttpClientHandler{UseProxy=false,UseCookies=false,AllowAutoRedirect=false,UseDefaultCredentials=false});
   client.BaseAddress=new Uri("http://127.0.0.1:"+port+"/"); client.Timeout=TimeSpan.FromMilliseconds(timeoutMs);client.MaxResponseContentBufferSize=8192;
 }
 async Task<RuntimeState> Send(string route,bool change){using(var req=new HttpRequestMessage(change?HttpMethod.Post:HttpMethod.Get,route)){
   req.Headers.Authorization=new AuthenticationHeaderValue("Bearer",session);req.Headers.Add("Origin","evideo://desktop"); if(change){req.Headers.Add("X-eVideo-CSRF",csrf);req.Content=new ByteArrayContent(new byte[0]);}
   try{using(var res=await client.SendAsync(req).ConfigureAwait(false)){
     if(!res.IsSuccessStatusCode)throw new BridgeFailure(res.StatusCode==HttpStatusCode.Forbidden||res.StatusCode==HttpStatusCode.Unauthorized?"DENIED":"RUNTIME_ERROR");
     var obj=Wire.Read<Envelope>(await res.Content.ReadAsStringAsync().ConfigureAwait(false));
     if(obj==null || obj.v!=1 || !obj.ok || obj.code!="OK" || obj.data==null || obj.data.instance!=id || obj.data.state!=(change?"stopping":"ready"))throw new BridgeFailure("PROTOCOL_ERROR");return obj.data;
   }}catch(TaskCanceledException){throw new BridgeFailure("TIMEOUT");}catch(HttpRequestException){throw new BridgeFailure("DISCONNECTED");}
 }}
 public Task<RuntimeState> Health(){return Send("v1/health",false);} public Task<RuntimeState> Diagnostics(){return Send("v1/diagnostics",false);}
 internal Task<RuntimeState> Stop(){return Send("v1/session/stop",true);} public void Dispose(){client.Dispose();}
}
internal sealed class RuntimeHost {
 Process child; LocalClient client; internal IDesktopBridge Bridge {get{return client;}}
 internal bool Alive {get{return child!=null && !child.HasExited;}}
 static string NodeExe(){return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");}
 internal async Task Start(){if(child!=null)throw new InvalidOperationException("ALREADY_OWNED");
   string dir=AppDomain.CurrentDomain.BaseDirectory, entry=Path.Combine(dir,"runtime.mts");
   var info=new ProcessStartInfo{FileName=NodeExe(),Arguments="--permission --allow-fs-read=\""+entry+"\" --allow-fs-read=\""+Path.Combine(dir,"offline.mts")+"\" \""+entry+"\"",WorkingDirectory=dir,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true};
   info.EnvironmentVariables.Clear();info.EnvironmentVariables["SystemRoot"]=Environment.GetFolderPath(Environment.SpecialFolder.Windows);
   var s=Wire.Secret();var c=Wire.Secret();child=Process.Start(info);
   string failure;
   try{child.ErrorDataReceived+=(o,e)=>{};child.BeginErrorReadLine();
     child.StandardInput.WriteLine("{\"v\":1,\"session\":\""+s+"\",\"csrf\":\""+c+"\"}");child.StandardInput.Flush();
     var line=child.StandardOutput.ReadLineAsync();if(await Task.WhenAny(line,Task.Delay(6500))!=line)throw new BridgeFailure("START_TIMEOUT");
     var ready=Wire.Read<BootInfo>(await line);Guid parsed;if(ready==null||ready.v!=1||ready.pid!=child.Id||!Guid.TryParseExact(ready.instance,"D",out parsed))throw new BridgeFailure("PROTOCOL_ERROR");
     client=new LocalClient(ready.port,s,c,ready.instance);await client.Health();return;
   }catch(BridgeFailure e){failure=e.Message;}catch{failure="START_FAILED";}
   await Stop();throw new BridgeFailure(failure);
 }
 internal async Task<bool> Stop(){var proc=child;var link=client;child=null;client=null;bool forced=false;
   if(proc==null)return false;
   try{if(!proc.HasExited && link!=null){try{await link.Stop();}catch(BridgeFailure){}}
     try{proc.StandardInput.Close();}catch(IOException){}catch(InvalidOperationException){}
     if(!await Task.Run(()=>proc.WaitForExit(1800))){forced=true;try{proc.Kill();}catch(InvalidOperationException){}if(!await Task.Run(()=>proc.WaitForExit(2000)))throw new BridgeFailure("STOP_TIMEOUT");}
   }finally{if(link!=null)link.Dispose();proc.Dispose();}return forced;
 }
}
}
