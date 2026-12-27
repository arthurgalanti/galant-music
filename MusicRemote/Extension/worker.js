const match = "https://music.youtube.com/*";
let helper,loadingHome,cachedHome;
const choices=new Map();
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// Read a fresh Home without navigating away from the song or touching the user's scroll position.
async function freshShelves(){
  const url="https://music.youtube.com/";
  const page=await chrome.tabs.create({url,active:false});
  helper=page.id;
  try{
    let shelves=[];
    for(let step=0;step<30;step++){
      await sleep(450);
      const tab=await chrome.tabs.get(page.id);
      if(tab.active)break;
      if(!tab.url||tab.url==="about:blank")continue;
      if(new URL(tab.url).pathname!=="/")break;
      try {
        const [frame]=await chrome.scripting.executeScript({target:{tabId:page.id},func:()=>{
          if(!globalThis.galantFeed||location.pathname!=="/")return [];
          const sections=globalThis.galantFeed.read();
          const shelves=document.querySelectorAll("ytmusic-carousel-shelf-renderer, ytmusic-grid-renderer");
          if(shelves.length){
            const index=globalThis.nextShelf||0;
            const shelf=shelves[Math.min(index,shelves.length-1)];
            shelf.scrollIntoView({block:"center",behavior:"instant"});
            shelf.querySelector("ytmusic-carousel #items")?.scrollBy({left:500,behavior:"instant"});
            if(index>=shelves.length-1)window.scrollTo(0,document.documentElement.scrollHeight);
            globalThis.nextShelf=index+1;
          }
          return sections;
        }});
        shelves=frame.result||[];
        if(shelves.length>=8&&shelves.some(x=>x.kind==="mix"&&x.items.some(i=>i.cover))&&step>=11)break;
        if(shelves.length&&step>=18)break;
      }catch{/* Page is still loading. */}
    }
    return shelves;
  }finally{
    const tab=await chrome.tabs.get(page.id).catch(()=>null);
    if(tab&&!tab.active&&tab.url===url)await chrome.tabs.remove(page.id).catch(()=>{});
    helper=undefined;
  }
}
async function getHome(refresh){
  if(loadingHome)return loadingHome;
  if(!refresh && cachedHome && cachedHome.source===target && Date.now()-cachedHome.updated<600000)return cachedHome;
  loadingHome=(async()=>{
    const source=target;
    const current=await player({action:"feed"}).catch(()=>[]);
    const loaded=!refresh&&current?.some(x=>x.kind==="mix"&&x.items.some(i=>i.cover))&&current?.some(x=>x.kind==="suggested")&&
      (current.length>=5||current.some(x=>x.kind==="mix"&&x.items.some(i=>i.playlist)));
    const fresh=loaded?current:await freshShelves().catch(()=>[]);
    const merged=new Map();
    for(const group of [...fresh,...(current||[])]){
      const prior=merged.get(group.title);
      if(!prior)merged.set(group.title,group);
      else{
        const byPath=new Map(prior.items.map(i=>[i.path,i]));
        for(const item of group.items)if(!byPath.get(item.path)?.cover)byPath.set(item.path,item);
        prior.items=Array.from(byPath.values());
      }
    }
    const sections=Array.from(merged.values()).slice(0,16);
    if(!sections.length)return {list:"home",results:[],message:"Não consegui ler o Início. Abra o YouTube Music no PC e tente atualizar."};
    const results=[];
    let count=0;
    for(const section of sections){
      const items=section.items.slice(0,16).map(({path,...card})=>{
        const id=String(Date.now())+String(count++).padStart(4,"0");
        choices.set(id,path);
        return {...card,id};
      });
      results.push({...section,items});
    }
    while(choices.size>800)choices.delete(choices.keys().next().value);
    cachedHome={list:"home",results,updated:Date.now(),source};
    return cachedHome;
  })();
  try{return await loadingHome}finally{loadingHome=undefined}
}
let socket, target, polling=false, last="", sent=0;
let volumeSequence=0;
async function setVolume(value){
  const id=target;
  const n=Number(value);
  if(!id||!Number.isInteger(n)||n<0||n>100)return;
  const seq=++volumeSequence;
  const apply=async()=>{
    const [frame]=await chrome.scripting.executeScript({
      target:{tabId:id},world:"MAIN",args:[n],func:level=>{
        const video=document.querySelector("video.html5-main-video")||document.querySelector("video");
        if(!video)return false;
        const player=document.querySelector("#movie_player")||document.querySelector(".html5-video-player");
        // Let YouTube update its saved level before correcting the media element.
        if(typeof player?.setVolume==="function"){
          if(level>0)player.unMute?.();
          player.setVolume(level);
          if(!level)player.mute?.();
        }
        if(Math.round(video.volume*100)!==level)video.volume=level/100;
        if(video.muted!==(level===0))video.muted=level===0;
        return true;
      }
    });
    if(!frame?.result)await player({action:"volume",value});
  };
  try{await apply()}catch{await player({action:"volume",value})}
  if(seq!==volumeSequence || target!==id)return;
  await poll();
  await sleep(450);
  if(seq!==volumeSequence || target!==id)return;
  const state=await player({action:"state"});
  if(state.volume!==n && seq===volumeSequence && target===id)await apply();
  await poll();
}
const send = data => {
  if(socket?.readyState===WebSocket.OPEN) socket.send(data);
};
async function player(message) {
  if (!target) throw Error("Sem aba");
  const id=target;
  try{return await chrome.tabs.sendMessage(id,message)}
  catch(e){
    if(message.action!=="state" || !/Receiving end does not exist/.test(e.message))throw e;
    // A tab already open before the extension update has no current listener.
    await chrome.scripting.executeScript({target:{tabId:id},files:["feed.js","player.js"]});
    return chrome.tabs.sendMessage(id,message);
  }
}
async function poll(){
  if(polling || socket?.readyState!==WebSocket.OPEN) return;
  polling=true;
  try {
    const tabs=(await chrome.tabs.query({url:match})).filter(t=>t.id!==helper);
    const tab=tabs.find(t=>t.audible && t.id===target) || tabs.find(t=>t.audible) || tabs.find(t=>t.id===target) || tabs[0];
    target=tab?.id;
    const snapshot=tab?await player({action:"state"}):{status:"closed"};
    const json=JSON.stringify(snapshot);
    if(json!==last || Date.now()-sent>9000){
      send(json===last?"ping":json);
      last=json;
      sent=Date.now();
    }
  } catch {
    send('{"status":"reload"}');
    last="";
  } finally { polling=false; }
}
function connect(){
  if(socket && socket.readyState<2) return;
  socket=new WebSocket("ws://127.0.0.1:17531/ext");
  socket.onopen=()=>{last="";poll()};
  socket.onclose=()=>setTimeout(connect,4000);
  socket.onmessage=async event=>{
    try{
      const cmd=JSON.parse(event.data);
      if(cmd.action==="volume"){await setVolume(cmd.value);return}
      if(cmd.action==="home"||cmd.action==="refreshHome"){
        const result=await getHome(cmd.action==="refreshHome");
        send(JSON.stringify(result));
        return;
      }
      if(cmd.action==="pick"){
        const path=choices.get(cmd.value);
        if(!path){send(JSON.stringify({message:"Atualize o Início e escolha novamente."}));return}
        const result=await player({action:"openCard",value:path}).catch(()=>null);
        if(result)send(JSON.stringify(result));
        return;
      }
      const result=await player(cmd);
      if(result) send(JSON.stringify(result));
      await poll();
    } catch { send(JSON.stringify({message:"Atualize a aba do YouTube Music no PC."})); }
  };
}
chrome.action.onClicked.addListener(async()=>{
  const [tab]=await chrome.tabs.query({url:match});
  if(tab){ target=tab.id;await chrome.tabs.update(target,{active:true});await chrome.windows.update(tab.windowId,{focused:true}); }
  else await chrome.tabs.create({url:"https://music.youtube.com/"});
});
chrome.runtime.onMessage.addListener((msg,sender)=>{
  if(msg==="active" && sender.tab?.id!==helper && sender.tab?.url?.startsWith("https://music.youtube.com/")){
    target=sender.tab.id;
    connect();
    poll();
  }
});
chrome.runtime.onStartup.addListener(connect);
chrome.alarms.onAlarm.addListener(alarm=>{if(alarm.name==="reconnect")connect()});
chrome.runtime.onInstalled.addListener(()=>{
  chrome.alarms.create("reconnect",{periodInMinutes:1});
  connect();
});
setInterval(poll,1000);
connect();
