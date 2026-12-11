import {expansionDecks} from './expansion-decks.mjs';
export const maxPlayers=24;
export const gridSize=.65;
export const hubRadius=9.4*Math.sqrt(3);
export const lowerOffset=104;
export const deckOf=x=>x>=lowerOffset/2?1:0;
const polar=(radius,angle)=>({x:radius*Math.sin(angle),z:-radius*Math.cos(angle)});

export function localPoint(r,u,v){
 const sin=Math.sin(r.angle),cos=Math.cos(r.angle);
 return {x:r.x+u*cos+v*sin,z:r.z+u*sin-v*cos};
}
export function roomContains(r,x,z){
 const dx=x-r.x,dz=z-r.z,cos=Math.cos(r.angle),sin=Math.sin(r.angle);
 return Math.abs(dx*cos+dz*sin)<r.rx&&Math.abs(dx*sin-dz*cos)<r.rz;
}
export const terminalPoint=r=>localPoint(r,0,-2.55);
export function hallSpawn(slot,stage=0){
 const p=polar(6.4,(slot%maxPlayers)*Math.PI*2/maxPlayers);
 if(stage===2){p.x*=.56;p.z*=.58;}
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}

const colors=[0xd6a65f,0x709ac0,0x7b9b79,0xc98b60,0x9f9aba,0x8895a5,0x8dadae,0xc5a17b,0x6fa6a6,0xac9376,0xb2a372,0x749290];
// Rooms are indexed to preserve task IDs. Each entry is centre x/z, half-width/depth,
// the corridor junction at its door, then which deck it occupies.
const layouts=[
 {
   name:'環状ステーション',detail:'円形ホール、展望通路、配管が走る地下',tone:0x696b6b,wall:0xd8d9d7,roomWall:0xb4bdc5,light:0xffeedb,hub:0xb7ada0,
   halls:[
     [[-38,-9],[-29,-9],[-29,-17],[-21,-17],[-21,-20],[6,-20],[6,-24],[32,-24],[32,-9]],
     [[-29,-9],[-29,11],[-23,11],[-23,17],[3,17],[3,21],[29,21],[29,8],[36,8]],
     [[-29,-2],[-22,-2],[-22,-7],[-14,-7]],[[24,-9],[13,-9]],[[24,-9],[32,-9],[32,4],[18,4],[18,13],[9,13]],[[0,-18],[0,-14]]
   ],
   lower:[
     [[-24,-17],[-24,-10],[-13,-10],[-13,-17],[8,-17],[8,-12],[22,-12],[22,17],[27,17]],
     [[-24,-10],[-24,13],[-14,13],[-14,17],[22,17]],[[8,-12],[8,3],[-5,3],[-5,17]],[[-13,-10],[-13,1],[-17,1],[-17,13]]
   ],
   rooms:[
     [-9,-28,5,5,-9,-20,0,'管制室'],[-21,-28,5,5,-21,-20,0,'通信室'],[-21,4,5,4,-28,4,0,'食堂'],
     [31,29,6,5,31,21,0,'整備庫'],[25,-32,7,5,25,-24,0,'展望室'],[-38,0,6,6,-29,0,0,'貨物室'],
     [13,26,6,4,13,21,0,'医務室'],[-13,24,5,4,-13,17,0,'娯楽室'],
     [-33,5,5,5,-24,5,1,'ポンプ室'],[32,-4,6,5,22,-4,1,'地下整備庫'],
     [-32,-14,5,4,-24,-14,0,'居住区'],[0,-5,5,5,8,-5,1,'冷却区画']
   ],
   links:[[32,-24,-24,-17,-22],[36,8,-24,13,10]],spawn:[0,0],exitSide:1
 },
 {
   name:'CRUISE',detail:'豪華客船の客室・屋外プール・機関デッキ',work:['予備電池を操舵用電装盤へ','レストラン備品庫の補修部品をプール管理所へ','機関室の送水弁を調整'],sabotage:5600,tone:0x55534d,wall:0x827a69,roomWall:0x987f62,light:0xffd39d,hub:0xa38b68,
   central:[0,0,20,7],
   halls:[
     [[-37,-11],[-27,-11],[-27,-15],[-9,-15],[-9,-13],[29,-13],[29,-9],[38,-9]],
     [[-37,-11],[-37,4],[-28,4],[-28,12],[-15,12],[-15,16],[11,16],[11,12],[29,12],[29,8],[38,8],[38,-9]],
     [[-23,-15],[-23,0],[-19,0]],[[20,-13],[20,-5]],[[19,6],[19,12]],[[0,6],[0,16]]
   ],
   lower:[
     [[-32,-12],[-32,-6],[-23,-6],[-23,-13],[4,-13],[4,-9],[24,-9],[24,12],[34,12]],
     [[-32,-6],[-32,12],[-16,12],[-16,17],[13,17],[13,12],[24,12]],[[0,-13],[0,12],[13,12]]
   ],
   rooms:[
     [33,-18,6,5,33,-9,0,'電装室'],[-35,-20,5,5,-35,-11,0,'通信室'],[21,21,6,5,21,12,0,'レストラン備品庫'],
     [36,17,6,5,36,8,0,'搬出口'],[-32,-3,4,4,-37,-3,0,'操舵室'],[0,0,18,6,null,null,0,'屋外プールデッキ'],
     [-35,19,5,5,-28,19,0,'応急処置室'],[-7,24,6,5,-7,16,0,'客室ラウンジ'],
     [-15,-21,6,5,-15,-13,1,'冷却ポンプ室'],[32,0,5,5,24,0,1,'予備コンテナ'],
     [14,-17,6,4,14,-9,1,'バッテリー室'],[-13,2,8,6,0,2,1,'機関室']
   ],
   links:[[38,-9,-32,-12,-12],[38,8,-32,12,11]],spawn:[0,0],exitSide:1
 },
 {
   name:'FROST BASE',detail:'雪山の観測通路・温室・氷の亀裂を渡る橋',work:['予備電池を暖房用電源盤へ','防寒機材を格納庫へ','融水バルブを調整してアンテナを解凍'],sabotage:7500,tone:0x627d86,wall:0xd6e1e3,roomWall:0xa2bcc5,light:0xe4faff,hub:0x91afb9,
   central:[0,0,5.5,5],
   halls:[
     [[-37,1],[-27,1],[-18,-9],[-10,-9],[-4,0],[6,0],[13,-4],[23,-4],[31,-12]],
     [[23,-4],[29,4],[33,4],[38,10]], [[-18,-9],[-18,-20]],[[13,-4],[13,11]], [[-27,1],[-24,10]]
   ],
   lower:[
     [[-30,-12],[-30,-5],[-23,-1],[-16,-1],[-12,3],[-8,3],[8,3],[14,1],[23,1],[30,8]],
     [[-16,-1],[-17,13],[-9,20],[2,21],[11,19],[20,13],[23,1]], [[23,1],[23,-10]]
   ],
   rooms:[
     [39,-14,5,5,31,-12,0,'電源室'],[31,-22,6,6,31,-12,0,'無線室'],[-18,-27,7,5,-18,-20,0,'温室'],
     [37,17,6,5,37,9,0,'エアロック'],[-43,1,4.5,7,-37,1,0,'気象研究室'],[12,19,6,5,13,11,0,'車両格納庫'],
     [-25,17,5,5,-24,10,0,'医務室'],[22,5,4,4,29,4,0,'観測機材庫'],
     [24,-16,6,4.5,23,-10,1,'ポンプ研究室'],[-23,7,4,5,-16,5,1,'氷床試料庫'],
     [-37,-7,4,5,-30,-7,1,'掘削電源室'],[31,-3,5,4,23,-3,1,'融水処理室']
   ],
   links:[[31,-12,-30,-12,-8],[38,10,-17,13,10]],spawn:[0,0],exitSide:1
 },
 ...expansionDecks,
];

