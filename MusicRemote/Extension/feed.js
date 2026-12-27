// Read only the music shelves visible to the signed-in web player.
(() => {
  if(globalThis.galantFeed)return;
  const clean = node => (node?.textContent||"").replace(/\s+/g," ").trim().slice(0,140);
  const cardSelector="ytmusic-two-row-item-renderer,ytmusic-responsive-list-item-renderer,ytmusic-multi-row-list-item-renderer,ytmusic-card-shelf-renderer";
  const shelfSelector="ytmusic-carousel-shelf-renderer,ytmusic-grid-renderer,ytmusic-shelf-renderer,ytmusic-immersive-carousel-shelf-renderer,ytmusic-music-shelf-renderer";
  function route(row){
    const links=[...row.querySelectorAll("a[href]")];
    const anchor=links.find(a=>/^(watch|playlist)$/.test(a.pathname.slice(1)))||
      links.find(a=>a.pathname.startsWith("/browse/VL"))||
      links.find(a=>a.pathname.startsWith("/browse/MPRE"));
    if(!anchor || anchor.origin!==location.origin)return null;
    const url=new URL(anchor.href);
    const video=url.searchParams.get("v"), list=url.searchParams.get("list");
    if(url.pathname==="/watch"&&/^[\w-]{11}$/.test(video||""))
      return "/watch?v="+video+(list&&/^[\w-]+$/.test(list)?"&list="+list:"");
    if(list&&/^[\w-]{2,180}$/.test(list))return "/playlist?list="+list;
    if(/^\/browse\/VL[\w-]+$/.test(url.pathname))return "/playlist?list="+url.pathname.slice(10);
    if(/^\/browse\/MPRE[\w-]+$/.test(url.pathname))return url.pathname;
    return null;
  }
  function card(row){
    const path=route(row);
    if(!path)return;
    const title=clean(row.querySelector(".title,.song-title,.primary-text,.flex-columns .flex-column:first-child"))||
      clean(row.querySelector("a[href*='watch?']:not(:empty),a[href*='playlist?']:not(:empty)"));
    if(!title)return;
    const byline=row.querySelector(".subtitle,.byline,.secondary-flex-columns,.secondary-text,.flex-columns .flex-column:nth-child(2)");
    const subtitle=clean(byline)||[...row.querySelectorAll('a[href*="channel/"]')].map(clean).filter(Boolean).slice(0,3).join(", ");
    const img=[...row.querySelectorAll("img")].map(x=>x.currentSrc||x.src)
      .find(x=>/^https:\/\/[\w.-]+\.(ytimg\.com|googleusercontent\.com|ggpht\.com)\//.test(x));
    const video=new URL(path,location.origin).searchParams.get("v");
    const cover=img||(video?"https://i.ytimg.com/vi/"+video+"/hqdefault.jpg":"");
    return {path,title,subtitle,cover,playlist:!video};
  }
  function read(){
    const sections=[];
    const shelves=[...document.querySelectorAll(shelfSelector)].filter(x=>!x.closest("ytmusic-search-page,ytmusic-player-page,ytmusic-guide-renderer,ytmusic-playlist-shelf-renderer"));
    for(const shelf of shelves){
      const title=clean(shelf.querySelector("ytmusic-carousel-shelf-basic-header-renderer .title,ytmusic-header-renderer .title,#header .title,.header .title,h2, .title"));
      if(!title)continue;
      const seen=new Set(),items=[];
      for(const node of shelf.querySelectorAll(cardSelector)){
        const item=card(node);
        if(!item||seen.has(item.path))continue;
        seen.add(item.path);
        items.push(item);
        if(items.length===20)break;
      }
      if(!items.length)continue;
      const kind=/ouvir (de novo|novamente)|recentes|de volta|volte a ouvir|escutar de novo|ouça novamente|replay|listen again|recently played|histórico/i.test(title)?"recent":
        /\bmix(es)?\b|misturas/i.test(title)||items.filter(x=>x.playlist&&/\bmix\b/i.test(x.title)).length>=3?"mix":"suggested";
      sections.push({title,kind,items});
    }
    return sections.slice(0,16);
  }
  globalThis.galantFeed={read,route,cardSelector};
})();
