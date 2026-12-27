using Xunit;
namespace MusicRemote.Tests;
public sealed class PairCodeTests
{
    private sealed class TestClock : TimeProvider
    {
        public DateTimeOffset Now=DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow()=>Now;
    }
    readonly TestClock clock=new();
    readonly PairCode pairing;
    public PairCodeTests()=>pairing=new PairCode(clock);

    [Fact]
    public void Use_ValidCode_AcceptsItOnce()
    {
        var code=pairing.Issue();
        Assert.True(pairing.Use(code));
        Assert.False(pairing.Use(code));
    }
    [Fact]
    public void Use_ExpiredCode_RejectsIt()
    {
        var code=pairing.Issue();
        clock.Now=clock.Now.AddMinutes(3);
        Assert.False(pairing.Use(code));
    }
    [Fact]
    public void Use_FiveIncorrectAttempts_RequiresFreshCode()
    {
        var code=pairing.Issue();
        for(int i=0;i<5;i++)pairing.Use("incorrect");
        Assert.False(pairing.Use(code));
    }
    [Fact]
    public void Cancel_WhenKeyReset_InvalidatesCode()
    {
        var code=pairing.Issue();
        pairing.Cancel();
        Assert.False(pairing.Use(code));
    }
}
