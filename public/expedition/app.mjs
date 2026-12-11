import {archiveStep} from './archive-audio.mjs';
import {ammoTypes,weapons} from './features.mjs';
import {explorationMusic} from './music.mjs';
const music=explorationMusic();
let spectatorHeight=2.12;
let lastStepAt=null,stepTravel=0,localStepLevel=-1;
const heardSteps=new Map();
import {ammoStacks,bagSlots,checkpoint,command,newPlayer,newRun,playerStateText,slots,step,view} from './game.mjs';
import {clamp,dist,lootItems,worldAt} from './world.mjs';
import {expeditionScene} from './scene.mjs';

const $=id=>document.getElementById(id);
const launch=new URLSearchParams(location.search),embedded=window.parent!==window&&launch.get('party')==='1';
if(!embedded)location.replace('/?mode=expedition');
const keys=new Set(),roomSocket=window.io('/expedition',{autoConnect:false});
const dialog=$('menu'),bag=$('bag'),worldSurface=$('world');
const savedName='shift-name',soloKey='shift-expedition-solo-v1',onlineKey='shift-expedition-online-v1';
const modes={solo:soloKey,online:onlineKey};
const waitForSocket=()=>new Promise((resolve,reject)=>{
 if(roomSocket.connected){resolve();return;}
 const timer=setTimeout(()=>{roomSocket.off('connect',ready);reject(new Error('サーバーに接続できません'));},5500);
 function ready(){clearTimeout(timer);resolve();}
 roomSocket.once('connect',ready);roomSocket.connect();
});
function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
function store(key,value){localStorage.setItem(key,JSON.stringify(value));}
function token(){
 const key='shift-expedition-token',old=localStorage.getItem(key);
 if(/^[a-f0-9]{48}$/.test(old||''))return old;
 const next=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');
 localStorage.setItem(key,next);return next;
}

let scene,mode=null,run=null,solo=null,state=null,yaw=0,pitch=0,position=null,stamp=0;
let started=false,joining=false,reconnecting=false,lastSave=0,lastHUD=0,lastNetwork=0,lastPacket=null;
let bagSource=null,noticeUntil=0,oldShot=0,oldHit=0,oldReload=0,saveBlocked=false;
let audio,heartbeatAt=0,nearbySoundAt=0,touch={x:0,z:0},touchId=null,lookId=null,lookPoint;
const canvas=$('world');

