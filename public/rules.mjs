import {insideRefuge} from './escape.mjs';
import {importedSuits,newOriginalSuits,expansionSuits} from './avatar-library.mjs';
import {stages,stageAt,maxPlayers,terminalPoint,localPoint} from './deck.mjs';
export {maxPlayers};
export const suits=[
 {name:'軌道クルー',shell:0xd1dae3,visor:0x264364,shape:0},
 {name:'船外作業員',shell:0xcd7850,visor:0x432c32,shape:1},
 {name:'極地探査員',shell:0x86a6bf,visor:0x223e61,shape:2},
 {name:'夜間整備員',shell:0x45465e,visor:0x30284b,shape:1},
 {name:'救助隊員',shell:0xc9b67d,visor:0x474030,shape:2},
 {name:'通信士',shell:0x569194,visor:0x173e47,shape:0},
 ];
for(const suit of [...importedSuits,...newOriginalSuits,...expansionSuits])suits[suit.id]=suit;
const formerSuits={6:1,8:4,9:5,10:2,11:3,13:0};
export const suitIndex=value=>Number.isInteger(value)?suits[value]?value:formerSuits[value]??0:0;
export const roles={agent:'エージェント',seer:'シーカー',killer:'キラー',impostor:'インポスター'};
export const colors=['#53dcf7','#f87c72','#b293fb','#65deaa','#f4bf63','#ed89c0','#aabefa','#e3e9f1','#bdc975','#f6a47e','#8bb7bc','#c79594','#90dafa','#e9aa79','#c5b7ff','#95e9ba','#efd489','#d68fbe','#bdd1ff','#ffddc3','#b3dc80','#ebb9a0','#9ae0d7','#d2af86'];
export const marks=['◆','●','▲','✚','★','■','✦','⬟','◉','✧','◈','◇','⬢','⬣','▣','✜','✸','▤','✿','▥','◎','✷','▰','◈'];
const roomInfo = [
  {name:'配電室', color:0xffbd63, x:-12,z:-16, jobs:['配線接続','電圧調整','蓄電池診断','供給系統同期']},
  {name:'通信室', color:0x63d9ff, x:12,z:-16, jobs:['周波数調整','信号符号照合','アンテナ校正','救難信号送信']},
  {name:'温室', color:0x63e4a7, x:-12,z:0, jobs:['灌水調整','種子仕分け','空気循環診断','酸素供給再開']},
  {name:'整備室', color:0xff8c7a, x:12,z:0, jobs:['歯車組み付け','冷却部品交換','圧力負荷試験','冷却系切替']},
  {name:'観測室', color:0xb59aff, x:-12,z:16, jobs:['レンズ校正','星図照合','センサー排熱','航路確定']},
  {name:'格納庫', color:0x8eafff, x:12,z:16, jobs:['荷物仕分け','ポッド固定解除','エンジン起動試験','脱出ポッド認証']},
  {name:'医務室', color:0xe0e8ee, x:-12,z:-32, jobs:['試料の採取','遠心分離','結果照合','検体の格納']},
  {name:'工具庫', color:0xffad6b, x:12,z:-32, jobs:['在庫棚照合','リフト部品診断','荷重テスト','工具端末認証']},
  {name:'水処理室', color:0x68dceb, x:-12,z:32, jobs:['水路切り替え','流量調整','フィルター診断','浄水供給']},
  {name:'資材庫', color:0xe2ad78, x:12,z:32, jobs:['搬入準備','秤の校正','コンテナ診断','搬送認証']},
  {name:'予備電源庫',jobs:[]},
  {name:'送水機械室',jobs:[]},
];

export const locations=['中央ホール',...roomInfo.map(r=>r.name),'外周連絡路','分岐通路'];
export const consolePosition={x:0,z:0};
export const panel=terminalPoint;
export const meetingTableRadius=1.65;
export function roomEquipment(room,index){
 if(index>=10)return [];
 const width=index===2?.78:1.12;
 return [-1,1].flatMap(side=>[1.4,2.8].map(v=>({side,u:side*(room.rx-1.25),v,width})));
}

