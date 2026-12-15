import {attachTable} from './table-server.mjs';
import {revivalSurvey} from './revival-survey.mjs';
import {attachIslandDuel} from './island-duel.mjs';
import {attachSki} from './ski-server.mjs';
import {arenaNames} from './public/fps/arena-layouts.mjs';
import {attachWho} from './who-server.mjs';
import {attachFps} from './fps-server.mjs';
import {cloakDuration,cloakCooldown,cloakWarning,mapVoteDuration,waitingPhase,loungeMove,movementSpeed,movementTick} from './public/shift-upgrade.mjs';
import {partyPresence} from './party-presence.mjs';
import {counterDuration,counterHitAt} from './public/counter.mjs';
import {crossGate,departureTime,launchButton,openingTime,reaches} from './public/escape.mjs';
import {ejectionForStage,meetingShotTiming} from './public/ejection.mjs';
import {jumpDuration} from './public/jump.mjs';
import {attachAdminAccess} from './admin-access.mjs';
import {existsSync} from 'node:fs';
import {importedSuits} from './public/avatar-library.mjs';
import {suitIndex} from './public/rules.mjs';
import {hallSpawn,roomSeat,stageAt,stages} from './public/deck.mjs';
import express from 'express';
import compression from 'compression';
import {createServer} from 'node:http';
import {posix} from 'node:path';
import {randomBytes, randomInt} from 'node:crypto';
import {Server} from 'socket.io';
import {roles,maxPlayers,rulesAt,newTasks,taskCountForPlayers,taskInteractionRange,taskTarget,dropTask,physicalTask,terminalChallenge} from './public/rules.mjs';

