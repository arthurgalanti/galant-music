import React,{useEffect,useState} from "react";
import {CheckCircle2,Smartphone} from "lucide-react";

export const isAppleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);

// Derive the destination locally. Never accept a redirect URL from HTTP.
function voiceSite(){
  const site=new URL("/",location.href);
  site.protocol="https:";
  site.port=String(Number(location.port)+2);
  return site;
}

export default function IPhoneSetup({access,live}){
  const [attempt,retry]=useState(0);
  const [status,update]=useState("checking");
  useEffect(()=>{
    const again=()=>{if(!document.hidden)retry(n=>n+1)};
    document.addEventListener("visibilitychange",again);
    window.addEventListener("pageshow",again);
    return ()=>{
      document.removeEventListener("visibilitychange",again);
      window.removeEventListener("pageshow",again);
    };
  },[]);
  useEffect(()=>{
    update("checking");
    const image=new Image();
    const timer=setTimeout(()=>finish("failed"),4500);
    function cleanup(){
      clearTimeout(timer);
      image.onload=image.onerror=null;
    }
    function finish(value){cleanup();update(value)}
    image.onload=()=>finish("ready");
    image.onerror=()=>finish("failed");
    image.referrerPolicy="no-referrer";
    image.src=new URL("/galant.png",voiceSite()).href;
    return cleanup;
  },[attempt]);

  function open(){
    if(!live || status!=="ready")return;
    const site=voiceSite();
    site.hash=access;
    location.replace(site.href);
  }
  return <section className="ios-setup">
    <div className="eyebrow"><Smartphone size={18}/> SAFARI · {location.hostname}</div>
    {status==="ready"?<>
      <h2>Conexão pronta</h2>
      <p className="confirmed" role="status"><CheckCircle2 size={16} style={{display:"inline"}}/> Conexão HTTPS verificada</p>
      <p>Abra o controle e segure <b>Falar</b>. Se o Safari pedir permissão, toque em <b>Permitir</b> e segure de novo.</p>
      <button type="button" className="open-voice" disabled={!live} onClick={open}>{live?"Abrir com microfone":"Reconectando ao PC…"}</button>
      <small>Salve a página que abrir nos Favoritos para usar da próxima vez.</small>
    </>:<>
      <h2>Falar pelo iPhone</h2>
      <p>Faça uma vez no Safari. O som sai no computador enquanto você segura <b>Falar</b>.</p>
      {status==="checking" && attempt===0?<p role="status">Verificando a conexão segura…</p>:<>
        <ol>
          <li><b>Baixe o certificado do seu PC</b>
            <p>No Safari, toque em <b>Permitir</b> para baixar o perfil.</p>
            <a href="/Galant-Music.cer">Baixar certificado</a>
          </li>
          <li><b>Ajustes → Perfil Baixado</b>
            <p>Nos detalhes, confira o SHA-256 com o painel do PC. Só instale se for idêntico e houver apenas o certificado Galant Remote local {location.hostname}.</p>
          </li>
          <li><b>Ajustes → Geral → Sobre → Certificados Confiáveis</b>
            <p>Ative a confiança apenas para esse certificado e volte ao Safari.</p>
          </li>
        </ol>
        <button type="button" className="check-voice" disabled={status==="checking"} onClick={()=>retry(n=>n+1)}>
          {status==="checking"?"Verificando…":"Já configurei · verificar"}
        </button>
        {attempt>0 && status==="failed" && <small className="warning" role="alert">Não foi possível confirmar o HTTPS. Confira a confiança no certificado, o Wi-Fi e se o PC está conectado. Não ignore alertas do Safari.</small>}
        <small>A confiança vale para todo o iPhone. Se não puder verificar o certificado, use apenas o controle de música.</small>
      </>}
    </>}
  </section>
}