function makeDeck(config,id){
 const paths=[],regions=[],placements=[],roomEntrances=[],doors=[];
 const stairStart=65*gridSize,stairEnd=101*gridSize,stairWidth=1.65;
 const flights=config.links.map((link,i)=>({name:'階段 '+(i?'B':'A'),z:link[4],x0:stairStart,x1:stairEnd,width:stairWidth}));
 const flightAt=(x,z)=>flights.find(f=>x>=f.x0-gridSize&&x<f.x1+gridSize&&Math.abs(z-f.z)<stairWidth+gridSize);
 function floorHeight(x,z){
   if(flightAt(x,z)){
     const count=Math.round((stairEnd-stairStart)/gridSize);
     const step=Math.max(0,Math.min(count,Math.floor((x-stairStart+1e-7)/gridSize)));
     return -14*step/count;
   }
   if(deckOf(x))return -14-(config.deepLevel&&x>=lowerOffset-32?Math.max(0,Math.min(7,(-z-6)*.48)):0);
   if(id===5)return Math.min(2.4,Math.max(0,(z-8)*.26));
   return id===2&&x>6&&x<23&&Math.abs(z+3)<4?.45:0;
 }
 function rect(x,z,w,d){
   regions.push({x0:x-w,x1:x+w,z0:z-d,z1:z+d});
 }
 function passage(x,z,u,v,width){
   paths.push([{x,z},{x:u,z:v}]);
   if(x===u||z===v){rect((x+u)/2,(z+v)/2,Math.abs(x-u)/2+width,Math.abs(z-v)/2+width);return;}
   const dx=u-x,dz=v-z,len2=dx*dx+dz*dz;
   regions.push({x0:Math.min(x,u)-width,x1:Math.max(x,u)+width,z0:Math.min(z,v)-width,z1:Math.max(z,v)+width,
     includes:(a,b)=>{
       const t=Math.max(0,Math.min(1,((a-x)*dx+(b-z)*dz)/len2));
       return Math.hypot(a-x-dx*t,b-z-dz*t)<width;
     }});
 }
 const has=(r,x,z)=>x>=r.x0&&x<r.x1&&z>=r.z0&&z<r.z1&&(!r.includes||r.includes(x,z));
 for(const [floor,chains] of [config.halls,config.lower].entries()){
   for(const chain of chains)for(let i=1;i<chain.length;i++){
     const [x,z]=chain[i-1],[u,v]=chain[i],offset=floor*lowerOffset;
     const width=id===2&&floor&&z===3&&v===3&&x===-8?1.55:floor?1.85:2.25;
     passage(x+offset,z,u+offset,v,width);
   }
 }
 if(config.central)rect(...config.central);
 for(const [index,[localX,z,w,d,endX,endZ,level,name]] of config.rooms.entries()){
   const x=localX+level*lowerOffset;
   rect(x,z,w,d);
   doors[index]={x0:x-w,x1:x+w,z0:z-d,z1:z+d};
   const targetX=endX===null?x:endX+level*lowerOffset;
   const deltaX=targetX-x,deltaZ=(endZ??z)-z;
   const axis=Math.abs(deltaX)/w>Math.abs(deltaZ)/d?'x':'z';
   const angle=axis==='x'?-Math.sign(deltaX||1)*Math.PI/2:deltaZ<0?Math.PI:0;
   placements[index]={x,z,rx:axis==='x'?d:w,rz:axis==='x'?w:d,angle,color:colors[index],name,level};
   if(endX===null)continue;
   const ex=axis==='x'?x+Math.sign(deltaX)*w:Math.max(x-w+1.6,Math.min(x+w-1.6,targetX));
   const ez=axis==='z'?z+Math.sign(deltaZ)*d:Math.max(z-d+1.6,Math.min(z+d-1.6,endZ));
   const width=index===5?1.72:index%4===0?.88:1.17;
   if(axis==='x'){
     passage(ex,ez,targetX,ez,width);
     if(ez!==endZ)passage(targetX,ez,targetX,endZ,width);
   }else{
     passage(ex,ez,ex,endZ,width);
     if(ex!==targetX)passage(ex,endZ,targetX,endZ,width);
   }
   roomEntrances.push({x:ex,z:ez,angle:angle+Math.PI,width:width*2,depth:.55,room:index});
 }
 const stairs=config.links.flatMap(([x,z,u,v,landingZ],n)=>{
   const lowerX=lowerOffset+u,approach=stairStart-2.3,exit=stairEnd+2.3;
   passage(x,z,approach,z,1.75);
   if(z!==landingZ)passage(approach,z,approach,landingZ,1.75);
   passage(approach,landingZ,exit,landingZ,stairWidth);
   passage(exit,landingZ,lowerX,landingZ,1.75);
   if(v!==landingZ)passage(lowerX,landingZ,lowerX,v,1.75);
   const name=flights[n].name;
   return [{x:stairStart-.95,z:landingZ,level:0,name},{x:stairEnd+.95,z:landingZ,level:1,name}];
 });
 const isHub=(x,z)=>id===0&&Math.hypot(x,z)<hubRadius;
 const spaces=new Set(), cells=[];
 const key=(i,j)=>i*1024+j;
 const roomAt=(x,z)=>doors.findIndex(r=>has(r,x,z));
 for(let i=-84;i<250;i++)for(let j=-71;j<71;j++){
   const x=(i+.5)*gridSize,z=(j+.5)*gridSize;
   if(!regions.some(r=>has(r,x,z)))continue;
   spaces.add(key(i,j));cells.push({i,j,x,z,room:roomAt(x,z),level:deckOf(x)});
 }
 const gridContains=(i,j)=>spaces.has(key(i,j));
 const outsideHall=(x,z)=>gridContains(Math.floor(x/gridSize),Math.floor(z/gridSize));
 const onDeck=(x,z)=>isHub(x,z)||outsideHall(x,z);
 const edges=[];
 for(const c of cells){
   const {i,j}=c;
   for(const [di,dj,points] of [
     [-1,0,[[i,j],[i,j+1]]],[1,0,[[i+1,j+1],[i+1,j]]],
     [0,-1,[[i+1,j],[i,j]]],[0,1,[[i,j+1],[i+1,j+1]]],
   ])if(!gridContains(i+di,j+dj)){
     const [[x,z],[u,v]]=points.map(p=>p.map(n=>n*gridSize));
     const dx=u-x,dz=v-z,lengthSq=dx*dx+dz*dz,dot=x*dx+z*dz;
     const disc=dot*dot-lengthSq*(x*x+z*z-hubRadius*hubRadius);
     const cuts=[0,1];
     if(id===0&&disc>0)for(const side of [-1,1]){
       const t=(-dot+side*Math.sqrt(disc))/lengthSq;
       if(t>0&&t<1)cuts.push(t);
     }
     cuts.sort((a,b)=>a-b);
     const at=t=>[x+dx*t,z+dz*t];
     for(let n=1;n<cuts.length;n++){
       const lo=cuts[n-1],hi=cuts[n];
       if(isHub(...at((lo+hi)/2)))continue;
       const bridge=id===2&&c.level===1&&Math.abs(c.x-lowerOffset)<7.2&&Math.abs(c.z-3)<2;
       const gallery=(id===2&&c.level===0&&c.x>3&&c.x<22&&Math.abs(c.z)<7&&c.room<0)||((id===0||id===3)&&c.room===4&&dj===-1)||(id===1&&c.room===5)||(id===5&&c.room===4&&dj===1);
       edges.push({...c,points:[at(lo),at(hi)],window:gallery,bridge});
     }
   }
 }
 if(id===0){
   const angles=Array.from({length:256},(_,i)=>i*Math.PI/128);
   for(let i=-Math.floor(hubRadius/gridSize);i<=Math.floor(hubRadius/gridSize);i++){
     const a=Math.acos(i*gridSize/hubRadius),tau=Math.PI*2;
     for(const theta of [a,-a,Math.PI/2+a,Math.PI/2-a])angles.push((theta+tau)%tau);
   }
   angles.push(Math.PI*2);angles.sort((a,b)=>a-b);
   const arc=a=>[Math.cos(a)*hubRadius,Math.sin(a)*hubRadius];
   for(let i=1;i<angles.length;i++){
     const lo=angles[i-1],hi=angles[i];
     if(hi-lo<1e-7)continue;
     const [x,z]=arc((lo+hi)/2);
     if(!outsideHall(x,z))edges.push({room:-1,x:x*.98,z:z*.98,points:[arc(lo),arc(hi)],hub:true});
   }
   for(let i=-26;i<26;i++)for(let j=-26;j<26;j++){
     const x=(i+.5)*gridSize,z=(j+.5)*gridSize;
     if(isHub(x,z)&&!gridContains(i,j))cells.push({i,j,x,z,level:0,room:-1});
   }
 }
 const cover=id===1?[-13,-7,7,13].flatMap((x,i)=>[-1,1].map(side=>({x,z:side*(i%2?3.6:4.15),radius:1.04,cargo:true}))):[];
 const surfaceExit=localPoint(placements[3],0,config.exitSide*3.15);
 return {...config,id,placements,deckCells:cells,deckEdges:()=>edges,onDeck,deckHeight:floorHeight,roomAt,paths,cover,roomEntrances,surfaceExit,stairs,flights,isHub};
}
export const stages=layouts.map(makeDeck);
export const stageAt=id=>stages[id]||stages[0];
export function roomSeat(slot,r=7.25){
 const p=polar(r,slot*Math.PI*2/maxPlayers);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}