function button(text,action,className){
 const el=document.createElement('button');el.textContent=text;el.type='button';el.onclick=action;
 if(className)el.className=className;
 return el;
}
function updateSaves(){
 $('soloResume').hidden=!read(soloKey)?.player;
 $('onlineResume').hidden=!read(onlineKey)?.player;
}
function saveCurrent(){
 if(!mode||!state)return;
 const player=mode==='solo'?checkpoint(solo):state.me;
 try{
   store(modes[mode],{player,claimed:mode==='solo'?[...run.claimed]:undefined});
   saveBlocked=false;lastSave=performance.now();
 }catch{
   saveBlocked=true;
   notify('端末に保存できません。ブラウザの保存設定を確認してください。',3500);
 }
}
function notify(text,duration=1900){
 $('notice').textContent=text||'';noticeUntil=performance.now()+duration;
}
function chooseName(){
 const name=$('name').value.trim().slice(0,16);
 if(!name){$('entryError').textContent='探索者名を入力してください';$('name').focus();return null;}
 try{localStorage.setItem(savedName,name);}catch{}
 return name;
}
function setup(value,nextMode){
 spectatorHeight=2.12;mode=nextMode;state=value;position={x:value.me.x,z:value.me.z,level:value.me.level};yaw=value.me.yaw;pitch=0;
 keys.clear();touch={x:0,z:0};lastPacket=null;reconnecting=false;
 $('home').hidden=true;$('game').hidden=false;
 $('entryError').textContent='';$('roomCode').hidden=nextMode==='solo';$('roomCode').textContent=value.code||'';
 renderHUD(true);saveCurrent();
}
function startSolo(resume){
 const name=chooseName();if(!name)return;
 const save=read(soloKey);
 if(!resume&&save?.player&&!confirm('保存済みのソロ探索を上書きしますか？'))return;
 run=newRun('SOLO');
 solo=newPlayer('self',name,resume?save?.player:null);run.players.set(solo.id,solo);
 if(resume&&Array.isArray(save?.claimed))run.claimed=new Set(save.claimed.filter(id=>typeof id==='string').slice(0,10000));
 setup(view(run,solo,Date.now()),'solo');
}
async function startOnline(kind,code){
 if(joining)return;
 const name=chooseName();if(!name)return;
 const previous=read(onlineKey)?.player;
 if(!embedded&&!reconnecting&&kind!=='resume'&&previous&&!confirm('この探索に入るとオンラインの再開先が切り替わります。続けますか？'))return;
 joining=true;$('entryError').textContent='接続中…';
 try{
   await waitForSocket();
   const response=await roomSocket.timeout(6000).emitWithAck('start',{token:token(),mode:kind,code,name,save:kind==='resume'||embedded?previous:null});
   if(response.error)throw new Error(response.error);
   setup(response.state,'online');
 }catch(error){
   $('entryError').textContent=error.message||'サーバーに接続できません';
   if(embedded&&!reconnecting){$('loadingText').textContent=$('entryError').textContent;$('loadingText').classList.add('failed');$('loadingBack').hidden=false;}
   if(reconnecting){notify(error.message,3500);window.setTimeout(()=>{if(reconnecting&&!joining)startOnline('resume');},2000);}
 }finally{joining=false;}
}
function receive(next){
 if(mode!=='online'||!next?.me||state&&next.now<state.now)return;
 const before=state?.me;state=next;
 if(before?.status==='dead'&&next.me.status==='human'){yaw=next.me.yaw;pitch=0;position={x:next.me.x,z:next.me.z,level:next.me.level};notify('復活 · '+worldAt(next.me.level).name,2400);}
 if(!before||before.level!==next.me.level||dist(position,next.me)>5){
   if(before?.level!==next.me.level)notify(worldAt(next.me.level).name,3000);
   position={x:next.me.x,z:next.me.z,level:next.me.level};
 }
}
roomSocket.on('state',receive);
roomSocket.on('disconnect',()=>{
 if(mode!=='online')return;
 if(!reconnecting)saveCurrent();
 reconnecting=true;notify('接続が切れました。再接続しています。',5000);
 window.setTimeout(()=>{if(reconnecting&&!joining&&!roomSocket.connected)startOnline('resume');},1000);
});
roomSocket.on('connect',()=>{if(reconnecting&&!joining)startOnline('resume');});

