// Forward live microphone input as mono 24 kHz signed PCM. No audio is saved.
class VoiceInput extends AudioWorkletProcessor {
  constructor(){super();this.chunk=new Int16Array(960);this.used=0}
  process(inputs){
    const channel=inputs[0]?.[0];
    if(!channel)return true;
    for(const level of channel){
      this.chunk[this.used++]=Math.round(32767*Math.max(-1,Math.min(1,level)));
      if(this.used===this.chunk.length){
        this.port.postMessage(this.chunk.buffer,[this.chunk.buffer]);
        this.chunk=new Int16Array(960);
        this.used=0;
      }
    }
    return true;
  }
}
registerProcessor("galant-voice",VoiceInput);
