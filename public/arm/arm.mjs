import * as T from 'three';
import {originalSuitModel} from '../original-avatar.mjs';
import {suits,suitIndex} from '../rules.mjs';
import {rigArm} from '../arm-ik.mjs';
import {holdButton} from '../hold-button.mjs';
const $=id=>document.getElementById(id);
const auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const socket=window.io('/table',{autoConnect:false});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.065,50);
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,1.4));
renderer.toneMapping=T.ACESFilmicToneMapping;
$('view').append(renderer.domElement);
scene.background=new T.Color(0x111d2f);scene.fog=new T.Fog(0x111d2f,10,23);
scene.add(new T.HemisphereLight(0xcceaff,0x50455e,2.2));
const keyLight=new T.DirectionalLight(0xffecd5,3.1);keyLight.position.set(-3,6,2);scene.add(keyLight);
function box(color,x,y,z,w,h,d,metalness=0){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,metalness,roughness:.45}));
 mesh.position.set(x,y,z);scene.add(mesh);return mesh;
}
box(0x202e48,0,-.13,0,33,.24,33);
box(0x354461,0,.06,0,6.8,.13,5.5);
box(0x222937,0,.62,0,1.21,1.06,.64,.58);
box(0x728097,0,1.12,0,1.98,.18,1.02,.45);
box(0x27394e,0,1.23,0,1.9,.07,.94);
for(const side of [-1,1]){
 const color=side===1?0xff7468:0x64bfff;
 box(color,side*.69,1.28,0,.37,.086,.75);
 box(color,side*.29,1.26,side*.28,.31,.11,.29);
 box(color,side*3.15,.15,0,.055,.04,5.2);
 for(let i=0;i<9;i++){
   box(0x34475e,side*(3.7+i*.32),.2+i*.12,0,.30,.36+i*.19,7.3);
   box(color,side*3.72,.24,i*.91-3.65,.07,.12,.12);
 }
}
const actors=new Map(),joint=new T.Vector3();
const gauntlet=new T.Mesh(new T.SphereGeometry(.105,20,14),new T.MeshStandardMaterial({color:0xebaa69,metalness:.35,roughness:.35}));
gauntlet.scale.set(.95,1.05,.83);scene.add(gauntlet);
const armY=new T.Vector3(0,1,0);
const firstPersonArm=[.104,.082].map(radius=>{
 const segment=new T.Mesh(new T.CapsuleGeometry(radius,1,8,16),new T.MeshStandardMaterial({color:0x3b5367,metalness:.17,roughness:.55}));
 scene.add(segment);return segment;
});
function placeSegment(mesh,from,to){
 const delta=to.clone().sub(from);
 mesh.position.copy(from).lerp(to,.5);
 mesh.quaternion.setFromUnitVectors(armY,delta.clone().normalize());
 mesh.scale.y=delta.length();
}
let state,offset=0,tilt=0,exitPending=false,resultKey='',beat='',audio,answered=0;
function sound(notes){
 if(!audio)return;
 notes.forEach((frequency,i)=>{
   const at=audio.currentTime+i*.10,osc=audio.createOscillator(),gain=audio.createGain();
   osc.type='triangle';osc.frequency.value=frequency;gain.gain.setValueAtTime(.10,at);
   gain.gain.exponentialRampToValueAtTime(.001,at+.25);osc.connect(gain).connect(audio.destination);
   osc.start(at);osc.stop(at+.27);
 });
}
function unlockSound(){
 audio??=new AudioContext();
 if(audio.state==='suspended')audio.resume();
}
document.addEventListener('pointerdown',unlockSound);
document.addEventListener('keydown',unlockSound);
const hold=holdButton($('skip'),pressed=>socket.emit('tableSkipHold',pressed));
function exit(){
 if(exitPending)return;exitPending=true;
 if(parent!==window)parent.postMessage({type:'table-return'},location.origin);else location.href='/';
}
$('leave').onclick=()=>{socket.emit('tableLeave');exit();};
socket.on('connect',()=>socket.emit('tableJoin',auth,error=>{if(error)$('status').textContent=error;}));
socket.on('tableEnd',exit);socket.on('disconnect',exit);
socket.on('tableState',next=>{
 if(next.game!=='arm')return;
 state=next;offset=next.now-Date.now();
 const me=next.players.find(p=>p.side===next.self),other=next.players.find(p=>p!==me);
 $('score').textContent=me.name+'  '+next.score[me.side]+' — '+next.score[other.side]+'  '+other.name;
 $('intro').hidden=next.phase!=='intro';
 $('votes').textContent=next.players.filter(p=>p.skip).length+'/2';
 $('skip').disabled=me.skip;
 if(next.phase!=='intro'||me.skip)hold.end();
 $('controls').hidden=next.phase!=='play';
 $('status').textContent=next.phase==='play'?'Q・Pを連打　光ったらOかW':next.phase==='waiting'?'相手を待っています':'';
 const won=next.winner===next.self,result=next.phase==='roundResult'||next.phase==='complete';
 $('result').hidden=!result;
 const key=next.phase+next.round;
 if(result&&key!==resultKey){
   resultKey=key;
   $('result').dataset.tone=won?'win':'loss';
   $('result').querySelector('strong').textContent=won?'勝利':'敗北';
   $('result').querySelector('span').textContent=next.phase==='complete'?'決着　'+next.score[me.side]+' — '+next.score[other.side]:'第 '+next.round+' 本';
   $('result').animate([{opacity:0,scale:'.65'},{opacity:1,scale:'1.08',offset:.63},{opacity:1,scale:'1'}],{duration:590,easing:'ease-out'});
   sound(won?[392,523,659,784]:[392,277,185]);
 }
 for(const p of next.players)if(!actors.has(p.side)){
   const root=originalSuitModel(suits[suitIndex(p.suit)],p.side?0x76baff:0xff806a),bones=new Map();
   root.traverse(node=>{if(node.isBone)bones.set(node.name.toLowerCase(),node);});
   scene.add(root);actors.set(p.side,{root,bones});
 }
});
function input(key){
 if(state?.phase!=='play')return;
 if((key==='KeyW'||key==='KeyO')&&state.prompt&&Date.now()+offset<state.prompt.until)answered=state.prompt.id;
 socket.emit('tableArm',key);
}
for(const button of document.querySelectorAll('[data-key]'))button.addEventListener('pointerdown',e=>{e.preventDefault();input(button.dataset.key);});
document.addEventListener('keydown',e=>{
 if(!e.repeat&&['KeyQ','KeyP','KeyO','KeyW'].includes(e.code)){e.preventDefault();input(e.code);}
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
camera.position.set(3,2.5,2);camera.lookAt(0,1.3,0);
renderer.setAnimationLoop(()=>{
 if(state){
   const now=Date.now()+offset,intro=state.phase==='intro',age=(now-state.start)/1000;
   tilt=T.MathUtils.lerp(tilt,state.tilt||0,.15);
   const angle=tilt*Math.PI*.49;
   joint.set(Math.sin(angle)*.48,1.34+Math.cos(angle)*.47,.06);
   gauntlet.position.copy(joint);gauntlet.rotation.z=-angle;gauntlet.visible=!intro||age>4;
   for(const [side,{root,bones}] of actors){
     const dir=side? -1:1,entrance=intro?T.MathUtils.smoothstep(age,0,3.4):1;
     root.position.set(dir*(.65+(1-entrance)*2.05),0,dir*.04);
     root.rotation.y=-dir*Math.PI/2;
     bones.get('spine_02').rotation.z=tilt*.16;
     root.updateMatrixWorld(true);
     if(!intro||age>3.25){
       const wrist=joint.clone().add(new T.Vector3(dir*.055,-.035,-dir*.065));
       rigArm(root,bones,'r',root.worldToLocal(wrist));
     }
     root.visible=intro||state.self!==side;
   }
   for(const segment of firstPersonArm)segment.visible=!intro;
   if(!intro){
     const dir=state.self?-1:1;
     const shoulder=new T.Vector3(dir*1.19,1.52,dir*.28);
     const elbow=new T.Vector3(dir*.32,1.37,dir*.25);
     const wrist=joint.clone().add(new T.Vector3(dir*.06,-.012,dir*.045));
     placeSegment(firstPersonArm[0],shoulder,elbow);
     placeSegment(firstPersonArm[1],elbow,wrist);
   }
   if(intro){
     const cut=age<3.8;
     camera.position.set(cut?3.3-age*.48:-1.5+(age-3.8)*.11,cut?2.8-age*.19:1.73,cut?4.5-age*.34:2.40-(age-3.8)*.18);
     camera.lookAt(0,1.36,0);
   }else{
     const dir=state.self?-1:1;
     camera.position.set(dir*1.17,1.98,-dir*.05);
     camera.lookAt(-dir*.45,1.46,.03);
   }
   $('pressure').value=state.self?-tilt:tilt;
   const count=state.phase==='count'?Math.max(1,Math.ceil((state.until-now)/1000)):state.phase==='play'&&age<.65?'GO!':'';
   $('count').textContent=count;
   if(count!==beat){beat=count;if(count)sound([count==='GO!'?740:450]);}
   const prompt=state.phase==='play'&&state.prompt&&now<state.prompt.until&&answered!==state.prompt.id;
   $('reaction').hidden=!prompt;
   if(prompt)$('reaction').textContent=state.prompt.key.slice(-1);
 }
 renderer.render(scene,camera);
});
if(auth.match)socket.connect();else $('status').textContent='ロビーから参加してください';
