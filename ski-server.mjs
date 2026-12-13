import {replayFrame} from './public/ski/replay.mjs';
import {randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {clamp,newRun,stepRun,pressJump,skis} from './public/ski/course.mjs';
const token=()=>randomBytes(24).toString('hex');
const boardOrder=(a,b)=>b.distance-a.distance||a.at-b.at;
export function attachSki(io,app){
 const file=resolve(process.env.SKI_SAVE_FILE||'data/ski-jump.json');
 let data={board:[],profiles:{}};
 try{data=JSON.parse(readFileSync(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 const matches=new Map();
 function save(){
   mkdirSync(dirname(file),{recursive:true});
   writeFileSync(file+'.tmp',JSON.stringify(data));
   renameSync(file+'.tmp',file);
 }
 app.get('/ski/records',(_req,res)=>res.json(data.board.map(({name,distance,at,id},i)=>({name,distance,at,id,rank:i+1}))));
 app.get('/ski/replay/:id',(req,res)=>{
   const row=data.board.find(r=>r.id===req.params.id);
   if(!row?.replay)return res.sendStatus(404);
   res.json(row.replay);
 });
 const profile=p=>data.profiles[p.key]??={coins:0,owned:['summit'],selected:'summit',best:0};
 function finish(m){
   if(!matches.delete(m.id))return;
   for(const p of m.players)completeReplay(p);
   m.onFinish();
   for(const p of m.players)p.socket?.emit('skiEnd');
 }
 function start(m,now){
   m.round++;m.attempt++;m.elapsed=0;m.phase='count';m.goAt=now+(m.ghost?3000:9700);
   for(const p of m.players){
     p.run=newRun();p.input={lean:0,side:0};p.reward=0;p.personalBest=false;p.rank=0;p.scored=false;p.recordRow=null;p.frames=[replayFrame(p.run)];
   }
 }
 function record(p){
   p.scored=true;
   if(!p.run.distance)return;
   const stats=profile(p),distance=p.run.distance;
   p.reward=Math.floor(distance/1000)*(p.run.clean?2:1);
   p.personalBest=distance>stats.best;stats.best=Math.max(distance,stats.best);stats.coins+=p.reward;
   const row={name:p.name,distance,at:Date.now(),id:token(),replay:{name:p.name,distance,suit:p.suit,board:stats.selected,frames:[...p.frames]}};
   p.recordRow=row;
   data.board.push(row);data.board.sort(boardOrder);data.board.length=Math.min(50,data.board.length);
   p.rank=data.board.includes(row)?data.board.indexOf(row)+1:0;
   try{save();}catch(e){console.error('Ski records could not be saved:',e.message);}
 }
 function completeReplay(p){
   const row=p.recordRow;
   if(!row||!data.board.includes(row)||p.frames.length===row.replay.frames.length)return;
   row.replay.frames=[...p.frames];
   try{save();}catch(e){console.error('Ski replay could not be saved:',e.message);}
 }
 io.on('connection',socket=>{
   let m,p;
   socket.on('skiJoin',(req,ack)=>{
     if(typeof ack!=='function'||p)return;
     const match=matches.get(req?.match),seat=match?.players.find(q=>q.access===req?.access);
     if(!seat||seat.socket||!/^[a-f0-9]{64}$/.test(req?.key||'')||(seat.key&&seat.key!==req.key))return ack('ロビーから入り直してください');
     m=match;p=seat;p.key=req.key;p.socket=socket;p.offline=0;profile(p);
     ack(null);
   });
   socket.on('skiInput',req=>{
     if(!p||!matches.has(m.id)||m.phase!=='play')return;
     if(!Number.isFinite(req?.lean)||!Number.isFinite(req?.side))return;
     p.input={lean:clamp(req.lean,-1,1),side:clamp(req.side,-1,1)};p.inputAt=Date.now();
   });
   socket.on('skiJump',()=>{if(p&&matches.has(m.id)&&m.phase==='play'&&!p.run.done)pressJump(p.run);});
   socket.on('skiSkipIntro',()=>{
     if(p&&matches.has(m.id)&&!p.left&&m.phase==='count'&&m.maxRounds===1)m.goAt=Math.min(m.goAt,Date.now()+3000);
   });
   socket.on('skiContinue',()=>{
     if(!p||!matches.has(m.id)||m.phase!=='result')return;
     p.next=true;
     if(m.players.every(q=>q.left||q.next)){
       for(const q of m.players)q.next=false;
       if(m.maxRounds===1)for(const q of m.players){q.results=[];m.round=0;}
       if(m.round<m.maxRounds)start(m,Date.now());else finish(m);
     }
   });
   socket.on('skiEquip',(id,ack)=>{
     if(!p||!matches.has(m.id)||typeof ack!=='function')return;
     if(!['waiting','result'].includes(m.phase))return ack('滑走が終わってから変更できます');
     const item=skis.find(s=>s.id===id);if(!item)return ack('スキー板を選択してください');
     const stats=profile(p),before={...stats,owned:[...stats.owned]};
     if(!stats.owned.includes(id)){
       if(stats.coins<item.cost)return ack('コインが足りません');
       stats.coins-=item.cost;stats.owned.push(id);
     }
     stats.selected=id;
     try{save();ack(null);}catch(e){Object.assign(stats,before);ack('保存できませんでした');}
   });
   socket.on('disconnect',()=>{
     if(!p||p.socket!==socket||!matches.has(m.id))return;
     if(m.players.length===2){finish(m);return;}
     p.socket=null;p.offline=Date.now();p.input={lean:0,side:0};
   });
 });
 const timer=setInterval(()=>{
   const now=Date.now();
   for(const m of matches.values()){
     if(m.phase==='waiting'){
       if(m.players.every(p=>p.socket))start(m,now);
       else if(now-m.created>30000){finish(m);continue;}
     }
     for(const p of m.players)if(p.offline&&now-p.offline>9000)p.left=true;
     if(m.players.every(p=>p.left)){finish(m);continue;}
     if(m.phase==='count'&&now>=m.goAt)m.phase='play';
     if(m.phase==='play'){
       m.elapsed+=.025;
       for(const p of m.players){
         if(p.left){p.run.done=true;p.run.invalid=!p.run.landed;continue;}
         if(p.run.done)continue;
         stepRun(p.run,now-p.inputAt<220?p.input:{lean:0,side:0},.025);
         p.frames.push(replayFrame(p.run));
         if((p.run.landed||p.run.done)&&!p.scored)record(p);
         if(p.run.done)completeReplay(p);

       }
       if(m.players.every(p=>p.run.done)){
         for(const p of m.players)p.results.push(p.run.distance);
         m.phase='result';m.resultAt=now;
       }
     }
     if(m.phase==='result'&&m.maxRounds>1&&m.round<m.maxRounds&&now-m.resultAt>=12000){
       for(const q of m.players)q.next=false;
       start(m,now);
     }
     if(now-m.synced<65)continue;
     m.synced=now;
     const players=m.players.map((p,i)=>({id:p.id,lane:i,name:p.name,suit:p.suit,slot:p.slot,run:p.run,board:p.key?profile(p).selected:'summit',results:p.results,left:p.left,ready:p.next}));
     for(const p of m.players)if(p.socket)p.socket.volatile.emit('skiState',{
       now,phase:m.phase,goAt:m.goAt,elapsed:m.elapsed,round:m.round,attempt:m.attempt,maxRounds:m.maxRounds,players,
       self:p.id,ghost:m.ghost?.id,stats:profile(p),reward:p.reward,rank:p.rank,personalBest:p.personalBest
     });
   }
 },25);timer.unref();
 return {
   register(squad,onFinish,recordId){
     const ghost=recordId&&data.board.find(row=>row.id===recordId&&row.replay?.frames.length);
     if(recordId&&!ghost)return null;
     const id=token();
     const players=squad.map(({id,name,suit,slot})=>({id,name,suit,slot,access:token(),run:newRun(),results:[],input:{lean:0,side:0}}));
     matches.set(id,{id,players,onFinish,ghost,phase:'waiting',created:Date.now(),round:0,attempt:0,maxRounds:players.length===1?1:5,synced:0});
     return players.map(p=>({id:p.id,match:id,access:p.access,ghost:ghost?.id}));
   },
   release(seat){
     const m=matches.get(seat?.match),p=m?.players.find(q=>q.access===seat.access);
     if(!p)return;
     if(m.players.length===2){finish(m);return;}
     p.left=true;p.socket?.disconnect();
     if(m.players.every(q=>q.left))finish(m);
   }
 };
}
