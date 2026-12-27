import React,{useEffect,useRef,useState} from "react";
import {Mic,X,ShieldCheck} from "lucide-react";
import IPhoneSetup,{isAppleMobile} from "./IPhoneSetup.jsx";

export default function Talk({access,live,toast}){
  const [phase,set]=useState("idle"),[guide,show]=useState(false);
  const [hasApk,setHasApk]=useState(false);
  useEffect(()=>{
    if(!guide||isAppleMobile)return;
    const controller=new AbortController();
    fetch("/android",{signal:controller.signal})
      .then(res=>res.json()).then(data=>setHasApk(data.available===true)).catch(()=>{});
    return ()=>controller.abort();
  },[guide]);
  const active=useRef(null);
  function stop(reason){
    const state=active.current;
    if(!state)return;
    active.current=null;
    clearTimeout(state.timeout);
    state.stream?.getTracks().forEach(t=>t.stop());
    state.node?.disconnect();
    state.context?.close().catch(()=>{});
    state.socket?.close();
    set("idle");
    if(typeof reason==="string")toast(reason);
  }
  useEffect(()=>{
    const hide=()=>{if(document.hidden)stop()};
    window.addEventListener("pagehide",stop);
    window.addEventListener("blur",stop);
    document.addEventListener("visibilitychange",hide);
    return ()=>{
      stop();
      window.removeEventListener("pagehide",stop);
      window.removeEventListener("blur",stop);
      document.removeEventListener("visibilitychange",hide);
    }
  },[]);
  useEffect(()=>{if(!live)stop()},[live]);
  async function begin(e){
    if(active.current||e.isPrimary===false||e.button>0)return;
    if(location.protocol!=="https:"){show(true);return}
    if(!live)return toast("Conecte o celular ao PC.");
    if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)return toast("O microfone exige HTTPS confiável. Confira o certificado.");
    if(e.pointerId!==undefined)e.currentTarget.setPointerCapture(e.pointerId);
    const state={};
    active.current=state;
    set("waiting");
    try{
      const context=state.context=new AudioContext({sampleRate:24000});
      const wake=context.resume();
      wake.catch(()=>{});
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1}});
      if(active.current!==state){stream.getTracks().forEach(t=>t.stop());return}
      state.stream=stream;
      stream.getAudioTracks()[0].onended=()=>{if(active.current===state)stop()};
      await wake;
      await context.audioWorklet.addModule("/voice.js");
      if(active.current!==state)return;
      const ws=state.socket=new WebSocket("wss://"+location.host+"/talk");
      state.timeout=setTimeout(()=>{if(active.current===state)stop("Sem resposta do PC.")},6000);
      ws.onopen=()=>{if(active.current===state)ws.send(access)};
      ws.onmessage=event=>{
        if(event.data!=="ok"||active.current!==state)return;
        clearTimeout(state.timeout);
        const node=state.node=new AudioWorkletNode(context,"galant-voice",{numberOfOutputs:0});
        node.port.onmessage=({data})=>{
          if(active.current===state&&ws.readyState===1&&ws.bufferedAmount<9600)ws.send(data);
        };
        context.createMediaStreamSource(stream).connect(node);
        set("live");
      };
      ws.onclose=event=>{if(active.current===state)stop(event.code===1008?"Microfone em uso.":"Confira a saída de áudio do PC.")};
    }catch(err){
      console.warn("Microfone",err.name,err.message);
      if(active.current===state)stop(err.name==="NotAllowedError"?"Permita o microfone no navegador e segure de novo.":"Não foi possível abrir o microfone.");
    }
  }
  return <>
    <button type="button" className={"talk "+phase} aria-label="Segure para falar" aria-pressed={phase==="live"}
      onPointerDown={begin} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onContextMenu={e=>e.preventDefault()} onKeyDown={e=>{if(!e.repeat&&[" ","Enter"].includes(e.key)){e.preventDefault();begin(e)}}}
      onKeyUp={e=>{if([" ","Enter"].includes(e.key))stop()}}>
      <span><Mic size={22} strokeWidth={2.4}/></span>{phase==="live"?"Ao vivo":phase==="waiting"?"Abrindo…":"Falar"}
    </button>
    {phase!=="idle"&&<div className="talking" role="status"><Mic size={18}/>{phase==="live"?"Falando no PC • solte para parar":"Conectando microfone…"}</div>}
    {guide&&<div className="shade" onClick={()=>show(false)}>
      <article className="guide" role="dialog" aria-label="Configurar microfone" onClick={e=>e.stopPropagation()}>
        <button aria-label="Fechar" onClick={()=>show(false)}><X/></button>
        {isAppleMobile?<IPhoneSetup access={access} live={live}/>:<>
        <ShieldCheck size={34}/><h2>Fale pelo PC</h2>
        {hasApk?<><p>Use o app Galant Remote para Android sem instalar um certificado no celular.</p>
        <ol>
          <li>Instale o arquivo <b>Galant-Remote.apk</b> da pasta do Galant Music no PC. Prefira transferir por USB.</li>
          <li>No PC, clique em <b>Código Android</b>. Abra o app e digite o código.</li>
          <li>Permita o microfone e segure <b>Falar</b>. Solte para parar.</li>
        </ol>
        <a href="/Galant-Remote.apk" download="Galant-Remote.apk">Baixar app para Android</a>
        <small>O download na rede local usa HTTP. Verifique o SHA-256 do APK com o PC antes de instalar. O controle de música continua disponível no navegador.</small>
        </>:<>
          <p>O controle de música já funciona. Para falar pelo navegador, use o QR com microfone e HTTPS.</p>
          <ol>
            <li>No PC, clique em <b>Salvar certificado público para o celular</b>.</li>
            <li>Transfira o arquivo por USB e instale o certificado somente se confiar nesse PC.</li>
            <li>Leia o <b>QR com microfone</b> e segure <b>Falar</b>. Permita o microfone e solte para parar.</li>
          </ol>
          <small>Não ignore avisos de segurança. Se já tem o app Android configurado para este PC, abra o app para falar sem instalar o certificado.</small>
        </>}
        </>}
      </article>
    </div>}
  </>;
}
