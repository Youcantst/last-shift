import {revivalUI} from './revival-ui.mjs';
import {openRanking} from './ski/ranking.mjs';
import {arenaNames} from './fps/arena-layouts.mjs';
import {createPartyMenu} from './party-menu.mjs';
import {counterDuration} from './counter.mjs';
import {crossGate,departureTime,insideRefuge,launchButton,openingTime} from './escape.mjs';
import {ejectionForStage,meetingShotTiming} from './ejection.mjs';
import {jumpDuration} from './jump.mjs';
import {adminPanel} from './admin-panel.mjs';
import {createVoice} from './voice.mjs';
import {suits,suitIndex} from './rules.mjs';
import {roles,rulesAt,newTasks,physicalTask,taskInteractionRange,taskTarget,maxPlayers,terminalChallenge} from './rules.mjs';
import {stages,stageAt,gridSize,lowerOffset,deckOf,hallSpawn,roomSeat} from './deck.mjs';
import {cloakDuration,cloakCooldown,loungeMove,waitingPhase,movementSendInterval,movementSpeed} from './shift-upgrade.mjs';

const $=id=>document.getElementById(id);
const socket=io();
const admin=adminPanel(socket,prefs=>socket.emit('shiftAdmin',prefs),true,event=>event.shiftKey&&surveyShortcut());
const surveyShortcut=revivalUI(socket,()=>state?.phase==='lobby'&&!free&&$('fpsFrame').hidden,()=>admin.show());
const voice=createVoice(socket,{meter:$('micMeter'),status:$('micStatus')});
document.addEventListener('pointerdown',voice.unlock,{once:true});
$('voiceButton').onclick=()=>{
 voice.unlock();keys.clear();clearPad();
 if(document.pointerLockElement)document.exitPointerLock();
 $('micMode').value=voice.micOn?'open':'muted';
 $('voiceSettings').showModal();
};
$('micMode').onchange=async event=>{
 const select=event.currentTarget;
 if(select.value==='muted')voice.mute();
 else if(!await voice.openMic()&&!voice.micOn)select.value='muted';
};
const hearVoice=$('hearVoice');
try{hearVoice.checked=localStorage.getItem('shift-hearing')!=='off';}catch{}
voice.setHearing(hearVoice.checked);
hearVoice.onchange=()=>{
 voice.setHearing(hearVoice.checked);
 try{localStorage.setItem('shift-hearing',hearVoice.checked?'on':'off');}catch{}
};
let roleHidden=false;
const roleToggle=$('toggleRole');
function toggleRole(){
 roleHidden=!roleHidden;
 for(const id of ['role','objective'])$(id).hidden=roleHidden;
 roleToggle.textContent=roleHidden?'役職を表示':'役職を隠す';
 roleToggle.setAttribute('aria-pressed',String(roleHidden));
}
roleToggle.onclick=toggleRole;
const front=$('front'),hud=$('hud'),overlay=$('overlay'),dialog=$('dialog');
const field=$('name'),clock=()=>Date.now()+offset;
let state=null,offset=0,credentials,challenge=null,modal='',modeKey='',cut=null,toastTimer,hudToken='',messageCount=-1,jobSequence=[],audio;
function qualityPicker(){
 const label=node('label','グラフィック品質','field'),select=document.createElement('select');
 for(const [value,name] of [['low','低'],['medium','中'],['high','高']])option(select,value,name);
 select.value=localStorage.getItem('shift-quality')||(matchMedia('(pointer: coarse)').matches?'low':'medium');
 select.onchange=()=>{localStorage.setItem('shift-quality',select.value);scene?.quality(select.value);};
 label.append(select);return label;
}
let map=rulesAt(0),activeStage=0,emoteArm=0;
let scene, createScene;
function refreshScene(){
 if(!createScene)return;
 scene?.dispose();scene=null;
 try{scene=createScene(activeStage);}
 catch(err){console.error(err);notify('3D表示を開始できませんでした。WebGLの設定を確認してください');}
}
function setStage(id){
 const next=stageAt(id).id;
 if(next===activeStage)return;
 activeStage=next;map=rulesAt(next);refreshScene();
}
let sceneLoading;
function loadScene(){
 if(sceneLoading)return;
 sceneLoading=import('./scene.mjs').then(module=>{
   createScene=module.createScene;refreshScene();
 }).catch(error=>{
   sceneLoading=null;
   console.error(error);notify('3Dの読み込みに失敗しました。接続を確認して再読み込みしてください');
 });
}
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
function resetPractice(role='agent',stage=Number($('practiceStage').value)){
 const name=field.value.trim()||'プレイヤー';
 setStage(stage);
 state={phase:'play',stage,meeting:0,blackout:0,banana:0,known:[],tasks:newTasks(),
   me:{id:'local',role,cd:{},used:false},
   players:[{id:'local',name,slot:0,suit:selectedSuit(),...hallSpawn(4,stage),alive:true},
     ...[{x:2,z:5},{x:map.rooms[2].x,z:map.rooms[2].z},{x:map.rooms[4].x,z:map.rooms[4].z}].map((p,i)=>({...p,id:'bot'+i,name:'BOT '+(i+1),slot:i+1,alive:true,online:true}))]};
 challenge=null;cut=null;offset=0;modeKey='';yaw=hallSpawn(4,stage).angle;pitch=0;
}
for(const stage of stages)option($('practiceStage'),stage.id,stage.name);
try{$('practiceStage').value=String(stageAt(Number(localStorage.getItem('shift-practice-stage'))).id);}catch{}
$('practiceStage').onchange=()=>{try{localStorage.setItem('shift-practice-stage',$('practiceStage').value);}catch{}};
function startPractice(){
 loadScene();
 if(state&&state.phase!=='lobby')return;
 free=true;partyMenu.close();$('toast').hidden=true;keys.clear();resetPractice();render();
}
$('freeStart').onclick=$('lobbyPractice').onclick=startPractice;
function practice(type,data){
 const me=point(),now=clock(),target=state.players.find(p=>p.id===data.target);
 if(type==='vent'&&map.vents[data.choice]&&!state.me.ventTrip){
   const to=map.vents[data.choice],practiceState=state;
   const ventTrip={at:now,to,arrived:false};
   me.ventMotion=ventTrip;state.me.ventTrip=ventTrip;
   setTimeout(()=>{
     if(state!==practiceState||state.me.ventTrip!==ventTrip)return;
     Object.assign(me,{x:to.x,z:to.z});ventTrip.arrived=true;
   },2440);
   setTimeout(()=>{
     if(state!==practiceState||state.me.ventTrip!==ventTrip)return;
     delete me.ventMotion;delete state.me.ventTrip;render();
   },3070);
 }
 if(type==='jump'&&me.alive&&now-(me.jumpAt||0)>=jumpDuration+160)me.jumpAt=now;
 if(type==='nearbyChat')state.nearbyChat=[{id:me.id,text:data.text,until:now+5000}];
 if(type==='chat'&&state.phase==='talk'&&now-(state.chatAt||0)>=8000){
   state.messages.push({name:me.name,text:data.text});state.chatAt=now;
 }
 if(type==='skipTalk')state.phase='vote';
 if(type==='emote'&&now-(me.emote||0)>=3000)me.emote=now;
 if(type==='cloak'&&state.phase==='play'&&me.alive&&state.me.role==='impostor'&&(state.me.cd.cloak||0)<=now){
   state.me.cloakUntil=me.cloakUntil=now+cloakDuration;state.me.cd.cloak=now+cloakCooldown;
 }
 if(type==='kill'&&target?.alive&&target.id!==me.id){
   if(state.me.used||(state.me.cd.kill||0)>now)return;
   target.alive=false;target.body=true;state.me.cd.kill=now+15000;
   if(state.me.role==='killer')state.me.used=true;
   target.death={kind:state.me.role==='killer'?'energy':'knife',at:now};
   cut={attacker:me.id,target:target.id,...target.death};tone();
 }
 if(type==='scan'&&target&&!state.me.used){state.me.used=true;notify(target.name+'の役職はエージェントです');}
 if(type==='dark'&&(state.me.cd.dark||0)<=now){state.blackout=now+(stageAt(state.stage).sabotage||5000);state.me.cd.dark=now+80000;}
 if(type==='banana'&&(state.me.cd.banana||0)<=now){state.banana=now+10000;state.me.cd.banana=now+90000;}
 if(type==='meeting'){
   state.phase='report';state.phaseAt=now;state.report={name:me.name,id:me.id};
   state.players.forEach((p,i)=>p.seat=i*3);
   setTimeout(()=>{
     if(!free||state.phase!=='report')return;
     yaw=roomSeat(0).angle;pitch=0;
     state.phase='talk';state.phaseAt=clock();state.until=clock()+40000;state.eligible=1;state.messages=[];render();
   },3500);
 }
 if(type==='escape'){
   state.phase='evacLaunch';state.phaseAt=now;state.until=now+departureTime;
   state.escapeBy={id:me.id,name:me.name};
 }
 if(type==='task'){
   const t=map.tasks[data.task],progress=state.tasks[data.task];
   if(t.type!=='terminal'){physicalTask(t,progress,me);render();return;}
   challenge={task:data.task,name:t.name,...terminalChallenge(t.room,t.step,n=>Math.floor(Math.random()*n)),progress:0};
   keys.clear();modeKey='';
 }
 if(type==='taskKey'&&challenge){
   if(data.key===challenge.answers[challenge.progress])challenge.progress++;
   else challenge.progress=0;
   if(challenge.progress===challenge.answers.length){
     if(state.me.role!=='impostor')state.tasks[challenge.task].done=true;
     challenge=null;notify('操作完了');
   }
 }
 render();
}

