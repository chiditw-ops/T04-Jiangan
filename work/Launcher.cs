using System;
using System.IO;
using System.IO.Compression;
using System.Diagnostics;
using System.Security.Cryptography;
using System.Reflection;
using System.Drawing;
using System.Threading;
using System.Windows.Forms;
using System.Security.Principal;
using System.Text;
[assembly:AssemblyTitle("江岸手记 · T04")]
[assembly:AssemblyDescription("文创设计、街区导览、活动报名和作品自查")]
[assembly:AssemblyProduct("江岸手记")]
[assembly:AssemblyVersion("3.1.2.0")]

class Workbench {
    const string Title="江岸手记 · T04 3.1";
    static Process worker;
    static NotifyIcon tray;
    static volatile bool busy=false;
    static void Alert(string msg){MessageBox.Show(msg,Title,MessageBoxButtons.OK,MessageBoxIcon.Information);}
    static string Hash(Stream source){
        using(var hash=SHA256.Create())return BitConverter.ToString(hash.ComputeHash(source)).Replace("-","").ToLowerInvariant();
    }
    static string Install(){
        var asm=Assembly.GetExecutingAssembly();
        string root=Path.GetFullPath(Path.Combine(Environment.GetEnvironmentVariable("LOCALAPPDATA"),"Moyi-T04-App"));
        using(Stream data=asm.GetManifestResourceStream("bundle")){
            string dir=Path.Combine(root,Hash(data).Substring(0,20));
            var hashes=new System.Collections.Generic.Dictionary<string,string>();
            using(var list=new StreamReader(asm.GetManifestResourceStream("files"),Encoding.UTF8)){
                string s;while((s=list.ReadLine())!=null)hashes.Add(s.Substring(66),s.Substring(0,64));
            }
            bool ready=Directory.Exists(dir);
            if(ready){
                foreach(var entry in hashes){
                    string file=Path.Combine(dir,entry.Key);
                    if(!File.Exists(file)){ready=false;break;}
                    using(var stream=File.OpenRead(file))if(Hash(stream)!=entry.Value){ready=false;break;}
                }
                if(ready&&Directory.GetFiles(dir,"*",SearchOption.AllDirectories).Length!=hashes.Count)ready=false;
            }
            if(!ready){
                data.Position=0;
                string stage=Path.Combine(root,"build-"+Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(stage);
                using(var archive=new ZipArchive(data,ZipArchiveMode.Read)){
                    if(archive.Entries.Count!=hashes.Count)throw new InvalidDataException();
                    foreach(var entry in archive.Entries){
                        string path=Path.GetFullPath(Path.Combine(stage,entry.FullName));
                        if(!path.StartsWith(stage+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!hashes.ContainsKey(entry.FullName))throw new InvalidDataException();
                        Directory.CreateDirectory(Path.GetDirectoryName(path));
                        entry.ExtractToFile(path);
                        using(var f=File.OpenRead(path))if(Hash(f)!=hashes[entry.FullName])throw new InvalidDataException();
                    }
                }
                if(Directory.Exists(dir))Directory.Move(dir,dir+"-saved-"+Guid.NewGuid().ToString("N"));
                Directory.Move(stage,dir);
            }
            return dir;
        }
    }
    static void Send(string command){
        try{lock(worker){if(!worker.HasExited){worker.StandardInput.WriteLine(command);worker.StandardInput.Flush();}}}
        catch(IOException){}catch(InvalidOperationException){}
    }
    static void Stop(object sender, EventArgs e){
        if(MessageBox.Show("请先保存作品和登记表。关闭后，手机导览和报名将一并停止。确认关闭？",Title,MessageBoxButtons.YesNo,MessageBoxIcon.Question)==DialogResult.Yes)Send("STOP");
    }
    static int Run(EventWaitHandle activate){
        var dir=Install();
        var info=new ProcessStartInfo(Path.Combine(dir,"runtime","python.exe"),"-I -B -X utf8 -u \"app\\desktop.py\"");
        info.WorkingDirectory=dir;
        info.UseShellExecute=false;info.CreateNoWindow=true;
        info.RedirectStandardInput=true;info.RedirectStandardOutput=true;info.RedirectStandardError=true;
        info.StandardOutputEncoding=Encoding.UTF8;
        worker=new Process();
        worker.StartInfo=info;
        worker.OutputDataReceived+=(s,e)=>{
            if(e.Data=="BUSY")busy=true;
            if(e.Data=="BROWSER")Alert("无法打开默认浏览器。请在 Windows 设置中指定默认浏览器，然后重新双击工作台。");
        };
        worker.ErrorDataReceived+=(s,e)=>{};
        worker.Start();
        worker.BeginOutputReadLine();worker.BeginErrorReadLine();
        using(tray=new NotifyIcon()){
            tray.Text=Title;
            tray.Icon=Icon.ExtractAssociatedIcon(Assembly.GetExecutingAssembly().Location);
            tray.ContextMenu=new ContextMenu(new MenuItem[]{
                new MenuItem("打开工作台",(s,e)=>Send("OPEN")),new MenuItem("-"),new MenuItem("关闭工作台",Stop)
            });
            tray.DoubleClick+=(s,e)=>Send("OPEN");
            tray.Visible=true;
            var t=new System.Windows.Forms.Timer();
            t.Interval=200;
            t.Tick+=(s,e)=>{
                if(worker.HasExited){t.Stop();Application.ExitThread();return;}
                if(activate.WaitOne(0))Send("OPEN");
            };
            t.Start();
            try{Application.Run();}
            finally{tray.Visible=false;t.Dispose();Send("STOP");}
        }
        worker.WaitForExit();
        if(worker.ExitCode==3||busy)Alert("本机端口 18765 已被占用。若旧版江岸手记仍在运行，请先保存资料，右键单击系统托盘中的江岸手记图标，选择「关闭工作台」，再双击新版。若旧版已关闭，请检查该端口是否被其他应用占用。");
        else if(worker.ExitCode!=0)Alert("工作台未正常启动或已中断。请检查本机存储空间与活动库的读写权限，然后重新打开。");
        return worker.ExitCode;
    }
    [STAThread] static int Main(){
        try{
            Application.EnableVisualStyles();
            string id=@"Local\Moyi.T04.Workspace.V30."+WindowsIdentity.GetCurrent().User.Value;
            if(Environment.GetEnvironmentVariable("T04_ISOLATED_QA")=="1" && Path.GetFileName(Environment.GetEnvironmentVariable("LOCALAPPDATA")).StartsWith("trial-"))id+=".IsolatedQA";
            bool primary;
            using(var activate=new EventWaitHandle(false,EventResetMode.AutoReset,id+".Show",out primary)){
                if(!primary){activate.Set();return 0;}
                return Run(activate);
            }
        }catch(Exception ex){Alert("无法打开江岸手记。请确认使用 Windows 10/11 的 64 位系统且有足够磁盘空间。\n"+ex.Message);return 1;}
    }
}

