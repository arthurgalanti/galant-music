(() => {
  if(globalThis.musicRemoteInstalled)return;
  globalThis.musicRemoteInstalled=true;
  const one=(s,root=document)=>root?.querySelector(s);
  const all=(s,root=document)=>[...root.querySelectorAll(s)];
  const text=node=>(node?.textContent||"").trim().replace(/\s+/g," ").slice(0,160);
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const bar=()=>one("ytmusic-player-bar,ytmusic-player-bar-renderer,ytmusic-player-bar-v2-renderer,ytmusic-player-bar-v2,#player-bar") ||
    one("#play-pause-button")?.closest("footer, [role='region'], #player-bar-container");
  const searchField=()=>one("ytmusic-search-box input,yt-searchbox input,input[name='search_query'],input[role='combobox'],input[type='search'],input[placeholder*='Pesquisar' i],input[placeholder*='Search' i]");
  const video=()=>one("video.html5-main-video")||one("video");
  const nodes=new Map();
  let seq=0;
  const keys=new WeakMap();
  const error=message=>({message});
  function click(node) {
    if(!node || node.disabled || node.getAttribute("aria-disabled")==="true")
      throw Error("Controle indisponível no YouTube Music.");
    node.click();
  }
  function items(rows,kind){
    const result=[];
    for(const row of rows){
      if(result.length>=80) break;
      let anchor=one('a[href*="watch?"],a[href*="playlist?"]',row);
      if(!anchor && kind==="library" && !row.hasAttribute("is-primary") &&
          (one("ytmusic-play-button-renderer,.play-button",row)||/playlist/i.test(text(row))))
        anchor=one('[role="link"],#item',row);
      if(kind!=="queue" && !anchor) continue;
      const title=text(one(".song-title,.title,.primary-text",row)) || text(anchor) || text(one("yt-formatted-string",row));
      if(!title) continue;
      const subtitle=text(one(".byline,.secondary-flex-columns,.subtitle,.secondary-text",row));
      if(!keys.has(row))keys.set(row,String(++seq));
      const id=keys.get(row);
      nodes.set(id,{row,anchor,kind});
      result.push({id,title,subtitle,cover:imageFrom(row),playlist:kind==="library"||!!anchor?.href?.includes("playlist?"),selected:row.hasAttribute("selected")});
    }
    for(const [id,obj] of nodes) if(!obj.row.isConnected || +id<seq-500)nodes.delete(id);
    return result;
  }
  function queue(){
    return items(all("ytmusic-player-queue-item,ytmusic-player-queue-item-renderer"),"queue");
  }
  function imageFrom(root){
    for(const img of root?.querySelectorAll("img")||[]){
      for(const url of [img.currentSrc,img.src,img.dataset.src]){
        if(/^https:\/\/(?:[a-z0-9-]+\.)*(?:ytimg\.com|googleusercontent\.com|ggpht\.com)\//i.test(url))return url;
      }
    }
    return "";
  }
  function currentTrack(b){
    const meta=navigator.mediaSession?.metadata;
    const pageTitle=document.title.replace(/\s*[-–—]\s*YouTube Music\s*$/i,"").trim();
    const title=meta?.title||text(one(".content-info-wrapper .title,.title",b))||
      ((video()?.duration>0||video()?.currentTime>0)&&pageTitle!=="YouTube Music" ? pageTitle : "");
    const selected=all("ytmusic-player-queue-item[selected],ytmusic-player-queue-item-renderer[selected],ytmusic-player-queue-item[aria-current=true]");
    const row=selected.find(x=>title && text(one(".song-title,.title",x))===title)||
      selected.find(x=>x.hasAttribute("playing")||x.getAttribute("play-button-state")==="playing")||selected[0];
    const artist=meta?.artist || text(one(".subtitle a,.byline-wrapper a",b))||text(one(".subtitle",b))||
      text(one(".byline,.secondary-flex-columns,.subtitle,.secondary-text",row));
    const art=meta?.artwork?.filter(x=>/^https:\/\//.test(x.src)).at(-1)?.src;
    const id=new URL(location.href).searchParams.get("v");
    const thumb=/^[A-Za-z0-9_-]{11}$/.test(id||"")?"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg":"";
    const images=[...new Set([art,imageFrom(b),imageFrom(row),imageFrom(one("ytmusic-player #song-image,ytmusic-player #thumbnail")),thumb].filter(Boolean))];
    return {title:title||text(one(".song-title,.title,.primary-text",row)),artist,cover:images[0]||"",images};
  }
  function snapshot(){
    const b=bar(), v=video();
    const like=one("ytmusic-like-button-renderer",b);
    const repeat=one(".repeat button,button[aria-label^='Repetição'],button[aria-label^='Repeat']",b||document)?.getAttribute("aria-label")||"";
    return {status:b||v||searchField()?"ready":"loading", ...currentTrack(b),
      version:chrome.runtime.getManifest().version,canSearch:!!searchField(),
      playing:!!v&&!v.paused, time:Math.floor(v?.currentTime||0),duration:Math.floor(v?.duration||0),
      volume:v ? Math.round(v.muted?0:v.volume*100):100,
      liked:like?.getAttribute("like-status")==="LIKE" || !!one("button[aria-pressed=true]:last-child",one("#button-shape-like",like)),
      shuffle:!!one('.shuffle[aria-pressed="true"],.shuffle button[aria-pressed="true"],.shuffle[shuffle-on],button[aria-label="Ordem aleatória"][aria-pressed="true"],button[aria-label="Shuffle"][aria-pressed="true"]',b||document),
      repeat,queue:queue()};
  }
  async function search(query){
    const opener=one("ytmusic-search-box button,yt-searchbox button,button[aria-label='Iniciar pesquisa'],button[aria-label='Start search']");
    if(opener)click(opener);
    await delay(200);
    const input=searchField();
    if(!input)throw Error("Campo de pesquisa não encontrado no YouTube Music.");
    input.focus();
    input.value=query;
    input.dispatchEvent(new Event("input",{bubbles:true,composed:true}));
    await delay(300);
    for(const type of ["keydown","keypress","keyup"])
      input.dispatchEvent(new KeyboardEvent(type,{key:"Enter",code:"Enter",keyCode:13,which:13,bubbles:true,cancelable:true,composed:true}));
    let results=[];
    for(let i=0;i<16;i++){
      await delay(400);
      const term=new URL(location.href).searchParams.get("q");
      if(term?.trim().toLowerCase()!==query.trim().toLowerCase())continue;
      results=items(all("ytmusic-search-page ytmusic-responsive-list-item-renderer,ytmusic-search-page ytmusic-card-shelf-renderer,ytmusic-search-page ytmusic-two-row-item-renderer,ytmusic-shelf-renderer ytmusic-responsive-list-item-renderer"),"search");
      if(results.length)break;
    }
    return {list:"search",results};
  }
  async function menuAction(row,action){
    click(one("ytmusic-menu-renderer button, #menu button",row));
    await delay(350);
    const re=action==="remove"?/remover da fila|remove from queue/i:/adicionar [àa] fila|add to queue/i;
    const option=all("ytmusic-menu-service-item-renderer,ytmusic-menu-popup-renderer [role=menuitem]").find(el=>re.test(text(el)));
    if(!option){
      document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",keyCode:27,bubbles:true}));
      throw Error("Opção indisponível neste item.");
    }
    click(option);
    return {message:action==="remove"?"Remoção solicitada":"Adição à fila solicitada"};
  }
  async function execute({action,value}){
    const b=bar(),v=video();
    switch(action){
      case "feed": return globalThis.galantFeed.read();
      case "openCard":{
        if(!/^\/(?:watch\?v=[\w-]{11}(?:&list=[\w-]+)?|playlist\?list=[\w-]+|browse\/MPRE[\w-]+)$/.test(value))throw Error("Item indisponível.");
        const row=all(globalThis.galantFeed.cardSelector).find(r=>globalThis.galantFeed.route(r)===value);
        const play=one("ytmusic-play-button-renderer button",row)||one("ytmusic-play-button-renderer",row);
        if(play) click(play);
        else if(value.startsWith("/watch?")) location.assign(value);
        else {
          // Only an explicit tap on a mix or album requests its play button.
          sessionStorage.setItem("galantSelection",JSON.stringify({value,at:Date.now()}));
          location.assign(value);
        }
        break;
      }
      case "state": return snapshot();
      case "toggle":{
        const toggle=one("#play-pause-button button,#play-pause-button",b||document)||
          one('[aria-label="PLAYBACK_CONTROLS"] button:is([aria-label="Pausar"],[aria-label="Tocar"],[aria-label="Play"],[aria-label="Pause"])');
        if(toggle)click(toggle);
        else if(!v)throw Error("Inicie uma música no PC.");
        else if(v.paused)await v.play();else v.pause();
        break;
      }
      case "next": case "previous":{
        const group=b||one('[aria-label="PLAYBACK_CONTROLS"]');
        const control=one("."+action+"-button button,."+action+"-button",group)||
          one(action==="next"?'button[aria-label="Avançar"],button[aria-label="Próxima"],button[aria-label="Next"]':'button[aria-label="Anterior"],button[aria-label="Previous"]',group);
        if(control)click(control);
        else {
          const current=one("ytmusic-player-queue-item[selected]");
          const row=action==="next"?current?.nextElementSibling:current?.previousElementSibling;
          click(one(".song-title,.play-button",row));
        }
        break;
      }
      case "like": click(one("#button-shape-like button,.like button,ytmusic-like-button-renderer button[aria-label='Like']",b||one("ytmusic-player")));break;
      case "shuffle": case "repeat": click(one("."+action+" button,."+action,b||document)||
        one(action==="shuffle"?'button[aria-label="Ordem aleatória"],button[aria-label="Shuffle"]':'button[aria-label^="Repetição"],button[aria-label^="Repeat"]'));break;
      case "volume":
        if(!v)throw Error("Inicie uma música no computador.");
        v.muted=Number(value)===0; v.volume=Number(value)/100;break;
      case "seek":
        if(!v||!Number.isFinite(v.duration))throw Error("Faixa sem duração disponível.");
        v.currentTime=v.duration*Number(value)/100;break;
      case "search":return search(value);
      case "queue":return {list:"queue",results:queue()};
      case "library":{
        const rows=all("ytmusic-guide-entry-renderer,ytmusic-guide-section-renderer ytmusic-responsive-list-item-renderer,ytmusic-guide-section-renderer ytmusic-playlist-shelf-renderer,ytmusic-guide-section-renderer ytmusic-two-row-item-renderer,ytmusic-guide-section-renderer ytmusic-guide-entry-renderer");
        return {list:"library",results:items(rows,"library")};
      }
      case "select":case "enqueue":case "remove":{
        const item=nodes.get(value);
        if(!item?.row.isConnected)throw Error("Lista alterada. Atualize a seleção.");
        const {row,anchor,kind}=item;
        if(action!=="select")return menuAction(row,action);
        if(kind==="queue")click(one(".song-title,.play-button,ytmusic-play-button-renderer",row)||row);
        else if(kind==="library"||anchor.href.includes("playlist?"))click(one("ytmusic-play-button-renderer button,ytmusic-play-button-renderer, .play-button",row)||anchor);
        else click(anchor);
        break;
      }
      default:throw Error("Comando desconhecido.");
    }
    return null;
  }
  chrome.runtime.onMessage.addListener((msg,_,respond)=>{
    execute(msg).then(respond).catch(e=>respond(error(e.message)));
    return true;
  });
  const wake=()=>{if(chrome.runtime?.id)chrome.runtime.sendMessage("active").catch(()=>{});};
  async function resumeSelection(){
    const pending=sessionStorage.getItem("galantSelection");
    if(!pending)return;
    sessionStorage.removeItem("galantSelection");
    const {value,at}=JSON.parse(pending);
    while(location.pathname+location.search===value && Date.now()-at<10000){
      const button=one("ytmusic-responsive-header-renderer button[aria-label^='Tocar'],ytmusic-responsive-header-renderer button[aria-label^='Reproduzir'],ytmusic-responsive-header-renderer button[aria-label^='Play'],ytmusic-detail-header-renderer ytmusic-play-button-renderer,ytmusic-playlist-shelf-renderer ytmusic-responsive-list-item-renderer ytmusic-play-button-renderer");
      if(button){click(button);return}
      await delay(350);
    }
  }
  resumeSelection().catch(()=>{});
  document.addEventListener("play",wake,true);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)wake()});
  wake();
})();
