export const gridSize=.65;
export const hubRadius=9.4*Math.sqrt(3);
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
export const spawnRadius=6.4;
export function hallSpawn(slot){
 const p=polar(spawnRadius,(slot%12)*Math.PI/6);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}

const layouts=[
 {name:'環状ステーション',detail:'中央ホールと外周をつなぐ６本の通路',tone:0x536571,wall:0xd8dfe5,roomWall:0xb4bdc5,light:0xe9f5ff,hub:0xb1bdc5,halfWidth:43,halfDepth:34,hand:1,order:[0,1,4,10,7,5,3,9,2,6,8,11]},
 {name:'貨物船',detail:'長い両舷と広い搬入口',tone:0x4b4544,wall:0x82776c,roomWall:0x99785f,light:0xffdaad,hub:0xa18365,halfWidth:49,halfDepth:32,hand:-1,order:[10,0,9,7,6,5,3,8,1,2,4,11]},
 {name:'研究基地',detail:'短い横連絡路と小さな実験区画',tone:0x426b67,wall:0xc4e0d9,roomWall:0x9ebdb5,light:0xc4ffff,hub:0x8db6b2,halfWidth:39,halfDepth:39,hand:1,order:[6,4,1,2,8,11,3,5,9,10,0,7]},
];
const roomColors=[0xd6a65f,0x709ac0,0x7b9b79,0xc98b60,0x9f9aba,0x8895a5,0x8dadae,0xc5a17b,0x6fa6a6,0xac9376,0xb2a372,0x749290];
const point=(x,z)=>({x:x*gridSize,z:z*gridSize});
const rect=(x0,z0,x1,z1)=>({x0,z0,x1,z1});
const inside=(r,i,j)=>i>=r.x0&&i<r.x1&&j>=r.z0&&j<r.z1;

