#requires -Version 7.4
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Push-Location "$PSScriptRoot\.."
try {
    $version = ([xml](Get-Content MusicRemote/MusicRemote.csproj -Raw)).Project.PropertyGroup.Version
    if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'Versão inválida.' }
    $manifest = Get-Content MusicRemote/Extension/manifest.json -Raw | ConvertFrom-Json
    if ($manifest.version -ne $version) { throw 'Atualize também a versão da extensão.' }
    dotnet tool restore
    Push-Location ui
    try {
        npm ci --no-audit --no-fund
        npm run build
        if (!$env:CHROMIUM_PATH) { npx --no-install playwright install chromium webkit }
        else { npx --no-install playwright install webkit }
    } finally { Pop-Location }
    dotnet test MusicRemote.slnx -c Release
    $out = New-Item -ItemType Directory -Force -Path "artifacts/v$version"
    $exe = Join-Path $out 'GalantMusic.exe'
    $msi = Join-Path $out 'GalantMusic-Setup.msi'
    dotnet publish MusicRemote -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -p:DebugType=None -o artifacts/publish
    Copy-Item -LiteralPath artifacts/publish/MusicRemote.exe -Destination $exe -Force
    $check = Start-Process -FilePath $exe -ArgumentList '--self-test' -Wait -PassThru -WindowStyle Hidden
    if ($check.ExitCode -ne 0) { throw 'Falha ao iniciar o executável portátil ou carregar seus recursos.' }
    dotnet tool run wix build -arch x64 -d "Version=$version" -d "Exe=$exe" -pdbtype none -o $msi packaging/GalantMusic.wxs
    dotnet tool run wix msi validate $msi
    $hashes = Get-FileHash -LiteralPath $msi,$exe -Algorithm SHA256
    $hashes | ForEach-Object { "$($_.Hash.ToLowerInvariant())  $(Split-Path $_.Path -Leaf)" } |
        Set-Content -LiteralPath (Join-Path $out 'SHA256SUMS.txt') -Encoding ascii
    Get-ChildItem -LiteralPath $out
} finally { Pop-Location }