function act(type,data={}){
 if(!mode||!state)return;
 if(mode==='solo'){
   const before=solo.level,message=command(run,solo,{type,...data});state=view(run,solo,Date.now());
   if(before!==solo.level)notify(worldAt(solo.level).name,2400);
   if(position?.level!==solo.level)position={x:solo.x,z:solo.z,level:solo.level};
   if(message)notify(message);
   saveCurrent();renderHUD();
 }else if(roomSocket.connected)roomSocket.timeout(3800).emit('action',{type,...data},(error,result)=>{
   if(result?.state)receive(result.state);
   if(result?.message)notify(result.message);
   if(error)notify('操作がタイムアウトしました');
   if(!error&&result?.state)saveCurrent();
 });
}
function toggleBag(){
 if(!state||state.me.status!=='human')return;
 if(bag.open){bag.close();return;}
 bagSource=null;document.exitPointerLock?.();keys.clear();resetTouch();bag.showModal();inventory();
}
function openMenu(){
 if(!mode||dialog.open)return;
 if(bag.open)bag.close();
 keys.clear();resetTouch();document.exitPointerLock?.();saveCurrent();dialog.showModal();roster();
}
async function exit(){
 if(!mode)return;
 if(mode==='online'&&roomSocket.connected){
   try{
     const saved=await roomSocket.timeout(2300).emitWithAck('leave');
     if(saved)state.me=saved;
   }catch{}
 }
 saveCurrent();mode=null;run=null;solo=null;state=null;position=null;reconnecting=false;
 heightSlider.hidden=true;roomSocket.disconnect();document.exitPointerLock?.();keys.clear();resetTouch();
 if(dialog.open)dialog.close();
 if(bag.open)bag.close();
 if(supply.open)supply.close();
 if(embedded){parent.postMessage({type:'expedition-return'},location.origin);return;}
 $('game').hidden=true;$('home').hidden=false;updateSaves();
}
function slotButton(item,index,pressed,onClick){
 const control=button('',onClick,'slot');
 control.setAttribute('aria-pressed',String(pressed));
 const number=document.createElement('span');number.className='number';number.textContent=index%slots+1;
 const icon=document.createElement(item?'img':'span');icon.className='symbol';
 if(item){icon.src='/expedition/icons/'+item.type+'.png';icon.alt='';icon.draggable=false;}
 const label=document.createElement('span');label.className='item-name';label.textContent=item?lootItems[item.type].name.replace('アーモンド',''):'空き';
 control.setAttribute('aria-label',`${index<slots?'スロット':'カバン'} ${index%slots+1} ${item?lootItems[item.type].name:'空き'}`);
 control.append(number,icon,label);return control;
}
let inventoryKey='',barKey='';
function inventory(){
 if(!bag.open||!state)return;
 const {items,ammo,reserve}=state.me;
 const value=JSON.stringify([items,ammo,reserve,bagSource]);
 if(value===inventoryKey)return;inventoryKey=value;
 const buttons=items.map((item,index)=>slotButton(item,index,bagSource===index,()=>{
   if(bagSource===null)bagSource=index;
   else{
     const from=bagSource;bagSource=null;
     if(from!==index)act('swap',{from,to:index});
   }
   inventory();
 }));
 $('bagQuick').replaceChildren(...buttons.slice(0,slots));
 $('bagStorage').replaceChildren(...buttons.slice(slots,slots+bagSlots));
 const counts={...reserve,shell:ammo};
 const stacks=Object.entries(ammoTypes).reduce((n,[id,data])=>n+Math.ceil((counts[id]||0)/data.stack),0);
 $('ammo').textContent=Object.entries(ammoTypes).map(([id,data])=>data.name+' '+(counts[id]||0)+'発').join(' · ')+' · '+stacks+' / '+ammoStacks+'スタック';
}
function roster(){
 if(!dialog.open||!state)return;
 $('saveInfo').textContent=saveBlocked?'保存できませんでした':`${worldAt(state.me.level).name} · このブラウザに保存`;
 $('roster').replaceChildren(...state.roster.map(player=>{
   const name=document.createElement('li');name.textContent=`${player.name} · Lv.${player.level+1} · ${playerStateText(player.status)}`;return name;
 }));
}
const teleport=document.createElement('dialog');
teleport.className='inventory-dialog';
document.body.append(teleport);
function openTeleport(){
 if(!state||teleport.open)return;
 document.exitPointerLock?.();
 const title=document.createElement('h2');title.textContent='テレポーター';
 const list=document.createElement('div');list.className='inventory-grid';
 function choose(type){
   list.replaceChildren();
   if(type==='level'){
     for(let level=0;level<10;level++)list.append(button('Lv.'+(level+1)+' '+worldAt(level).name,()=>{teleport.close();act('teleport',{level});}));
   }else{
     for(const target of state.rosterTargets)list.append(button(target.name,()=>{teleport.close();act('teleport',{target:target.id});}));
     if(!list.childElementCount)list.textContent='同じ探索に生存中の仲間がいません';
   }
 }
 teleport.replaceChildren(title,button('レベルを選ぶ',()=>choose('level')),button('プレイヤーを選ぶ',()=>choose('player')),list,button('キャンセル',()=>teleport.close()));
 teleport.showModal();choose('level');
}
function useSelected(){
 if(state?.me?.items[state.me.selected]?.type==='teleporter')openTeleport();
 else act('use',{yaw});
}
const supply=document.createElement('dialog');
supply.className='inventory-dialog';
document.body.append(supply);
let unlockedSupply=false;
roomSocket.on('disconnect',()=>{unlockedSupply=false;if(supply.open)supply.close();});
function openSupply(){
 if(mode!=='online'||state?.me.status!=='human'||dialog.open||bag.open||teleport.open)return;
 if(supply.open){supply.close();return;}
 document.exitPointerLock?.();
 const title=document.createElement('h2');title.textContent='探索管理 · アイテム付与';
 const status=document.createElement('p');status.setAttribute('role','status');
 function renderItems(){
   const item=document.createElement('select'),quantity=document.createElement('input');
   item.setAttribute('aria-label','付与するアイテム');quantity.setAttribute('aria-label','数量');
   quantity.type='number';quantity.min='1';quantity.max='15';quantity.value='1';
   for(const [id,data] of Object.entries(lootItems)){
     const option=document.createElement('option');option.value=id;option.textContent=data.name;item.append(option);
   }
   supply.replaceChildren(title,item,quantity,button('自分に付与',()=>{
     roomSocket.timeout(4000).emit('expeditionGrant',{type:item.value,quantity:Number(quantity.value)},(error,result)=>{
       if(result?.state)receive(result.state);
       status.textContent=result?.error||(error?'接続できません':result.amount+'個付与しました');
     });
   }),status,button('閉じる',()=>supply.close()));
 }
 if(unlockedSupply)renderItems();
 else{
   const password=document.createElement('input');password.type='password';password.autocomplete='off';password.setAttribute('aria-label','管理者コード');
   const form=document.createElement('form'),submit=document.createElement('button');submit.textContent='解除';
   form.append(password,submit);form.onsubmit=e=>{
     e.preventDefault();roomSocket.timeout(4000).emit('adminUnlock',password.value,(error,message)=>{
       if(error||message){status.textContent=message||'接続できません';return;}
       unlockedSupply=true;status.textContent='';renderItems();
     });
   };
   supply.replaceChildren(title,form,status,button('閉じる',()=>supply.close()));
 }
 supply.showModal();
}
document.addEventListener('keydown',e=>{if(e.code==='F2'&&!e.repeat&&mode==='online'){e.preventDefault();openSupply();}});

