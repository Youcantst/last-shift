import {attachRagdoll} from './ragdoll.mjs';
import {archivePartitions} from './archive-layout.mjs';
import {attachRunner} from '../runner-rig.mjs';
import * as T from 'three';
import {actorModel,disposeModel,handsModel,itemModel,material} from './models.mjs';
import {dist,worldAt} from './world.mjs';

const tileGeometry=new T.BoxGeometry(1,1,1);
const pipeGeometry=new T.CylinderGeometry(.5,.5,1,12);
const lampGeometry=new T.SphereGeometry(.5,14,8);
const silhouette=material(0x17211e,.12,.62);
const tape=material(0xbbac79,.12,.69);
const accentDark=material(0x303b3b,.49,.56);
const lightMaterial=new T.MeshBasicMaterial({color:0xf9ebc2});
const greenLight=new T.MeshBasicMaterial({color:0x87f1c2});
const portalRim=new T.MeshBasicMaterial({color:0x93d5c9});
const purpleRim=new T.MeshBasicMaterial({color:0xbb65f4});
const stainMaterial=new T.MeshStandardMaterial({color:0x070c08,roughness:.45});
const redStain=new T.MeshStandardMaterial({color:0x6c191b,roughness:.58});
const greenStain=new T.MeshStandardMaterial({color:0x44672b,roughness:.53});
const blackMaterial=new T.MeshBasicMaterial({color:0x141c1b});
const pools=new Map(),wallsBySize=new Map(),scans=new Map(),arches=new Map(),signs=new Map();
function wayfinding(text){
 if(signs.has(text))return signs.get(text);
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='#283e36';ctx.fillRect(0,0,512,112);ctx.strokeStyle='#aac2a7';ctx.lineWidth=3;ctx.strokeRect(11,10,490,91);
 ctx.fillStyle='#dae7d3';ctx.font='bold 39px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,56,465);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const material=new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false});
 signs.set(text,material);return material;
}
function scan(name,bump=false){
 const id=name+(bump?'-bump':'');
 if(!scans.has(id)){
   const texture=new T.TextureLoader().load('/expedition/textures/'+id+'.webp');
   texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;
   if(!bump)texture.colorSpace=T.SRGBColorSpace;
   scans.set(id,texture);
 }
 return scans.get(id);
}
function archGeometry(radius,depth){
 const key=radius.toFixed(2)+':'+depth;
 if(arches.has(key))return arches.get(key);
 const inner=radius-.25,outer=radius+.32,shape=new T.Shape();
 shape.absarc(0,0,outer,0,Math.PI,false);
 shape.lineTo(-inner,0);
 shape.absarc(0,0,inner,Math.PI,0,true);
 shape.closePath();
 const arch=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.04,bevelSize:.038,bevelSegments:2,curveSegments:20});
 arch.translate(0,0,-depth*.5);arches.set(key,arch);return arch;
}
function tiledBox(w,h,d,pitch=3.0){
 const key=[w,h,d,pitch].join(':');
 if(wallsBySize.has(key))return wallsBySize.get(key);
 const original=tileGeometry.clone(),uv=original.getAttribute('uv');
 for(let i=0;i<uv.count;i++){
   const face=Math.floor(i/4);
   const horizontal=face<2?d:w,vertical=face===2||face===3?d:h;
   uv.setXY(i,uv.getX(i)*horizontal/pitch,uv.getY(i)*vertical/pitch);
 }
 wallsBySize.set(key,original);return original;
}

function texture(type){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const ctx=canvas.getContext('2d'),rng=(()=>{let n=195137;return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);})();
 ctx.fillStyle=type==='water'?'#829d9a':'#c8c1a7';ctx.fillRect(0,0,512,512);
 for(let i=0;i<15000;i++){
   const x=rng()*512,y=rng()*512,v=rng();
   ctx.fillStyle=v>.51?`rgba(60,40,27,${.16*v})`:`rgba(255,255,228,${.31*v})`;
   ctx.fillRect(x,y,1+rng()*2,1+rng()*4);
 }
 for(let n=0;n<29;n++){
   const x=rng()*512,y=rng()*512,r=12+rng()*72,grad=ctx.createRadialGradient(x,y,3,x,y,r);
   grad.addColorStop(0,'#272b281c');grad.addColorStop(1,'#272b2800');
   ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 if(type==='wallpaper'||type==='hotel'){
   ctx.strokeStyle=type==='hotel'?'#53484f77':'#675e406a';
   ctx.lineWidth=2.5;
   for(let y=0;y<584;y+=64)for(let x=0;x<560;x+=64){
     const offset=y%128?32:0;
     ctx.beginPath();ctx.ellipse(x+offset,y,17,27,0,0,Math.PI*2);ctx.stroke();
     ctx.beginPath();ctx.ellipse(x+offset,y,8,13,0,0,Math.PI*2);ctx.stroke();
   }
   ctx.fillStyle='#7e765955';ctx.fillRect(254,0,2,512);
 }
 if(['pool','station','archive','market','mirror','terminal','floor','water'].includes(type)){
   const width=type==='station'?128:type==='water'?128:64,height=type==='station'?64:width;
   for(let y=0;y<512;y+=height)for(let x=0;x<512;x+=width){
     ctx.fillStyle=rng()>.5?'#f9ead23b':'#26372d28';ctx.fillRect(x+2,y+2,width-3,height-3);
     ctx.fillStyle='#3b393c73';ctx.fillRect(x,y,width,2);ctx.fillRect(x,y,2,height);
     ctx.fillStyle='#ffffdb4b';ctx.fillRect(x+3,y+3,width-5,1);
     if(rng()<.22){
       ctx.strokeStyle='#33342955';ctx.beginPath();ctx.moveTo(x+width*.4,y);ctx.lineTo(x+width*.33,y+height*.4);ctx.lineTo(x+width*.69,y+height*.83);ctx.stroke();
     }
   }
 }
 if(type==='water'){
   for(let n=0;n<75;n++){
     const y=rng()*512,x=rng()*512;
     ctx.strokeStyle=`rgba(210,251,231,${.19+rng()*.18})`;
     ctx.beginPath();ctx.moveTo(x,y);
     for(let i=0;i<55;i+=5)ctx.lineTo(x+i,y+Math.sin(i*.14+y)*3);
     ctx.stroke();
   }
 }
 const tex=new T.CanvasTexture(canvas);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
}

