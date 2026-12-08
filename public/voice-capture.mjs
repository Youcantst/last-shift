class VoiceCapture extends AudioWorkletProcessor{
 constructor(){
   super();
   this.frame=new Int16Array(480);
   this.index=0;this.phase=0;this.sum=0;this.count=0;
 }
 process(inputs){
   const samples=inputs[0]?.[0];
   if(!samples)return true;
   for(const sample of samples){
     this.phase+=16000;this.sum+=sample;this.count++;
     if(this.phase<sampleRate)continue;
     this.phase-=sampleRate;
     this.frame[this.index++]=Math.max(-32768,Math.min(32767,this.sum/this.count*32768));
     this.sum=0;this.count=0;
     if(this.index===this.frame.length){
       const buffer=this.frame.buffer;
       this.port.postMessage(buffer,[buffer]);
       this.frame=new Int16Array(480);this.index=0;
     }
   }
   return true;
 }
}
registerProcessor('shift-voice-capture',VoiceCapture);
