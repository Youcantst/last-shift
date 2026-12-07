export const gridSize=.65;
export const hubRadius=9.4*Math.sqrt(3);
export const sectorColors=[0xa39783,0xa38579,0x879383,0x91889a,0xa69c86,0x81938e];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const polar=(radius,angle)=>({x:radius*Math.sin(angle),z:-radius*Math.cos(angle)});
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const angles=[-.12,.83,1.88,3.04,4.34,5.43];
const junctions=angles.map((a,i)=>polar([36.5,34.8,34.5,40.2,36.5,35.7][i],a));
const gateWidth=[2.86,3.0,2.70,2.93,2.86,2.76];
export const spokes=angles.map((a,i)=>[
 polar(14.6,a),polar(19.2,a),polar(23.8,a+(i%2?.28:-.28)),
 polar(28.8,a+(i%2?.20:-.20)),junctions[i],
]);
export const ring=angles.map((a,i)=>{
 const start=junctions[i],end=junctions[(i+1)%6],bend=polar([6.8,4.1,5.4,3.6,6.1,4.9][i],a+((angles[(i+1)%6]+(i===5?2*Math.PI:0))-a)/2);
 const shifted=(t,s)=>{const p=mix(start,end,t);return {x:p.x+bend.x*s,z:p.z+bend.z*s};};
 return [start,shifted(.23,.32),shifted(.43,1.16),shifted(.65,.80),shifted(.82,.22),end];
});
const roomSizes=[[5.9,6.8],[7.2,4.7],[7.0,5.1],[7.5,6.4],[6.4,5.8],[6.2,5.3],[4.5,4.0],[5.3,5.0],[4.65,4.5],[5.15,5.5]];
const roomColors=[0xb99b76,0xaf9185,0x899c82,0x9b91a2,0xad9f81,0x82998f,0xa39692,0xb19783,0x839c9c,0xa0937d];
const edgeRooms=[0,1,3,4];
export const placements=[...junctions,...edgeRooms.map(i=>ring[i][3])].map((p,i)=>({
 ...p,angle:Math.atan2(p.x,-p.z),rx:roomSizes[i][0],rz:roomSizes[i][1],color:roomColors[i],
}));
export function localPoint(r,u,v){
 const sin=Math.sin(r.angle),cos=Math.cos(r.angle);
 return {x:r.x+u*cos+v*sin,z:r.z+u*sin-v*cos};
}
export function roomContains(r,x,z){
 const dx=x-r.x,dz=z-r.z,cos=Math.cos(r.angle),sin=Math.sin(r.angle);
 const u=dx*cos+dz*sin,v=dx*sin-dz*cos;
 return Math.pow(Math.abs(u)/r.rx,4)+Math.pow(Math.abs(v)/r.rz,4)<1;
}
export function roomAt(x,z){return placements.findIndex(r=>roomContains(r,x,z));}
export function sectorAt(x,z){return ((Math.round(Math.atan2(x,-z)*3/Math.PI)%6)+6)%6;}
export function deckHeight(x,z){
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
const paths=[...spokes.map((points,i)=>({points,width:gateWidth[i]})),...ring.map(points=>({points,width:2.72}))];
const barriers=placements.map((r,i)=>{
 const b=localPoint(r,i%2?2.55:-2.57,-.36);
 return {...b,radius:i<6?1.30:1.12,color:r.color};
});
const hallCover=angles.map((a,i)=>({...polar(12.9,a+.46),radius:i%2?.92:1.07,color:sectorColors[i]}));
export const cover=[...barriers,...hallCover];
function rawDeck(x,z){
 if(cover.some(p=>Math.hypot(x-p.x,z-p.z)<p.radius))return false;
 if(Math.hypot(x,z)<hubRadius||roomAt(x,z)>=0)return true;
 return paths.some(({points,width})=>points.some((p,i)=>i>0&&distanceToSegment(x,z,points[i-1],p)<width));
}
const key=(i,j)=>i*256+j;
const deckKeys=new Set();
export const deckCells=[];
const max=77;
for(let i=-max;i<=max;i++)for(let j=-max;j<=max;j++){
 const x=(i+.5)*gridSize,z=(j+.5)*gridSize;
 if(!rawDeck(x,z))continue;
 const room=roomAt(x,z),sector=sectorAt(x,z);
 deckKeys.add(key(i,j));deckCells.push({i,j,x,z,room,sector});
}
export const onDeck=(x,z)=>Math.abs(x)<50&&Math.abs(z)<50&&deckKeys.has(key(Math.floor(x/gridSize),Math.floor(z/gridSize)));
export function deckEdges(){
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
export const surfaceLift=localPoint(placements[7],0,2.1);
export const liftArrival=localPoint(placements[7],0,.15);
export const surfaceExit=localPoint(placements[3],0,3.15);
export const toolRack=localPoint(placements[7],-2.6,1.4);
export const delivery=localPoint(placements[9],0,2.15);
export const terminalPoint=r=>localPoint(r,0,-2.55);

export const spawnRadius=6.4;
export function hallSpawn(slot){
 const p=polar(spawnRadius,(slot%8)*Math.PI/4);
 return {...p,angle:Math.atan2(-p.x,-p.z)};
}
export const roomEntrances=[];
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
           roomEntrances.push({...entry,room,width:width*1.64,angle:Math.atan2((b.x-a.x)*outside,(b.z-a.z)*outside)});
         }
       }
       inside=next;
     }
   }
 }
}
