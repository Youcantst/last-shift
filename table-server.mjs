import {randomBytes,randomInt} from 'node:crypto';
import {freshGrid,supplies,canPlace,winningLine,hasMoves} from './public/table/rules.mjs';
const token=()=>randomBytes(24).toString('hex');
export function attachTable(io){
 const matches=new Map();
 function finish(game){
   if(!matches.delete(game.id))return;
   for(const p of game.players)p.socket?.emit('tableEnd');
   game.onFinish();
 }
 function round(game,now){
   game.board=freshGrid();game.turn=(game.lead+game.round)%2;game.round++;
   game.phase='play';game.start=now;game.winner=null;game.line=null;game.move=null;
   for(const p of game.players){p.stock=supplies();p.selected=0;}
 }
 function snapshot(game,now){
   const players=game.players.map(({id,name,suit,side,stock,selected,skip})=>({id,name,suit,side,stock,selected,skip}));
   for(const p of game.players)p.socket?.emit('tableState',{
     game:game.type,phase:game.phase,players,self:p.side,board:game.board,turn:game.turn,round:game.round,
     score:game.score,start:game.start,until:game.until,now,move:game.move,winner:game.winner,line:game.line,
   });
 }
 function resolveMove(game,now){
   const line=winningLine(game.board),winner=line?game.board[line[0]].side:null;
   if(line||!game.players.some(p=>hasMoves(game.board,p.stock,game.type))){
     game.winner=winner;game.line=line??null;
     if(winner!==null)game.score[winner]++;
     game.phase=game.type==='cups'&&winner!==null&&game.score[winner]>=3?'complete':'roundResult';
     game.until=now+2600;
   }else{
     game.phase='play';
     const other=1-game.turn;
     if(hasMoves(game.board,game.players.find(p=>p.side===other).stock,game.type))game.turn=other;
   }
 }
 io.on('connection',socket=>{
   let game,player;
   const active=()=>!!(game&&matches.has(game.id));
   socket.on('tableJoin',(seat,ack)=>{
     if(player||typeof ack!=='function')return;
     const candidate=matches.get(seat?.match),p=candidate?.players.find(entry=>entry.access===seat?.access);
     if(!p||p.socket)return ack('ロビーから入り直してください');
     game=candidate;player=p;p.socket=socket;ack(null);
     const now=Date.now();
     if(game.phase==='waiting'&&game.players.every(q=>q.socket)){
       game.phase='intro';game.start=now;game.until=now+9000;
     }
     snapshot(game,now);
   });
   socket.on('tableSkip',()=>{
     if(!active()||game.phase!=='intro'||player.skip)return;
     player.skip=true;
     const now=Date.now();
     if(game.players.every(p=>p.skip))round(game,now);
     snapshot(game,now);
   });
   socket.on('tableSelect',size=>{
     if(!active()||game.type!=='cups'||game.phase!=='play'||game.turn!==player.side)return;
     if(!Number.isInteger(size)||size<1||size>3||!player.stock[size])return;
     player.selected=size;snapshot(game,Date.now());
   });
   socket.on('tablePlace',index=>{
     if(!active()||game.phase!=='play'||game.turn!==player.side)return;
     const size=game.type==='oxo'?1:player.selected;
     if(!canPlace(game.board,player.stock,game.type,index,size))return;
     const now=Date.now();
     game.move={index,size,side:player.side,start:now};
     game.phase='placing';game.until=now+(game.type==='cups'?850:550);
     snapshot(game,now);
   });
   socket.on('tableLeave',()=>{if(active())finish(game);});
   socket.on('disconnect',()=>{if(active())finish(game);});
 });
 const timer=setInterval(()=>{
   const now=Date.now();
   for(const game of matches.values()){
     if(game.phase==='waiting'&&now>=game.until){finish(game);continue;}
     if(game.phase==='intro'&&now>=game.until){round(game,now);snapshot(game,now);}
     if(game.phase==='placing'&&now>=game.until){
       const {index,size,side}=game.move;
       game.board[index]={side,size};
       const p=game.players.find(p=>p.side===side);
       if(game.type==='cups')p.stock[size]--;
       p.selected=0;game.move=null;
       resolveMove(game,now);snapshot(game,now);
     }
     if(game.phase==='roundResult'&&now>=game.until){round(game,now);snapshot(game,now);}
   }
 },50);
 timer.unref();
 return {
   register(type,squad,onFinish){
     const id=token(),flip=randomInt(2);
     const players=squad.map((p,index)=>({id:p.id,name:p.name,suit:p.suit,side:index^flip,access:token(),stock:supplies(),selected:0,skip:false}));
     matches.set(id,{id,type,players,onFinish,phase:'waiting',until:Date.now()+30000,round:0,board:freshGrid(),score:[0,0],lead:randomInt(2)});
     return players.map(p=>({id:p.id,match:id,access:p.access}));
   },
   release(seat){const game=matches.get(seat?.match);if(game?.players.some(p=>p.access===seat.access))finish(game);},
 };
}