let requested=new URLSearchParams(location.search).get('room');

try{credentials=JSON.parse(sessionStorage.getItem('shift-session'));field.value=localStorage.getItem('shift-name')||'';}catch{}
function node(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el;}
function button(txt,fn,cls='secondary'){const el=node('button',txt,cls);el.type='button';el.onclick=fn;return el;}
function option(sel,value,text){const o=node('option',text);o.value=value;sel.append(o);}
const suitField=$('suit');
const selectedSuit=()=>suitIndex(Number(suitField.value));

const availableSuits=new Set();
let preview,previewLoad;
function updatePreview(){if($('skinPicker').open)preview?.show(selectedSuit());}
function restoreSuit(){
 const stored=suitIndex(Number(localStorage.getItem('shift-suit')));
 suitField.value=String(availableSuits.has(stored)?stored:0);
}
function registerSuit(id){
 const suit=suits[id];
 if(!suit||availableSuits.has(id))return;
 availableSuits.add(id);option(suitField,id,suit.name);
 {
   const card=button(suit.name,()=>{suitField.value=String(id);suitField.dispatchEvent(new Event('change'));});
   card.dataset.suit=id;
   const portrait=document.createElement('img');
   portrait.src=suit.variant?'/portraits/'+id+'.png':'/avatar-assets/'+(suit.asset||'original-'+id)+'.png';portrait.alt='';portrait.loading='lazy';
   card.prepend(portrait);$('avatarCards').append(card);
 }
}
suits.forEach((suit,i)=>{if(!suit.asset)registerSuit(i);});
fetch('/avatar-options').then(r=>r.json()).then(ids=>{
 ids.forEach(registerSuit);restoreSuit();markSuit();
}).catch(()=>{});
function markSuit(){
 $('previewSuitName').textContent=suits[suitIndex(Number($('suit').value))].name;
 updatePreview();
 for(const card of $('avatarCards').children)card.setAttribute('aria-pressed',String(card.dataset.suit===suitField.value));
}
$('freeStart').parentElement.append(qualityPicker());
const partyQuality=qualityPicker();
partyQuality.id='partyQuality';
$('waitingBar').insertBefore(partyQuality,$('lobbyReady'));
$('modeSwitch').onclick=()=>$('modeList').showModal();
const chatForm=$('nearbyChatForm'), chatInput=$('nearbyMessage');
function canChatNearby(){
 return (state?.phase==='lobby'||state?.phase==='play'&&!revealing())&&!admin.open&&!modal&&!challenge;
}
function toggleNearbyChat(open){
 if(open&&!canChatNearby())return;
 chatForm.hidden=!open;
 if(open){
   keys.clear();clearPad();
   if(document.pointerLockElement)document.exitPointerLock();
   chatInput.focus({preventScroll:true});
 }
 else chatInput.blur();
}
chatForm.onsubmit=e=>{
 e.preventDefault();
 if(canChatNearby()&&chatInput.value.trim())act('nearbyChat',{text:chatInput.value});
 chatInput.value='';toggleNearbyChat(false);
};
chatInput.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();toggleNearbyChat(false);}};
$('closeNearbyChat').onclick=()=>toggleNearbyChat(false);

try{restoreSuit();}catch{}
suitField.onchange=()=>{markSuit();try{localStorage.setItem('shift-suit',String(selectedSuit()));}catch{}if(state?.phase==='lobby'&&!free)partyMenu.profile(false);};
function notify(text){
 clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;
 toastTimer=setTimeout(()=>$('toast').hidden=true,3400);
}
function enter(data,done){
 $('frontError').textContent='';
 if(!socket.connected){$('frontError').textContent='サーバーに接続中です';return;}
 socket.timeout(5000).emit('enter',{name:field.value,suit:selectedSuit(),...data},(err,msg)=>{
   if(err||msg)$('frontError').textContent=msg||'接続がタイムアウトしました';
   done?.(err||msg);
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
 loadScene();
 if(!state&&!free)$('frontError').textContent='';
 resetMovementPrediction();
 $('connection').textContent='オンライン';$('connection').parentElement.classList.remove('off');
 if(free)return;
 if(credentials&&(!requested||requested.toUpperCase()===credentials.code)){
   enter({mode:'resume',...credentials},error=>{
     if(error){forget();state=null;render();}
     partyMenu.profile(false);
   });
 }else if(requested&&field.value.trim()){
   enter({mode:'join',code:requested},error=>{if(!error){requested=null;partyMenu.profile(false);}});
 }else partyMenu.profile(false);
});
socket.on('connect_error',()=>{
 if(!state&&!free)$('frontError').textContent='接続できませんでした。再試行中です。';
});
socket.on('disconnect',()=>{
 voice.sync(null);
 $('connection').textContent='再接続中';$('connection').parentElement.classList.add('off');if(state)notify('接続が切れました。再接続中…');
});

socket.on('joined',value=>{
 credentials=value;admin.sync();
 try{sessionStorage.setItem('shift-session',JSON.stringify(value));if(field.value.trim())localStorage.setItem('shift-name',field.value.trim());}catch{}
 $('lobbyError').textContent='';
});
let nextHudPaint=0,needsHudPaint=false;
socket.on('state',value=>{
 if(free||!credentials||credentials.code!==value.code)return;
 const oldPhase=state?.phase;
 const changed=value.phase!==oldPhase||state?.code!==value.code,previousSelf=point();
 state=value;partyMenu.update();admin.setRoles(value.admin?.roles||[],value.admin?.nextImpostor===true);offset=value.now-Date.now();voice.sync(state);
 if(value.phase==='play'||value.phase==='lobby')setStage(value.stage);
 const currentSelf=point();
 if(!changed&&previousSelf&&currentSelf&&insideRefuge(previousSelf.x,previousSelf.z)!==insideRefuge(currentSelf.x,currentSelf.z)){yaw=currentSelf.angle;pitch=0;resetMovementPrediction();}
 if((value.phase==='play'&&(!oldPhase||oldPhase==='arrival'))||(value.phase==='lobby'&&changed)){yaw=value.players.find(p=>p.id===value.me.id)?.angle??Math.PI;pitch=0;}
 if(changed&&value.phase==='talk'){yaw=roomSeat(value.players.find(p=>p.id===value.me.id)?.seat??0).angle;pitch=0;}
 if(changed){emoteArm=0;challenge=null;modal='';resetMovementPrediction();modeKey='';messageCount=-1;render();}
 else needsHudPaint=true;
});
socket.on('notice',notify);
socket.on('ventSound',()=>tone('sabotage'));
socket.on('challenge',value=>{challenge={...value,progress:0};modeKey='';render();});
socket.on('taskStatus',value=>{
 if(!challenge)return;
 if(value.done){challenge=null;modeKey='';notify(value.text);}else challenge.progress=value.progress;
 render();
});
const stepSounds=new Map();
socket.on('footstep',({surface,gain,pan})=>{
 if(!audio||audio.state!=='running'||state?.phase!=='play'||gain<.015)return;
 if(!stepSounds.has(surface)){
   const length=Math.floor(audio.sampleRate*.13),buffer=audio.createBuffer(1,length,audio.sampleRate);
   const band=surface==='snow'?.25:surface==='deck'?.12:.56,data=buffer.getChannelData(0);
   let smoothed=0;
   for(let i=0;i<length;i++){
     smoothed+=(Math.random()*2-1-smoothed)*band;
     data[i]=Math.exp(-7*i/length)*(smoothed*.8+Math.sin(i*.017)*(surface==='metal'?.25:.48));
   }
   stepSounds.set(surface,buffer);
 }
 const source=audio.createBufferSource(),volume=audio.createGain(),panner=audio.createStereoPanner();
 source.buffer=stepSounds.get(surface);volume.gain.value=gain*.31;panner.pan.value=pan;
 source.connect(volume).connect(panner).connect(audio.destination);source.start();
});
document.addEventListener('pointerdown',()=>{
 try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}
},{once:true});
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
   if(value.kind==='counter'){keys.clear();clearPad();challenge=null;return;}
   tone();
   const fx=$('effects');fx.classList.remove('hurt');void fx.offsetWidth;fx.classList.add('hurt');
 }
});
function forget(){credentials=null;try{sessionStorage.removeItem('shift-session');}catch{}}
function leave(){
 if(free){
   free=false;state=null;challenge=null;modal='';keys.clear();clearPad();setTouchSprint(false);render();
   if(socket.connected&&credentials)enter({mode:'resume',...credentials},error=>{if(error){forget();partyMenu.profile(false);}});
   return;
 }
 if(!socket.connected){notify('再接続中です');return;}
 socket.timeout(5000).emit('leave',credentials,(err,msg)=>{
   if(err||msg)notify(msg||'退出がタイムアウトしました');
 });
}
function returnToTitle(){
 voice.sync(null);voice.mute();
 forget();state=null;challenge=null;modal='';keys.clear();clearPad();lookPointer=null;setTouchSprint(false);
 history.replaceState(null,'',location.pathname);partyMenu.update();render();
}
socket.on('kicked',({code})=>{
 if(credentials?.code!==code)return;
 fpsFrame.hidden=true;fpsFrame.removeAttribute('src');syncLobbyMusic();
 returnToTitle();partyMenu.notify('パーティーから退出しました');
});
function chooseKick(player){
 kickTarget=player;
 modal='confirmKick';render();
}
let kickTarget;

