# Usar o Galant Music

- **Início** carrega as fileiras do YouTube Music do seu perfil, incluindo mixes, sugestões e faixas recentes conforme disponibilidade. A extensão pode abrir uma guia temporária em segundo plano para carregar a página sem tirar o PC da música. O cache dura dez minutos. Use **Atualizar recomendações** para renovar antes disso.
- **Miniplayer** fica acima da navegação. Toque na capa ou no título para ampliar. Controle o player do navegador, inclusive o volume do vídeo, sem alterar o volume geral do PC.
- **Fila** lista até 80 itens carregados. Toque para selecionar ou use a lixeira para remover da fila.
- **Buscar** pesquisa na própria aba do PC. Toque no resultado ou use o botão à direita para pedir a inclusão na fila.
- **Biblioteca** mostra as listas reconhecidas na barra lateral do YouTube Music. Expanda a barra no PC ou pesquise pelo nome se não aparecerem.
- O aplicativo usa os controles da página. Mudanças de layout, conta, idioma, conteúdo e permissões do navegador podem afetar os comandos. Os menus de fila são reconhecidos em português e inglês. Mantenha uma única aba do YouTube Music aberta.

## Falar pelo computador

### iPhone e iPad no Safari

Desde a versão 2.3.0, toque em **Falar** no controle normal. Se o Safari já reconhecer o certificado do PC, toque em **Abrir com microfone**. Caso contrário, o controle mostra a configuração inicial.

> A confiança no certificado vale para todo o aparelho. Use apenas um PC e uma rede de confiança.

1. No Safari, toque em **Baixar certificado**. O PC fornece apenas o certificado público. Se o iPhone perguntar sobre o download do perfil, confira a origem antes de permitir.
2. Abra **Ajustes → Perfil Baixado**. Confira se há apenas o certificado **Galant Remote local** com o endereço do PC. Nos detalhes do certificado, compare todos os dígitos do SHA-256 com os que aparecem no painel do Windows. Se não puder confirmar ou houver diferença, não instale. Se coincidir, toque em **Instalar**.
3. Em **Ajustes → Geral → Sobre → Certificados Confiáveis**, ative a confiança apenas para aquele certificado.
4. Volte ao Safari. O controle verifica a conexão de novo. Toque em **Abrir com microfone** e salve a página nos Favoritos. Mantenha **Falar** pressionado para transmitir. Se o Safari pedir permissão, autorize e pressione de novo. Solte para parar.

Você pode usar **Já configurei · verificar** para repetir a verificação. Se o Safari mostrar um aviso, não prossiga. Confira a rede e o endereço do PC. A mudança de IP ou a renovação do certificado exige nova configuração. Remova o perfil antigo quando deixar de usá-lo. A página HTTP continua controlando a música sem instalar nenhum certificado.

