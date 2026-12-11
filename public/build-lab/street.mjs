import {playStep} from '../footsteps.mjs';
import {attachRunner} from '../runner-rig.mjs';
import {jumpHeight} from '../jump.mjs';
import {motion} from '../motion.mjs';
import * as T from 'three';
import {weapons,townBlocks,wallDistance,canWalk,captureRadius,captureHold,matchTarget} from './town.mjs';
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
const materials=new Map(),scans=new Map();
function surfaceMaterial(color,id){
 const key=color+':'+id;
 if(!materials.has(key)){
   const mat=new T.MeshStandardMaterial({color,roughness:id==='metal'?.49:.78,metalness:id==='metal'?.35:.04});
   if(id){
     if(!scans.has(id)){
       const texture=new T.TextureLoader().load('/expedition/textures/concrete.webp');
       texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
       texture.repeat.set(id==='yard'?22:3,id==='yard'?22:2);texture.anisotropy=4;scans.set(id,texture);
     }
     mat.map=scans.get(id);
     mat.color.lerp(new T.Color(0xe2d3b6),.25);
   }
   materials.set(key,mat);
 }
 return materials.get(key);
}
function mesh(w,h,d,color,x,y,z,parent=scene,shadow=true,finish=''){
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),surfaceMaterial(color,finish));
 m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
