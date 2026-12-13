const harmony=[[62,66,69,73],[57,61,64,69],[59,62,66,69],[55,59,62,66],[62,66,69,73],[57,61,64,71],[54,57,59,64],[55,59,62,69]];
const melody=[
 [74,,78,,81,78,76,73],[76,,,73,71,73,76,],
 [78,,74,,81,,78,74],[74,,71,69,71,,,],
 [81,,78,74,73,,74,76],[76,,81,,83,81,76,73],
 [78,,,76,74,71,69,],[71,74,78,,76,74,73,]
];
const hz=midi=>440*2**((midi-69)/12);
export function skiSound(){
 let ctx,out,music,ambience,filter,stop,enabled=true,bar=0,next=0,noise;
 function note(bus,midi,time,length,peak,type='sine',target=midi){
   const osc=ctx.createOscillator(),amp=ctx.createGain();
   osc.type=type;osc.frequency.setValueAtTime(hz(midi),time);
   osc.frequency.exponentialRampToValueAtTime(hz(target),time+length);
   amp.gain.setValueAtTime(.0001,time);amp.gain.exponentialRampToValueAtTime(peak,time+.013);
   amp.gain.exponentialRampToValueAtTime(.0001,time+length);
   osc.connect(amp).connect(bus);osc.start(time);osc.stop(time+length+.01);
 }
 function texture(bus,time,length,peak,freq,low=freq){
   const source=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),amp=ctx.createGain();
   source.buffer=noise;eq.type='bandpass';eq.Q.value=.64;
   eq.frequency.setValueAtTime(freq,time);eq.frequency.exponentialRampToValueAtTime(low,time+length);
   amp.gain.setValueAtTime(.0001,time);amp.gain.exponentialRampToValueAtTime(peak,time+.024);
   amp.gain.exponentialRampToValueAtTime(.0001,time+length);
   source.connect(eq).connect(amp).connect(bus);source.start(time,Math.random());source.stop(time+length);
 }
 function schedule(){
   if(!enabled||ctx.state!=='running')return;
   if(next<ctx.currentTime)next=ctx.currentTime+.055;
   if(next>ctx.currentTime+.25)return;
   const eighth=.244,ch=harmony[bar%8];
   for(let i=0;i<8;i++){
     const t=next+i*eighth;
     if(i%2===0){
       note(music,ch[i===6?2:0]-24,t,.29,.075,'triangle');
       note(music,37,t,.12,.12,'sine',25);
       if(i%4===2)texture(music,t,.14,.079,1800,920);
     }
     texture(music,t,.059,.023+i%2*.031,6500,3700);
     note(music,ch[[0,2,1,3,2,1,3,1][i]],t,.43,.044,'triangle');
     const lead=melody[bar%8][i];
     if(lead){note(music,lead,t,.40,.056,'sine');note(music,lead+12,t,.16,.014,'triangle');}
   }
   bar++;next+=eighth*8;
 }
 return {
   unlock(){
     if(!enabled)return;
     const Engine=window.AudioContext||window.webkitAudioContext;
     if(!Engine)return;
     if(!ctx){
       ctx=new Engine();out=ctx.createDynamicsCompressor();out.connect(ctx.destination);
       music=ctx.createGain();music.gain.value=.43;music.connect(out);
       noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
       const samples=noise.getChannelData(0);
       for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
       const wind=ctx.createBufferSource();wind.buffer=noise;wind.loop=true;
       filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=580;
       ambience=ctx.createGain();ambience.gain.value=0;wind.connect(filter).connect(ambience).connect(out);wind.start();
       stop=setInterval(schedule,95);
       addEventListener('pagehide',()=>{clearInterval(stop);ctx.close().catch(()=>{});},{once:true});
     }
     if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   },
   toggle(){enabled=!enabled;if(enabled)this.unlock();else ctx?.suspend().catch(()=>{});return enabled;},
   motion(speed,phase){
     if(!ctx||!enabled)return;
     const air=phase==='air'||phase==='miss';
     const goal=Math.min(1,speed/44);
     ambience.gain.setTargetAtTime(goal*(air?.075:.095),ctx.currentTime,.17);
     filter.frequency.setTargetAtTime((air?780:1480)+goal*390,ctx.currentTime,.19);
   },
   cue(kind){
     if(!ctx||!enabled||ctx.state!=='running')return;
     const at=ctx.currentTime+.015;
     const cues={count:[69],go:[74,81],jump:[71,78,85],land:[74,78,81],best:[74,78,81,86,90],crash:[52,45],shop:[74,81]};
     const tones=cues[kind];if(!tones)return;
     tones.forEach((m,i)=>note(out,m,at+i*.080,.30,.093,'triangle',kind==='jump'?m+3:m));
     if(kind==='jump')texture(out,at,.49,.26,650,2400);
     if(kind==='land'||kind==='best'){texture(out,at,.36,.39,2600,540);note(out,38,at,.26,.15,'sine',28);}
     if(kind==='crash'){texture(out,at,.56,.45,1300,390);note(out,42,at,.35,.18,'sine',27);}
   }
 };
}