function materials(world){
 if(pools.has(world.level))return pools.get(world.level);
 const wallScan=['wallpaper','pool'].includes(world.style)?world.style:['station','service','street','terminal'].includes(world.style)?'concrete':null;
 const floorScan=world.style==='wallpaper'?'carpet':['pool','archive'].includes(world.style)?'pool':null;
 const wallTexture=wallScan?scan(wallScan):texture(world.style);
 const floorTexture=floorScan?scan(floorScan):texture(world.style==='hotel'?'hotel':'floor');
 const floor=new T.MeshStandardMaterial({
   color:floorScan==='carpet'?0xb5a784:floorScan?0x90aaa2:world.floor,map:floorTexture,
   roughness:world.style==='wallpaper'?.91:.66,bumpMap:floorScan?scan(floorScan,true):floorTexture,bumpScale:.046,side:T.DoubleSide
 });
 const wall=new T.MeshStandardMaterial({
   color:wallScan==='wallpaper'?0xd6c385:wallScan==='pool'?0xabc7c0:wallScan?0xa09f93:world.wall,
   map:wallTexture,bumpMap:wallScan?scan(wallScan,true):wallTexture,bumpScale:.036,
   roughness:world.style==='mirror'?.28:world.style==='pool'?.38:.81,metalness:world.style==='mirror'?.49:world.style==='pool'?.19:0
 });
 const finishes=[
   ['dirty_carpet',null],['dirty_tiles','dirty_tiles'],['dirty_tiles','dirty_tiles'],
   ['metal_plate','concrete_floor_02'],['wood_floor_worn',null],['dirty_tiles','concrete_floor_02'],
   ['concrete_floor_02','concrete_floor_02'],['worn_asphalt','concrete_floor_02'],
   ['metal_plate','metal_plate'],['dirty_tiles','concrete_floor_02']
 ];
 function finish(surface,name){
   if(!name)return;
   function file(type,colorSpace=''){
     const id='pbr:'+name+':'+type;
     if(!scans.has(id)){
       const map=new T.TextureLoader().load('/expedition/materials/'+name+'-'+type+'.jpg');
       map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=8;map.colorSpace=colorSpace;
       scans.set(id,map);
     }
     return scans.get(id);
   }
   surface.map=file('color',T.SRGBColorSpace);surface.normalMap=file('normal');
   surface.aoMap=surface.roughnessMap=surface.metalnessMap=file('arm');
   surface.bumpMap=null;surface.roughness=.91;surface.aoMapIntensity=.58;
   surface.metalness=name==='metal_plate'?.88:.11;surface.normalScale.set(.65,.65);
 }
 const [floorFinish,wallFinish]=finishes[world.level];
 finish(floor,floorFinish);finish(wall,wallFinish);
 if(world.level===6){floor.color.setHex(0xa5a6a0);wall.color.setHex(0xb6c4bc);}
 const trim=material(world.accent,.29,.52),ceiling=material(world.style==='wallpaper'?0xb4ac82:world.wall,0,.89);
 const wet=texture('water');
 const water=new T.MeshPhysicalMaterial({
   color:world.style==='pool'?0x387c78:0x43594b,map:wet,bumpMap:wet,bumpScale:.115,
   roughness:.15,metalness:.39,clearcoat:1,clearcoatRoughness:.14,envMapIntensity:1.5,
   side:T.DoubleSide,transparent:true,opacity:.92
 });
 const set={floor,wall,trim,ceiling,water,wet};
 pools.set(world.level,set);return set;
}

