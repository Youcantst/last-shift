import {hallSpawn} from './public/deck.mjs';
import express from 'express';
import {createServer} from 'node:http';
import {randomBytes, randomInt} from 'node:crypto';
import {Server} from 'socket.io';
import {roles,rooms,jobs,locations,templates,movePlayer,clearAttack,visible,panel,exit,mining,applyMining,terminalChallenge} from './public/rules.mjs';

const app=express(), http=createServer(app), io=new Server(http,{maxHttpBufferSize:8192});
app.use('/vendor',express.static('node_modules/three/build'));
app.use(express.static('public'));
const games=new Map();
const time=()=>Date.now();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const id=()=>randomBytes(18).toString('hex');
const players=g=>[...g.players.values()];
const running=g=>g.phase==='play';
const clean=(value,n)=>typeof value==='string'?value.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):'';
const publicList=()=>[...games.values()].filter(g=>g.phase==='lobby'&&g.public&&g.players.size<8&&players(g).some(p=>p.online)).map(g=>({code:g.code,title:g.title,count:g.players.size,impostors:g.impostors}));
const list=()=>io.emit('rooms',publicList());
const spawn=(p,i)=>{Object.assign(p,hallSpawn(i));p.input={x:0,z:0};};
const tell=(p,event,data)=>{if(p.online)io.to(p.socket).emit(event,data)};
function view(g,p) {
 return {code:g.code,title:g.title,public:g.public,impostors:g.impostors,host:g.host,phase:g.phase,end:g.end,introUntil:g.introUntil,
   blackout:g.blackout,banana:g.banana,meeting:g.meeting,until:g.until,eligible:g.eligible?.length,
   ore:g.ore,now:time(),vote:g.votes?.get(p.id),messages:g.messages,cinema:g.cinema,
   tasks:g.tasks.map(({step,ready})=>({step,ready})),
   players:players(g).map(q=>{
     const location=q.alive?q:q.bodyLocation;
     const moving=Math.hypot(q.input.x,q.input.z)>0.01;
     return {id:q.id,name:q.name,slot:q.slot,ready:q.ready,online:q.online,x:location?.x??0,z:location?.z??0,angle:location?.angle??0,
       alive:q.alive,body:q.body,marked:q.marked,pick:q.pick,load:q.load,swing:q.swing,fracture:q.fracture,death:q.death,
       ally:p.role==='impostor'&&q.role==='impostor',moving:!!q.alive&&moving,sprinting:!!q.alive&&moving&&q.input.sprint===true,
       ghost:p.alive===false&&q.alive===false?{x:q.x,z:q.z,angle:q.angle,moving,sprinting:moving&&q.input.sprint===true}:undefined};
   }),
   me:{id:p.id,role:p.role,used:p.used,cd:p.cd}};
}
function emit(g){ for(const p of players(g))tell(p,'state',view(g,p)); }
function stop(g){for(const p of players(g))p.input={x:0,z:0};}
function finish(g,winner,why){g.phase='end';g.end={winner,why,roles:players(g).map(p=>({name:p.name,role:p.role}))};stop(g);}
function leaveBody(p){
 p.bodyLocation={x:p.x,z:p.z,angle:p.angle};
 p.alive=false;p.body=true;p.input={x:0,z:0};p.challenge=null;
}
function wins(g){
 const alive=players(g).filter(p=>p.alive);
 if(!alive.some(p=>p.role==='impostor'))finish(g,'エージェント','インポスターを全員排除');
 else if(!alive.some(p=>p.role!=='impostor'))finish(g,'インポスター','エージェント陣営が全滅');
}
function openMeeting(g,p,body){
 g.phase='talk';g.until=time()+40000;g.eligible=players(g).filter(q=>q.alive).map(q=>q.id);
 g.messages=[];g.votes=new Map();g.meetingLabel=body?`${p.name}が${body.name}を通報`:`${p.name}が緊急会議を招集`;
 g.messages.push({name:'管制',text:g.meetingLabel});g.blackout=0;g.banana=0;stop(g);
 for(const q of players(g))q.challenge=null;
}
function resolve(g,now){
 const counts=new Map();
 for(const vote of g.votes.values())if(vote!=='skip')counts.set(vote,(counts.get(vote)||0)+1);
 const rank=[...counts].sort((a,b)=>b[1]-a[1]);
 const top=rank[0];
 const p=top&&top[1]>=g.eligible.length/2&&top[1]>(rank[1]?.[1]||0)?g.players.get(top[0]):null;
 g.phase='result';g.until=now+(p?5000:2500);
 if(!p){g.cinema={type:'skip'};return;}
 const voters=[...g.votes].filter(([,v])=>v===p.id).map(([v])=>v);
 p.alive=false;
 g.cinema={type:'eject',target:p.id,shooter:voters[randomInt(voters.length)],role:p.role,votes:top[1],at:now};
}
function remove(g,p){
 g.players.delete(p.id);
 if(g.host===p.id)g.host=players(g).find(q=>q.online)?.id||players(g)[0]?.id;
 if(!g.players.size)games.delete(g.code);
}
io.on('connection',socket=>{
 let g,p;
 socket.emit('rooms',publicList());
 const attach=(game,player)=>{
   g=game;p=player;p.online=true;p.socket=socket.id;p.offline=0;
   socket.emit('joined',{code:g.code,token:p.token});emit(g);list();
 };
 const respond=(cb,result)=>{if(typeof cb==='function')cb(result)};
 socket.on('enter',(req,cb)=>{
   if(g||!req||typeof req!=='object')return;
   const name=clean(req.name,16);
   if(req.mode==='resume'){
     const game=games.get(req.code), q=game&&players(game).find(candidate=>candidate.token===req.token);
     if(!q)return respond(cb,'再接続できる部屋がありません');
     if(q.online)io.sockets.sockets.get(q.socket)?.disconnect(true);
     attach(game,q);return respond(cb,null);
   }
   if(!name)return respond(cb,'名前を入力してください');
   let game;
   if(req.mode==='create'){
     if(games.size>=300)return respond(cb,'現在部屋を作成できません');
     let code;do{code=randomBytes(3).toString('hex').toUpperCase()}while(games.has(code));
     game={code,title:clean(req.title,30)||`${name}の基地`,public:req.public===true,impostors:req.impostors===2?2:1,
       phase:'lobby',players:new Map(),tasks:[],meeting:0};
     games.set(code,game);
   }else game=games.get(clean(req.code,6).toUpperCase());
   if(!game||game.phase!=='lobby'||game.players.size>=8)return respond(cb,'入室できる部屋がありません');
   if(players(game).some(q=>q.name.toLowerCase()===name.toLowerCase()))return respond(cb,'その名前は使用中です');
   const slot=Array.from({length:8},(_,i)=>i).find(i=>!players(game).some(q=>q.slot===i));
   const player={id:id(),token:id(),name,slot,ready:false,online:true,input:{x:0,z:0},x:0,z:0};
   game.players.set(player.id,player);game.host??=player.id;
   attach(game,player);respond(cb,null);
 });
 socket.on('leave',()=>{if(!g||p.socket!==socket.id)return;if(g.phase==='lobby'||g.phase==='end'){remove(g,p);list();}else{p.online=false;p.offline=time();p.input={x:0,z:0};}g=null;p=null;list();});
 socket.on('act',(req,cb)=>{
   if(!g||!p||p.socket!==socket.id||!req||typeof req!=='object')return;
   const now=time(), fail=msg=>respond(cb,msg), nearby=(q,r)=>dist(p,q)<r&&visible(p,q);
   if(running(g)&&g.introUntil>now)return respond(cb,null);
   if(req.type==='move'){
     if(running(g)&&Number.isFinite(req.x)&&Number.isFinite(req.z)&&Math.hypot(req.x,req.z)<=1.01){
       p.input={x:req.x,z:req.z,sprint:req.sprint===true};p.lastInput=now;if(Number.isFinite(req.angle))p.angle=Math.atan2(Math.sin(req.angle),Math.cos(req.angle));
     }
     return;
   }
   if(g.phase==='end'&&req.type==='replay'&&p.id===g.host){
     g.phase='lobby';g.end=null;g.cinema=null;g.tasks=[];g.messages=[];g.votes=null;g.blackout=0;g.banana=0;
     for(const q of players(g)){q.ready=false;q.role=null;q.alive=null;q.body=false;q.bodyLocation=null;}
     list();
   }
   else if(g.phase==='lobby'){
     if(req.type==='ready')p.ready=!p.ready;
     if(req.type==='rename'){
       const name=clean(req.name,16);
       if(!name||players(g).some(q=>q!==p&&q.name.toLowerCase()===name.toLowerCase()))return fail('この名前は使用できません');
       p.name=name;
     }
     if(req.type==='settings'&&p.id===g.host){g.impostors=req.impostors===2?2:1;list();}
     if(req.type==='start'&&p.id===g.host){
       const squad=players(g);
       if(squad.length<(g.impostors===2?6:4))return fail(g.impostors===2?'6人以上必要です':'4人以上必要です');
       if(squad.some(q=>!q.online||(q!==p&&!q.ready)))return fail('全員の接続と準備を確認してください');
       for(let i=squad.length-1;i>0;i--){const j=randomInt(i+1);[squad[i],squad[j]]=[squad[j],squad[i]];}
       squad.forEach((q,i)=>{spawn(q,i);q.alive=true;q.body=false;q.bodyLocation=null;q.marked=false;q.role=i<g.impostors?'impostor':i===g.impostors?'seer':i===g.impostors+1?'killer':'agent';q.cd={kill:0,dark:0,banana:0};q.used=false;q.challenge=null;q.pick=false;q.load=0;q.swing=0;q.fracture=null;q.death=null;});
       g.ore={done:0,veins:[0,0,0]};g.tasks=rooms.map(()=>({step:0,ready:0}));g.phase='play';g.introUntil=now+4800;g.meeting=0;g.blackout=0;g.banana=0;list();
     }
   } else if(g.phase==='talk'&&p.alive&&req.type==='chat'){
     if(now>=g.until||now-(p.lastChat||0)<900||g.messages.length>=100)return;
     const row=Object.hasOwn(templates,req.group)&&templates[req.group][req.row];
     if(!Array.isArray(row)||!Array.isArray(req.values)||req.values.length!==row.length-1)return;
     let i=0,valid=true;
     const msg=row[0].replace(/\{([ptl])\}/g,(_,key)=>{
       const value=req.values[i++];
       const entry=key==='p'?g.players.get(value)?.name:(key==='t'?jobs:locations)[value];
       if(typeof entry!=='string'){valid=false;return '';}return entry;
     });
     if(valid){g.messages.push({name:p.name,text:msg});p.lastChat=now;}
   } else if(g.phase==='vote'&&p.alive&&req.type==='vote'){
     if(now<g.until&&!g.votes.has(p.id)&&(req.target==='skip'||g.eligible.includes(req.target)))g.votes.set(p.id,req.target);
   } else if(running(g)&&p.alive===false&&req.type==='lift') {
     if(!applyMining(p,g.ore,'impostor',now,req))return fail('リフトに近づいてください');
     p.input={x:0,z:0};
   } else if(running(g)&&p.alive) {
     const target=g.players.get(req.target);
     const impostor=p.role==='impostor';
     const dark=!impostor&&g.blackout>now;
     if(req.type==='kill'&&(impostor||(p.role==='killer'&&!p.used))){
       if(dark||!target||p===target||!target.alive||!nearby(target,2.25)||!clearAttack(p,target)||(impostor&&(target.role==='impostor'||p.cd.kill>now)))return fail('いまは攻撃できません');
       if(impostor)p.cd.kill=now+15000;else{p.used=true;if(target.role==='impostor')tell(p,'notice','倒した相手はインポスターでした');}
       leaveBody(target);
       target.death={kind:impostor?'knife':'energy',at:now};
       const cut={attacker:p.id,target:target.id,...target.death};
       for(const q of players(g))if(q===p||q===target||nearby(q,19))tell(q,'killcut',cut);
       wins(g);
     }
     if(req.type==='dark'&&impostor&&p.cd.dark<=now){g.blackout=now+5000;p.cd.dark=now+80000;for(const q of players(g))if(q.role!=='impostor')q.challenge=null;}
     if(req.type==='banana'&&impostor&&p.cd.banana<=now){g.banana=now+10000;p.cd.banana=now+90000;}
     if(req.type==='scan'&&p.role==='seer'&&!p.used&&!dark&&target?.alive&&p!==target&&g.banana<=now){p.used=true;tell(p,'notice',`${target.name}の役職は${roles[target.role]}です`);}
     if(req.type==='meeting'){
       if(dark||g.meeting>now)return fail('いまは会議を開けません');
       if(target?.body&&target.bodyLocation&&nearby(target.bodyLocation,2.8))openMeeting(g,p,target);
       else if(!target&&dist(p,{x:0,z:0})<2.6)openMeeting(g,p,null);
       else return fail('ボタンか死体に近づいてください');
     }
     if(!dark&&['lift','pickaxe','mine','deposit'].includes(req.type)){
       if(!applyMining(p,g.ore,p.role,now,req))return fail('この場所では操作できません');
       p.input={x:0,z:0};
     }
     if(req.type==='escape'&&!impostor&&!dark&&nearby(exit,2.7)&&g.ore.done>=mining.quota&&g.tasks.every(t=>t.step===4))finish(g,'エージェント','タスク完了・脱出成功');
     if(req.type==='cancelTask')p.challenge=null;
     if(req.type==='task'&&!dark){
       const room=rooms[req.room],task=g.tasks[req.room];
       if(!room||!task||task.step===4||task.ready>now||!nearby(panel(room),2.8))return fail('端末に近づくか、処理完了を待ってください');
       const {mode,values,answers}=terminalChallenge(req.room,task.step,randomInt);
       p.challenge={room:req.room,step:task.step,answers, entered:0,at:now};
       tell(p,'challenge',{room:req.room,name:room.jobs[task.step],mode,values});
     }
     if(req.type==='taskKey'&&!dark&&p.challenge){
       const c=p.challenge,t=g.tasks[c.room];
       if(t.step!==c.step||t.ready>now||now-c.at>90000||!nearby(panel(rooms[c.room]),2.8)){p.challenge=null;tell(p,'taskStatus',{done:true,text:'この操作は終了しました'});return;}
       if(!Number.isInteger(req.key)||req.key<0||req.key>16)return;
       if(req.key!==c.answers[c.entered])c.entered=0;else c.entered++;
       if(c.entered===c.answers.length){
         p.challenge=null;
         if(!impostor)t.ready=now+[250000,260000,270000,270000][c.step];
         tell(p,'taskStatus',{done:true,text:'操作完了'});
       }else tell(p,'taskStatus',{progress:c.entered});
     }
   }
   emit(g);respond(cb,null);
 });
 socket.on('disconnect',()=>{
   if(!g||p.socket!==socket.id)return;
   p.online=false;p.offline=time();p.input={x:0,z:0};p.challenge=null;list();
 });
});
setInterval(()=>{
 const now=time();
 for(const g of games.values()){
   for(const p of players(g))if(!p.online&&now-p.offline>120000){
     if(g.phase==='lobby'||g.phase==='end'){remove(g,p);list();}
     else if(p.alive&&running(g)){leaveBody(p);p.marked=true;}
   }
   if(!players(g).some(p=>p.online)&&players(g).every(p=>now-p.offline>120000)){games.delete(g.code);list();continue;}
   if(g.phase==='talk'&&now>=g.until){g.phase='vote';g.until+=10000;}
   if(g.phase==='vote'&&now>=g.until)resolve(g,now);
   if(g.phase==='result'&&now>=g.until){
     g.phase='play';g.meeting=now+70000;g.cinema=null;
     players(g).forEach((p,i)=>{p.body=false;p.bodyLocation=null;if(p.alive)spawn(p,i);});
     wins(g);
   }
   if(running(g)){
     for(const task of g.tasks)if(task.ready&&now>=task.ready){task.step++;task.ready=0;}
     for(const p of players(g)){
       if(!p.online||now-(p.lastInput||0)>250){p.input={x:0,z:0};continue;}
       const speed=p.input.sprint?.321:.205;
       const x=p.input.x*speed,z=p.input.z*speed;

       movePlayer(p,x,z);
     }
     wins(g);
   }
   emit(g);
 }
},56);
http.listen(process.env.PORT||3000,'0.0.0.0');
