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
const key=(i,j)=>i*512+j;

function makeDeck(config,id){
 const {halfWidth:w,halfDepth:d,hand,order}=config;
 const width=4, reach=16;
 const backdrop=[
   [[-12,-d,-12,-17],[12,-d,12,-17],[-12,17,-12,d],[12,17,12,d],[-w,0,-17,0],[17,0,w,0]],
   [[-w,0,-17,0],[17,0,w,0],[-27,-d,-27,d],[27,-d,27,d],[0,15,0,d]],
   [[0,-d,0,-16],[0,16,0,d],[-w,-19,0,-19],[0,19,w,19],[-22,-19,-22,d],[22,-d,22,19]],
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
   if(dz){
     footprints[room]=rect(x-half,Math.min(z+dz*neck,z+dz*(neck+depth)),x+half,Math.max(z+dz*neck,z+dz*(neck+depth)));
     openings.push(rect(x+doorLo,Math.min(z,z+dz*neck),x+doorHi,Math.max(z,z+dz*neck)));
   } else {
     footprints[room]=rect(Math.min(x+dx*neck,x+dx*(neck+depth)),z-half,Math.max(x+dx*neck,x+dx*(neck+depth)),z+half);
     openings.push(rect(Math.min(x,x+dx*neck),z+doorLo,Math.max(x,x+dx*neck),z+doorHi));
   }
   const angle=Math.atan2(-dx,dz);
   placements[room]={...point(x+dx*(neck+depth/2),z+dz*(neck+depth/2)),angle,rx:half*gridSize,rz:depth*gridSize/2,color:roomColors[room]};
   const offset=(doorLo+doorHi)/2;
   roomEntrances[room]={...point(x+(dz?offset:0),z+(dx?offset:0)),angle:Math.atan2(-dx,-dz),width:door*gridSize,depth:neck*gridSize,room};
 }
 const roomAt=(x,z)=>footprints.findIndex(r=>inside(r,x/gridSize,z/gridSize));
 const deckHeight=()=>0;
 const cover=[];
 const deckKeys=new Set(),deckCells=[];
 for(let i=-80;i<80;i++)for(let j=-80;j<80;j++){
   const {x,z}=point(i+.5,j+.5);
   const room=roomAt(x,z);
   if(room<0&&Math.hypot(x,z)>=hubRadius&&!halls.some(r=>inside(r,i,j))&&!openings.some(r=>inside(r,i,j)))continue;
   deckKeys.add(key(i,j));deckCells.push({i,j,x,z,room});
 }
 const onDeck=(x,z)=>deckKeys.has(key(Math.floor(x/gridSize),Math.floor(z/gridSize)));
 const edges=[];
 for(const c of deckCells){
   const {i,j}=c;
   for(const [di,dj,points] of [
     [-1,0,[[i,j],[i,j+1]]],[1,0,[[i+1,j+1],[i+1,j]]],
     [0,-1,[[i+1,j],[i,j]]],[0,1,[[i,j+1],[i+1,j+1]]],
   ])if(!deckKeys.has(key(i+di,j+dj)))edges.push({...c,points:points.map(p=>p.map(v=>v*gridSize)),window:dj===-1&&j===-d-width&&i>=-2&&i<2});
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
