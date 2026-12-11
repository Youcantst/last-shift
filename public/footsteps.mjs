const cached=new WeakMap();
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

function footSample(context,surface){
 let samples=cached.get(context);
 if(!samples){samples=new Map();cached.set(context,samples);}
 if(samples.has(surface))return samples.get(surface);
 const metal=surface==='metal',wet=surface==='water',soft=surface==='carpet';
 const length=wet?.22:.17,frames=Math.ceil(length*context.sampleRate);
 const buffer=context.createBuffer(1,frames,context.sampleRate),pcm=buffer.getChannelData(0);
 let grain=0;
 for(let i=0;i<frames;i++){
   const t=i/context.sampleRate,noise=Math.random()*2-1;
   grain+=(noise-grain)*(soft?.085:.31);
   const heel=Math.exp(-t*33),toe=t>.064?Math.exp(-(t-.064)*58):0;
   const thud=Math.sin(2*Math.PI*t*(metal?122:72))*Math.exp(-t*45);
   const grit=grain*(heel*.42+toe*.23);
   const detail=wet?noise*Math.sin(t*171)*Math.exp(-t*18)*.24:metal?Math.sin(t*1780)*Math.exp(-t*37)*.12:0;
   pcm[i]=.55*thud+grit+detail;
 }
 samples.set(surface,buffer);return buffer;
}

export function playStep(context,surface,{volume=.13,pan=0}={}){
 if(context?.state!=='running'||volume<.008)return;
 const source=context.createBufferSource(),gain=context.createGain();
 source.buffer=footSample(context,surface);source.playbackRate.value=.89+Math.random()*.23;
 gain.gain.value=volume;
 source.connect(gain);
 if(context.createStereoPanner){
   const panner=context.createStereoPanner();panner.pan.value=clamp(pan,-1,1);
   gain.connect(panner).connect(context.destination);
 }else gain.connect(context.destination);
 source.start();
}
