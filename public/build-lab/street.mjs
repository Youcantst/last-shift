import {jumpHeight} from '../jump.mjs';
import {motion} from '../motion.mjs';
import * as T from 'three';
import {weapons,townBlocks,wallDistance,canWalk} from './town.mjs';
import {adminPanel} from '../admin-panel.mjs';

const $=id=>document.getElementById(id);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(69,innerWidth/innerHeight,.04,140);
scene.background=new T.Color(0xa7c6d4);scene.fog=new T.Fog(0xa7c6d4,48,105);
const renderer=new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.toneMapping=T.ACESFilmicToneMapping;$('world').append(renderer.domElement);
scene.add(new T.HemisphereLight(0xffefe1,0x7b8c94,2.1));
const sun=new T.DirectionalLight(0xffddb0,2.7);
sun.position.set(-22,35,14);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-30,right:30,top:30,bottom:-30,far:90});
scene.add(sun,camera);
const materials=new Map();
function mesh(w,h,d,color,x,y,z,parent=scene,shadow=true){
 if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.72}));
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),materials.get(color));
 m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
mesh(65,.2,65,0x505b60,0,-.12,0);
for(let z=-21;z<=21;z+=4)mesh(.12,.016,1.75,0xd8bd7d,0,.002,z,scene,false);
for(const side of [-1,1]){
 mesh(1.28,.08,46,0xb4afa3,side*9.8,.025,0,scene,false);
 for(let z=-17;z<22;z+=11){
   mesh(.11,4,.11,0x4e5559,side*9.7,2,z);
   mesh(.66,.10,.22,0xf6dba5,side*9.55,4,z);
 }
}
for(const [x,z,w,d,h,color] of townBlocks){
 mesh(w,h,d,color,x,h/2,z);
 if(h<2){
   mesh(w+.08,.06,d+.08,0x444e4a,x,h,z);
   for(const sign of [-1,1])mesh(.065,h,.066,0xa79a82,x+sign*(w/2-.13),h/2,z+d/2+.017);
 }
 if(h<3.2||w<2||d<2)continue;
 mesh(w+.34,.18,d+.34,0x655f5c,x,h,z);
 for(const sign of [-1,1]){
   for(let offset=-d/2+1.4;offset<d/2-1;offset+=2.35){
     mesh(.05,1.12,1.12,0x435967,x+sign*(w/2+.028),h*.66,z+offset,scene,false);
     mesh(.12,.09,1.29,0xd1c6ac,x+sign*(w/2+.055),h*.66-.59,z+offset,scene,false);
   }
   for(let offset=-w/2+1.4;offset<w/2-1;offset+=2.35){
     mesh(1.12,1.04,.05,0x506675,x+offset,h*.68,z+sign*(d/2+.028),scene,false);
   }
 }
 mesh(1.25,2.45,.06,0x544d47,x,1.22,z+d/2+.032,scene,false);
 mesh(1.7,.14,.63,0x796b60,x,2.55,z+d/2+.18,scene,false);
}
const rig=new T.Group(),gun=new T.Group(),mag=new T.Group();
camera.add(rig);rig.add(gun,mag);
const sleeves=[-.25,.2].map((x,i)=>{
 const hand=mesh(.105,.122,.34,0x394956,x,-.12,i===0?-.32:-.13,rig,false);
 hand.rotation.x=-.35;return hand;
});
const flash=mesh(.061,.052,.14,0xffba57,0,.09,-.97,rig,false);
flash.material=new T.MeshBasicMaterial({color:0xffc06e});flash.visible=false;
let drawn='';
function drawGun(id){
 if(drawn===id)return;
 drawn=id;
 for(const group of [gun,mag])while(group.children.length){const m=group.children[0];group.remove(m);m.geometry.dispose();}
 const barrel={ar:.76,shotgun:.88,sniper:1.01,smg:.59}[id];
 mesh(.105,.13,.46,0x2f373f,0,.065,-.36,gun,false);
 mesh(.064,.052,barrel-.33,0x42494e,0,.087,-(barrel+.33)/2,gun,false);
 mesh(.112,.087,.26,id==='shotgun'?0x865d42:0x68747a,0,.028,-.55,gun,false);
 mesh(.072,.114,.20,0x323940,0,.052,.015,gun,false);
 mesh(.052,id==='sniper'?.087:.037,.22,0x232b32,0,.154,-.38,gun,false);
 mesh(.062,.134,.087,0x242c33,0,-.068,-.19,gun,false).rotation.x=-.27;
 if(id!=='shotgun')mesh(.076,.22,.126,0x343e44,0,-.092,-.38,mag,false).rotation.x=-.12;
 flash.position.z=-barrel-.05;
}
const actors=new Map(),screenPoint=new T.Vector3();
function actor(p){
 let a=actors.get(p.id);
 if(a)return a;
 const root=new T.Group();scene.add(root);
 const color=p.team==='A'?0x429eb1:0xb96051;
 mesh(.48,.58,.3,color,0,1.17,0,root);
 mesh(.32,.32,.31,0x313e48,0,1.63,0,root);
 mesh(.29,.075,.033,0x9dd3e1,0,1.65,-.16,root);
 const legs=[];
 for(const side of [-1,1]){
   const hip=new T.Group(),knee=new T.Group();
   hip.position.set(side*.12,.88,0);knee.position.y=-.36;root.add(hip);hip.add(knee);
   mesh(.15,.39,.17,0x3c4b56,0,-.16,0,hip);
   mesh(.14,.35,.15,0x3c4b56,0,-.15,0,knee);
   mesh(.165,.11,.26,0x293740,0,-.32,-.06,knee);
   legs.push({hip,knee});
   mesh(.15,.4,.16,color,side*.31,1.18,-.09,root).rotation.x=-.69;
 }
 mesh(.075,.085,.58,0x32363a,.14,1.22,-.36,root);
 const marker=document.createElement('i');marker.className='wallmark';$('marks').append(marker);
 a={root,marker,legs,stride:0,moving:0};actors.set(p.id,a);return a;
}
const socket=io('/duel'),keys=new Set();
const admin=adminPanel(socket,settings=>socket.emit('duelAdmin',settings));
const invite=new URLSearchParams(location.search).get('room');
$('name').value=localStorage.getItem('shift-name')||'';$('code').value=invite||'';
let state=null,rooms=[],pending=null,yaw=0,pitch=0,round='',fireHeld=false,specIndex=0;
let ads=false,adsBlend=0,clockOffset=0;
const hitNumbers=[];
let own,viewX=0,viewZ=0,recoil=0,shotUntil=0,feedbackUntil=0,localReload=0,shotNext=0,previous=performance.now();
function say(text){$('feedback').textContent=text;feedbackUntil=performance.now()+900;}
function drawRooms(){
 $('rooms').replaceChildren(...rooms.map(room=>{
   const button=document.createElement('button');button.className='secondary';
   button.textContent=room.title+'　A '+room.A+'/3　B '+room.B+'/3';
   button.onclick=()=>choose({code:room.code});return button;
 }));
 if(!rooms.length)$('rooms').textContent='公開ルームがありません';
}
function teamOptions(){
 if(!pending)return;
 const room=rooms.find(r=>r.code===pending.code.trim().toUpperCase());
 $('teamInfo').textContent=room?.phase==='fight'?'現在のラウンドは観戦になります。':'両チームに参加者がそろうと開始します。';
 for(const team of ['A','B']){
   const button=$('pick'+team),count=room?.[team]||0;
   button.disabled=count>=3||(pending.switchTeam&&own?.team===team);button.textContent=team+'チーム '+count+'/3';
 }
}
function choose(data){
 if(!$('name').value.trim()){$('name').focus();return;}
 pending={code:'',...data};teamOptions();$('teamDialog').showModal();
}
$('switchTeam').onclick=()=>{pending={code:state.code,switchTeam:true};teamOptions();$('teamDialog').showModal();};
$('create').onclick=()=>choose({create:true,title:$('title').value});
$('join').onsubmit=e=>{e.preventDefault();choose({code:$('code').value});};
for(const team of ['A','B'])$('pick'+team).onclick=()=>{
 if(!pending)return;
 if(pending.switchTeam){pending=null;$('teamDialog').close();socket.emit('duelTeam',team);return;}
 const name=$('name').value.trim();localStorage.setItem('shift-name',name);
 const data={...pending,name,team};pending=null;$('teamDialog').close();
 socket.timeout(5000).emit('duelJoin',data,(err,message)=>{$('error').textContent=message||(err?'接続がタイムアウトしました':'');});
};
function front(){
 state=null;own=null;ads=false;fireHeld=false;round='';$('front').hidden=false;$('match').hidden=true;
 document.exitPointerLock?.();drawRooms();
}
$('exit').onclick=()=>{socket.emit('duelLeave');front();};
$('copy').onclick=async()=>{
 const url=new URL(location.pathname,location.origin);url.searchParams.set('room',state.code);
 try{await navigator.clipboard.writeText(url.href);say('招待リンクをコピーしました');}
 catch{say(state.code);}
};
socket.on('duelRooms',values=>{rooms=values;if(!state)drawRooms();if($('teamDialog').open)teamOptions();});
socket.on('disconnect',()=>{front();$('error').textContent='接続が切れました';});
const options=$('weapon');
for(const [id,w] of Object.entries(weapons)){const o=document.createElement('option');o.value=id;o.textContent=w.name;options.append(o);}
function equip(id){if(own&&weapons[id])socket.emit('duelEquip',id);}
options.onchange=()=>equip(options.value);
$('finishLoadout').onclick=()=>socket.emit('duelReady');
function alive(){return state?.phase==='fight'&&own?.inRound&&own.hp>0;}
socket.on('duelState',next=>{
 const self=next.players.find(p=>p.id===socket.id);if(!self)return;
 const joining=!state;
 const token=next.phase==='fight'?next.until:'';
 if(round!==token&&token){
   viewX=self.x;viewZ=self.z;yaw=self.yaw;pitch=0;shotNext=0;recoil=0;
 }
 round=token;state=next;own=self;clockOffset=next.now-Date.now();
 if(joining)admin.sync();
 if(!alive())ads=false;
 $('front').hidden=true;$('match').hidden=false;
 $('switchTeam').hidden=!['waiting','loadout'].includes(next.phase);
 $('clock').textContent=next.phase==='waiting'?'待機中':Math.max(0,Math.ceil((next.until-next.now)/1000))+'秒';
 $('message').textContent={
   waiting:'相手チームを待っています　'+next.code,loadout:'武器を選んで「装備選択完了」　'+$('clock').textContent,
   result:next.winner?next.winner+'チームの勝利':'引き分け',
   fight:!self.inRound?'次のラウンドまで観戦':!self.hp?'観戦中 ・ Tabで切替':''
 }[next.phase];
 for(const team of ['A','B']){
   const list=next.players.filter(p=>p.team===team),element=$('team'+team);
   element.replaceChildren(document.createTextNode(team+' / '+list.filter(p=>p.inRound&&p.hp>0).length+' 生存'),document.createElement('br'));
   for(const p of list){
     const badge=document.createElement('span');badge.textContent=p.name+(next.phase==='loadout'&&p.ready?' ✓':'');
     badge.className=!p.inRound?'bench':!p.hp?'out':'';element.append(badge);
   }
 }
 const id=next.me.weapon,reload=next.me.reloadUntil>next.now;
 $('finishLoadout').hidden=next.phase!=='loadout';
 $('finishLoadout').disabled=self.ready;
 $('finishLoadout').textContent=self.ready?'他のプレイヤーを待機中':'装備選択完了';
 options.disabled=next.phase==='fight'||next.phase==='loadout'&&self.ready;
 options.value=id;$('health').textContent='HP '+self.hp;
 $('ammo').textContent=reload?'装填中':next.me.ammo[id]+' / '+weapons[id].magazine;
 $('crosshair').hidden=!alive();$('aimCircle').hidden=!alive()||!next.me.lock;
 if(reload&&localReload!==next.me.reloadUntil){localReload=next.me.reloadUntil;reloadSound(id==='shotgun');}
});
let audio;
function sound(shoot,type){
 try{
   audio??=new AudioContext();audio.resume().catch(()=>{});
   const start=audio.currentTime,length=shoot?type==='shotgun'?.27:.13:.075;
   const buffer=audio.createBuffer(1,Math.ceil(length*audio.sampleRate),audio.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/data.length*(shoot?5:12));
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=buffer;filter.type=shoot?'lowpass':'bandpass';
   filter.frequency.setValueAtTime(shoot?2000:1450,start);filter.frequency.exponentialRampToValueAtTime(shoot?185:630,start+length);
   gain.gain.value=shoot?.38:.19;source.connect(filter).connect(gain).connect(audio.destination);source.start();
 }catch{}
}
function reloadSound(shell){sound(false);if(!shell)setTimeout(()=>sound(false),740);}
socket.on('duelShot',info=>{
 const kick={shotgun:.12,sniper:.15,ar:.063,smg:.041}[info.weapon];
 recoil=Math.min(.36,recoil+kick*(ads?.62:1));shotUntil=performance.now()+65;sound(true,info.weapon);
 for(const hit of info.hits){
   const node=document.createElement('span');node.className='hit-number';
   const digits=String(hit.damage);
   for(const [i,digit] of [...digits].entries()){
     const span=document.createElement('i');span.textContent=digit;
     span.style.setProperty('--fall',i<(digits.length/2)?'-1':'1');node.append(span);
   }
   $('marks').append(node);hitNumbers.push({node,point:new T.Vector3(...hit.point),until:performance.now()+840});
 }
});
socket.on('duelImpact',()=>{
 document.body.classList.remove('street-hit');void document.body.offsetWidth;document.body.classList.add('street-hit');
});
function tryFire(now){
 if(!alive()||admin.open||now<shotNext)return;
 const id=state.me.weapon;
 if(!state.me.ammo[id]){socket.emit('duelReload');shotNext=now+300;return;}
 shotNext=now+weapons[id].interval;socket.emit('duelFire');
}
const surface=renderer.domElement;
surface.addEventListener('mousedown',e=>{
 if(!state||admin.open||!alive())return;
 if(e.button===2){if(document.pointerLockElement===surface)ads=true;return;}
 if(e.button!==0)return;
 if(document.pointerLockElement!==surface){surface.requestPointerLock()?.catch(()=>{});return;}
 fireHeld=true;tryFire(performance.now());
});
surface.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mouseup',e=>{if(e.button===0)fireHeld=false;if(e.button===2)ads=false;});
addEventListener('blur',()=>{keys.clear();fireHeld=false;ads=false;});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==surface){keys.clear();fireHeld=false;ads=false;}});
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==surface||!alive()||admin.open)return;
 yaw-=e.movementX*.00265;pitch=T.MathUtils.clamp(pitch-e.movementY*.00265,-1.48,1.48);
});
addEventListener('keydown',e=>{
 if(!state||admin.open||e.target.matches?.('input,select,button'))return;
 if(['KeyA','KeyD','KeyW','KeyS'].includes(e.code)){keys.add(e.code);e.preventDefault();}
 if(e.code==='Space'&&alive()){e.preventDefault();if(!e.repeat)socket.emit('duelJump');}
 if(e.code==='KeyR'&&!e.repeat)socket.emit('duelReload');
 if(e.code==='Tab'&&!alive()){e.preventDefault();specIndex++;}
 if(/^Digit[1-4]$/.test(e.code))equip(Object.keys(weapons)[+e.code.slice(-1)-1]);
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function aimAssist(){
 if(!state.me.lock||!alive()||document.pointerLockElement!==surface||admin.open)return;
 const targets=state.players.filter(p=>p.inRound&&p.hp>0&&p.team!==own.team);
 let closest=66,best;
 for(const p of targets){
   screenPoint.set(p.x,1.44,p.z).project(camera);
   if(screenPoint.z>1)continue;
   const screen=Math.hypot(screenPoint.x*innerWidth/2,screenPoint.y*innerHeight/2);
   if(screen>=closest)continue;
   const dx=p.x-viewX,dz=p.z-viewZ,dy=-.13,distance=Math.hypot(dx,dy,dz);
   if(wallDistance([viewX,1.57,viewZ],[dx/distance,dy/distance,dz/distance])<distance)continue;
   closest=screen;best={yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))};
 }
 if(best){yaw=best.yaw;pitch=best.pitch;}
}
let lastInput=0;
function frame(now){
 const dt=Math.min(.05,(now-previous)/1000);previous=now;
 const play=alive(),spectatable=state?.players.filter(p=>p.inRound&&p.hp>0&&p.team===own?.team)||[];
 const observed=spectatable[specIndex%spectatable.length];
 rig.visible=play;
 if(play){
   aimAssist();
   let x=0,z=0;
   if(!admin.open){
     const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),span=Math.hypot(side,forward)||1;
     x=(side*Math.cos(yaw)-forward*Math.sin(yaw))/span;z=(-side*Math.sin(yaw)-forward*Math.cos(yaw))/span;
   }
   if(now-lastInput>34){socket.volatile.emit('duelInput',{x,z,yaw,pitch:pitch+recoil*.37,ads});lastInput=now;}
   const nx=viewX+x*4.17*dt,nz=viewZ+z*4.17*dt;
   if(canWalk(nx,viewZ))viewX=nx;if(canWalk(viewX,nz))viewZ=nz;
   viewX=T.MathUtils.lerp(viewX,own.x,(x||z)?0.10:0.36);
   viewZ=T.MathUtils.lerp(viewZ,own.z,(x||z)?0.10:0.36);
   camera.position.set(viewX,1.57+jumpHeight(Date.now()+clockOffset-(own.jumpAt||0)),viewZ);camera.rotation.set(pitch+recoil*.37,yaw,0,'YXZ');
   if(fireHeld&&['ar','smg'].includes(state.me.weapon))tryFire(now);
   drawGun(state.me.weapon);
   recoil*=Math.exp(-dt*16);
   const remaining=state.me.reloadUntil-state.now,weapon=weapons[state.me.weapon];
   const cycle=remaining>0?Math.max(0,Math.min(1,1-remaining/weapon.reload)):0,lower=Math.sin(cycle*Math.PI);
   adsBlend=T.MathUtils.lerp(adsBlend,ads&&!lower?1:0,1-Math.exp(-dt*17));
   rig.position.set(T.MathUtils.lerp(.22,0,adsBlend),T.MathUtils.lerp(-.22,-.154,adsBlend)-lower*.15+Math.sin(now*.011)*Math.hypot(x,z)*.016,T.MathUtils.lerp(-.15,-.012,adsBlend)+recoil);
   rig.rotation.set(-recoil*1.1-lower*.37,lower*.24,lower*.12);
   mag.position.set(0,-lower*.19,lower*.12);sleeves[0].position.y=-.12-lower*.15;
   flash.visible=now<shotUntil;
 }else if(observed){
   camera.position.set(observed.x,1.57+jumpHeight(Date.now()+clockOffset-(observed.jumpAt||0)),observed.z);camera.rotation.set(0,observed.yaw,0,'YXZ');
 }else{
   camera.position.set(11,11,19);camera.lookAt(-3,1,-12);
 }
 const fov=T.MathUtils.lerp(69,{sniper:29,ar:52,shotgun:57,smg:55}[state?.me.weapon]||52,play?adsBlend:0);
 if(Math.abs(camera.fov-fov)>.03){camera.fov=fov;camera.updateProjectionMatrix();}
 camera.updateMatrixWorld();
 for(let i=hitNumbers.length-1;i>=0;i--){
   const hit=hitNumbers[i];
   if(!state||now>=hit.until){hit.node.remove();hitNumbers.splice(i,1);continue;}
   screenPoint.copy(hit.point).project(camera);
   hit.node.hidden=screenPoint.z>1||screenPoint.z< -1;
   hit.node.style.left=(screenPoint.x+1)*50+'%';hit.node.style.top=(1-screenPoint.y)*50+'%';
 }
 const current=new Set((state?.players||[]).map(p=>p.id));
 const visible=new Set();
 for(const p of state?.players||[]){
   if(!p.inRound||p.hp<=0||p.id===own?.id||!play&&p.id===observed?.id)continue;
   visible.add(p.id);const a=actor(p);a.root.visible=true;
   if(a.x!==p.x||a.z!==p.z){
     if(a.x!==undefined)a.moving=now;
     a.x=p.x;a.z=p.z;
   }
   const age=Date.now()+clockOffset-(p.jumpAt||0),height=jumpHeight(age);
   a.root.position.set(p.x,height,p.z);a.root.rotation.y=p.yaw;
   const walking=now-a.moving<180;
   a.stride+=dt*(walking?1.65:.55);
   const clip=height>0?motion.air:walking?motion.walk:motion.idle;
   const frameIndex=Math.floor((height>0?Math.min(.99,age/740):a.stride%1)*(clip.frames.length-1));
   for(const [index,leg] of a.legs.entries()){
     const channel=index*6,pose=clip.frames[frameIndex];
     leg.hip.rotation.x=T.MathUtils.lerp(leg.hip.rotation.x,pose[channel],.35);
     leg.knee.rotation.x=T.MathUtils.lerp(leg.knee.rotation.x,pose[channel+1],.35);
   }
   a.marker.hidden=true;
   if(state.me.wall&&p.team!==own.team){
     screenPoint.set(p.x,.89,p.z).project(camera);
     a.marker.hidden=screenPoint.z>1||Math.abs(screenPoint.x)>1||Math.abs(screenPoint.y)>1;
     a.marker.style.left=(screenPoint.x+1)*50+'%';a.marker.style.top=(1-screenPoint.y)*50+'%';
   }
 }
 for(const [id,a] of actors){
   if(!current.has(id)){
     a.root.removeFromParent();a.root.traverse(m=>m.geometry?.dispose());a.marker.remove();actors.delete(id);
   }else if(!visible.has(id)){a.root.visible=false;a.marker.hidden=true;}
 }
 if(now>feedbackUntil)$('feedback').textContent='';
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
drawRooms();requestAnimationFrame(frame);
