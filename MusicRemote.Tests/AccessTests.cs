using System.Net;
using Xunit;

namespace MusicRemote.Tests;

public sealed class LanTests
{
    private readonly Lan lan = new(IPAddress.Parse("192.168.50.41"),24,"Ethernet");
    [Theory]
    [InlineData("192.168.50.128",true)]
    [InlineData("192.168.51.1",false)]
    [InlineData("127.0.0.1",true)]
    [InlineData("172.16.80.1",false)]
    [InlineData("8.8.8.8",false)]
    [InlineData("::ffff:192.168.50.128",false)]
    public void Allows_PeerAddress_ChecksLocalSubnet(string ip,bool allowed)
        => Assert.Equal(allowed,lan.Allows(IPAddress.Parse(ip)));

    [Fact]
    public void Network_PrefixNotMultipleOfEight_MasksHostBits()
    {
        var network=new Lan(IPAddress.Parse("10.0.17.159"),21,"Wi-Fi");
        Assert.Equal("10.0.16.0/21",network.Network.ToString());
    }
}

public sealed class AccessTests : IDisposable
{
    private readonly string path=Path.GetTempFileName();
    private readonly Access access;
    public AccessTests()=>access=new(path);
    public void Dispose()=>File.Delete(path);

    [Fact]
    public void Reset_OldPhone_RejectsPreviousKey()
    {
        var original=access.Key;
        access.Reset();
        Assert.False(access.Valid(original));
    }

    [Fact]
    public void Valid_AfterRestart_RecognizesPhone()=>Assert.True(new Access(path).Valid(access.Key));

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    [InlineData("senha")]
    public void Valid_InvalidKey_RejectsAccess(string? key)=>Assert.False(access.Valid(key));
}

public sealed class CommandTests
{
    [Theory]
    [InlineData("volume","0",true)]
    [InlineData("volume","100",true)]
    [InlineData("volume","101",false)]
    [InlineData("seek","-1",false)]
    [InlineData("seek","50",true)]
    [InlineData("search"," ",false)]
    [InlineData("search","São João",true)]
    [InlineData("enqueue","14",true)]
    [InlineData("select","bad",false)]
    [InlineData("home",null,true)]
    [InlineData("refreshHome",null,true)]
    [InlineData("pick","194000001",true)]
    [InlineData("pick","https://example.com",false)]
    [InlineData("openCard","/playlist?list=bad",false)]
    [InlineData("toggle",null,true)]
    [InlineData("next","other",false)]
    [InlineData("anything",null,false)]
    public void IsValid_PhoneCommand_EnforcesAllowedArguments(string action,string? value,bool expected)
        =>Assert.Equal(expected,new Command(action,value).IsValid());
}
