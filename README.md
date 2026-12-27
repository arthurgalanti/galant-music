<p align="center"><img src="ui/public/galant.png" alt="GM" width="88"></p>

# Galant Music

Controle o YouTube Music do computador pelo celular na mesma rede Wi-Fi. O som sai no PC. Busque músicas, ajuste o volume, pule faixas e gerencie a fila pelo navegador do celular.

**[Baixar o Galant Music para Windows x64](https://github.com/arthurgalanti/galant-music/releases/latest)**

Entre no GitHub com uma conta que tenha acesso ao repositório. Em **Assets**, baixe apenas um arquivo.

| Arquivo | Quando escolher |
| --- | --- |
| **GalantMusic-Setup.msi** | Recomendado. Instala para seu usuário e cria atalhos no menu Iniciar e na área de trabalho. |
| **GalantMusic.exe** | Versão portátil. Salve em uma pasta permanente e abra com dois cliques. |

O pacote inclui o .NET, a interface do celular e a extensão. Você só precisa do Windows 10 ou 11 de 64 bits (x64) e do Chrome ou Edge atualizado no PC. Dispensa SDKs, Node.js, Git, hospedagem e alterações no roteador. Os arquivos não têm assinatura digital de editor. Baixe da versão oficial deste repositório.

## Primeira conexão

1. Execute o instalador e abra **Galant Music** pelo menu Iniciar. Se escolheu a versão portátil, abra o próprio executável.
2. Clique em **Copiar caminho da extensão**. No Chrome, digite `chrome://extensions` na barra de endereço. No Edge, digite `edge://extensions`.
3. Ative **Modo do desenvolvedor** e clique em **Carregar sem compactação**. Cole o caminho copiado no seletor de pasta e confirme. Isso é feito uma vez por perfil de navegador.
4. Nesse mesmo navegador, abra ou atualize o [YouTube Music](https://music.youtube.com/) e toque uma música. Aguarde **YouTube Music conectado** no painel.
5. Conecte o celular ao mesmo Wi-Fi e leia o QR do painel com a câmera. O PC pode estar no cabo do mesmo roteador. Salve a página nos favoritos para usar de novo.

Não é preciso instalar nada no celular para controlar músicas. O **microfone** é opcional e exige configuração adicional. Consulte o [guia de uso, voz e privacidade](USO.md).

## Se não conectar

- **Sem acesso** — leia o QR completo no PC. Digitar somente o IP não pareia o celular.
- **Aguardando extensão** — confira se a extensão está ativa e atualize a aba de música.
- **A página não abre** — evite Wi-Fi de convidados. Confira a rede selecionada no ícone GM perto do relógio. Se o firewall bloquear, revise a opção **Autorizar rede** no painel. Ela solicita elevação no Windows.
- **O endereço mudou** — saia pelo ícone GM, abra o app e leia o novo QR.

Use em rede de confiança. O QR normal usa HTTP local e contém uma chave de acesso. Não compartilhe fotos dele. **Trocar chave** desconecta os celulares.

## Atualização e remoção

Para encerrar, clique com o botão direito no ícone GM perto do relógio e escolha **Sair**. O X apenas oculta o painel. Encerre antes de instalar uma nova versão. Recarregue a extensão e atualize a aba do YouTube Music após atualizar.

Para remover, desmarque **Iniciar com o Windows**, saia do app, desinstale em **Aplicativos instalados** e remova a extensão no navegador. A versão portátil pode ser removida apagando o executável. O Windows mantém seus dados em `%LOCALAPPDATA%\MusicRemote` para uma reinstalação. O [guia](USO.md) explica como desfazer a regra opcional do firewall.

Para alterar o código ou gerar um pacote, consulte [Desenvolvimento](DESENVOLVIMENTO.md).