const app=express(), http=createServer(app), io=new Server(http,{maxHttpBufferSize:8192});
app.use(compression());
app.get('/physics/rapier.mjs',(_req,res)=>res.sendFile('node_modules/@dimforge/rapier3d-compat/dist/rapier.mjs',{root:process.cwd()}));
app.use('/vendor',express.static('node_modules/three/build'));
app.use('/avatar-assets',express.static('local-avatars'));
app.get('/avatar-options',(_req,res)=>res.json(importedSuits.flatMap(({asset,id})=>existsSync('local-avatars/'+asset+'.glb')?[id]:[])));
app.get(['/expedition','/expedition/','/expedition/index.html'],(_req,res)=>res.redirect('/'));
app.get(['/build-lab','/build-lab/','/build-lab/index.html'],(_req,res)=>res.redirect('/?mode=fps'));
app.use((req,res,next)=>{
 let path;
 try{path=posix.normalize(decodeURIComponent(req.path).replaceAll('\\','/')).toLowerCase();}catch{return res.sendStatus(400);}
 if(/^\/(?:brainrot|oddity-offline)(?:\/|$)/i.test(path)||path==='/modes/brainrot.webp')return res.set('Cache-Control','no-store').sendStatus(404);
 next();
});
app.use(express.static('public'));
const fps=attachFps(io.of('/fps'));
const who=attachWho(io.of('/who'));
const ski=attachSki(io.of('/ski'),app);
const island=attachIslandDuel(io.of('/island-duel'));
const table=attachTable(io.of('/table'));
const games=new Map();
const survey=revivalSurvey();
const time=()=>Date.now();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const id=()=>randomBytes(18).toString('hex');
const members=g=>[...g.players.values()];
const party=g=>members(g).filter(p=>p.online);
const players=g=>members(g).filter(p=>!p.spectator);
const connected=g=>players(g).filter(p=>p.online);
const running=g=>g.phase==='play';
const meetingPhase=g=>['talk','vote','result'].includes(g.phase);
const launchPhases=['mapVote','countdown','flight','arrival'];
const moveAllowed=g=>running(g)||waitingPhase(g.phase);
const recordRoster=g=>{g.known=players(g).map(p=>({name:p.name,alive:p.alive}));};
const lobbySpawn=(p,i)=>Object.assign(p,roomSeat(i,6));
const choose=items=>items[randomInt(items.length)];
function shuffled(items){
 for(let i=items.length-1;i>0;i--){const j=randomInt(i+1);[items[i],items[j]]=[items[j],items[i]];}
 return items;
}
const clean=(value,n)=>typeof value==='string'?value.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):'';
const presence=partyPresence(io,clean,time);
const list=()=>{presence.publish();};
const spawn=(p,i,stage)=>{Object.assign(p,hallSpawn(i,stage));p.input={x:0,z:0};};
const tell=(p,event,data)=>{if(p.online)io.to(p.socket).emit(event,data)};
function view(g,p,online,crew,now,mapTally) {
 const phase=p.spectator&&!p.watching&&g.phase!=='end'?'lobby':g.phase;
 const lobby=phase==='lobby';
 const hidden=q=>q!==p&&running(g)&&q.alive&&q.cloakUntil-now>cloakWarning;
 return {code:g.code,title:g.title,public:g.public,impostors:g.impostors,host:g.host,mode:g.mode||'shift',fpsActive:Boolean(g.fpsActive),whoActive:Boolean(g.whoActive),skiActive:Boolean(g.skiActive),duelActive:Boolean(g.duelActive),tableActive:Boolean(g.tableActive),fpsMap:g.fpsMap||0,phase,partyPhase:g.phase,spectator:p.spectator===true,end:g.end,introUntil:p.spectator?0:g.introUntil,
   blackout:g.blackout,banana:g.banana,meeting:g.meeting,meetingLockedUntil:g.meetingLockedUntil,until:g.until,eligible:g.eligible?.length,
   stage:g.stage??0,mapChoices:g.phase==='mapVote'?g.mapChoices:undefined,mapVote:g.mapVotes?.get(p.id),mapTally,known:g.known,report:g.report,phaseAt:g.phaseAt,skipReady:g.skips?.has(p.id),skipCount:g.skips?.size,chatAt:p.lastChat||0,now,vote:g.votes?.get(p.id),messages:g.messages,cinema:g.cinema,meetingShot:meetingPhase(g)?g.meetingShot:undefined,
   tasks:g.tasks,gateOpen:g.gateOpen===true,escapeBy:g.escapeBy,
   admin:p.debug?{...p.debug,nextImpostor:p.nextImpostor===true,roles:crew.map(q=>({id:q.id,name:q.name,role:roles[q.role]||'未配役',canRevive:running(g)&&q.online&&q.alive===false,canTarget:['talk','vote'].includes(g.phase)&&q.alive&&q.online,canShoot:q!==p&&p.alive&&!p.spectator,forced:g.forcedEject?.target===q.id}))}:undefined,
   nearbyChat:(g.phase==='lobby'||running(g))?online.filter(q=>!q.spectator&&q.alive===p.alive&&!hidden(q)&&q.bubble?.until>now&&dist(p,q)<9&&(g.phase==='lobby'||rulesAt(g.stage).visible(p,q))).map(q=>({id:q.id,...q.bubble})):[],
   players:(lobby?online:p.spectator?[...crew,p]:crew).filter(q=>!hidden(q)).map(q=>{
     const waiting=lobby||launchPhases.includes(g.phase)&&!p.spectator;
     const location=waiting||q.alive?q:q.bodyLocation;
     const moving=Math.hypot(q.input.x,q.input.z)>0.01;
     return {id:q.id,name:q.name,leader:lobby&&g.host===q.id,slot:q.slot,suit:q.suit,ready:q.ready,online:q.online,x:location?.x??0,z:location?.z??0,angle:location?.angle??0,
       alive:waiting||q.alive,ventMotion:q.ventTrip?{at:q.ventTrip.at,arrived:q.ventTrip.arrived}:undefined,jumpAt:waiting||q.alive?q.jumpAt:undefined,backward:q.input.backward===true,body:q.body,death:q.death,seat:meetingPhase(g)?q.seat:undefined,emote:q.emote,cloakUntil:running(g)&&q.alive?q.cloakUntil:0,
       ally:p.role==='impostor'&&q.role==='impostor',moving:(waiting||q.alive)&&moving,sprinting:(waiting||q.alive)&&moving&&q.input.sprint===true,
       ghost:!waiting&&(p.alive===false||p.debug?.ghosts||meetingPhase(g))&&q.alive===false?{x:q.x,z:q.z,angle:q.angle,moving,sprinting:moving&&q.input.sprint===true}:undefined};
   }),
   me:{id:p.id,moveAck:p.moveAck,cloakUntil:running(g)?p.cloakUntil:0,role:p.role,stunFrom:p.stunFrom,stunUntil:p.stunUntil,ventTrip:p.ventTrip,used:p.used,cd:p.cd,allies:p.role==='impostor'?crew.filter(q=>q!==p&&q.role==='impostor').map(q=>q.name):[]}};
}
function emit(g,{periodic=false}={}){
 const now=time(),online=party(g),crew=players(g);
 const mapTally=g.phase==='mapVote'?Array(stages.length).fill(0):undefined;
 if(mapTally)for(const vote of g.mapVotes.values())mapTally[vote]++;
 g.lastStateAt=now;
 for(const p of online){
   const destination=io.to(p.socket);
   (periodic?destination.volatile:destination).emit('state',view(g,p,online,crew,now,mapTally));
 }
}
function stop(g){for(const p of players(g))p.input={x:0,z:0};}
function openGateIfComplete(g,now){
 if(!running(g)||g.gateOpen||!g.tasks.length||!g.tasks.every(task=>task.done))return false;
 g.gateOpen=true;g.blackout=0;g.banana=0;
 changePhase(g,'gateOpening',now,openingTime);
 for(const p of players(g))p.challenge=null;
 emit(g);return true;
}
function finish(g,winner,why){g.phase='end';g.end={winner,why,roles:players(g).map(p=>({name:p.name,role:p.role}))};stop(g);presence.publish();}
function leaveBody(p){
 p.bodyLocation={x:p.x,z:p.z,angle:p.angle};
 p.alive=false;p.body=true;p.input={x:0,z:0};p.challenge=null;p.ventTrip=null;
}
function wins(g){
 const alive=players(g).filter(p=>p.alive);
 const impostors=alive.filter(p=>p.role==='impostor').length,agents=alive.length-impostors;
 if(!impostors)finish(g,'エージェント','インポスターを全員排除');
 else if(!agents)finish(g,'インポスター','エージェント陣営が全滅');
 else if(impostors===1&&agents===1)finish(g,'インポスター','最後の生存者が1対1になりました');
}
function changePhase(g,phase,now,duration){
 g.phase=phase;g.phaseAt=now;g.until=now+duration;stop(g);
 if(phase!=='play')for(const p of players(g)){p.ventTrip=null;p.cloakUntil=0;}
 presence.publish();
}
function openMeeting(g,p,body){
 const now=time();
 changePhase(g,'report',now,3500);
 g.report={id:p.id,name:p.name,body:body?.name};
 g.eligible=players(g).filter(q=>q.alive).map(q=>q.id);
 g.messages=[];g.votes=new Map();g.skips=new Set();g.meetingShot=null;g.forcedEject=null;
 g.messages.push({name:'管制',text:body?`${p.name}が${body.name}を通報した！`:`${p.name}が緊急会議を招集した！`});
 g.blackout=0;g.banana=0;
 const seats=shuffled(Array.from({length:maxPlayers},(_,i)=>i));
 players(g).forEach((q,i)=>{q.challenge=null;q.seat=seats[i];q.emote=0;q.lastChat=0;});
}
function resolve(g,now){
 const counts=new Map();
 for(const vote of g.votes.values())if(vote!=='skip')counts.set(vote,(counts.get(vote)||0)+1);
 const rank=[...counts].sort((a,b)=>b[1]-a[1]),top=rank[0];
 const forced=g.players.get(g.forcedEject?.target);
 g.forcedEject=null;
 const candidate=forced?.alive&&forced.online?forced:top&&top[1]>=g.eligible.length/2&&top[1]>(rank[1]?.[1]||0)?g.players.get(top[0]):null;
 const others=players(g).filter(q=>q!==candidate&&q.alive);
 const escaped=candidate?.debug?.escapeExecution===true;
 const p=candidate?.alive&&(!candidate.debug?.god||candidate===forced||escaped)&&others.length?candidate:null;
 const timing=ejectionForStage(g.stage);
 changePhase(g,'result',now,p?(escaped?timing.escapeDuration:timing.duration):2100);
 if(!p){g.cinema={type:'skip'};return;}
 const kicker=choose(others), op=others.filter(q=>q!==kicker);
 if(!escaped){dropTask(g,p);p.alive=false;}
 g.cinema={type:'eject',style:timing.style,target:p.id,kicker:kicker.id,operator:(op.length?choose(op):kicker).id,votes:counts.get(p.id)||0,escaped,at:now};
}
function startFlight(g,now){
 const choices=g.mapChoices;
 const counts=choices.map(id=>[...g.mapVotes.values()].filter(v=>v===id).length);
 g.stage=choose(choices.filter((_,i)=>counts[i]===Math.max(...counts)));
 changePhase(g,'countdown',now,10000);
}
function startRound(g,now){
 const squad=shuffled(players(g));
 const guaranteed=squad.filter(q=>q.nextImpostor&&q.online).slice(0,g.impostors);
 const assignment=[...guaranteed,...squad.filter(q=>!guaranteed.includes(q))];
 assignment.forEach((q,i)=>{
   spawn(q,i,g.stage);q.jumpAt=0;q.stunFrom=0;q.stunUntil=0;q.counterLock=0;q.nextImpostor=false;q.alive=q.token!==null;q.body=false;q.bodyLocation=null;q.death=null;
   q.role=i<g.impostors?'impostor':i===g.impostors?'seer':i===g.impostors+1?'killer':'agent';
   q.cd={kill:0,dark:0,banana:0,vent:0,cloak:0};q.used=false;q.challenge=null;q.ventTrip=null;q.bubble=null;q.lastBubble=0;
 });
 g.gateOpen=false;g.escapeBy=null;g.tasks=newTasks(taskCountForPlayers(squad.filter(q=>q.online).length));g.meetingLockedUntil=now+60000;g.meeting=g.meetingLockedUntil;g.blackout=0;g.banana=0;g.introUntil=now+4800;
 g.report=null;changePhase(g,'play',now,0);recordRoster(g);
}
function remove(g,p){
 g.players.delete(p.id);
 if(g.host===p.id)g.host=party(g)[0]?.id||members(g)[0]?.id;
 if(!g.players.size)games.delete(g.code);
}
function depart(game,player){
 if(player.fpsSeat)fps.release(player.fpsSeat);
 if(player.skiSeat)ski.release(player.skiSeat);
 if(player.duelSeat)island.release(player.duelSeat);
 if(player.tableSeat)table.release(player.tableSeat);
 if(player.spectator||game.phase==='lobby'||game.phase==='end'){remove(game,player);return;}
 player.token=null;player.online=false;player.offline=time();player.input={x:0,z:0};player.challenge=null;
 if(player.alive){dropTask(game,player);leaveBody(player);}
 if(game.host===player.id)game.host=party(game)[0]?.id;
 game.mapVotes?.delete(player.id);
 if(game.eligible)game.eligible=game.eligible.filter(id=>id!==player.id);
 for(const [voter,target] of game.votes||[])if(voter===player.id||target===player.id)game.votes.delete(voter);
}
io.on('connection',socket=>{
 attachAdminAccess(socket);
 let g,p;
 socket.data.returnToSolo=()=>{
   const previous=p;g=null;p=null;
   if(!previous)return;
   return createParty(previous.name,previous.suit);
 };

 const attach=(game,player)=>{
   g=game;p=player;p.debug=null;p.online=true;p.socket=socket.id;p.offline=0;
   socket.emit('joined',{code:g.code,token:p.token});emit(g);list();
   if(p.fpsSeat)socket.emit('fpsLaunch',p.fpsSeat);
   if(p.whoSeat)socket.emit('whoLaunch',p.whoSeat);
   if(p.skiSeat)socket.emit('skiLaunch',p.skiSeat);
   if(p.duelSeat)socket.emit('islandLaunch',p.duelSeat);
   if(p.tableSeat)socket.emit('tableLaunch',p.tableSeat);
 };
 const respond=(cb,result)=>{if(typeof cb==='function')cb(result)};
 function enterParty(game,name,suit,transfer){
   if(!game)return 'パーティーが見つかりません';
   if(g===game)return 'すでに同じパーティーです';
   if(g&&g.phase!=='lobby'&&!p.spectator&&g.phase!=='end')return '試合中は先に退出してください';
   if(game.players.size>=maxPlayers)return 'パーティーは満員です';
   if(party(game).some(q=>q.name.toLowerCase()===name.toLowerCase()))return 'その名前は使用中です';
   if(g){const previous=g;depart(previous,p);emit(previous);}
   const slot=Array.from({length:maxPlayers},(_,i)=>i).find(i=>!members(game).some(q=>q.slot===i));
   const spectator=game.phase!=='lobby';
   const player={id:id(),token:id(),name,slot,suit:suitIndex(suit),ready:false,online:true,spectator,watching:false,
     alive:spectator?false:null,input:{x:0,z:0},x:0,z:0};
   lobbySpawn(player,slot);game.players.set(player.id,player);
   if(transfer||!game.players.get(game.host)?.online)game.host=player.id;
   attach(game,player);
   for(const member of party(game))if(member!==player)tell(member,'partyNotice',name+'がパーティーに参加しました');
   if(transfer)tell(player,'partyNotice',game.title+'に参加しました');
   return null;
 }
 function createParty(name,suit,impostors=1){
   if(g)return 'すでにパーティーに参加しています';
   if(!name)return '名前を入力してください';
   if(games.size>=300)return '現在パーティーを作成できません';
   let code;do{code=randomBytes(3).toString('hex').toUpperCase();}while(games.has(code));
   const game={code,title:name+'のパーティー',impostors:impostors===2?2:1,phase:'lobby',players:new Map(),tasks:[],meeting:0};
   games.set(code,game);return enterParty(game,name,suit,false);
 }
 function registerProfile(name,suit){
   if(!g)return createParty(name,suit);
   if(g.phase!=='lobby')return null;
   if(p.name!==name&&party(g).some(q=>q!==p&&q.name.toLowerCase()===name.toLowerCase()))return 'その名前は使用中です';
   const changed=p.name!==name||p.suit!==suitIndex(suit);
   if(changed){
     if(p.name!==name&&g.players.size===1)g.title=name+'のパーティー';
     p.name=name;p.suit=suitIndex(suit);emit(g);
   }
   return null;
 }
 presence.attach(socket,()=>({
   party:g?.code,member:p?.id,host:g?.host===p?.id&&!!p,
   status:p?.skiSeat?'スキージャンプ中':p?.whoSeat?'Who I AM 対戦中':p?.fpsSeat?'FPS対戦中':!g||g.phase==='lobby'||p?.spectator&&!p.watching?'ロビー':launchPhases.includes(g.phase)?'試合の待機場所':'試合中'
 }),code=>enterParty(games.get(code),p?.name,p?.suit,true),registerProfile);

 socket.on('enter',(req,cb)=>{
   if(!req||typeof req!=='object')return;
   const name=clean(req.name,16);
   if(req.mode==='resume'){
     const game=games.get(req.code), q=typeof req.token==='string'&&game&&members(game).find(candidate=>candidate.token===req.token);
     if(!q)return respond(cb,'再接続できる部屋がありません');
     if(g){
       if(g!==game||p!==q)return respond(cb,'すでに入室しています');
       socket.emit('joined',{code:g.code,token:p.token});emit(g);return respond(cb,null);
     }
     const previous=q.online&&q.socket!==socket.id?io.sockets.sockets.get(q.socket):null;
     q.moveSeq=0;q.moveAck=0;q.challenge=null;q.input={x:0,z:0};
     attach(game,q);previous?.disconnect(true);
     return respond(cb,null);
   }
   if(g)return respond(cb,'すでに入室しています');
   if(!name)return respond(cb,'名前を入力してください');
   if(req.mode==='create')return respond(cb,createParty(name,req.suit,req.impostors));
   respond(cb,enterParty(games.get(clean(req.code,6).toUpperCase()),name,req.suit,true));
 });
 let lastVoiceFrame=0;
 socket.on('voiceAudio',frame=>{
   if(!g||!p||p.spectator||p.socket!==socket.id||!Buffer.isBuffer(frame?.samples)||frame.samples.length!==960||
     !Array.isArray(frame.to)||frame.to.length>=maxPlayers)return;
   const now=time();
   if(now-lastVoiceFrame<18)return;
   lastVoiceFrame=now;
   if(g.phase==='flight'||g.phase==='arrival')return;
   const inCouncil=meetingPhase(g);
   if(inCouncil&&!p.alive)return;
   const a=inCouncil?roomSeat(p.seat??p.slot):p;
   for(const id of new Set(frame.to)){
     const target=g.players.get(id);
     if(!target?.online||target===p||(!inCouncil&&p.alive===false&&target.alive===true))continue;
     const b=inCouncil?roomSeat(target.seat??target.slot):target;
     if(dist(a,b)<(inCouncil?16:14))io.to(target.socket).volatile.emit('voiceAudio',{from:p.id,samples:frame.samples});
   }
 });
 socket.on('voiceSignal',message=>{
   if(!g||!p||p.spectator||p.socket!==socket.id||!message||typeof message!=='object')return;
   const target=g.players.get(message.to);
   if(!target?.online||target===p)return;
   const description=message.description,candidate=message.candidate;
   if((description?.type==='offer'||description?.type==='answer')&&typeof description.sdp==='string'&&description.sdp.length<=7000){
     tell(target,'voiceSignal',{from:p.id,description:{type:description.type,sdp:description.sdp}});
   }else if(typeof candidate?.candidate==='string'&&candidate.candidate.length<=1200){
     const {sdpMid,sdpMLineIndex,usernameFragment}=candidate;
     tell(target,'voiceSignal',{from:p.id,candidate:{candidate:candidate.candidate,sdpMid,sdpMLineIndex,usernameFragment}});
   }
 });
 socket.on('leave',(session,cb)=>{
   // Buffered exits can arrive after reconnect, when this socket has no room yet.
   const game=session?.token?games.get(session.code):g;
   const player=session?.token?(game&&members(game).find(q=>q.token===session.token)):p;
   if(!game||!player||(player.online&&player.socket!==socket.id))return respond(cb,null);
   if(game===g&&g.phase==='lobby'&&g.players.size===1)return respond(cb,null);
   const current=player===p;
   depart(game,player);
   for(const member of party(game))tell(member,'partyNotice',player.name+'がパーティーから離脱しました');
   emit(game);
   const error=current?socket.data.returnToSolo():null;
   list();respond(cb,error);
 });
 socket.on('shiftAdmin',settings=>{
   if(!socket.data.gameAdmin||!g||!p||p.socket!==socket.id)return;
   p.debug={god:settings?.god===true,wall:settings?.wall===true,lock:settings?.lock===true,ghosts:settings?.ghosts===true,counter:settings?.counter===true,escapeExecution:settings?.escapeExecution===true};
   emit(g);
 });
 socket.on('shiftRevive',(id,cb)=>{
   if(!socket.data.gameAdmin||!g||!p||p.socket!==socket.id)return respond(cb,'管理パネルを開いて部屋に入ってください');
   if(!running(g))return respond(cb,'復活できるのは試合中です');
   const target=g.players.get(id);
   if(!target?.online||target.spectator||target.alive!==false)return respond(cb,'復活できるプレイヤーがいません');
   const {x,z,angle}=target.bodyLocation||target;
   Object.assign(target,{alive:true,body:false,bodyLocation:null,death:null,jumpAt:0,stunFrom:0,stunUntil:0,counterLock:0,ventTrip:null,input:{x:0,z:0}});
   if(rulesAt(g.stage).canOccupy(x,z))Object.assign(target,{x,z,angle});
   else spawn(target,target.slot,g.stage);
   recordRoster(g);tell(target,'notice','管理者によって復活しました');emit(g);respond(cb,null);
 });
 socket.on('shiftNextImpostor',(requested,cb)=>{
   if(!socket.data.gameAdmin||!g||!p||p.socket!==socket.id)return respond(cb,'管理パネルを開いて部屋に入ってください');
   if(requested===true&&players(g).filter(q=>q!==p&&q.online&&q.nextImpostor).length>=g.impostors)return respond(cb,'次の試合の予約枠は埋まっています');
   p.debug??={god:false,wall:false,lock:false};
   p.nextImpostor=requested===true;
   emit(g);respond(cb,null);
 });
 socket.on('shiftMeetingTarget',(request,cb)=>{
   if(!socket.data.gameAdmin||!g||!p||p.socket!==socket.id||p.spectator)return respond(cb,'管理パネルを開いて試合に参加してください');
   const now=time();
   if(!['talk','vote'].includes(g.phase)||now>=g.until)return respond(cb,'会議中に操作できます');
   if(g.meetingShot?.until>now)return respond(cb,'演出が終わるまでお待ちください');
   const target=g.players.get(request?.id);
   if(!target?.online||!target.alive||target.spectator)return respond(cb,'生存中のプレイヤーを選んでください');
   if(request.action==='force'){
     g.forcedEject=g.forcedEject?.target===target.id?null:{target:target.id};
   }else if(request.action==='shoot'&&p.alive&&target!==p){
     g.meetingShot={shooter:p.id,target:target.id,at:now,until:now+meetingShotTiming.duration};
     g.until+=meetingShotTiming.duration;
     dropTask(g,target);target.alive=false;target.emote=0;
     g.eligible=g.eligible.filter(id=>id!==target.id);
     g.skips.delete(target.id);
     for(const [id,vote] of g.votes)if(id===target.id||vote===target.id)g.votes.delete(id);
     if(g.forcedEject?.target===target.id)g.forcedEject=null;
     g.messages.push({name:'管制',text:target.name+'が会議中に排除されました'});
     recordRoster(g);
   }else return respond(cb,'この操作はできません');
   emit(g);respond(cb,null);
 });
 socket.on('act',(req,cb)=>{
   if(!g||!p||p.socket!==socket.id||!req||typeof req!=='object')return;
   const now=time(),map=rulesAt(g.stage), fail=msg=>respond(cb,msg), nearby=(q,r)=>q&&dist(p,q)<r&&map.visible(p,q);
   if(req.type==='revivalSubmit'||req.type==='revivalList'){
     if(g.phase!=='lobby')return fail('ロビーから開いてください');
     if(req.type==='revivalSubmit')return respond(cb,survey.submit(p,req));
     return respond(cb,survey.list());
   }
   if(req.type==='kick'){
     if(p.id!==g.host)return fail('ホストのみ操作できます');
     const target=g.players.get(req.target);
     if(!target||target===p||!target.online)return fail('対象のプレイヤーが見つかりません');
     const targetSocket=io.sockets.sockets.get(target.socket);
     targetSocket?.emit('kicked',{code:g.code});
     depart(g,target);emit(g);targetSocket?.data.returnToSolo();list();return respond(cb,null);
   }
   if(req.type==='spectate'&&p.spectator&&g.phase!=='lobby'){
     if(!p.watching){p.watching=true;spawn(p,p.slot,g.stage);emit(g);presence.publish();}
     return respond(cb,null);
   }
   if(req.type==='fpsOptions'){
     return respond(cb,fps.availability(g.fpsMatch));
   }
   if(req.type==='fpsLate'&&g.fpsActive){
     const counts=fps.availability(g.fpsMatch);
     if(!counts)return fail('対戦は終了しました');
     if(p.fpsSeat)return fail('すでに対戦に参加しています');
     const seat=fps.joinLate(g.fpsMatch,p,req.team);
     if(!seat)return fail('チームが満員です。空いている方を選んでください');
     p.fpsSeat=seat;tell(p,'fpsLaunch',seat);emit(g);list();return respond(cb,null);
   }
   if(req.type==='fpsTraining'&&g.phase==='lobby'){
     if(p.fpsSeat||g.fpsActive||g.whoActive||g.skiActive||g.duelActive||g.tableActive)return fail('対戦中です');
     p.fpsSeat=fps.training(p,()=>{p.fpsSeat=null;});
     tell(p,'fpsLaunch',p.fpsSeat);return respond(cb,null);
   }
   if(req.type==='skiChallenge'&&g.phase==='lobby'){
     if(p.skiSeat||p.duelSeat||p.fpsSeat||g.fpsActive||g.whoActive||g.skiActive||g.duelActive||g.tableActive)return fail('対戦中です');
     if(typeof req.record!=='string'||!/^[0-9a-f]{48}$/.test(req.record))return fail('この記録には挑戦できません');
     const player=p,game=g;
     const seats=ski.register([player],()=>{
       if(player.skiSeat?.match===seats[0].match)player.skiSeat=null;
       player.ready=false;emit(game);list();
     },req.record);
     if(!seats)return fail('この記録のゴーストを取得できません');
     p.ready=false;p.skiSeat=seats[0];tell(p,'skiLaunch',p.skiSeat);emit(g);return respond(cb,null);
   }
   if(req.type==='tableReturn'&&p.tableSeat){table.release(p.tableSeat);return respond(cb,null);}
   if(req.type==='duelReturn'&&p.duelSeat){island.release(p.duelSeat);return respond(cb,null);}
   if(req.type==='skiReturn'&&p.skiSeat){
     const seat=p.skiSeat;p.skiSeat=null;p.ready=false;ski.release(seat);emit(g);list();return respond(cb,null);
   }
   if(req.type==='fpsReturn'&&p.fpsSeat){
     fps.release(p.fpsSeat);p.fpsSeat=null;p.ready=false;emit(g);list();return respond(cb,null);
   }
   if(req.type==='suit'&&g.phase==='lobby'){
     p.suit=suitIndex(req.suit);emit(g);return respond(cb,null);
   }
   if(p.spectator&&req.type!=='replay'&&!(req.type==='move'&&p.watching&&running(g)))return respond(cb,null);
   if(running(g)&&g.introUntil>now)return respond(cb,null);
   if(now<(p.counterLock||0))return respond(cb,null);
   if(p.ventTrip)return respond(cb,'ダクトを移動中です');
   if(req.type==='jump'){
     if(moveAllowed(g)&&(!running(g)||p.alive)&&now-(p.jumpAt||0)>=jumpDuration+160){
       p.jumpAt=now;emit(g);
     }
     return respond(cb,null);
   }
   if(req.type==='move'){
     if(moveAllowed(g)&&Number.isFinite(req.x)&&Number.isFinite(req.z)&&Math.hypot(req.x,req.z)<=1.01){
       if(Number.isSafeInteger(req.seq)&&req.seq>0){
         if(req.seq<=(p.moveSeq||0))return;
         p.moveSeq=req.seq;
       }
       if(p.challenge&&Math.hypot(req.x,req.z)>.008){
         if(now-p.challenge.at<650)return;
         p.challenge=null;
       }
       if(Number.isFinite(req.angle))p.angle=Math.atan2(Math.sin(req.angle),Math.cos(req.angle));
       const backward=req.x*Math.sin(p.angle)+req.z*Math.cos(p.angle)<-.05;
       p.input={x:req.x,z:req.z,backward,sprint:req.sprint===true&&!backward,seq:req.seq};p.lastInput=now;
     }
     return;
   }
   if(req.type==='emote'&&(g.phase==='lobby'||waitingPhase(g.phase)||p.alive&&(running(g)||['talk','vote'].includes(g.phase)))&&!(g.meetingShot?.until>now&&meetingPhase(g))){
     if(now-(p.emote||0)>=3000)p.emote=now;
     emit(g);return respond(cb,null);
   }
   if(g.phase==='end'&&req.type==='replay'&&p.id===g.host){
     g.phase='lobby';g.stage=0;g.end=null;g.gateOpen=false;g.escapeBy=null;g.cinema=null;g.tasks=[];g.messages=[];g.votes=null;g.blackout=0;g.banana=0;
     for(const q of members(g).filter(q=>!q.online))remove(g,q);
     for(const q of members(g)){q.spectator=false;q.watching=false;q.ready=false;q.role=null;q.alive=null;q.body=false;q.bodyLocation=null;lobbySpawn(q,q.slot);}
     list();
   }
   else if((g.phase==='lobby'||running(g))&&req.type==='nearbyChat'){
     if(now-(p.lastBubble||0)<1000)return fail('少し待ってから送信してください');
     const msg=clean(req.text,100);
     if(msg){p.lastBubble=now;p.bubble={text:msg,until:now+5000};}
   } else if(g.phase==='lobby'){
     if(req.type==='leaderTransfer'){
       if(p.id!==g.host)return fail('リーダーのみ譲渡できます');
       const next=g.players.get(req.member);
       if(!next?.online||next.spectator||next===p)return fail('パーティーメンバーを選んでください');
       g.host=next.id;
       list();
     }
     if(req.type==='mode'){
       if(p.id!==g.host)return fail('ホストのみ操作できます');
       if(!['shift','fps','who','ski','duel','cups','oxo','arm','frontier'].includes(req.mode))return fail('モードを選んでください');
       if(g.fpsActive||g.whoActive||g.skiActive||g.duelActive||g.tableActive)return fail('対戦中です');
       if((g.mode||'shift')!==req.mode){g.mode=req.mode;for(const q of members(g))q.ready=false;}
     }
     if(req.type==='fpsMap'&&p.id===g.host&&g.mode==='fps'&&!g.fpsActive&&Number.isInteger(req.map)&&req.map>=0&&req.map<arenaNames.length){
       g.fpsMap=req.map;for(const q of members(g))q.ready=false;
     }
     if(req.type==='ready'){
       if(p.skiSeat||connected(g).some(q=>q.skiSeat))return fail('スキージャンプ中です');
       if(g.fpsActive||g.whoActive||g.skiActive||g.duelActive||g.tableActive)return fail('対戦中です');
       if(g.mode==='frontier'){
         if(p.spectator)return fail('ロビーのプレイヤーのみ参加できます');
         tell(p,'frontierLaunch');return respond(cb,null);
       }
       p.ready=!p.ready;
       const squad=connected(g);
       if(['cups','oxo','arm'].includes(g.mode)){
         if(squad.length!==2){p.ready=false;return fail('このゲームは2人で開始できます');}
         if(squad.every(q=>q.ready)){
           const game=g,type=g.mode;
           const seats=table.register(type,squad,()=>{
             game.tableActive=false;
             for(const q of members(game)){q.tableSeat=null;q.ready=false;}
             emit(game);list();
           });
           game.tableActive=true;
           for(const seat of seats){const q=game.players.get(seat.id);q.tableSeat=seat;tell(q,'tableLaunch',{...seat,type});q.tableSeat.type=type;}
           list();
         }
       }
       if(g.mode==='duel'){
         if(squad.length!==2){p.ready=false;return fail('デュエルは2人で開始できます');}
         if(squad.every(q=>q.ready)){
           const game=g;
           const seats=island.register(squad,()=>{
             game.duelActive=false;
             for(const q of members(game)){q.duelSeat=null;q.ready=false;}
             emit(game);list();
           });
           g.duelActive=true;
           for(const seat of seats){const q=g.players.get(seat.id);q.duelSeat=seat;tell(q,'islandLaunch',seat);}
           list();
         }
       }
       if(g.mode==='ski'&&squad.length>4){p.ready=false;return fail('スキージャンプは1〜4人で遊べます');}
       if(g.mode==='ski'&&squad.every(q=>q.ready)){
         const currentGame=g;
         const seats=ski.register(squad,()=>{
           currentGame.skiActive=false;
           for(const q of members(currentGame)){q.skiSeat=null;q.ready=false;}
           emit(currentGame);list();
         });
         g.skiActive=true;
         for(const seat of seats){
           const q=g.players.get(seat.id);q.skiSeat=seat;tell(q,'skiLaunch',seat);
         }
         list();
       }
       if(g.mode==='fps'&&squad.every(q=>q.ready)){
         if(squad.length<2||squad.length>10){p.ready=false;return fail('FPSは2〜10人で開始できます');}
         const currentGame=g;
         const seats=fps.register(squad,g.fpsMap??0,()=>{
           currentGame.fpsActive=false;currentGame.fpsMatch=null;
           for(const q of members(currentGame)){q.fpsSeat=null;q.ready=false;}
           emit(currentGame);list();
         });
         if(!seats)return fail('対戦の開始に失敗しました');
         g.fpsActive=true;g.fpsMatch=seats[0].match;
         for(const seat of seats){
           const q=g.players.get(seat.id);q.fpsSeat=seat;tell(q,'fpsLaunch',seat);
         }
         list();
       }
     }
     if(req.type==='rename'){
       const name=clean(req.name,16);
       if(!name||players(g).some(q=>q!==p&&q.name.toLowerCase()===name.toLowerCase()))return fail('この名前は使用できません');
       p.name=name;
     }
     if(req.type==='settings'&&p.id===g.host){g.impostors=req.impostors===2?2:1;list();}
     if(req.type==='start'&&p.id===g.host){
       const squad=connected(g);
       if(g.mode==='fps'||g.mode==='ski'||g.mode==='duel'||['cups','oxo','arm','frontier'].includes(g.mode))return fail('全員が準備OKすると開始します');
       if(g.whoActive)return fail('Who I AM は対戦中です');
       if(g.mode==='who'){
         if(![2,4].includes(squad.length))return fail('Who I AM は2人（1対1）か4人（2対2）で開始できます');
         const currentGame=g;
         const seats=who.register(squad,g.host,()=>{
           currentGame.whoActive=false;
           for(const q of members(currentGame)){q.whoSeat=null;q.ready=false;}
           emit(currentGame);list();
         });
         if(!seats)return fail('対戦の開始に失敗しました');
         g.whoActive=true;
         for(const seat of seats){
           const q=g.players.get(seat.id);q.whoSeat=seat;tell(q,'whoLaunch',seat);
         }
         emit(g);list();return respond(cb,null);
       }
       if(squad.length<(g.impostors===2?6:4))return fail(g.impostors===2?'6人以上必要です':'4人以上必要です');
       for(const q of players(g).filter(q=>!q.online))remove(g,q);
       g.mapChoices=shuffled(stages.map(stage=>stage.id)).slice(0,3);g.mapVotes=new Map();
       changePhase(g,'mapVote',now,mapVoteDuration);list();
     }
   } else if(g.phase==='mapVote'&&req.type==='mapVote'){
     if(now<g.until&&g.mapChoices.includes(req.choice))g.mapVotes.set(p.id,req.choice);
   } else if(g.meetingShot?.until>now&&meetingPhase(g)){
     return fail('演出が終わるまでお待ちください');
   } else if(req.type==='scan'&&p.role==='seer'&&p.alive&&!p.used&&(running(g)||['talk','vote'].includes(g.phase))){
     const target=g.players.get(req.target);
     if(!target?.alive||!target.online||target===p||running(g)&&(g.blackout>now||g.banana>now||target.cloakUntil-now>cloakWarning))return fail('このプレイヤーは鑑定できません');
     p.used=true;tell(p,'notice',`${target.name}の役職は${roles[target.role]}です`);
   } else if(g.phase==='talk'&&p.alive&&req.type==='skipTalk'){
     if(now-g.phaseAt>=10000){
       g.skips.add(p.id);
       const alive=players(g).filter(q=>q.alive&&q.online);
       if(alive.length&&alive.every(q=>g.skips.has(q.id)))changePhase(g,'vote',now,10000);
     }
   } else if(g.phase==='talk'&&p.alive&&req.type==='chat'){
     if(now>=g.until||now-(p.lastChat||0)<8000||g.messages.length>=100)return fail('次の発言までお待ちください');
     const msg=clean(req.text,120);
     if(msg){g.messages.push({name:p.name,text:msg,speaker:p.id,at:now});p.lastChat=now;}
   } else if(g.phase==='vote'&&p.alive&&req.type==='vote'){
     if(now<g.until&&!g.votes.has(p.id)&&(req.target==='skip'||g.eligible.includes(req.target)))g.votes.set(p.id,req.target);
   } else if(running(g)&&p.alive) {
     const target=g.players.get(req.target);
     const impostor=p.role==='impostor';
     const dark=!impostor&&g.blackout>now;
     if(req.type==='kill'&&(impostor||(p.role==='killer'&&!p.used))){
       if(dark||!target||p===target||!target.alive||target.cloakUntil-now>cloakWarning||target.ventTrip&&!target.ventTrip.arrived&&now-target.ventTrip.at>570||(target.debug?.god&&!(impostor&&target.debug.counter))||now<(target.counterLock||0)||!nearby(target,2.25)||!map.clearAttack(p,target)||(impostor&&(target.role==='impostor'||p.cd.kill>now)))return fail('いまは攻撃できません');
       if(impostor&&target.debug?.counter){
         p.cd.kill=now+15000;
         p.stunFrom=now+counterHitAt;p.stunUntil=now+counterDuration;
         p.counterLock=p.stunUntil;target.counterLock=p.stunUntil;
         for(const participant of [p,target]){participant.input={x:0,z:0};participant.challenge=null;}
         const cut={attacker:p.id,target:target.id,kind:'counter',at:now};
         for(const q of players(g))if(q===p||q===target||nearby(q,19))tell(q,'killcut',cut);
         emit(g);return respond(cb,null);
       }
       if(impostor)p.cd.kill=now+15000;else{p.used=true;if(target.role==='impostor')tell(p,'notice','倒した相手はインポスターでした');}
       dropTask(g,target);leaveBody(target);
       target.death={kind:impostor?'knife':'energy',at:now};
       const cut={attacker:p.id,target:target.id,...target.death};
       for(const q of players(g))if(q===p||q===target||nearby(q,19))tell(q,'killcut',cut);
       wins(g);
     }
     if(req.type==='dark'&&impostor&&p.cd.dark<=now){g.blackout=now+(stageAt(g.stage).sabotage||5000);p.cd.dark=now+80000;for(const q of players(g))if(q.role!=='impostor')q.challenge=null;}
     if(req.type==='banana'&&impostor&&p.cd.banana<=now){g.banana=now+10000;p.cd.banana=now+90000;}
     if(req.type==='cloak'&&impostor&&p.cd.cloak<=now){p.cloakUntil=now+cloakDuration;p.cd.cloak=now+cloakCooldown;}
     if(req.type==='meeting'){
       if(now<g.meetingLockedUntil)return fail('試合開始から1分間は会議を開けません');
       if(dark)return fail('停電中です');
       if(target?.body&&nearby(target.bodyLocation,2.8))openMeeting(g,p,target);
       else if(!req.target&&dist(p,{x:0,z:0})<2.6&&g.meeting<=now)openMeeting(g,p,null);
       else return fail('通報できる場所か、緊急会議ボタンを確認してください');
     }
     if(req.type==='vent'&&impostor&&p.cd.vent<=now){
       const from=map.vents.find(v=>nearby(v,2.5)),to=map.vents[req.choice];
       if(!from||!to||from===to)return fail('別のダクト出口を選んでください');
       for(const q of players(g))if(q!==p&&(dist(q,from)<7||dist(q,to)<7))tell(q,'ventSound');
       p.ventTrip={at:now,to:{x:to.x,z:to.z},arrived:false};
       p.input={x:0,z:0};p.cd.vent=now+3700;
     }
     if(req.type==='escape'){
       if(!g.gateOpen||impostor||!reaches(p,launchButton,1.85))return fail('ゲートの奥にある発進ボタンに近づいてください');
       g.escapeBy={id:p.id,name:p.name};
       changePhase(g,'evacLaunch',now,departureTime);
       emit(g);return respond(cb,null);
     }
     if(req.type==='cancelTask')p.challenge=null;
     if(req.type==='task'&&!dark&&Number.isInteger(req.task)){
       const task=map.tasks[req.task],progress=g.tasks[req.task];
       if(!task||!progress||progress.done)return fail('このタスクはすでに終了しました');
       if(progress.carrier&&progress.carrier!==p.id)return fail('別のプレイヤーが運んでいます');
       if(!nearby(taskTarget(task,progress),taskInteractionRange+.57))return fail('装置に近づいてください');
       p.input={x:0,z:0};
       if(task.type!=='terminal'){
         if(!impostor)physicalTask(task,progress,p);
         if(!openGateIfComplete(g,now))emit(g);
         return respond(cb,null);
       }
       const {mode,values,answers}=terminalChallenge(task.room,task.step,randomInt);
       p.challenge={task:req.task,answers,entered:0,at:now};
       tell(p,'challenge',{task:req.task,name:task.name,mode,values});
     }
     if(req.type==='taskKey'&&!dark&&p.challenge){
       const c=p.challenge,progress=g.tasks[c.task],task=map.tasks[c.task];
       if(progress.done||now-c.at>90000||!nearby(taskTarget(task,progress),taskInteractionRange+.57)){p.challenge=null;tell(p,'taskStatus',{done:true,text:'この操作は終了しました'});return;}
       if(!Number.isInteger(req.key)||req.key<0||req.key>16)return;
       if(req.key!==c.answers[c.entered])c.entered=0;else c.entered++;
       if(c.entered===c.answers.length){
         p.challenge=null;
         if(!impostor)progress.done=true;
         tell(p,'taskStatus',{done:true,text:'タスク完了'});
         if(openGateIfComplete(g,now))return respond(cb,null);
       }else tell(p,'taskStatus',{progress:c.entered});
     }

   }
   emit(g);respond(cb,null);
 });
 socket.on('disconnect',()=>{
   if(!g||p.socket!==socket.id)return;
   if(p.duelSeat)island.release(p.duelSeat);
   if(p.tableSeat)table.release(p.tableSeat);
   p.online=false;p.offline=time();p.input={x:0,z:0};p.challenge=null;
   if(g.host===p.id)g.host=party(g)[0]?.id||p.id;
   emit(g);list();
 });
});
setInterval(()=>{
 const now=time();
 for(const g of games.values()){
   const phase=g.phase;let moving=false,reveal=false;
   for(const p of members(g))if(!p.online&&now-p.offline>120000){
     if(p.spectator||g.phase==='lobby'||g.phase==='end'){remove(g,p);list();}
     else if(p.alive&&running(g)){dropTask(g,p);leaveBody(p);}
   }
   if(!members(g).some(p=>p.online)&&members(g).every(p=>now-p.offline>120000)){games.delete(g.code);list();continue;}
   if(now>=g.until){
     if(g.phase==='mapVote')startFlight(g,now);
     else if(g.phase==='countdown')changePhase(g,'flight',now,6000);
     else if(g.phase==='flight')changePhase(g,'arrival',now,1000);
     else if(g.phase==='arrival')startRound(g,now);
     else if(g.phase==='gateOpening'){changePhase(g,'play',now,0);emit(g);}
     else if(g.phase==='evacLaunch'){finish(g,'エージェント',g.escapeBy.name+' が脱出に成功');emit(g);}
     else if(g.phase==='report')changePhase(g,'talk',now,40000);
     else if(g.phase==='talk')changePhase(g,'vote',now,10000);
     else if(g.phase==='vote')resolve(g,now);
     else if(g.phase==='result'){
       changePhase(g,'play',now,0);g.meeting=now+30000;g.cinema=null;g.report=null;
       players(g).forEach((p,i)=>{p.body=false;p.bodyLocation=null;if(p.alive)spawn(p,i,g.stage);});
       recordRoster(g);wins(g);
     }
   }
   if(g.phase==='result'&&g.cinema?.type==='eject'&&!g.cinema.escaped&&now-g.cinema.at>=ejectionForStage(g.stage).revealAt&&!g.cinema.role){
     g.cinema.role=g.players.get(g.cinema.target)?.role;reveal=true;
   }
   if(moveAllowed(g)){
     const map=rulesAt(g.stage),listeners=party(g);
     for(const p of members(g)){
       if(p.spectator&&!p.watching)continue;
       if(p.ventTrip){
         moving=true;
         const age=now-p.ventTrip.at;
         if(age>=2440&&!p.ventTrip.arrived){Object.assign(p,p.ventTrip.to);p.ventTrip.arrived=true;}
         if(age>=3070)p.ventTrip=null;
         continue;
       }
       if(!p.online||now-(p.lastInput||0)>500){p.input={x:0,z:0};continue;}
       if(Number.isSafeInteger(p.input.seq))p.moveAck=p.input.seq;
       const speed=movementSpeed(p.input.sprint,running(g)&&!p.alive)*movementTick/1000;
       const x=p.input.x*speed,z=p.input.z*speed;
       moving||=Math.abs(x)+Math.abs(z)>.002;
       if(running(g)){
         const beforeX=p.x,beforeZ=p.z;
         map.movePlayer(p,x,z);
         if(p.alive&&(p.nextFootstep||0)<=now&&Math.hypot(p.x-beforeX,p.z-beforeZ)>.065){
           p.nextFootstep=now+(p.input.sprint?290:430);
           const stage=stageAt(g.stage);
           const surface=stage.id===2&&stage.roomAt(p.x,p.z)<0?'snow':stage.id===1&&stage.roomAt(p.x,p.z)===5?'deck':'metal';
           for(const listener of listeners){
             if(listener===p||listener.spectator&&!listener.watching)continue;
             const distance=dist(p,listener);
             if(distance>=9||!map.visible(p,listener))continue;
             const bearing=Math.atan2(p.x-listener.x,p.z-listener.z)-(listener.angle||0);
             io.to(listener.socket).volatile.emit('footstep',{surface,gain:(1-distance/9)**2,pan:Math.sin(bearing)});
           }
         }
         if(g.gateOpen&&crossGate(p,map.exit,now,map.canOccupy)){p.input={x:0,z:0};emit(g);}
       }
       else loungeMove(p,x,z);
     }
     if(running(g))wins(g);
   }
   if(phase!==g.phase||reveal){emit(g);}
   else if(moving||g.wasMoving||now-(g.lastStateAt||0)>=235){emit(g,{periodic:true});}
   g.wasMoving=moving;
 }
},movementTick);
http.listen(process.env.PORT||3000,process.env.HOST||'0.0.0.0');
