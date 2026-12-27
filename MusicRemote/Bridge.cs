using System.Net.WebSockets;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;

namespace MusicRemote;

public record Command(string Action, string? Value = null)
{
    public bool IsValid() => Action switch
    {
        "toggle" or "next" or "previous" or "like" or "shuffle" or "repeat" or "library" or "queue" or "home" or "refreshHome" => string.IsNullOrEmpty(Value),
        "volume" or "seek" => int.TryParse(Value,out var n) && n is >= 0 and <= 100,
        "search" => Value is { Length: > 0 and <= 120 } && !string.IsNullOrWhiteSpace(Value),
        "select" or "enqueue" or "remove" or "pick" => Value is { Length: > 0 and <= 40 } && Value.All(char.IsAsciiDigit),
        _ => false
    };
}

public sealed class RemoteHub(Bridge bridge, Access access) : Hub
{
    public async Task<bool> Join(string key)
    {
        if (!access.Valid(key)) return false;
        Context.Items["key"] = key;
        await Groups.AddToGroupAsync(Context.ConnectionId,key);
        await Clients.Caller.SendAsync("update", bridge.State);
        return true;
    }

    public Task Send(Command command)
    {
        if (!access.Valid(Context.Items["key"] as string)) throw new HubException("Leia o QR Code novamente.");
        if (!command.IsValid()) throw new HubException("Comando inválido.");
        return bridge.Send(command);
    }
}

public sealed class Bridge(IHubContext<RemoteHub> hub,Access access)
{
    private WebSocket? socket;
    private readonly SemaphoreSlim sendLock = new(1);
    private const string Offline = """{"status":"offline"}""";
    public volatile string State = Offline;
    public bool Connected => socket?.State == WebSocketState.Open;
    public async Task Send(Command command)
    {
        await sendLock.WaitAsync();
        try
        {
            if (socket is not {State:WebSocketState.Open} ws)
                throw new HubException("Extensão desconectada.");
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(3));
            await ws.SendAsync(JsonSerializer.SerializeToUtf8Bytes(command,JsonSerializerOptions.Web).AsMemory(),
                WebSocketMessageType.Text,true,timeout.Token);
        }
        finally { sendLock.Release(); }
    }

    public async Task Run(HttpContext context)
    {
        if (!context.WebSockets.IsWebSocketRequest ||
            context.Request.Headers.Origin.ToString() != "chrome-extension://nnmodidmiohoondpmkjoaehekcobjodj" ||
            context.Connection.RemoteIpAddress?.ToString() != "127.0.0.1")
        {
            context.Response.StatusCode = 403;
            return;
        }
        using var ws = await context.WebSockets.AcceptWebSocketAsync();
        if (Interlocked.CompareExchange(ref socket,ws,null)!=null) return;
        try
        {
            var buffer = new byte[256*1024];
            while (ws.State == WebSocketState.Open)
            {
                int count = 0;
                using var deadline = CancellationTokenSource.CreateLinkedTokenSource(context.RequestAborted);
                deadline.CancelAfter(TimeSpan.FromSeconds(25));
                ValueWebSocketReceiveResult part;
                do
                {
                    part = await ws.ReceiveAsync(buffer.AsMemory(count),deadline.Token);
                    if (part.MessageType != WebSocketMessageType.Text) return;
                    count += part.Count;
                    if (count >= buffer.Length) return;
                } while (!part.EndOfMessage);
                var json = System.Text.Encoding.UTF8.GetString(buffer,0,count);
                if (json == State || json == "ping") continue;
                using var doc = JsonDocument.Parse(json);
                if (doc.RootElement.TryGetProperty("status",out _)) State = json;
                await hub.Clients.Group(access.Key).SendAsync("update",json);
            }
        }
        catch (Exception e) when (e is WebSocketException or OperationCanceledException or JsonException) { }
        finally
        {
            State = Offline;
            Interlocked.Exchange(ref socket,null);
            await hub.Clients.Group(access.Key).SendAsync("update",Offline);
        }
    }
}
