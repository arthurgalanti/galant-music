using System.Diagnostics;
using System.Net;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace MusicRemote.Tests;

public sealed class EndToEndTests
{
    private sealed class TestSpeaker : IVoiceOutput
    {
        public int Frames;
        public bool Disposed;
        public void Write(byte[] data,int count)
        {
            Assert.Equal(1920,count);
            Assert.True(data.AsSpan(0,count).IndexOfAnyExcept((byte)0)<0);
            Interlocked.Increment(ref Frames);
        }
        public void Dispose()=>Disposed=true;
    }
    [Fact]
    [Trait("Category","Browser")]
    public async Task Run_PairedBrowser_ControlsSimulatedPlayer()
    {
        string root=AppContext.BaseDirectory;
        while(!File.Exists(Path.Combine(root,"MusicRemote.slnx")))root=Directory.GetParent(root)!.FullName;
        var ui = Path.Combine(root,"ui");
        var temp=Directory.CreateTempSubdirectory();
        try
        {
            var access = new Access(Path.Combine(temp.FullName,"key"));
            var network = new Lan(IPAddress.Loopback,8,"Teste local",17532);
            var ext=temp.CreateSubdirectory("Extension");
            foreach(var file in Directory.GetFiles(Path.Combine(root,"MusicRemote","Extension")))
            {
                var dest=Path.Combine(ext.FullName,Path.GetFileName(file));
                if(Path.GetFileName(file)=="worker.js")
                    File.WriteAllText(dest,File.ReadAllText(file).Replace("127.0.0.1:17531","127.0.0.1:17532"));
                else File.Copy(file,dest);
            }
            using var tls=new LocalTls(temp.FullName,network.Ip);
            var speaker=new TestSpeaker();
            await using var server=Program.Build(network,access,tls,()=>speaker);
            var pairing=server.Services.GetRequiredService<PairCode>();
            await server.StartAsync();
            Exception? drawError=null;
            var sta=new Thread(()=>{
                try
                {
                    using var form=new PanelWindow(network,[network],access,server.Services.GetRequiredService<Bridge>(),
                        server.Services.GetRequiredService<IHubContext<RemoteHub>>(),tls,pairing);
                    form.ShowInTaskbar=false;
                    form.StartPosition=System.Windows.Forms.FormStartPosition.Manual;
                    form.Location=new System.Drawing.Point(-5000,-5000);
                    form.Show();
                    using var bitmap=new System.Drawing.Bitmap(form.Width,form.Height);
                    form.DrawToBitmap(bitmap,form.Bounds with {X=0,Y=0});
                    Directory.CreateDirectory(Path.Combine(ui,"screenshots"));
                    bitmap.Save(Path.Combine(ui,"screenshots","desktop.png"),System.Drawing.Imaging.ImageFormat.Png);
                    form.Controls.OfType<System.Windows.Forms.Button>().Single(b=>b.Text=="QR com microfone").PerformClick();
                    form.DrawToBitmap(bitmap,form.Bounds with {X=0,Y=0});
                    bitmap.Save(Path.Combine(ui,"screenshots","desktop-voz.png"),System.Drawing.Imaging.ImageFormat.Png);
                    form.Controls.OfType<System.Windows.Forms.Button>().Single(b=>b.Text=="Código Android").PerformClick();
                    var label=form.Controls.OfType<System.Windows.Forms.Label>().Single(b=>b.Text.Contains("Válido por 3 minutos"));
                    File.WriteAllText(Path.Combine(temp.FullName,"pair.code"),label.Text[..8]);
                }catch(Exception e){drawError=e;}
            });
            sta.SetApartmentState(ApartmentState.STA);
            sta.Start();
            sta.Join();
            Assert.Null(drawError);
            using var proc=Process.Start(new ProcessStartInfo("node","test.mjs"){
                WorkingDirectory=ui,UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true,
                Environment={["TEST_EXTENSION"]=ext.FullName,["TEST_PIN"]=File.ReadAllText(Path.Combine(temp.FullName,"pair.code"))}
            })!;
            var output=proc.StandardOutput.ReadToEndAsync();
            var error=proc.StandardError.ReadToEndAsync();
            using var timeout=new CancellationTokenSource(TimeSpan.FromSeconds(80));
            try {await proc.WaitForExitAsync(timeout.Token);}
            finally {if(!proc.HasExited)proc.Kill(true);}
            Assert.True(proc.ExitCode==0,await output+await error);
            await server.StopAsync();
            Assert.True(speaker.Frames>0);
            Assert.True(speaker.Disposed);
        }
        finally {temp.Delete(true);}
    }
}