const arena=new T.Group(),briefing=new T.Group();scene.add(arena,briefing);
mesh(65,.2,65,0x76766b,0,-.12,0,arena,true,'yard');
for(let z=-21;z<=21;z+=4)mesh(.12,.016,1.75,0xd8bd7d,0,.002,z,scene,false);
for(const side of [-1,1]){
 mesh(1.28,.08,46,0xb4afa3,side*9.8,.025,0,scene,false);
 for(let z=-17;z<22;z+=11){
   mesh(.11,4,.11,0x4e5559,side*9.7,2,z);
   mesh(.66,.10,.22,0xf6dba5,side*9.55,4,z);
 }
}
for(const [x,z,w,d,h,color] of townBlocks){
 mesh(w,h,d,color,x,h/2,z,arena,true,h>=2?'metal':'concrete');
 if(h<2){
   mesh(w+.08,.06,d+.08,0x444e4a,x,h,z);
   for(const sign of [-1,1])mesh(.065,h,.066,0xa79a82,x+sign*(w/2-.13),h/2,z+d/2+.017);
 }
 if(h>=2&&h<3.1&&w>2&&d>2){
   for(let rib=-d/2+.25;rib<d/2;rib+=.52){
     for(const side of [-1,1])mesh(.07,h-.17,.08,0x435249,x+side*(w/2+.032),h/2,z+rib,scene,false);
   }
   mesh(w+.01,.12,d+.01,0x47514c,x,h-.07,z,scene,false);
   mesh(w+.01,.12,d+.01,0x47514c,x,.12,z,scene,false);
 }
 if(h>=2&&Math.min(w,d)<.6){
   for(const side of [-1,1]){
     const xx=w>d?x+side*(w/2-.13):x;
     const zz=w>d?z:z+side*(d/2-.13);
     mesh(.18,h+.16,.18,0x4b453a,xx,(h+.16)/2,zz);
   }
 }
}
const lobbyX=71,lobbyZ=0;
briefing.position.set(lobbyX,0,lobbyZ);
mesh(15,.25,11,0x565d55,0,-.13,0,briefing);
mesh(15,4,.2,0x56636a,0,2,-5.4,briefing);
mesh(15,4,.2,0x56636a,0,2,5.4,briefing);
for(const side of [-1,1]){
 mesh(.2,4,11,0x5d6867,side*7.4,2,0,briefing);
 mesh(8,.14,.68,0x927554,0,.49,side*3.55,briefing);
 for(const x of [-3.5,3.5])mesh(.18,.45,.56,0x434d47,x,.23,side*3.55,briefing);
 mesh(.16,.105,7,0xc1d9c9,side*3.6,3.58,0,briefing);
}
for(const z of [-2.3,0,2.3])mesh(.85,2.1,.45,0x778c81,-7.14,1.06,z,briefing);
const zone=new T.Mesh(new T.RingGeometry(captureRadius-.115,captureRadius,64),new T.MeshBasicMaterial({color:0xffce79,side:T.DoubleSide}));
zone.rotation.x=-Math.PI/2;zone.position.y=.022;zone.visible=false;scene.add(zone);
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
 if(id==='sniper'){
   const tube=new T.Mesh(new T.CylinderGeometry(.053,.049,.27,16,1,true),new T.MeshStandardMaterial({color:0x252d33,side:T.DoubleSide,metalness:.36,roughness:.42}));
   tube.rotation.x=Math.PI/2;tube.position.set(0,.165,-.38);gun.add(tube);
 }else{
   for(const x of [-.037,.037]){
     mesh(.014,.055,.047,0x26383e,x,.17,-.25,gun,false);
     mesh(.014,.046,.034,0x344d51,x*.64,.167,-(barrel-.04),gun,false);
   }
   mesh(.075,.014,.048,0x26383e,0,.145,-.25,gun,false);
   const post=mesh(.012,.029,.017,0xb2ecd5,0,.168,-(barrel-.04),gun,false);
   post.material=new T.MeshBasicMaterial({color:0x9ee6c7});
 }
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
 a={root,marker,legs,stride:0,moving:0};actors.set(p.id,a);
 const fallback=[...root.children];
 attachRunner(root,{color,yaw:Math.PI}).then(rig=>{
   if(actors.get(p.id)!==a){rig.dispose();return;}
   a.rig=rig;fallback.forEach(node=>{node.visible=false;});
 }).catch(()=>{});
 return a;
}
const socket=io('/duel'),keys=new Set();
const admin=adminPanel(socket,settings=>socket.emit('duelAdmin',settings));
const invite=new URLSearchParams(location.search).get('room');
$('name').value=localStorage.getItem('shift-name')||'';$('code').value=invite||'';
let state=null,rooms=[],pending=null,yaw=0,pitch=0,round='',fireHeld=false,specIndex=0;
let ads=false,adsBlend=0,clockOffset=0;
const hitNumbers=[];
let readyX=0,readyZ=1;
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
const slots=[$('weapon'),$('secondaryWeapon')];
for(const [index,select] of slots.entries()){
 for(const [id,w] of Object.entries(weapons)){const o=document.createElement('option');o.value=id;o.textContent=w.name;select.append(o);}
 select.onchange=()=>socket.emit('duelEquip',{slot:index,weapon:select.value});
}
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
 const countdown=Math.max(0,Math.ceil((next.until-next.now)/1000))+'秒';
 $('clock').textContent=next.score.A+' – '+next.score.B+(next.phase==='waiting'?'　待機中':'　'+countdown);
 const capturing=next.phase==='fight'&&next.until-next.now<=30000;
 $('captureHud').hidden=!capturing;zone.visible=capturing;
 if(capturing){
   const team=next.capture?.team;
   $('captureLabel').textContent=next.capture?.contested?'中央で交戦中':team?team+' チームが確保中':'中央を3秒確保';
   $('captureProgress').value=team?Math.min(captureHold,next.now-next.capture.since):0;
   zone.material.color.setHex(team==='A'?0x7cddee:team==='B'?0xfd8980:0xffce79);
 }
 $('message').textContent={
   waiting:'相手チームを待っています　'+next.code,loadout:'武器を選んで「装備選択完了」　'+countdown,
   result:next.matchWinner?next.matchWinner+' チームが '+matchTarget+' ラウンド先取！':next.winner?next.winner+' チームが'+(next.reason==='capture'?'中央を確保':'ラウンド勝利'):'時間切れ · 引き分け',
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
 for(const [index,select] of slots.entries()){
   select.hidden=next.phase==='fight';
   select.disabled=next.phase==='loadout'&&self.ready;select.value=next.me.loadout[index];
 }
 $('activeWeapon').textContent=next.phase==='fight'?(next.me.slot+1)+' · '+weapons[id].name:'';
 $('health').textContent=next.phase==='fight'?'HP '+self.hp+' / 防具 '+self.armor:'';
 $('ammo').textContent=reload?'装填中':next.me.ammo[id]+' / '+weapons[id].magazine;
 $('crosshair').hidden=!alive();$('aimCircle').hidden=!alive()||!next.me.lock;
 if(reload&&localReload!==next.me.reloadUntil){localReload=next.me.reloadUntil;reloadSound(id==='shotgun');}
});
let audio,localFoot=null,localStride=0,landed=false;
document.addEventListener('pointerdown',()=>{
 try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}
},{once:true});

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
 if(!state||admin.open)return;
 if(e.button===2){if(document.pointerLockElement===surface)ads=true;return;}
 if(e.button!==0)return;
 if(document.pointerLockElement!==surface){surface.requestPointerLock()?.catch(()=>{});return;}
 if(alive()){fireHeld=true;tryFire(performance.now());}
});
surface.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('mouseup',e=>{if(e.button===0)fireHeld=false;if(e.button===2)ads=false;});
addEventListener('blur',()=>{keys.clear();fireHeld=false;ads=false;});
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==surface){keys.clear();fireHeld=false;ads=false;}});
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==surface||(!alive()&&!['waiting','loadout'].includes(state?.phase))||admin.open)return;
 yaw-=e.movementX*.00265;pitch=T.MathUtils.clamp(pitch-e.movementY*.00265,-1.48,1.48);
});
addEventListener('keydown',e=>{
 if(!state||admin.open||e.target.matches?.('input,select,button'))return;
 if(['KeyA','KeyD','KeyW','KeyS'].includes(e.code)){keys.add(e.code);e.preventDefault();}
 if(e.code==='Space'&&alive()){e.preventDefault();if(!e.repeat)socket.emit('duelJump');}
 if(e.code==='KeyR'&&!e.repeat)socket.emit('duelReload');
 if(e.code==='Tab'&&!alive()){e.preventDefault();specIndex++;}
 if(/^Digit[12]$/.test(e.code))socket.emit('duelSwitch',+e.code.slice(-1)-1);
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
 briefing.visible=['waiting','loadout'].includes(state?.phase);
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
   const altitude=jumpHeight(Date.now()+clockOffset-(own.jumpAt||0));
   camera.position.set(viewX,1.57+altitude,viewZ);camera.rotation.set(pitch+recoil*.37,yaw,0,'YXZ');
   if(altitude>0)landed=true;
   else{
     if(landed){playStep(audio,'yard',{volume:.25});landed=false;}
     if(localFoot){const distance=Math.hypot(viewX-localFoot.x,viewZ-localFoot.z);localStride=distance<.65?localStride+distance:0;}
     if(localStride>=1.36){localStride%=1.36;playStep(audio,'yard',{volume:.15});}
   }
   localFoot={x:viewX,z:viewZ};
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
 }else if(['waiting','loadout'].includes(state?.phase)){
   const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));
   const span=Math.hypot(x,z)||1;
   readyX=T.MathUtils.clamp(readyX+dt*3.4*(x*Math.cos(yaw)-z*Math.sin(yaw))/span,-6.65,6.65);
   readyZ=T.MathUtils.clamp(readyZ+dt*3.4*(-x*Math.sin(yaw)-z*Math.cos(yaw))/span,-4.8,4.8);
   camera.position.set(lobbyX+readyX,1.58,lobbyZ+readyZ);camera.rotation.set(pitch,yaw,0,'YXZ');
 }else if(observed){
   camera.position.set(observed.x,1.57+jumpHeight(Date.now()+clockOffset-(observed.jumpAt||0)),observed.z);camera.rotation.set(0,observed.yaw,0,'YXZ');
 }else{
   camera.position.set(11,11,19);camera.lookAt(-3,1,-12);
 }
 const sight=play&&adsBlend>.78;
 const scoped=sight&&state.me.weapon==='sniper';
 $('optic').hidden=!sight;$('optic').classList.toggle('scope',scoped);
 $('crosshair').hidden=!play||sight;
 if(scoped)rig.visible=false;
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
     if(a.x!==undefined){
       a.moving=now;
       const delta=Math.hypot(a.x-p.x,a.z-p.z);
       a.foot=(a.foot||0)+(delta<1.5?delta:0);
       const range=Math.hypot(p.x-camera.position.x,p.z-camera.position.z);
       if(a.foot>=1.36&&range<20){
         a.foot%=1.36;
         const direction=Math.atan2(p.x-camera.position.x,-(p.z-camera.position.z))+yaw;
         playStep(audio,'yard',{volume:.15*(1-range/20),pan:Math.sin(direction)});
       }
     }
     a.x=p.x;a.z=p.z;
   }
   const age=Date.now()+clockOffset-(p.jumpAt||0),height=jumpHeight(age);
   if(!a.positioned){a.root.position.set(p.x,height,p.z);a.root.rotation.y=p.yaw;a.positioned=true;}
   else{
     const weight=1-Math.exp(-dt*20),targetYaw=p.yaw;
     a.root.position.x=T.MathUtils.lerp(a.root.position.x,p.x,weight);a.root.position.y=height;a.root.position.z=T.MathUtils.lerp(a.root.position.z,p.z,weight);
     a.root.rotation.y+=Math.atan2(Math.sin(targetYaw-a.root.rotation.y),Math.cos(targetYaw-a.root.rotation.y))*weight;
   }
   const walking=now-a.moving<180;
   if(a.hp!==undefined&&p.hp<a.hp)a.hit=now;
   a.hp=p.hp;a.rig?.update(dt,{speed:walking?4.17:0,jumping:height>.01,hit:a.hit});
   a.stride+=dt*(walking?1.65:.55);
   const clip=height>0?motion.air:walking?motion.walk:motion.idle;
   const frameIndex=Math.floor((height>0?Math.min(.99,age/740):a.stride%1)*(clip.frames.length-1));
   if(!a.rig)for(const [index,leg] of a.legs.entries()){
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
     a.rig?.dispose();a.root.removeFromParent();a.root.traverse(m=>m.geometry?.dispose());a.marker.remove();actors.delete(id);
   }else if(!visible.has(id)){a.root.visible=false;a.marker.hidden=true;}
 }
 if(now>feedbackUntil)$('feedback').textContent='';
 renderer.render(scene,camera);requestAnimationFrame(frame);
}
drawRooms();requestAnimationFrame(frame);
