export const gridSize=.65;
export const hubRadius=9.4*Math.sqrt(3);
export const sectorColors=[0xa39783,0xa38579,0x879383,0x91889a,0xa69c86,0x81938e];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const polar=(radius,angle)=>({x:radius*Math.sin(angle),z:-radius*Math.cos(angle)});
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
export function localPoint(r,u,v){
 const sin=Math.sin(r.angle),cos=Math.cos(r.angle);
 return {x:r.x+u*cos+v*sin,z:r.z+u*sin-v*cos};
}
export function roomContains(r,x,z){
 const dx=x-r.x,dz=z-r.z,cos=Math.cos(r.angle),sin=Math.sin(r.angle);
 const u=dx*cos+dz*sin,v=dx*sin-dz*cos;
 return Math.pow(Math.abs(u)/r.rx,4)+Math.pow(Math.abs(v)/r.rz,4)<1;
}
export const terminalPoint=r=>localPoint(r,0,-2.55);
export const spawnRadius=6.4;
export function hallSpawn(slot){
 const p=polar(spawnRadius,(slot%12)*Math.PI/6);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}

const layouts=[
 {name:'環状ステーション',detail:'外周の連絡路と回り込み',tone:0x576a73,angles:[-.12,.83,1.88,3.04,4.34,5.43],radii:[35,34,34,38,35,34],bends:[6.8,4.1,5.4,3.6,6.1,4.9],edges:[0,1,3,4]},
 {name:'貨物船',detail:'長い両舷と狭い貨物連絡路',tone:0x8d694d,angles:[-.37,.58,1.70,2.92,3.58,4.78],radii:[41,36,29,40,42,31],bends:[4,10,7,3,10,7],edges:[0,2,3,5]},
 {name:'研究基地',detail:'短い棟をつなぐ分岐と小部屋',tone:0x516a66,angles:[.12,1.12,1.95,2.83,4.05,5.15],radii:[31,38,33,32,39,35],bends:[10,3,10,10,3,9],edges:[0,1,3,5]},
];
function makeDeck(config,id){
const angles=config.angles;
const junctions=angles.map((a,i)=>polar(config.radii[i],a));
const gateWidth=[2.86,3.0,2.70,2.93,2.86,2.76];
const spokes=angles.map((a,i)=>[
 polar(14.6,a),polar(19.2,a),polar(23.8,a+(i%2?.28:-.28)),
 polar(28.8,a+(i%2?.20:-.20)),junctions[i],
]);
const ring=angles.map((a,i)=>{
 const start=junctions[i],end=junctions[(i+1)%6],bend=polar(config.bends[i],a+((angles[(i+1)%6]+(i===5?2*Math.PI:0))-a)/2);
 const shifted=(t,s)=>{const p=mix(start,end,t);return {x:p.x+bend.x*s,z:p.z+bend.z*s};};
 return [start,shifted(.23,.32),shifted(.43,1.16),shifted(.65,.80),shifted(.82,.22),end];
});
const roomSizes=[[5.9,6.8],[7.2,4.7],[7.0,5.1],[7.5,6.4],[6.4,5.8],[6.2,5.3],[4.5,4.0],[5.3,5.0],[4.65,4.5],[5.15,5.5]];
const roomColors=[0xb99b76,0xaf9185,0x899c82,0x9b91a2,0xad9f81,0x82998f,0xa39692,0xb19783,0x839c9c,0xa0937d];
const edgeRooms=config.edges;
const annexes=[2,5].map(i=>polar(config.radii[i]+10,angles[i]+.21));
const placements=[...junctions,...edgeRooms.map(i=>ring[i][3]),...annexes].map((p,i)=>({
 ...p,angle:Math.atan2(p.x,-p.z),rx:(roomSizes[i]||[4.2,3.8])[0],rz:(roomSizes[i]||[4.2,3.8])[1],color:roomColors[i]??0x939a99,
}));
function roomAt(x,z){return placements.findIndex(r=>roomContains(r,x,z));}
function sectorAt(x,z){return ((Math.round(Math.atan2(x,-z)*3/Math.PI)%6)+6)%6;}
function deckHeight(x,z){
 // The raised maintenance bay has a flat floor and short approaches.
 const bay=placements[3];
 const d=Math.hypot(x-bay.x,z-bay.z);
 const ramp=Math.max(0,Math.min(1,(13-d)/5.5));
 return 1.45*ramp*ramp*(3-2*ramp);
}
function distanceToSegment(x,z,a,b){
 const dx=b.x-a.x,dz=b.z-a.z;
 const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
 return Math.hypot(x-a.x-dx*t,z-a.z-dz*t);
}
const branches=annexes.map((p,i)=>{
 const start=junctions[[2,5][i]], bend=mix(start,p,.45);
 return [start,{x:bend.x-1.5,z:bend.z+1.6},p];
});
const paths=[...spokes.map((points,i)=>({points,width:gateWidth[i]})),...ring.map(points=>({points,width:2.4})),...branches.map(points=>({points,width:2.25}))];
const barriers=placements.map((r,i)=>{
 const b=localPoint(r,i%2?2.55:-2.57,-.36);
 return {...b,radius:i<6?1.30:1.12,color:r.color};
});
const hallCover=angles.map((a,i)=>({...polar(12.9,a+.46),radius:i%2?.92:1.07,color:sectorColors[i]}));
const cover=[...barriers,...hallCover];
const roomEntrances=[];
for(const [room,r] of placements.entries()){
 for(const {points,width} of paths){
   for(let i=1;i<points.length;i++){
     const a=points[i-1],b=points[i],span=Math.ceil(distance(a,b)/.15);
     let inside=roomContains(r,a.x,a.z);
     for(let j=1;j<=span;j++){
       const p=mix(a,b,j/span), next=roomContains(r,p.x,p.z);
       if(inside!==next){
         const outside=next?-1:1;
         const entry=mix(a,b,(j+outside*2.6)/span);
         if(!roomEntrances.some(q=>q.room===room&&distance(q,entry)<2.7)){
           roomEntrances.push({...entry,room,width:2.05,angle:Math.atan2((b.x-a.x)*outside,(b.z-a.z)*outside)});
         }
       }
       inside=next;
     }
   }
 }
}

const isolatedEntrances=roomEntrances.filter(e=>!roomEntrances.some(other=>other!==e&&distance(other,e)<4.7));
function rawDeck(x,z){
 if(isolatedEntrances.some(e=>{
   const dx=x-e.x,dz=z-e.z;
   if(Math.abs(dx)>4.5||Math.abs(dz)>4.5)return false;
   const u=dx*Math.cos(e.angle)-dz*Math.sin(e.angle),v=dx*Math.sin(e.angle)+dz*Math.cos(e.angle);
   return Math.abs(v)<.40&&Math.abs(u)>e.width/2+.1&&Math.abs(u)<4.0;
 }))return false;
 if(cover.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius))return false;
 if(Math.hypot(x,z)<hubRadius||roomAt(x,z)>=0)return true;
 return paths.some(({points,width})=>points.some((p,i)=>i>0&&distanceToSegment(x,z,points[i-1],p)<width));
}
const key=(i,j)=>i*256+j;
const deckKeys=new Set();
const deckCells=[];
const max=85;
for(let i=-max;i<=max;i++)for(let j=-max;j<=max;j++){
 const x=(i+.5)*gridSize,z=(j+.5)*gridSize;
 if(!rawDeck(x,z))continue;
 const room=roomAt(x,z),sector=sectorAt(x,z);
 deckKeys.add(key(i,j));deckCells.push({i,j,x,z,room,sector});
}
const onDeck=(x,z)=>Math.abs(x)<55&&Math.abs(z)<55&&deckKeys.has(key(Math.floor(x/gridSize),Math.floor(z/gridSize)));
function deckEdges(){
 const edges=[];
 for(const c of deckCells){
   const {i,j}=c;
   for(const [di,dj,points] of [
     [-1,0,[[i,j],[i,j+1]]],[1,0,[[i+1,j+1],[i+1,j]]],
     [0,-1,[[i+1,j],[i,j]]],[0,1,[[i,j+1],[i+1,j+1]]],
   ])if(!deckKeys.has(key(i+di,j+dj)))edges.push({...c,points:points.map(p=>p.map(v=>v*gridSize))});
 }
 return edges;
}
const surfaceExit=localPoint(placements[3],0,3.15);
 return {...config,id,placements,deckCells,deckEdges,onDeck,deckHeight,roomAt,spokes,ring,branches,cover,roomEntrances,surfaceExit};
}
export const stages=layouts.map(makeDeck);
export const stageAt=id=>stages[id]||stages[0];
export function roomSeat(slot,r=7.25){
 const p=polar(r,slot*Math.PI/6);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}
