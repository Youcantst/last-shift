import {roles,rooms,colors,marks,locations,jobs,panel,exit,templates,visible,movePlayer,clearAttack,mineAreas,underground,mining,miningAction,applyMining,totalTasks,terminalChallenge} from './rules.mjs';
import {deckCells,gridSize,hubRadius,roomAt,hallSpawn} from './deck.mjs';
import {createScene} from './scene.mjs';

const $=id=>document.getElementById(id);
const socket=io();
const front=$('front'),lobby=$('lobby'),hud=$('hud'),overlay=$('overlay'),dialog=$('dialog');
const field=$('name'),clock=()=>Date.now()+offset;
let state=null,offset=0,publicRooms=[],credentials,challenge=null,modal='',modeKey='',cut=null,toastTimer,renderToken='',roomListToken='',hudToken='',messageCount=-1,jobSequence=[],audio;
let scene;
try { scene=createScene(); } catch (err) { console.error(err); notify('3D表示にはWebGL対応のブラウザが必要です'); }
const keys=new Set();
let thirdPerson=false;
function toggleView(){
 if(!canLook())return;
 thirdPerson=!thirdPerson;
 $('touchView').textContent=thirdPerson?'一人称へ':'三人称へ';
 notify(thirdPerson?'三人称視点':'一人称視点');
}
let touchSprint=false;
let yaw=0,pitch=0,lookPointer=null,lockMotionPending=false;
let free=false, touch=matchMedia('(pointer: coarse)').matches, pad={x:0,z:0}, pointer=null;
try{const saved=localStorage.getItem('shift-touch');if(saved!==null)touch=saved==='true';}catch{}
$('touchToggle').onclick=()=>toggleTouch();
function toggleTouch(){
 touch=!touch;
 try{localStorage.setItem('shift-touch',String(touch));}catch{}
 if(modal==='pause')modeKey='';
 render();
}
function rolePicker(parent){
 const select=node('select');select.setAttribute('aria-label','練習する役職');
 for(const [key,name] of Object.entries(roles))option(select,key,name);
 select.value=state.me.role;
 select.onchange=()=>{
   state.me.role=select.value;state.me.cd={};state.me.used=false;
   state.blackout=0;state.banana=0;cut=null;
   for(const bot of state.players.filter(p=>p.id!=='local')){bot.alive=true;bot.body=false;bot.death=null;}
   modal='';modeKey='';render();
 };
 parent.append(select);
}
function resetPractice(role='agent'){
 const name=field.value.trim()||'プレイヤー';
 state={phase:'play',meeting:0,blackout:0,banana:0,ore:{done:0,veins:[0,0,0]},tasks:rooms.map(()=>({step:0,ready:0})),
   me:{id:'local',role,cd:{},used:false},
   players:[{id:'local',name,slot:0,...hallSpawn(4),alive:true},
     ...[{x:2,z:5},{x:rooms[2].x,z:rooms[2].z},{x:rooms[4].x,z:rooms[4].z}].map((p,i)=>({...p,id:'bot'+i,name:'BOT '+(i+1),slot:i+1,alive:true,online:true}))]};
 challenge=null;cut=null;offset=0;modeKey='';yaw=Math.PI;pitch=0;
}
$('freeStart').onclick=()=>{if(state)return;free=true;$('toast').hidden=true;keys.clear();resetPractice();render();};
function practice(type,data){
 const me=point(),now=clock(),target=state.players.find(p=>p.id===data.target);
 if(['lift','pickaxe','mine','deposit'].includes(type))applyMining(me,state.ore,state.me.role,now,data);
 if(type==='kill'&&target?.alive&&target.id!==me.id){
   if(state.me.used||(state.me.cd.kill||0)>now)return;
   target.alive=false;target.body=true;state.me.cd.kill=now+15000;
   if(state.me.role==='killer')state.me.used=true;
   target.death={kind:state.me.role==='killer'?'energy':'knife',at:now};
   cut={attacker:me.id,target:target.id,...target.death};tone();
 }
 if(type==='scan'&&target&&!state.me.used){state.me.used=true;notify(target.name+'の役職はエージェントです');}
 if(type==='dark'&&(state.me.cd.dark||0)<=now){state.blackout=now+5000;state.me.cd.dark=now+80000;}
 if(type==='banana'&&(state.me.cd.banana||0)<=now){state.banana=now+10000;state.me.cd.banana=now+90000;}
 if(type==='meeting'){if(target)target.body=false;notify('練習用の通報です');}
 if(type==='escape')notify('脱出地点に到着しました');
 if(type==='task'){
   const t=state.tasks[data.room];
   challenge={room:data.room,name:rooms[data.room].jobs[t.step],...terminalChallenge(data.room,t.step,n=>Math.floor(Math.random()*n)),progress:0};
   keys.clear();modeKey='';
 }
 if(type==='taskKey'&&challenge){
   if(data.key===challenge.answers[challenge.progress])challenge.progress++;
   else challenge.progress=0;
   if(challenge.progress===challenge.answers.length){
     if(state.me.role!=='impostor')state.tasks[challenge.room].step++;
     challenge=null;notify('操作完了');
   }
 }
 render();
}

