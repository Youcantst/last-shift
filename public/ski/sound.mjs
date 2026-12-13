export function skiSound(){
 let context,enabled=true,timer,bar=0,next=0;
 const chord=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,65]];
 function note(midi,at,length,gain,type='sine',end=midi){
   if(!context||!enabled||context.state!=='running')return;
   const source=context.createOscillator(),volume=context.createGain();
   source.type=type;source.frequency.setValueAtTime(440*2**((midi-69)/12),at);
   source.frequency.exponentialRampToValueAtTime(440*2**((end-69)/12),at+length);
   volume.gain.setValueAtTime(.0001,at);volume.gain.exponentialRampToValueAtTime(gain,at+.018);
   volume.gain.exponentialRampToValueAtTime(.0001,at+length);
   source.connect(volume).connect(context.destination);source.start(at);source.stop(at+length+.015);
 }
 function schedule(){
   if(!enabled||context.state!=='running')return;
   if(next<context.currentTime)next=context.currentTime+.05;
   while(next<context.currentTime+.35){
     const beats=chord[bar++%chord.length];
     for(let i=0;i<8;i++)note(beats[[0,2,1,3,2,1,3,1][i]]+(i%3===0?12:0),next+i*.216,.26,.045,'triangle');
     for(const i of [0,4])note(beats[0]-12,next+i*.216,.45,.055);
     next+=1.728;
   }
 }
 return {
   unlock(){
     if(!enabled)return;
     const Engine=window.AudioContext||window.webkitAudioContext;if(!Engine)return;
     context??=new Engine();context.resume().catch(()=>{});
     timer??=setInterval(schedule,140);
   },
   toggle(){enabled=!enabled;if(enabled)this.unlock();else context?.suspend().catch(()=>{});return enabled;},
   cue(kind){
     if(!context)return;
     const at=context.currentTime+.01;
     const cues={count:[61],go:[72,79],jump:[67,76,84],land:[72,76,79],best:[76,79,84,88],crash:[52,45],shop:[74,81]};
     const tones=cues[kind];if(!tones)return;
     tones.forEach((m,i)=>note(m,at+i*.065,.24,.10,'triangle',kind==='jump'?m+4:m));
   }
 };
}
