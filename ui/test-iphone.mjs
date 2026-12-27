import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

export async function testIPhone(qr,voiceQr,cert){
  await testSetup(webkit,qr,voiceQr,cert);
  // Playwright WebKit on Windows lacks Web Audio. Test streaming in Chromium.
  await testSetup(chromium,qr,voiceQr,cert);
}

async function testSetup(engine,qr,voiceQr,cert){
  const browser=await engine.launch({headless:true,...(engine===chromium?{executablePath:process.env.CHROMIUM_PATH||chromium.executablePath()}:{})});
  try{
    // Local fixture only. No system certificate is installed by the test.
    const ctx=await browser.newContext({...devices["iPhone 13"],ignoreHTTPSErrors:true});
    ctx.setDefaultTimeout(8000);
    const page=await ctx.newPage();
    const address=new URL(voiceQr).origin;
    let canConnect=false;
    const probes=[];
    await page.route("**/*",route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=="127.0.0.1")return route.abort();
      if(url.href===address+"/galant.png"){
        probes.push(url.href);
        if(!canConnect)return route.abort();
      }
      return route.continue();
    });
    page.on("pageerror",err=>console.log("WebKit",err.message));
    await page.goto(qr);
    await page.getByLabel("PC conectado").waitFor();
    await page.getByLabel("Segure para falar").tap();
    const link=page.getByRole("link",{name:"Baixar certificado"});
    await link.waitFor();
    if(engine===webkit)await page.screenshot({path:"screenshots/iphone-setup.png",scale:"css"});
    assert.equal(await page.getByText("Baixar app para Android").count(),0);
    assert.equal(await link.getAttribute("href"),"/Galant-Music.cer");
    const response=await ctx.request.get(new URL("/Galant-Music.cer",qr).href);
    assert.equal(response.status(),200);
    assert.equal(response.headers()["content-type"],"application/x-x509-ca-cert");
    assert.deepEqual(await response.body(),cert.raw);
    const retry=page.getByRole("button",{name:/Já configurei/});
    await retry.tap();
    await page.getByRole("alert").waitFor();
    assert.equal(await page.getByText("Abrir com microfone").count(),0);
    assert.equal(new URL(page.url()).protocol,"http:");
    await page.setViewportSize({width:320,height:568});
    assert.ok(await page.evaluate(()=>document.querySelector(".guide").scrollWidth<=320));
    canConnect=true;
    await retry.tap();
    const open=page.getByRole("button",{name:"Abrir com microfone"});
    await open.waitFor();
    assert.ok(probes.length>=3);
    if(engine===webkit)await page.screenshot({path:"screenshots/iphone-ready.png",scale:"css"});
    await open.tap();
    await page.waitForURL(url=>url.origin===address && !url.hash);
    await page.getByLabel("PC conectado").waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem("device")===null),false);
    assert.equal(await page.locator(".ios-setup").count(),0);
    await page.reload();
    await page.getByLabel("PC conectado").waitFor();
    if(engine===webkit)return;
    await page.evaluate(()=>{
      const send=WebSocket.prototype.send;
      window.voiceFrames=0;
      WebSocket.prototype.send=function(data){
        if(this.url.endsWith("/talk")&&data.byteLength===1920)window.voiceFrames++;
        return send.call(this,data);
      };
      navigator.mediaDevices.getUserMedia=async()=>{
        const input=new AudioContext({sampleRate:24000});
        const dest=input.createMediaStreamDestination();
        const silence=input.createConstantSource();
        silence.offset.value=0;
        silence.connect(dest);
        silence.start();
        await input.resume();
        window.testMic=dest.stream.getAudioTracks()[0];
        return dest.stream;
      };
    });
    const mic=await page.getByLabel("Segure para falar").boundingBox();
    await page.mouse.move(mic.x+mic.width/2,mic.y+mic.height/2);
    await page.mouse.down();
    await page.getByText("Falando no PC",{exact:false}).waitFor();
    await page.waitForFunction(()=>window.voiceFrames>=3);
    await page.mouse.up();
    await page.waitForFunction(()=>window.testMic?.readyState==="ended");
  }finally{await browser.close()}
}