const requested=new URLSearchParams(location.search).get('room');
if(requested)$('code').value=requested;
try{credentials=JSON.parse(sessionStorage.getItem('shift-session'));field.value=localStorage.getItem('shift-name')||'';}catch{}
function node(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;}
function button(txt,fn,cls='secondary'){const el=node('button',txt,cls);el.type='button';el.onclick=fn;return el;}
function option(sel,value,text){const o=node('option',text);o.value=value;sel.append(o);}
function notify(text){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,3400);
}
function enter(data){
 $('frontError').textContent='';
 if(!socket.connected){$('frontError').textContent='サーバーに接続中です';return;}
 socket.timeout(5000).emit('enter',{name:field.value,...data},(err,msg)=>{
   if(err||msg)$('frontError').textContent=msg||'接続がタイムアウトしました';
 });
}
function act(type,data={}){
 if(free){practice(type,data);return;}
 if(!socket.connected){notify('再接続中です');return;}
 socket.timeout(5000).emit('act',{type,...data},(err,msg)=>{
   if(err||msg){
     if(state?.phase==='lobby')$('lobbyError').textContent=msg||'操作がタイムアウトしました';
     else notify(msg||'操作がタイムアウトしました');
   }
 });
}
socket.on('connect',()=>{
 $('connection').textContent='オンライン';$('connection').parentElement.classList.remove('off');
 if(!free&&credentials&&(!requested||requested.toUpperCase()===credentials.code)){
   socket.timeout(5000).emit('enter',{mode:'resume',...credentials},(err,msg)=>{if(err||msg){forget();state=null;render();}});
 }
});
socket.on('disconnect',()=>{
 $('connection').textContent='再接続中';$('connection').parentElement.classList.add('off');if(state)notify('接続が切れました。再接続中…');
});
socket.on('rooms',value=>{publicRooms=value;renderRooms();});
socket.on('joined',value=>{
 credentials=value;
 try{sessionStorage.setItem('shift-session',JSON.stringify(value));if(field.value.trim())localStorage.setItem('shift-name',field.value.trim());}catch{}
 $('lobbyError').textContent='';
});
socket.on('state',value=>{
 if(free)return;
 const oldPhase=state?.phase;
 const changed=value.phase!==oldPhase;
 state=value;offset=value.now-Date.now();
 if(value.phase==='play'&&(!oldPhase||oldPhase==='lobby')){yaw=value.players.find(p=>p.id===value.me.id)?.angle??Math.PI;pitch=0;}
 if(changed){challenge=null;modal='';keys.clear();modeKey='';messageCount=-1;}
 render();
});
socket.on('notice',notify);
socket.on('challenge',value=>{keys.clear();challenge={...value,progress:0};modeKey='';render();});
socket.on('taskStatus',value=>{
 if(!challenge)return;
 if(value.done){challenge=null;modeKey='';notify(value.text);}else challenge.progress=value.progress;
 render();
});
function tone(effect='kill'){
 try{
   if(!audio)audio=new AudioContext();
   const osc=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime;
   osc.type=effect==='kill'?'triangle':'sine';osc.frequency.setValueAtTime(effect==='kill'?130:580,t);
   osc.frequency.exponentialRampToValueAtTime(effect==='kill'?38:180,t+.25);
   gain.gain.setValueAtTime(.14,t);gain.gain.exponentialRampToValueAtTime(.001,t+.27);
   osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+.28);
 }catch{}
}
socket.on('killcut',value=>{
 cut=value;
 if(state?.me.id===value.attacker||state?.me.id===value.target){
   tone();
   const fx=$('effects');fx.classList.remove('hurt');void fx.offsetWidth;fx.classList.add('hurt');
 }
});
function forget(){credentials=null;try{sessionStorage.removeItem('shift-session');}catch{}}
function leave(){
 if(free){free=false;state=null;challenge=null;modal='';keys.clear();clearPad();render();return;}
 socket.emit('leave');forget();state=null;challenge=null;modal='';history.replaceState(null,'',location.pathname);render();
}
function tab(next){
 document.querySelectorAll('.tabs button').forEach(el=>el.classList.toggle('active',el.dataset.tab===next));
 $('listTab').hidden=next!=='list';$('create').hidden=next!=='create';$('frontError').textContent='';
}
document.querySelectorAll('.tabs button').forEach(el=>el.onclick=()=>tab(el.dataset.tab));
$('join').onsubmit=e=>{e.preventDefault();enter({mode:'join',code:$('code').value});};
$('create').onsubmit=e=>{e.preventDefault();enter({mode:'create',title:$('title').value,public:$('visibility').value==='open',impostors:Number($('impostors').value)});};
$('leave').onclick=leave;
$('hostImp').onchange=()=>act('settings',{impostors:Number($('hostImp').value)});
$('rename').onsubmit=e=>{e.preventDefault();act('rename',{name:e.currentTarget.querySelector('input').value});};
$('ready').onclick=()=>{ $('lobbyError').textContent='';act(state.host===state.me.id?'start':'ready'); };
$('invite').onclick=async()=>{
 const url=new URL(location.href);url.searchParams.set('room',state.code);
 try{await navigator.clipboard.writeText(url.href);notify('招待リンクをコピーしました');}
 catch{notify(`招待コード ${state.code}`);}
};
function renderRooms(){
 const token=JSON.stringify(publicRooms);if(token===roomListToken)return;roomListToken=token;
 $('roomCount').textContent=`${publicRooms.length}件`;
 const list=$('roomList');list.replaceChildren();
 if(!publicRooms.length){list.append(node('div','募集中の公開ルームはありません','empty'));return;}
 for(const r of publicRooms){
   const row=button('',()=>enter({mode:'join',code:r.code}),'roomrow');
   row.append(node('span',r.title),node('span',`${r.count}/8 ・ インポスター${r.impostors}人`));list.append(row);
 }
}
function renderLobby(){
 const token=JSON.stringify([state.title,state.public,state.code,state.host,state.impostors,state.players.map(p=>[p.name,p.online,p.ready,p.id])]);
 if(token===renderToken)return;renderToken=token;
 $('privacy').textContent=state.public?'公開ルーム':'非公開ルーム';$('roomTitle').textContent=state.title;$('roomCode').textContent=state.code;
 $('capacity').textContent=`${state.players.length} / 8`;
 const roster=$('roster');roster.replaceChildren();
 for(const p of state.players){
   const entry=node('div',undefined,'person'), icon=node('span',marks[p.slot]);icon.style.color=colors[p.slot];
   entry.append(icon,node('strong',p.name),node('small',!p.online?'再接続待ち':p.id===state.host?'ホスト':p.ready?'準備完了':'待機中'));roster.append(entry);
 }
 const host=state.host===state.me.id,me=state.players.find(p=>p.id===state.me.id);
 $('hostSettings').hidden=!host;$('hostImp').value=state.impostors;
 $('ready').textContent=host?'ゲーム開始':me.ready?'準備を取り消す':'準備完了';
}
function point(){
 const player=state?.players.find(p=>p.id===state.me.id);
 return player?.ghost?{...player,...player.ghost}:player;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function near(a,b,r){return distance(a,b)<r&&visible(a,b);}
function available(){
 const me=point(),now=clock();
 if(!me||state.phase!=='play')return null;
 if(!me.alive){
   const lift=miningAction(me,state.ore,'impostor',now);
   return lift?.type==='lift'?{...lift,label:'E　'+lift.label}:null;
 }
 if(state.blackout>now&&state.me.role!=='impostor')return null;
 const body=state.players.find(p=>p.body&&near(me,p,2.8));
 if(body){
   const label=`${body.name}の${body.death?.kind==='energy'?'エネルギー体':'死体'}`;
   return state.meeting>now?{label:`${label} ・ 会議まで ${Math.ceil((state.meeting-now)/1000)}秒`}:{type:'meeting',target:body.id,label:`E　${label}を通報`};
 }
 const mine=miningAction(me,state.ore,state.me.role,now);
 if(mine)return {...mine,label:mine.type?'E　'+mine.label:mine.label};
 if(near(me,exit,2.7)&&state.ore.done>=mining.quota&&state.tasks.every(t=>t.step===4)&&state.me.role!=='impostor')return {type:'escape',label:'E　脱出する'};
 if(distance(me,{x:0,z:0})<2.6)return state.meeting>now?{label:`会議まで ${Math.ceil((state.meeting-now)/1000)}秒`}:{type:'meeting',label:'E　緊急会議'};
 const i=rooms.findIndex(r=>near(me,panel(r),2.8));
 if(i>=0){
   const t=state.tasks[i];
   if(t.step===4)return {label:'この部屋のタスクは完了'};
   if(t.ready>now)return {label:`端末が処理中　${Math.ceil((t.ready-now)/1000)}秒`};
   return {type:'task',room:i,label:`E　${rooms[i].jobs[t.step]}`};
 }
 return null;
}
function activity(){
 const me=point();if(!me||state.phase!=='play'||modal||challenge||overlay.hidden===false)return;
 const action=available();
 if(action?.type){const {type,...data}=action;act(type,data);}
}
function tryKill(){
 const me=point();
 if(!me?.alive||state.phase!=='play'||modal||challenge||!overlay.hidden)return;
 if(!['killer','impostor'].includes(state.me.role)||(state.me.role==='killer'&&state.me.used))return;
 const target=state.players.filter(p=>p.id!==me.id&&p.alive&&!p.ally&&near(me,p,2.25)&&clearAttack(me,p)&&(Math.sin(yaw)*(p.x-me.x)+Math.cos(yaw)*(p.z-me.z))/Math.max(.1,distance(me,p))>.53).sort((a,b)=>distance(me,a)-distance(me,b))[0];
 if(target)act('kill',{target:target.id});else notify('相手に近づいてください');
}
const canvasArea=$('world');
const revealing=()=>state?.phase==='play'&&state.introUntil>clock();
const canLook=()=>state?.phase==='play'&&!revealing()&&!modal&&!challenge;
function look(dx,dy){
 if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
 const distance=Math.hypot(dx,dy);
 if(distance>360)return;
 const scale=distance>108?108/distance:1;
 yaw-=dx*.0034*scale;
 pitch=Math.max(-1.18,Math.min(1.18,pitch-dy*.0028*scale));
}
canvasArea.addEventListener('pointerdown',e=>{
 if(!canLook())return;
 if(e.pointerType==='touch'){
   if(lookPointer)return;
   lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
   canvasArea.setPointerCapture(e.pointerId);return;
 }
 if(e.button!==0)return;
 if(document.pointerLockElement===canvasArea)tryKill();
 else{
   // Drag also works from an embedded preview that disallows pointer lock.
   lookPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
   canvasArea.setPointerCapture(e.pointerId);
   try{canvasArea.requestPointerLock?.()?.catch(()=>{});}catch{}
 }
});
document.addEventListener('pointerlockchange',()=>{
 lookPointer=null;
 lockMotionPending=document.pointerLockElement===canvasArea;
});
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==canvasArea||!canLook())return;
 if(!e.movementX&&!e.movementY)return;
 if(lockMotionPending){lockMotionPending=false;return;}
 look(e.movementX,e.movementY);
});
canvasArea.addEventListener('pointermove',e=>{
 if(lookPointer?.id!==e.pointerId||document.pointerLockElement===canvasArea)return;
 if(canLook())look(e.clientX-lookPointer.x,e.clientY-lookPointer.y);
 lookPointer.x=e.clientX;lookPointer.y=e.clientY;
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvasArea.addEventListener(event,e=>{if(lookPointer?.id===e.pointerId)lookPointer=null;});
const motion=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight'];
addEventListener('keydown',e=>{
 if(e.target.matches?.('input,select,textarea')||state?.phase!=='play')return;
 if(motion.includes(e.code)){e.preventDefault();if(!modal&&!challenge)keys.add(e.code);return;}
 if(e.repeat)return;
 if(e.code==='Escape'){
   openMenu();return;
 }
 if(e.code==='KeyE')activity();
 if(e.code==='KeyR')toggleView();
 if(e.code==='Space'){e.preventDefault();tryKill();}
 if(!point()?.alive||modal||challenge)return;
 if(state.me.role==='impostor'&&e.code==='KeyT'){act('dark');tone('sabotage');}
 if(state.me.role==='impostor'&&e.code==='KeyF'){act('banana');tone('sabotage');}
 if(e.code==='KeyQ')openScan();
});
addEventListener('keyup',e=>keys.delete(e.code));
function openMenu(){
 if(state?.phase!=='play')return;
 if(challenge){challenge=null;act('cancelTask');}else modal=modal?'':'pause';
 keys.clear();clearPad();modeKey='';render();
}
function openScan(){
 if(state.me.role==='seer'&&!state.me.used&&state.banana<=clock()&&state.blackout<=clock()){
   modal='scan';keys.clear();clearPad();render();
 }
}
$('touchMenu').onclick=openMenu;
$('touchKill').onclick=tryKill;
$('touchDark').onclick=()=>act('dark');
$('touchBanana').onclick=()=>act('banana');
$('touchScan').onclick=openScan;
$('touchUse').onclick=activity;
$('touchView').onclick=toggleView;
$('touchSprint').onclick=()=>{
 touchSprint=!touchSprint;
 $('touchSprint').setAttribute('aria-pressed',String(touchSprint));
};
const joystick=$('joystick');
function movePad(e){
 const r=joystick.getBoundingClientRect(), radius=r.width*.32;
 const x=(e.clientX-r.x-r.width/2)/radius,z=(e.clientY-r.y-r.height/2)/radius, d=Math.max(1,Math.hypot(x,z));
 pad={x:x/d,z:z/d};$('stick').style.transform=`translate(${pad.x*radius}px,${pad.z*radius}px)`;
}
function clearPad(){pointer=null;pad={x:0,z:0};$('stick').style.transform='';}
joystick.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;joystick.setPointerCapture(pointer);movePad(e);};
joystick.onpointermove=e=>{if(pointer===e.pointerId)movePad(e);};
for(const event of ['pointerup','pointercancel','lostpointercapture'])joystick.addEventListener(event,e=>{if(pointer===e.pointerId)clearPad();});
addEventListener('blur',()=>{
 keys.clear();clearPad();lookPointer=null;
 lockMotionPending=document.pointerLockElement===canvasArea;
});
setInterval(()=>{
 if(state?.phase!=='play'||revealing()||!point()||(!free&&!socket.connected))return;
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+pad.x;
 let z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+pad.z;
 if(modal||challenge||((cut?.attacker===state.me.id||cut?.target===state.me.id)&&clock()-cut.at<2240))x=z=0;
 else yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*.085;
 const scale=Math.max(1,Math.hypot(x,z)), cos=Math.cos(yaw),sin=Math.sin(yaw);
 const sprint=keys.has('ShiftLeft')||keys.has('ShiftRight')||(touch&&touchSprint);
 const move={type:'move',x:(-x*cos-z*sin)/scale,z:(x*sin-z*cos)/scale,angle:yaw,sprint};
 if(!free){socket.volatile.emit('act',move);return;}
 const speed=sprint?.282:.18;
 const me=point(), dx=move.x*speed,dz=move.z*speed;
 me.sprinting=sprint;
 me.moving=!!(dx||dz);
 me.angle=yaw;
 movePlayer(me,dx,dz);
 renderHud();
},48);
const mapDeck=document.createElement('canvas');mapDeck.width=mapDeck.height=180;
const mapDeckCtx=mapDeck.getContext('2d');
const mapScale=1.83;
for(const c of deckCells){
 mapDeckCtx.fillStyle=Math.hypot(c.x,c.z)<hubRadius?'#ae9d87':c.room>=0?'#9d8f7d':'#51616a';
 mapDeckCtx.fillRect(90+c.i*gridSize*mapScale,90+c.j*gridSize*mapScale,gridSize*mapScale+.18,gridSize*mapScale+.18);
}
function drawMap(me){
 const canvas=$('minimap'),ctx=canvas.getContext('2d');
 const below=underground(me.x), x=n=>90+(n-(below?68:0))*(below?5:mapScale);
 const z=n=>90+(n+(below?17:0))*(below?3.6:mapScale);
 function area(cx,cz,w,d,color){ctx.fillStyle=color;ctx.fillRect(x(cx-w/2),z(cz-d/2),x(cx+w/2)-x(cx-w/2),z(cz+d/2)-z(cz-d/2));}
 ctx.clearRect(0,0,180,180);
 if(below){
   for(const a of mineAreas)area(a.x,a.z,a.w,a.d,'#4b483f');
   for(const v of mining.veins)area(v.x,v.z,1,1.4,'#f8ba5e');
   area(mining.lift.x,mining.lift.z,1,1.4,'#74e8d5');
 }else{
   ctx.drawImage(mapDeck,0,0);
   for(const [i,r] of rooms.entries()){
     const a=panel(r),t=state.tasks[i];area(a.x,a.z,1.7,1.8,t.step===4?'#43454a':t.ready?'#ffc168':'#f5efe8');
   }
   for(const v of [mining.tools,mining.depot,mining.surface])area(v.x,v.z,1.4,1.8,'#f8ba5e');
   area(0,0,1.4,1.8,'#ed7b7d');
 }
 ctx.save();ctx.translate(x(me.x),z(me.z));ctx.rotate(-yaw);ctx.fillStyle='white';
 ctx.beginPath();ctx.moveTo(0,6);ctx.lineTo(-4,-4);ctx.lineTo(4,-4);ctx.fill();ctx.restore();
 const here=rooms[roomAt(me.x,me.z)];
 $('position').textContent=below?'地下鉱区':here?.name||(Math.hypot(me.x,me.z)<hubRadius?'中央ホール':Math.hypot(me.x,me.z)>30?'外周連絡路':'放射通路');

}
function renderHud(){
 const me=point(),now=clock(),role=state.me.role,isImpostor=role==='impostor';
 const blackout=state.phase==='play'&&state.blackout>now&&!isImpostor&&(me.alive||(cut?.target===me.id&&now-cut.at<2400));
 $('blackout').hidden=!blackout;
 if(blackout&&(challenge||modal==='scan')){challenge=null;modal='';modeKey='';}
 const done=state.tasks.reduce((a,t)=>a+t.step,0)+state.ore.done;
 const ability=[];
 function cd(key,name,field){const rem=Math.ceil(((state.me.cd?.[field]||0)-now)/1000);ability.push([key,rem>0?`${name} ${rem}秒`:name]);}
 if(me.alive&&isImpostor){cd('左クリック','キル','kill');cd('T','停電','dark');cd('F','バナナ化','banana');}
 if(me.alive&&role==='seer')ability.push(['Q',state.me.used?'鑑定済み':'役職を調べる']);
 if(me.alive&&role==='killer')ability.push(['左クリック',state.me.used?'使用済み':'キル（1回）']);
 const token=JSON.stringify([role,done,me.alive,ability,free,me.load,me.pick]);
 if(token!==hudToken){
   hudToken=token;$('role').textContent=(free?'フリーモード · ':'')+(roles[role]||'');
   $('objective').textContent=!me.alive?'幽霊で観戦中 · 船内を移動できます':isImpostor?'エージェント陣営を全員排除':done===totalTasks?'タスク完了・整備室奥の脱出口へ':`基地タスク ${done} / ${totalTasks} ・ 鉱石 ${state.ore.done}/${mining.quota}${me.pick?`（所持 ${me.load||0}）`:''}`;
   $('jobProgress').max=totalTasks;$('jobProgress').value=done;
   $('abilities').replaceChildren(...ability.map(([key,value])=>{const el=node('div',undefined,'ability');el.append(node('b',key),value);return el;}));
 }
 $('hint').textContent=state.phase==='play'?(available()?.label||'').replace(/^E　/,touch?'':'E　'):'';
 $('touchKill').hidden=!me.alive||(!isImpostor&&(role!=='killer'||state.me.used));
 $('touchDark').hidden=!isImpostor||!me.alive;
 $('touchBanana').hidden=!isImpostor||!me.alive;
 $('touchScan').hidden=role!=='seer'||state.me.used||!me.alive;
 $('touchUse').disabled=!available()?.type;
 function touchCooldown(id, label, field){
   const seconds=Math.ceil(((state.me.cd?.[field]||0)-now)/1000);
   $(id).disabled=seconds>0;
   $(id).textContent=seconds>0?`${label} ${seconds}秒`:label;
 }
 if(isImpostor){touchCooldown('touchDark','停電','dark');touchCooldown('touchBanana','バナナ化','banana');}
 if(isImpostor||role==='killer')touchCooldown('touchKill','キル','kill');
 drawMap(me);
}
function pane(key,builder){
 overlay.hidden=false;
 if(modeKey===key)return false;
 modeKey=key;dialog.replaceChildren();builder(dialog);return true;
}
function heading(title,timer){
 const row=node('div',undefined,'meetHead');row.append(node('h2',title));
 if(timer){const c=node('div','', 'clock');c.id='timer';row.append(c);}
 return row;
}
function renderTalk(){
 if(pane('talk',el=>{
   el.append(heading('会議',true));
   const log=node('div',undefined,'log');log.id='chatlog';el.append(log);
   if(!point().alive){el.append(node('p','観戦中'));return;}
   const controls=node('div',undefined,'inline'), group=node('select'),row=node('select'), values=node('div',undefined,'inline');
   group.setAttribute('aria-label','発言の種類');row.setAttribute('aria-label','定型文');
   Object.keys(templates).forEach(k=>option(group,k,k));
   function fill(){
     values.replaceChildren();
     templates[group.value][Number(row.value)].slice(1).forEach((kind,i)=>{
       const select=node('select');select.setAttribute('aria-label',({p:'プレイヤー',l:'場所',t:'タスク'})[kind]+(i+1));
       const choices=kind==='p'?state.players.map(p=>[p.id,p.name]):(kind==='l'?locations:jobs).map((v,i)=>[i,v]);
       choices.forEach(([id,label])=>option(select,id,label));values.append(select);
     });
   }
   function setRows(){row.replaceChildren();templates[group.value].forEach(([text],i)=>option(row,i,text.replaceAll('{p}','［人］').replaceAll('{t}','［タスク］').replaceAll('{l}','［場所］')));fill();}
   group.onchange=setRows;row.onchange=fill;setRows();
   controls.append(group,row);el.append(node('p','定型文を選んで発言'),controls,values);
   const actions=node('div',undefined,'actions');
   actions.append(button('発言する',()=>act('chat',{group:group.value,row:Number(row.value),values:[...values.children].map(s=>s.value)}),'primary'));el.append(actions);
 }))messageCount=-1;
 if(messageCount!==state.messages.length){
   messageCount=state.messages.length;
   const log=$('chatlog');log.replaceChildren(...state.messages.map(m=>{const line=node('div');line.append(node('b',m.name),m.text);return line;}));log.scrollTop=log.scrollHeight;
 }
}
function renderVote(){
 pane('vote'+(state.vote||''),el=>{
   el.append(heading('投票',true),node('p',`追放には ${Math.ceil(state.eligible/2)} 票以上が必要です。`));
   if(!point().alive){el.append(node('p','観戦中'));return;}
   if(state.vote){el.append(node('p','投票を受け付けました'));return;}
   for(const p of state.players.filter(q=>q.alive))el.append(button(p.name,()=>act('vote',{target:p.id}),'secondary choice'));
   el.append(button('投票しない',()=>act('vote',{target:'skip'}),'primary choice'));
 });
}
function renderResult(){
 const c=state.cinema, now=clock();
 if(c.type==='skip'){pane('skip',el=>{el.append(heading('追放なし'),node('p','投票の結果、今回は追放されませんでした。'));});return;}
 const elapsed=now-c.at,beat=elapsed<1250?0:elapsed<4110?1:2;
 const target=state.players.find(p=>p.id===c.target),shooter=state.players.find(p=>p.id===c.shooter);
 pane('result'+beat,el=>{
   el.append(heading('投票結果'));
   el.append(node('p',beat===0?`${shooter.name}がエネルギーピストルを発射`:beat===1?`${target.name}がバナナに変身`:`${target.name}は${roles[c.role]}でした（${c.votes}票）`));
 });
}
function renderEnd(){
 pane('end',el=>{
   el.append(node('div','ミッション結果','eyebrow'),heading(`${state.end.winner}陣営の勝利`),node('p',state.end.why));
   for(const p of state.end.roles)el.append(node('p',`${p.name}　—　${roles[p.role]}`));
   const actions=node('div',undefined,'actions');actions.append(button('退出',leave));
   if(state.host===state.me.id)actions.append(button('ロビーに戻る',()=>act('replay'),'primary'));el.append(actions);
 });
}
const symbols=['◆','●','▲','■'];
function renderTask(){
 pane('task',el=>{
   const {mode,values}=challenge;
   const instructions={
     配線:'表示された記号を左から順に接続してください。',
     調整:'各チャンネルの出力を表示された数値に合わせて確定してください。',
     診断:'異常のある赤い回路を、番号の小さい順に選んでください。',
     経路:'左上から始めて、各パネルの矢印をたどり、終点まで順に通電してください。',
     仕分け:'一の位が小さい順に選んでください。同じときは十の位が小さい方が先です。',
     認証:'各桁の値にその桁の番号を足し、4で割った余りを入力してください。'
   };
   el.append(node('div',mode,'eyebrow'),heading(challenge.name),node('p',instructions[mode]));
   const pattern=node('div',undefined,'pattern'), row=node('div',undefined,'taskkeys');
   el.append(pattern);
   if(mode==='調整'){
     jobSequence=values.map(n=>node('span',String(n+2)));
     const slider=node('input');slider.type='range';slider.min=0;slider.max=16;slider.value=0;slider.setAttribute('aria-label','チャンネル出力');
     const current=node('strong','0');slider.oninput=()=>current.textContent=slider.value;
     const line=node('div',undefined,'inline');line.append(slider,current,button('確定',()=>act('taskKey',{key:Number(slider.value)})));el.append(line);
   }else if(mode==='経路'||mode==='仕分け'){
     const glyph={1:'→',3:'↓',8:'終点',11:'・'};
     if(mode==='経路')row.classList.add('route');
     jobSequence=[];
     for(const [i,v] of values.entries()){
       const b=button(mode==='経路'?glyph[v]:String(v),()=>{
         act('taskKey',{key:i});
       });
       if(mode==='経路'&&v===11)b.disabled=true;
       if(mode==='経路'&&i===0)b.setAttribute('aria-label','始点');
       row.append(b);
     }
     pattern.id='taskProgress';
     el.append(row);
   }else if(mode==='診断'){
     jobSequence=[];
     for(const [i,v] of values.entries()){
       const b=button(String(i+1),()=>act('taskKey',{key:i}),'secondary '+(v===0?'fault':''));
       if(v===0)jobSequence.push(b);row.append(b);
     }
     el.append(row);
   }else{
     jobSequence=values.map(i=>node('span',mode==='認証'?String(i):symbols[i]));
     symbols.forEach((symbol,i)=>row.append(button(mode==='認証'?String(i):symbol,()=>act('taskKey',{key:i}))));
     el.append(row);
   }
   pattern.append(...jobSequence.filter(n=>n.tagName==='SPAN'));
   const actions=node('div',undefined,'actions');actions.append(button('閉じる',()=>{challenge=null;act('cancelTask');modeKey='';render();}));el.append(actions);
 });
 jobSequence.forEach((e,i)=>e.classList.toggle('done',i<challenge.progress));
 if($('taskProgress'))$('taskProgress').textContent=`入力済み ${challenge.progress} 件`;
}
const roleMission={
 impostor:['潜入者','気づかれずにエージェント陣営を排除する。','ナイフ · 停電 · バナナ化'],
 killer:['エージェント陣営','発光カプセルで、狙った相手を1人だけ倒せる。','発光カプセル'],
 seer:['エージェント陣営','1人だけ選び、その人物の役職を確認する。','役職鑑定'],
 agent:['エージェント陣営','基地のタスクを進め、仲間と脱出する。','共同タスク'],
};
function roleIntro(){
 const role=state.me.role;
 pane('intro'+role,el=>{
   const [side,mission,equipment]=roleMission[role];
   el.append(node('div',side,'intro-side'),node('h2',roles[role]),node('p',mission),node('div',equipment,'intro-loadout'));
   const progress=node('div',undefined,'intro-progress');progress.append(node('span'));el.append(progress);
 });
}
function render(){
 const inLobby=state?.phase==='lobby',play=!!state&&!inLobby;
 document.body.classList.toggle('playing',play);
 document.body.classList.toggle('revealing',revealing());
 document.body.dataset.role=revealing()?state.me.role:'';
 document.body.classList.toggle('exile',state?.phase==='result'&&state.cinema?.type==='eject');
 $('touchToggle').setAttribute('aria-pressed',String(touch));
 document.body.classList.toggle('touch',touch);
 front.hidden=!!state;lobby.hidden=!inLobby;hud.hidden=!play||revealing();
 if(inLobby)renderLobby();
 if(play)renderHud();else $('blackout').hidden=true;
 if(revealing())roleIntro();
 else if(state?.phase==='talk')renderTalk();
 else if(state?.phase==='vote')renderVote();
 else if(state?.phase==='result')renderResult();
 else if(state?.phase==='end'&&!(cut&&clock()-cut.at<2400&&(cut.attacker===state.me.id||cut.target===state.me.id)))renderEnd();
 else if(modal==='pause')pane('pause',el=>{
   el.append(heading(free?'フリーモード':'メニュー'));
   if(free){el.append(node('p','練習する役職'));rolePicker(el);}
   else el.append(node('p','オンライン対戦は進行中です。'));
   const actions=node('div',undefined,'actions');
   if(free)actions.append(button('練習をリセット',()=>{resetPractice(state.me.role);modal='';render();}));
   actions.append(button(touch?'PC操作に切替':'スマホ操作に切替',toggleTouch),button('退出',leave),button('戻る',()=>{modal='';render();},'primary'));el.append(actions);
 });
 else if(modal==='scan')pane('scan',el=>{
   el.append(heading('役職を調べる'),node('p','この試合で1人だけ調べられます。結果は自分の画面に表示されます。'));
   for(const p of state.players.filter(q=>q.alive&&q.id!==state.me.id))el.append(button(p.name,()=>{act('scan',{target:p.id});modal='';render();},'secondary choice'));
   el.append(button('閉じる',()=>{modal='';render();}));
 });
 else if(challenge)renderTask();
 else{overlay.hidden=true;modeKey='';}
 if(!overlay.hidden&&document.pointerLockElement===canvasArea)document.exitPointerLock();
 $('touchControls').hidden=!(touch&&state?.phase==='play'&&overlay.hidden);
 const timer=$('timer');if(timer&&!overlay.hidden)timer.textContent=`${Math.max(0,Math.ceil((state.until-clock())/1000))}秒`;
}
renderRooms();render();
let prev=performance.now();
function frame(ts){
 if(!document.hidden)scene?.update(state,ts,Math.min(.05,(ts-prev)/1000),cut,offset,{yaw,pitch,thirdPerson});
 prev=ts;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
