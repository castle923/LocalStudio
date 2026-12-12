using System;
using System.IO;
using System.Text;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
class Studio : Form {
    readonly WebView2 view = new WebView2();
    readonly Label wait = new Label();
    readonly string app = AppDomain.CurrentDomain.BaseDirectory;
    readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"LocalStudio");
    Process server;
    Uri entry;
    bool closing;
    string failure = "";
    readonly bool smoke = Array.IndexOf(Environment.GetCommandLineArgs(),"--smoke")>=0;
    string smokeReport;
    void Report(string value){if(smoke){Directory.CreateDirectory(Path.GetDirectoryName(smokeReport));File.WriteAllText(smokeReport,value);}}

    [STAThread] static void Main() {Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false); Application.Run(new Studio());}
    Studio(){
        smokeReport=Path.Combine(app,"evidence","native-smoke.txt");
        Text="LocalStudio · 로컬 디자인 편집기"; Size=new Size(1500,950); MinimumSize=new Size(760,600); StartPosition=FormStartPosition.CenterScreen; BackColor=Color.FromArgb(22,26,27);
        try{Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);}catch{}
        wait.Dock=DockStyle.Fill;wait.ForeColor=Color.White;wait.TextAlign=ContentAlignment.MiddleCenter;wait.Text="LocalStudio 편집기를 여는 중…";Controls.Add(wait);
        Shown+=async delegate{try{await Launch();}catch(Exception e){wait.Text="편집기를 열지 못했습니다.\n"+e.Message;if(smoke){Report("FAIL "+e.GetType().Name+" "+e.Message);Environment.ExitCode=1;}else MessageBox.Show(this,wait.Text,"LocalStudio");Close();}};
        FormClosing+=async (s,e)=>{if(closing)return;e.Cancel=true;
          if(view.CoreWebView2!=null){try{var ok=await view.ExecuteScriptAsync("window.prepareClose ? window.prepareClose() : true");if(ok=="false")return;if(ok=="null"){string status="";for(int i=0;i<100;i++){await Task.Delay(100);status=await view.ExecuteScriptAsync("window.closeStatus");if(status.IndexOf("waiting")<0)break;}if(status.IndexOf("ready")<0)return;}}catch{}}
          closing=true;Hide();try{view.Dispose();}catch{}try{if(server!=null&&!server.HasExited){server.StandardInput.WriteLine("close");server.StandardInput.Close();await Task.Run(()=>server.WaitForExit());}}catch{}if(server!=null)server.Dispose();Close();};
    }
    async Task Launch(){
        string root=File.Exists(Path.Combine(app,"server.cjs"))?app:Path.GetFullPath(Path.Combine(app,".."));
        string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),@".codex\tooling\design-studio\node-v26.11.1-win-x64\node.exe");
        if(!File.Exists(node))throw new FileNotFoundException("준비된 Node 런타임을 찾을 수 없습니다.",node);
        var info=new ProcessStartInfo(node,"\""+Path.Combine(root,"server.cjs")+"\""){WorkingDirectory=root,UseShellExecute=false,CreateNoWindow=true,RedirectStandardInput=true,RedirectStandardOutput=true,RedirectStandardError=true,StandardOutputEncoding=Encoding.UTF8,StandardErrorEncoding=Encoding.UTF8};
        server=new Process(){StartInfo=info};server.ErrorDataReceived+=(s,e)=>{if(e.Data!=null&&failure.Length<500)failure+=e.Data+"\n";};server.Start();server.BeginErrorReadLine();
        string line=await server.StandardOutput.ReadLineAsync();if(!Uri.TryCreate(line,UriKind.Absolute,out entry)||entry.Host!="127.0.0.1")throw new Exception("로컬 서비스 시작 실패. "+failure);
        var opts=new CoreWebView2EnvironmentOptions("--disable-background-networking --disable-component-update --disable-sync --disable-breakpad --no-first-run --no-proxy-server");
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"webview"),opts);view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;Controls.Add(view);view.BringToFront();await view.EnsureCoreWebView2Async(env);
        var core=view.CoreWebView2;core.Settings.AreDevToolsEnabled=false;core.Settings.AreBrowserAcceleratorKeysEnabled=false;core.Settings.AreHostObjectsAllowed=false;core.Settings.IsWebMessageEnabled=false;core.Settings.IsPasswordAutosaveEnabled=false;core.Settings.IsGeneralAutofillEnabled=false;core.Settings.AreDefaultContextMenusEnabled=false;core.Settings.IsStatusBarEnabled=false;
        core.Settings.IsZoomControlEnabled=true;core.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
        core.NavigationStarting+=(s,e)=>{if(!e.Uri.StartsWith(entry.AbsoluteUri,StringComparison.Ordinal))e.Cancel=true;};
        core.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
        core.WebResourceRequested+=(s,e)=>{string u=e.Request.Uri;if(!u.StartsWith(entry.AbsoluteUri,StringComparison.Ordinal)&&!u.StartsWith("data:")&&!u.StartsWith("blob:"+entry.GetLeftPart(UriPartial.Authority)+"/")&&u!="about:blank"&&u!="about:srcdoc")e.Response=env.CreateWebResourceResponse(Stream.Null,403,"Local only","Content-Type: text/plain");};
        if(smoke){
          core.NavigationCompleted+=async(s,e)=>{try{
            bool ready=false;for(int i=0;i<120;i++){await Task.Delay(300);var value=await core.ExecuteScriptAsync("Boolean(document.querySelector('#scenes .clip') && document.querySelector('#panelbody .card') && document.querySelector('#preview .ls-title'))");if(value=="true"){ready=true;break;}}
            if(!ready)throw new Exception("editor DOM did not load");
            Directory.CreateDirectory(Path.Combine(root,"evidence"));using(var f=File.Create(Path.Combine(root,"evidence","windows-editor.png")))await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            Report("PASS Windows WebView2 "+env.BrowserVersionString+"; native PID "+Process.GetCurrentProcess().Id+"; server PID "+server.Id+"; editor, scene and catalog loaded.");
          }catch(Exception err){Report("FAIL "+err.Message);Environment.ExitCode=1;}finally{Close();}};
        }
        view.Source=entry;
    }
}
