using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;

namespace MusicRemote;

public sealed record Lan(IPAddress Ip, int Prefix, string Name, int ListenPort=Lan.Port)
{
    public const int Port = 17531;
    public string Url => $"http://{Ip}:{ListenPort}";
    public IPNetwork Network
    {
        get
        {
            var bytes = Ip.GetAddressBytes();
            for (int i=0; i<4; i++)
                bytes[i] &= (byte)(255 << Math.Clamp(8*i+8-Prefix,0,8));
            return new IPNetwork(new IPAddress(bytes),Prefix);
        }
    }

    public static bool IsPrivate(IPAddress ip) => ip.GetAddressBytes() is
        [10,_,_,_] or [172,>=16 and <=31,_,_] or [192,168,_,_];

    public bool Allows(IPAddress? peer) => peer != null &&
        (IPAddress.IsLoopback(peer) || IsPrivate(peer) && Network.Contains(peer));

    public static Lan[] Find() => NetworkInterface.GetAllNetworkInterfaces()
        .Where(n => n.OperationalStatus == OperationalStatus.Up &&
                    n.NetworkInterfaceType is NetworkInterfaceType.Wireless80211 or NetworkInterfaceType.Ethernet)
        .Select(n => (n.Name, Info:n.GetIPProperties()))
        .Where(n => n.Info.GatewayAddresses.Any(g => g.Address.AddressFamily == AddressFamily.InterNetwork))
        .SelectMany(n => n.Info.UnicastAddresses.Where(u => IsPrivate(u.Address) && u.PrefixLength is > 0 and <= 32)
            .Select(u => new Lan(u.Address,u.PrefixLength,n.Name))).ToArray();
}

public sealed class Access
{
    private readonly string file;
    private string key;
    public Access(string path)
    {
        file = path;
        key = File.Exists(path) ? File.ReadAllText(path) : "";
        if (key.Length != 64) Reset();
    }
    public string Key => Volatile.Read(ref key);
    public bool Valid(string? value) => value?.Length == 64 &&
        CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(Key),Encoding.UTF8.GetBytes(value));
    public void Reset()
    {
        var next = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        File.WriteAllText(file,next);
        Volatile.Write(ref key,next);
    }
}
