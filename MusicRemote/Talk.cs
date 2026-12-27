using System.Net.WebSockets;
using System.Text;
using NAudio.Wave;

namespace MusicRemote;

public interface IVoiceOutput : IDisposable
{
    void Write(byte[] data,int count);
}

public sealed class Speakers : IVoiceOutput
{
    readonly BufferedWaveProvider buffer = new(new WaveFormat(24000,16,1))
        {BufferDuration=TimeSpan.FromMilliseconds(360),DiscardOnBufferOverflow=true};
    readonly WaveOutEvent output=new(){DesiredLatency=100,NumberOfBuffers=3};
    public Speakers()
    {
        try{output.Init(buffer);}
        catch{output.Dispose();throw;}
    }
    public void Write(byte[] data,int count)
    {
        if(buffer.BufferedDuration.TotalMilliseconds>220)buffer.ClearBuffer();
        buffer.AddSamples(data,0,count);
        if(output.PlaybackState!=PlaybackState.Playing)output.Play();
    }
    public void Dispose(){output.Stop();output.Dispose();}
}

public sealed class Talk(Access access, Func<IVoiceOutput> create)
{
    readonly SemaphoreSlim speaker=new(1,1);
    public async Task Run(HttpContext ctx)
    {
        if(!ctx.Request.IsHttps || !ctx.WebSockets.IsWebSocketRequest ||
           ctx.Request.Headers.Origin.ToString()!="https://"+ctx.Request.Host.Value)
        {ctx.Response.StatusCode=403;return;}
        using var socket=await ctx.WebSockets.AcceptWebSocketAsync();
        using var stop=CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
        var data=new byte[4096];
        try
        {
            stop.CancelAfter(4000);
            var auth=await socket.ReceiveAsync(data.AsMemory(),stop.Token);
            if(!auth.EndOfMessage || auth.MessageType!=WebSocketMessageType.Text || auth.Count!=64)return;
            var key=Encoding.ASCII.GetString(data,0,auth.Count);
            if(!access.Valid(key))return;
            if(!speaker.Wait(0))
            {
                await socket.CloseOutputAsync(WebSocketCloseStatus.PolicyViolation,"Em uso",stop.Token);
                return;
            }
            try
            {
                using var audio=create();
                await socket.SendAsync("ok"u8.ToArray().AsMemory(),WebSocketMessageType.Text,true,stop.Token);
                while(socket.State==WebSocketState.Open)
                {
                    stop.CancelAfter(1500);
                    var frame=await socket.ReceiveAsync(data.AsMemory(),stop.Token);
                    if(!frame.EndOfMessage || frame.MessageType!=WebSocketMessageType.Binary ||
                        frame.Count<2 || frame.Count%2!=0 || !access.Valid(key))break;
                    audio.Write(data,frame.Count);
                }
            }
            finally {speaker.Release();}
            if(socket.State==WebSocketState.CloseReceived)
                await socket.CloseOutputAsync(WebSocketCloseStatus.NormalClosure,"",stop.Token);
        }
        catch(Exception e) when(e is WebSocketException or OperationCanceledException or NAudio.MmException) { }
    }
}
