export function explorationMusic(){
 let context,calm,alarm,next=0,count=0,chasing=false;
 function tone(hz,start,length,gain,destination,type='sine'){
   const oscillator=context.createOscillator(),envelope=context.createGain();
   oscillator.type=type;oscillator.frequency.value=hz;
   envelope.gain.setValueAtTime(.0001,start);envelope.gain.exponentialRampToValueAtTime(gain,start+Math.min(.07,length*.23));
   envelope.gain.exponentialRampToValueAtTime(.0001,start+length);
   oscillator.connect(envelope).connect(destination);oscillator.start(start);oscillator.stop(start+length+.02);
 }
 function unlock(){
   try{
     if(!context){
       context=new AudioContext();calm=context.createGain();alarm=context.createGain();
       calm.gain.value=.57;alarm.gain.value=0;calm.connect(context.destination);alarm.connect(context.destination);
     }
     context.resume().catch(()=>{});
   }catch{}
 }
 function update(danger){
   if(context?.state!=='running')return;
   const now=context.currentTime;
   if(danger!==chasing){
     chasing=danger;
     calm.gain.setTargetAtTime(chasing?.12:.57,now,.48);
     alarm.gain.setTargetAtTime(chasing?.70:0,now,.23);
     if(chasing){tone(52,now,.46,.31,context.destination,'triangle');tone(117,now,.38,.098,context.destination);}
   }
   if(now<next)return;
   next=now+.32;
   if(count%9===0){
     tone([43.65,46.25,41.20][Math.floor(count/9)%3],now,4.5,.08,calm);
     tone(137.1,now+.35,3.8,.013,calm,'triangle');
   }
   tone(count%2?73:53,now,.28,count%2?.095:.17,alarm,'triangle');
   count++;
 }
 return {unlock,update};
}
