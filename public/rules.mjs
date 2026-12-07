import {placements,cover,roomEntrances,onDeck,deckHeight,terminalPoint,surfaceLift,liftArrival,surfaceExit,toolRack,delivery} from './deck.mjs';
export const roles = { agent:'エージェント', seer:'シーア', killer:'キラー', impostor:'インポスター' };
export const colors = ['#53dcf7','#f87c72','#b293fb','#65deaa','#f4bf63','#ed89c0','#aabefa','#e3e9f1'];
export const marks = ['◆','●','▲','✚','★','■','✦','⬟'];
export const rooms = [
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
].map((r,i)=>({...r,...placements[i]}));
export const locations = ['中央ホール','北通路','南通路',...rooms.map(r=>r.name),'外周連絡路','上層斜路','下層斜路','地下鉱区'];
export const jobs = [...rooms.flatMap(r=>r.jobs),'工具の回収','地下採掘','鉱石の納品'];
export const exit = surfaceExit;
export const consolePosition = {x:0,z:0};
export const panel = terminalPoint;
export function walkable(x,z) {
 return onDeck(x,z)||mineAreas.some(a=>Math.abs(x-a.x)<a.w/2&&Math.abs(z-a.z)<a.d/2);
}
export function visible(a,b) {
  const samples = Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/0.3);
  for(let i=1;i<samples;i++) if(!walkable(a.x+(b.x-a.x)*i/samples,a.z+(b.z-a.z)*i/samples)) return false;
  return true;
}
export const mineAreas=[
 {x:68,z:0,w:12,d:9}, {x:68,z:-9,w:5,d:13},
 {x:68,z:-18,w:20,d:9}, {x:76,z:-26,w:5,d:12},
 {x:76,z:-34,w:13,d:10}, {x:60,z:-25,w:5,d:11},
 {x:60,z:-33,w:9,d:10},
];
export const underground=x=>x>50;
export const elevation=(x,z=0)=>underground(x)?-8:deckHeight(x,z);
export const mining={
 quota:6, capacity:3, tools:toolRack, surface:surfaceLift,
 lift:{x:68,z:2}, depot:delivery,
 veins:[{x:62,z:-17},{x:76,z:-33},{x:61,z:-33}],
};
export const meetingTableRadius=1.65;
export function roomEquipment(room,index){
 const width=index===2?.78:1.12;
 return [-1,1].flatMap(side=>[1.4,2.8].map(v=>({side,u:side*(room.rx-1.25),v,width})));
}
const circles=[
 {...consolePosition,radius:meetingTableRadius},
 ...cover.map(p=>({...p,radius:p.radius+.14})),
 ...mining.veins.map(p=>({...p,radius:.87})),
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
 ...roomEntrances.flatMap(entry=>[-1,1].map(side=>{
   const u=side*entry.width/2;
   return boxCollider({x:entry.x+u*Math.cos(entry.angle),z:entry.z-u*Math.sin(entry.angle)},.24,.34,entry.angle);
 })),
 ...[-1,1].map(side=>boxCollider({x:exit.x+side*1.8,z:exit.z},.33,.65)),
 boxCollider({x:mining.tools.x,z:mining.tools.z-.83},1.82,.42),
 boxCollider({x:mining.depot.x,z:mining.depot.z-.56},1.49,.77),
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
export function canOccupy(x,z,radius=.27){
 return walkable(x,z)&&wallSamples.every(([u,v])=>walkable(x+u*radius,z+v*radius))&&!intersectsProp(x,z,radius);
}
export function movePlayer(player,dx,dz){
 if(!dx&&!dz)return;
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
 for(let i=0;i<steps;i++){
   const x=player.x+dx/steps,z=player.z+dz/steps;
   if(canOccupy(x,z)){player.x=x;player.z=z;continue;}
   if(dx&&canOccupy(x,player.z))player.x=x;
   if(dz&&canOccupy(player.x,z))player.z=z;
 }
}
export function clearAttack(a,b){
 if(!visible(a,b))return false;
 const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.13);
 for(let i=1;i<steps;i++)if(intersectsProp(a.x+(b.x-a.x)*i/steps,a.z+(b.z-a.z)*i/steps,.035))return false;
 return true;
}
export const totalTasks=rooms.length*4+mining.quota;
export function miningAction(p,ore,role,now){
 const near=point=>Math.hypot(p.x-point.x,p.z-point.z)<2.5&&visible(p,point);
 if(near(mining.surface))return {type:'lift',label:'地下へ降りる'};
 if(near(mining.lift))return {type:'lift',label:'地上へ戻る'};
 if(role==='impostor'||ore.done>=mining.quota)return;
 if(!p.pick&&near(mining.tools))return {type:'pickaxe',label:'つるはしを取る'};
 if(p.load&&near(mining.depot))return {type:'deposit',label:`鉱石を納品する（${p.load}個）`};
 const vein=mining.veins.findIndex(near);
 if(vein<0)return;
 if(!p.pick)return {label:'工具庫でつるはしを取る'};
 if(p.load>=mining.capacity)return {label:'持てるのは3個まで。資材庫へ納品'};
 if(ore.veins[vein]>now)return {label:'鉱脈を調べています…'};
 return {type:'mine',vein,label:p.fracture===vein?'もう一度打って鉱石を回収':'つるはしで鉱脈を打つ'};
}
export function applyMining(p,ore,role,now,req){
 const action=miningAction(p,ore,role,now);
 if(!action?.type||action.type!==req.type)return false;
 if(action.type==='lift'){
   const to=underground(p.x)?liftArrival:{x:68,z:.5};
   p.x=to.x;p.z=to.z;
 }else if(action.type==='pickaxe')p.pick=true;
 else if(action.type==='deposit'){
   ore.done=Math.min(mining.quota,ore.done+p.load);
   p.load=0;
 }else if(action.type==='mine'){
   p.swing=now;
   if(p.fracture===action.vein){
     p.load=(p.load||0)+1;
     p.fracture=null;ore.veins[action.vein]=now+1900;
   }else{
     p.fracture=action.vein;ore.veins[action.vein]=now+750;
   }
 }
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
