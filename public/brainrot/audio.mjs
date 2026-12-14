import {tracks} from './music.mjs';

export function brainrotAudio(button){
 let audio,music,timer,next,step=0;
 let enabled=localStorage.getItem('brainrot-bgm')!=='off';
 const select=document.createElement('select');
 select.setAttribute('aria-label','BGMの曲');
 for(const [i,track] of tracks.entries())select.add(new Option(track.name,String(i)));
 select.value=localStorage.getItem('brainrot-track')??'0';
 if(select.selectedIndex<0)select.selectedIndex=0;
 select.onchange=()=>{localStorage.setItem('brainrot-track',select.value);step=0;start();};
 button.after(select);
 const update=()=>{button.textContent=enabled?'BGM ON':'BGM OFF';button.setAttribute('aria-pressed',String(enabled));};
 function note(midi,time,length,volume,destination,type='sine'){
   const osc=audio.createOscillator(), envelope=audio.createGain();
   osc.type=type;osc.frequency.value=440*2**((midi-69)/12);
   envelope.gain.setValueAtTime(.0001,time);
   envelope.gain.exponentialRampToValueAtTime(volume,time+.035);
   envelope.gain.exponentialRampToValueAtTime(.0001,time+length);
   osc.connect(envelope).connect(destination);osc.start(time);osc.stop(time+length+.02);
 }
 function schedule(){
   if(audio.state!=='running'||!enabled||document.hidden){next=audio.currentTime+.07;return;}
   next=Math.max(next,audio.currentTime+.025);
   while(next<audio.currentTime+.21){
     const track=tracks[select.selectedIndex], index=step%16;
     const bar=Math.floor(step++/16), notes=track.melody[bar%track.melody.length];
     if(notes[index]!=null)note(notes[index],next,track.length,track.lead==='square'?.035:.10,music,track.lead);
     if(track.bass.includes(index))note(track.roots[bar%track.roots.length]+12,next,.48,.12,music);
     if(track.chord.includes(index))track.progression[bar%track.progression.length].forEach((pitch,i)=>note(pitch,next+i*.008,.66,.028,music));
     next+=60/track.bpm/4;
   }
 }
 function start(){
   const Audio=window.AudioContext??window.webkitAudioContext;if(!Audio)return;
   if(!audio){audio=new Audio();music=audio.createGain();music.gain.value=enabled?.23:0;music.connect(audio.destination);next=audio.currentTime+.07;timer=setInterval(schedule,100);}
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   return audio;
 }
 button.onclick=()=>{enabled=!enabled;localStorage.setItem('brainrot-bgm',enabled?'on':'off');start();if(music)music.gain.setTargetAtTime(enabled?.23:0,audio.currentTime,.035);update();};
 update();
 addEventListener('pagehide',()=>{clearInterval(timer);audio?.close();audio=null;});
 addEventListener('pageshow',event=>{if(event.persisted)start();});
 return {start,secret(){
   if(audio?.state!=='running')return;
   [79,84,88].forEach((pitch,i)=>note(pitch,audio.currentTime+.02+i*.105,i===2?.58:.22,.16,audio.destination,'triangle'));
 }};
}
