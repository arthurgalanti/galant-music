# Desenvolvimento

Para usar o programa, baixe [uma versão pronta](https://github.com/arthurgalanti/galant-music/releases/tag/v2.3.0). As ferramentas abaixo servem apenas para modificar o código.

## Credenciais e configuração

Nenhuma chave de API, senha Google ou variável secreta é necessária para usar o programa. A extensão atua na aba do YouTube Music que o usuário abriu. O campo `key` do [manifesto](MusicRemote/Extension/manifest.json) contém a [chave pública da extensão](https://developer.chrome.com/docs/extensions/reference/manifest/key). Ela mantém o identificador que o servidor reconhece. Não substitua esse valor pela chave de pareamento do celular.

O Galant Music gera as credenciais de cada instalação no computador. Não publique a pasta local de dados, arquivos de configuração pessoal, códigos de pareamento, relatórios de testes ou capturas com QR. Para o APK opcional, `GALANT_STORE_PASS` existe durante a assinatura local e não precisa ser definida no repositório.

## Gerar o pacote pelo GitHub

Na aba **Actions**, escolha **Pacote do Windows**, clique em **Run workflow** e selecione a branch. O job compila a interface, executa os testes e gera o MSI e o executável. No Windows temporário do GitHub, instala o MSI, verifica o atalho e os recursos do programa e desinstala. Baixe o artefato **GalantMusic-Windows-x64** ao terminar. Esse fluxo é manual e não publica uma release por conta própria.

Para uma nova versão, atualize os números em `MusicRemote/MusicRemote.csproj` e `MusicRemote/Extension/manifest.json`. Use a tag correspondente ao commit testado, por exemplo `v2.2.0`. Anexe `GalantMusic-Setup.msi`, `GalantMusic.exe`, `SHA256SUMS.txt` e uma cópia de [LICENSE](LICENSE) à release. Preserve os avisos de licença das dependências.

## Gerar localmente

Em Windows x64 com PowerShell 7.4+, .NET SDK 10 ou compatível e Node.js 22.12+ com npm, rode na raiz do repositório.

```powershell
./packaging/build.ps1
```

O script restaura o WiX do manifesto local, instala as dependências da interface e os navegadores de teste Chromium e WebKit, executa o xUnit e cria os arquivos em `artifacts/v<versão>`. Para usar uma cópia já instalada do Chromium do Playwright, informe o caminho completo em `CHROMIUM_PATH`. O comando `--self-test` do executável verifica os recursos incorporados, sem abrir a janela, alterar o pareamento ou iniciar o servidor.

## Testes durante o desenvolvimento

```powershell
Set-Location ui
npm ci
npm run build
npx playwright install chromium webkit
Set-Location ..
dotnet test MusicRemote.slnx -c Release
```

Use `dotnet test MusicRemote.slnx --filter "Category!=Browser"` para rodar apenas os testes unitários após gerar a interface. O teste do iPhone simula a mudança de confiança do certificado, o acesso por HTTPS e o pareamento no WebKit. O envio de áudio usa o Chromium com microfone simulado. O teste não instala certificados no dispositivo. A suíte de navegador usa um player simulado, lê o QR de uma janela de teste e envia silêncio para uma saída simulada. Ela usa as portas de loopback 17532 e 17534. Para testar também a pesquisa externa sem tocar mídia, defina `$env:TEST_LIVE_SEARCH='1'`.

## Android personalizado (opcional)

O navegador do celular funciona com o QR normal para todos os controles de música. Para obter o [microfone](USO.md) sem instalar uma autoridade certificadora no sistema Android, o APK opcional é compilado para o IP e o certificado público do PC escolhido.

1. Abra o Galant Music nesse PC para gerar o certificado local. Anote o IPv4 do painel.
2. Só para essa compilação, use OpenJDK 21, Android SDK Platform 36 e Build Tools 37.0.0. Configure `JAVA_HOME` e `ANDROID_HOME` ou passe as pastas com `-Jdk` e `-Sdk`.
3. Execute `./Android/build.ps1 -Ip 192.168.50.41` no PowerShell 7, substituindo o endereço de exemplo. Transfira `Pronto/Galant-Remote.apk` por USB e siga as instruções de pareamento do [guia](USO.md). Se o IP ou o certificado mudar, gere uma atualização.

Mantenha os certificados, as chaves de assinatura, a senha e a chave de pareamento em `%LOCALAPPDATA%\MusicRemote`. Não envie a pasta, o APK personalizado ou imagens de QR para o repositório.