Consulte os guias da Apple sobre [instalação de perfis](https://support.apple.com/pt-br/102400) e [confiança em certificados](https://support.apple.com/pt-br/102390).

### Android sem instalar certificado no sistema (opção avançada)

O instalador do Windows não contém um APK personalizado. Consulte as [instruções de desenvolvimento](DESENVOLVIMENTO.md) para gerar um para o seu PC.

O Galant Remote para Android 8 ou mais recente usa a mesma interface do computador. A conexão é HTTPS e o APK inclui somente o certificado público que identifica o PC no endereço escolhido durante a compilação. O aplicativo não instala um certificado no Android. O controle de música pelo navegador permanece disponível.

1. Após gerar o APK, transfira `Pronto\Galant-Remote.apk` para o celular, preferencialmente por USB. Se o APK estiver na mesma pasta do executável do Windows, também é possível atualizar a página normal do controle e tocar em **Falar** e em **Baixar app para Android**. O download na rede usa HTTP. Confira o SHA-256 com o arquivo do computador antes de instalar. Para ver o hash no PC, use `Get-FileHash .\Pronto\Galant-Remote.apk`.
2. Instale o APK e abra **Galant Remote** conectado à mesma rede. Se o app não encontrar o PC, confira se o firewall permite a porta TCP local 17533. Não é preciso alterar o roteador.
3. No Galant Music do Windows, clique em **Código Android**. Digite os oito números no app e toque em **Conectar**. O código vale por três minutos, aceita até cinco tentativas e é descartado após o primeiro uso. Não compartilhe o código.
4. Mantenha **Falar** pressionado, autorize o microfone quando solicitado e pressione novamente após a autorização. Solte para parar. O áudio sai no dispositivo padrão do PC. Evite ficar perto das caixas de som para não causar microfonia.

Esta versão do APK está vinculada ao IP local e ao certificado do PC. Se o IP mudar ou o certificado for renovado, gere a atualização após iniciar o programa no PC com o novo endereço. Mantenha a chave de assinatura local em `%LOCALAPPDATA%\MusicRemote` para assinar novas versões. Nunca compartilhe o arquivo de assinatura ou a senha.

### Opção pelo navegador com HTTPS

1. Abra **Galant Music** no Windows. Se já estiver rodando, abra o atalho novamente para ver o painel.
2. Selecione **Salvar certificado público para o celular**. Transfira apenas o arquivo público Galant-Remote.crt para o telefone, de preferência pelo cabo USB. Verifique o SHA-256 do arquivo com o painel do computador por um meio independente antes de instalar. Não instale se não puder verificar. Nenhum arquivo .pfx ou .key deve sair do PC.
3. No Android, procure **Instalar certificado** nas configurações de segurança e selecione **Certificado de CA**. Confira a origem e o arquivo. A instalação concede confiança no aparelho e é opcional. A música funciona sem ela. O certificado local foi criado para este PC. A chave que o emitiu é descartada após a emissão do certificado do servidor. Remova o certificado antigo das credenciais do Android caso o IP mude, ele expire ou você pare de usar o aplicativo. O prazo é de até 360 dias.
4. Clique em **QR com microfone** no painel e leia o QR pelo celular para parear o endereço HTTPS. Não ignore avisos do navegador. Se houver algum, confira a data, o IP e o certificado. Se o firewall bloquear 17533, use **Autorizar rede** no painel e confira a regra oferecida.
5. Segure **Falar** no rodapé. Se o navegador pedir permissão, autorize e volte a segurar. Quando aparecer **Falando no PC**, fale. Ao soltar, sair da tela ou perder a conexão, o envio é interrompido. O som sai no dispositivo padrão do Windows. O volume do YouTube Music é independente. Mantenha o celular distante das caixas para evitar microfonia.

O microfone exige contexto seguro e um navegador moderno com AudioWorklet. O servidor aceita um celular falando de cada vez, usa PCM mono a 24 kHz em blocos de 40 ms e não grava a voz. A transmissão depende da rede local e do Galant Music. Pode funcionar sem uma aba de música aberta.

## Rede e privacidade

O executável escuta em TCP 17531 no IPv4 local selecionado e em 127.0.0.1. A extensão fala com o serviço somente pelo endereço de loopback. O controle aceita clientes na mesma sub-rede IPv4 privada. Não há encaminhamento de porta no roteador, servidor externo do app, captura de senha Google ou retransmissão da música ao celular. O YouTube Music precisa de internet. Para mostrar capas, o celular pode buscar a imagem no domínio do Google.

O QR contém uma chave aleatória persistente. Quem tiver o código poderá controlar o player. Guarde-o em sigilo. **Trocar chave** invalida o acesso anterior. A chave é guardada em `%LOCALAPPDATA%\MusicRemote\dispositivo.key` e no armazenamento local do navegador do celular. O QR normal usa HTTP e WebSocket sem criptografia na LAN. O QR com microfone usa HTTPS e WSS no mesmo PC pela porta local 17533. Use apenas em rede doméstica confiável.

Se o celular não abrir o controle, confira se a rede está isolando clientes ou se está no Wi-Fi de convidados. Verifique o endereço no painel. Se o IP mudar, reabra o app e leia o novo código. Se o firewall bloquear, clique em **Autorizar rede** e revise a confirmação. A regra pede elevação, restringe o executável, endereço local, portas e sub-rede de origem e inclui o perfil público. Não precisa desligar o firewall. Uma regra de bloqueio explícito preexistente pode prevalecer. Para desfazer a autorização, remova a regra de entrada **Galant Music** seguida do IP no Firewall do Windows com Segurança Avançada.

Se a extensão desconectar, atualize a aba e confira se a extensão está ativa. Após atualizar o executável, use **Recarregar** na página de extensões e atualize o YouTube Music. Se usar outro navegador no telefone ou limpar seus dados, leia o código de novo.
