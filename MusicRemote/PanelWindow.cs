using System.Diagnostics;
using Microsoft.Win32;
using QRCoder;
using Microsoft.AspNetCore.SignalR;

namespace MusicRemote;

public sealed class PanelWindow : Form
{
    readonly Color accentColor = Color.FromArgb(255,51,77);
    readonly Color muted = Color.FromArgb(177,187,207);
    readonly NotifyIcon tray;
    readonly PictureBox qr = new();
    readonly System.Windows.Forms.Timer timer = new() { Interval=1000 };
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";

    public PanelWindow(Lan lan,Lan[] networks,Access access,Bridge bridge,IHubContext<RemoteHub> hub,LocalTls? tls=null,PairCode? pairing=null)
    {
        Text="Galant Music";
        using var iconStream=typeof(PanelWindow).Assembly.GetManifestResourceStream("MusicRemote.icon.ico")!;
        Icon=new Icon(iconStream,32,32);
        BackColor=Color.FromArgb(9,9,11);
        ForeColor=Color.White;
        StartPosition=FormStartPosition.CenterScreen;
        AutoScaleMode=AutoScaleMode.Dpi;
        AutoScaleDimensions=new SizeF(96,96);
        ClientSize=new Size(680,tls==null?464:pairing==null?544:606);
        MaximizeBox=false;
        FormBorderStyle=FormBorderStyle.FixedSingle;
        Label Line(string text,int x,int y,int w,int h,float size,Color color,bool bold=false)
        {
            var label=new Label {Text=text,ForeColor=color,Font=new Font("Segoe UI",size,bold?FontStyle.Bold:FontStyle.Regular),
                Bounds=new Rectangle(x,y,w,h),TextAlign=ContentAlignment.MiddleLeft};
            Controls.Add(label);
            return label;
        }
        void ActionButton(string caption,int x,int y,int w,Action call,bool accent=false)
        {
            var button=new Button{Text=caption,Bounds=new Rectangle(x,y,w,38),FlatStyle=FlatStyle.Flat,
                Font=new Font("Segoe UI",10,FontStyle.Bold),Cursor=Cursors.Hand,
                BackColor=accent?Color.FromArgb(185,16,44):Color.FromArgb(39,39,43),ForeColor=ForeColor};
            button.FlatAppearance.BorderSize=0;
            button.Click+=(_,_)=>{ try{ call(); } catch(Exception ex){ MessageBox.Show(this,ex.Message,Text); } };
            Controls.Add(button);
        }
        using var markStream=typeof(PanelWindow).Assembly.GetManifestResourceStream("MusicRemote.Extension.galant.png")!;
        using var mark=Image.FromStream(markStream);
        Controls.Add(new PictureBox { Bounds=new Rectangle(26,9,66,66),Image=new Bitmap(mark),SizeMode=PictureBoxSizeMode.Zoom });
        Line("Galant Music",102,10,248,40,20,ForeColor,true);
        Line("GALANT REMOTE",105,49,226,18,9,accentColor,true);
        var state=Line("",360,25,293,32,10,accentColor,true);
        state.TextAlign=ContentAlignment.MiddleRight;
        void UpdateStatus()
        {
            state.Text = !bridge.Connected ? "●   Aguardando extensão" :
                bridge.State.Contains("\"status\":\"ready\"") ? "●   YouTube Music conectado" : "●   Aguardando aba de música";
            state.ForeColor=bridge.Connected?Color.White:muted;
        }
        timer.Tick+=(_,_)=>UpdateStatus();
        UpdateStatus();
        timer.Start();

        Line("1    Conecte o navegador",28,86,363,30,13,ForeColor,true);
        Line("Abra chrome://extensions ou edge://extensions.\nAtive o modo de desenvolvedor e clique em\n“Carregar sem compactação”. Cole o caminho\nda pasta e confirme. Faça isso só uma vez.",28,123,365,94,10.5f,muted);
        ActionButton("Copiar caminho da extensão",30,227,246,()=>Clipboard.SetText(Program.Extension),true);
        ActionButton("Pasta",285,227,78,()=>Open(Program.Extension));
        Line("Abra o YouTube Music no mesmo navegador.\nSe ele já estiver aberto, atualize a aba.",28,277,365,58,10.5f,muted);
        ActionButton("Abrir YouTube Music",30,344,198,()=>Open("https://music.youtube.com/"));
        ActionButton("Autorizar rede",236,344,127,()=>Allow(lan));
        var qrTitle=Line("2    Leia com o celular",401,86,265,30,13,ForeColor,true);
        bool secure=false;
        qr.Bounds=new Rectangle(405,128,244,244);
        qr.SizeMode=PictureBoxSizeMode.Zoom;
        qr.BackColor=Color.White;
        Controls.Add(qr);
        void RefreshQr()
        {
            var url=secure?$"https://{lan.Ip}:{lan.ListenPort+2}":lan.Url;
            using var code=QRCodeGenerator.GenerateQrCode(url+"/#"+access.Key,QRCodeGenerator.ECCLevel.M);
            using var file=new MemoryStream(new PngByteQRCode(code).GetGraphic(8));
            qr.Image?.Dispose();
            using var img=Image.FromStream(file);
            qr.Image=new Bitmap(img);
        }
        RefreshQr();
        if(pairing!=null)
        {
            var code=Line("Para vincular o app, gere um código de uso único.",224,546,441,42,10,muted);
            void PairStatus()
            {
                if(!pairing.Active)code.Text="Para vincular o app, gere um código de uso único.";
            }
            ActionButton("Código Android",30,548,178,()=>{
                code.Text=pairing.Issue()+"    •    Válido por 3 minutos";
                code.Font=new Font("Consolas",12,FontStyle.Bold);
                code.ForeColor=Color.White;
            },true);
            timer.Tick+=(_,_)=>PairStatus();
        }
        if(tls!=null)
        {
            ActionButton("QR com microfone",30,465,170,()=>{
                secure=true;qrTitle.Text="2    Microfone • HTTPS";RefreshQr();
            });
            ActionButton("QR normal",208,465,118,()=>{
                secure=false;qrTitle.Text="2    Leia com o celular";RefreshQr();
            });
            Line("Certificado do PC • SHA-256",347,462,322,22,9,muted,true);
            var print=Line(tls.Fingerprint[..32]+"\n"+tls.Fingerprint[32..],347,485,325,42,10,ForeColor);
            print.Font=new Font("Consolas",10);
            var export=Line("Salvar certificado público para o celular",28,507,315,25,9,muted);
            export.Cursor=Cursors.Hand;
            export.Font=new Font("Segoe UI",9,FontStyle.Underline);
            export.Click+=(_,_)=>{
                using var file=new SaveFileDialog{FileName="Galant-Remote.crt",Filter="Certificado público|*.crt"};
                if(file.ShowDialog(this)!=DialogResult.OK)return;
                try{File.WriteAllBytes(file.FileName,tls.Root);}
                catch(Exception ex){MessageBox.Show(this,ex.Message,Text);}
            };
        }
        var ip=Line(lan.Name+"  •  "+lan.Ip,394,375,266,26,9,muted);
        ip.TextAlign=ContentAlignment.MiddleCenter;
        ActionButton("Trocar chave",405,406,117,()=>{
            if(MessageBox.Show(this,"Desconectar o celular e criar um novo QR Code?",Text,MessageBoxButtons.YesNo)!=DialogResult.Yes) return;
            var old=access.Key;
            pairing?.Cancel();
            access.Reset();
            _=hub.Clients.Group(old).SendAsync("revoked");
            RefreshQr();
        });
        ActionButton("Ocultar",532,406,117,Hide);
        using (var run=Registry.CurrentUser.OpenSubKey(RunKey,true))
        {
            if(run?.GetValue("Music Remote") is string old && old==$"\"{Environment.ProcessPath}\" --tray" && run.GetValue(Text)==null)
            {
                run.SetValue(Text,old);
                run.DeleteValue("Music Remote",false);
            }
        }
        var startupCommand=$"\"{Environment.ProcessPath}\" --tray";
        var startup = new CheckBox {Text="Iniciar com o Windows",ForeColor=muted,Bounds=new Rectangle(30,405,315,40),
            Font=new Font("Segoe UI",10),Checked=Registry.GetValue(@"HKEY_CURRENT_USER\"+RunKey,Text,null) as string==startupCommand};
        startup.CheckedChanged+=(_,_)=>{
            using var reg=Registry.CurrentUser.CreateSubKey(RunKey);
            if(startup.Checked) reg.SetValue(Text,startupCommand);
            else if(reg.GetValue(Text) as string==startupCommand) reg.DeleteValue(Text,false);
        };
        Controls.Add(startup);

        var menu=new ContextMenuStrip();
        void Restore(){Show();WindowState=FormWindowState.Normal;Activate();}
        menu.Items.Add("Mostrar QR Code",null,(_,_)=>Restore());
        foreach(var net in networks)
            menu.Items.Add(new ToolStripMenuItem(net.Name+" • "+net.Ip,null,(_,_)=>{
                File.WriteAllText(Program.NetworkPath,net.Name);
                MessageBox.Show(this,"Saia pelo menu da bandeja e abra novamente para usar esta rede.",Text);
            }){Checked=lan==net});
        menu.Items.Add("Sair",null,(_,_)=>Application.Exit());
        tray=new NotifyIcon{Icon=Icon,Text=Text,ContextMenuStrip=menu,Visible=true};
        tray.MouseClick+=(_,e)=>{if(e.Button==MouseButtons.Left) Restore();};
        FormClosing+=(_,e)=>{if(e.CloseReason==CloseReason.UserClosing){ e.Cancel=true; Hide(); }};
        Resize+=(_,_)=>{if(WindowState==FormWindowState.Minimized) Hide();};
    }

    static void Open(string path)=>Process.Start(new ProcessStartInfo(path){UseShellExecute=true});
    void Allow(Lan lan)
    {
        if(MessageBox.Show(this,$"Autorizar este executável no firewall do Windows?\n\nSomente TCP {Lan.Port} e {LocalTls.Port}, endereço {lan.Ip}, origem {lan.Network}, inclusive se o Windows classificar a rede como pública. Use apenas em rede de confiança. Nenhuma configuração do roteador será alterada.",Text,MessageBoxButtons.YesNo)!=DialogResult.Yes)return;
        using var process=Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory,"netsh.exe"),
            $"advfirewall firewall add rule name=\"Galant Music {lan.Ip}\" dir=in action=allow program=\"{Environment.ProcessPath}\" protocol=TCP localport={Lan.Port},{LocalTls.Port} localip={lan.Ip} remoteip={lan.Network} profile=any edge=no")
            {UseShellExecute=true,Verb="runas",WindowStyle=ProcessWindowStyle.Hidden})!;
        process.WaitForExit();
        MessageBox.Show(this,process.ExitCode==0?"Acesso local autorizado. Tente ler o QR Code.":"O Windows não conseguiu criar a regra.",Text);
    }

    protected override void Dispose(bool disposing)
    {
        if(disposing){ tray?.Dispose();timer.Dispose();qr.Image?.Dispose(); }
        base.Dispose(disposing);
    }
}
