import * as T from 'three';
import {originalSuitModel} from '../original-avatar.mjs';
import {suits,suitIndex,colors} from '../rules.mjs';
import {attachRagdoll} from '../expedition/ragdoll.mjs';
import {bases,bounds,solids,medusaRange} from './arena.mjs';
const $=id=>document.getElementById(id);
const auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const socket=window.io('/island-duel',{autoConnect:false});
const keys=new Set(),actors=new Map();
let state,offset=0,yaw=0,pitch=.24,distance=6.8,drag,activeSide,lastPhase='',exiting=false,audio;
const canvas=$('world');
const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,innerWidth/innerHeight,.07,220);
const renderer=new T.WebGLRenderer({antialias:!matchMedia('(pointer:coarse)').matches});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;
canvas.append(renderer.domElement);
scene.background=new T.Color(0x86b8c8);scene.fog=new T.FogExp2(0xa0c3cf,.011);
scene.add(new T.HemisphereLight(0xe0f5ff,0x4b6266,2.15));
const sun=new T.DirectionalLight(0xfff2d8,3.1);
sun.position.set(-23,39,21);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-32,right:32,top:30,bottom:-30,far:100});sun.shadow.normalBias=.05;scene.add(sun);
const material=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const concrete=material(0x778991),green=material(0x54d2a0),red=material(0xbd4b53),stone=material(0x9aa1a3),edge=material(0x293c46,.5,.33);
const glass=new T.MeshPhysicalMaterial({color:0x83c9df,opacity:.34,transparent:true,depthWrite:false,roughness:.18});
const water=material(0x287582,.39,.19),island=material(0x526a65),deck=material(0x95a49d),line=material(0xc0d7ce);
function box(mat,x,y,z,w,h,d,parent=scene){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
box(water,0,-3.9,0,420,.25,420).castShadow=false;
box(island,0,-1.92,0,bounds.x*2-1,3.6,bounds.z*2-1);
box(deck,0,-.12,0,bounds.x*2,.24,bounds.z*2);
for(let x=-24;x<=24;x+=4)box(line,x,.004,0,.025,.01,33).castShadow=false;
for(let z=-16;z<=16;z+=4)box(line,0,.004,z,51,.01,.025).castShadow=false;
for(const q of solids){
 box(q.kind==='glass'?glass:concrete,q.x,q.base+q.h/2,q.z,q.w,q.h,q.d);
 if(q.kind==='glass')for(const z of [-3.9,0,3.9])box(edge,q.x,q.base+q.h/2,q.z+z,.17,q.h,.10);
}
const statues=bases.map((base,i)=>{
 box(green,base.spawn.x,.025,base.spawn.z,3.3,.05,1.8);
 box(red,base.statue.x,.025,base.statue.z,1.65,.05,1.65);
 const model=originalSuitModel(suits[i],i?0xf18669:0x8eddf0);
 model.position.set(base.statue.x,.05,base.statue.z);model.rotation.y=0;scene.add(model);
 model.traverse(o=>{if(o.isMesh)o.castShadow=true;});
 return model;
});
const ring=new T.Mesh(new T.RingGeometry(medusaRange-.065,medusaRange,88),new T.MeshBasicMaterial({color:0xff3248,transparent:true,opacity:.78,side:T.DoubleSide,depthWrite:false}));
ring.rotation.x=-Math.PI/2;ring.visible=false;scene.add(ring);
const wood=material(0xa16a3b),grip=material(0x252e36),bronze=material(0x587751,.45,.38),gem=material(0xc5f25b,.25,.23);
const batGeometry=new T.LatheGeometry([[.045,0],[.048,.12],[.035,.28],[.047,.57],[.075,.97],[.074,1.04],[.0,1.09]].map(([x,y])=>new T.Vector2(x,y)),18);
function equipment(root){
 const bat=new T.Mesh(batGeometry,wood);root.add(bat);
 const handle=new T.Mesh(new T.CylinderGeometry(.040,.046,.25,12),grip);handle.position.y=.16;bat.add(handle);
 const glove=new T.Group();root.add(glove);box(bronze,0,0,.04,.18,.16,.28,glove);
 const stone=new T.Mesh(new T.IcosahedronGeometry(.071,1),gem);stone.position.set(0,.10,.08);glove.add(stone);
 for(const s of [-1,1]){
   const curve=new T.CatmullRomCurve3([new T.Vector3(s*.054,.078,-.07),new T.Vector3(s*.11,.107,.015),new T.Vector3(s*.11,.105,.12),new T.Vector3(s*.08,.15,.18)]);
   glove.add(new T.Mesh(new T.TubeGeometry(curve,9,.022,7),bronze));
 }
 return {bat,glove};
}
const axis=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0);
const batTip=new T.Vector3(),stance=new T.Vector3();
const right=new T.Vector3(),left=new T.Vector3(),elbow=new T.Vector3(),vector=new T.Vector3();
function rigArm(root,bones,side,wrist){
 const upper=bones.get('upperarm_'+side),lower=bones.get('lowerarm_'+side);
 if(!upper||!lower)return;
 // All targets are in the model's local frame.
 const shoulder=upper.parent.worldToLocal(upper.getWorldPosition(new T.Vector3()));
 const target=upper.parent.worldToLocal(root.localToWorld(wrist.clone()));
 vector.copy(target).sub(shoulder);
 const length=T.MathUtils.clamp(vector.length(),.07,.59);vector.normalize();
 const bend=new T.Vector3(side==='r'?-.34:.34,-1,.16);bend.addScaledVector(vector,-bend.dot(vector)).normalize();
 const jointDistance=(length*length+.31**2-.30**2)/(2*length);
 elbow.copy(shoulder).addScaledVector(vector,jointDistance).addScaledVector(bend,Math.sqrt(Math.max(0,.31**2-jointDistance**2)));
 upper.quaternion.setFromUnitVectors(axis,elbow.clone().sub(shoulder).normalize());
 lower.quaternion.setFromUnitVectors(axis,shoulder.clone().addScaledVector(vector,length).sub(elbow).normalize().applyQuaternion(upper.quaternion.clone().invert()));
}
function makeActor(p){
 const root=originalSuitModel(suits[suitIndex(p.suit)],colors[p.side]);scene.add(root);
 const bones=new Map(),materials=new Set();
 root.traverse(o=>{if(o.isBone)bones.set(o.name.toLowerCase(),o);if(o.isMesh){o.castShadow=o.receiveShadow=true;materials.add(o);}});
 return {root,bones,materials,held:equipment(root),carry:null,body:null,impact:0,walk:0,last:null,phase:null,stone:false};
}
function clearFall(a){
 if(!a.body)return;
 a.body.physics?.dispose();a.body.root.removeFromParent();a.body=null;a.root.visible=true;
}
const identity=new T.Quaternion();
const ragBoxes=[
 {position:new T.Vector3(0,-1,0),size:new T.Vector3(bounds.x*2,2,bounds.z*2),rotation:identity},
 ...solids.map(q=>({position:new T.Vector3(q.x,q.base+q.h/2,q.z),size:new T.Vector3(q.w,q.h,q.d),rotation:identity}))
];
function fall(a,p){
 clearFall(a);
 const root=originalSuitModel(suits[suitIndex(p.suit)],colors[p.side]);
 root.position.copy(a.root.position);root.quaternion.copy(a.root.quaternion);scene.add(root);
 const body={root,physics:null};a.body=body;
 attachRagdoll(root,{height:()=>0,overVoid:()=>true},center=>ragBoxes.filter(box=>Math.abs(box.position.x-center.x)<box.size.x/2+8&&Math.abs(box.position.z-center.z)<box.size.z/2+8),{
   zone:'body',impulse:{x:p.impact.x*5,y:3.5,z:p.impact.z*5}
 }).then(physics=>{
   if(a.body!==body)physics?.dispose();else if(physics){body.physics=physics;a.root.visible=false;}
 }).catch(()=>{});
}
function voice(type){
 if(!audio)return;
 const t=audio.currentTime,n=audio.createBuffer(1,Math.floor(audio.sampleRate*.48),audio.sampleRate),samples=n.getChannelData(0);
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
 source.buffer=n;filter.type='bandpass';filter.frequency.setValueAtTime(type==='medusa'?3100:510,t);
 filter.frequency.exponentialRampToValueAtTime(type==='medusa'?920:140,t+.34);
 gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(type==='medusa'?.25:.15,t+.07);gain.gain.exponentialRampToValueAtTime(.001,t+.43);
 source.connect(filter).connect(gain).connect(audio.destination);source.start(t);
}
function animate(p,a,now,dt){
 const running=state.phase==='play',down=p.fall>now,stoned=p.stone>now;
 const target=new T.Vector3(p.x,p.y,p.z);
 const snap=a.phase!==state.phase||!a.last||a.root.position.distanceTo(target)>6;
 const travel=snap?0:a.root.position.distanceTo(target);
 if(snap)a.root.position.copy(target);else a.root.position.lerp(target,1-Math.exp(-dt*19));
 a.root.rotation.y=p.id===state.self&&running&&!down&&!stoned?yaw:p.yaw;
 a.last=p;a.phase=state.phase;
 if(down&&p.impact&&p.impact.at!==a.impact){a.impact=p.impact.at;fall(a,p);}
 if(!down)clearFall(a);else a.body?.physics?.update(dt);
 if(stoned!==a.stone){
   a.stone=stoned;
   for(const mesh of a.materials){mesh.userData.original??=mesh.material;mesh.material=stoned?stone:mesh.userData.original;}
 }
 if(stoned)return;
 a.walk+=travel*8;
 const stride=Math.sin(a.walk)*Math.min(.55,travel*1.3);
 for(const [i,s] of ['l','r'].entries()){
   a.bones.get('thigh_'+s).rotation.x=stride*(i?1:-1);
   a.bones.get('calf_'+s).rotation.x=-Math.max(0,stride*(i?1:-1))*.88;
 }
 const age=now-p.attack;
 if(p.attack&&a.sound!==p.attack){a.sound=p.attack;if(age<250)voice(p.attackType);}
 const swing=p.attackType==='bat'&&age>=0&&age<670;
 const medusa=p.weapon==='medusa';
 right.set(-.42,1.16,.38);left.set(.42,1.20,.28);batTip.set(-.20,.96,.13);
 if(medusa){
   const pull=p.attackType==='medusa'&&age>=0&&age<480?Math.sin(Math.PI*Math.min(1,age/480))*.28:0;
   right.set(-.35,1.55,.61-pull);
 }else if(swing){
   const wind=Math.min(1,age/180),strike=T.MathUtils.smoothstep(age,180,435),recover=T.MathUtils.smoothstep(age,435,670);
   right.lerp(stance.set(-.55,1.87,-.28),wind).lerp(stance.set(.28,1.03,.44),strike).lerp(stance.set(-.42,1.16,.38),recover);
   batTip.lerp(stance.set(-.5,.65,-.57),wind).lerp(stance.set(.73,-.48,.22),strike).lerp(stance.set(-.20,.96,.13),recover);
 }
 if(p.carry){right.set(-.27,1.28,.45);left.set(.27,1.28,.45);}
 rigArm(a.root,a.bones,'r',right);rigArm(a.root,a.bones,'l',left);
 a.held.bat.position.copy(right);a.held.bat.quaternion.setFromUnitVectors(up,batTip.normalize());
 a.held.glove.position.copy(right);
 a.held.bat.visible=!medusa&&!p.carry&&!down&&running;a.held.glove.visible=medusa&&!p.carry&&!down&&running;
 if(p.carry&&!a.carry){
   a.carry=originalSuitModel(suits[1-p.side],p.side?0x8eddf0:0xf18669);a.root.add(a.carry);
   a.carry.position.set(0,1.08,.53);a.carry.rotation.z=Math.PI/2;
 }
 if(a.carry)a.carry.visible=p.carry;
}
function exit(){
 if(exiting)return;exiting=true;
 if(parent!==window)parent.postMessage({type:'duel-return'},location.origin);else location.href='/';
}
$('leave').onclick=()=>{socket.emit('islandLeave');exit();};
$('yes').onclick=()=>socket.emit('islandReplay',true);$('no').onclick=()=>socket.emit('islandReplay',false);
for(const button of document.querySelectorAll('[data-vote]'))button.onclick=()=>socket.emit('islandVote',button.dataset.vote);
for(const button of document.querySelectorAll('[data-weapon]'))button.onclick=()=>socket.emit('islandWeapon',button.dataset.weapon);
function unlockSound(){
 if(!audio){const Engine=window.AudioContext||window.webkitAudioContext;if(Engine)audio=new Engine();}
 audio?.resume().catch(()=>{});
}
function attack(){unlockSound();socket.emit('islandAttack');}
document.addEventListener('pointerdown',unlockSound,{once:true,capture:true});
$('touchAttack').onclick=attack;
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('keydown',e=>{
 if(['KeyW','KeyA','KeyS','KeyD','Space','KeyE'].includes(e.code)){e.preventDefault();keys.add(e.code);}
 if(e.code==='Digit1'||e.code==='Digit2')socket.emit('islandWeapon',e.code==='Digit1'?'bat':'medusa');
});
document.addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
for(const button of document.querySelectorAll('[data-key]')){
 const key=button.dataset.key;
 button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>keys.delete(key));
}
canvas.onpointerdown=e=>{
 if(e.pointerType==='touch'){canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];}
 else if(e.button===0){if(document.pointerLockElement!==canvas)canvas.requestPointerLock?.()?.catch?.(()=>{});attack();}
};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas){yaw-=e.movementX*.004;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-.35,1.08);}});
canvas.onpointermove=e=>{
 if(!drag||e.pointerType!=='touch')return;
 yaw-=(e.clientX-drag[0])*.008;pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.008,-.35,1.08);drag=[e.clientX,e.clientY];
};
canvas.onwheel=e=>{e.preventDefault();distance=T.MathUtils.clamp(distance*Math.exp(e.deltaY*.0021),3,12);};
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
socket.on('connect',()=>socket.emit('islandJoin',auth,error=>{if(error)$('banner').textContent=error;}));
socket.on('islandEnd',exit);socket.on('disconnect',exit);
socket.on('islandState',s=>{state=s;offset=s.now-Date.now();});
if(auth.match)socket.connect();else $('banner').textContent='ロビーから参加してください';
setInterval(()=>{
 if(state?.phase!=='play'||!socket.connected)return;
 const f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
 socket.volatile.emit('islandInput',{x:Math.sin(yaw)*f-Math.cos(yaw)*side,z:Math.cos(yaw)*f+Math.sin(yaw)*side,yaw,jump:keys.has('Space'),grab:keys.has('KeyE')});
},40);
const aim=new T.Vector3(),wanted=new T.Vector3(),ray=new T.Raycaster(),dir=new T.Vector3(),obstacles=scene.children.filter(node=>node.isMesh&&node.position.y>0&&node!==ring);
let last=performance.now(),hudAt=0;
renderer.setAnimationLoop(ts=>{
 const dt=Math.min(.05,(ts-last)/1000);last=ts;
 if(state){
   const now=Date.now()+offset,my=state.players.find(p=>p.id===state.self),other=state.players.find(p=>p.id!==state.self);
   if(state.phase==='count'&&lastPhase!=='count'){yaw=my.yaw;activeSide=my.side;keys.clear();}
   lastPhase=state.phase;
   for(const p of state.players){if(!actors.has(p.id))actors.set(p.id,makeActor(p));animate(p,actors.get(p.id),now,dt);}
   const root=actors.get(my.id).root;
   aim.copy(root.position).add(stance.set(0,1.5,0));
   wanted.copy(aim).add(stance.set(-Math.sin(yaw)*distance*Math.cos(pitch),Math.sin(pitch)*distance+.62,-Math.cos(yaw)*distance*Math.cos(pitch)));
   dir.copy(wanted).sub(aim);ray.set(aim,dir.clone().normalize());ray.far=dir.length();
   const block=ray.intersectObjects(obstacles,false)[0];
   if(block)wanted.copy(aim).addScaledVector(ray.ray.direction,Math.max(.65,block.distance-.27));
   wanted.y=Math.max(wanted.y,.3);
   camera.position.copy(wanted);camera.lookAt(aim);
   ring.visible=state.phase==='play'&&my.weapon==='medusa'&&!my.carry&&my.stone<=now&&my.fall<=now;
   ring.position.set(my.x,my.y+.035,my.z);
   for(const [i,statue] of statues.entries())statue.visible=!state.players.some(p=>p.side!==i&&p.carry);
   if(ts>=hudAt){
     hudAt=ts+80;
     const voting=state.phase==='vote',over=state.phase==='result',playing=state.phase==='play',count=state.phase==='count';
     document.body.classList.toggle('count',count);
     $('vote').hidden=!voting;$('result').hidden=!over;$('score').hidden=voting||state.phase==='waiting';
     $('weapons').hidden=!playing;
     const seconds=Math.ceil(state.timeLeft/1000),mine=activeSide??my.side;
     $('score').textContent=state.scores[mine]+'　·　'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+'　·　'+state.scores[1-mine];
     $('banner').textContent=count?Math.max(1,Math.ceil((state.until-now)/1000)):playing&&now<state.until+570?'GO!':state.phase==='waiting'?'相手を待機中':'';
     $('voteTime').textContent='残り '+Math.max(0,Math.ceil((state.until-now)/1000))+' 秒';
     for(const [i,b] of [...document.querySelectorAll('[data-vote]')].entries()){b.querySelector('span').textContent=state.votes[i]+' 票';b.setAttribute('aria-pressed',String(b.dataset.vote===state.vote));}
     $('winner').textContent=state.winner?(state.winner===my.id?my.name:other.name)+' の勝利！':'引き分け';
     $('again').textContent=state.replay?'相手を待っています':'もう一度？';$('yes').disabled=state.replay;
     for(const b of document.querySelectorAll('[data-weapon]')){
       b.hidden=b.dataset.weapon==='medusa'&&state.loadout!=='both';
       b.disabled=my.carry;b.setAttribute('aria-pressed',String(b.dataset.weapon===my.weapon));
       if(b.dataset.weapon==='medusa')b.textContent='2　メデューサ'+(state.medusaAt>now?' '+Math.ceil((state.medusaAt-now)/1000)+'秒':'');
     }
     $('notice').hidden=!playing||!(my.carry||my.grabAt||my.stone>now||my.fall>now);
     $('status').textContent=my.carry?'自分の基地へ戻れ':my.stone>now?'石化中':my.fall>now?'転倒中':'像を持ち上げる';
     $('grabbing').hidden=!my.grabAt;$('grabbing').value=my.grabAt?Math.min(1000,now-my.grabAt):0;
   }
 }
 renderer.render(scene,camera);
});