function mapRules(stage){
 const {cover,onDeck,deckHeight}=stage;
 const walkable=(x,z)=>insideRefuge(x,z)||onDeck(x,z);
 const elevation=(x,z)=>insideRefuge(x,z)?0:deckHeight(x,z);
 const rooms=roomInfo.map((r,i)=>({...r,...stage.placements[i]}));
 const exit=stage.surfaceExit;
 function visible(a,b){
   const samples=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.24);
   for(let i=1;i<samples;i++)if(!walkable(a.x+(b.x-a.x)*i/samples,a.z+(b.z-a.z)*i/samples))return false;
   return true;
 }
const circles=[
 {...consolePosition,radius:meetingTableRadius},
 ...cover.map(p=>({...p,radius:p.radius+.14})),
];
function boxCollider(p,w,d,angle=0){
 return {...p,w:w/2,d:d/2,cos:Math.cos(angle),sin:Math.sin(angle)};
}
const boxes=[
 ...rooms.map(room=>boxCollider(panel(room),1.93,.91,room.angle)),
 ...rooms.flatMap((room,i)=>roomEquipment(room,i).map(({u,v,width})=>{
   const cos=Math.cos(room.angle),sin=Math.sin(room.angle);
   return boxCollider({x:room.x+u*cos+v*sin,z:room.z-u*sin+v*cos},width+.13,1.34,room.angle);
 })),
 ...[-1,1].map(side=>boxCollider({x:exit.x+side*1.8,z:exit.z},.33,.65)),
];
function intersectsProp(x,z,radius){
 if(circles.some(p=>(p.x-x)**2+(p.z-z)**2<(p.radius+radius)**2))return true;
 return boxes.some(p=>{
   const dx=x-p.x,dz=z-p.z;
   if(Math.abs(dx)>p.w+p.d+radius||Math.abs(dz)>p.w+p.d+radius)return false;
   const u=Math.max(0,Math.abs(dx*p.cos-dz*p.sin)-p.w);
   const v=Math.max(0,Math.abs(dx*p.sin+dz*p.cos)-p.d);
   return u*u+v*v<radius*radius;
 });
}
const wallSamples=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[.707,-.707],[-.707,.707],[-.707,-.707]];
function canOccupy(x,z,radius=.27){
 return walkable(x,z)&&wallSamples.every(([u,v])=>walkable(x+u*radius,z+v*radius))&&!intersectsProp(x,z,radius);
}
function movePlayer(player,dx,dz){
 if(!dx&&!dz)return;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
 for(let i=0;i<steps;i++){
   const x=player.x+dx/steps,z=player.z+dz/steps;
   if(canOccupy(x,z)){player.x=x;player.z=z;continue;}
   if(dx&&canOccupy(x,player.z))player.x=x;
   if(dz&&canOccupy(player.x,z))player.z=z;
 }
}
function clearAttack(a,b){
 if(!visible(a,b))return false;
 const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.13);
 for(let i=1;i<steps;i++)if(intersectsProp(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps,.035))return false;
 return true;
}

 const stationRooms=rooms.slice(0,10);
 const stations=stationRooms.map(room=>[-1.9,1.9].map(x=>localPoint(room,x,-2.55)));
 const terminals=Array.from({length:8},(_,pass)=>stationRooms.map((room,i)=>{
   const step=pass%room.jobs.length;
   return {name:(stage.work&&step===0?room.name+'の設備を点検':room.jobs[step])+(pass>=room.jobs.length?'（再点検）':''),room:i,step,
     type:'terminal',points:[stations[i][step%2]]};
 })).flat();
 const physical=[
   {name:stage.work?.[0]||'予備バッテリーを配電盤へ運ぶ',type:'carry',item:'バッテリー',points:[localPoint(rooms[10],-.25,.7),localPoint(rooms[0],0,2.8)]},
   {name:stage.work?.[1]||'貨物ケースを格納棚へ運ぶ',type:'carry',item:'貨物ケース',points:[localPoint(rooms[stage.id===1?2:9],0,1.4),localPoint(rooms[5],0,2.6)]},
   {name:stage.work?.[2]||'送水バルブを順に開く',type:'valve',item:'バルブ',points:[localPoint(rooms[11],0,0),localPoint(rooms[8],0,1.2),localPoint(rooms[2],0,1.4)]},
 ];
 const tasks=[...physical,...terminals].slice(0,taskCountForPlayers(maxPlayers));
 const vents=[2,4,7,10,11].map(i=>({...localPoint(rooms[i],1.48,1.28),name:rooms[i].name}));
 return {rooms,exit,walkable,elevation,visible,canOccupy,movePlayer,clearAttack,tasks,vents};
}
const maps=stages.map(mapRules);
export const rulesAt=id=>maps[stageAt(id).id];
export function taskCountForPlayers(count){
 return Math.round(Math.max(1,Math.min(maxPlayers,count))*10/3);
}
export const jobs=maps[0].tasks.map(t=>t.name);
export const taskInteractionRange=2.45;
export const taskTarget=(task,progress)=>progress.dropped||task.points[progress.step];
export function newTasks(count=23){return Array.from({length:count},()=>({step:0,done:false,carrier:null,dropped:null}));}
export function dropTask(state,player){
 for(const task of state.tasks)if(task.carrier===player.id){
   task.carrier=null;task.step=0;task.dropped={x:player.x,z:player.z};
 }
}
export function physicalTask(task,progress,player){
 if(progress.done||task.type==='terminal'||(progress.carrier&&progress.carrier!==player.id))return false;
 if(task.type==='carry'){
   if(!progress.step){progress.step=1;progress.carrier=player.id;progress.dropped=null;return true;}
   progress.carrier=null;
 }
 progress.step++;progress.done=progress.step===task.points.length;
 return true;
}
export function terminalChallenge(room,step,random){
 const extended=room>=6;
 const mode=(extended?['経路','調整','仕分け','認証']:['配線','調整','診断','認証'])[step];
 if(mode==='経路'){
   const route=[0];let cell=0;
   while(cell!==8){
     const candidates=[];
     if(cell%3<2)candidates.push(cell+1);
     if(cell<6)candidates.push(cell+3);
     cell=candidates[random(candidates.length)];route.push(cell);
   }
   const values=Array.from({length:9},()=>11);
   for(let i=0;i<route.length-1;i++)values[route[i]]=route[i+1]-route[i]===1?1:3;
   values[8]=8;return {mode,values,answers:route};
 }
 if(mode==='仕分け'){
   const values=[11,24,37,43,58,62,79,86];
   for(let i=values.length-1;i>0;i--){const j=random(i+1);[values[i],values[j]]=[values[j],values[i]];}
   const answers=values.map((_,i)=>i).sort((a,b)=>values[a]%10-values[b]%10||values[a]-values[b]);
   return {mode,values,answers};
 }
 const values=Array.from({length:mode==='診断'?8:5},()=>random(mode==='調整'?15:4));
 const answers=mode==='調整'?values.map(v=>v+2):mode==='診断'?values.flatMap((v,i)=>v===0?[i]:[]):mode==='認証'?values.map((v,i)=>(v+i+1)%4):values;
 if(!answers.length){values[0]=0;answers.push(0);}
 return {mode,values,answers};
}
export const templates = {
 '証言':[
 ['{p}は{t}をしていました。','p','t'],
 ['{p}は{p}と一緒にいました。','p','p'],
 ['{p}は{l}にいました。','p','l']],
 '目撃':[
 ['{p}が{l}から出ていくのを見ました。','p','l'],
 ['{p}が{p}を倒すのを見ました。','p','p'],
 ['{l}で{p}が倒れていました。','l','p']],
 '告発':[
 ['{p}がインポスターだと思います。','p'],
 ['{p}の証言は、私が{l}で見たことと食い違います。','p','l']],
 '質問':[
 ['{p}さん、どこにいましたか？','p'],
 ['{p}さん、誰と一緒にいましたか？','p'],
 ['{p}さん、何のタスクをしていましたか？','p']],
};
