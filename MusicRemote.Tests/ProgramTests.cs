using Xunit;

namespace MusicRemote.Tests;

public sealed class ProgramTests
{
    [Fact]
    public void HasBundledAssets_CompiledApp_IncludesWebAndExtension()
    {
        Assert.True(Program.HasBundledAssets());
    }
}
