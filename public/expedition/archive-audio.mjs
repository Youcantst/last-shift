// Footsteps by spookymodem, CC BY 3.0. Source and changes in archive/CREDITS.md.
const clips=[[.42,.34],[1.27,.52],[2.20,.41],[2.86,.26],[3.15,.51]];
const cache=new WeakMap();
function roomBus(context,{buses},large){
 if(buses.has(large))return buses.get(large);
 const input=context.createGain();
 const reflection=context.createConvolver();
 const seconds=large?1.05:.24;
 const impulse=context.createBuffer(2,Math.ceil(seconds*context.sampleRate),context.sampleRate);
 let seed=1811;
 for(let channel=0;channel<2;channel++){
   const data=impulse.getChannelData(channel);
   for(let i=Math.floor(context.sampleRate*.016);i<data.length;i++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     data[i]=(seed/2147483648-1)*(1-i/data.length)**3.4;
   }
 }
 reflection.buffer=impulse;
 const level=context.createGain();level.gain.value=large?.27:.11;
 input.connect(context.destination);input.connect(reflection);
 reflection.connect(level);level.connect(context.destination);
 buses.set(large,input);return input;
}
export function archiveStep(context,{x=0,z=0,volume=.15,wet=false,distant=false,surface='solid'}={}){
 if(!context||context.state!=='running')return;
 let audio=cache.get(context);
 if(!audio){
   audio={index:0,buses:new Map()};
   cache.set(context,audio);
   fetch('/expedition/archive/audio/cave-steps.ogg')
     .then(response=>{if(!response.ok)throw new Error('Archive footstep unavailable');return response.arrayBuffer();})
     .then(bytes=>context.decodeAudioData(bytes)).then(buffer=>{audio.buffer=buffer;}).catch(()=>{cache.delete(context);});
   fetch('/expedition/archive/audio/water.ogg')
     .then(response=>{if(!response.ok)throw new Error('Water sample unavailable');return response.arrayBuffer();})
     .then(bytes=>context.decodeAudioData(bytes)).then(buffer=>{audio.water=buffer;}).catch(()=>{});
 }
 if(!audio.buffer)return;
 const [start,length]=clips[audio.index++%clips.length];
 const sample=context.createBufferSource();sample.buffer=audio.buffer;
 sample.playbackRate.value=wet?.91:surface==='carpet'?.95:1.05;
 const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=wet?1600:surface==='carpet'?950:4400;
 const gain=context.createGain();gain.gain.value=volume;
 sample.connect(filter);filter.connect(gain);
 if(distant){
   const panner=context.createPanner();panner.panningModel='HRTF';
   panner.positionX.value=x;panner.positionZ.value=z;panner.refDistance=3;
   gain.connect(panner);panner.connect(roomBus(context,audio,wet));
 }else gain.connect(roomBus(context,audio,wet));
 sample.start(context.currentTime,start,length);
 if(wet&&audio.water){
   const water=context.createBufferSource(),splash=context.createGain();
   water.buffer=audio.water;water.playbackRate.value=.92+(audio.index%4)*.084;
   splash.gain.value=.21;water.connect(splash);splash.connect(gain);
   water.start(context.currentTime,.12+(audio.index%3)*.06,.46);
 }
}