const partyMenu=createPartyMenu(socket,{
 getState:()=>state,field,selectedSuit,
 leave:()=>leave(),kick:id=>act('kick',{target:id}),transfer:id=>act('leaderTransfer',{member:id})
});
$('create').onsubmit=e=>{
 e.preventDefault();
 if(requested&&field.value.trim()){
   enter({mode:'join',code:requested},error=>{if(!error){requested=null;partyMenu.profile(false);}});
 }else partyMenu.profile();
};
$('hostImp').onchange=()=>act('settings',{impostors:Number($('hostImp').value)});
$('skinOpen').onclick=$('lobbySkin').onclick=()=>{
 $('skinPicker').showModal();
 previewLoad??=import('./suit-preview.mjs').then(({suitPreview})=>{preview=suitPreview($('suitPreview'));updatePreview();}).catch(()=>{$('suitPreview').hidden=true;});
 updatePreview();
};
const fpsTeamPicker=$('fpsTeamPicker');
function requestFpsSeat(team){
 socket.timeout(4000).emit('act',{type:'fpsLate',team},(error,message)=>{
   if(error||message){$('fpsLateError').textContent=message||'参加できませんでした';refreshFpsOptions(false);}
   else if(fpsTeamPicker.open)fpsTeamPicker.close();
 });
}
function refreshFpsOptions(auto=true){
 socket.timeout(4000).emit('act',{type:'fpsOptions'},(error,counts)=>{
   if(error||!counts||typeof counts!=='object'){$('lobbyError').textContent='対戦の空き状況を確認できません';return;}
   if(counts.A>=5&&counts.B>=5&&auto){requestFpsSeat('watch');return;}
   for(const team of ['A','B']){
     const btn=$('fpsLate'+team);btn.disabled=counts[team]>=5;
     btn.textContent=team+'チーム　'+counts[team]+'/5';
     btn.onclick=()=>requestFpsSeat(team);
   }
   if(!fpsTeamPicker.open)fpsTeamPicker.showModal();
 });
}
function readyOrStart(){
 if(state?.phase!=='lobby')return;
 $('lobbyError').textContent='';
 if(state.mode==='fps'&&state.fpsActive){$('fpsLateError').textContent='';refreshFpsOptions();return;}
 act(state.spectator?'spectate':['fps','ski','duel','cups','oxo','arm','frontier'].includes(state.mode)?'ready':state.host===state.me.id?'start':'ready');
}
const fpsFrame=$('fpsFrame');
const lobbyMusicButton=$('lobbyMusic'),lobbyMusic=new Audio('/audio/lobby.mp3');
lobbyMusic.loop=true;lobbyMusic.preload='none';lobbyMusic.volume=.135;
let musicEnabled=localStorage.getItem('shift-lobby-music')!=='off',musicUnlocked=false;
function syncLobbyMusic(){
 const lobby=(!state||state.phase==='lobby')&&fpsFrame.hidden;
 lobbyMusicButton.hidden=!lobby;
 lobbyMusicButton.setAttribute('aria-pressed',String(musicEnabled));
 lobbyMusicButton.textContent=musicEnabled?'BGM オン':'BGM オフ';
 if(!lobby||document.hidden||!musicEnabled){lobbyMusic.pause();return;}
 if(musicUnlocked&&lobbyMusic.paused)lobbyMusic.play().catch(()=>{musicUnlocked=false;});
}
function unlockLobbyMusic(event){
 if(!event.isTrusted||lobbyMusicButton.contains(event.target))return;
 if(!musicUnlocked){musicUnlocked=true;syncLobbyMusic();}
}
document.addEventListener('pointerup',unlockLobbyMusic);
document.addEventListener('keydown',unlockLobbyMusic);
document.addEventListener('visibilitychange',syncLobbyMusic);
lobbyMusicButton.onclick=()=>{
 musicUnlocked=true;musicEnabled=!musicEnabled;
 localStorage.setItem('shift-lobby-music',musicEnabled?'on':'off');syncLobbyMusic();
};
syncLobbyMusic();
let requestedMode=new URLSearchParams(location.search).get('mode')==='fps'?'fps':null;
function launchMode(path,title,seat){
 partyMenu.close();keys.clear();clearPad();document.exitPointerLock?.();
 if(!fpsFrame.hidden)return;
 voice.mute();fpsFrame.title=title;fpsFrame.hidden=false;syncLobbyMusic();
 const {match,access,ghost}=seat??{};
 fpsFrame.src=seat?path+'#'+new URLSearchParams({match,access,...(ghost?{ghost}:{})}):path;
 if(path==='/ski/'||path==='/frontier/')fpsFrame.focus();
}
socket.on('frontierLaunch',()=>launchMode('/frontier/','フロンティア建築'));
socket.on('islandLaunch',seat=>launchMode('/duel/','デュエル',seat));
socket.on('tableLaunch',seat=>launchMode(seat.type==='arm'?'/arm/':'/table/',{arm:'腕相撲',cups:'カップゲーム',oxo:'○×ゲーム'}[seat.type],seat));
socket.on('fpsLaunch',seat=>launchMode('/fps/','FPSチーム戦',seat));
socket.on('whoLaunch',seat=>launchMode('/who/','Who I AM',seat));
$('skiRank').onclick=()=>openRanking($('skiLobbyRanking'),$('skiLobbyRecords'),$('skiLobbyRankStatus'),record=>act('skiChallenge',{record}));
$('skiLobbyRankClose').onclick=()=>$('skiLobbyRanking').close();
socket.on('skiLaunch',seat=>{if($('skiLobbyRanking').open)$('skiLobbyRanking').close();launchMode('/ski/','スキージャンプ',seat);});
addEventListener('message',event=>{
 if(event.origin!==location.origin||event.source!==fpsFrame.contentWindow)return;
 if(event.data?.type==='ski-admin'&&!fpsFrame.hidden&&new URL(fpsFrame.src).pathname==='/ski/'){
   admin.show('スキージャンプの飛距離・得点・ランキングはこのパネルでは変更できません。');
   return;
 }
 if(!['who-return','fps-return','ski-return','duel-return','table-return','frontier-return'].includes(event.data?.type))return;
 fpsFrame.hidden=true;fpsFrame.removeAttribute('src');syncLobbyMusic();
 if(event.data.type==='ski-return'){
   if(event.data.record)socket.emit('act',{type:'skiReturn'},()=>act('skiChallenge',{record:event.data.record}));
   else act('skiReturn');
 }
 if(event.data.type==='duel-return')act('duelReturn');
 if(event.data.type==='table-return')act('tableReturn');
 if(event.data.type==='fps-return'){scene?.quality(localStorage.getItem('shift-quality'));act('fpsReturn');}
});
$('lobbyMode').onchange=()=>act('mode',{mode:$('lobbyMode').value});
$('fpsTraining').onclick=()=>act('fpsTraining');
$('fpsMap').replaceChildren(...arenaNames.map((name,index)=>new Option(name,index)));
function showFpsMapPreview(index){
 const preview=$('fpsMapPreview');
 if(!arenaNames[index])return;
 const src='/fps/maps/'+index+'.webp';
 if(preview.getAttribute('src')!==src)preview.src=src;
 preview.alt=arenaNames[index]+'のコンセプト画像';
}
$('fpsMap').onchange=()=>{
 const map=Number($('fpsMap').value);
 showFpsMapPreview(map);
 act('fpsMap',{map});
};
$('lobbyModeCard').onclick=()=>$('modeList').showModal();
for(const card of document.querySelectorAll('[data-mode]'))card.onclick=()=>{
 if(state?.phase==='lobby')act('mode',{mode:card.dataset.mode});
 else if(!state){requestedMode=card.dataset.mode;field.focus();}
 $('modeList').close();
};
function renderLobby(){
 const host=state.host===state.me.id,me=state.players.find(p=>p.id===state.me.id);
 if(requestedMode&&host){const mode=requestedMode;requestedMode=null;act('mode',{mode});}
 $('lobbyMode').value=state.mode||'shift';
 $('skiRank').hidden=state.mode!=='ski';
 $('lobbyMode').disabled=!host||state.spectator;
 $('lobbyModeCard').disabled=!host||state.spectator||state.duelActive||state.tableActive;
 const mode=$('modeList').querySelector('[data-mode="'+$('lobbyMode').value+'"]');
 if(mode){
   const image=$('currentModeImage');
   const src=mode.querySelector('img').getAttribute('src');
   if(image.getAttribute('src')!==src)image.src=src;
   $('currentModeName').textContent=mode.querySelector('span').textContent;
 }
 for(const card of document.querySelectorAll('[data-mode]')){card.disabled=!host||state.spectator;card.setAttribute('aria-pressed',String(card.dataset.mode===state.mode));}
 $('hostSettings').hidden=state.mode!=='shift';
 $('fpsMapField').hidden=state.mode!=='fps';
 $('fpsTraining').hidden=state.mode!=='fps'||state.fpsActive;
 $('fpsMap').disabled=!host||state.fpsActive;
 $('fpsMap').value=String(state.fpsMap);
 if(state.mode==='fps')showFpsMapPreview(state.fpsMap);
 partyQuality.querySelector('select').value=localStorage.getItem('shift-quality')||(matchMedia('(pointer: coarse)').matches?'low':'medium');
 $('hostImp').disabled=!host||state.spectator;
 $('hostSettings').classList.toggle('read-only',!host||state.spectator);
 $('hostImp').value=state.impostors;
 $('lobbyReady').textContent=state.mode==='fps'&&state.fpsActive?'対戦に参加／観戦':state.spectator?'観戦':me?.ready?'準備を取り消す':'準備OK';
 $('waitingName').textContent='パーティー　'+state.players.length+'/'+maxPlayers;
}
function point(){
 const player=state?.players.find(p=>p.id===state.me.id);
 return player?.ghost?{...player,...player.ghost}:player;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function near(a,b,r){return !!b&&distance(a,b)<r&&map.visible(a,b);}
function available(){
 const me=point(),now=clock();
 if(!me||state.phase!=='play')return null;
 if(state.me.ventTrip)return null;
 if(!me.alive||state.blackout>now&&state.me.role!=='impostor')return null;
 const body=state.players.find(p=>p.body&&near(me,p,2.8));
 if((body||distance(me,{x:0,z:0})<2.6)&&state.meetingLockedUntil>now)return {label:`会議解禁まで ${Math.ceil((state.meetingLockedUntil-now)/1000)}秒`};
 if(body)return {type:'meeting',target:body.id,label:`E　${body.name}の死体を通報`};
 if(state.me.role==='impostor'&&map.vents.some(v=>near(me,v,2.5)))return {type:'openVent',label:'E　ダクト出口を選ぶ'};
 if(state.gateOpen){
   if(state.me.role!=='impostor'&&near(me,launchButton,1.85))return {type:'escape',label:'E　発進ボタンを押す'};
   if(near(me,map.exit,2.9))return {label:'ゲートを通る'};
 }
 if(distance(me,{x:0,z:0})<2.6)return state.meeting>now?{label:`緊急会議まで ${Math.ceil((state.meeting-now)/1000)}秒`}:{type:'meeting',label:'E　緊急会議'};
 const i=map.tasks.findIndex((t,i)=>{
   const p=state.tasks[i];
   return p&&!p.done&&(!p.carrier||p.carrier===me.id)&&near(me,taskTarget(t,p),taskInteractionRange);
 });
 if(i>=0){
   const t=map.tasks[i],p=state.tasks[i];
   const label=t.type==='carry'?(p.step?'所定の位置に置く':'持ち上げる'):t.type==='valve'?`バルブを開く（${p.step+1}/3）`:t.name;
   return {type:'task',task:i,label:'E　'+label};
 }
 return null;
}
function activity(){
 const me=point();if(!me||state.phase!=='play'||modal||challenge||overlay.hidden===false)return;
 const action=available();
 if(action?.type==='openVent'){modal='vent';render();return;}
 if(action?.type){const {type,...data}=action;act(type,data);}
}
function tryKill(){
 const me=point();
 if(!me?.alive||state.phase!=='play'||modal||challenge||!overlay.hidden)return;
 if(!['killer','impostor'].includes(state.me.role)||(state.me.role==='killer'&&state.me.used))return;
 const target=state.players.filter(p=>p.id!==me.id&&p.alive&&!p.ally&&near(me,p,2.25)&&map.clearAttack(me,p)&&(Math.sin(yaw)*(p.x-me.x)+Math.cos(yaw)*(p.z-me.z))/Math.max(.1,distance(me,p))>.53).sort((a,b)=>distance(me,a)-distance(me,b))[0];
 if(target)act('kill',{target:target.id});else notify('相手に近づいてください');
}
const canvasArea=$('world');
document.addEventListener('contextmenu',event=>{
 if((touch||event.pointerType==='touch')&&(state||event.target.closest('button'))&&!event.target.closest('input,textarea,select,[contenteditable]'))event.preventDefault();
});
const revealing=()=>state?.phase==='play'&&state.introUntil>clock();
const movingPhase=()=>state?.phase==='play'||waitingPhase(state?.phase);
const meetingPhase=()=>['talk','vote','result'].includes(state?.phase);
const canLook=()=>!admin.open&&(movingPhase()||meetingPhase())&&!revealing()&&(!modal||modal==='exploreVote')&&!challenge&&chatForm.hidden;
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
 if(e.code==='Escape'&&!e.repeat&&!admin.open&&!$('skinPicker').open&&(!state||state.phase==='lobby')){
   if(!chatForm.hidden){toggleNearbyChat(false);return;}
   e.preventDefault();partyMenu.toggle();return;
 }
 if(e.target.matches?.('input,select,textarea,[contenteditable]')||!state||admin.open||e.isComposing||partyMenu.open)return;
 if(e.code==='KeyH'&&state.phase==='play'&&!revealing()&&!e.repeat){e.preventDefault();toggleRole();return;}
 const chatKey=e.code==='KeyY'||e.key?.toLowerCase()==='y';
 if(chatKey){
   e.preventDefault();
   if(e.repeat)return;
   if(state.phase==='talk'&&point()?.alive){modal=modal==='speak'?'':'speak';render();return;}
   if((state.phase==='lobby'||state.phase==='play')&&!revealing()&&!challenge){
     modal='';render();toggleNearbyChat(chatForm.hidden);
   }else notify('この場面ではチャットを開けません');
   return;
 }
 if(e.repeat&&['Digit6','Digit7','KeyF','KeyN','Escape','KeyL'].includes(e.code))return;
 if(e.code==='Digit7')emoteArm=performance.now()+1100;
 if(e.code==='Digit6'&&emoteArm>performance.now()){emoteArm=0;act('emote');}
 if(meetingPhase()){
   if(e.code==='KeyQ'&&!e.repeat)openScan();
   if(e.code==='KeyF'&&state.phase==='talk'&&point()?.alive){modal=modal==='speak'?'':'speak';render();}
   if(e.code==='Escape'&&modal){modal='';render();}
   return;
 }
 if(!chatForm.hidden)return;

 if(motion.includes(e.code)){
   if(movingPhase())e.preventDefault();
   keys.add(e.code);return;
 }
 if(!movingPhase())return;
 if(state.phase==='mapVote'&&e.code==='Escape'){document.exitPointerLock?.();modal=modal==='exploreVote'?'':'exploreVote';render();return;}
 if(state.phase==='mapVote'&&modal!=='exploreVote')return;
 if(e.code==='KeyN'&&state.phase==='play'){mapFloor=null;modal=modal==='map'?'':'map';render();return;}
 if(e.code==='Escape'){openMenu();return;}
 if(e.code==='KeyR'){toggleView();return;}
 if(e.code==='Space'){e.preventDefault();if(!e.repeat&&!modal&&!challenge&&!revealing())act('jump');return;}
 if(state.phase!=='play')return;
 if(e.code==='KeyE'&&!e.repeat)activity();
 if(e.code==='KeyK'&&!e.repeat)tryKill();
 if(!point()?.alive||modal||challenge)return;
 if(state.me.role==='impostor'&&e.code==='KeyC'&&!e.repeat)act('cloak');
 if(state.me.role==='impostor'&&e.code==='KeyT'){act('dark');tone('sabotage');}
 if(state.me.role==='impostor'&&e.code==='KeyF'){act('banana');tone('sabotage');}
 if(e.code==='KeyQ')openScan();
});
addEventListener('keyup',e=>keys.delete(e.code));
function openMenu(){
 if(!movingPhase())return;
 if(state.phase==='mapVote'){document.exitPointerLock?.();modal='';render();return;}

 if(challenge){challenge=null;act('cancelTask');}else modal=modal?'':'pause';
 keys.clear();clearPad();modeKey='';render();
}
function openScan(){
 if(['play','talk','vote'].includes(state.phase)&&point()?.alive&&state.me.role==='seer'&&!state.me.used&&state.banana<=clock()&&state.blackout<=clock()){
   modal='scan';keys.clear();clearPad();render();
 }
}
// Touch Pointer Events still arrive while another finger holds the joystick.
function tapControl(id,action){
 const button=$(id);
 let active=null,handledAt=-Infinity;
 button.addEventListener('pointerdown',event=>{
   if(event.pointerType!=='touch'||button.disabled||active!==null)return;
   event.preventDefault();active=event.pointerId;button.setPointerCapture(active);
 });
 button.addEventListener('pointerup',event=>{
   if(event.pointerId!==active)return;
   active=null;handledAt=performance.now();
   if(button.contains(document.elementFromPoint(event.clientX,event.clientY))&&!button.disabled)action();
 });
 for(const type of ['pointercancel','lostpointercapture']){
   button.addEventListener(type,event=>{if(event.pointerId===active)active=null;});
 }
 button.onclick=event=>{
   if(event.pointerType==='touch'||(event.detail&&performance.now()-handledAt<400))return;
   action();
 };
}
function setTouchSprint(enabled){
 touchSprint=enabled;
 const button=$('touchSprint');
 button.setAttribute('aria-pressed',String(enabled));
 button.textContent=enabled?'ダッシュ中':'ダッシュ';
}
tapControl('touchMenu',openMenu);
tapControl('touchJump',()=>{if(chatForm.hidden&&!revealing())act('jump');});
tapControl('touchChat',()=>toggleNearbyChat(chatForm.hidden));
tapControl('touchKill',tryKill);
tapControl('touchDark',()=>act('dark'));
tapControl('touchCloak',()=>act('cloak'));
tapControl('touchEmote',()=>act('emote'));
tapControl('touchBanana',()=>act('banana'));
tapControl('touchScan',openScan);
tapControl('touchUse',activity);
tapControl('touchView',toggleView);
tapControl('touchSprint',()=>setTouchSprint(!touchSprint));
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
function movementInput(turnCamera=false){
 if(state?.me.ventTrip||!movingPhase()||revealing()||!point()||(!free&&!socket.connected))return null;
 let x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+pad.x;
 let z=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'))+pad.z;
 if(admin.open||$('voiceSettings').open||$('skinPicker').open||partyMenu.open||!chatForm.hidden||(modal&&modal!=='exploreVote')||(state.phase==='mapVote'&&modal!=='exploreVote')||challenge||((cut?.attacker===state.me.id||cut?.target===state.me.id)&&clock()-cut.at<(cut.kind==='counter'?counterDuration:2240)))x=z=0;
 else if(turnCamera)yaw+=(Number(keys.has('ArrowLeft'))-Number(keys.has('ArrowRight')))*.085;
 const scale=Math.max(1,Math.hypot(x,z)), cos=Math.cos(yaw),sin=Math.sin(yaw);
 const sprint=z<=0&&(keys.has('ShiftLeft')||keys.has('ShiftRight')||(touch&&touchSprint));
 return {type:'move',x:(-x*cos-z*sin)/scale,z:(x*sin-z*cos)/scale,angle:yaw,sprint};
}
let moveSequence=0,lastMove=null;
const pendingMoves=[];
function resetMovementPrediction(){
 localView=null;lastMove=null;pendingMoves.length=0;
}
setInterval(()=>{
 const move=movementInput(true);if(!move){lastMove=null;return;}
 const me=point(),now=performance.now();
 if(!free){
   const active=Math.hypot(move.x,move.z)>.008;
   const previousActive=lastMove&&Math.hypot(lastMove.x,lastMove.z)>.008;
   const changed=!lastMove||active!==previousActive||lastMove.sprint!==move.sprint||Math.hypot(lastMove.x-move.x,lastMove.z-move.z)>.28;
   if(!changed&&!active&&now-lastMove.at<180)return;
   const packet={...move,seq:++moveSequence};
   (changed?socket:socket.volatile).emit('act',packet);
   lastMove={...packet,at:now};pendingMoves.push(lastMove);
   if(pendingMoves.length>18)pendingMoves.shift();
   return;
 }
 const speed=movementSpeed(move.sprint,!me.alive)*movementSendInterval/1000;
 const dx=move.x*speed,dz=move.z*speed;
 me.sprinting=move.sprint;me.backward=move.x*Math.sin(yaw)+move.z*Math.cos(yaw)<-.05;
 me.moving=!!(dx||dz);
 me.angle=yaw;
 map.movePlayer(me,dx,dz);
 if(state.gateOpen&&crossGate(me,map.exit,clock(),map.canOccupy)){yaw=me.angle;pitch=0;}
 needsHudPaint=true;
},movementSendInterval);
const mapImages=new Map();
function mapImage(level){
 const cacheKey=activeStage+'/'+level;
 if(mapImages.has(cacheKey))return mapImages.get(cacheKey);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=240;
 const ctx=canvas.getContext('2d'),scale=2.38,origin=level*lowerOffset;
 const stage=stageAt(activeStage);
 for(const c of stage.deckCells){
   if(c.level!==level)continue;
   ctx.fillStyle=stage.isHub(c.x,c.z)?'#ae9d87':c.room>=0?level?'#66817e':'#9d8f7d':level?'#365d68':'#51616a';
   ctx.fillRect(120+(c.i*gridSize-origin)*scale,120+c.j*gridSize*scale,gridSize*scale+.18,gridSize*scale+.18);
 }
 mapImages.set(cacheKey,canvas);return canvas;
}
function drawAllies(ctx,w,project){
 if(state.me.role!=='impostor')return;
 for(const p of state.players){
   if(!p.ally||!p.alive||p.online===false||p.id===state.me.id)continue;
   const point=project(p);if(!point)continue;
   const [x,z]=point,r=w>240?6:4;
   ctx.fillStyle='#ff687b';ctx.strokeStyle='#571625';ctx.lineWidth=1.4;
   ctx.beginPath();ctx.moveTo(x,z-r);ctx.lineTo(x+r,z);ctx.lineTo(x,z+r);ctx.lineTo(x-r,z);ctx.closePath();ctx.fill();ctx.stroke();
   if(w>240){ctx.fillStyle='#ffc4cd';ctx.font='bold 11px sans-serif';ctx.textAlign='left';ctx.fillText(p.name,x+9,z+4);}
 }
}
let mapFloor=null;
function drawMap(me,canvas=$('minimap')){
 const selected=canvas.id==='largeMap'?mapFloor:null;
 const currentFloor=insideRefuge(me.x,me.z)?2:deckOf(me.x),floor=selected??currentFloor;
 if(floor===2){
   const ctx=canvas.getContext('2d'),w=canvas.width,scale=w/29,x=n=>w*.5+(n-225)*scale,z=n=>w*.5+n*scale;
   ctx.clearRect(0,0,w,w);ctx.fillStyle='#537379';ctx.fillRect(x(218.4),z(-10.9),13.2*scale,22.8*scale);
   ctx.fillStyle='#ffcb75';ctx.fillRect(x(launchButton.x)-3,z(launchButton.z)-3,6,6);
   if(currentFloor===2){ctx.fillStyle='#fff';ctx.fillRect(x(me.x)-2,z(me.z)-2,4,4);}
   drawAllies(ctx,w,p=>insideRefuge(p.x,p.z)?[x(p.x),z(p.z)]:null);
   if(w<=240)$('position').textContent='ゲート先 · 脱出デッキ';return;
 }
 const level=floor,origin=level*lowerOffset;
 const ctx=canvas.getContext('2d'),w=canvas.width,scale=w*2.38/240,to=n=>w/2+n*scale;
 ctx.clearRect(0,0,w,w);ctx.drawImage(mapImage(level),0,0,w,w);
 function mark(p,c,size){
   if(deckOf(p.x)!==level)return;
   ctx.fillStyle=c;ctx.fillRect(to(p.x-origin)-size/2,to(p.z)-size/2,size,size);
 }
 for(const [i,t] of map.tasks.entries()){
   const p=state.tasks[i];if(p&&!p.done&&(!p.carrier||p.carrier===me.id))mark(taskTarget(t,p),'#ffcf6e',w>240?6:3);
 }
 if(state.gateOpen)mark(map.exit,'#ffc46b',w>240?12:7);
 if(state.me.role==='impostor')for(const v of map.vents)mark(v,'#e38dff',w>240?7:4);
 const stage=stageAt(activeStage);
 for(const stair of stage.stairs){
   if(stair.level!==level)continue;
   mark(stair,'#8af0ec',w>240?8:5);
   if(w>240){
     ctx.fillStyle='#acfff8';ctx.font='11px sans-serif';ctx.fillText(stair.name,to(stair.x-origin)+7,to(stair.z)+3);
   }
 }
 drawAllies(ctx,w,p=>!insideRefuge(p.x,p.z)&&deckOf(p.x)===level?[to(p.x-origin),to(p.z)]:null);
 if(currentFloor===level){ctx.save();ctx.translate(to(me.x-origin),to(me.z));ctx.rotate(-yaw);ctx.fillStyle='white';
 ctx.beginPath();ctx.moveTo(0,6);ctx.lineTo(-4,-4);ctx.lineTo(4,-4);ctx.fill();ctx.restore();}
 if(w>240){
   ctx.fillStyle='#f1eee7';ctx.font='11px sans-serif';ctx.textAlign='center';
   for(const r of map.rooms)if(r.level===level)ctx.fillText(r.name,to(r.x-origin),to(r.z)-10);
 }
 const room=map.rooms[stage.roomAt(me.x,me.z)];
 if(w<=240)$('position').textContent=(level?'下層':'上層')+' · '+(room?.name||(stage.isHub(me.x,me.z)?'中央ホール':'連絡通路'));
}
function renderHud(){
 const me=point(),now=clock(),role=state.me.role,isImpostor=role==='impostor';
 const blackout=state.phase==='play'&&state.blackout>now&&!isImpostor&&(me.alive||(cut?.target===me.id&&now-cut.at<2400));
 $('blackout').hidden=true;
 if(blackout&&(challenge||modal==='scan')){challenge=null;modal='';modeKey='';}
 const totalTasks=state.tasks.length,done=state.tasks.filter(t=>t.done).length;
 const ability=[];
 function cd(key,name,field){const rem=Math.ceil(((state.me.cd?.[field]||0)-now)/1000);ability.push([key,rem>0?`${name} ${rem}秒`:name]);}
 if(me.alive&&isImpostor){cd('左クリック','キル','kill');cd('T','停電','dark');cd('F','バナナ化','banana');}
 const cloakLeft=Math.max(0,Math.ceil(((state.me.cloakUntil||0)-now)/1000));
 if(me.alive&&isImpostor){if(cloakLeft)ability.push(['C',`透明化中 ${cloakLeft}秒`]);else cd('C','透明化','cloak');}
 if(me.alive&&role==='seer')ability.push(['Q',state.me.used?'鑑定済み':'役職を調べる']);
 if(me.alive&&role==='killer')ability.push(['左クリック',state.me.used?'使用済み':'キル（1回）']);
 const token=JSON.stringify([role,done,totalTasks,me.alive,ability,free,state.stage]);
 if(token!==hudToken){
   hudToken=token;$('role').textContent=(free?'フリーモード · ':'')+(roles[role]||'');
   $('objective').textContent=!me.alive?'幽霊で観戦中':isImpostor?'エージェント陣営を全員排除':done===totalTasks?'ゲートを通り、発進ボタンへ':`基地タスク ${done} / ${totalTasks}`;
   $('jobProgress').max=totalTasks;$('jobProgress').value=done;
   $('abilities').replaceChildren(...ability.map(([key,value])=>{const el=node('div',undefined,'ability');el.append(node('b',key),value);return el;}));
 }
 $('hint').textContent=state.phase==='play'?(available()?.label||'').replace(/^E　/,touch?'':'E　'):'';
 $('touchKill').hidden=!me.alive||(!isImpostor&&(role!=='killer'||state.me.used));
 $('touchDark').hidden=!isImpostor||!me.alive;
 $('touchBanana').hidden=!isImpostor||!me.alive;
 $('touchCloak').hidden=state.phase!=='play'||!isImpostor||!me.alive;
 $('touchEmote').hidden=!me.alive;
 $('touchScan').hidden=role!=='seer'||state.me.used||!me.alive;
 $('touchUse').disabled=!available()?.type;
 function touchCooldown(id, label, field){
   const seconds=Math.ceil(((state.me.cd?.[field]||0)-now)/1000);
   $(id).disabled=seconds>0;
   $(id).textContent=seconds>0?`${label} ${seconds}秒`:label;
 }
 if(isImpostor){touchCooldown('touchDark','停電','dark');touchCooldown('touchBanana','バナナ化','banana');}
 if(isImpostor){touchCooldown('touchCloak','透明化','cloak');if(cloakLeft)$('touchCloak').textContent=`透明化中 ${cloakLeft}秒`;}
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
 $('discussionClock').textContent=`会議 ${Math.max(0,Math.ceil((state.until-clock())/1000))}秒`;
 $('speech').disabled=!point().alive;
 $('meetingScan').hidden=!point().alive||state.me.role!=='seer'||state.me.used;
 $('meetingEmote').hidden=!point().alive;
 const remaining=Math.max(0,Math.ceil((state.phaseAt+10000-clock())/1000));
 $('skipTalk').disabled=remaining>0||state.skipReady||!point().alive;
 $('skipTalk').textContent=remaining?`スキップまで ${remaining}秒`:`スキップ ${state.skipCount||0}/${state.eligible}`;
 if(messageCount!==(state.messages||[]).length){
   messageCount=(state.messages||[]).length;
   const log=$('chatlog');log.replaceChildren(...(state.messages||[]).map(m=>{const line=node('div');line.append(node('b',m.name),m.text);return line;}));log.scrollTop=log.scrollHeight;
 }
 if(modal!=='speak'){overlay.hidden=true;modeKey='';return;}
 pane('speak',el=>{
   el.append(heading('発言'));
   const form=node('form',undefined,'inline'),input=node('input'),send=node('button','送信','primary');
   input.maxLength=120;input.placeholder='会議メッセージ';input.setAttribute('aria-label','会議メッセージ');
   send.id='sendStatement';form.append(input,send);
   form.onsubmit=e=>{
     e.preventDefault();
     if(!input.value.trim()||send.disabled)return;
     act('chat',{text:input.value});modal='';render();
   };
   el.append(form,button('閉じる',()=>{modal='';render();}));input.focus();
 });
 const rest=Math.max(0,Math.ceil(((state.chatAt||0)+8000-clock())/1000));
 $('sendStatement').disabled=rest>0;$('sendStatement').textContent=rest?`次の発言まで ${rest}秒`:'発言する';
}
function renderVote(){
 pane('vote'+(state.vote||'')+(state.me.used?'used':''),el=>{
   el.append(heading('投票',true),node('p',`追放には ${Math.ceil(state.eligible/2)} 票以上が必要です。`));
   if(!point().alive){el.append(node('p','観戦中'));return;}
   if(state.me.role==='seer'&&!state.me.used)el.append(button('鑑定 Q',openScan,'secondary'));
   el.append(button('76',()=>act('emote'),'secondary'));
   if(state.vote){el.append(node('p','投票を受け付けました'));return;}
   for(const p of state.players.filter(q=>q.alive))el.append(button(p.name,()=>act('vote',{target:p.id}),'secondary choice'));
   el.append(button('投票しない',()=>act('vote',{target:'skip'}),'primary choice'));
 });
}
function renderResult(){
 const c=state.cinema, now=clock();
 if(c.type==='skip'){pane('skip',el=>{el.append(heading('追放なし'),node('p','投票の結果、今回は追放されませんでした。'));});return;}
 const elapsed=now-c.at,target=state.players.find(p=>p.id===c.target);
 if(c.escaped&&elapsed>=ejectionForStage(state.stage).escapeAt){
   pane('ejectEscape',el=>el.append(heading((target?.name||'プレイヤー')+'が追放から脱出')));return;
 }
 if(elapsed<2250||!c.role){overlay.hidden=true;modeKey='';return;}
 pane('ejectRole',el=>el.append(heading(`${target.name}は${roles[c.role]}`)));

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
   if(state.me.allies?.length)el.append(node('p','相方　'+state.me.allies.join('、'),'allyName'));
   const progress=node('div',undefined,'intro-progress');progress.append(node('span'));el.append(progress);
 });
}
function render(){
 syncLobbyMusic();
 const inLobby=state?.phase==='lobby',play=state?.phase==='play';
 const phase=state?.phase;
 if(!chatForm.hidden&&!canChatNearby())toggleNearbyChat(false);
 document.body.classList.toggle('playing',!!state);
 document.body.classList.toggle('revealing',revealing());
 document.body.dataset.role=revealing()?state.me.role:'';
 document.body.classList.toggle('exile',phase==='result'&&state.cinema?.type==='eject');
 $('touchToggle').setAttribute('aria-pressed',String(touch));
 document.body.classList.toggle('touch',touch);
 front.hidden=!!state;hud.hidden=!play||revealing();
 $('waitingBar').hidden=!inLobby;
 document.body.classList.toggle('party-lobby',inLobby||!state);
 if(state&&!inLobby)partyMenu.close();
 $('onlineOpen').hidden=!!state&&!inLobby;
 const meetingCut=['talk','vote'].includes(phase)&&state?.meetingShot?.until>clock();
 $('meetingBar').hidden=phase!=='talk'||meetingCut;
 const cinematicTiming=phase==='result'&&state.cinema?.type==='eject'&&state.cinema.style==='cargo'?ejectionForStage(state.stage):null;
 const elapsed=cinematicTiming?clock()-state.cinema.at:0;
 const cargoTimer=cinematicTiming&&elapsed>=cinematicTiming.timerAt&&elapsed<cinematicTiming.burstAt;
 $('phaseBanner').hidden=!cargoTimer&&!['countdown','report','gateOpening','evacLaunch'].includes(phase);
 $('phaseBanner').textContent=phase==='gateOpening'?'全タスク完了 · 脱出ゲート開放':phase==='evacLaunch'?state.escapeBy.name+' が脱出デッキから発進':cargoTimer?'貨物コンテナ　'+Math.ceil((cinematicTiming.burstAt-elapsed)/1000)+'秒':
   phase==='report'?`${state.report.name}が通報した！`:phase==='countdown'?`${stageAt(state.stage).name}　${Math.max(0,Math.ceil((state.until-clock())/1000))}`:'';
 $('guide').hidden=!state||revealing()||phase==='flight'||phase==='arrival';
 $('guide').textContent=meetingPhase()?'Y 発言　／　Q 鑑定　／　6 → 7 エモート':inLobby?'Esc オンライン　／　Y チャット　／　6 → 7 エモート': 'WASD 移動　／　Shift 走る　／　E 操作　／　N マップ　／　R 視点　／　Space ジャンプ　／　Y チャット　／　6 → 7 エモート';
 $('blackout').hidden=phase!=='arrival';
 if(inLobby)renderLobby();
 if(play)renderHud();
 if(phase==='arrival')$('blackout').hidden=false;
 $('returnMapVote').hidden=phase!=='mapVote'||modal!=='exploreVote';
 if(phase==='mapVote'&&modal==='exploreVote'){overlay.hidden=true;modeKey='';}
 else if(phase==='mapVote'){
   const choices=(state.mapChoices||[]).map(stageAt);
   pane('stageVote'+choices.map(s=>s.id).join('-'),el=>{
     el.append(heading('ステージ投票',true),node('p','', 'mapVoteClock'));
     el.append(button('待機所を探索',()=>{modal='exploreVote';render();},'secondary'));
     for(const s of choices){
       const b=button('',()=>act('mapVote',{choice:s.id}),'secondary stageChoice');
       b.id='stage'+s.id;b.append(node('strong',s.name),node('small',s.detail),node('span','','tally'));el.append(b);
     }
   });
   overlay.querySelector('.mapVoteClock').textContent=`投票終了まで ${Math.max(0,Math.ceil((state.until-clock())/1000))}秒`;
   for(const s of choices){
     const b=$('stage'+s.id);b.classList.toggle('active',state.mapVote===s.id);b.querySelector('.tally').textContent=`${state.mapTally[s.id]}票`;
   }
 }
 else if(revealing())roleIntro();
 else if(meetingCut){overlay.hidden=true;modeKey='';}
 else if(state?.phase==='talk'&&modal!=='scan')renderTalk();
 else if(state?.phase==='vote'&&modal!=='scan')renderVote();
 else if(state?.phase==='result')renderResult();
 else if(state?.phase==='end'&&!(cut&&clock()-cut.at<(cut.kind==='counter'?counterDuration:2400)&&(cut.attacker===state.me.id||cut.target===state.me.id)))renderEnd();
 else if(modal==='map'){
   pane('bigMap',el=>{
     el.append(heading(stageAt(state.stage).name));const canvas=node('canvas');canvas.id='largeMap';canvas.width=canvas.height=410;el.append(canvas);
     const floors=node('div',undefined,'inline');
     for(const [index,name] of ['上層','下層','脱出デッキ'].entries()){
       if(index===2&&!state.gateOpen)continue;
       floors.append(button(name,()=>{mapFloor=index;drawMap(point(),canvas);},'secondary'));
     }
     el.append(floors);
     const snapshot=state.known||[],living=snapshot.filter(p=>p.alive),dead=snapshot.filter(p=>!p.alive);
     el.append(node('p',`生存 ${living.length}人　／　死亡 ${dead.length}人`),node('p','生存者　'+(living.map(p=>p.name).join('、')||'—')),node('p','死亡者　'+(dead.map(p=>p.name).join('、')||'—')),button('閉じる',()=>{modal='';render();}));
   });
   drawMap(point(),$('largeMap'));
 }
 else if(modal==='vent')pane('vent',el=>{
   el.append(heading('ダクト出口'));
   for(const [i,v] of map.vents.entries())if(!near(point(),v,2.5))el.append(button(v.name,()=>{act('vent',{choice:i});modal='';render();},'secondary choice'));
   el.append(button('閉じる',()=>{modal='';render();}));
 });
 else if(modal==='confirmKick')pane('kick:'+kickTarget.id,el=>{
   el.append(heading(kickTarget.name),node('p','このプレイヤーをルームから退出させますか？'));
   const close=()=>{modal=state.phase==='lobby'?'':'pause';render();};
   el.append(button('キックする',()=>{act('kick',{target:kickTarget.id});close();},'primary'),button('キャンセル',close));
 });
 else if(modal==='pause')pane('pause',el=>{
   el.append(heading(free?'フリーモード':'メニュー'));
   el.append(qualityPicker());
   if(free){el.append(node('p','練習する役職'));rolePicker(el);}
   else{
     el.append(node('p','オンライン対戦は進行中です。'));
     if(state.host===state.me.id)for(const p of state.players.filter(p=>p.online&&p.id!==state.me.id)){
       el.append(button(p.name+' をキック',()=>chooseKick(p),'secondary choice'));
     }
   }
   const actions=node('div',undefined,'actions');
   if(free){
     const label=node('label','ステージ','field'),select=document.createElement('select');
     select.setAttribute('aria-label','ステージ');
     for(const stage of stages)option(select,stage.id,stage.name);
     select.value=String(state.stage);
     select.onchange=()=>{
       $('practiceStage').value=select.value;$('practiceStage').onchange();
       resetPractice(state.me.role,Number(select.value));modal='';render();
     };
     label.append(select);el.append(label);
   }
   if(free)actions.append(button('練習をリセット',()=>{resetPractice(state.me.role);modal='';render();}));
   actions.append(button(touch?'PC操作に切替':'スマホ操作に切替',toggleTouch),button('退出',leave),button('戻る',()=>{modal='';render();},'primary'));el.append(actions);
 });
 else if(modal==='scan')pane('scan'+state.players.filter(p=>p.alive).map(p=>p.id).join('-'),el=>{
   el.append(heading('役職を調べる'),node('p','この試合で1人だけ調べられます。結果は自分の画面に表示されます。'));
   for(const p of state.players.filter(q=>q.alive&&q.id!==state.me.id))el.append(button(p.name,()=>{act('scan',{target:p.id});modal='';render();},'secondary choice'));
   el.append(button('閉じる',()=>{modal='';render();}));
 });
 else if(challenge)renderTask();
 else{overlay.hidden=true;modeKey='';}
 if((!overlay.hidden)&&document.pointerLockElement===canvasArea)document.exitPointerLock();
 $('touchControls').hidden=!(touch&&movingPhase()&&overlay.hidden);
 const timer=$('timer');if(timer&&!overlay.hidden)timer.textContent=`${Math.max(0,Math.ceil((state.until-clock())/1000))}秒`;
}