function floorGeometry(world,x,z,w,d,offset=0){
 const vertices=[],uv=[],indices=[];
 const localAtrium=world.level===0&&Math.abs(x-world.center(3,3).x)<27&&Math.abs(z-world.center(3,3).z)<22;
 const stepped=(world.style==='pool'||world.style==='archive'||localAtrium)&&offset<.027;
 const strips=stepped?Math.ceil(d/.46):6,columns=localAtrium?Math.ceil(w/.66):1;
 const start=z-d/2,end=z+d/2;
 function quad(x0,x1,z0,z1,heights){
   const index=vertices.length/3;
   const points=[[x0,z0],[x1,z0],[x0,z1],[x1,z1]];
   points.forEach(([xx,zz],i)=>{const yy=heights[i];vertices.push(xx,yy+offset,zz);uv.push(xx/5.4,zz/5.4+yy*.035);});
   indices.push(index,index+2,index+1,index+2,index+3,index+1);
 }
 for(let col=0;col<columns;col++){
   const x0=x-w/2+col*w/columns,x1=x0+w/columns;
   const sample=z=>[world.height(x0,z),world.height(x1,z)];
   let previous=sample(start-.008);
   for(let i=0;i<strips;i++){
     const z0=start+(end-start)*i/strips,z1=start+(end-start)*(i+1)/strips;
     const current=sample(stepped?(z0+z1)*.5:z0),next=stepped?current:sample(z1);
     if(stepped&&previous.some((h,j)=>h!==current[j]))quad(x0,x1,z0,z0,[...previous,...current]);
     quad(x0,x1,z0,z1,[...current,...next]);previous=next;
   }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}

const stamp=new T.Object3D();
function buildCell(world,i,j){
 const m=materials(world),g=new T.Group(),{x,z}=world.center(i,j),span=world.tile;
 const base=world.height(x,z),map=new Map(),patch=world.region(x,z),h=patch.building?.h??world.ceiling,lit=(i*11+j*7)%13!==8||patch.center;
 function add(geo,mat,px,y,pz,w,height,d,rx=0,ry=0,rz=0){
   const id=geo.id+':'+mat.id;
   if(!map.has(id))map.set(id,{geo,mat,transforms:[]});
   stamp.position.set(px,y,pz);stamp.rotation.set(rx,ry,rz);stamp.scale.set(w,height,d);stamp.updateMatrix();
   map.get(id).transforms.push(stamp.matrix.clone());
 }
 const box=(mat,...args)=>add(tileGeometry,mat,...args);
 const tube=(mat,...args)=>add(pipeGeometry,mat,...args);
 function floorSection(px,pz,w,d,mat=m.floor){
   const floor=new T.Mesh(floorGeometry(world,px,pz,w,d),mat);g.add(floor);floor.userData.uniqueGeometry=true;
 }
 if(patch.center&&patch.site.type==='shaft'){
   const edge=span*.43,margin=span*.07;
   for(const side of [-1,1]){
     floorSection(x+side*(span*.5-margin*.5),z,margin,span);
     floorSection(x,z+side*(span*.5-margin*.5),span-2*margin,margin);
   }
   floorSection(x,z,2.56,span,accentDark);floorSection(x,z,span,2.56,accentDark);
   box(blackMaterial,x,base-20,z,span*.86,.13,span*.86);
   for(const side of [-1,1]){
     box(accentDark,x+side*edge,base-10,z,.24,20,edge*2);
     box(accentDark,x,base-10,z+side*edge,edge*2,20,.24);
     for(const end of [-1,1]){
       box(m.trim,x+side*1.34,base+.76,z+end*span*.24,.07,.07,span*.30);
       box(m.trim,x+end*span*.24,base+.76,z+side*1.34,span*.30,.07,.07);
       for(let n=2;n<6;n++){
         box(m.trim,x+side*1.34,base+.39,z+end*span*n/15,.08,.78,.08);
         box(m.trim,x+end*span*n/15,base+.39,z+side*1.34,.08,.78,.08);
       }
     }
   }
 }else floorSection(x,z,span,span,world.level===0&&world.maintenanceHeight(x,z)<-1?materials(worldAt(3)).floor:m.floor);
 const style=world.style,water=style==='pool'||style==='archive',unroofed=style==='street';
 if(!unroofed&&patch.site?.type!=='atrium'){
   const top=new T.Mesh(floorGeometry(world,x,z,span,span,h),m.ceiling);
   top.material.side=T.DoubleSide;top.userData.uniqueGeometry=true;g.add(top);
 }
 function wallPiece(east,along,across,length,high=h,lower=0){
   if(length<.01)return;
   const px=east?x+across:x+along,pz=east?z+along:z+across,y=world.height(px,pz)+lower;
   const ceiling=(style==='pool'||style==='archive')?high+.82:high;
   const w=east?.39:length,d=east?length:.39,highWall=ceiling+.74;
   add(tiledBox(w,highWall,d,world.style==='wallpaper'?2.8:3.5),m.wall,px,y+ceiling/2-.37,pz,w,highWall,d);
   if(lower===0){
     box(m.trim,px,y+.16,pz,east?.47:length,.21,east?length:.47);
     if(style!=='wallpaper')box(accentDark,px,y+1.24,pz,east?.424:length,.07,east?length:.424);
   }
 }
 for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
   if(dx<0&&i>0||dz<0&&j>0)continue;
   const {width:length,offset,merged}=world.passage(i,j,i+dx,j+dz),half=span/2,edge=(dx||dz)*half;
   const adjacent=world.region(x+dx*span,z+dz*span).building;
   const wallHeight=adjacent?Math.max(h,adjacent.h):h;
   if(merged)continue;
   if(length===0){
     const parts=(style==='pool'||style==='archive')&&dx?4:1;
     for(let part=0;part<parts;part++)wallPiece(!!dx,-half+(part+.5)*span/parts,edge,span/parts+.025,wallHeight);
   }else{
     const start=offset-length/2,end=offset+length/2;
     wallPiece(!!dx,(start-half)/2,edge,start+half+.018,wallHeight);
     wallPiece(!!dx,(end+half)/2,edge,half-end+.018,wallHeight);
     if(!unroofed){
       const clear=Math.min(h-.32,(adjacent?.h??h)-.24,water?5.6:style==='station'?4.0:3.3);
       wallPiece(!!dx,offset,edge,length,wallHeight-clear,clear+.25);
       for(const side of [-1,1]){
         const px=dx?x+edge:x+offset+side*(length/2+.045),pz=dx?z+offset+side*(length/2+.045):z+edge;
         box(m.trim,px,world.height(px,pz)+clear/2,pz,.58,clear,.58);
       }
     }
     if(style==='pool'&&length>5&&h>=4.7){
       const px=dx?x+edge:x,pz=dx?z:z+edge,y=world.height(px,pz),radius=length/2;
       const arch=archGeometry(radius,.54);
       const top=Math.min(.84,(h-2.68)/radius);
       add(arch,m.wall,px,y+2.44,pz,1,top,1,0,dx?Math.PI/2:0,0);
       for(const side of [-1,1]){
         const postX=dx?px:px+side*radius,postZ=dx?pz+side*radius:pz;
         box(m.wall,postX,y+1.24,postZ,.62,2.49,.62);
         box(m.trim,postX,y+.17,postZ,.69,.25,.69);
       }
     }
   }
 }
 if(world.level===0&&patch.center&&patch.site.type==='atrium'){
   const ground=world.height(x,z),rail=material(0x7a644a,.62,.46);
   for(const side of [-1,1]){
     const railX=x+side*span*.43;
     for(let n=-5;n<=5;n++){
       const railZ=z+n*1.22,y=world.height(railX,railZ);
       box(rail,railX,y+.46,railZ,.06,.95,.06);
       box(rail,railX,y+.89,railZ,.05,.05,1.22);
     }
     for(let n=0;n<3;n++)tube(rail,x+side*(span*.37-n*.77),ground+.76+n*.37,z+.8,.19,span*.59,.19,Math.PI/2);
   }
   for(const side of [-1,1]){
     box(lightMaterial,x+side*4,ground+4.8,z+3,2.7,.085,.33);
     box(accentDark,x+side*5.5,ground+.75,z+4.1,1.10,1.50,.65);
     for(let row=0;row<4;row++)box(m.trim,x+side*5.5,ground+.27+row*.25,z+3.76,.65,.028,.035);
   }
 }
 if(patch.center&&patch.site.type==='atrium'){
   for(const side of [-1,1]){
     box(m.wall,x+side*span*.36,base+4.1,z,.92,8.2,1.02);
     box(m.wall,x,base+5.45,z+side*span*.36,span,.32,2.6);
     for(let n=-3;n<=3;n++)tube(m.trim,x+n*span/7,base+6.08,z+side*span*.31,.08,1,.08);
   }
   box(lightMaterial,x,base+8.35,z,span*.6,.065,span*.43);
 }
 if(patch.site?.type==='terrace'||patch.site?.type==='plaza'){
   for(const side of [-1,1]){
     box(m.wall,x+side*span*.32,base+.44,z,2.5,.88,1.42);
     box(m.trim,x+side*span*.32,base+.88,z,2.62,.12,1.52);
     if(patch.section%2===0)box(lightMaterial,x+side*span*.32,base+2.85,z,.7,.10,.35);
   }
 }
 if(unroofed){
   box(m.wall,x-span*.34,base+3,z-span*.36,3.2,6,3.4);
   box(m.wall,x+span*.34,base+4,z+span*.37,3.3,8,2.9);
   for(const side of [-1,1]){
     tube(accentDark,x+side*span*.34,base+1.8,z, .14,3.6,.14);
     box(lightMaterial,x+side*span*.34,base+3.52,z+.24,.20,.09,.73);
     box(accentDark,x+side*span*.34,base+3.61,z+.24,.32,.10,.83);
   }
 }else if(style==='wallpaper'&&patch.site?.type!=='atrium'){
   for(const xx of (patch.section===0?[-.85,.85]:patch.section===1?[-1.35,0,1.35]:[-1,1])){
     box(accentDark,x+xx*span*.21,base+h-.075,z,.54,.093,1.84);
     if(lit)box(lightMaterial,x+xx*span*.21,base+h-.137,z,.405,.045,1.66);
   }
   for(const side of [-1,1]){
     add(tiledBox(.78,h,.73,2.8),m.wall,x+side*span*.29,base+h*.5,z+span*.27,.78,h,.73);
     box(m.trim,x+side*span*.29,base+.135,z+span*.27,.84,.19,.79);
     box(m.trim,x+side*span*.29,base+h-.16,z+span*.27,.83,.12,.78);
   }
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
     box(m.wall,x+i*span/5,base+h-.006,z+j*span/5,span/5-.021,.018,span/5-.021);
   }

 }else{
   tube(accentDark,x,base+h-.355,z,.07,.68,.07);
   tube(accentDark,x,base+h-.72,z,.52,.15,.52);
   if(lit)tube(lightMaterial,x,base+h-.8,z,.39,.052,.39);
   if(water&&!patch.archive){
     for(const side of [-1,1]){
       box(m.wall,x+side*span*.31,base+h*.5,z-span*.32,.95,h,.91);
       box(m.trim,x+side*span*.31,base+.29,z-span*.32,1.1,.39,1.05);
     }
     if((i*7+j)%4!==1){
       const waterSurface=new T.Mesh(floorGeometry(world,x,z,span*.70,span*.62,.071),m.water);
       waterSurface.userData.uniqueGeometry=true;g.add(waterSurface);
       for(const side of [-1,1]){
         box(m.trim,x+side*span*.364,base+.032,z,.23,.06,span*.62);
         for(const offset of [-.25,.23])tube(accentDark,x+side*span*.364,base+.48,z+span*offset,.077,.96,.077);
         tube(m.trim,x+side*span*.364,base+.97,z,.077,span*.51,.077,Math.PI/2);
       }
     }
     if((i+j)%3===0){
       // Overhead service galleries decorate the pool without blocking the walkable lower deck.
       box(m.wall,x,base+h*.58,z-span*.38,span,.32,2.45);
       for(let section=-3;section<=3;section++)tube(accentDark,x+section*span/7,base+h*.58+.65,z-span*.3,.072,1.1,.072);
       tube(m.trim,x,base+h*.58+1.2,z-span*.3,.08,span,.08,0,0,Math.PI/2);
     }
   }
   if(style==='station'){
     box(tape,x+span*.26,base+.014,z,.145,.021,span);
     for(const side of [.34,.43])box(accentDark,x+span*side,base+.019,z,.046,.026,span);
     for(let tie=-6;tie<=6;tie++)box(m.trim,x+span*.39,base+.01,z+tie*span/13,.29,.02,.08);
   }
   if(style==='service'||style==='station'){
     for(const side of [-1,1]){
       tube(accentDark,x+side*span*.27,base+h-.38,z,.27,span,.27,Math.PI/2);
       for(const part of [-1,0,1])tube(m.trim,x+side*span*.27,base+h-.38,z+part*.29*span,.32,.078,.32,Math.PI/2);
     }
   }
   if(style==='market'){
     for(const side of [-1,1]){
       const px=x+side*span*.28,pz=z+span*.24;
       for(let y=.26;y<2.6;y+=.54){
         box(accentDark,px,base+y,pz,2.7,.08,.53);
         for(let n=-2;n<=2;n++)box(n%2?m.trim:m.wall,px+n*.44,base+y+.13,pz,.21,.24,.33);
       }
       for(const s of [-1,1])box(m.wall,px+s*1.31,base+1.34,pz,.088,2.7,.57);
     }
   }
   if(style==='hotel'){
     for(const side of [-1,1]){
       box(accentDark,x+side*span*.27,base+1.26,z+span*.36,1.27,2.52,.14);
       box(m.trim,x+side*span*.27+.42,base+1.10,z+span*.27,.10,.044,.12);
       tube(lightMaterial,x+side*span*.33,base+2.34,z-span*.32,.103,.19,.103);
     }
   }
   if(style==='mirror'||style==='terminal'){
     for(const side of [-1,1])box(m.trim,x+side*span*.27,base+1.33,z+span*.34,.10,2.6,2.4);
     for(const side of [-1,1])box(lightMaterial,x+side*span*.20,base+h-.12,z,.11,.07,span*.67);
   }
 }
 if(patch.archive){
   const {kind}=patch.archive;
   const floorY=(px,pz)=>world.height(px,pz);
   for(const part of archivePartitions(kind)){
     const px=x+part.x,pz=z+part.z,y=floorY(px,pz);
     add(tiledBox(part.w,h,part.d,3.5),m.wall,px,y+h*.5,pz,part.w,h,part.d,0,part.yaw);
     box(accentDark,px,y+.082,pz,part.w,.16,part.d+.06,0,part.yaw);
   }
   if(kind==='reading'||kind==='vault'){
     const waterSurface=new T.Mesh(floorGeometry(world,x+1.1,z-1.05,span*.78,span*.67,.032),m.water);
     waterSurface.userData.uniqueGeometry=true;g.add(waterSurface);
     const beamY=base+h-.53;
     for(const offset of [-5.8,2.4,6.1])box(accentDark,x+offset,beamY,z,.24,.58,span);
     if(kind==='reading'){
       const px=x+5.2,pz=z-4.6;
       box(m.wall,px,floorY(px,pz)+h/2,pz,.9,h,1);
       box(m.trim,px,floorY(px,pz)+.17,pz,1.08,.34,1.16);
       box(lightMaterial,x-3.5,beamY-.35,z+3.1,.38,.08,3.8);
     }
   }
   if(kind==='store'){
     const px=x-4.7,pz=z+3.9,y=floorY(px,pz);
     for(const side of [-1,1])box(accentDark,px+side*1.39,y+1.26,pz,.095,2.52,.82);
     for(let shelf=0;shelf<5;shelf++){
       const height=y+.19+shelf*.52;
       box(m.trim,px,height,pz,2.84,.087,.76,0,0,.026);
       for(let n=0;n<5;n++)if((i+j+n+shelf)%5!==2)
         box(n%3===0?tape:m.wall,px+(n-2)*.47,height+.20,pz,.38,.32,.47,0,n*.026,(n-2)*.082);
     }
   }
   if(kind==='transfer'||kind==='drain'){
     for(const side of [-1,1]){
       tube(side===1?m.trim:accentDark,x+side*3.1,base+h-.43,z,.18,span*.87,.18,Math.PI/2);
       for(const offset of [-4.7,.9,5.4])tube(m.trim,x+side*3.1,base+h-.43,z+offset,.249,.10,.249,Math.PI/2);
     }
     if(kind==='transfer'){
       const px=x-5.1,pz=z-2.8;
       box(m.wall,px,floorY(px,pz)+h/2,pz,.9,h,1.10);
     }
   }
   if(kind==='intake'){
     const beamY=base+h-.45;
     for(const px of [-2.7,4.4]){
       box(accentDark,x+px,beamY+.10,z+.9,.54,.24,6.7);
       box(lightMaterial,x+px,beamY-.035,z+.9,.23,.06,6.35);
     }
     const marker=new T.Mesh(new T.PlaneGeometry(4.2,.89),wayfinding('07 / FLOOD ARCHIVE'));
     marker.position.set(x+5.45,base+3.15,z-5.9);
     marker.userData.uniqueGeometry=true;g.add(marker);
     box(lightMaterial,x+5.45,base+3.82,z-5.65,3.4,.085,.16);
   }
 }
 if(patch.center){
   const names={atrium:'ATRIUM',shaft:'DEEP SHAFT',flood:'FLOODED GALLERY',platform:'PLATFORM',terrace:'UPPER TERRACE',plaza:'CROSSROADS'};
   const panel=new T.Mesh(new T.PlaneGeometry(3.6,.79),wayfinding(names[patch.site.type]));
   panel.userData.uniqueGeometry=true;panel.position.set(x,base+(water?4.0:2.88),z-span*.33);g.add(panel);
 }
 if(patch.site?.type==='platform'){
   for(const side of [-1,1]){
     box(m.wall,x+side*span*.40,base+1.38,z,1.9,2.76,span*.82);
     box(accentDark,x+side*span*.40,base+2.82,z,2.05,.23,span*.84);
     for(const offset of [-.22,0,.22]){
       box(blackMaterial,x+side*(span*.40-.98),base+1.84,z+offset*span,.052,.65,1.61);
       box(m.trim,x+side*(span*.40-.99),base+1.45,z+offset*span,.058,.088,1.68);
     }
   }
 }
 function border(point){
   if(world.cellAt(point.x,point.z).i!==i||world.cellAt(point.x,point.z).j!==j)return;
   const y=world.height(point.x,point.z);
   for(const side of [-1,1])box(greenLight,point.x+side*1.25,y+.04,point.z,.08,.055,2.5);
   for(const side of [-1,1])box(greenLight,point.x,y+.04,point.z+side*1.25,2.5,.055,.08);
 }
 border(world.exit);border(world.floorBreach);border(world.wallBreach);
 for(const {geo,mat,transforms} of map.values()){
   const batch=new T.InstancedMesh(geo,mat,transforms.length);
   for(const [index,matrix] of transforms.entries())batch.setMatrixAt(index,matrix);
   batch.computeBoundingSphere();g.add(batch);
 }
 return g;
}

