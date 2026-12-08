import * as T from 'three';
export const cellSize=3;
export const shapes={wall:'壁',floor:'床',ramp:'階段',roof:'屋根'};
export const fullMask=511;
const tau=Math.PI/2, half=cellSize/2;
export const snap=value=>Math.floor(value/cellSize)*cellSize+half;
const mat={
 wall:new T.MeshStandardMaterial({color:0xc98a60,roughness:.65,metalness:.06,side:T.DoubleSide}),
 floor:new T.MeshStandardMaterial({color:0xc5a775,roughness:.66,side:T.DoubleSide}),
 ramp:new T.MeshStandardMaterial({color:0x9f9e8e,roughness:.60,metalness:.14,side:T.DoubleSide}),
 roof:new T.MeshStandardMaterial({color:0xb19cba,roughness:.68,metalness:.14,side:T.DoubleSide}),
};
const previewMat=new T.MeshStandardMaterial({color:0x81e0d7,emissive:0x3d938d,transparent:true,opacity:.35,side:T.DoubleSide,depthWrite:false});
export function tileHeight(type,x,z){
 if(type==='ramp')return half-z;
 if(type==='roof')return 1.16*(1-Math.max(Math.abs(x),Math.abs(z))/half);
 return 0;
}
export function validEdit(mask){
 if(mask<=0||mask>fullMask)return false;
 let pending=1;while(!(pending&mask))pending<<=1;
 let seen=0;
 while(pending){
   const bit=pending&-pending;pending^=bit;if(seen&bit)continue;seen|=bit;
   const i=Math.log2(bit);
   for(const offset of [-3,3,-1,1]){
     if((offset===1&&i%3===2)||(offset===-1&&i%3===0))continue;
     const next=i+offset;
     if(next>=0&&next<9&&(mask&(1<<next))&&!(seen&(1<<next)))pending|=1<<next;
   }
 }
 return seen===mask;
}
export function descriptor(type,point,rotation){
 const angle=rotation*tau, x=snap(point.x),z=snap(point.z);
 const y=Math.max(0,Math.min(18,Math.floor((point.y+.07)/cellSize)*cellSize));
 const d={type,x,y,z,angle,mask:fullMask,hp:235};
 if(type==='wall'){
   d.x+=Math.round(Math.sin(angle))*half;
   d.z+=Math.round(Math.cos(angle))*half;
 }
 const axis=type==='wall'||type==='ramp'?rotation%(type==='wall'?2:4):0;
 d.key=[type,d.x,d.y,d.z,axis].join('|');
 return d;
}
function surface(type,row,col){
 const x0=col-half,z0=row-half,x1=x0+.97,z1=z0+.97;
 const centerX=(x0+x1)/2,centerZ=(z0+z1)/2;
 const corners=[[x0,z0],[x0,z1],[x1,z1],[x1,z0]];
 const vertices=[...corners,[centerX,centerZ]].map(([x,z])=>[x,tileHeight(type,x,z)+.10,z]);
 const order=[0,1,4,1,2,4,2,3,4,3,0,4],buf=new T.BufferGeometry();
 buf.setAttribute('position',new T.Float32BufferAttribute(order.flatMap(i=>vertices[i]),3));buf.computeVertexNormals();return buf;
}
const wallTile=new T.BoxGeometry(.978,.978,.15);
const surfaceGeometries=Object.fromEntries(['floor','ramp','roof'].map(type=>[type,Array.from({length:9},(_,i)=>surface(type,Math.floor(i/3),i%3))]));
export function createBuild(piece,preview=false){
 const group=new T.Group();group.position.set(piece.x,piece.y,piece.z);group.rotation.y=piece.angle;
 for(let i=0;i<9;i++){
   if(!(piece.mask&(1<<i)))continue;
   const row=Math.floor(i/3),col=i%3;
   const mesh=new T.Mesh(piece.type==='wall'?wallTile:surfaceGeometries[piece.type][i],preview?previewMat:mat[piece.type]);
   if(piece.type==='wall')mesh.position.set(col-1,2.5-row,0);
   if(!preview){mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.build=piece;}
   group.add(mesh);
 }
 if(!preview)piece.mesh=group;
 return group;
}
function local(piece,x,z){
 const dx=x-piece.x,dz=z-piece.z,c=Math.cos(piece.angle),s=Math.sin(piece.angle);
 return [dx*c-dz*s,dx*s+dz*c];
}
export function floorAt(piece,x,z){
 if(piece.type==='wall')return -Infinity;
 const [u,v]=local(piece,x,z);
 if(u< -half||u>=half||v< -half||v>=half)return -Infinity;
 const i=Math.floor(v+half)*3+Math.floor(u+half);
 return piece.mask&(1<<i)?piece.y+tileHeight(piece.type,u,v)+.10:-Infinity;
}
export function intersectsBody(piece,x,y,z){
 if(piece.type!=='wall')return false;
 const [u,v]=local(piece,x,z), radius=.28;
 if(Math.abs(v)>=.075+radius||Math.abs(u)>=half+radius||y+.10>=piece.y+3||y+1.69<=piece.y)return false;
 for(let row=0;row<3;row++){
   const bottom=piece.y+2-row;
   if(y+.10>=bottom+1||y+1.69<=bottom)continue;
   for(let col=0;col<3;col++){
     const left=col-half;
     if(u+radius>left&&u-radius<left+1&&(piece.mask&(1<<(row*3+col))))return true;
   }
 }
 return false;
}
