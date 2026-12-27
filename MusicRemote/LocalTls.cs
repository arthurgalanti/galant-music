using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;

namespace MusicRemote;

public sealed class LocalTls : IDisposable
{
    public const int Port = 17533;
    public X509Certificate2 Server {get;}
    public byte[] Root {get;}
    public string Fingerprint=>Convert.ToHexString(SHA256.HashData(Root));
    public LocalTls(string folder,IPAddress ip)
    {
        var prefix=Path.Combine(folder,"voz-"+ip);
        var pfx=prefix+".pfx";
        var cert=prefix+".crt";
        // Windows Schannel requires an OS-backed key, including on the first run.
        const X509KeyStorageFlags flags=X509KeyStorageFlags.UserKeySet;
        if(File.Exists(pfx)&&File.Exists(cert))
        {
            var loaded=X509CertificateLoader.LoadPkcs12FromFile(pfx,null,flags);
            if(loaded.NotAfter>DateTime.Now.AddDays(1))
            {
                Server=loaded;
                Root=File.ReadAllBytes(cert);
                return;
            }
            loaded.Dispose();
        }
        var start=DateTimeOffset.UtcNow.AddMinutes(-10);
        var end=start.AddDays(360);
        // One local leaf. Never serialize the issuer's private key.
        using var rootKey=RSA.Create(3072);
        var request=new CertificateRequest("CN=Galant Remote local "+ip,rootKey,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
        request.CertificateExtensions.Add(new X509BasicConstraintsExtension(true,true,0,true));
        request.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.KeyCertSign|X509KeyUsageFlags.CrlSign,true));
        request.CertificateExtensions.Add(new X509SubjectKeyIdentifierExtension(request.PublicKey,false));
        using var issuer=request.CreateSelfSigned(start,end);
        using var key=RSA.Create(2048);
        var leaf=new CertificateRequest("CN="+ip,key,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
        var san=new SubjectAlternativeNameBuilder();
        san.AddIpAddress(ip);
        leaf.CertificateExtensions.Add(san.Build());
        leaf.CertificateExtensions.Add(new X509BasicConstraintsExtension(false,false,0,true));
        leaf.CertificateExtensions.Add(new X509KeyUsageExtension(X509KeyUsageFlags.DigitalSignature|X509KeyUsageFlags.KeyEncipherment,true));
        leaf.CertificateExtensions.Add(new X509EnhancedKeyUsageExtension(new OidCollection{new Oid("1.3.6.1.5.5.7.3.1")},false));
        using var unsigned=leaf.Create(issuer,start,end,RandomNumberGenerator.GetBytes(16));
        using var signed=unsigned.CopyWithPrivateKey(key);
        Root=issuer.RawData;
        File.WriteAllBytes(cert,Root);
        File.WriteAllBytes(pfx,signed.Export(X509ContentType.Pfx));
        Server=X509CertificateLoader.LoadPkcs12FromFile(pfx,null,flags);
    }
    public void Dispose()=>Server.Dispose();
}