function aimedBody(s){
 const me=s.me,world=worldAt(me.level);
 return [...s.bodies,...world.bodies].find(q=>{
   const length=dist(me,q);
   return length<2.65&&(length<.25||((q.x-me.x)*Math.sin(yaw)+(q.z-me.z)*Math.cos(yaw))/length>.62);
 });
}
function expeditionHint(s){
 const me=s.me,map=worldAt(me.level);
 if(me.status==='dead')return '観戦 · Space/Ctrl またはホイールで上下';
 if(me.status==='escaped')return 'メニューから保存して退出';
 if(dist(me,map.exit)<2.7&&me.status==='human')return me.level===9?'E　脱出する':'E　次のレベルへ';
 if(dist(me,map.floorBreach)<2.2&&me.level<9)return 'E　不自然な床に踏み込む';
 if(dist(me,map.wallBreach)<1.8)return 'E　揺れる壁を抜ける';
 if(me.status==='entity')return '左クリック　近くの探索者を捕食';
 const feature=s.features.find(q=>dist(me,q)<2.65);
 if(feature)return 'E　'+feature.name;
 const body=aimedBody(s);
 if(body)return 'E　'+(body.name?body.name+'の死体':'放浪者の死体')+'を調べる';
 const nearby=s.loot.find(p=>dist(me,p)<2.5&&map.visible(me,p));
 if(nearby)return 'E　'+lootItems[nearby.type].name+'を拾う';
 if(me.grab?.until>state.now)return '捕まった';
 if(me.reloadAt)return '装填中…';
 const current=me.items[me.selected];
 if(current?.type==='flashlight')return `懐中電灯 · 電池 ${Math.ceil(me.charge)}%`;
 if(me.level===6&&s.pursuit)return '追跡中 · 汚染レベル +1％／秒';

 if(me.level===6)return '危険 · 感染度 +1％／秒';
 return '';
}
function renderHUD(force=false){
 if(!state)return;
 const world=worldAt(state.me.level),{me}=state;
 $('levelNumber').textContent=`LEVEL ${String(me.level+1).padStart(2,'0')}`;
 $('levelName').textContent=world.name;
 for(const [id,key] of [['health','health'],['hunger','hunger'],['thirst','thirst'],['infect','infection']])$(id).value=me[key];
 $('entityTimer').hidden=me.status!=='entity';$('timer').textContent=Math.ceil(Math.max(0,me.entitySeconds))+'秒';
 $('infection').style.opacity=me.status==='entity'?.52:Math.max(0,(me.infection-26)/108);
 $('status').hidden=!['dead','escaped'].includes(me.status);
 $('status').textContent=me.status==='dead'?`復活まで ${Math.max(0,Math.ceil(((me.respawnAt||state.now)-state.now)/1000))}秒`:'脱出成功';
 $('hint').textContent=expeditionHint(state);
 const value=JSON.stringify([me.selected,me.status,me.items.slice(0,slots)]);
 if(force||value!==barKey){
   barKey=value;$('hotbar').replaceChildren(...me.items.slice(0,slots).map((item,i)=>slotButton(item,i,i===me.selected,()=>act('select',{slot:i}))));
 }
 $('hotbar').hidden=me.status!=='human';
 const item=me.items[me.selected],gun=weapons[item?.type],ammo=$('hudAmmo');
 ammo.hidden=me.status!=='human'||!gun?.ammo;
 if(!ammo.hidden){
   const image=$('hudWeapon');
   if(image.dataset.weapon!==item.type){image.src='/expedition/icons/'+item.type+'.png';image.dataset.weapon=item.type;}
   $('hudMagazine').textContent=item.loaded;
   $('hudReserve').textContent=' / '+(gun.ammo==='shell'?me.ammo:me.reserve[gun.ammo]);
 }
 const online=$('hudOnline');online.hidden=mode!=='online';
 if(!online.hidden)online.textContent=roomSocket.connected?'オンライン '+state.roster.length+'/8':'再接続中';
 for(const [id,val] of [['health',me.health],['hunger',me.hunger],['thirst',me.thirst],['infect',me.infection]])$(id).nextElementSibling.value=Math.round(val);

 heightSlider.hidden=me.status!=='dead';heightSlider.value=String(spectatorHeight);
 $('crosshair').hidden=me.status==='escaped';
 inventory();roster();
}

