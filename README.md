<p align="center"><img src="ui/public/galant.png" alt="GM" width="88"></p>

# Galant Music

Use o celular como controle remoto do YouTube Music. A música toca no computador. Pelo celular, você pode buscar faixas, ajustar o volume do player, avançar, pausar e gerenciar a fila.

**[Baixar 2.3.0 para teste no Windows x64](https://github.com/arthurgalanti/galant-music/releases/download/v2.3.0/GalantMusic-Setup.msi)** · [Versão portátil](https://github.com/arthurgalanti/galant-music/releases/download/v2.3.0/GalantMusic.exe) · [Todas as versões](https://github.com/arthurgalanti/galant-music/releases)

A versão 2.3.0 é um pré-lançamento. O download é público. O pacote inclui o .NET, a interface do celular e os arquivos da extensão. Você não precisa de SDKs, Node.js, Git, conta no GitHub ou hospedagem.

## Antes de começar

- **Computador** com Windows 10 ou 11 x64 e Chrome ou Edge atualizado.
- **Celular** com câmera e navegador, conectado ao Wi-Fi da mesma rede do PC. O PC também pode estar ligado por cabo ao mesmo roteador.
- **Internet** para o YouTube Music. O controle funciona na rede local, sem encaminhar portas no roteador.

## 1. Instale no computador

Baixe **[GalantMusic-Setup.msi](https://github.com/arthurgalanti/galant-music/releases/download/v2.3.0/GalantMusic-Setup.msi)**, abra o arquivo e aguarde a instalação. Procure **Galant Music** no menu Iniciar ou abra o atalho na área de trabalho.

Se preferir a versão portátil, salve **GalantMusic.exe** em uma pasta permanente e abra com dois cliques. Escolha apenas uma versão. Os arquivos **Source code** da página de versões são para desenvolvimento.

<details>
<summary>Como conferir o arquivo baixado</summary>

Os arquivos ainda não possuem assinatura digital de editor. Baixe pela página oficial de [versões](https://github.com/arthurgalanti/galant-music/releases/tag/v2.3.0). Para conferir a integridade, abra o PowerShell na pasta do download e execute o comando correspondente ao arquivo escolhido.

```powershell
Get-FileHash .\GalantMusic-Setup.msi -Algorithm SHA256
```

Para o portátil, substitua o nome por `GalantMusic.exe`. Compare o resultado com a linha do mesmo arquivo em [SHA256SUMS.txt](https://github.com/arthurgalanti/galant-music/releases/download/v2.3.0/SHA256SUMS.txt) da mesma versão. Se houver diferença, não execute o arquivo.

</details>

## 2. Conecte o Chrome ou o Edge

Faça esta etapa uma vez no perfil que você usa para ouvir música.

1. No painel do Galant Music, clique em **Copiar caminho da extensão**.
2. No navegador, digite `chrome://extensions` para Chrome ou `edge://extensions` para Edge na barra de endereços e pressione **Enter**.
3. Ative **Modo do desenvolvedor** e clique em **Carregar sem compactação**. O nome do botão pode variar conforme o navegador.
4. Na janela de seleção de pasta, pressione **Ctrl + L**, cole o caminho com **Ctrl + V**, pressione **Enter** e confirme em **Selecionar pasta**. Se precisar, o caminho é `%LOCALAPPDATA%\MusicRemote\Extensao`.
5. Nesse navegador, abra o [YouTube Music](https://music.youtube.com/) e toque uma faixa. Se a aba já estava aberta, atualize-a com **F5**.
6. Confira se o painel mostra **YouTube Music conectado**.

## 3. Conecte o celular e teste

1. Abra a câmera do celular e leia o **QR normal** exibido no computador que vai tocar a música.
2. Abra o link no navegador do celular. O título da faixa deve aparecer no controle.
3. Toque em **Pausar** e depois em **Tocar**. Confira o som no PC e salve a página nos favoritos.

O controle de músicas dispensa instalação e certificado no celular. Para ouvir sua voz no PC, toque em **Falar**. No [iPhone e iPad](USO.md#iphone-e-ipad-no-safari), a versão 2.3.0 orienta a configuração pelo Safari e reaproveita o pareamento. O [APK opcional para Android](USO.md#falar-pelo-computador) é específico de cada computador e não acompanha o instalador.

> Use uma rede de confiança. O QR normal usa HTTP local e contém uma chave de acesso. Não compartilhe fotos do QR. Se ele for exposto, clique em **Trocar chave** e leia o novo QR nos aparelhos permitidos.

## Se algo não funcionar

| O que aconteceu | Como resolver |
| --- | --- |
| Aparece **Sem acesso** no celular | Leia o QR completo. Digitar apenas o endereço IP deixa de fora a chave. |
| Aparece **Aguardando extensão** | Verifique se a extensão está ativa no mesmo navegador e perfil da aba de música. Atualize a aba. |
| O celular não abre a página | Confira se está no Wi-Fi principal, fora da rede de convidados. Se o firewall bloquear a conexão, revise **Autorizar rede** no painel. Essa ação pede permissão de administrador. |
| Aparece a rede errada ou o IP mudou | Clique com o botão direito no ícone GM perto do relógio, selecione a rede, escolha **Sair**, abra o app e leia o novo QR. |
| O volume mudou só na música | O controle ajusta o volume do player do YouTube Music. O volume geral do Windows é independente. |

## Uso diário, atualização e remoção

Fechar pelo X mantém o app perto do relógio. Clique no ícone GM para reabrir. Para iniciar automaticamente, marque **Iniciar com o Windows**.

Para atualizar, clique com o botão direito no ícone GM, escolha **Sair** e instale a versão nova. Recarregue a extensão e atualize a aba de música.

Para remover, desmarque **Iniciar com o Windows**, saia do app e desinstale-o em **Aplicativos instalados**. Se usa a versão portátil, apague o executável. Remova também a extensão no navegador. Os dados locais permanecem em `%LOCALAPPDATA%\MusicRemote`. Consulte o [guia de rede e privacidade](USO.md#rede-e-privacidade) para desfazer a regra opcional do firewall.

## Documentação e licença

- [Recursos, microfone e privacidade](USO.md)
- [Compilação, testes e configuração para desenvolvedores](DESENVOLVIMENTO.md)

O código e a documentação originais do Galant Music usam a licença **[MIT + NO CLAUDE (MITNC-1.0)](LICENSE)**, identificada por `LicenseRef-MITNC-1.0`. É uma licença de código disponível com exclusões específicas para a Anthropic e as partes definidas na seção 2. Dependências de terceiros mantêm suas próprias licenças. [Modelo original da licença](https://github.com/the-shop/mitnc/tree/v1.0).
