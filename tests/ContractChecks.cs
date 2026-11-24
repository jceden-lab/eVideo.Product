using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Net;
using System.Net.Sockets;
namespace EVideo {
internal static class ContractChecks {
 static void Ensure(bool ok,string code){if(!ok)throw new Exception(code);}
 static void Denied(Action a){try{a();}catch(IOException){return;}catch(UnauthorizedAccessException){return;}throw new Exception("Expected filesystem rejection");}
 static async Task ClientChecks(){var listener=new TcpListener(IPAddress.Loopback,0);listener.Start();int port=((IPEndPoint)listener.LocalEndpoint).Port;
   var peer=listener.AcceptTcpClientAsync();using(var client=new LocalClient(port,Wire.Secret(),Wire.Secret(),Guid.NewGuid().ToString(),350)){
     try{try{await client.Health();throw new Exception("stall accepted");}catch(BridgeFailure e){Ensure(e.Message=="TIMEOUT","timeout classification");}
       using(await peer){} }finally{listener.Stop();}
     using(var closed=new LocalClient(port,Wire.Secret(),Wire.Secret(),Guid.NewGuid().ToString(),5000)){try{await closed.Diagnostics();throw new Exception("disconnect accepted");}catch(BridgeFailure e){Ensure(e.Message=="DISCONNECTED","disconnect classification: "+e.Message);}}
   }Console.WriteLine("A04 Bridge: real TCP stall -> TIMEOUT; closed listener -> DISCONNECTED (test peer, not product Runtime)");
 }
 public static int Main(string[] args){try{
   var s1=Wire.Secret();var s2=Wire.Secret();Ensure(s1!=s2 && Convert.FromBase64String(s1).Length==32 && Convert.FromBase64String(s2).Length==32,"native session material");Console.WriteLine("A06 native session generator: distinct 32-byte samples, values not recorded");
   string root=Path.GetFullPath(args[0]);var p=new Profile(root,"normal");p.Load();Ensure(p.PollMs==1000,"initial config");p.Log(Notice.Connected);
   var conf=Path.Combine(root,"normal","config","shell.conf");File.WriteAllText(conf,"pollMs=500\n");p.Load();Ensure(p.PollMs==500,"local config");File.WriteAllText(conf,"endpoint=synthetic\n");Denied(()=>p.Load());
   foreach(var name in new[]{"..",@"outside\sentinel.txt",@"C:\", "data:alt", "."}) Denied(()=>{using(LocalFiles.Open(root,new[]{"normal"},name)){} });
   Denied(()=>{using(LocalFiles.Open(root,new[]{"linkdir"},"sentinel.txt")){} });
   Denied(()=>{using(LocalFiles.Open(root,new string[0],"linked.txt")){} });
   Ensure(File.ReadAllText(Path.Combine(root,"outside","sentinel.txt"))=="intact","sentinel changed");
   Console.WriteLine("A08 config: approved settings accepted; unknown setting, invalid names, real junction and multiply-linked file rejected; sentinel intact");
   ClientChecks().GetAwaiter().GetResult();return 0;
 }catch(Exception e){Console.Error.WriteLine("CHECK FAILED: "+e.GetType().Name+" "+e.Message);return 1;}}
}
}
