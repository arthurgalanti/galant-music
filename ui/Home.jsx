import React,{useState} from "react";
import {ChevronRight,Play,RefreshCw,AudioLines,Music2,Search} from "lucide-react";

export function Cover({item,large=false}){
  const [index,next]=useState(0);
  const cover=item.cover;
  const hi=cover?.replace(/=w(\d+)-h(\d+)/,(_,w,h)=>Number(w)<(large?640:320)&&w===h?(large?"=w640-h640":"=w320-h320"):_)
    .replace(/\/vi\/([\w-]{11})\/(?:default|mqdefault|sddefault)\.jpg.*$/,"/vi/$1/hqdefault.jpg");
  const src=[...new Set([hi,cover,...(item.images||[])].filter(Boolean))][index];
  return <div className={large?"cover art":"cover"}>
    <Music2/>
    {src&&<img loading={large?"eager":"lazy"} alt={large?"Capa do álbum":""} src={src} onError={()=>next(x=>x+1)}/>}
  </div>
}
function Shelf({section,pick,expand}){
  const rows=section.items;
  return <section className="shelf">
    <div className="sectionTitle"><h2>{section.title}</h2><button onClick={()=>expand(section)} aria-label={"Ver todos • "+section.title}><ChevronRight size={19}/></button></div>
    {section.compact?<div className="quick">{rows.map(item=>
      <button key={item.id} className="quickItem" onClick={()=>pick(item)}>
        <Cover item={item}/><span><b>{item.title}</b><small>{item.subtitle||"Música"}</small></span>
        <Play size={16} fill="currentColor"/>
      </button>)}</div>:
    <div className="carousel">{rows.map(item=>
      <button key={item.id} className="tile" onClick={()=>pick(item)}>
        <Cover item={item}/><b>{item.title}</b><small>{item.subtitle||(item.playlist?"Playlist":"Música")}</small>
      </button>)}</div>}
  </section>
}

export default function Home({sections,queue,refresh,busy,pick,expand,ready,tip,search}){
  const [filter,choose]=useState("Tudo");
  const groups=sections||[],mixes=groups.filter(x=>x.kind==="mix"),recent=groups.filter(x=>x.kind==="recent");
  const suggested=groups.filter(x=>x.kind==="suggested");
  const tracks=suggested.flatMap(x=>x.items).filter(x=>!x.playlist);
  const rows=[];
  if(mixes.length)rows.push({...mixes[0],title:mixes[0].items.some(i=>i.playlist)?"Seus mixes":mixes[0].title});
  if(suggested.length){
    const compact=tracks.length>=4;
    rows.push({title:"Recomendações recentes",kind:"suggested",compact,items:compact?tracks.slice(0,16):suggested[0].items});
    if(recent.length)rows.push({...recent[0],title:"Ouvir novamente"});
    rows.push(...suggested.slice(compact?0:1).filter(s=>!compact||s.items.some(i=>i.playlist)||!tracks.slice(0,16).includes(s.items[0])));
  }
  else if(recent.length)rows.push({...recent[0],title:"Ouvir novamente"});
  rows.push(...mixes.slice(1),...recent.slice(1));
  const chips=["Tudo","Mixes","Recentes","Playlists","Músicas"];
  const filtered=rows.map(s=>({...s,items:s.items.filter(x=>filter==="Playlists"?x.playlist:filter==="Músicas"?!x.playlist:true)}))
    .filter(s=>s.items.length&&(filter==="Mixes"?s.kind==="mix":filter==="Recentes"?s.kind==="recent"||s.title==="Recomendações recentes":true));
  return <>
    <div className="filters">{chips.map(chip=><button key={chip} aria-pressed={filter===chip} onClick={()=>choose(chip)}>{chip}</button>)}</div>
    {busy&&<div role="status" className="loading"><span/></div>}
    {ready&&filtered.map((s,i)=><Shelf section={s} pick={pick} expand={expand} key={s.title+i}/>)}
    {ready&&busy&&!filtered.length&&<div className="skeleton"><i/><i/><i/><i/></div>}
    {(!ready||(!filtered.length&&!busy))&&<div className="empty">
      <AudioLines size={34}/><h2>{ready?"Nenhum item nesta seleção":"Conecte o computador"}</h2>
      <p>{ready?"Atualize as sugestões do YouTube Music ou pesquise pelo nome.":tip}</p>
      {ready&&<button onClick={refresh}><RefreshCw size={16}/>Atualizar Início</button>}
    </div>}
    {ready&&queue?.length>queue?.findIndex(i=>i.selected)+1&&filter==="Tudo"&&<Shelf section={{title:"A seguir",compact:true,items:queue.slice(Math.max(0,queue.findIndex(i=>i.selected)+1)).slice(0,12).map(item=>({...item,queue:true}))}} pick={pick} expand={expand}/>}
    {ready&&!!filtered.length&&<div className="more"><button onClick={refresh} disabled={busy}><RefreshCw size={16}/>Atualizar recomendações</button><button onClick={search}><Search size={16}/>Pesquisar</button></div>}
  </>
}
