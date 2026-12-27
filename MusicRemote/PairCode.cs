using System.Security.Cryptography;
using System.Text;

namespace MusicRemote;

public sealed class PairCode(TimeProvider clock)
{
    private readonly object gate=new();
    private DateTimeOffset expiry;
    private string? pin;
    private int remaining;

    public string Issue()
    {
        lock(gate)
        {
            pin=RandomNumberGenerator.GetInt32(100000000).ToString("D8");
            expiry=clock.GetUtcNow().AddMinutes(3);
            remaining=5;
            return pin;
        }
    }
    public bool Use(string? attempt)
    {
        lock(gate)
        {
            if(pin is null || remaining<=0 || clock.GetUtcNow()>=expiry)return false;
            remaining--;
            if(attempt?.Length!=8 || !CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(pin),Encoding.ASCII.GetBytes(attempt)))return false;
            pin=null;
            return true;
        }
    }
    public void Cancel(){lock(gate)pin=null;}
    public bool Active { get { lock(gate)return pin!=null && remaining>0 && clock.GetUtcNow()<expiry; } }
}

public sealed record PairRequest(string Code);
