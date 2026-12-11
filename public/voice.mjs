import {roomSeat} from './deck.mjs';

const iceServers=[{urls:'stun:stun.l.google.com:19302'}];
const councilPhases=['talk','vote','result'];
export function proximityVolume(distance,range=14){
 const fraction=Math.max(0,Math.min(1,(distance-1.5)/(range-1.5)));
 return 1-fraction*fraction*(3-2*fraction);
}

export function createVoice(socket,{meter,status}){
 let room=null,context=null,mic=null,localMeter=null,heard=true,request=0,capture=null,worklet=null;
 const peers=new Map(),speaking=new Set();
 const supported=typeof RTCPeerConnection!=='undefined';
 function unlock(){
   if(!supported)return;
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)return;
   context??=new Audio();
   if(context.state==='suspended')context.resume().catch(()=>{});
 }
 function setStatus(text){status.textContent=text;}
 function analyser(source){
   const node=context.createAnalyser();node.fftSize=512;source.connect(node);
   return {node,samples:new Float32Array(node.fftSize)};
 }
 function level(entry){
   if(!entry)return 0;
   entry.node.getFloatTimeDomainData(entry.samples);
   let sum=0;
   for(const sample of entry.samples)sum+=sample*sample;
   return Math.min(1,Math.sqrt(sum/entry.samples.length)*6);
 }
 function replace(peer){
   return peer.link.getTransceivers()[0]?.sender.replaceTrack(mic?.getAudioTracks()[0]||null);
 }
 function mute(){
   request++;mic?.getTracks().forEach(track=>track.stop());mic=null;
   localMeter?.source.disconnect();localMeter=null;
   capture?.disconnect();capture=null;
   for(const peer of peers.values())replace(peer)?.catch(()=>{});
   setStatus('マイクをミュート中');
 }
 async function startRelay(source,stream){
   if(!context.audioWorklet)return;
   try{
     worklet??=context.audioWorklet.addModule('/voice-capture.mjs');
     await worklet;
     if(mic!==stream)return;
     capture=new AudioWorkletNode(context,'shift-voice-capture');
     capture.port.onmessage=event=>{
       if(mic!==stream||!room||!socket.connected)return;
       const to=[...peers].filter(([,peer])=>peer.link.connectionState!=='connected').map(([id])=>id);
       if(to.length)socket.volatile.emit('voiceAudio',{to,samples:event.data});
     };
     source.connect(capture);capture.connect(context.destination);
   }catch{}
 }
 async function openMic(){
   unlock();
   if(!context||!navigator.mediaDevices?.getUserMedia){setStatus('このブラウザではマイクを使えません');return false;}
   const pending=++request;
   try{
     const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
     if(pending!==request){stream.getTracks().forEach(track=>track.stop());return false;}
     mic=stream;
     const source=context.createMediaStreamSource(stream);
     localMeter={...analyser(source),source};startRelay(source,stream);
     for(const peer of peers.values())replace(peer)?.catch(()=>{});
     stream.getAudioTracks()[0].onended=()=>{if(mic===stream)mute();};
     setStatus('オープンマイク');return true;
   }catch{
     if(pending===request)setStatus('マイクの許可を確認してください');
     return false;
   }
 }
 function signal(to,message){if(socket.connected)socket.emit('voiceSignal',{to,...message});}
 function close(id,peer){
   peer.link.close();peer.input?.disconnect();peer.gain?.disconnect();peer.relayGain?.disconnect();
   peers.delete(id);speaking.delete(id);
 }
 function wire(peer){
   if(!context||!peer.stream||peer.input)return;
   const input=context.createMediaStreamSource(peer.stream),gain=context.createGain();
   gain.gain.value=peer.volume||0;input.connect(gain);gain.connect(context.destination);
   Object.assign(peer,{input,gain,meter:analyser(input)});
 }
 async function offer(id,peer,restart=false){
   try{
     if(peer.link.signalingState!=='stable')return;
     await peer.link.setLocalDescription(await peer.link.createOffer({iceRestart:restart}));
     signal(id,{description:peer.link.localDescription.toJSON()});
   }catch{}
 }
 function peerFor(id){
   if(peers.has(id))return peers.get(id);
   const link=new RTCPeerConnection({iceServers});
   const initiator=room.me.id<id,peer={link,initiator,queue:[],lastVoice:0,retryAt:0,receiving:Promise.resolve()};
   peers.set(id,peer);
   link.onicecandidate=event=>{if(event.candidate)signal(id,{candidate:event.candidate.toJSON()});};
   link.ontrack=event=>{peer.stream=new MediaStream([event.track]);wire(peer);};
   if(initiator){
     link.addTransceiver('audio',{direction:'sendrecv'});
     Promise.resolve(replace(peer)).then(()=>offer(id,peer)).catch(()=>{});
   }
   return peer;
 }
 socket.on('voiceSignal',message=>{
   if(!room||!supported||!room.players.some(p=>p.id===message.from&&p.online))return;
   const peer=peerFor(message.from);
   peer.receiving=peer.receiving.then(async()=>{
     const {link}=peer;
     if(message.description){
       await link.setRemoteDescription(message.description);
       for(const candidate of peer.queue.splice(0))await link.addIceCandidate(candidate).catch(()=>{});
       if(message.description.type==='offer'){
         await replace(peer);
         await link.setLocalDescription(await link.createAnswer());
         signal(message.from,{description:link.localDescription.toJSON()});
       }
     }else if(link.remoteDescription)await link.addIceCandidate(message.candidate);
     else if(peer.queue.length<40)peer.queue.push(message.candidate);
   }).catch(()=>{});
 });
 socket.on('voiceAudio',({from,samples})=>{
   const peer=peers.get(from);
   if(!context||!peer||peer.link.connectionState==='connected'||context.state!=='running'||!peer.volume)return;
   const pcm=new Int16Array(samples);
   if(pcm.length!==480)return;
   const now=context.currentTime;
   peer.relayGain??=context.createGain();
   if(!peer.relayConnected){peer.relayGain.gain.value=peer.volume;peer.relayGain.connect(context.destination);peer.relayConnected=true;}
   let power=0;
   const buffer=context.createBuffer(1,pcm.length,16000),output=buffer.getChannelData(0);
   for(let i=0;i<pcm.length;i++){output[i]=pcm[i]/32768;power+=output[i]**2;}
   if(Math.sqrt(power/pcm.length)*6>.10)peer.lastVoice=performance.now();
   const at=peer.relayAt>=now&&peer.relayAt<=now+.18?peer.relayAt:now+.05;
   const source=context.createBufferSource();source.buffer=buffer;source.connect(peer.relayGain);source.start(at);
   source.onended=()=>source.disconnect();
   peer.relayAt=at+buffer.duration;
 });
 function sync(state){
   room=state;
   const online=new Set((state?.players||[]).filter(p=>p.online&&p.id!==state.me.id).map(p=>p.id));
   for(const [id,peer] of peers)if(!online.has(id))close(id,peer);
   if(!state||!supported)return;
   for(const id of online)peerFor(id);
 }
 let nextSpatial=0;
 function spatial(state,map,now){
   if(now<nextSpatial&&room&&state)return speaking;
   nextSpatial=now+75;
   meter.value=level(localMeter);
   speaking.clear();
   if(!room||!state)return speaking;
   const self=state.players.find(p=>p.id===state.me.id);
   if(!self)return speaking;
   const meeting=councilPhases.includes(state.phase);
   for(const player of state.players){
     const peer=peers.get(player.id);
     if(!peer)continue;
     if(peer.initiator&&['failed','disconnected'].includes(peer.link.connectionState)&&now>=peer.retryAt){
       peer.retryAt=now+8000;offer(player.id,peer,true);
     }
     wire(peer);
     const a=meeting?roomSeat(self.seat??self.slot):self.ghost||self;
     const b=meeting?roomSeat(player.seat??player.slot):player.ghost||player;
     const audible=heard&&(meeting?player.alive:!self.alive||player.alive)&&state.phase!=='flight'&&state.phase!=='arrival';
     const range=meeting?16:14,distance=Math.hypot(a.x-b.x,a.z-b.z);
     const gain=audible&&distance<range?proximityVolume(distance,range)*(state.phase==='play'&&!map.visible(a,b)?.3:1):0;
     if(gain!==peer.volume){
       peer.volume=gain;
       peer.gain?.gain.setTargetAtTime(gain,context.currentTime,.08);
       peer.relayGain?.gain.setTargetAtTime(gain,context.currentTime,.08);
     }
     if(level(peer.meter)>.10)peer.lastVoice=now;
     if(gain>.025&&now-peer.lastVoice<250)speaking.add(player.id);
   }
   return speaking;
 }
 return {unlock,mute,openMic,sync,spatial,setHearing(value){heard=value;},get micOn(){return !!mic;}};
}