function makeDeck(config,id){
 const {halfWidth:w,halfDepth:d,hand,order}=config;
 const width=4, reach=16;
 const backdrop=[
   [[-15,-d,-15,-23],[-15,-23,-9,-23],[-9,-23,-9,-17],[12,-d,12,-17],[-12,17,-12,d],[9,17,9,25],[9,25,16,25],[16,25,16,d],[-w,0,-17,0],[17,0,w,0]],
   [[-w,0,-17,0],[17,0,w,0],[-27,-d,-27,-12],[-27,-12,-33,-12],[-33,-12,-33,d],[27,-d,27,d],[0,15,0,23],[0,23,7,23],[7,23,7,d]],
   [[0,-d,0,-16],[0,16,0,d],[-w,-19,0,-19],[0,19,w,19],[-22,-19,-22,-7],[-22,-7,-31,-7],[-31,-7,-31,d],[22,-d,22,8],[22,8,27,8],[27,8,27,19]],
 ];
 const corridors=[
   [-w,-d,w,-d],[w,-d,w,d],[w,d,-w,d],[-w,d,-w,-d],
   ...backdrop[id],
 ];
 const paths=corridors.map(([x0,z0,x1,z1])=>[point(x0,z0),point(x1,z1)]);
 const halls=corridors.map(([x0,z0,x1,z1])=>rect(Math.min(x0,x1)-width,Math.min(z0,z1)-width,Math.max(x0,x1)+width,Math.max(z0,z1)+width));
 const footprints=[], openings=[], placements=[], roomEntrances=[];
 for(const [slot,room] of order.entries()){
   const depth=room===5||room===3?17:room>=10?12:14;
   const door=room===5?5:room===3||room===9?4:room===1||room>=10?2:3;
   const rowCenters=[-w+9,-10,10,w-9];
   const half=Math.min(room===5?9:8,Math.floor((w-19)/2));
   let x,z,dx,dz;
   if(slot<8){x=rowCenters[slot%4]*hand;dz=slot<4?-1:1;z=dz*(d+width);dx=0;}
   else{dx=slot<10?-1:1; x=dx*(w+width);z=(slot%2?-reach:reach)*hand;dz=0;}
   // The aperture is the only traversable strip through the wall between room and corridor.
   const doorLo=-Math.floor(door/2),doorHi=doorLo+door;
   const neck=2;
   const shift=[[-1,1,0,0],[2,-2,1,-1],[-2,1,2,-1]][id][slot%4];
   if(dz){
     footprints[room]=rect(x+shift-half,Math.min(z+dz*neck,z+dz*(neck+depth)),x+shift+half,Math.max(z+dz*neck,z+dz*(neck+depth)));
     openings.push(rect(x+doorLo,Math.min(z,z+dz*neck),x+doorHi,Math.max(z,z+dz*neck)));
   } else {
     footprints[room]=rect(Math.min(x+dx*neck,x+dx*(neck+depth)),z+shift-half,Math.max(x+dx*neck,x+dx*(neck+depth)),z+shift+half);
     openings.push(rect(Math.min(x,x+dx*neck),z+doorLo,Math.max(x,x+dx*neck),z+doorHi));
   }
   const angle=Math.atan2(-dx,dz);
   placements[room]={...point(x+Math.abs(dz)*shift+dx*(neck+depth/2),z+Math.abs(dx)*shift+dz*(neck+depth/2)),angle,rx:half*gridSize,rz:depth*gridSize/2,color:roomColors[room]};
   const offset=(doorLo+doorHi)/2;
   roomEntrances[room]={...point(x+(dz?offset:0),z+(dx?offset:0)),angle:Math.atan2(-dx,-dz),width:door*gridSize,depth:neck*gridSize,room};
 }
 const roomAt=(x,z)=>footprints.findIndex(r=>inside(r,x/gridSize,z/gridSize));
 const deckHeight=()=>0;
 const cover=[];
 const nonHub=(i,j)=>halls.some(r=>inside(r,i,j))||openings.some(r=>inside(r,i,j))||footprints.some(r=>inside(r,i,j));
 const outsideHall=(x,z)=>nonHub(Math.floor(x/gridSize),Math.floor(z/gridSize));
 const deckCells=[];
 for(let i=-80;i<80;i++)for(let j=-80;j<80;j++){
   const {x,z}=point(i+.5,j+.5);
   const room=roomAt(x,z);
   if(room<0&&Math.hypot(x,z)>=hubRadius&&!halls.some(r=>inside(r,i,j))&&!openings.some(r=>inside(r,i,j)))continue;
   deckCells.push({i,j,x,z,room});
 }
 const onDeck=(x,z)=>Math.hypot(x,z)<hubRadius||outsideHall(x,z);
 const edges=[];
 for(const c of deckCells){
   const {i,j}=c;
   if(!nonHub(i,j))continue;
   for(const [di,dj,points] of [
     [-1,0,[[i,j],[i,j+1]]],[1,0,[[i+1,j+1],[i+1,j]]],
     [0,-1,[[i+1,j],[i,j]]],[0,1,[[i,j+1],[i+1,j+1]]],
   ])if(!nonHub(i+di,j+dj)){
     const [[x,z],[u,v]]=points.map(p=>p.map(n=>n*gridSize));
     const dx=u-x,dz=v-z,lengthSq=dx*dx+dz*dz,dot=x*dx+z*dz;
     const disc=dot*dot-lengthSq*(x*x+z*z-hubRadius*hubRadius);
     const cuts=[0,1];
     if(disc>0)for(const side of [-1,1]){
       const t=(-dot+side*Math.sqrt(disc))/lengthSq;
       if(t>0&&t<1)cuts.push(t);
     }
     cuts.sort((a,b)=>a-b);
     const at=t=>[x+dx*t,z+dz*t];
     for(let n=1;n<cuts.length;n++){
       const lo=cuts[n-1],hi=cuts[n];
       if(Math.hypot(...at((lo+hi)/2))<hubRadius)continue;
       edges.push({...c,points:[at(lo),at(hi)],window:dj===-1&&j===-d-width&&i>=-2&&i<2});
     }
   }
 }
 // Include every crossing of a corridor grid line so the wall terminates at a clean doorway.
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
   if(outsideHall(x,z))continue;
   edges.push({room:-1,x:x*.98,z:z*.98,points:[arc(lo),arc(hi)],hub:true});
 }
 const surfaceExit=localPoint(placements[3],0,3.15);
 return {...config,id,placements,deckCells,deckEdges:()=>edges,onDeck,deckHeight,roomAt,paths,cover,roomEntrances,surfaceExit};
}
export const stages=layouts.map(makeDeck);
export const stageAt=id=>stages[id]||stages[0];
export function roomSeat(slot,r=7.25){
 const p=polar(r,slot*Math.PI/6);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}
