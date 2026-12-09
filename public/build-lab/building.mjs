import * as T from 'three';
import {mergeGeometries} from './vendor/addons/utils/BufferGeometryUtils.js';

import {cellSize} from './build-reach.mjs';
export {cellSize};
const half=cellSize/2,tau=Math.PI/2,skin=.12;
export const shapes={wall:'壁',floor:'床',ramp:'階段',roof:'屋根'};
export const editGrid=type=>type==='wall'?3:type==='ramp'?1:2;
export const fullMask=type=>type==='roof'?0:(1<<(editGrid(type)**2))-1;
const snap=value=>Math.floor(value/cellSize)*cellSize+half;
const material=(color,options={})=>new T.MeshStandardMaterial({color,roughness:.66,side:T.DoubleSide,...options});
const mats={wall:material(0xa27454),floor:material(0xa89272),ramp:material(0x8e938e),roof:material(0x878eaa)};
const ghostMaterial=material(0x269aff,{emissive:0x1778dc,emissiveIntensity:.38,transparent:true,opacity:.42,depthWrite:false});
const editMaterial=material(0x218aff,{emissive:0x165cba,emissiveIntensity:.5,transparent:true,opacity:.72,depthWrite:false});

const editSelected=material(0x144573,{transparent:true,opacity:.46,depthWrite:false});
const editHover=material(0xa1e4ff,{emissive:0x218aff,emissiveIntensity:.45,transparent:true,opacity:.85,depthWrite:false});
export function showEditCells(group,type,bits,hover){
 for(const tile of group.children){
   const index=tile.userData.cell, enabled=!!(bits&(1<<index));
   tile.material=index===hover?editHover:(type==='roof'?enabled:!enabled)?editSelected:editMaterial;
 }
}
export function validEdit(type,mask){
 const n=editGrid(type),limit=(1<<(n*n))-1;
 if(!Number.isInteger(mask)||mask<0||mask>limit)return false;
 if(type==='roof')return true;
 if(mask===0)return false;
 let pending=mask&-mask,seen=0;
 while(pending){
   const bit=pending&-pending;pending^=bit;if(seen&bit)continue;seen|=bit;
   const i=Math.log2(bit);
   for(const j of [i-n,i+n,i%n?i-1:-1,i%n<n-1?i+1:-1])if(j>=0&&j<n*n&&(mask&(1<<j))&&!(seen&(1<<j)))pending|=1<<j;
 }
 return seen===mask;
}
export function descriptor(type,point,rotation,baseHeight){
 const angle=rotation*tau,x=snap(point.x),z=snap(point.z);
 const y=baseHeight??Math.max(0,Math.min(20,Math.floor((point.y+.075)/cellSize)*cellSize));
 const d={type,x,y,z,angle,mask:fullMask(type),hp:235};
 if(type==='wall'){d.x+=Math.round(Math.sin(angle))*half;d.z+=Math.round(Math.cos(angle))*half;}
 const axis=type==='wall'?rotation%2:type==='ramp'||type==='roof'||type==='floor'?rotation%4:0;
 d.key=[type,d.x,d.y,d.z,axis].join('|');
 return d;
}
function top(type,u,v,mask,index){
 if(type==='ramp')return half-v;
 if(type==='roof'){
   const n=2,size=cellSize/n,cx=-half+(index%n+.5)*size,cz=-half+(Math.floor(index/n)+.5)*size;
   return mask&(1<<index)?1.45*Math.max(0,1-Math.max(Math.abs(u-cx),Math.abs(v-cz))/(size/2)):0;
 }
 return 0;
}
function plate(type,row,col,n,mask,margin){
 const s=cellSize/n,u=-half+col*s,v=-half+row*s;
 const x0=u+margin,z0=v+margin,x1=u+s-margin,z1=v+s-margin;
 const index=row*n+col;
 const vertices=[[x0,z0],[x0,z1],[x1,z1],[x1,z0],[(x0+x1)/2,(z0+z1)/2]].map(([x,z])=>[x,top(type,x,z,mask,index)+skin,z]);
 const triangle=[0,1,4,1,2,4,2,3,4,3,0,4];
 const lower=vertices.slice(0,4).map(([x,y,z])=>[x,y-skin,z]);
 const verts=[...vertices,...lower],indices=[...triangle,5,8,7,5,7,6];
 for(let a=0;a<4;a++){const b=(a+1)%4;indices.push(a,b,5+b,a,5+b,5+a);}
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(indices.flatMap(i=>verts[i]),3));
 geometry.computeVertexNormals();
 return geometry;
}
export function createBuild(piece,mode=false){
 const group=new T.Group();group.position.set(piece.x,piece.y,piece.z);group.rotation.y=piece.angle;
 const edit=mode==='edit',solid=!mode,n=editGrid(piece.type),size=cellSize/n;
 const geometries=[];
 for(let i=0;i<n*n;i++){
   if(!edit&&piece.type!=='roof'&&!(piece.mask&(1<<i)))continue;
   const row=Math.floor(i/n),col=i%n,margin=edit?.024:0;
   let geometry;
   if(piece.type==='wall'){
     const box=new T.BoxGeometry(size-margin*2,size-margin*2,.17);
     geometry=edit?box:box.toNonIndexed();
     if(!edit)box.dispose();
     geometry.translate(-half+(col+.5)*size,cellSize-(row+.5)*size,0);
   }else geometry=plate(piece.type,row,col,n,piece.mask,margin);
   if(edit){
     const mesh=new T.Mesh(geometry,editMaterial);mesh.userData.cell=i;group.add(mesh);
   }else geometries.push(geometry);
 }
 if(geometries.length){
   const geometry=mergeGeometries(geometries);
   for(const fragment of geometries)fragment.dispose();
   const mesh=new T.Mesh(geometry,mode?ghostMaterial:mats[piece.type]);
   mesh.castShadow=mesh.receiveShadow=solid;
   if(solid)mesh.userData.build=piece;
   group.add(mesh);
 }
 if(solid)piece.mesh=group;
 return group;
}
export function removeBuild(mesh){
 if(!mesh)return;
 mesh.removeFromParent();
 for(const child of mesh.children)child.geometry.dispose();
}
function local(piece,x,z){
 const dx=x-piece.x,dz=z-piece.z,c=Math.cos(piece.angle),s=Math.sin(piece.angle);
 return [dx*c-dz*s,dx*s+dz*c];
}
export function floorAt(piece,x,z){
 if(piece.type==='wall')return -Infinity;
 const [u,v]=local(piece,x,z),n=editGrid(piece.type),s=cellSize/n;
 if(u< -half||u>=half||v< -half||v>=half)return -Infinity;
 const i=Math.floor((v+half)/s)*n+Math.floor((u+half)/s);
 return piece.type==='roof'||piece.mask&(1<<i)?piece.y+top(piece.type,u,v,piece.mask,i)+skin:-Infinity;
}
export function intersectsBody(piece,x,y,z){
 if(piece.type!=='wall')return false;
 const [u,v]=local(piece,x,z),radius=.28,size=cellSize/3;
 if(Math.abs(v)>=.085+radius||Math.abs(u)>=half+radius||y+.10>=piece.y+cellSize||y+1.69<=piece.y)return false;
 for(let row=0;row<3;row++){
   const bottom=piece.y+cellSize-(row+1)*size;
   if(y+.10>=bottom+size||y+1.69<=bottom)continue;
   for(let col=0;col<3;col++){
     const left=col*size-half;
     if(u+radius>left&&u-radius<left+size&&(piece.mask&(1<<(row*3+col))))return true;
   }
 }
 return false;
}
function bounds(piece){
 const wall=piece.type==='wall',x=piece.x,z=piece.z;
 const width=wall?Math.abs(Math.cos(piece.angle))*half+.085:half;
 const depth=wall?Math.abs(Math.sin(piece.angle))*half+.085:half;
 return [x-width,x+width,z-depth,z+depth,piece.y,piece.y+(wall||piece.type==='ramp'?cellSize:piece.type==='roof'?1.45:skin)];
}
export function touchesBuild(a,b){
 const x=bounds(a),y=bounds(b),overlap=i=>Math.min(x[i+1],y[i+1])-Math.max(x[i],y[i]);
 const spans=[overlap(0),overlap(2),overlap(4)];
 return spans.every(v=>v>=-.15)&&spans.filter(v=>v>.08).length>=2;
}
export function hasSupport(piece,builds){
 return piece.y===0||[...builds].some(other=>touchesBuild(piece,other));
}
export function verticalContact(builds,x,z,from,to,bodyHeight){
 let floor=-Infinity,ceiling=Infinity;
 for(const piece of builds){
   const surface=floorAt(piece,x,z);
   if(!Number.isFinite(surface))continue;
   const previousHead=from+bodyHeight,nextHead=to+bodyHeight;
   const underside=surface-skin;
   if(to<=from&&surface<=from+.28&&surface>=to-.02)floor=Math.max(floor,surface);
   if(to>from&&previousHead<=underside+.03&&nextHead>=underside)ceiling=Math.min(ceiling,underside-bodyHeight);
 }
 return {floor,ceiling};
}
