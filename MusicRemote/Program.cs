using System.Net;
using System.Reflection;
using Microsoft.AspNetCore.SignalR;
using Microsoft.AspNetCore.Http.Connections;

namespace MusicRemote;

public static class Program
{
    internal static readonly string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MusicRemote");
    internal static readonly string Extension = Path.Combine(Folder,"Extensao");
    internal static readonly string[] Scripts = ["manifest.json","worker.js","feed.js","player.js","galant.png"];
    static readonly (string Name,string Type)[] Pages = [
        ("index.html","text/html; charset=utf-8"),("app.js","text/javascript"),
        ("app.css","text/css"),("galant.png","image/png"),("voice.js","text/javascript")
    ];

    public static bool HasBundledAssets()
    {
        var names = Scripts.Select(name=>"Extension."+name)
            .Concat(Pages.Select(page=>"Web."+page.Name)).Append("icon.ico");
        return names.All(name=>Resource(name).Length>0);
    }

    static byte[] Resource(string path)
    {
        using var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("MusicRemote."+path)
            ?? throw new InvalidOperationException("Recurso ausente: "+path);
        using var output = new MemoryStream();
        stream.CopyTo(output);
        return output.ToArray();
    }

    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if(args.Contains("--self-test"))
        {
            try { Environment.ExitCode=HasBundledAssets()?0:1; }
            catch { Environment.ExitCode=1; }
            return;
        }
        using var bringToFront = new EventWaitHandle(false, EventResetMode.AutoReset,@"Local\GalantMusic.Show");
        using var mutex = new Mutex(true,@"Local\MusicRemote.17531",out var first);
        if (!first) { if(!args.Contains("--tray"))bringToFront.Set(); return; }
        try
        {
            Directory.CreateDirectory(Extension);
            foreach (var name in Scripts)
            {
                var path = Path.Combine(Extension,name);
                var data = Resource("Extension."+name);
                if (!File.Exists(path) || !data.SequenceEqual(File.ReadAllBytes(path))) File.WriteAllBytes(path,data);
            }
            var access = new Access(Path.Combine(Folder,"dispositivo.key"));
            var networks = Lan.Find();
            for (int attempt=0; networks.Length==0 && args.Contains("--tray") && attempt<20; attempt++)
            {
                Thread.Sleep(1500);
                networks=Lan.Find();
            }
            if (networks.Length == 0) throw new InvalidOperationException("Conecte o PC à rede local por cabo ou Wi-Fi e abra o Galant Music novamente.");
            var lan = networks.FirstOrDefault(x=>x.Name==ReadNetwork()) ?? networks[0];
            using var tls=new LocalTls(Folder,lan.Ip);
            var server = Build(lan,access,tls);
            server.StartAsync().GetAwaiter().GetResult();
            using var screen = new PanelWindow(lan,networks,access,server.Services.GetRequiredService<Bridge>(),
                server.Services.GetRequiredService<IHubContext<RemoteHub>>(),tls,server.Services.GetRequiredService<PairCode>());
            using var activation=new System.Windows.Forms.Timer{Interval=400};
            activation.Tick+=(_,_)=>{
                if(!bringToFront.WaitOne(0))return;
                screen.Show();
                screen.WindowState=FormWindowState.Normal;
                screen.Activate();
            };
            activation.Start();
            if (!args.Contains("--tray")) screen.Show();
            Application.Run();
            server.StopAsync(TimeSpan.FromSeconds(1)).GetAwaiter().GetResult();
        }
        catch(Exception ex) { MessageBox.Show(ex.GetBaseException().Message,"Galant Music • Falha ao iniciar"); }
    }

    internal static string NetworkPath => Path.Combine(Folder,"rede.txt");
    static string? ReadNetwork() => File.Exists(NetworkPath) ? File.ReadAllText(NetworkPath) : null;

    public static WebApplication Build(Lan lan,Access access,LocalTls? tls=null,Func<IVoiceOutput>? output=null)
    {
        var builder = WebApplication.CreateBuilder(new WebApplicationOptions { ContentRootPath = AppContext.BaseDirectory });
        builder.Logging.ClearProviders();
        builder.WebHost.ConfigureKestrel(k=>{
            k.Listen(IPAddress.Loopback,lan.ListenPort);
            if (!IPAddress.IsLoopback(lan.Ip)) k.Listen(lan.Ip,lan.ListenPort);
            if(tls!=null)k.Listen(lan.Ip,lan.ListenPort+2,listen=>listen.UseHttps(tls.Server));
            k.Limits.MaxRequestBodySize=16384;
        });
        builder.Services.AddSingleton(access);
        builder.Services.AddSingleton(new PairCode(TimeProvider.System));
        builder.Services.AddSingleton(new Talk(access,output??(()=>new Speakers())));
        builder.Services.AddSingleton<Bridge>();
        builder.Services.AddSignalR(config=>config.MaximumReceiveMessageSize=4096);
        var app = builder.Build();
        // Permit a single public image to check TLS before transferring the paired session.
        var tlsProbe=tls==null?"":$" https://{lan.Ip}:{lan.ListenPort+2}/galant.png";
        app.UseWebSockets();
        app.Use(async (ctx,next)=>{
            var req = ctx.Request;
            var host = $"{ctx.Connection.LocalIpAddress}:{ctx.Connection.LocalPort}";
            if (!lan.Allows(ctx.Connection.RemoteIpAddress) || req.Host.Value != host ||
                (req.Path != "/ext" && req.Headers.Origin.Count > 0 && req.Headers.Origin.ToString() != req.Scheme+"://"+host))
            {
                ctx.Response.StatusCode=403;
                return;
            }
            var h = ctx.Response.Headers;
            h.CacheControl="no-store";
            h["Referrer-Policy"]="no-referrer";
            h["X-Content-Type-Options"]="nosniff";
            var transport=req.IsHttps?"wss":"ws";
            h["Content-Security-Policy"]=$"default-src 'self'; connect-src 'self' {transport}://{host}; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.ytimg.com https://*.googleusercontent.com https://*.ggpht.com{(req.IsHttps?"":tlsProbe)}";
            h["Permissions-Policy"]="microphone=(self), camera=()";
            await next();
        });
        app.MapGet("/ext",(HttpContext c,Bridge b)=>b.Run(c));
        app.MapPost("/pair",(HttpContext ctx,PairRequest request,PairCode pairing)=>
        {
            if(!ctx.Request.IsHttps||ctx.Request.Headers.Origin.ToString()!="https://"+ctx.Request.Host.Value||!pairing.Use(request.Code))
                return Results.Unauthorized();
            return Results.Json(new {key=access.Key});
        });
        var apk=Path.Combine(AppContext.BaseDirectory,"Galant-Remote.apk");
        app.MapGet("/android",()=>Results.Json(new {available=File.Exists(apk)}));
        app.MapGet("/Galant-Remote.apk",()=>{
            return File.Exists(apk)?Results.File(apk,"application/vnd.android.package-archive","Galant-Remote.apk"):Results.NotFound();
        });
        app.MapMethods("/talk",["GET","CONNECT"],(HttpContext c,Talk t)=>t.Run(c));
        if(tls!=null)
        {
            app.MapGet("/galant.crt",()=>Results.File(tls.Root,"application/x-x509-ca-cert","Galant-Remote.crt"));
            // Let Safari handle the public DER certificate directly, without a download attachment.
            app.MapGet("/Galant-Music.cer",()=>Results.Bytes(tls.Root,"application/x-x509-ca-cert"));
        }
        app.MapHub<RemoteHub>("/remote",o=>o.Transports=HttpTransportType.WebSockets);
        foreach (var (url,type) in Pages)
        {
            var bytes = Resource("Web."+url);
            app.MapGet(url=="index.html"?"/":"/"+url,()=>Results.Bytes(bytes,type));
        }
        return app;
    }
}
