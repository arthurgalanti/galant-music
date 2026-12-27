import {chromium} from "playwright";
import {testIPhone} from "./test-iphone.mjs";
import {PNG} from "pngjs";
import jsQR from "jsqr";
import fs from "node:fs";
import {X509Certificate} from "node:crypto";
import https from "node:https";
import assert from "node:assert/strict";
const png=PNG.sync.read(fs.readFileSync("screenshots/desktop.png"));
const qr=jsQR(png.data,png.width,png.height);
assert.ok(qr?.data.startsWith("http://127.0.0.1:17532/#"),"QR Code ilegível");
const voicePng=PNG.sync.read(fs.readFileSync("screenshots/desktop-voz.png"));
const voiceQr=jsQR(voicePng.data,voicePng.width,voicePng.height);
assert.ok(voiceQr?.data===qr.data.replace("http:","https:").replace(":17532/",":17534/"),"QR de voz incorreto");
const dir=process.env.TEST_EXTENSION;
const browser=await chromium.launchPersistentContext("",{
  channel:"chromium",executablePath:process.env.CHROMIUM_PATH||chromium.executablePath(),
  headless:true,ignoreHTTPSErrors:true,args:["--disable-extensions-except="+dir,"--load-extension="+dir],
  viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:"pt-BR",
  userAgent:"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Safari/537.36"
});
try{
  browser.setDefaultTimeout(8000);
  const worker=browser.serviceWorkers()[0]||await browser.waitForEvent("serviceworker");
  console.log(worker.url());
  const pc=await browser.newPage();
  await pc.route("**/*",r=>r.fulfill({contentType:"text/html; charset=utf-8",body:`
    <video></video><ytmusic-player-bar>
    <div class="title">Faixa de teste</div><div class="subtitle">Player simulado</div>
    <button id="play-pause-button" onclick="document.body.dataset.play='yes'">Play</button>
    <button class="next-button" onclick="document.querySelector('.title').textContent='Segunda faixa'">Next</button>
    <button class="previous-button" onclick="document.querySelector('.title').textContent='Faixa de teste'">Back</button>
    <button class="shuffle" onclick="this.setAttribute('aria-pressed','true')"></button>
    </ytmusic-player-bar>
    <ytmusic-carousel-shelf-renderer><h2>Mixes para você</h2><ytmusic-two-row-item-renderer>
      <a class="title" href="playlist?list=mix123">Meu Mix 1</a><img src="https://i.ytimg.com/vi/test/hqdefault.jpg">
      <ytmusic-play-button-renderer><button onclick="document.body.dataset.mix='yes'">Mix</button></ytmusic-play-button-renderer>
    </ytmusic-two-row-item-renderer></ytmusic-carousel-shelf-renderer>
    <ytmusic-carousel-shelf-renderer><h2>Seleção de hoje</h2><ytmusic-two-row-item-renderer>
      <a class="title" href="playlist?list=rec456">Indicação de hoje</a>
    </ytmusic-two-row-item-renderer></ytmusic-carousel-shelf-renderer>
    <ytmusic-player-queue-item><button class="song-title" onclick="document.body.dataset.queue='yes'">Terceira faixa</button></ytmusic-player-queue-item>
    <ytmusic-search-box><button></button><input onkeydown="if(event.key==='Enter')history.pushState(null,'','/search?q='+this.value)"></ytmusic-search-box>
    <ytmusic-search-page><ytmusic-responsive-list-item-renderer><a href="watch?v=123">Resultado local</a></ytmusic-responsive-list-item-renderer></ytmusic-search-page>
    <ytmusic-guide-entry-renderer><a href="playlist?list=1">Minha lista</a></ytmusic-guide-entry-renderer>`}));
  await pc.goto("https://music.youtube.com/");
  const phone=await browser.newPage();
  await phone.route("https://i.ytimg.com/**",r=>r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"/>'}));
  phone.on("pageerror",e=>console.log(e.message));
  phone.on("console",e=>{if(e.type()==="error")console.log(e.text())});
  await phone.goto("http://127.0.0.1:17532/#invalid");
  await phone.getByText("Conecte seu celular").waitFor();
  await phone.goto(qr.data);
  const button=name=>phone.getByRole("button",{name,exact:true});
  await phone.getByText("Faixa de teste").waitFor();
  assert.equal(new URL(phone.url()).hash,"");
  await phone.getByText("Recomendações recentes").waitFor();
  await phone.getByText("Seus mixes").waitFor();
  await button("Mixes").tap();
  await phone.getByText("Meu Mix 1").tap();
  await pc.waitForFunction(()=>document.body.dataset.mix==="yes");
  await button("Segure para falar").tap();
  await phone.getByText("Fale pelo PC").waitFor();
  await phone.getByText("Salvar certificado público para o celular").waitFor();
  assert.equal(await phone.locator('a[href="/Galant-Remote.apk"]').count(),0);
  await button("Fechar").click();
  await phone.screenshot({path:"screenshots/player.png"});
  await button("Tocar").click();
  await pc.waitForFunction(()=>document.body.dataset.play==="yes");
  await button("Próxima").click();
  await phone.getByText("Segunda faixa").waitFor();
  await button("Anterior").click();
  await phone.getByText("Faixa de teste").waitFor();
  await button("Silenciar").click();
  await pc.waitForFunction(()=>document.querySelector("video").muted);
  await button("Restaurar volume").click();
  await pc.waitForFunction(()=>!document.querySelector("video").muted);
  await phone.getByLabel("Volume",{exact:true}).tap();
  await pc.waitForFunction(()=>Math.abs(document.querySelector("video").volume-0.5)<0.06);
  // Let the extension finish the 450 ms verification of the previous command
  // before replacing the simulated player with one that restores its saved volume.
  await phone.waitForTimeout(800);
  await pc.evaluate(()=>{
    const control=document.createElement("div");
    control.id="movie_player";
    control.setVolume=n=>control.saved=n;
    control.saved=65;
    document.body.appendChild(control);
    const v=document.querySelector("video");
    v.volume=.65;
    v.onvolumechange=()=>{if(v.volume!==control.saved/100)v.volume=control.saved/100};
  });
  const slider=phone.getByLabel("Volume",{exact:true});
  await phone.waitForFunction(()=>document.querySelector('[aria-label="Volume"]').value==="65");
  const range=await slider.boundingBox();
  await phone.mouse.move(range.x+range.width*.65,range.y+range.height/2);
  await phone.mouse.down();
  await phone.mouse.move(range.x+range.width-2,range.y+range.height/2,{steps:8});
  await phone.mouse.up();
  await pc.waitForFunction(()=>document.querySelector("#movie_player").saved===100);
  await phone.waitForTimeout(2350);
  assert.equal(await slider.inputValue(),"100");
  assert.equal(await pc.evaluate(()=>document.querySelector("video").volume),1);
  await button("Fila").click();
  await phone.getByText("Terceira faixa").click();
  await pc.waitForFunction(()=>document.body.dataset.queue==="yes");
  await pc.evaluate(()=>{
    document.querySelector("ytmusic-player-bar").remove();
    const current=document.querySelector("ytmusic-player-queue-item");
    current.setAttribute("selected","");
    current.insertAdjacentHTML("beforeend",'<span class="byline">Artista da fila</span><img src="https://i.ytimg.com/vi/simulated/hqdefault.jpg">');
  });
  await phone.getByText("Artista da fila").waitFor();
  await phone.waitForFunction(()=>document.querySelector(".art img")?.naturalWidth===64);
  await pc.evaluate(()=>{navigator.mediaSession.metadata=new MediaMetadata({title:"Nome do sistema",artist:"Artista da sessão"})});
  await phone.getByText("Nome do sistema").waitFor();
  assert.equal(await phone.title(),"Galant Remote · Galant Music");
  await button("Buscar").click();
  await phone.getByLabel("Pesquisar",{exact:true}).fill("teste");
  await button("Buscar no PC").click();
  await phone.getByText("Resultado local").waitFor();
  await button("Biblioteca").click();
  await phone.getByText("Minha lista").waitFor();
  await phone.reload();
  await phone.getByLabel("PC conectado").waitFor();
  await phone.setViewportSize({width:320,height:640});
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=320));
  const cert=new X509Certificate(await (await browser.request.get("http://127.0.0.1:17532/galant.crt")).body());
  await new Promise((resolve,reject)=>https.get("https://127.0.0.1:17534/",{ca:cert.toString()},response=>{
    assert.equal(response.statusCode,200);response.resume();resolve();
  }).on("error",reject));
  const secure=await browser.newPage();
  secure.on("pageerror",e=>console.log(e.message));
  await secure.addInitScript(()=>{
    navigator.mediaDevices.getUserMedia=async()=>{
      const context=new AudioContext();
      const silent=context.createMediaStreamDestination();
      window.mockMic=silent.stream;
      return silent.stream;
    }
  });
  const address=new URL(voiceQr.data).origin;
  await secure.goto(address);
  await secure.getByLabel("Código Android").fill(process.env.TEST_PIN);
  await secure.getByRole("button",{name:"Conectar",exact:true}).click();
  await secure.getByLabel("PC conectado").waitFor();
  const badKey=await secure.evaluate(()=>new Promise(resolve=>{
    const socket=new WebSocket("wss://"+location.host+"/talk");
    socket.onopen=()=>socket.send("x".repeat(64));
    socket.onmessage=()=>resolve("allowed");
    socket.onclose=()=>resolve("rejected");
  }));
  assert.equal(badKey,"rejected");
  const replay=await secure.evaluate(async code=>(await fetch("/pair",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code})})).status,process.env.TEST_PIN);
  assert.equal(replay,401);
  const mic=secure.getByLabel("Segure para falar");
  const box=await mic.boundingBox();
  await secure.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await secure.mouse.down();
  await secure.waitForTimeout(250);
  await secure.getByText("Falando no PC",{exact:false}).waitFor();
  await secure.waitForTimeout(400);
  await secure.mouse.up();
  await secure.waitForFunction(()=>window.mockMic?.getTracks()[0].readyState==="ended");
  await secure.waitForTimeout(150);
  await secure.mouse.down();
  await secure.getByText("Falando no PC",{exact:false}).waitFor();
  await secure.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
  await secure.waitForFunction(()=>window.mockMic?.getTracks()[0].readyState==="ended");
  await secure.mouse.up();
  await secure.close();
  await testIPhone(qr.data,voiceQr.data,cert);
  await pc.close();
  await phone.getByText("Conecte o computador").waitFor();
  if(process.env.TEST_LIVE_SEARCH==="1"){
    const music=await browser.newPage();
    await music.setViewportSize({width:1440,height:900});
    await music.route("**/*",r=>/googlevideo|videoplayback/.test(r.request().url())||r.request().resourceType()==="media"?r.abort():r.continue());
    await music.goto("https://music.youtube.com/",{waitUntil:"domcontentloaded",timeout:20000});
    await phone.getByLabel("PC conectado").waitFor({timeout:16000});
    await phone.setViewportSize({width:390,height:844});
    await phone.unroute("https://i.ytimg.com/**");
    await phone.locator(".shelf .tile").first().waitFor({timeout:24000});
    await phone.waitForFunction(()=>[...document.querySelectorAll(".tile img")].some(x=>x.naturalWidth>8));
    await phone.screenshot({path:"screenshots/inicio.png"});
    await button("Buscar").click();
    await phone.getByLabel("Pesquisar",{exact:true}).fill("piano");
    await button("Buscar no PC").click();
    await phone.locator(".row").first().waitFor({timeout:20000});
    await phone.screenshot({path:"screenshots/busca.png"});
  }
} catch(e){
  for(const p of browser.pages()) console.log((await p.locator("body").innerText()).slice(0,300));
  throw e;
}finally{await browser.close()}