tapControl('lobbyReady',readyOrStart);
$('skipTalk').onclick=()=>act('skipTalk');
$('meetingScan').onclick=openScan;
$('meetingEmote').onclick=()=>act('emote');
$('returnMapVote').onclick=()=>{document.exitPointerLock?.();modal='';render();};
$('speech').onclick=()=>{modal=modal==='speak'?'':'speak';render();};
tapControl('touchMap',()=>{mapFloor=null;modal=modal==='map'?'':'map';render();});
render();
let prev=performance.now(),localView=null,lastEjectionSound=0;
function playEjectionSound(){
 const c=state?.phase==='result'?state.cinema:state?.meetingShot;
 if(!c?.at||lastEjectionSound===c.at)return;
 const timing=c.type==='eject'?ejectionForStage(state.stage):{fireAt:meetingShotTiming.hit};
 const eventAt=timing.fireAt||timing.burstAt;
 if(!eventAt)return;
 const age=clock()-c.at-eventAt;
 if(age<0)return;
 lastEjectionSound=c.at;
 if(age>370)return;
 try{
   audio??=new AudioContext();audio.resume().catch(()=>{});
   const length=timing.style==='cargo'?.85:.24,start=audio.currentTime;
   const buffer=audio.createBuffer(1,Math.floor(length*audio.sampleRate),audio.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.exp(-i/data.length*7);
   const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
   source.buffer=buffer;filter.type='lowpass';
   filter.frequency.setValueAtTime(timing.style==='cargo'?840:2200,start);
   filter.frequency.exponentialRampToValueAtTime(110,start+length);
   gain.gain.value=.3;source.connect(filter).connect(gain).connect(audio.destination);source.start();
 }catch{}
}
function predictView(dt){
 const self=point(),move=movementInput();
 if(free||!self||!move||
    ((cut?.attacker===self.id||cut?.target===self.id)&&clock()-cut.at<(cut.kind==='counter'?counterDuration:2400))){
   localView=null;return null;
 }
 const active=Math.hypot(move.x,move.z)>.008,phase=state.phase,ghost=phase==='play'&&!self.alive;
 const advance=(player,dx,dz)=>{
   if(phase==='play')map.movePlayer(player,dx,dz);
   else loungeMove(player,dx,dz);
 };
 if(!localView||localView.phase!==phase||localView.alive!==self.alive){
   localView={x:self.x,z:self.z,alive:self.alive,phase,correctionX:0,correctionZ:0};
 }
 if(localView.snapshot!==state.now){
   localView.snapshot=state.now;
   const ack=state.me.moveAck||0;
   while(pendingMoves.length&&pendingMoves[0].seq<=ack)pendingMoves.shift();
   const estimate={x:self.x,z:self.z},now=performance.now();
   for(const [i,input] of pendingMoves.entries()){
     const end=pendingMoves[i+1]?.at??now;
     const seconds=Math.max(0,end-Math.max(input.at,now-235))/1000;
     const speed=movementSpeed(input.sprint,ghost)*seconds;
     advance(estimate,input.x*speed,input.z*speed);
   }
   const diff=distance(localView,estimate);
   if(diff>1.65){
     localView.x=estimate.x;localView.z=estimate.z;
     localView.correctionX=localView.correctionZ=0;
   }else if(diff>.065&&(!active||!lastMove||ack>0)){
     localView.correctionX=estimate.x-localView.x;localView.correctionZ=estimate.z-localView.z;
   }
 }
 const correction=1-Math.exp(-dt*(active?9:17));
 const dx=localView.correctionX*correction,dz=localView.correctionZ*correction;
 advance(localView,dx,dz);localView.correctionX-=dx;localView.correctionZ-=dz;
 const speed=movementSpeed(move.sprint,ghost)*dt;
 advance(localView,move.x*speed,move.z*speed);
 return {...localView,moving:active,sprinting:active&&move.sprint};
}
function frame(ts){
 const now=clock(),stunned=state?.phase==='play'&&state.me.stunFrom<=now&&now<state.me.stunUntil;
 $('stunShade').hidden=!stunned;
 if(needsHudPaint&&ts>=nextHudPaint&&!document.hidden){needsHudPaint=false;nextHudPaint=ts+90;render();}
 const enabled=state?.phase==='play'&&point()?.alive&&state.admin?.lock;
 $('shiftAssistCircle').hidden=!enabled;
 if(enabled&&!admin.open&&document.pointerLockElement===canvasArea&&['impostor','killer'].includes(state.me.role)){
   const me=point();
   let delta=.12,targetYaw;
   for(const p of state.players){
     if(p.id===me.id||!p.alive||p.ally||distance(p,me)>2.25||!map.clearAttack(me,p))continue;
     const angle=Math.atan2(p.x-me.x,p.z-me.z);
     const error=Math.abs(Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw)));
     if(error<delta){delta=error;targetYaw=angle;}
   }
   if(targetYaw!==undefined)yaw=targetYaw;
 }
 if(free&&state?.phase==='play'&&!state.gateOpen&&state.tasks.every(task=>task.done)){
   state.gateOpen=true;state.phase='gateOpening';state.phaseAt=clock();state.until=clock()+openingTime;
   modal='';challenge=null;keys.clear();clearPad();render();
 }
 if(free&&state?.phase==='gateOpening'&&clock()>=state.until){state.phase='play';render();}
 if(free&&state?.phase==='evacLaunch'&&clock()>=state.until){
   state.phase='end';state.end={winner:'エージェント',why:state.escapeBy.name+' が脱出に成功',roles:[{name:state.escapeBy.name,role:state.me.role}]};render();
 }
 if(free&&state?.phase==='talk' &&clock()>=state.until){state.phase='play';render();}
 if(!document.hidden&&fpsFrame.hidden){
   playEjectionSound();
   const speaking=voice.spatial(free?null:state,map,ts);
   const dt=Math.min(.05,(ts-prev)/1000);
   const preview=state||{
     phase:'lobby',players:[{id:'preview',slot:0,suit:selectedSuit(),name:field.value.trim()||'プレイヤー',x:0,z:0,alive:true,online:true}],
     me:{id:'preview'},tasks:[],stage:0
   };
   scene?.update(preview,ts,dt,cut,offset,{yaw,pitch,thirdPerson,speaking,localView:predictView(dt)});
 }
 prev=ts;requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