const firearmSamples={shotgun:{volume:.42},rack:{volume:.24},'load-shell':{volume:.31}};
const firearmBuffers=new Map();
function preloadFirearmSamples(){
 if(!audio)return;
 for(const name of Object.keys(firearmSamples)){
   if(firearmBuffers.has(name))continue;
   firearmBuffers.set(name,null);
   fetch('/expedition/archive/audio/'+name+'.ogg')
     .then(response=>{if(!response.ok)throw new Error('Missing firearm sample');return response.arrayBuffer();})
     .then(bytes=>audio.decodeAudioData(bytes))
     .then(buffer=>firearmBuffers.set(name,buffer)).catch(()=>firearmBuffers.delete(name));
 }
}
function playFirearm(name,delay=0){
 const buffer=firearmBuffers.get(name);
 if(!buffer||audio?.state!=='running')return false;
 const source=audio.createBufferSource(),gain=audio.createGain();
 source.buffer=buffer;gain.gain.value=firearmSamples[name].volume;
 source.connect(gain);gain.connect(audio.destination);source.start(audio.currentTime+delay);return true;
}
function noise(kind){
 try{
   audio??=new AudioContext();
   if(audio.state!=='running')return;
   const duration=kind==='shot'?.34:kind==='hurt'?.27:.135,frames=Math.floor(audio.sampleRate*duration),b=audio.createBuffer(1,frames,audio.sampleRate),samples=b.getChannelData(0);
   for(let i=0;i<frames;i++)samples[i]=(Math.random()*2-1)*Math.exp(-i/frames*(kind==='shot'?7:4));
   const src=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   src.buffer=b;filter.type='lowpass';filter.frequency.value=kind==='shot'?2100:kind==='hurt'?450:310;
   gain.gain.value=kind==='shot'?.24:kind==='hurt'?.12:.065;
   src.connect(filter).connect(gain).connect(audio.destination);src.start();
 }catch{}
}
function heartbeat(strength){
 if(!audio||audio.state!=='running')return;
 const now=audio.currentTime;
 for(const [delay,volume] of [[0,.105],[.16,.053]]){
   const osc=audio.createOscillator(),gain=audio.createGain(),start=now+delay;
   osc.frequency.setValueAtTime(58,start);osc.frequency.exponentialRampToValueAtTime(34,start+.13);
   gain.gain.setValueAtTime(Math.max(.001,volume*strength),start);gain.gain.exponentialRampToValueAtTime(.001,start+.17);
   osc.connect(gain).connect(audio.destination);osc.start(start);osc.stop(start+.18);
 }
}
document.addEventListener('pointerdown',()=>{music.unlock();try{audio??=new AudioContext();audio.resume().then(preloadFirearmSamples).catch(()=>{});}catch{}},{once:true});
function rotate(dx,dy){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)>190)return;
 yaw=Math.atan2(Math.sin(yaw-dx*.0035),Math.cos(yaw-dx*.0035));
 pitch=clamp(pitch-dy*.0031,-1.43,1.43);
}
canvas.addEventListener('pointerdown',e=>{
 if(!mode||dialog.open||bag.open)return;
 if(e.pointerType==='touch'){
   lookId=e.pointerId;lookPoint={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;
 }
 if(e.button!==0)return;
 if(document.pointerLockElement===canvas){
   if(state?.me.status==='human'&&aimedBody(state))act('inspect',{yaw});else useSelected();
 }
 else canvas.requestPointerLock?.()?.catch(()=>{});
});
canvas.addEventListener('wheel',e=>{
 if(state?.me?.status!=='dead')return;
 e.preventDefault();spectatorHeight=clamp(spectatorHeight-e.deltaY*.018,.32,22);
},{passive:false});
const heightSlider=document.createElement('input');
heightSlider.type='range';heightSlider.min='.32';heightSlider.max='22';heightSlider.step='.05';heightSlider.value=String(spectatorHeight);
heightSlider.className='spectator-height';heightSlider.setAttribute('aria-label','観戦カメラの高さ');heightSlider.hidden=true;
heightSlider.oninput=()=>{spectatorHeight=Number(heightSlider.value);};
document.body.append(heightSlider);
document.addEventListener('pointermove',e=>{
 if(document.pointerLockElement===canvas)rotate(e.movementX,e.movementY);
 else if(lookId===e.pointerId&&lookPoint){rotate(e.clientX-lookPoint.x,e.clientY-lookPoint.y);lookPoint={x:e.clientX,y:e.clientY};}
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(e.pointerId===lookId)lookId=null;});
const movementKeys=['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
document.addEventListener('keydown',e=>{
 if(!mode||e.target.matches('input, textarea, [contenteditable]'))return;
 if(e.code==='Tab'){e.preventDefault();if(!e.repeat)toggleBag();return;}
 if(movementKeys.includes(e.code)){e.preventDefault();keys.add(e.code);return;}
 if(e.repeat||bag.open||dialog.open)return;
 if(e.code==='KeyE')act('interact');
 if(e.code==='KeyR')act('reload');
 if(state?.me?.status==='dead'&&['Space','ControlLeft','ControlRight'].includes(e.code)){e.preventDefault();keys.add(e.code);return;}
 if(e.code==='KeyF')useSelected();
 if(e.code==='Escape'&&!document.pointerLockElement)openMenu();
 if(/^Digit[1-5]$/.test(e.code))act('select',{slot:Number(e.code.at(-1))-1});
});
document.addEventListener('keyup',e=>keys.delete(e.code));
function resetTouch(){touchId=null;touch={x:0,z:0};$('stickPad').firstElementChild.style.transform='';}
function updateStick(e){
 const r=$('stickPad').getBoundingClientRect(),dx=(e.clientX-r.x-r.width*.5)/(r.width*.39),dz=(e.clientY-r.y-r.height*.5)/(r.height*.39);
 const magnitude=Math.max(1,Math.hypot(dx,dz));touch={x:dx/magnitude,z:dz/magnitude};
 $('stickPad').firstElementChild.style.transform=`translate(${touch.x*34}px,${touch.z*34}px)`;
}
$('stickPad').onpointerdown=e=>{if(touchId!==null)return;touchId=e.pointerId;$('stickPad').setPointerCapture(touchId);updateStick(e);};
$('stickPad').onpointermove=e=>{if(touchId===e.pointerId)updateStick(e);};
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('stickPad').addEventListener(event,e=>{if(touchId===e.pointerId)resetTouch();});
addEventListener('blur',()=>{keys.clear();resetTouch();});
$('soloNew').onclick=()=>startSolo(false);$('soloResume').onclick=()=>startSolo(true);
$('create').onclick=()=>startOnline('create');$('onlineResume').onclick=()=>startOnline('resume');
$('join').onsubmit=e=>{e.preventDefault();startOnline('join',$('code').value);};
$('roomCode').onclick=async()=>{try{await navigator.clipboard.writeText(state.code);notify('探索コードをコピーした');}catch{notify('探索コード '+state.code);}};
$('menuOpen').onclick=openMenu;$('leave').onclick=exit;$('continue').onclick=()=>dialog.close();
$('bagClose').onclick=()=>bag.close();$('touchBag').onclick=toggleBag;
for(const [id,action] of [['touchReload',()=>act('reload')],['touchUse',()=>act('interact')],['touchFire',useSelected]]){
 const element=$(id);let touchedAt=-Infinity;
 element.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;e.preventDefault();touchedAt=performance.now();action();});
 element.addEventListener('click',()=>{if(performance.now()-touchedAt>420)action();});
}
addEventListener('pagehide',saveCurrent);
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();resetTouch();saveCurrent();}});
function input(dt){
 const blocked=dialog.open||bag.open||teleport.open||supply.open||reconnecting||state?.me?.ride||state?.me?.grab?.until>state.now;
 if(!blocked)yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*dt*1.8;
 const x=blocked?0:Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+touch.x;
 const z=blocked?0:Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-touch.z;
 const scale=Math.max(1,Math.hypot(x,z));
 return {type:'move',x:(-x*Math.cos(yaw)+z*Math.sin(yaw))/scale,z:(x*Math.sin(yaw)+z*Math.cos(yaw))/scale,yaw,pitch,sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')};
}

try{$('name').value=localStorage.getItem(savedName)||'';}catch{}
updateSaves();
if(embedded){
 document.body.classList.add('party-expedition');
 $('name').value=launch.get('name')||'探索者';
 $('loadingBack').onclick=()=>parent.postMessage({type:'expedition-return'},location.origin);
 startOnline('join',launch.get('code'));
}
const sample=newRun('');const explorer=newPlayer('preview','',null);sample.players.set(explorer.id,explorer);
const backdrop=view(sample,explorer,Date.now());
try{scene=expeditionScene(worldSurface);}catch{$('entryError').textContent='探索モードの表示にはWebGLが必要です';}
let simulatedAt=0;
function frame(ts){
 requestAnimationFrame(frame);
 const dt=Math.min(.075,(ts-(stamp||ts-16))/1000);stamp=ts;
 if(document.hidden)return;
 if(!state){
   if(!started&&!embedded){scene?.update(backdrop,ts,1.17,-.04,explorer);if(ts>1800)started=true;}
   return;
 }
 music.update(state.pursuit&&state.me.status==='human');
 const dirt=Math.max(0,1-(state.now-(state.me.soiledAt||0))/5000);
 $('world').style.setProperty('--dirt',String(dirt));
 const now=Date.now(),move=input(dt),map=worldAt(state.me.level);
 if(mode==='solo'){
   // Solo pauses with the menu open. The same simulation is used online.
   command(run,solo,move,now);
   if(!dialog.open)step(run,now,dt);
   if(state.me.status==='dead'&&solo.status==='human'){yaw=solo.yaw;pitch=0;notify('復活 · '+worldAt(solo.level).name,2400);state=view(run,solo,now);simulatedAt=now;}
   else if(state.me.level!==solo.level){notify(worldAt(solo.level).name,2400);state=view(run,solo,now);simulatedAt=now;}
   else if(now-simulatedAt>72){state=view(run,solo,now);simulatedAt=now;}
   position={x:solo.x,z:solo.z,level:solo.level};
 }else{
   if(roomSocket.connected&&ts-lastNetwork>44){
     const changed=!lastPacket||Math.hypot(move.x-lastPacket.x,move.z-lastPacket.z)>.23||move.sprint!==lastPacket.sprint;
     (changed?roomSocket:roomSocket.volatile).emit('action',move);lastPacket=move;lastNetwork=ts;
   }
   if(!position||position.level!==state.me.level)position={x:state.me.x,z:state.me.z,level:state.me.level};
   const speed=state.me.status==='entity'?5.3:state.me.status==='dead'?8:move.sprint&&state.me.hunger>12&&state.me.thirst>12?6.1:3.65;
   if(state.me.status!=='escaped'){
     const lead={x:state.me.x,z:state.me.z};
     map.move(lead,move.x*speed*.075,move.z*speed*.075);
     const gain=1-Math.exp(-8*dt);
     map.move(position,(lead.x-position.x)*gain,(lead.z-position.z)*gain);
     map.move(position,move.x*speed*dt,move.z*speed*dt);
   }
 }
 if(ts-lastHUD>110){lastHUD=ts;renderHUD();}
 if(ts-lastSave>1600)saveCurrent();
 if(noticeUntil&&ts>noticeUntil){noticeUntil=0;$('notice').textContent='';}
 const shotgun=state.me.items[state.me.selected]?.type==='shotgun';
 if(state.me.firedAt&&state.me.firedAt!==oldShot){
   oldShot=state.me.firedAt;
   if(shotgun&&playFirearm('shotgun'))playFirearm('rack',.22);
   else noise('shot');
 }
 if(shotgun&&state.me.reloadAt&&state.me.reloadAt!==oldReload){
   oldReload=state.me.reloadAt;playFirearm('load-shell',.3);
 }
 if(state.me.hitAt&&state.me.hitAt!==oldHit){oldHit=state.me.hitAt;noise('hurt');}
 const surface=map.style==='pool'||map.style==='archive'?'water':map.style==='wallpaper'&&map.maintenanceHeight(position.x,position.z)>-.8?'carpet':'metal';
 if(localStepLevel!==state.me.level){localStepLevel=state.me.level;lastStepAt=null;stepTravel=0;heardSteps.clear();}
 if(state.me.status==='human'&&lastStepAt){
   const traveled=dist(lastStepAt,position);
   if(traveled<.8)stepTravel+=traveled;else stepTravel=0;
   const stride=move.sprint?1.77:1.24;
   if(stepTravel>=stride){
     stepTravel%=stride;
     archiveStep(audio,{volume:move.sprint?.66:.48,surface,wet:surface==='water'});
   }
 }
 lastStepAt={x:position.x,z:position.z};
 const activeSteps=new Set();
 for(const actor of [...state.players,...state.entities]){
   const length=dist(position,actor);
   if(length>16||actor.fallAt)continue;
   activeSteps.add(actor.id);
   const last=heardSteps.get(actor.id)||{x:actor.x,z:actor.z,walk:0};
   const traveled=dist(last,actor);
   const walk=last.walk+(traveled<2?traveled:0);
   if(walk>=1.37){
     const heading=Math.atan2(actor.x-position.x,actor.z-position.z)-yaw;
     const clear=map.visible(position,actor)?1:.27;
     archiveStep(audio,{x:Math.sin(heading)*length,z:-Math.cos(heading)*length,volume:.45*clear,distant:true,surface,wet:surface==='water'});

   }
   heardSteps.set(actor.id,{x:actor.x,z:actor.z,walk:walk%1.37});
 }
 for(const id of heardSteps.keys())if(!activeSteps.has(id))heardSteps.delete(id);
 const near=state.entities.some(actor=>dist(position,actor)<11)||state.players.some(actor=>actor.status==='entity'&&dist(position,actor)<11);
 if(state.me.status==='human'&&(near||state.me.infection>68)&&ts>heartbeatAt){
   heartbeatAt=ts+(near?820:1040);heartbeat(near?1:.63);
 }
 if(state.me.status==='human'&&near&&ts>nearbySoundAt){
   nearbySoundAt=ts+1490;noise('foot');
 }
 $('impact').style.opacity=state.me.grab?.until>state.now?.48:state.me.caughtAt&&now-state.me.caughtAt<950?.72:oldHit?Math.max(0,.65-(now-oldHit)/540):0;
 if(state.me.status==='dead'){
   spectatorHeight=clamp(spectatorHeight+dt*5.5*(Number(keys.has('Space'))-Number(keys.has('ControlLeft')||keys.has('ControlRight'))),.32,22);
 }
 scene?.update(state,ts,yaw,pitch,position,spectatorHeight);
}
requestAnimationFrame(frame);
