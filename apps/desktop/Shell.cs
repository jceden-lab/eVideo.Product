using System;
using System.Drawing;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace EVideo {
internal sealed class Shell:Form {
 readonly RuntimeHost host=new RuntimeHost(); readonly Profile profile;readonly SemaphoreSlim gate=new SemaphoreSlim(1,1);
 readonly Label summary=new Label(),detail=new Label();readonly Button retry=new Button(),diag=new Button();readonly System.Windows.Forms.Timer timer=new System.Windows.Forms.Timer();
 bool closing,allowedClose;readonly bool inspection;string last="";
 protected override bool ShowWithoutActivation{get{return inspection;}}
 internal Shell(Profile p,bool inspection){profile=p;this.inspection=inspection; Text="eVideo Local Alpha | Starting";Width=540;Height=245;MinimumSize=new Size(470,220);StartPosition=FormStartPosition.CenterScreen;
   var layout=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(18)};
   layout.Controls.Add(new Label{AutoSize=true,Text="eVideo   /   Local Standalone"});summary.AutoSize=true;summary.Font=new Font(Font.FontFamily,15);detail.AutoSize=true;
   layout.Controls.Add(summary);layout.Controls.Add(detail);var actions=new FlowLayoutPanel{Width=460,Height=44};retry.Text="重新连接";diag.Text="诊断";var exit=new Button{Text="退出"};actions.Controls.Add(retry);actions.Controls.Add(diag);actions.Controls.Add(exit);layout.Controls.Add(actions);Controls.Add(layout);
   retry.Click+=async (s,e)=>await StartRuntime();diag.Click+=async(s,e)=>await Probe(true);exit.Click+=(s,e)=>Close();
   timer.Interval=p.PollMs;timer.Tick+=async(s,e)=>await Probe(false);Shown+=async(s,e)=>{await StartRuntime();if(!closing)timer.Start();};
   FormClosing+=async(s,e)=>{if(allowedClose)return;e.Cancel=true;if(closing)return;closing=true;timer.Stop();retry.Enabled=false;diag.Enabled=false;await gate.WaitAsync();
      try{Set("Stopping","正在关闭本地服务");Log(Notice.Stopping);if(await host.Stop())Log(Notice.ForceStopped);Log(Notice.Stopped);}catch{Log(Notice.HealthFailed);}finally{Log(Notice.ShellClosed);allowedClose=true;gate.Release();BeginInvoke(new Action(Close));}};
   if(inspection)ShowInTaskbar=false;
 }
 void Log(Notice n){try{profile.Log(n);}catch{detail.Text="本地诊断日志不可用";}}
 void Set(string state,string label){if(IsDisposed)return;Text="eVideo Local Alpha | "+state;summary.Text=label;detail.Text="本机模式 · 无云端登录 · 协议 v1";last=state;}
 async Task StartRuntime(){if(closing||!await gate.WaitAsync(0))return;retry.Enabled=false;diag.Enabled=false;
   try{await host.Stop();Set("Starting","正在连接本地服务");Log(Notice.Starting);await host.Start();Set("Connected","本地服务已连接");Log(Notice.Connected);}
   catch{Set("Disconnected","本地服务未连接，可重新连接");Log(Notice.StartFailed);}finally{retry.Enabled=!closing;diag.Enabled=!closing&&host.Alive;gate.Release();}}
 async Task Probe(bool diagnostic){if(closing||!await gate.WaitAsync(0))return;
   try{if(!host.Alive){if(last!="Disconnected"){Set("Disconnected","本地服务已退出，可重新连接");Log(Notice.RuntimeExited);}diag.Enabled=false;return;}
     var b=host.Bridge;if(b==null)return;if(diagnostic){await b.Diagnostics();detail.Text="诊断：回环连接及会话有效";Log(Notice.DiagnosticsOk);}else{await b.Health();if(last!="Connected")Set("Connected","本地服务已连接");}diag.Enabled=true;
   }catch{if(last!="Disconnected"){Set("Disconnected","连接超时或中断，可重新连接");Log(Notice.HealthFailed);}}finally{gate.Release();}}
 protected override void Dispose(bool disposing){if(disposing)timer.Dispose();base.Dispose(disposing);}
}
internal static class Program {
 [STAThread] internal static int Main(string[] args){bool test=false;Guid id=Guid.Empty;
  if(args.Length!=0){if(args.Length!=2 || args[0]!="--acceptance-profile" || !Guid.TryParseExact(args[1],"D",out id))return 2; test=true;}
  string key=test?id.ToString("N"):System.Security.Principal.WindowsIdentity.GetCurrent().User.Value;
  using(var mutex=new Mutex(false,@"Local\eVideo-A-"+key)){
   try{if(!mutex.WaitOne(0))return 4;}catch(AbandonedMutexException){}
   try{var profile=test?new Profile(AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'),"acceptance-data",id.ToString("D")):new Profile(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"eVideo.LocalAlpha","A");
     profile.Load();profile.Log(Notice.ShellOpened);Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);using(var form=new Shell(profile,test))Application.Run(form);return 0;
   }catch{if(!test)MessageBox.Show("本地配置或诊断目录不可用。请检查配置与目录权限。","eVideo Local Alpha");return 3;}finally{mutex.ReleaseMutex();}
  }
 }
}
}
