param(
    [Parameter(Mandatory)][string]$Ip,
    [string]$Sdk=$env:ANDROID_HOME,
    [string]$Jdk=$env:JAVA_HOME
)
$ErrorActionPreference="Stop"
if (!$Sdk -or !$Jdk) { throw 'Defina ANDROID_HOME e JAVA_HOME ou informe -Sdk e -Jdk.' }
if ($Ip -notmatch '^\d+\.\d+\.\d+\.\d+$' -or [ipaddress]::Parse($Ip).ToString() -ne $Ip) { throw "IPv4 inválido" }
$env:JAVA_HOME=$Jdk
$env:Path="$Jdk\bin;$env:Path"
$build=Join-Path $Sdk 'build-tools\37.0.0'
$android=Join-Path $Sdk 'platforms\android-36\android.jar'
$appData=Join-Path $env:LOCALAPPDATA 'MusicRemote'
$out=Join-Path $PSScriptRoot '..\Pronto\Galant-Remote.apk'
New-Item -ItemType Directory -Path (Split-Path $out) -Force | Out-Null
$work=Join-Path $PSScriptRoot ('..\artifacts\android-'+[guid]::NewGuid().ToString('N'))
foreach ($dir in 'res\drawable-nodpi','res\xml','res\raw','classes','dex') {
    New-Item -ItemType Directory -Path (Join-Path $work $dir) -Force | Out-Null
}
function Invoke-BuildTool([string]$Exe,[string[]]$Parameters){
    & $Exe @Parameters
    if($LASTEXITCODE -ne 0){throw "Falha em $Exe"}
}
Copy-Item -LiteralPath (Join-Path $appData "voz-$Ip.crt") -Destination "$work\res\raw\galant_pc.crt"
Copy-Item -LiteralPath "$PSScriptRoot\..\ui\public\galant.png" -Destination "$work\res\drawable-nodpi\galant.png"
@"
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors><certificates src="system"/></trust-anchors>
    </base-config>
    <domain-config cleartextTrafficPermitted="false">
        <domain includeSubdomains="false">$Ip</domain>
        <trust-anchors><certificates src="@raw/galant_pc"/></trust-anchors>
    </domain-config>
</network-security-config>
"@ | Set-Content "$work\res\xml\network_security_config.xml" -Encoding utf8NoBOM
@"
package br.galant.remote;
final class Config {
    static final String HOST="$Ip";
    static final String URL="https://"+HOST+":17533/";
}
"@ | Set-Content "$work\Config.java" -Encoding utf8NoBOM
Invoke-BuildTool "$build\aapt2.exe" @('compile','--dir',"$work\res",'-o',"$work\compiled.zip")
Invoke-BuildTool "$build\aapt2.exe" @('link','-o',"$work\raw.apk",'-I',$android,'--manifest',"$PSScriptRoot\AndroidManifest.xml","$work\compiled.zip")
Invoke-BuildTool "$Jdk\bin\javac.exe" @('-encoding','UTF-8','-source','8','-target','8','-Xlint:-options','-bootclasspath',"$build\core-lambda-stubs.jar;$android",'-d',"$work\classes","$PSScriptRoot\RemoteActivity.java","$work\Config.java")
Invoke-BuildTool "$Jdk\bin\jar.exe" @('cf',"$work\classes.jar",'-C',"$work\classes",'.')
Invoke-BuildTool "$build\d8.bat" @('--min-api','26','--lib',$android,'--output',"$work\dex","$work\classes.jar")
Invoke-BuildTool "$Jdk\bin\jar.exe" @('uf',"$work\raw.apk",'-C',"$work\dex",'classes.dex')
Invoke-BuildTool "$build\zipalign.exe" @('-f','4',"$work\raw.apk","$work\aligned.apk")
$keystore=Join-Path $appData 'galant-android.p12'
$secret=Join-Path $appData 'galant-android.secret'
try {
    if(!(Test-Path -LiteralPath $keystore)){
        $env:GALANT_STORE_PASS=[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        ConvertTo-SecureString $env:GALANT_STORE_PASS -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $secret
        Invoke-BuildTool "$Jdk\bin\keytool.exe" @('-genkeypair','-alias','galant','-storetype','PKCS12','-keystore',$keystore,'-storepass:env','GALANT_STORE_PASS','-keyalg','RSA','-keysize','3072','-validity','10000','-dname','CN=Galant Remote')
    }else{
        $env:GALANT_STORE_PASS=ConvertFrom-SecureString (Get-Content -Raw $secret | ForEach-Object {ConvertTo-SecureString $_.Trim()}) -AsPlainText
    }
    Invoke-BuildTool "$build\apksigner.bat" @('sign','--ks',$keystore,'--ks-pass','env:GALANT_STORE_PASS','--v4-signing-enabled','false','--out',"$work\signed.apk","$work\aligned.apk")
    Invoke-BuildTool "$build\apksigner.bat" @('verify','--verbose',"$work\signed.apk")
    Copy-Item -LiteralPath "$work\signed.apk" -Destination $out
    Get-FileHash $out
} finally {Remove-Item Env:GALANT_STORE_PASS -ErrorAction SilentlyContinue}
