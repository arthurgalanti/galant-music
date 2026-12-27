import React,{useState,useEffect,useRef} from "react";
import {createRoot} from "react-dom/client";
import {HubConnectionBuilder,HttpTransportType,LogLevel} from "@microsoft/signalr";
import {AudioLines,Search,Monitor,Play,Pause,SkipBack,SkipForward,Volume2,VolumeX,Heart,Shuffle,Repeat,Repeat1,ListMusic,ListPlus,House,ChevronDown,ArrowLeft,Library,Trash2,QrCode,RefreshCw,Music2,ChevronRight} from "lucide-react";
import "./style.css";
import Home,{Cover} from "./Home.jsx";
import Talk from "./Talk.jsx";

const token=location.hash.slice(1);
window.addEventListener("hashchange",()=>{if(location.hash)location.reload()});
if(token) history.replaceState(null,"","/");
let key=token;
try {
  if(token) localStorage.setItem("device",token);
  else key=localStorage.getItem("device");
}catch{}
const hub=new HubConnectionBuilder().withUrl("/remote",{transport:HttpTransportType.WebSockets,skipNegotiation:true})
 .configureLogging(LogLevel.None).build();
const clock=s=>Math.floor((s||0)/60)+":"+String(Math.floor((s||0)%60)).padStart(2,"0");
const pages=[["home","Início",House],["search","Buscar",Search],["queue","Fila",ListMusic],["library","Biblioteca",Library]];
const tips={
  offline:"Carregue a extensão no navegador do PC.",
  closed:"Abra o YouTube Music no computador.",
  reload:"Atualize a aba do YouTube Music no PC.",
  loading:"Aguarde o YouTube Music carregar.",
  ready:"Escolha uma faixa na busca ou inicie pelo PC."
};
function Button({label,icon:Icon,active=false,size=23,...props}){
  return <button type="button" aria-label={label} title={label} data-active={active} {...props}><Icon size={size} fill={props.className?.includes("solid")||active&&Icon===Heart?"currentColor":"none"}/></button>;
}
function Range({label,value,disabled,onCommit,display=false}){
  const [edit,set]=useState(null);
  const amount=edit??value;
  const pending=useRef(null),debounce=useRef(),ack=useRef();
  function flush(){
    clearTimeout(debounce.current);
    if(pending.current===null)return;
    const next=pending.current;
    pending.current=null;
    onCommit(String(next));
    clearTimeout(ack.current);
    ack.current=setTimeout(()=>set(null),2200);
  }
  function change(event){
    pending.current=event.currentTarget.valueAsNumber;
    set(pending.current);
    clearTimeout(ack.current);
    clearTimeout(debounce.current);
    debounce.current=setTimeout(flush,display?90:450);
  }
  useEffect(()=>{
    if(pending.current===null&&edit===value){clearTimeout(ack.current);set(null)}
  },[value,edit]);
  useEffect(()=>()=>{clearTimeout(debounce.current);clearTimeout(ack.current)},[]);
  return <><input className="range" type="range" min="0" max="100" value={amount} disabled={disabled} aria-label={label}
    style={{"--amount":amount+"%"}} onChange={change} onPointerUp={flush} onKeyUp={flush} onPointerCancel={flush} onBlur={flush}/>
    {display&&<span>{amount}%</span>}</>;
}
function PairPhone(){
  const [code,type]=useState(""),[error,report]=useState("");
  async function pair(event){
    event.preventDefault();
    try{
      const res=await fetch("/pair",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code})});
      if(!res.ok)return report("Código incorreto ou expirado. Gere outro no PC.");
      const data=await res.json();
      localStorage.setItem("device",data.key);
      location.reload();
    }catch{report("Não foi possível conectar. Confira a rede Wi-Fi.")}
  }
  return <section className="empty"><QrCode size={60}/><h1>Conecte seu celular</h1>
    {location.protocol==="https:"?<>
      <p>Abra o Galant Music no PC, clique em <b>Código Android</b> e digite os 8 números.</p>
      <form onSubmit={pair}><input aria-label="Código Android" inputMode="numeric" autoComplete="one-time-code" placeholder="Código de 8 dígitos" required maxLength="8" value={code} onChange={e=>type(e.target.value.replace(/\D/g,""))}/>
        <button disabled={code.length!==8} type="submit">Conectar</button></form>
      {error&&<p role="alert">{error}</p>}
    </>:<p>Abra o Galant Music no computador e leia o QR Code com a câmera do celular.</p>}
  </section>
}
function App(){
  const [status,connect]=useState(key?"connecting":"pair");
  const [track,setTrack]=useState({}),[page,show]=useState("home"),[msg,say]=useState("");
  const [query,type]=useState(""),[busy,wait]=useState(false),[lists,update]=useState({});
  const timeout=useRef(),volume=useRef(60),feedTime=useRef(),prior=useRef("home");
  const [section,expand]=useState(null),[loading,loadingHome]=useState(false);
  function toast(m){say(m);clearTimeout(timeout.current);timeout.current=setTimeout(()=>say(""),3400)}
  useEffect(()=>{
    let stopped=false,connecting=false,timer;
    function revoke(){
      stopped=true;
      try{localStorage.removeItem("device")}catch{}
      connect("pair");hub.stop();
    }
    hub.on("revoked",revoke);
    hub.on("update",json=>{
      const data=JSON.parse(json);
      if(data.status)setTrack(data);
      if(data.message){toast(data.message);wait(false)}
      if(data.list==="home"){clearTimeout(feedTime.current);loadingHome(false)}
      if(data.list){update(prev=>({...prev,[data.list]:data.results}));if(data.list==="search")wait(false)}
    });
    async function start(){
      if(stopped||connecting||hub.state!=="Disconnected")return;
      connecting=true;
      try{
        await hub.start();
        if(await hub.invoke("Join",key))connect("live");else revoke();
      }catch{if(!stopped){connect("lost");await hub.stop();retry()}}
      finally{connecting=false}
    }
    function retry(){clearTimeout(timer);if(!stopped)timer=setTimeout(start,2600)}
    hub.onclose(()=>{if(!stopped){connect("lost");retry()}});
    if(key)start();
    document.addEventListener("visibilitychange",()=>{if(!document.hidden&&key)start()});
    return ()=>{stopped=true;clearTimeout(timer);hub.stop()};
  },[]);
  const live=status==="live",ready=live&&(track.status==="ready"||track.status==="loading"),enabled=ready&&!!(track.title||track.duration||track.playing);
  async function send(action,value){
    if(!ready)return toast("Confira a conexão com o YouTube Music.");
    try{await hub.invoke("Send",{action,value})}catch{wait(false);toast("Não foi possível enviar o comando.")}
  }

  function refresh(force=true){
    clearTimeout(feedTime.current);
    loadingHome(true);
    send(force?"refreshHome":"home");
    feedTime.current=setTimeout(()=>loadingHome(false),21000);
  }
  useEffect(()=>{
    if(ready){refresh(false);const id=setInterval(()=>{if(!document.hidden)refresh(false)},600000);return ()=>{clearInterval(id);clearTimeout(feedTime.current)}}
    update({});
  },[ready,track.version]);
  function browse(tab){
    if(tab==="player"&&page!=="player")prior.current=page;
    show(tab);
    if(tab==="library")send(tab);
    window.scrollTo(0,0);
  }
  function select(item){
    send(item.queue?"select":"pick",item.id);
    browse("player");
  }
  const list=page==="queue"?track.queue:page==="collection"?section?.items:lists[page];
  const pct=track.duration?Math.min(100,Math.floor(100*track.time/track.duration)):0;
  const repeatOne=/uma|one|1 faixa/i.test(track.repeat);
  const repeat=track.repeat&&!/desativad|off|ativar repetição|enable/i.test(track.repeat);
  const hint=!live?"Confira a conexão com o PC.":tips[track.status];
  const toggle=(mini=false)=><Button icon={track.playing?Pause:Play} size={mini?24:32} className={mini?"solid":"solid play"} label={track.playing?"Pausar":"Tocar"} disabled={!enabled} onClick={()=>send("toggle")}/>;
  const next=<Button icon={SkipForward} size={24} className="solid" label="Próxima" disabled={!enabled} onClick={()=>send("next")}/>;
  return <main className={"screen "+page}>
    {page==="player"?<header>
      <Button icon={ChevronDown} label="Minimizar" onClick={()=>browse(prior.current)}/>
      <div className="device"><Monitor size={16}/>{ready?"PC conectado":"Galant Remote"}</div>
      <Button icon={ListMusic} label="Ver fila" onClick={()=>browse("queue")}/>
    </header>:<header>
      <button className="brand" onClick={()=>browse("home")} aria-label="Galant Music">
        <img src="/galant.png" alt=""/><span>Galant Music<small>GALANT REMOTE</small></span>
      </button>
      <div className="actions">
        <span className={"status "+(ready?"on":"")} aria-label={ready?"PC conectado":"Desconectado"}><Monitor size={21}/><i/></span>
        <Button icon={Search} label="Pesquisar músicas" onClick={()=>browse("search")}/>
      </div>
    </header>}
    {status==="pair"?<PairPhone/>:<>
    {page==="home"?<Home sections={lists.home} queue={track.queue} refresh={()=>refresh()} busy={loading} ready={ready} tip={hint} search={()=>browse("search")} pick={select}
      expand={s=>{expand(s);browse("collection")}}/>:
    page==="player"?<section className="now">
      <Cover key={track.cover} item={track} large/>
      <div className="metadata"><div>
        <h1>{track.title||"Nada tocando"}</h1><p>{track.artist||hint}</p>
      </div><Button icon={Heart} label="Curtir" active={track.liked} disabled={!enabled} size={26} onClick={()=>send("like")}/></div>
      <div className="timeline">
        <Range label="Posição" value={pct} disabled={!enabled||!track.duration} onCommit={value=>send("seek",value)}/>
        <div><span>{clock(track.time)}</span><span>{clock(track.duration)}</span></div>
      </div>
      <div className="controls">
        <Button icon={Shuffle} label="Aleatório" active={track.shuffle} disabled={!enabled} onClick={()=>send("shuffle")}/>
        <Button icon={SkipBack} size={24} className="solid" label="Anterior" disabled={!enabled} onClick={()=>send("previous")}/>
        {toggle()}{next}
        <Button icon={repeatOne?Repeat1:Repeat} label="Repetir" active={!!repeat} disabled={!enabled} onClick={()=>send("repeat")}/>
      </div>
      <div className="volume">
        <Button icon={track.volume?Volume2:VolumeX} size={21} label={track.volume?"Silenciar":"Restaurar volume"} disabled={!enabled} onClick={()=>{
          if(track.volume)volume.current=track.volume;
          send("volume",String(track.volume?0:volume.current))
        }}/>
        <Range label="Volume" display value={track.volume||0} disabled={!enabled} onCommit={value=>send("volume",value)}/>
      </div>
    </section>:<section className="browser">
      <div className="sectionTitle">
        {page==="collection"&&<Button icon={ArrowLeft} label="Voltar" onClick={()=>browse("home")}/>}
        <h1>{{queue:"Fila de reprodução",search:"Buscar",library:"Suas playlists",collection:section?.title}[page]}</h1>
        {["library","queue"].includes(page)&&<Button icon={RefreshCw} label="Atualizar" onClick={()=>send(page)}/>}
      </div>
      {page==="search"&&<form onSubmit={e=>{e.preventDefault();if(!query.trim()||busy||!ready)return;document.activeElement?.blur();wait(true);send("search",query.trim());setTimeout(()=>wait(false),16000)}}>
        <input autoFocus placeholder="Música, artista ou playlist" value={query} onChange={e=>type(e.target.value)} maxLength="120" aria-label="Pesquisar" type="search"/>
        <button aria-label="Buscar no PC" disabled={busy}><Search/></button></form>}
      {!ready?<p>{hint}</p>:page==="search"&&busy?<p>Buscando no YouTube Music…</p>:!list?.length?
      <p>{page==="library"?"Abra a barra lateral do YouTube Music no PC para carregar suas playlists.":page==="queue"?"Nenhuma música na fila.":list?"Nenhum resultado disponível.":"Pesquise no YouTube Music do computador."}</p>:
      list.map(item=><div key={item.id} className="row">
        <button className="track" data-active={item.selected} onClick={()=>{if(page==="collection")select(item);else{send("select",item.id);browse("player")}}}>
          <Cover key={item.cover} item={item}/>
          <span><b>{item.title}</b><small>{item.subtitle||(item.playlist?"Playlist":"Música")}</small></span>
          {item.selected&&<AudioLines/>}
        </button>
        {page==="queue"&&<Button icon={Trash2} size={19} label="Remover da fila" onClick={()=>send("remove",item.id)}/>}
        {page==="search"&&<Button icon={ListPlus} label="Adicionar à fila" onClick={()=>send("enqueue",item.id)}/>}
      </div>)}
    </section>}
    <footer>
      {page!=="player"&&<div className="mini">
        <button className="track" aria-label="Abrir player" onClick={()=>browse("player")}>
          <Cover item={track} key={track.cover}/>
          <span><b>{track.title||"Nada tocando"}</b><small>{track.artist||hint}</small></span>
        </button>
        {toggle(true)}{next}<div className="progress" style={{width:pct+"%"}}/>
      </div>}
      <nav>{pages.map(([id,name,Icon],i)=><React.Fragment key={id}>
        {i===2&&<Talk access={key} live={live} toast={toast}/>}
        <button onClick={()=>browse(id)} data-active={page===id||page==="collection"&&id==="home"}><Icon size={23} fill={id==="home"&&page==="home"?"currentColor":"none"}/>{name}</button>
      </React.Fragment>)}</nav>
    </footer></>}
    {msg&&<div className="toast" role="status">{msg}</div>}
  </main>
}
createRoot(document.getElementById("root")).render(<App/>);