function prop(root,world,x,z,group){
 group.position.set(x,world.height(x,z),z);root.add(group);return group;
}

export function expeditionScene(root){
 const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.22));
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.55;root.append(renderer.domElement);
 const scene=new T.Scene(),stage=new T.Group(),actors=new T.Group();
 const camera=new T.PerspectiveCamera(71,1,.064,101);
 const sky=new T.HemisphereLight(0xe5ecda,0x4a4b3b,1.35);
 const sun=new T.DirectionalLight(0xfff2d8,1.24);sun.position.set(-3,9,4);
 const torch=new T.SpotLight(0xffefcd,74,32,.46,.57,1.58);
 const fill=new T.PointLight(0xd7eddb,12,11,1.7);
 const archiveLights=[new T.PointLight(0xffe5bc,100,15,1.7),new T.PointLight(0xd4f4f2,125,21,1.6)];
 scene.add(...archiveLights);
 for(const light of archiveLights)light.visible=false;
 let litDistrictCell='';
 function lightDistrict(world,i,j){
   const cell=i+':'+j;
   if(cell===litDistrictCell)return;
   litDistrictCell=cell;
   const {x,z}=world.center(i,j),room=world.region(x,z).building;
   if(!room)return;
   const fixture=archiveLights[0],spill=archiveLights[1];
   fixture.color.setHex(world.light);
   fixture.intensity=world.style==='street'?56:room.h<4?65:124;
   fixture.position.set(x-2.7,world.height(x,z)+Math.min(5,room.h-.65),z+.9);
   const neighbor=world.neighbors(i,j).find(([k,l])=>world.passage(i,j,k,l).merged)
     ??world.neighbors(i,j).find(([k,l])=>world.open(i,j,k,l));
   if(neighbor){
     const position=world.center(...neighbor);
     spill.position.set(position.x,world.height(position.x,position.z)+3.8,position.z);
   }
   fixture.visible=true;spill.visible=Boolean(neighbor);
 }
 const carried=new T.Group();carried.position.set(.257,-.236,-.63);carried.rotation.set(-.034,.036,.028);
 const hands=handsModel(),mutatedHands=handsModel(true),aim=new T.Vector3();
 carried.add(hands,mutatedHands);
 const shell=itemModel('shell');shell.scale.setScalar(.65);shell.visible=false;carried.add(shell);
 const smooth=T.MathUtils.smoothstep;
 const envelope=(p,up,hold,down)=>smooth(p,0,up)*(1-smooth(p,hold,down));camera.add(carried);
 scene.background=new T.Color(0x101b1a);scene.add(stage,actors,sky,sun,torch,torch.target,fill,camera);
 scene.fog=new T.FogExp2(0x1e2925,.025);
 let reflections,reflectionPending=false;
 function enableReflections(){
   if(reflections){scene.environment=reflections.texture;return;}
   if(reflectionPending)return;
   reflectionPending=true;
   const schedule=window.requestIdleCallback||window.setTimeout;
   schedule(()=>{
     const pmrem=new T.PMREMGenerator(renderer);
     const studio=new T.Scene();studio.background=new T.Color(0x404540);
     const strip=new T.PlaneGeometry(7,1.4);
     for(const [x,y,z,c] of [[-4,5,6,0xdce7df],[4,5,-5,0x8fab9b],[-1,5,-3,0xffe3b5]]){
       const light=new T.Mesh(strip,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));
       light.position.set(x,y,z);light.lookAt(0,0,0);studio.add(light);
     }
     reflections=pmrem.fromScene(studio,.065,.1,23);
     strip.dispose();studio.children.forEach(light=>light.material.dispose());pmrem.dispose();
     reflectionPending=false;
     const current=visibleLevel>=0?worldAt(visibleLevel).style:'';
     if(['pool','archive','mirror'].includes(current))scene.environment=reflections.texture;
   });
 }

 const chunks=new Map(),models=new Map(),display={x:0,z:0,y:0};
 let previousViewX=0,previousViewZ=0,walkWeight=0,cycle=0;
 let pending=[],visibleLevel=-1,cellKey='',held=null,weapon=null,last=0,drawRatio=1.22,average=16,nextScale=0;
 function resize(){
   camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
   renderer.setSize(innerWidth,innerHeight);
 }
 addEventListener('resize',resize);resize();
 function removeGroup(group){
   group.traverse(part=>{if(part.isInstancedMesh)part.dispose();});
   disposeModel(group);
 }
 function clearLevel(){
   for(const group of chunks.values())removeGroup(group);
   for(const model of models.values()){model.ragdoll?.dispose();model.rig?.dispose();removeGroup(model.g);}
   chunks.clear();models.clear();pending=[];cellKey='';
 }
 function nearbyRagdollBoxes(center){
   const found=[],matrix=new T.Matrix4();
   for(const group of chunks.values())for(const mesh of group.children){
     if(!mesh.isInstancedMesh||!mesh.geometry.type.includes('Box')||mesh.material.transparent||mesh.material.isMeshBasicMaterial)continue;
     for(let i=0;i<mesh.count;i++){
       mesh.getMatrixAt(i,matrix);
       const position=new T.Vector3(),rotation=new T.Quaternion(),size=new T.Vector3();
       matrix.decompose(position,rotation,size);
       if(position.y-center.y>5||position.y-center.y<-5||size.y<.13)continue;
       if(Math.abs(position.x-center.x)>size.x*.5+4||Math.abs(position.z-center.z)>size.z*.5+4)continue;
       found.push({position,rotation,size});
     }
   }
   return found;
 }
 function stream(world,x,z,initial){
   const {i,j}=world.cellAt(x,z),id=i+':'+j;
   if(id!==cellKey){
     cellKey=id;const needed=new Set();pending=[];
     for(let dj=-3;dj<=3;dj++)for(let di=-3;di<=3;di++){
       const a=i+di,b=j+dj;
       if(a<0||a>=world.size||b<0||b>=world.size||Math.hypot(di,dj)>2.86)continue;
       const key=a+':'+b;
       needed.add(key);
       if(!chunks.has(key))pending.push({key,a,b,d:Math.hypot(di,dj)});
     }
     for(const [key,g] of chunks)if(!needed.has(key)){removeGroup(g);chunks.delete(key);}
     pending.sort((a,b)=>a.d-b.d);
   }
   const count=initial?5:2;
   for(let n=0;n<count&&pending.length;n++){
     const {a,b,key}=pending.shift(),chunk=buildCell(world,a,b);stage.add(chunk);chunks.set(key,chunk);
   }
 }
 const portalTarget=new T.WebGLRenderTarget(320,320),previewScene=new T.Scene();
 const portalCamera=new T.PerspectiveCamera(66,1,.065,75);
 const previewRoot=new T.Group();
 previewScene.add(previewRoot,new T.HemisphereLight(0xfff0d6,0x455949,2.05));
 const previewMaterial=new T.MeshBasicMaterial({map:portalTarget.texture,side:T.DoubleSide,toneMapped:false});
 const idlePortal=new T.MeshBasicMaterial({color:0x183c37,side:T.DoubleSide});
 let destinationKey='',lastPreview=0;
 function portalModel(irregular){
   const group=new T.Group();
   let geometry;
   if(irregular){
     const shape=new T.Shape();shape.moveTo(-1.1,-1.3);shape.lineTo(-.72,-.41);shape.lineTo(-1.25,.29);shape.lineTo(-.53,1.45);
     shape.lineTo(.17,.9);shape.lineTo(.95,1.27);shape.lineTo(1.17,.12);shape.lineTo(.67,-.56);shape.lineTo(.9,-1.34);shape.closePath();
     geometry=new T.ShapeGeometry(shape);
     const points=shape.getPoints().map(p=>new T.Vector3(p.x,p.y,0));
     const seam=new T.LineLoop(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:0xc777ff}));
     seam.userData.uniqueGeometry=true;group.add(seam);
   }else geometry=new T.PlaneGeometry(2.4,2.7);
   const surface=new T.Mesh(geometry,idlePortal);
   if(irregular){
     const uv=geometry.getAttribute('uv');
     for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)+1.3)/2.6,(uv.getY(i)+1.4)/2.8);
   }
   surface.userData.uniqueGeometry=true;group.add(surface);
   if(!irregular)for(const [x,y,w,h] of [[-1.23,0,.09,2.86],[1.23,0,.09,2.86],[0,1.39,2.53,.09],[0,-1.39,2.53,.09]]){
     const trim=new T.Mesh(tileGeometry,portalRim);trim.position.set(x,y,0);trim.scale.set(w,h,.085);group.add(trim);
   }
   return {g:group,surface};
 }
 function portalPreview(portal,ts){
   if(!portal)return;
   const {level,to}=portal;
   const dest=worldAt(level),destKey=level+':'+to.x+':'+to.z;
   if(destinationKey!==destKey){
     for(const child of [...previewRoot.children])removeGroup(child);
     destinationKey=destKey;
     const {i,j}=dest.cellAt(to.x,to.z);
     for(let z=Math.max(0,j-1);z<=Math.min(dest.size-1,j+2);z++)
       for(let x=Math.max(0,i-1);x<=Math.min(dest.size-1,i+1);x++)previewRoot.add(buildCell(dest,x,z));
     previewScene.background=new T.Color(dest.style==='wallpaper'?0x655a34:0x2c4b48);
     previewScene.fog=new T.FogExp2(previewScene.background,.033);
   }
   if(ts-lastPreview>95){
     lastPreview=ts;
     const lateral=T.MathUtils.clamp((camera.position.x-portal.g.position.x)*.30,-2.9,2.9);
     const height=dest.height(to.x,to.z)+1.67,front=camera.position.z<portal.g.position.z?1:-1;
     portalCamera.position.set(to.x+lateral,height,to.z-front*1.6);
     portalCamera.lookAt(to.x+lateral*.35,height,to.z+front*15);
     renderer.setRenderTarget(portalTarget);renderer.render(previewScene,portalCamera);renderer.setRenderTarget(null);
   }
   portal.surface.material=previewMaterial;
 }
 function device(feature){
   const group=new T.Group(),base=new T.Mesh(tileGeometry,feature.kind==='drop'?stainMaterial:accentDark);
   base.scale.set(1.6,feature.kind==='drop'?.035:.66,1.04);base.position.y=feature.kind==='drop'?.022:.33;group.add(base);
   if(feature.kind==='slide'){
     for(let n=0;n<10;n++){
       const segment=new T.Mesh(tileGeometry,n%2?greenLight:portalRim);
       segment.scale.set(1.5,.13,.64);segment.position.set(0,2.1-n*.22,n*.47);segment.rotation.x=.4;group.add(segment);
     }
     const disc=new T.Mesh(new T.CylinderGeometry(.52,.52,.085,16),accentDark);
     disc.rotation.z=Math.PI/2;disc.position.set(0,.53,4.68);disc.userData.uniqueGeometry=true;group.add(disc);
     for(let n=0;n<11;n++){
       const angle=n*Math.PI*2/11,tooth=new T.Mesh(tileGeometry,accentDark);
       tooth.position.set(0,.53+Math.cos(angle)*.53,4.68+Math.sin(angle)*.53);
       tooth.scale.set(.092,.15,.20);tooth.rotation.x=angle;group.add(tooth);
     }
   }
   const label=new T.Mesh(new T.PlaneGeometry(2.08,.46),wayfinding(feature.name));
   label.position.set(0,1.1,0);label.userData.uniqueGeometry=true;group.add(label);
   return {g:group,label};
 }
 let serverAt=0,frameAt=0,visualTime=0;
 function update(state,ts,yaw,pitch,local,spectatorHeight=2.12){
   const me=state?.me;if(!me)return;
   if(serverAt!==state.now){serverAt=state.now;frameAt=ts;}
   const now=visualTime=Math.max(visualTime,serverAt+Math.min(125,Math.max(0,ts-frameAt)));
   const world=worldAt(me.level),newLevel=visibleLevel!==me.level,dt=Math.min(.08,(ts-(last||ts-16))/1000);
   last=ts;
   if(newLevel){
     clearLevel();visibleLevel=me.level;litDistrictCell='';
     for(const light of archiveLights)light.visible=false;
     const water=world.style==='pool'||world.style==='archive';
     const fog=water?0x233c3a:world.style==='wallpaper'?0x3e3a25:world.style==='street'?0x333940:0x252b27;
     scene.background.set(fog);scene.fog.color.set(fog);
     scene.fog.density=world.style==='street'?.044:water?.024:.027;
     scene.environmentIntensity=.63;
     if(water||world.style==='mirror')enableReflections();else scene.environment=null;
     sky.color.set(world.light);sun.color.set(world.light);
     sky.intensity=water?2.30:world.style==='wallpaper'?2.85:2.13;
     sun.intensity=water?1.36:1.52;
     display.x=me.x;display.z=me.z;display.y=world.height(me.x,me.z);
     previousViewX=local.x;previousViewZ=local.z;walkWeight=0;cycle=0;
   }
   stream(world,local.x,local.z,newLevel);
   {const cell=world.cellAt(local.x,local.z);lightDistrict(world,cell.i,cell.j);}
   const wet=materials(world).wet;wet.offset.x=(ts*.000016)%1;
   const moved=Math.hypot(local.x-previousViewX,local.z-previousViewZ);
   previousViewX=local.x;previousViewZ=local.z;
   const validStride=moved<.65&&dt>0?moved:0;
   walkWeight=T.MathUtils.lerp(walkWeight,Math.min(1,validStride/Math.max(.001,dt*3.65)),1-Math.exp(-dt*7));
   cycle=(cycle+validStride*2.54)%(Math.PI*2);
   display.x=local.x;display.z=local.z;
   const floor=world.height(display.x,display.z),y=world.safe(display.x,display.z)?floor:world.height(me.x,me.z);
   display.y=T.MathUtils.lerp(display.y,y,Math.min(1,dt*10));
   const entity=me.status==='entity',spectating=me.status==='dead';
   const step=Math.sin(cycle),bob=me.status==='escaped'?0:Math.sin(cycle*2)*walkWeight*.006;
   camera.position.set(display.x,display.y+(entity?2.34:spectating?spectatorHeight:1.67)+bob,display.z);
   aim.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
   const caught=me.grab?.until>now?me.grab:null;
   if(caught){
     const captor=[...state.players,...state.entities].find(actor=>actor.id===caught.by);
     if(captor){
       const pressure=smooth((now-caught.at)/(caught.until-caught.at),0,.7);
       aim.lerp(new T.Vector3(captor.x-display.x,Math.max(-.25,world.height(captor.x,captor.z)+2.1-camera.position.y),captor.z-display.z).normalize(),pressure*.9);
       camera.position.y-=pressure*.28;
     }
   }
   camera.lookAt(camera.position.x+aim.x,camera.position.y+aim.y,camera.position.z+aim.z);
   if(me.ride){
     const progress=T.MathUtils.clamp((now-me.ride.at)/(me.ride.until-me.ride.at),0,1);
     const {x,z}=me.ride,base=world.height(x,z);
     if(progress<.72){
       camera.position.set(x,base+2.8-progress*2.4,z+progress*4.45);
       camera.lookAt(x,base+.74,z+5.2);
     }else{
       camera.position.set(x+2.4,base+.56,z+5.9);camera.lookAt(x,base+.50,z+progress*4.7);
     }
   }else if(me.slideDeath&&now-me.slideDeath.at<1800){
     const {x,z}=me.slideDeath,base=world.height(x,z);camera.position.set(x+2.4,base+.56,z+5.9);camera.lookAt(x,base+.28,z+4.68);
   }else if(me.caughtAt&&now-me.caughtAt<2100){
     camera.position.set(me.x+2.3,world.height(me.x,me.z)+.46,me.z+1.5);
     camera.lookAt(me.x,world.height(me.x,me.z)+.54,me.z);
   }
   torch.position.copy(camera.position);torch.position.y-=.1;
   torch.target.position.copy(torch.position).addScaledVector(aim,6);
   torch.visible=me.charge>0&&me.light&&me.items.some(item=>item?.type==='flashlight')&&me.status==='human';
   fill.position.copy(camera.position);fill.intensity=entity?9:18;
   const recoil=Math.max(0,1-(now-(me.firedAt||0))/240);
   const type=me.status==='human'?me.items[me.selected]?.type:null;
   if(type!==held){
     held=type;
     if(weapon)disposeModel(weapon);
     weapon=type?itemModel(type):null;
     if(weapon){
       if(type==='shotgun'){weapon.position.set(-.038,-.03,-.08);weapon.rotation.y=.065;}
       else{weapon.position.set(.04,-.03,-.07);weapon.scale.setScalar(1.25);}
       carried.add(weapon);
     }
   }
   carried.visible=!me.ride&&(me.status==='human'||entity);hands.visible=!entity;mutatedHands.visible=entity;
   carried.position.set(.271+step*.004*walkWeight,-.241+bob*.5,-.56+recoil*.09);
   carried.rotation.set(bob*.75+recoil*.23,.036,.028);
   hands.userData.left.position.set(0,0,0);hands.userData.left.rotation.set(0,0,0);
   hands.userData.right.position.set(0,0,0);hands.userData.right.rotation.set(0,0,0);
   mutatedHands.userData.left.position.set(0,0,0);mutatedHands.userData.right.position.set(0,0,0);
   if(weapon){
     weapon.rotation.set(0,type==='shotgun'?.065:0,0);
     if(weapon.userData.pump){
       const age=(now-(me.firedAt||0))/1000;
       const pump=envelope(age,.31,.43,.62)*.079;
       weapon.userData.pump.position.z=-.25+pump;
       hands.userData.left.position.z=pump;
     }
     if(weapon.userData.cap)weapon.userData.cap.position.y=.267;
     if(weapon.userData.tab)weapon.userData.tab.rotation.x=0;
   }
   shell.visible=false;
   const gesture=me.gesture,p=gesture?T.MathUtils.clamp((now-gesture.at)/(gesture.until-gesture.at),0,1):1;
   if(weapon?.userData.blade)weapon.userData.blade.visible=gesture?.kind==='slash'&&p<1;
   if(p<1){
     if(gesture.kind==='slash')carried.rotation.set(-.26-p*.73,Math.sin(p*Math.PI)*1.19,-.33+p*.6);
     if(gesture.kind==='reload'){
       const lower=envelope(p,.23,.69,.96),load=envelope(Math.max(0,p-.22),.21,.32,.55);
       carried.position.y-=lower*.18;carried.position.x-=lower*.11;
       carried.rotation.x-=lower*.25;carried.rotation.z-=lower*.45;
       hands.userData.left.position.set(-lower*.11+load*.14,-lower*.19+load*.31,lower*.13+load*.095);
       hands.userData.left.rotation.x=-.62*load;
       shell.visible=p>.27&&p<.66;shell.position.set(-.13+load*.16,-.20+load*.29,.05-load*.11);
       shell.rotation.x=Math.PI/2+load*.65;
       if(weapon?.userData.pump)weapon.userData.pump.position.z=-.25+envelope(Math.max(0,p-.59),.11,.18,.30)*.085;
     }else if(gesture.kind==='water'||gesture.kind==='tin'||gesture.kind==='battery'){
       const raise=envelope(p,.30,.72,.98),use=smooth(p,.38,.69);
       carried.position.set(.27-raise*.24,-.24+raise*.24,-.56+raise*.25);
       carried.rotation.z=raise*.18;
       hands.userData.left.position.set(raise*.09,raise*.13,raise*.15);
       hands.userData.right.rotation.x=-raise*.5;
       if(weapon){
         weapon.rotation.x=gesture.kind==='water'?-use*raise*1.17:gesture.kind==='tin'?-use*raise*.63:-use*.49;
         if(weapon.userData.cap)weapon.userData.cap.position.y=.267+smooth(p,.19,.40)*.075;
         if(weapon.userData.tab)weapon.userData.tab.rotation.x=-smooth(p,.18,.40)*1.3;
       }
     }else if(gesture.kind==='bite'){
       const reach=envelope(p,.27,.51,.94),pull=smooth(p,.52,.85);
       carried.position.z-=reach*.23;carried.position.x-=reach*.12;
       mutatedHands.userData.left.position.set(-reach*.20,reach*.24,-reach*.33+pull*.17);
       mutatedHands.userData.right.position.set(reach*.17,reach*.18,-reach*.21+pull*.18);
       carried.rotation.x=-reach*.33;
     }
   }
   const alive=new Set();
   function model(id,make,x,z){
     alive.add(id);let current=models.get(id);
     if(!current){
       current=make();prop(actors,world,x,z,current.g);models.set(id,current);
     }
     return current;
   }
   for(const q of [...state.players,...state.entities]){
     const kind=q.kind||q.status;
     const m=model('actor:'+q.id+':'+kind,()=>{
       const actor=actorModel(kind,q.variant);
       if(kind==='human'){
         const base=[...actor.g.children];
         attachRunner(actor.g,{color:0x848743,source:world.level===6?'/expedition/archive/explorer.glb':undefined}).then(rig=>{
           if(!actor.g.parent){rig.dispose();return;}
           actor.rig=rig;base.forEach(node=>{node.visible=false;});
         }).catch(()=>{});
       }
       return actor;
     },q.x,q.z);
     const rate=1-Math.exp(-dt*16);
     const gap=dist(m.g.position,q),moving=gap>.055;
     m.speed=T.MathUtils.lerp(m.speed??0,dt>0?Math.min(7,gap*rate/dt):0,rate);
     m.rig?.update(dt,{speed:world.level===6?m.speed:moving?3.65:0,hit:q.hitAt,action:q.gesture});
     m.g.position.x=T.MathUtils.lerp(m.g.position.x,q.x,rate);m.g.position.z=T.MathUtils.lerp(m.g.position.z,q.z,rate);
     m.g.position.y=world.height(m.g.position.x,m.g.position.z);
     m.g.rotation.y=q.yaw;
     const style=q.variant||0,monster=kind!=='human';
     const blend=moving?Math.sin(ts*(monster?.007+style*.0014:.009)+q.x*.06)*(monster?.48+style*.12:.58):Math.sin(ts*.002)*.033;
     const attack=q.gesture;
     const progress=attack?T.MathUtils.clamp((now-attack.at)/(attack.until-attack.at),0,1):1;
     const action=envelope(progress,.29,.61,1);
     const hurt=Math.max(0,1-(now-(q.hitAt||0))/360);
     const grapple=q.grab?.until>now?smooth((now-q.grab.at)/(q.grab.until-q.grab.at),0,.65):0;
     m.g.rotation.x=(monster?[-.11,-.05,-.31][style]-moving*.075-action*.39:0)+hurt*.17-grapple*.27;
     m.g.rotation.z=(monster?blend*.095:0)+hurt*.15*(q.hitSide||1)+grapple*.19;
     const low=monster&&(world.ceiling<4.2||style===2);
     if(low)m.g.scale.y=(style===2?.70:.93);else if(monster)m.g.scale.y=style===1?1.19:1.31;
     if(low&&style===0)m.g.rotation.x-=.48;
     if(monster&&style>0){m.g.rotation.x=action*.30; m.g.scale.set(1,1,1);}
     let collapse=0;
     if(q.fallAt){
       const fall=smooth((now-q.fallAt)/940,0,1);collapse=fall;
       m.g.rotation.z=fall*1.49+Math.sin(fall*16)*(1-fall)*.35;
       m.g.position.y+=fall*.22;
     }
     if(hurt>0){
       if(q.hitZone==='head')m.g.rotation.x+=hurt*.4;
       else if(q.hitZone==='leg')m.g.position.y-=hurt*.22;
       const hit=model('hit:'+q.id,()=>{
         const g=new T.Group();
         for(let i=0;i<9;i++){
           const fleck=new T.Mesh(lampGeometry,monster?(style===2?greenStain:stainMaterial):redStain);
           g.add(fleck);
         }
         return {g};
       },q.x,q.z);
       hit.g.position.set(q.x,world.height(q.x,q.z)+(q.hitZone==='head'?1.92:q.hitZone==='leg'?.62:1.34),q.z);
       hit.g.children.forEach((mesh,i)=>{
         const age=1-hurt,angle=i*2.4;
         mesh.position.set(Math.sin(angle)*age*.79,age*(i%3)*.22-age*age*.45,Math.cos(angle)*age*.82);
         mesh.scale.setScalar(.09*hurt+.018);
       });
     }
     m.legs.forEach((leg,i)=>{leg.rotation.x=blend*(i?1:-1)*(1-collapse)+action*.12+collapse*(i?.63:-.31);});
     m.arms.forEach((arm,i)=>{
       const swing=blend*(i?-1:1)*(monster?1.13:.53);
       arm.rotation.x=swing-action*(attack?.kind==='bite'?1.65:i?1.71:.42)-grapple*1.27-hurt*.38;
       arm.rotation.z=(i?1:-1)*(action*(attack?.kind==='bite'?.43:.26)+grapple*.24+collapse*.9);
     });

   }
   for(const q of state.loot){
     if(dist(me,q)>31)continue;
     const m=model('loot:'+q.id,()=>({g:itemModel(q.type)}),q.x,q.z);
     m.g.position.y=world.height(q.x,q.z)+.055+(q.type==='shotgun'?.035:0);
     m.g.rotation.y=(q.id*1.71)%Math.PI;
   }
   for(const q of [...world.bodies,...state.bodies]){
     if(dist(me,q)>42)continue;
     const body=model('body:'+q.id,()=>{
       const actor=actorModel('human'),g=new T.Group(),stain=new T.Mesh(tileGeometry,q.pose===2?redStain:stainMaterial);
       stain.scale.set(1.36,.016,1.2);stain.position.set(.15,.014,.22);g.add(stain);
       if(!q.eaten)g.add(actor.g);
       if(q.pose===3){const metal=new T.Mesh(tileGeometry,accentDark);metal.scale.set(.13,3.8,.16);metal.rotation.z=.32;g.add(metal);}
       if(q.pose===2)actor.g.traverse(part=>{if(part.position.y>1.48&&part.isMesh)part.visible=false;});
       const item={g,actor};
       if(q.id.startsWith('p:')&&!q.eaten)attachRunner(actor.g,{source:'/expedition/archive/explorer.glb',color:0x878959}).then(rig=>{
         if(!g.parent){rig.dispose();return;}
         item.rig=rig;
       }).catch(()=>{});
       return item;
     },q.x,q.z);
     body.g.position.set(q.x,world.height(q.x,q.z),q.z);body.g.rotation.y=q.yaw||0;
     body.actor.g.visible=!q.eaten;
     const dragged=state.entities.some(e=>e.carry===q.id);
     if(body.rig&&!dragged&&!q.eaten){
       if(!body.physicsRequested){
         body.physicsRequested=true;body.legacy=body.actor.g.children.filter(child=>child!==body.rig.actor.parent);
         body.actor.g.position.set(0,0,0);body.actor.g.rotation.set(0,0,0);
         body.legacy.forEach(child=>{child.visible=false;});
         attachRagdoll(body.rig.actor,world,nearbyRagdollBoxes,{zone:q.hitZone,side:q.hitSide}).then(physics=>{
           if(!body.g.parent){physics?.dispose();return;}
           body.ragdoll=physics;
           if(!physics){body.rig.dispose();body.rig=null;body.legacy.forEach(child=>{child.visible=true;});}
         }).catch(()=>{body.rig?.dispose();body.rig=null;body.legacy.forEach(child=>{child.visible=true;});});
       }
       body.ragdoll?.update(dt);
       continue;
     }
     if(dragged&&body.rig){
       body.ragdoll?.dispose();body.rig.dispose();body.rig=null;
       body.legacy?.forEach(child=>{child.visible=true;});
     }
     if(q.pose===1&&!dragged){
       body.actor.g.position.y=-.47;body.actor.g.rotation.x=-.22;
       body.actor.legs.forEach(leg=>{leg.rotation.x=-1.44;});
     }else{
       body.actor.g.position.y=.17;body.actor.g.rotation.x=Math.PI/2;
       body.actor.legs.forEach((leg,i)=>{leg.rotation.x=dragged?Math.sin(ts*.01+i)*.24:.25;});
     }
   }
   if(me.slideDeath&&now-me.slideDeath.at<3200){
     const q=me.slideDeath,age=(now-q.at)/1000;
     const split=model('slide-impact',()=>{
       const g=new T.Group(),upper=actorModel('human'),lower=actorModel('human');
       upper.g.traverse(part=>{if(part.parent===upper.g&&part.position.y<.88)part.visible=false;});
       lower.g.traverse(part=>{if(part.parent===lower.g&&part.position.y>.89)part.visible=false;});
       g.add(upper.g,lower.g);
       return {g,upper,lower};
     },q.x,q.z+4.68);
     split.upper.g.position.set(-age*.27,.31/(1+age*3),age*.62);
     split.lower.g.position.set(age*.31,.13,age*.35);
     for(const half of [split.upper.g,split.lower.g])half.rotation.x=1.38;
     const red=model('slide-burst',()=>{
       const g=new T.Group();for(let i=0;i<11;i++)g.add(new T.Mesh(lampGeometry,redStain));
       return {g};
     },q.x,q.z+4.68);
     red.g.children.forEach((part,i)=>{
       const travel=Math.min(1.35,age),angle=i*2.4;
       part.position.set(Math.cos(angle)*travel*.82,Math.max(.02,.32+travel*(i%3+1)*.38-travel*travel*1.65),Math.sin(angle)*travel*.51);
       part.scale.set(.13+travel*.11,Math.max(.018,.10-travel*.075),.13+travel*.13);
     });
   }
   for(const q of state.splashes){
     const ooze=model('spill:'+q.id,()=>{
       const g=new T.Group();
       for(let n=0;n<14;n++)g.add(new T.Mesh(lampGeometry,stainMaterial));
       return {g};
     },q.x,q.z);
     const age=smooth((now-q.at)/870,0,1);
     ooze.g.children.forEach((mesh,i)=>{
       const angle=i*2.4,spread=(.58+i*.13)*age;
       mesh.position.set(Math.sin(angle)*spread,Math.max(.015,Math.sin(age*Math.PI)*(i%4)*.25),Math.cos(angle)*spread);
       mesh.scale.set(.16+age*.29,(1-age)*.12+.015,.23+age*.19);
     });
   }
   let closest=null,portalDistance=36;
   for(const q of [...state.features,...(me.gate&&now-me.gate.at>550?[{...me.gate,id:'personal',kind:'portal',value:me.gate.level}]:[])]){
     const distance=dist(me,q);
     if(distance>37)continue;
     const portal=q.kind==='portal';
     const m=model('feature:'+q.id,()=>portal?portalModel(q.id==='personal'):device(q),q.x,q.z);
     if(portal){
       m.g.position.y=world.height(q.x,q.z)+1.41;m.g.rotation.y=q.yaw||0;
       m.surface.material=idlePortal;
       const level=q.value==='escape'?9:q.value;
       if(distance<portalDistance){portalDistance=distance;closest={...m,level,to:q.to||worldAt(level).entry};}
     }else m.label.rotation.y=Math.atan2(camera.position.x-q.x,camera.position.z-q.z);
   }
   portalPreview(closest,ts);
   for(const q of state.marks){
     const m=model('mark:'+q.id,()=>({g:new T.Mesh(tileGeometry,greenLight)}),q.x,q.z);
     m.g.position.y=world.height(q.x,q.z)+.017;m.g.scale.set(.13,.035,.60);m.g.rotation.y=q.yaw;
   }
   for(const [id,m] of models)if(!alive.has(id)){m.ragdoll?.dispose();m.rig?.dispose();disposeModel(m.g);models.delete(id);}
   average+=.08*(dt*1000-average);
   if(ts>nextScale){
     const max=Math.min(devicePixelRatio,1.22);
     const target=average>25?Math.max(.65,drawRatio-.14):average<17?Math.min(max,drawRatio+.07):drawRatio;
     nextScale=ts+2200;
     if(Math.abs(target-drawRatio)>.03){drawRatio=target;renderer.setPixelRatio(drawRatio);}
   }
   renderer.render(scene,camera);
 }
 return {update};
}
