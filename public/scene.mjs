import {batchScenery} from './static-batches.mjs';
import {cloakWarning,loungeHeight} from './shift-upgrade.mjs';
import {counterDuration,counterHitAt} from './counter.mjs';
import {insideRefuge,launchButton,refuge,refugeReturn} from './escape.mjs';
import {ejectionForStage,meetingShotTiming} from './ejection.mjs';
import {jumpDuration,jumpHeight} from './jump.mjs';
import {makeOriginalSuit} from './original-avatar.mjs';
import {loadAvatar} from './avatar-model.mjs';
import {motion} from './motion.mjs';
import {suits,suitIndex} from './rules.mjs';
import * as T from 'three';
import {colors,marks,panel,meetingTableRadius,roomEquipment,rulesAt,taskTarget} from './rules.mjs';

import {stageAt,roomSeat,gridSize,hubRadius,deckOf,lowerOffset,maxPlayers} from './deck.mjs';

const world=document.querySelector('#world');
export function createScene(stageId=0){
 const stage=stageAt(stageId);
 const {deckCells,deckEdges,paths,cover,roomEntrances,tone}=stage;
 const {rooms,exit,canOccupy,elevation,visible,tasks,vents}=rulesAt(stageId);
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;world.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x07121d);scene.fog=new T.FogExp2(0x07121d,.009);
 const fill=new T.PointLight(0xd8e9ff,6.3,10.5,1.7);scene.add(fill);
 const camera=new T.PerspectiveCamera(67,innerWidth/innerHeight,.075,500);
 const ceiling=new T.Group();scene.add(ceiling);
 scene.add(new T.HemisphereLight(0xeaf3ff,0x4d5560,2.6));
 const key=new T.DirectionalLight(0xf3f7ff,2.15);key.position.set(-12,28,14);scene.add(key);
 const shadow=new T.DirectionalLight(0xc7dfff,.68);
 const {camera:shadowCamera}=shadow.shadow;
 Object.assign(shadowCamera,{left:-11,right:11,top:11,bottom:-11,near:.5,far:43});
 shadowCamera.updateProjectionMatrix();shadow.shadow.normalBias=.035;shadow.castShadow=true;
 scene.add(shadow,shadow.target);
 let reflection,shadowAt=-Infinity,qualityLevel,drawRatio,maxRatio,frameAverage=16,adjustAt=0;
 function resolution(ratio){
   drawRatio=ratio;renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight);
 }
 function quality(level){
   qualityLevel=level;
   const high=level==='high',low=level==='low';shadow.visible=high;
   renderer.shadowMap.enabled=high;shadowAt=-Infinity;
   const size=1024;
   if(shadow.shadow.mapSize.width!==size){shadow.shadow.map?.dispose();shadow.shadow.map=null;shadow.shadow.mapSize.set(size,size);}
   if(!low&&!reflection){
     const studio=new T.Scene();studio.background=new T.Color(0x475361);
     const geometry=new T.PlaneGeometry(7,4);
     for(const [x,y,z,c] of [[-4,3,6,0xc6e9ff],[4,4,-5,0x93c3ff],[-1,5,-3,0xffdfb3]]){
       const panel=new T.Mesh(geometry,new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));panel.position.set(x,y,z);panel.lookAt(0,0,0);studio.add(panel);
     }
     const pmrem=new T.PMREMGenerator(renderer);reflection=pmrem.fromScene(studio,.075,.1,30);
     pmrem.dispose();geometry.dispose();studio.children.forEach(o=>o.material.dispose());
   }
   scene.environment=low?null:reflection.texture;scene.environmentIntensity=high?.67:.38;
   maxRatio=Math.min(devicePixelRatio,high?1.55:low?.9:1.1);
   resolution(maxRatio);frameAverage=16;adjustAt=performance.now()+2000;
 }
 quality(localStorage.getItem('shift-quality')||(matchMedia('(pointer: coarse)').matches?'low':'medium'));
 const edge=new T.DirectionalLight(0xd9e9ff,1.05);edge.position.set(11,10,-24);scene.add(edge);
 const materials=new Map(), geometries=new Map();
 function mat(c,e=0){const k=c+':'+e;if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color:c,roughness:.59,metalness:.26,emissive:e?c:0,emissiveIntensity:e}));return materials.get(k);}
 function box(w,h,d,c,x,y,z,parent=scene,e=0){
   const k=[w,h,d].join();if(!geometries.has(k))geometries.set(k,new T.BoxGeometry(w,h,d));
   const m=new T.Mesh(geometries.get(k),mat(c,e));m.position.set(x,y,z);parent.add(m);return m;
 }
 function rounded(w,h,d,c,x,y,z,parent=scene,glow=0){
   const bevel=Math.min(w,h,d)*.15;
   const k='bevel:'+[w,h,d].join(',');
   if(!geometries.has(k)){
     const hw=w/2-bevel,hh=h/2-bevel;
     const shape=new T.Shape();
     shape.moveTo(-hw,-hh);shape.lineTo(hw,-hh);shape.lineTo(hw,hh);shape.lineTo(-hw,hh);shape.closePath();
     const geometry=new T.ExtrudeGeometry(shape,{depth:d-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:3});
     geometry.translate(0,0,-d/2+bevel);geometries.set(k,geometry);
   }
   const mesh=new T.Mesh(geometries.get(k),mat(c,glow));
   mesh.position.set(x,y,z);parent.add(mesh);return mesh;
 }
 function sphere(r,c,x,y,z,parent=scene,e=0){
   const k='s'+r;if(!geometries.has(k))geometries.set(k,new T.SphereGeometry(r,16,10));
   const m=new T.Mesh(geometries.get(k),mat(c,e));m.position.set(x,y,z);parent.add(m);return m;
 }
 function label(text, color='#b0fbeb',sprite=false,width=4,background=true){
   const canvas=document.createElement('canvas');canvas.width=384;canvas.height=88;
   const ctx=canvas.getContext('2d');if(background){ctx.fillStyle='#0a1b27e9';ctx.beginPath();ctx.roundRect(2,4,380,80,16);ctx.fill();}
   ctx.font=background?'bold 38px sans-serif':'900 79px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,192,45,365);
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
   const m=sprite?new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false})):
    new T.Mesh(new T.PlaneGeometry(width,width*.21),new T.MeshBasicMaterial({map:texture,transparent:true,side:T.DoubleSide}));
   if(sprite){m.scale.set(width,width*.23,1);m.renderOrder=2;}
   return m;
 }
 function floor(w,d,x,z,c,y=0){
   box(w,.58,d,0x152635,x,y-.34,z);box(w-.12,.08,d-.12,c,x,y-.04,z);
   for(let u=-w/2+2;u<w/2-.3;u+=2)box(.024,.025,d-.18,0x274657,x+u,y,z);
   for(let v=-d/2+2;v<d/2-.3;v+=2)box(w-.18,.025,.024,0x274657,x,y,z+v);
 }
 function deckMesh(data,material,target=scene){
   const chunks=new Map();
   for(let i=0;i<data.points.length;i+=18){
     const x=(data.points[i]+data.points[i+6])*.5,z=(data.points[i+2]+data.points[i+8])*.5;
     const id=Math.floor(x/18)+':'+Math.floor(z/18);
     if(!chunks.has(id))chunks.set(id,sheet());
     const chunk=chunks.get(id);
     for(let j=0;j<18;j++){chunk.points.push(data.points[i+j]);chunk.colors.push(data.colors[i+j]);}
     const uv=i/3*2;
     for(let j=0;j<12;j++)chunk.uv.push(data.uv[uv+j]);
   }
   for(const chunk of chunks.values()){
     const geometry=new T.BufferGeometry();
     geometry.setAttribute('position',new T.Float32BufferAttribute(chunk.points,3));
     geometry.setAttribute('color',new T.Float32BufferAttribute(chunk.colors,3));
     geometry.setAttribute('uv',new T.Float32BufferAttribute(chunk.uv,2));
     geometry.computeVertexNormals();geometry.computeBoundingSphere();
     const mesh=new T.Mesh(geometry,material);mesh.receiveShadow=true;target.add(mesh);
   }
 }
 const sheet=()=>({points:[],colors:[],uv:[]});
 const deck=sheet(),walls=sheet(),trim=sheet(),roof=sheet();
 function quad(data,vertices,palette,uv){
   for(const i of [0,1,2,0,2,3]){
     data.points.push(...vertices[i]);const color=palette[i%palette.length];
     data.colors.push(color.r,color.g,color.b);data.uv.push(...uv[i]);
   }
 }
 const roofHeight=(x,z)=>{
   if(deckOf(x))return 3.55;
   if(stageId===0)return 3.55+Math.max(0,Math.min(1,(hubRadius-Math.hypot(x,z))/3.8))*3.25;
   if(stageId===1)return 3.55+Math.min(1,Math.max(0,Math.min((21-Math.abs(x))/3,(8-Math.abs(z))/2)))*4.25;
   return 3.55;
 };
 const tint=(c,m)=>new T.Color(c).multiplyScalar(m);
 function metalTexture(size,albedo){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
   const ctx=canvas.getContext('2d'),u=n=>n*size/256;
   ctx.fillStyle=albedo?'#dedbd2':'#b8b8b8';ctx.fillRect(0,0,size,size);
   for(let i=0;i<3000;i++){
     const x=(i*163)%size,y=(i*97+Math.floor(i/size)*23)%size;
     ctx.fillStyle=i%2?'#ffffff19':'#26232012';ctx.fillRect(x,y,u(3+i%5),u(.8));
   }
   ctx.strokeStyle=albedo?'#27222166':'#2f2f2f';ctx.lineWidth=u(3);ctx.strokeRect(u(1),u(1),u(254),u(254));
   ctx.strokeStyle='#ffffff65';ctx.lineWidth=u(1);ctx.strokeRect(u(5),u(5),u(247),u(247));
   for(const x of [11,245])for(const y of [11,245]){
     ctx.beginPath();ctx.arc(u(x),u(y),u(3.9),0,Math.PI*2);ctx.fillStyle='#302e2b88';ctx.fill();
     ctx.beginPath();ctx.moveTo(u(x-2.1),u(y+1.2));ctx.lineTo(u(x+2.1),u(y-1.2));ctx.strokeStyle='#eeebe179';ctx.stroke();
   }
   const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
   if(albedo)map.colorSpace=T.SRGBColorSpace;
   map.anisotropy=Math.min(12,renderer.capabilities.getMaxAnisotropy());
   return map;
 }
 const tiles=metalTexture(512,true), heightMap=metalTexture(256,false);
 const material=new T.MeshStandardMaterial({map:tiles,bumpMap:heightMap,bumpScale:.047,roughnessMap:heightMap,vertexColors:true,side:T.DoubleSide,metalness:.14,roughness:.77});
 const windows=sheet();
 const wallMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.68,metalness:.24,bumpMap:heightMap,bumpScale:.025});
 for(const cell of deckCells){
   const {i,j,room,x,z,level}=cell,hub=stage.isHub(x,z);
   const corners=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(pair=>pair.map(n=>n*gridSize));
   const c=hub?stage.hub:room>=0?rooms[room].color:level?0x526c72:tone;
   const fraction=(Math.abs(i*23+j*17)%13)/13;
   quad(deck,corners.map(([x,z])=>[x,elevation(x,z),z]),[tint(c,(hub?.87:room>=0?.65:.56)+fraction*.085)],corners.map(([x,z])=>[x*.46,z*.46]));
   if(!(stageId===2&&level&&Math.abs(x-lowerOffset)<7.5&&Math.abs(z-3)<2.1))quad(roof,corners.map(([x,z])=>[x,elevation(x,z)+roofHeight(x,z),z]),[tint(hub?0xd4dae0:room>=0?0x909ca4:0xb3bdc7,hub?.76:.60)],corners.map(([x,z])=>[x*.38,z*.38]));
 }
 const uv=[[0,0],[1,0],[1,1],[0,1]];
 for(const edge of deckEdges()){
   const [[x,z],[u,v]]=edge.points, y=elevation(x,z),h=elevation(u,v);
   const c=edge.room>=0?rooms[edge.room].color:0x456782;
   const warm=edge.level?0x5a737b:edge.room>=0?stage.roomWall:stage.wall;
   const topA=roofHeight(x,z),topB=roofHeight(u,v);
   for(const [bottom,upper] of (edge.bridge?[[0,.16],[.91,1.01]]:edge.window?[[0,.95],[2.77,3.55]]:[[0,null]])){
     const topLeft=upper??topA,topRight=upper??topB;
     const texLeft=(x+z)*.41,texRight=(u+v)*.41;
     quad(walls,[[x,y+bottom-.01,z],[u,h+bottom-.01,v],[u,h+topRight,v],[x,y+topLeft,z]],[tint(warm,.77)],
       [[texLeft,bottom*.55],[texRight,bottom*.55],[texRight,topRight*.55],[texLeft,topLeft*.55]]);
   }
   if(edge.window){
     quad(windows,[[x,y+.95,z],[u,h+.95,v],[u,h+2.77,v],[x,y+2.77,z]],[new T.Color(0x8cc4df)],uv);
     box(.093,1.86,.093,0x526f7d,x,y+1.86,z);
   }
   const layers=edge.window?[[.04,.15,.35]]:[[.04,.15,.35],[.82,.89,.74]];
   for(const [lo,hi,shade] of layers){
     const inwardX=(edge.x-(x+u)/2)*.034,inwardZ=(edge.z-(z+v)/2)*.034;
     quad(trim,[[x+inwardX,y+lo,z+inwardZ],[u+inwardX,h+lo,v+inwardZ],[u+inwardX,h+hi,v+inwardZ],[x+inwardX,y+hi,z+inwardZ]],[tint(c,shade)],uv);
   }
 }
 const hallFloor=new T.Mesh(new T.CircleGeometry(hubRadius,256),mat(stage.hub));
 hallFloor.rotation.x=-Math.PI/2;hallFloor.position.y=-.017;if(stageId===0)scene.add(hallFloor);else hallFloor.geometry.dispose();
 deckMesh(deck,material);deckMesh(walls,wallMaterial);
 deckMesh(windows,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false}));
 deckMesh(trim,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 deckMesh(roof,material,ceiling);
 if(stageId===0||stageId===3){
   const observation=rooms[4],canvas=document.createElement('canvas');
   canvas.width=768;canvas.height=384;
   const c=canvas.getContext('2d');c.fillStyle='#071221';c.fillRect(0,0,768,384);
   c.fillStyle='#dcf2ff';
   for(let i=0;i<170;i++)c.fillRect((i*131)%768,(i*i*91)%384,i%9===0?2:1,1);
   const glow=c.createRadialGradient(598,580,198,598,580,377);
   glow.addColorStop(0,'#2c4b6c');glow.addColorStop(.8,'#387cba');glow.addColorStop(.95,'#85bcdf');glow.addColorStop(1,'#c1e9ff');
   c.fillStyle=glow;c.beginPath();c.arc(598,580,377,0,Math.PI*2);c.fill();
   const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
   const view=new T.Mesh(new T.PlaneGeometry(27,11),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide,toneMapped:false}));
   view.position.set(observation.x,2.8,observation.z-12);scene.add(view);
 }
 if(stageId===1){
   const water=new T.Mesh(new T.BoxGeometry(9,.018,4.2),new T.MeshPhysicalMaterial({color:0x459ea7,metalness:.44,roughness:.17,clearcoat:1}));
   water.position.set(0,.045,1.8);scene.add(water);
   for(const x of [-4.6,4.6])box(.36,.13,4.7,0xcfc1ac,x,.075,1.8);
   for(const z of [-.55,4.15])box(9.5,.13,.36,0xded4c5,0,.075,z);
   for(const z of [-5.2,5.2])box(38.5,.34,.35,0x655748,0,6.49,z,ceiling);
   box(.85,.62,11.5,0xbd8544,-6.4,6.15,0,ceiling);
   box(.88,.54,1.35,0x5c514a,-6.4,5.61,2.55,ceiling);
   for(const x of [-6.57,-6.23])box(.028,1.65,.028,0x705e48,x,4.64,2.55,ceiling);
   box(1.65,.17,.9,0x9d7547,-6.4,3.78,2.55,ceiling);
 }
 if(stageId===2){
   for(let i=0;i<16;i++){
     const snow=new T.Mesh(new T.ConeGeometry(4+i%4*1.25,8+i%5*2.2,5),mat(i%2?0x9fb5c0:0xcbd9df));
     snow.position.set(-35+i*6.1,-1,22+Math.sin(i*2.7)*11);
     snow.rotation.y=i*1.4;scene.add(snow);
   }
   for(let i=0;i<24;i++){
     const rock=new T.Mesh(new T.DodecahedronGeometry(1,0),mat(i%2?0x315974:0x477e9a,.11));
     const side=i%2?-1:1;
     rock.position.set(lowerOffset-8+(i%9)*2,-21-(i%3)*4,3+side*(4.5+(i%4)*1.42));
     rock.scale.set(3.2,6.5+i%3,2.4);rock.rotation.set(i*.31,i*.8,i*.095);scene.add(rock);
   }
   for(let x=lowerOffset-7;x<=lowerOffset+7;x+=.66)for(const z of [1.6,4.4])box(.048,.96,.048,0x6a8190,x,-13.5,z);
 }
 if(stageId>=3){
   for(const room of rooms){
     const {x,z,name,level}=room,y=elevation(x,z);
     if(stageId===3&&name==='原子炉'){
       for(let i=0;i<6;i++)sphere(.56,i%2?0x62bfe9:0x78ebfc,x-2.1+i*.84,y+2.4,z-.85,scene,.85);
       box(5,.14,1.5,0x86eaff,x,y+3.05,z-.85,scene,.95);
     }
     if(stageId===4&&name.includes('培養'))for(const dx of [-2.25,2.25]){
       const glass=new T.Mesh(new T.CylinderGeometry(.62,.68,2.12,20),new T.MeshPhysicalMaterial({color:0x51cc9a,metalness:.2,roughness:.13,transparent:true,opacity:.32,clearcoat:1}));
       glass.position.set(x+dx,y+1.2,z+1.32);scene.add(glass);
       sphere(.36,0x58dca7,x+dx,y+1.24,z+1.32,scene,.61);
     }
     if(stageId===5&&!level){
       box(2.6,.21,.075,room.color,x,y+2.95,z+.16,scene,1.25);
       for(let n=0;n<4;n++)box(.11,.74,.11,n%2?0xff5caa:0x57eeef,x-2.7+n*1.8,y+2.85,z+.07,scene,.95);
     }
   }
   if(stageId===5)for(let i=0;i<17;i++){
     const x=-51+i*6.3,z=33+(i%3)*3.1,y=7+(i%5)*2.8;
     box(4,y*2,3.7,0x30374e,x,y,z);
     for(let row=0;row<6;row++)box(2.8,.17,.045,i%2?0x8b65cd:0x70bbc7,x,row*1.76+5,z-1.87,scene,.8);
   }
 }
 for(const [a,b] of paths){
   const length=Math.hypot(a.x-b.x,a.z-b.z),x=(a.x+b.x)/2,z=(a.z+b.z)/2;
   const heading=Math.atan2(b.x-a.x,b.z-a.z);
   const bottom=elevation(x,z),lamp=box(.20,.045,length*.84,deckOf(x)?0x9ad8e3:stage.light,x,bottom+roofHeight(x,z)-.06,z,ceiling,2.1);
   lamp.rotation.y=heading;
   const stripe=box(.065,.008,length*.96,stageId===1?0xa46d3d:0x335b88,x+Math.cos(heading)*1.2,bottom+.009,z-Math.sin(heading)*1.2);
   stripe.rotation.y=heading;
 }
 let fixtures=0;
 for(const [a,b] of paths){
   const len=Math.hypot(a.x-b.x,a.z-b.z);
   if(len<5.5||fixtures>=28)continue;
   const angle=Math.atan2(b.x-a.x,b.z-a.z),upper=!deckOf((a.x+b.x)/2);
   for(const t of [.31,.69]){
     const x=T.MathUtils.lerp(a.x,b.x,t),z=T.MathUtils.lerp(a.z,b.z,t),base=elevation(x,z);
     const offset=roofHeight(x,z);
     const mount=box(.57,.14,.48,upper?0x52585a:0x374b51,x,base+offset-.09,z,ceiling);
     mount.rotation.y=angle;
     const diffuser=box(.42,.044,.26,upper?0xe4e9d8:0x94cad3,x,base+offset-.17,z,ceiling,1.7);
     diffuser.rotation.y=angle;
   }
   fixtures++;
 }
 for(const entry of roomEntrances){
   const room=rooms[entry.room],half=entry.width/2;
   const recess=new T.Group();recess.position.set(entry.x,elevation(entry.x,entry.z),entry.z);recess.rotation.y=entry.angle;scene.add(recess);
   box(entry.width, .93,entry.depth,0xd8dfe5,0,3.085,-entry.depth/2,recess);
   box(entry.width,.026,entry.depth,0x647681,0,.008,-entry.depth/2,recess);
   const name=label(room.name,'#e3f1ff',false,Math.min(1.22,entry.width));
   name.position.set(0,2.82,.013);recess.add(name);
 }
 for(const flight of stage.flights){
   const steps=Math.round((flight.x1-flight.x0)/gridSize),rise=14/steps;
   for(let i=0;i<steps;i++){
     const x=flight.x0+(i+.5)*gridSize,top=-i*rise;
     box(gridSize+.004,rise+.052,flight.width*2+.12,0x58696d,x,top-(rise+.052)/2,flight.z);
     box(.032,.012,flight.width*2, i%6===0?0xc1a070:0x829291,x+gridSize*.45,top+.006,flight.z);
   }
   for(const side of [-1,1]){
     const z=flight.z+side*(flight.width-.06);
     for(let i=0;i<=steps;i+=4){
       const x=flight.x0+i*gridSize,top=-i*rise;
       box(.075,1.02,.075,0x807756,x,top+.51,z);
       if(i<steps){
         const run=4*gridSize,drop=4*rise;
         const rail=box(Math.hypot(run,drop),.058,.064,0xad9565,x+run/2,top+1-drop/2,z);
         rail.rotation.z=-Math.atan2(drop,run);
       }
     }
   }
 }
 for(const stair of stage.stairs){
   const sign=label(stair.name+(stair.level?' ↑ 上層':' ↓ 下層'),'#d5fff4',true,2.05);
   sign.material.depthTest=true;sign.position.set(stair.x,elevation(stair.x,stair.z)+2.56,stair.z);scene.add(sign);
 }
 for(const pillar of cover){
   const bottom=elevation(pillar.x,pillar.z);
   if(pillar.cargo){
     box(1.7,2.4,.92,0x69776d,pillar.x,bottom+1.2,pillar.z);
     for(let k=-3;k<=3;k++)box(.057,2.31,.044,0x495951,pillar.x+k*.23,bottom+1.18,pillar.z+.475);
     continue;
   }
   const body=new T.Mesh(new T.CylinderGeometry(pillar.radius+.08,pillar.radius+.14,3.45,12),mat(0x918a7c,.025));
   body.position.set(pillar.x,bottom+1.68,pillar.z);scene.add(body);
 }
 const trimRing=new T.Mesh(new T.RingGeometry(10.72,10.82,96),new T.MeshBasicMaterial({color:0xd8c29a,side:T.DoubleSide}));
 trimRing.rotation.x=-Math.PI/2;trimRing.position.y=.017;if(stageId===0)scene.add(trimRing);else trimRing.geometry.dispose();
 const chandelier=new T.Mesh(new T.TorusGeometry(7.7,.075,10,80),mat(0xffe2ab,2.4));
 chandelier.rotation.x=Math.PI/2;chandelier.position.y=5.48;if(stageId===0)ceiling.add(chandelier);else chandelier.geometry.dispose();
 const dome=new T.Mesh(new T.TorusGeometry(8.13,.13,10,80),mat(0x8b5945,.2));
 dome.rotation.x=Math.PI/2;dome.position.y=5.70;if(stageId===0)ceiling.add(dome);else dome.geometry.dispose();
 if(stageId===1){
   for(const z of [-5.2,0,5.2]){
     box(19,.34,.33,0x685b4a,0,4.89,z,ceiling);
     for(const x of [-7.2,7.2]){
       box(2.4,.12,.40,0xffac56,x,4.69,z,ceiling,1.25);
       box(.29,.66,.62,0x4b3f36,x,5.03,z,ceiling);
     }
   }
 }else if(stageId===2){
   for(const [x,z] of [[-4.8,-4.8],[4.8,-4.8],[4.8,4.8],[-4.8,4.8]]){
     const ring=new T.Mesh(new T.TorusGeometry(2.38,.053,8,48),mat(0x84f3e1,1.5));
     ring.rotation.x=Math.PI/2;ring.position.set(x,4.55,z);ceiling.add(ring);
     box(.14,.08,3.5,0xb6e7ec,x,4.78,z,ceiling,.95);
   }
 }
 const hubSign=label(['中央ホール','中央貨物庫','観測区画'][stageId]+'  /  LAST SHIFT','#ffe0aa',false,4.6);
 hubSign.position.set(0,stageId===2?2.9:4.18,stageId===0?-11.2:stageId===1?-6.8:-4.7);scene.add(hubSign);
 const utility=rooms[11],utilityBase=elevation(utility.x,utility.z);
 for(const side of [-1,1]){
   const geometry=new T.CylinderGeometry(.21,.21,Math.min(utility.rx,utility.rz)*1.55,12);
   const pipe=new T.Mesh(geometry,mat(stageId===1?0xa17b56:0x789ba8,.12));
   pipe.position.set(utility.x,utilityBase+2.92,utility.z+side*.82);pipe.rotation.z=Math.PI/2;scene.add(pipe);
 }
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=64;
 const shadeCtx=shadeCanvas.getContext('2d'),fade=shadeCtx.createRadialGradient(32,32,3,32,32,32);
 fade.addColorStop(0,'rgba(21,15,14,.54)');fade.addColorStop(.45,'rgba(22,15,13,.29)');fade.addColorStop(1,'rgba(23,17,15,0)');
 shadeCtx.fillStyle=fade;shadeCtx.fillRect(0,0,64,64);
 const shade=new T.MeshBasicMaterial({map:new T.CanvasTexture(shadeCanvas),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const shadeGeo=new T.PlaneGeometry(1,1);shadeGeo.rotateX(-Math.PI/2);
 function contact(width,depth,x,y,z,owner=scene){
   const m=new T.Mesh(shadeGeo,shade);m.position.set(x,y+.022,z);m.scale.set(width,1,depth);owner.add(m);return m;
 }
 function display(name,accent,parent){
   const screen=document.createElement('canvas');screen.width=512;screen.height=256;
   const c=screen.getContext('2d'),t=new T.Color(accent).getStyle();
   c.fillStyle='#182220';c.fillRect(0,0,512,256);c.fillStyle='#263430';c.fillRect(15,58,482,185);
   c.font='bold 24px sans-serif';c.fillStyle='#e4eadf';c.fillText(name,24,37);
   c.strokeStyle='#c5d1bf44';c.lineWidth=1;
   for(let x=30;x<380;x+=29){c.beginPath();c.moveTo(x,78);c.lineTo(x,219);c.stroke();}
   for(let y=79;y<230;y+=23){c.beginPath();c.moveTo(30,y);c.lineTo(368,y);c.stroke();}
   c.strokeStyle=t;c.lineWidth=3;c.beginPath();c.moveTo(30,155);
   for(let i=0;i<65;i++)c.lineTo(30+i*5.1,152+Math.sin(i*.36)*35*(.5+.5*Math.sin(i*.15))+Math.cos(i*.61)*9);
   c.stroke();c.fillStyle=t;
   for(let i=0;i<5;i++)c.fillRect(388,90+i*24,69+(i%3)*10,5);
   const texture=new T.CanvasTexture(screen);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
   const face=new T.Mesh(new T.PlaneGeometry(1.23,.62),new T.MeshBasicMaterial({map:texture}));
   face.position.set(0,1.27,-.05);face.rotation.x=-.24;parent.add(face);
 }
 for(const [i,r] of rooms.entries()){
   const base=elevation(r.x,r.z);
   const a=panel(r),bottom=elevation(a.x,a.z);
   const station=new T.Group();station.position.set(a.x,bottom,a.z);station.rotation.y=Math.PI-r.angle;scene.add(station);
   contact(2.65,1.55,0,0,0,station);
   rounded(1.9,.85,.69,0x504744,0,.43,0,station);
   rounded(1.37,.71,.13,0x343e3d,0,1.26,-.146,station).rotation.x=-.24;
   display(r.name,r.color,station);
   for(const s of [-1,1])rounded(.085,.60,.56,0xa09380,s*.92,.38,0,station);
   box(1.81,.10,.76,r.color,0,.88,0,station,.36);
   box(1.34,.043,.47,0x252328,0,.95,0,station);
   for(let row=0;row<3;row++)for(let col=0;col<4;col++)box(.20,.023,.06,(col+row)%3?r.color:0xeedbd0,(col-1.5)*.28,.979,(row-1)*.14,station,.87);
   const roomSet=new T.Group();roomSet.position.set(r.x,base,r.z);roomSet.rotation.y=r.angle;scene.add(roomSet);
   for(const {u,v,width,side} of roomEquipment(r,i)){
       rounded(width,.54,1.12,0x625955,u,.32,v,roomSet);
       if(v===1.4)contact(width+1.65,1.61,u,.0,v,roomSet);
       for(const side of [-1,1])box(.09,.35,1.04,0x796e5f,u+side*(width/2-.084),.31,v,roomSet);
       box(width+.12,.12,1.20,r.color,u,.65,v,roomSet,.27);
       if(i===3||i===8||i===11){
         const tank=new T.Mesh(new T.CylinderGeometry(width*.33,width*.36,1.60,18),mat(0xa6b1bd));
         tank.position.set(u,1.45,v);roomSet.add(tank);
         for(const height of [.89,1.92]){
           const band=new T.Mesh(new T.CylinderGeometry(width*.38,width*.38,.12,18),mat(0x354753));
           band.position.set(u,height,v);roomSet.add(band);
         }
         const pipe=new T.Mesh(new T.CylinderGeometry(.079,.079,.49,12),mat(i===3?0xd28941:0x58929f));
         pipe.position.set(u,2.42,v);roomSet.add(pipe);
         box(.028,.57,.032,0x83c9e6,u,1.48,v+width*.35,roomSet,1.1);
       }else if(i===2){
         for(const k of [-.24,0,.24])sphere(.24,side<0?0x608536:0x6ca24e,u+k,.83,v,roomSet,.14).scale.y=1.54;
       }else if(i===3||i===0){
         const cylinder=new T.Mesh(new T.CylinderGeometry(.26,.31,.62,14),mat(r.color,.15));cylinder.position.set(u,.96,v);roomSet.add(cylinder);
         box(.09,.057,.09,0xf6e5ce,u,1.31,v,roomSet,1);
       }else if(i===4||i===1){
         const instrument=new T.Mesh(new T.CylinderGeometry(.27,.39,.71,24),mat(0x7b7e78));
         instrument.position.set(u,1.04,v);instrument.rotation.x=.62;roomSet.add(instrument);
         const lens=sphere(.17,0x6f9292,u,1.28,v+.20,roomSet,.28);lens.scale.set(1,.71,.59);
       }else{
         rounded(.65,.38,.69,r.color,u,.9,v,roomSet,.075);
         box(.50,.026,.07,0xffe2b1,u,1.096,v,roomSet,.32);
         for(let j=-1;j<=1;j++)box(.39,.031,.019,0x444a47,u,.92+j*.063,v+.351,roomSet);
       }
     }
 }
 const table=new T.Mesh(new T.CylinderGeometry(meetingTableRadius,1.33,.82,16),mat(0x615b50));table.position.y=.43;scene.add(table);
 contact(4.35,3.91,0,0,0);
 const button=new T.Mesh(new T.CylinderGeometry(.38,.48,.12,24),mat(0xff725d,1.1));button.position.y=.91;scene.add(button);
 const halo=new T.Mesh(new T.RingGeometry(1.95,2.02,56),new T.MeshBasicMaterial({color:0x6ae7cc,side:T.DoubleSide}));halo.rotation.x=-Math.PI/2;halo.position.y=.035;scene.add(halo);
 const mapScenery=new T.Group();
 for(const child of [...scene.children])if(child!==ceiling&&(child.isMesh||child.isSprite||child.isGroup))mapScenery.add(child);
 scene.add(mapScenery);
 batchScenery(mapScenery);batchScenery(ceiling);
 const portal=new T.Group(),gateHeight=1.10,gateWidth=3.27;
 portal.position.set(exit.x,elevation(exit.x,exit.z),exit.z);scene.add(portal);
 function frameGate(group){
   for(const n of [-1,1])box(.33,2.3,.65,0x4cc5da,n*1.8,1.15,0,group,.62);
   box(3.95,.32,.65,0x4cc5da,0,2.36,0,group,.55);
 }
 frameGate(portal);
 const gateView=new T.WebGLRenderTarget(576,384);
 const gateSkin=new T.Mesh(new T.PlaneGeometry(gateWidth,gateHeight*2),new T.MeshBasicMaterial({map:gateView.texture,toneMapped:false,side:T.DoubleSide}));
 const gateSurface=new T.Group();
 gateSurface.position.set(0,gateHeight,0);portal.add(gateSurface);
 gateSurface.add(gateSkin);
 const seam=new T.LineLoop(new T.BufferGeometry().setFromPoints([
   new T.Vector3(-gateWidth/2,-gateHeight,.02),new T.Vector3(gateWidth/2,-gateHeight,.02),
   new T.Vector3(gateWidth/2,gateHeight,.02),new T.Vector3(-gateWidth/2,gateHeight,.02)
 ]),new T.LineBasicMaterial({color:0x9afff4,transparent:true,opacity:.85,depthWrite:false}));
 gateSurface.add(seam);
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 const gateMarker=label('脱出ゲート','#ffd28c',true,3.1);
 gateMarker.position.set(exit.x,portal.position.y+3.21,exit.z);
 gateMarker.material.depthTest=false;gateMarker.material.depthWrite=false;gateMarker.renderOrder=12;scene.add(gateMarker);
 const gateCamera=new T.PerspectiveCamera(66,576/384,.08,195);
 let gatePaint=0;
 const gateShot=Array.from({length:24},(_,i)=>{
   const a=i*Math.PI/12,dx=Math.sin(a),dz=Math.cos(a);
   const start={x:exit.x+dx*3.15,z:exit.z+dz*3.15};
   const end={x:exit.x+dx*2.4,z:exit.z+dz*2.4};
   return {start,end};
 }).find(({start,end})=>canOccupy(start.x,start.z,.20)&&canOccupy(end.x,end.z,.20)&&visible(start,exit))
   ||{start:{x:exit.x,z:exit.z-2.6},end:{x:exit.x,z:exit.z-2.2}};
 const refugeRoot=new T.Group();refugeRoot.position.x=refuge.x;scene.add(refugeRoot);
 box(13.2,.38,22.8,0x63767b,0,-.19,.5,refugeRoot);
 for(const side of [-1,1]){
   box(.126,.135,22.5,0x97bfb9,side*5.95,.87,.44,refugeRoot);
   box(.115,.08,22.5,0x6b9fa4,side*4.82,.016,.44,refugeRoot,.48);
   for(let z=-10;z<12;z+=2.4){
     box(.12,.88,.105,0x435d64,side*5.95,.435,z,refugeRoot);
     box(.13,.025,1.5,0xe2c58f,side*5.27,.025,z,refugeRoot,.45);
   }
 }
 for(let z=-10;z<12;z+=1.7)box(12,.012,.035,0x4e6469,0,.009,z,refugeRoot);
 box(4.3,.115,3.6,0x909a83,0,.054,9.17,refugeRoot);
 const pedestal=rounded(.63,.81,.48,0x68777a,0,.405,launchButton.z,refugeRoot);
 const launchLamp=box(.44,.095,.37,0x66e3be,0,.885,launchButton.z,refugeRoot,1.05);
 const launchSign=label('発進','#afffe9',true,1.15);
 launchSign.position.set(0,1.32,launchButton.z);launchSign.material.depthTest=true;refugeRoot.add(launchSign);
 const returnGate=new T.Group();returnGate.position.z=refugeReturn.z;refugeRoot.add(returnGate);frameGate(returnGate);
 const returnLabel=label('基地へ戻る','#ffdcaa',true,1.8);
 returnLabel.position.set(0,3.04,refugeReturn.z);returnLabel.material.depthTest=true;refugeRoot.add(returnLabel);
 const water=new T.Mesh(new T.PlaneGeometry(172,145),mat(0x547e87,.17));water.rotation.x=-Math.PI/2;water.position.set(0,-4.65,19);refugeRoot.add(water);
 for(let i=0;i<21;i++){
   const peak=new T.Mesh(new T.ConeGeometry(6+(i%5)*2.8,7+(i*11)%16,5),mat([0x687d84,0x577580,0x768e8b][i%3],.12));
   peak.position.set(Math.cos(i*2.12)*(39+i%5*7),-3,Math.sin(i*2.12)*(35+i%5*5)+16);
   peak.rotation.y=i*1.27;refugeRoot.add(peak);
 }
 const launchMoon=new T.Mesh(new T.SphereGeometry(6.7,30,18),new T.MeshBasicMaterial({color:0xd6e2d3}));launchMoon.position.set(-15,18,46);refugeRoot.add(launchMoon);
 const ductRoom=new T.Group();ductRoom.position.set(269,29,0);scene.add(ductRoom);
 box(2.04,.12,21,0x435660,0,-.06,0,ductRoom);
 box(2.04,.11,21,0x53656d,0,1.24,0,ductRoom);
 for(const side of [-1,1])box(.12,1.25,21,0x3a4e56,side*.98,.62,0,ductRoom);
 for(let z=-9.6;z<=10;z+=1.31){
   for(const side of [-1,1])box(.085,1.20,.072,0x657d84,side*.91,.60,z,ductRoom);
   box(1.9,.052,.065,0x677b83,0,1.17,z,ductRoom);
   box(1.8,.012,.06,0x566973,0,.007,z,ductRoom);
 }
 for(const z of [-8.2,-2.95,2.3,7.55])box(.16,.074,.64,0x8cd4de,-.63,1.16,z,ductRoom,1.28);
 box(2.04,1.26,.08,0x283d49,0,.63,10.48,ductRoom);
 const crawlHands=[-1,1].map(side=>{
   const arm=new T.Group();ductRoom.add(arm);
   rounded(.15,.125,.41,0x637884,0,.025,-.14,arm);
   rounded(.138,.10,.18,0x374959,0,.023,.09,arm);
   return arm;
 });
 const ductHatches=new Map();
 const objectiveMarkers=[];
 function buildObjectiveMarker(t){
   const group=new T.Group();scene.add(group);
   const marker=label(t.name,'#ffe2a0',true,2.85);marker.material.depthTest=true;marker.position.y=1.48;group.add(marker);
   if(t.type==='terminal'){
     rounded(.58,.25,.35,0x3b4448,0,.8,0,group);
     box(.44,.13,.055,0xffcb60,0,.88,.18,group,.9);
   }else if(t.type==='valve'){
     const loop=new T.Mesh(new T.TorusGeometry(.28,.050,11,36),mat(0xe1916e,.35));
     loop.position.y=.93;group.add(loop);box(.035,.53,.033,0xc47055,0,.93,0,group);
   }else{
     rounded(.57,.36,.43,t.item==='バッテリー'?0xd1ab57:0xb37d55,0,.27,0,group);
     box(.28,.052,.09,0xf8e2ae,0,.47,0,group,.5);
   }
   return group;
 }
 for(const v of vents){
   const y=elevation(v.x,v.z);
   const plate=new T.Group();plate.position.set(v.x,y+.066,v.z-.49);scene.add(plate);
   for(const x of [-.57,.57])box(.13,.055,1.02,0x3f4b4d,v.x+x,y+.039,v.z);
   for(const z of [-.53,.53])box(1.14,.056,.085,0x3f4b4d,v.x,y+.039,v.z+z);
   box(1.02,.023,.91,0x15212a,v.x,y+.012,v.z);
   for(let i=0;i<8;i++)box(1.02,.038,.038,0x9aa3a4,0,0,.071+i*.113,plate);
   for(const x of [-.52,.52])box(.05,.042,.89,0x687b83,x,0,.49,plate);
   ductHatches.set(v,plate);
 }
 const dots=new Float32Array(2700);
 for(let i=0;i<dots.length;i+=3){dots[i]=(Math.random()-.5)*240;dots[i+1]=-8-Math.random()*40;dots[i+2]=(Math.random()-.5)*230;}
 const stars=new T.BufferGeometry();stars.setAttribute('position',new T.BufferAttribute(dots,3));
 scene.add(new T.Points(stars,new T.PointsMaterial({color:0x6da9c6,size:.17,transparent:true,opacity:.75})));
 const planet=sphere(20,0x224965,-45,-25,-40);planet.scale.y=.86;
 const planetRing=new T.Mesh(new T.RingGeometry(23,27,80),new T.MeshBasicMaterial({color:0x4c859b,transparent:true,opacity:.3,side:T.DoubleSide}));planetRing.rotation.x=1.13;planetRing.rotation.z=.2;planetRing.position.copy(planet.position);scene.add(planetRing);

 function makeKnife(){
   const knife=new T.Group();
   box(.071,.083,.17,0x30262b,0,0,.075,knife);
   for(const z of [.028,.07,.112])box(.074,.086,.014,0x76636a,0,0,z,knife);
   box(.117,.041,.034,0xb29275,0,0,.177,knife);
   const shape=new T.Shape();
   shape.moveTo(.16,-.049);shape.lineTo(.29,-.05);shape.quadraticCurveTo(.392,-.043,.48,.022);
   shape.lineTo(.359,.039);shape.lineTo(.16,.041);shape.closePath();
   const blade=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.017,bevelEnabled:true,bevelSize:.007,bevelThickness:.007,bevelSegments:2}),mat(0xd9e1e5));
   blade.rotation.y=-Math.PI/2;blade.position.x=.011;knife.add(blade);
   return knife;
 }
 function makeCapsule(){
   const launcher=new T.Group();
   const segments=[
     [[0,-.12,.01],[0,-.097,.145]],
     [[0,-.097,.145],[0,-.027,.195]],
     [[0,-.12,.01],[0,-.015,-.035]],
     [[0,-.015,-.035],[0,.092,.09]],
   ];
   for(const [a,b] of segments){
     const start=new T.Vector3(...a),end=new T.Vector3(...b),axis=end.clone().sub(start);
     const beam=box(.044,.039,axis.length()+.021,0x303039,0,0,0,launcher);
     beam.position.copy(start).lerp(end,.5);beam.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize());
   }
   box(.071,.015,.067,0xe1b77f,0,-.10,.083,launcher,.38);
   const globe=new T.Mesh(new T.SphereGeometry(.138,28,20),new T.MeshPhysicalMaterial({color:0x92dfff,metalness:.18,roughness:.15,transparent:true,opacity:.44,depthWrite:false,clearcoat:.92,emissive:0x23598c,emissiveIntensity:.45}));
   globe.position.set(0,.075,.196);launcher.add(globe);
   sphere(.039,0xffd39f,0,.075,.196,launcher,2.3);
   for(const [i,color] of [0x00dbff,0xcd92ff,0x75f7ea].entries()){
     const band=new T.Mesh(new T.TorusGeometry(.073+i*.013,.005,7,32),mat(color,2.45));
     band.position.copy(globe.position);band.rotation.set(.52+i*.79,.65+i*.52,.47);launcher.add(band);
   }
   for(const x of [-.069,.069]){
     const collar=new T.Mesh(new T.TorusGeometry(.124,.011,8,32),mat(0x344052));
     collar.position.set(x,.073,.194);collar.rotation.y=Math.PI/2;launcher.add(collar);
   }
   return launcher;
 }
 const stainCanvas=document.createElement('canvas');stainCanvas.width=stainCanvas.height=128;
 const stainCtx=stainCanvas.getContext('2d');stainCtx.translate(64,64);
 for(let i=0;i<28;i++){
   const angle=i*2.39996,r=5+i*.92,x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   const fade=stainCtx.createRadialGradient(x,z,2,x,z,13+i%5*2);
   fade.addColorStop(0,i%2?'#792b36aa':'#591a25b8');fade.addColorStop(1,'#47141c00');
   stainCtx.fillStyle=fade;stainCtx.fillRect(x-24,z-24,48,48);
 }
 const stainTexture=new T.CanvasTexture(stainCanvas);stainTexture.colorSpace=T.SRGBColorSpace;
 const stainMaterial=new T.MeshBasicMaterial({map:stainTexture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
 const stainGeometry=new T.PlaneGeometry(2.3,1.95);
 function character(slot,name,hideTag=false,style=0) {
   const root=new T.Group(),suit=new T.Group();root.add(suit);scene.add(root);
   const color=colors[slot],design=suits[suitIndex(style)];
   const limbs=makeOriginalSuit(suit,design,color,{mat,box,rounded,sphere});
   root.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});
   const hiddenSuitMeshes=[];
   suit.traverse(part=>{if(part.isMesh)hiddenSuitMeshes.push(part);});
   const appearance={model:null};
   if(design.asset)loadAvatar(design.asset).then(model=>{
     if(!root.parent||appearance.spectral)return;
     for(const part of hiddenSuitMeshes)part.visible=false;
     suit.add(model.frame);model.frame.traverse(part=>{if(part.isMesh){part.castShadow=true;part.receiveShadow=true;}});appearance.model=model;
   }).catch(()=>{});
   const hand=limbs[1].elbow;
   const knife=makeKnife();knife.position.set(0,-.29,.09);hand.add(knife);knife.visible=false;
   const embedded=makeKnife();embedded.position.set(.24,1.59,.02);embedded.rotation.x=Math.PI/2;suit.add(embedded);embedded.visible=false;
   const digits=limbs.map(({elbow,s})=>{
     const n=label(s===1?'7':'6',s===1?'#3899ff':'#ff942c',true,1.65,false);
     n.material.depthTest=true;n.position.set(0,-.32,.24);n.visible=false;elbow.add(n);return n;
   });
   const energy=makeCapsule();energy.position.set(0,-.27,.075);hand.add(energy);energy.visible=false;
   const residue=new T.Group();root.add(residue);
   const disc=new T.Mesh(new T.RingGeometry(.28,.72,32),new T.MeshBasicMaterial({color:0x58bdff,side:T.DoubleSide,transparent:true,opacity:.73}));
   disc.rotation.x=-Math.PI/2;disc.position.y=.06;residue.add(disc);
   for(let j=0;j<12;j++)sphere(.046,0x57d1ff,Math.sin(j*3)*.51,.11+(j%4)*.12,Math.cos(j*3)*.7,residue,2.1);
   const ghostMat=new T.MeshBasicMaterial({color:0x66cdfd,transparent:true,opacity:.32,depthWrite:false});
   for(const [x,z,sx,sz] of [[0,.23,.22,.39],[0,.71,.14,.15],[-.25,.14,.07,.32],[.25,.14,.07,.32],[-.12,-.35,.089,.33],[.12,-.35,.089,.33]]){
     const part=new T.Mesh(new T.SphereGeometry(1,12,8),ghostMat);
     part.scale.set(sx,.065,sz);part.position.set(x,.13,z);residue.add(part);
   }
   residue.visible=false;
   const banana=new T.Group();root.add(banana);
   const curve=new T.QuadraticBezierCurve3(new T.Vector3(-.23,.2,0),new T.Vector3(.67,1.05,0),new T.Vector3(-.25,1.88,0));
   banana.add(new T.Mesh(new T.TubeGeometry(curve,22,.22,12,false),mat(0xffd64e,.15)));
   sphere(.12,0x6b5725,-.25,1.88,0,banana);
   for(const s of [-1,1])sphere(.049,0x302630,.21+s*.115,1.17,.197,banana);
   banana.visible=false;
   const tag=label(marks[slot]+' '+name,color,true,2.55);tag.position.y=2.5;root.add(tag);tag.visible=!hideTag;
   const outlineGeometry=new T.BoxGeometry(.84,1.98,.58);
   const outline=new T.LineSegments(new T.EdgesGeometry(outlineGeometry),new T.LineBasicMaterial({color:0xffa684,depthTest:false}));
   outlineGeometry.dispose();outline.position.y=1.04;outline.renderOrder=4;outline.visible=false;root.add(outline);
   const speech=label('🔊','#b4ffeb',true,.72);speech.material.depthTest=true;speech.position.y=2.68;speech.visible=false;root.add(speech);
   const stain=new T.Mesh(stainGeometry,stainMaterial);
   stain.rotation.x=-Math.PI/2;stain.position.set(0,.018,.10);stain.visible=false;root.add(stain);
   return {root,suit,limbs,appearance,stain,speech,outline,banana,knife,embedded,digits,energy,residue,tag,name,slot,style,shadow:contact(1.28,.93,0,0,0,root)};
 }
 const scenePlayers=new Map(), props=[];
 for(const [i,x,z] of [[0,2.5,0],[3,6,0],[4,10,-1],[5,15,-14],[1,-2,-5]]){
   const p=character(i,'',true);p.root.position.set(x,elevation(x,z),z);p.root.rotation.y=i;props.push(p);
 }
 const bayY=61, councilY=83;
 function roundRoom(y,color,waiting=false){
   const root=new T.Group();root.position.y=y;scene.add(root);
   const base=new T.Mesh(waiting?new T.CylinderGeometry(12,.5,.3,64):new T.RingGeometry(2.45,12,64),mat(color));
   if(!waiting)base.rotation.x=-Math.PI/2;
   base.position.y=-.1;root.add(base);
   const rim=new T.Mesh(new T.TorusGeometry(11.75,.115,9,68),mat(0x9ce1f2,1.3));
   rim.position.y=3.6;rim.rotation.x=Math.PI/2;root.add(rim);
   const wallMat=mat(waiting?0x455566:0xd3dfdf).clone();
   wallMat.side=T.BackSide;
   const wall=new T.Mesh(new T.CylinderGeometry(11.9,11.9,4,144,1,true),wallMat);
   wall.position.y=1.95;root.add(wall);
   for(let i=0;i<maxPlayers;i++){
     const p=roomSeat(i,waiting?6:7.25);
     const pad=new T.Mesh(new T.CylinderGeometry(.84,.87,.03,25),mat(waiting?0x8498aa:0x7d9aa3,.18));pad.position.set(p.x,-.072,p.z);root.add(pad);
   }
   return root;
 }
 const lobbyY=153,lobbyStage=new T.Group();
 lobbyStage.position.y=lobbyY;scene.add(lobbyStage);
 box(48,.3,36,0x4c6270,0,-.15,-4,lobbyStage).receiveShadow=true;
 const exterior=new T.TextureLoader().load('/lobby/antarctica.webp');exterior.colorSpace=T.SRGBColorSpace;
 const antarcticView=new T.Mesh(new T.PlaneGeometry(77,30),new T.MeshBasicMaterial({map:exterior,toneMapped:false}));
 antarcticView.position.set(0,8.8,-22.35);lobbyStage.add(antarcticView);
 const lobbyGlass=new T.Mesh(new T.PlaneGeometry(46,11.2),new T.MeshPhysicalMaterial({
   color:0xa9d7ed,metalness:.12,roughness:.14,clearcoat:1,transparent:true,opacity:.14,depthWrite:false
 }));
 lobbyGlass.position.set(0,6.36,-18.91);lobbyStage.add(lobbyGlass);
 for(let x=-23;x<=23;x+=4.6){
   box(.24,11.7,.42,0x3a5362,x,6.4,-18.82,lobbyStage);
   box(.047,11.3,.033,0x8daab7,x+.13,6.4,-18.58,lobbyStage);
 }
 for(const y of [.72,3.85,11.9])box(46,.21,.34,0x3b5767,0,y,-18.8,lobbyStage);
 box(48,.75,2,0x657f90,0,.38,-19.4,lobbyStage);
 box(48,.36,11.6,0x3d5261,0,12.1,-15,lobbyStage);
 for(let x=-22;x<=22;x+=2)box(.015,.006,35,0x8097a7,x,.003,-4,lobbyStage);
 for(let z=-21;z<14;z+=2)box(48,.006,.015,0x8499a6,0,.003,z,lobbyStage);
 for(const side of [-1,1]){
   box(.53,4.1,7.65,0x4c606c,side*12.6,2.05,-14.9,lobbyStage);
   box(.066,3.0,5.4,0xb4deef,side*12.29,2.2,-14.7,lobbyStage,.47);
   box(.137,.055,21,0xb4e6f7,side*8.4,.014,-6.95,lobbyStage,.53);
 }
 batchScenery(lobbyStage);
 const lobbyPositions=[
   {x:-2.2,z:1.8},{x:-5.5,z:.05},{x:1.1,z:.05},{x:4.4,z:-1.6},
   ...Array.from({length:11},(_,i)=>({x:(i<5?i-2:i-7.5)*2.45,z:i<5?-4.5:-7.7})),
   ...Array.from({length:9},(_,i)=>({x:(i%5-2)*2.55,z:i<5?-10.8:-13.35}))
 ];
 const lobbyPads=lobbyPositions.slice(0,15).map(({x,z})=>{
   const pad=new T.Mesh(new T.CylinderGeometry(1.03,1.13,.25,48),new T.MeshStandardMaterial({color:0xc9d7e5,metalness:.57,roughness:.29}));
   pad.position.set(x,.124,z);lobbyStage.add(pad);return pad;
 });
 const bay=new T.Group();bay.position.y=bayY;scene.add(bay);

 // Lounge geometry lives in the departure deck group so flight can hide it.
 function lounge(w,h,d,color,x,y,z,glow=0){
   const piece=box(w,h,d,color,x,y,z,bay,glow);piece.receiveShadow=true;return piece;
 }
 lounge(27,.20,17.6,0x667c90,0,-.10,.88);
 lounge(27,.28,17.6,0x25354a,0,6.24,.88);
 lounge(27,.28,5.55,0x4f657c,0,2.66,-4.75);
 lounge(27,.36,.24,0x71869c,0,3.72,-2.05);
 for(const x of [-13.55,13.55])lounge(.23,6.4,17.6,0x465b72,x,3.1,.88);
 lounge(27,6.2,.24,0x41556d,0,3.1,9.76);
 for(const y of [.35,3.15,5.85])lounge(27,.18,.28,0x668298,0,y,-7.9);
 const vista=document.createElement('canvas');vista.width=768;vista.height=384;
 const vc=vista.getContext('2d'),gradient=vc.createLinearGradient(0,0,0,384);gradient.addColorStop(0,'#090d25');gradient.addColorStop(1,'#273b6b');
 vc.fillStyle=gradient;vc.fillRect(0,0,768,384);vc.fillStyle='#b8def9';
 for(let i=0;i<155;i++)vc.fillRect(i*419%768,i*i*79%384,i%12?1:2,1);
 const loungePlanet=vc.createRadialGradient(535,226,14,582,328,170);loungePlanet.addColorStop(0,'#a8d9d8');loungePlanet.addColorStop(.76,'#446ba9');loungePlanet.addColorStop(1,'#273758');
 vc.fillStyle=loungePlanet;vc.beginPath();vc.arc(582,328,162,0,Math.PI*2);vc.fill();
 const panorama=new T.CanvasTexture(vista);panorama.colorSpace=T.SRGBColorSpace;
 const loungeWindow=new T.Mesh(new T.PlaneGeometry(27,6.4),new T.MeshBasicMaterial({map:panorama,side:T.DoubleSide}));loungeWindow.position.set(0,3.13,-8);bay.add(loungeWindow);
 for(const x of [-13,-7,-1,5,11,13])lounge(.16,6.4,.2,0x7590ab,x,3.13,-7.92);
 for(let i=0;i<14;i++)lounge(3.1,.20,.53,i%2?0x798fa1:0x829bae,8,.2*i+.1,4.75-i*.5);
 for(let i=0;i<7;i++)for(const x of [6.4,9.6])lounge(.095,.96,.095,0x79b6d0,x,.69+i*.4,4.65-i);
 for(const x of [-12.65,12.65])lounge(.10,.11,15,0x50c8ed,x,.35,.6,.9);
 for(const x of [-10.15,11.77]){
   lounge(3.6,.42,1.55,0x364f69,x,.28,-.68);
   lounge(3.6,.58,.32,0x254660,x,.7,-1.43);
   lounge(2.25,.115,.38,0x75c4e3,x,2.36,-1.45,.92);
 }
 for(const x of [-11.9,11.85])lounge(2.05,2.36,.22,0x526a7c,x,1.18,1.97);
 for(const x of [-9,0,9])lounge(5.3,.075,.8,0xa4dbf4,x,6.04,2,.8);
 for(const x of [-8,1,8]){
   lounge(2.4,.95,.8,0x3e526e,x,3.28,-6.5);
   lounge(2.15,.79,.145,0x61a9c5,x,4.2,-6.63,.58);
 }
 const launchPlate=new T.Mesh(new T.CylinderGeometry(3.9,3.9,.042,64),mat(0x526c88));launchPlate.position.set(0,.01,3.45);bay.add(launchPlate);
 const baySign=label('出発デッキ  /  LAST SHIFT','#c9eeff',false,5.1);
 baySign.position.set(0,4.9,-7.72);bay.add(baySign);
 batchScenery(bay);
 const council=roundRoom(councilY,0xe6eded);
 const hatchRim=new T.Mesh(new T.TorusGeometry(2.44,.1,9,68),mat(0x4f8596,.8));
 hatchRim.rotation.x=Math.PI/2;hatchRim.position.y=-.054;council.add(hatchRim);
 const petals=[];
 for(let i=0;i<8;i++){
   const petal=new T.Mesh(new T.CircleGeometry(2.44,12,i*Math.PI/4,Math.PI/4),mat(i%2?0xadc0c7:0xbdcbd0));
   petal.rotation.x=-Math.PI/2;petal.position.y=-.092;council.add(petal);petals.push(petal);
 }
 const iceSet=new T.Group(),cargoSet=new T.Group();
 for(const set of [iceSet,cargoSet]){set.position.y=councilY;set.visible=false;scene.add(set);}
 box(3.6,.31,10,0x5a6d79,0,-.15,-3,iceSet);
 for(let z=-7.8;z<2;z+=.27)box(3.48,.034,.052,0x354852,0,.017,z,iceSet);
 for(const side of [-1,1]){
   for(let z=-7;z<1.8;z+=1.5)box(.06,.94,.065,0x9b8554,side*1.73,.47,z,iceSet);
   box(.065,.067,9.4,0xbca56c,side*1.73,.96,-2.9,iceSet);
   for(let i=0;i<12;i++){
     const ice=new T.Mesh(new T.DodecahedronGeometry(1,0),mat(i%2?0x416d86:0x284e67,.17));
     ice.position.set(side*(4.9+(i%3)*.86),-4-i%4*4,5-i*1.73);ice.scale.set(3.1,8+i%3,2.5);
     ice.rotation.set(i*.33,i*.71,i*.14);iceSet.add(ice);
   }
 }
 box(.52,.14,2.95,0x85b5cb,-2.7,3.04,-2.25,iceSet,1.65);
 const propGun=new T.Group();iceSet.add(propGun);
 rounded(.12,.155,.43,0x28333a,0,.01,.14,propGun);
 rounded(.09,.09,.37,0x67533e,0,-.015,-.19,propGun);
 rounded(.064,.063,.66,0x303c45,0,.039,-.42,propGun);
 rounded(.085,.11,.23,0x49443b,0,.008,.42,propGun);
 const councilPistol=new T.Group();scene.add(councilPistol);councilPistol.visible=false;
 rounded(.09,.09,.31,0x252e3a,0,.075,.095,councilPistol);
 rounded(.075,.16,.083,0x383c42,0,-.038,.04,councilPistol);
 const councilFlash=sphere(.13,0xffc466,0,.078,.278,councilPistol,4);
 const jets=new T.Group();scene.add(jets);jets.visible=false;
 const jetDirection=new T.Vector3(0,1,0);
 for(let i=0;i<4;i++){
   const plume=new T.Mesh(new T.ConeGeometry(.12,.66,12),new T.MeshBasicMaterial({color:i<2?0xffaa36:0xff6e24,transparent:true,opacity:.9,depthWrite:false}));
   plume.geometry.translate(0,.36,0);jets.add(plume);
 }
 const airlockField=new T.Mesh(new T.CylinderGeometry(2.05,2.38,2.6,64,1,true),new T.MeshBasicMaterial({
   color:0x69dbff,side:T.DoubleSide,transparent:true,opacity:0,depthWrite:false
 }));
 airlockField.position.y=1.3;council.add(airlockField);airlockField.visible=false;
 const flash=sphere(.23,0xffca71,0,.03,-.84,propGun,3.5);flash.visible=false;
 const iceLight=new T.PointLight(0x93deff,23,19,1.6);iceLight.position.set(0,4.5,-1);iceSet.add(iceLight);
 box(12,.34,10,0x505c5d,0,-.16,-3.2,cargoSet);
 for(const x of [-3.4,3.4]){
   box(.38,3.8,.38,0x585149,x,1.9,-5.1,cargoSet);
   box(.095,.095,8.7,0xc59a5a,x,.9,-3.4,cargoSet);
 }
 box(7.1,.35,.42,0x9b7950,0,3.75,-5.1,cargoSet);
 const crate=new T.Group();cargoSet.add(crate);
 box(2.53,.16,2.4,0x845745,0,.08,0,crate);
 box(2.53,.16,2.4,0x805645,0,2.47,0,crate);
 box(2.53,2.4,.11,0x7c5243,0,1.26,1.15,crate);
 for(const side of [-1,1]){
   box(.105,2.28,2.4,0x895945,side*1.2,1.27,0,crate);
   for(let z=-1;z<1.1;z+=.27)box(.045,2.19,.055,0x6e483d,side*1.27,1.28,z,crate);
 }
 const crateDoor=new T.Group();crateDoor.position.set(-1.22,0,-1.19);crate.add(crateDoor);
 box(2.44,2.32,.13,0x8e614a,1.22,1.28,0,crateDoor);
 const timerLights=new T.Group();timerLights.position.set(1.22,1.17,.086);crateDoor.add(timerLights);
 box(.72,.265,.065,0x2b3333,0,0,0,timerLights);
 const timerBars=Array.from({length:5},(_,i)=>box(.082,.12,.024,0xff663d,(i-2)*.122,0,-.04,timerLights,1.65));
 box(140,.1,140,0x264c58,0,-7.6,17,cargoSet);
 const splashRing=new T.Mesh(new T.RingGeometry(.85,1,44),new T.MeshBasicMaterial({color:0xb3e3e7,side:T.DoubleSide,transparent:true}));
 splashRing.rotation.x=-Math.PI/2;splashRing.position.set(0,-7.53,5.4);cargoSet.add(splashRing);
 const burstGroup=new T.Group();burstGroup.position.set(0,-7.25,5.4);cargoSet.add(burstGroup);
 const fireballs=Array.from({length:11},(_,i)=>sphere(.48+i%3*.18,i%2?0xff8c45:0xfbe282,0,0,0,burstGroup,.92));
 const reportStage=new T.Group();reportStage.position.y=104;scene.add(reportStage);
 box(12,.3,8,0x576b7a,0,-.15,0,reportStage);
 box(12,4,.2,0x8495a6,0,2,-3.2,reportStage);
 box(.82,1.03,.72,0x506676,0,.505,0,reportStage);
 const reportButton=box(.27,.11,.22,0xff7865,.26,1.06,.20,reportStage,1);
 const glass=box(.67,.07,.52,0x97d9f4,-.08,1.205,-.08,reportStage);
 glass.material=new T.MeshPhysicalMaterial({color:0xa5dfff,transparent:true,opacity:.42,roughness:.19});
 const handset=new T.Group();reportStage.add(handset);
 rounded(.13,.36,.12,0x263945,0,0,0,handset);
 for(const y of [-.17,.17])rounded(.22,.10,.18,0x314e5d,0,y,.035,handset);
 const ejectButton=box(.3,.12,.28,0xff7163,4,1.12,.1,council,.8);
 box(.60,1.08,.52,0xb6c8cc,4,.53,.1,council);
 const streakPoints=Array.from({length:96},(_,i)=>new T.Vector3(Math.sin(i*4.3)*24,Math.sin(i*9.1)*14,-25-(i*13)%95));
 const streakGeo=new T.BufferGeometry();
 const streakData=new Float32Array(streakPoints.length*6);
 streakGeo.setAttribute('position',new T.BufferAttribute(streakData,3));
 const streak=new T.LineSegments(streakGeo,new T.LineBasicMaterial({color:0xacebff,transparent:true,opacity:.74}));
 streak.frustumCulled=false;scene.add(streak);
 const spaceDots=new Float32Array(900);
 for(let i=0;i<spaceDots.length;i+=3){spaceDots[i]=Math.sin(i*22)*160;spaceDots[i+1]=30+Math.sin(i*12)*80;spaceDots[i+2]=Math.cos(i*8)*160;}
 const skyGeometry=new T.BufferGeometry();skyGeometry.setAttribute('position',new T.BufferAttribute(spaceDots,3));
 const space=new T.Points(skyGeometry,new T.PointsMaterial({color:0xc2e9ff,size:.18}));scene.add(space);
 let particles=[],cinema=null;
 function impact(position,energy){
   for(let i=0;i<(energy?32:19);i++){
     const m=sphere(.023+Math.random()*.041,energy?0x5dd7ff:0xad2636,position.x,position.y+1.62,position.z,scene,energy?2.7:.05);
     particles.push({m,v:new T.Vector3((Math.random()-.5)*3.2,Math.random()*2.2,(Math.random()-.5)*3.2),base:position.y,left:.49+Math.random()*.62});
   }
 }
 const arc=new T.Mesh(new T.CylinderGeometry(.031,.093,1,10),new T.MeshBasicMaterial({color:0x92eaff,transparent:true}));
 scene.add(arc);arc.visible=false;
 const arcStart=new T.Vector3(),arcEnd=new T.Vector3(),up=new T.Vector3(0,1,0);
 const rig=new T.Group();camera.add(rig);scene.add(camera);
 const revealStage=new T.Group();revealStage.position.set(0,50,0);scene.add(revealStage);
 const platform=new T.Mesh(new T.CylinderGeometry(1.32,1.49,.24,10),mat(0x3c3848));
 platform.position.set(0,-.13,0);revealStage.add(platform);
 const disk=new T.Mesh(new T.RingGeometry(1.21,1.28,64),new T.MeshBasicMaterial({color:0xffd095,side:T.DoubleSide}));
 disk.rotation.x=-Math.PI/2;disk.position.y=.01;revealStage.add(disk);
 const accents=[];
 for(const radians of [-.31,-.49,.34,.52]){
   const panel=box(.053,4.5,.085,0xecc2ac,0,1.4,-1.55,revealStage,1.4);
   panel.rotation.z=radians;panel.position.x=(radians<0?-.66:.66)+radians;accents.push(panel);
 }
 box(40,20,.15,0x301f2e,0,3,-4.3,revealStage,.36);
 let model,modelSlot=-1;
 function introScene(state,me,now){
   const role=state.me.role;
   const accent={impostor:0xf47b61,killer:0x65d3e2,seer:0xc596e2,agent:0xe5ae6d}[role];
   if(!model||modelSlot!==me.slot){
     if(model)dispose(model);
     modelSlot=me.slot;
     model=character(me.slot,'',true,me.suit);revealStage.add(model.root);
   }
   const progress=clamp(1-(state.introUntil-now)/4800,0,1);
   model.root.rotation.y=-.39+progress*.69;
   model.root.position.y=.007*Math.sin(progress*20);
   const armed=model.limbs[1],lift=smooth(0,.31,progress);
   armed.arm.rotation.x=role==='impostor'||role==='killer'?-.32-lift*.96:-.14;
   armed.arm.rotation.z=.23;armed.elbow.rotation.x=role==='impostor'||role==='killer'?-1.19*lift:-.19;
   accents.forEach(({material})=>{material.color.setHex(accent);material.emissive.setHex(accent);});
   disk.material.color.setHex(accent);
   const portrait=innerWidth<650;
   camera.position.set(portrait?0:-2.24,portrait?51.75:51.38,portrait?4.35:3.66);
   camera.lookAt(portrait?0:-1.27,portrait?50.62:51.08,0);
 }
 const tool=new T.Group();rig.add(tool);
 rounded(.46,.28,.24,0x9c7752,0,0,0,tool);
 box(.23,.048,.047,0xecd28f,0,.135,0,tool,.5);
 function grip(parent,x,y,z){
   const glove=new T.Group();glove.position.set(x,y,z);parent.add(glove);
   const gloveBody=rounded(.101,.109,.132,0x363a36,0,-.022,-.009,glove);
   gloveBody.rotation.x=.20;
   rounded(.093,.029,.063,0x51544a,0,.033,.012,glove);
   const cuff=rounded(.111,.102,.144,0x555952,0,-.055,-.105,glove);
   cuff.rotation.x=.17;
 }
 grip(tool,0,-.106,.019);
 const hands=[-1,1].map(side=>{
   const hand=new T.Group();rig.add(hand);
   const sleeve=new T.Mesh(new T.CapsuleGeometry(.071,.34,6,16),mat(0x515956));
   sleeve.rotation.x=Math.PI/2-.27;sleeve.position.set(0,-.061,.155);hand.add(sleeve);
   hand.userData.sleeve=sleeve;
   const glove=rounded(.112,.091,.138,0x333a39,0,0,-.035,hand);
   glove.rotation.x=-.10;
   rounded(.075,.027,.081,0x555e57,-side*.007,.042,-.038,hand);
   rounded(.046,.064,.099,0x363e3a,-side*.044,-.011,-.013,hand);
   return hand;
 });
 const rigDigits=hands.map((hand,i)=>{
   const badge=label(i===0?'7':'6',i===0?'#ff942c':'#3899ff',true,.35,false);
   badge.position.set(0,.18,-.02);badge.visible=false;hand.add(badge);return badge;
 });
 function setTranslucent(group,opacity){
   if(opacity===1&&!group.userData.cloakMaterials)return;
   const materials=group.userData.cloakMaterials??=new Map();
   group.traverse(mesh=>{
     if(!mesh.isMesh)return;
     if(opacity===1){
       if(materials.has(mesh))mesh.material=materials.get(mesh).original;
       return;
     }
     if(!materials.has(mesh)){
       const original=mesh.material,copy=m=>m.clone();
       materials.set(mesh,{original,translucent:Array.isArray(original)?original.map(copy):copy(original)});
     }
     const {translucent}=materials.get(mesh);
     mesh.material=translucent;
     for(const material of [].concat(translucent)){material.transparent=true;material.depthWrite=false;material.opacity=opacity;}
   });
 }
 const cameraAnchor=new T.Vector3();
 const direction=new T.Vector3();
 const sideCam=new T.Vector3();
 const targetCamera=new T.Vector3();
 const clamp=T.MathUtils.clamp;
 const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 const blend=T.MathUtils.lerp;
 let previousFocus, walkWeight=0, runWeight=0, motionPhase=0, cameraArm=0, lastSceneTime=0;
 function dispose(p){
   p.root.removeFromParent();
   p.outline.geometry.dispose();p.outline.material.dispose();
   for(const badge of [p.tag,p.speech,p.chat].filter(Boolean)){badge.material.map.dispose();badge.material.dispose();}
   for(const digit of p.digits||[]){digit.material.map.dispose();digit.material.dispose();}
   for(const material of p.ghostMaterials||[])material.dispose();
   for(const {translucent} of p.suit.userData.cloakMaterials?.values()||[])for(const material of [].concat(translucent))material.dispose();
 }
 function spectral(p){
   p.appearance.spectral=true;
   const palette=[0x2977ff,0x8744ff,0xe942bb],ink=[0x1741b4,0x5424a6,0xa32278];
   const tone=p.slot%palette.length;
   const material=new T.MeshStandardMaterial({color:ink[tone],emissive:palette[tone],emissiveIntensity:.34,
     transparent:true,opacity:.88,roughness:.68});
   p.ghostMaterials=[material];
   for(const child of p.suit.children)if(!p.limbs.some(l=>l.arm===child||l.leg===child))child.visible=false;
   for(const {arm,leg,ankle} of p.limbs){
     arm.traverse(obj=>{if(obj.isMesh)obj.material=material;});
     leg.traverse(obj=>{if(obj.isMesh)obj.material=material;});
     ankle.clear();
     // The calf remains articulated. Only the boot is replaced with a tapered point.
     const foot=new T.Mesh(new T.ConeGeometry(.096,.30,16),material);
     foot.rotation.z=Math.PI;foot.position.y=-.08;ankle.add(foot);
   }
   const body=new T.Mesh(new T.CapsuleGeometry(.245,.40,7,22),material);
   body.scale.set(1.18,1,.72);body.position.y=1.40;p.suit.add(body);
   const head=new T.Mesh(new T.SphereGeometry(.232,22,14),material);
   head.scale.y=1.09;head.position.y=1.95;p.suit.add(head);
 }
 function clipAngle(clip,phase,index,loop=true){
   const frame=(loop?(phase%1+1)%1:Math.max(0,Math.min(1,phase)))*(clip.frames.length-1);
   const i=Math.floor(frame);
   return blend(clip.frames[i][index],clip.frames[Math.min(i+1,clip.frames.length-1)][index],frame-i);
 }
 function flightPath(player,t){
   const angle=player.slot*Math.PI*2/maxPlayers;
   const travel=smooth(.06+player.slot*.013,1,t);
   return {x:Math.sin(angle)*26*travel,y:67*travel*travel,z:-102*travel*travel+Math.cos(angle)*19*travel};
 }
 const snowData=new Float32Array(240*3),snowGeometry=new T.BufferGeometry();
 snowGeometry.setAttribute('position',new T.BufferAttribute(snowData,3));
 const gusts=new T.Points(snowGeometry,new T.PointsMaterial({color:0xe3f3ff,size:.084,transparent:true,opacity:.62,depthWrite:false}));
 gusts.frustumCulled=false;gusts.visible=false;scene.add(gusts);
 function update(state,ts,delta,cut,offset,{yaw=0,pitch=0,thirdPerson=false,speaking=new Set(),localView=null}={}) {
   const now=Math.max(lastSceneTime,Date.now()+offset);
   lastSceneTime=now;
   const phase=state?.phase;
   frameAverage+=.07*(Math.min(65,delta*1000)-frameAverage);
   if(ts>=adjustAt){
     adjustAt=ts+2200;
     const next=frameAverage>24?Math.max(Math.min(maxRatio,.60),drawRatio-.12):frameAverage<17.8?Math.min(maxRatio,drawRatio+.07):drawRatio;
     if(Math.abs(next-drawRatio)>.025)resolution(next);
   }
   const socialLobby=phase==='lobby';
   const waiting=['lobby','mapVote','countdown'].includes(phase),flight=phase==='flight',report=phase==='report';
   const councilMode=['talk','vote','result'].includes(phase);
   const play=!!state, intro=phase==='play'&&state.introUntil>now;
   const ejection=phase==='result'&&state.cinema?.type==='eject'?state.cinema:null;
   const timeInPhase=now-(state?.phaseAt||0);
   const gateOpening=phase==='gateOpening',departure=phase==='evacLaunch',ventTrip=phase==='play'&&state.me.ventTrip;
   const ventAge=ventTrip?now-ventTrip.at:0;
   const crawl=ventTrip&&ventAge>=690&&ventAge<2440;
   refugeRoot.visible=!!state?.gateOpen;
   ductRoom.visible=!!crawl;
   const gateScale=state?.gateOpen?(gateOpening?smooth(580,2610,timeInPhase):1):0;
   const gateWidthScale=gateOpening?smooth(440,2420,timeInPhase):gateScale;
   gateSurface.visible=gateScale>.002;
   gateSurface.scale.set(Math.max(.001,gateWidthScale),Math.max(.001,gateScale),1);
   gateView.texture.repeat.set(gateWidthScale,gateScale);
   gateView.texture.offset.set((1-gateWidthScale)*.5,(1-gateScale)*.5);
   seam.material.opacity=gateOpening?.49+.47*Math.sin(gateScale*Math.PI):.35;
   gateMarker.visible=!!(state?.gateOpen&&phase==='play'&&!crawl);
   const ejectedFor=ejection?now-ejection.at:0;
   const timing=ejectionForStage(state?.stage);
   const icy=ejection&&timing.style==='ice',cargo=ejection&&timing.style==='cargo';
   const station=ejection&&timing.style==='station';
   const returning=!!ejection?.escaped&&ejectedFor>=timing.returnAt;
   const comeback=returning?smooth(timing.returnAt,timing.escapeAt,ejectedFor):0;
   const shot=state?.meetingShot;
   const meetingShot=councilMode&&shot?.until>now?shot:null;
   const meetingAge=meetingShot?now-meetingShot.at:Infinity;
   const beforeImpact=meetingAge<meetingShotTiming.hit;
   const field=station?smooth(840,1600,ejectedFor)*(1-smooth(1840,2700,ejectedFor)):0;
   airlockField.visible=field>.001;airlockField.material.opacity=field*.27;
   councilPistol.visible=false;jets.visible=false;
   iceSet.visible=!!icy;cargoSet.visible=!!cargo;
   const shotAge=ejectedFor-(timing.fireAt||0);
   const plunge=Math.max(0,shotAge/1000);
   const crateWalk=smooth(280,1100,ejectedFor);
   const crateDrop=smooth(timing.dropAt||0,timing.splashAt||1,ejectedFor);
   const lastSpeech=phase==='talk'?state.messages?.at(-1):null;
   const nearbyChat=new Map((state?.nearbyChat||[]).filter(message=>message.until>now).map(message=>[message.id,message.text]));
   for(const [vent,plate] of ductHatches){
     let opened=0;
     if(phase==='play')for(const p of state.players){
       if(!p.ventMotion||Math.hypot(p.x-vent.x,p.z-vent.z)>2.9)continue;
       const age=now-p.ventMotion.at;
       const lift=p.ventMotion.arrived?smooth(2440,2580,age)*(1-smooth(2820,3070,age)):
         smooth(35,220,age)*(1-smooth(610,835,age));
       opened=Math.max(opened,lift);
     }
     plate.rotation.x=-opened*1.28;
   }
   const carriers=new Set(state?.tasks?.map(task=>task.carrier));

   const lobbyOrder=socialLobby?[...state.players].sort((a,b)=>Number(b.id===state.me.id)-Number(a.id===state.me.id)||a.slot-b.slot):[];
   lobbyStage.visible=socialLobby;
   lobbyPads.forEach((pad,i)=>{pad.visible=i<Math.max(4,lobbyOrder.length);});
   const rendered=(socialLobby?lobbyOrder:state?.players||[]).map((q,i)=>{
     if(socialLobby){
       const p=lobbyPositions[i];
       const status=q.id===state.host?'  ◆':q.ready?'  ✓':'';
       return {...q,...p,name:q.name+status,lobbyPad:i<15,angle:0,alive:true,moving:false,ghost:null};
     }
     if(report)return {...q,x:1.03,z:.22,angle:-Math.PI/2,alive:true,body:false,ghost:null};
     if(councilMode){
       const pos=roomSeat(q.seat??q.slot),target=ejection?.target===q.id||(meetingShot?.target===q.id&&beforeImpact);
       return {...q,...pos,body:false,alive:true,ghost:null,isGhost:!q.alive&&!target,id:!q.alive&&!target?q.id+'/ghost':q.id,sourceId:q.id};
     }
     return q;
   });
   const me=play&&rendered.find(p=>p.id===state.me.id||p.sourceId===state.me.id);
   const age=cut&&phase==='play'?Math.max(0,now-cut.at):Infinity;
   const isCounter=cut?.kind==='counter',isEnergy=cut?.kind==='energy';
   const animated=age<(isCounter?counterDuration:2400);
   const cinematic=animated&&(cut.attacker===me?.id||cut.target===me?.id);
   gusts.visible=false;
   const dark=phase==='play'&&state.blackout>now;
   const obscure=dark&&state.me.role!=='impostor'&&me.alive;
   bay.visible=waiting&&!socialLobby||flight;council.visible=councilMode&&!icy&&!cargo;reportStage.visible=report;streak.visible=flight;space.visible=flight||councilMode&&!icy&&!cargo;
   mapScenery.visible=!!play&&!waiting&&!flight&&!councilMode&&!report;ceiling.visible=mapScenery.visible;arc.visible=false;
   rig.visible=!!(play&&me.alive&&!thirdPerson&&!cinematic&&!intro&&(phase==='play'||waiting&&!socialLobby));
   for(const p of props)p.root.visible=!play;
   const lift=flight?Math.min(1,timeInPhase/6000):0;
   const sceneHeight=(x,z)=>socialLobby?lobbyY:report?104:councilMode?councilY:waiting||flight?bayY+(waiting?loungeHeight(x,z):0):elevation(x,z);
   if(play){
     const spectators=rendered.filter(q=>q.ghost).map(q=>({...q,...q.ghost,id:q.id+'/ghost',sourceId:q.id,body:false,alive:true,isGhost:true}));
     const castPlayers=[...rendered,...spectators];
     for(const [id,p] of scenePlayers)if(!castPlayers.some(q=>q.id===id)){dispose(p);scenePlayers.delete(id);}
     const viewPoint=!cinematic&&me.ghost?me.ghost:me;
     const bananas=phase==='play'&&state.banana>now;
     const frostOutside=stageId===2&&phase==='play'&&!deckOf(viewPoint.x)&&stage.roomAt(viewPoint.x,viewPoint.z)<0&&Math.hypot(viewPoint.x,viewPoint.z)>8;
     const storm=frostOutside&&(dark||now%42000<14500);
     gusts.visible=!!storm;
     if(storm){
       for(let i=0;i<snowData.length;i+=3){
         snowData[i]=viewPoint.x+(i*13.12+now*.006)%18-9;
         snowData[i+1]=.23+(i*4.17-now*.0019%8+8)%5;
         snowData[i+2]=viewPoint.z+(i*19.73+now*.002)%19-9;
       }
       snowGeometry.attributes.position.needsUpdate=true;
     }
     scene.fog.density=storm?.098:.009;
     scene.fog.color.setHex(dark?0x10271f:stageId===2&&!deckOf(viewPoint.x)?0x677e8e:0x07121d);
     renderer.toneMappingExposure=obscure?(stageId===3?.24:.095):dark?.68:1.29;
     const attacker=animated?rendered.find(p=>p.id===cut.attacker):null;
     const victim=animated?rendered.find(p=>p.id===cut.target):null;
     for(const q of castPlayers){
       let p=scenePlayers.get(q.id);
       if(!p||p.name!==(q.leader?q.name+' 👑':q.name)||p.style!==suitIndex(q.suit)){if(p)dispose(p);p=character(q.slot,q.leader?q.name+' 👑':q.name,false,q.suit);p.root.position.set(q.x,sceneHeight(q.x,q.z),q.z);p.stride=0;p.weight=0;p.run=0;if(q.isGhost)spectral(p);scenePlayers.set(q.id,p);}
       const jumpAge=(waiting||phase==='play')&&q.alive?now-(q.jumpAt||0):Infinity;
       const airborne=jumpAge>=0&&jumpAge<jumpDuration;
       const jumpClip=jumpAge<130?motion.takeoff:jumpAge<545?motion.air:motion.land;
       const jumpProgress=jumpAge<130?jumpAge/130:jumpAge<545?(jumpAge-130)/415:(jumpAge-545)/(jumpDuration-545);
       const jumpMix=airborne?Math.min(1,jumpAge/75,(jumpDuration-jumpAge)/100):0;
       let base=sceneHeight(q.x,q.z)+jumpHeight(jumpAge)+(q.lobbyPad?.25:0);
       if(q.isGhost)base+=.30+Math.sin(ts*.0025+q.slot)*.085;
       const launch=flight?flightPath(q,lift):null;
       if(launch)base+=launch.y;
       const strike=attacker===q&&victim;
       const reacting=victim===q&&attacker;
       const reach=strike&&!isEnergy?.68*(smooth(430,810,age)-smooth(1450,2040,age)):0;
       let tx=q.x,tz=q.z;
       const grateAge=q.ventMotion&&phase==='play'?now-q.ventMotion.at:0;
       if(q.ventMotion&&phase==='play'){
         const sink=q.ventMotion.arrived?1-smooth(2440,3050,grateAge):smooth(160,690,grateAge);
         base-=sink*1.1;
       }
       if(departure&&q.id===state.escapeBy?.id){
         const thrust=smooth(530,3750,timeInPhase);
         base+=thrust*thrust*22;tz+=thrust*32;
       }
       if(launch){tx+=launch.x;tz+=launch.z;}
       if(!icy&&!cargo&&ejection?.target===q.id){
         const pull=smooth(850,1780,ejectedFor);tx*=1-pull;tz*=1-pull;
         const fallTime=Math.max(0,(ejectedFor-1930)/1000);
         base+=.75*field-4.9*Math.min(fallTime,1.4)**2-4.1*Math.max(0,fallTime-1.4);
         const drift=Math.max(0,fallTime-1.1);
         tx+=.85*drift;tz-=1.25*drift;
       }
       if(icy&&q.id===ejection.target){
         tx=.17*Math.min(2,plunge);tz=1.43+Math.min(14,plunge*3.7);
         base=councilY+.35*smooth(0,200,shotAge)-Math.max(0,plunge-.145)**2*4.0;
       }else if(icy&&q.id===ejection.kicker){
         tx=-.49;tz=-1.05; base=councilY;
       }else if(cargo&&q.id===ejection.target){
         tx=0;tz=blend(-3.85,-.86,crateWalk);base=councilY;
       }else if(cargo&&q.id===ejection.operator){
         tx=-2.35;tz=-1.6;base=councilY;
       }
       if(returning&&q.id===ejection.target){
         if(icy){
           const start=(timing.returnAt-timing.fireAt)/1000;
           tx=blend(.17*start,1.4,comeback);tz=blend(1.43+start*3.7,-2.7,comeback);
           base=councilY+.35-4*(start-.145)**2*(1-comeback)+1.3*Math.sin(comeback*Math.PI);
         }else if(cargo){
           tx=blend(0,2.8,comeback);tz=blend(5.4,-1.9,comeback);
           base=councilY-8.09*(1-comeback)+5.1*Math.sin(comeback*Math.PI);
         }else{
           tx=blend(.19,3.65,comeback);tz=blend(-.275,-1.3,comeback);
           base=councilY-8.54*(1-comeback)+2.3*Math.sin(comeback*Math.PI);
         }
       }
       if(reach){
         const d=Math.hypot(victim.x-q.x,victim.z-q.z);
         const approach=Math.max(0,d-.58)/Math.max(d,.1)*reach;
         tx=blend(tx,victim.x,approach);tz=blend(tz,victim.z,approach);
       }
       const localActor=localView&&!cinematic&&!intro&&(q.isGhost?q.sourceId===state.me.id:q===me&&q.alive);
       if(localActor){tx=localView.x;tz=localView.z;if(waiting&&!socialLobby)base=sceneHeight(tx,tz)+jumpHeight(jumpAge);}
       if(localActor||departure||flight||report||ejection||Math.abs(p.root.position.x-tx)>16||Math.abs(p.root.position.y-base)>4)p.root.position.set(tx,base,tz);
       else{
         p.root.position.x=blend(p.root.position.x,tx,Math.min(1,delta*18));
         p.root.position.z=blend(p.root.position.z,tz,Math.min(1,delta*18));
         p.root.position.y=base;
       }
       p.root.visible=report?q.sourceId===state.report.id||q.id===state.report.id:
         (q.alive||q.body)&&(!obscure||q===me)&&(flight||councilMode||q!==me||!me.alive||cinematic||thirdPerson)&&(councilMode||q.sourceId!==me.id||thirdPerson&&!cinematic);
       if(socialLobby)p.root.visible=true;
       if(departure)p.root.visible=q.id===state.escapeBy?.id;
       if(q.ventMotion&&!q.ventMotion.arrived&&grateAge>=690)p.root.visible=false;
       if(icy)p.root.visible=q.id===ejection.target||q.id===ejection.kicker&&shotAge<1120;
       else if(cargo)p.root.visible=q.id===ejection.target&&(ejectedFor<1400||returning)||q.id===ejection.operator&&ejectedFor<timing.dropAt;
       else if(ejection&&ejectedFor>=3250)p.root.visible=ejection.target===q.id;
       const facing=q===me&&thirdPerson&&!strike&&!reacting?yaw:strike?Math.atan2(victim.x-q.x,victim.z-q.z):reacting?Math.atan2(attacker.x-q.x,attacker.z-q.z):(q.angle||0);
       const turn=Math.atan2(Math.sin(facing-p.root.rotation.y),Math.cos(facing-p.root.rotation.y));
       p.root.rotation.y+=turn*(strike||reacting||report||councilMode?1:1-Math.exp(-delta*18));
       if(meetingShot?.shooter===q.id){
         const target=rendered.find(actor=>actor.sourceId===meetingShot.target);
         if(target)p.root.rotation.y=Math.atan2(target.x-tx,target.z-tz);
       }
       if(icy&&(q.id===ejection.target||q.id===ejection.kicker))p.root.rotation.y=q.id===ejection.kicker?0:Math.PI;
       if(cargo&&q.id===ejection.target)p.root.rotation.y=0;
       if(phase==='play'&&!cinematic&&!intro&&q!==me&&q.sourceId!==state.me.id&&
          !state.admin?.wall&&Math.hypot(tx-viewPoint.x,tz-viewPoint.z)>34){
         p.root.visible=false;continue;
       }
       p.knife.visible=!!(strike&&!isEnergy&&age>290&&age<(isCounter?counterHitAt:850));
       p.knife.rotation.x=Math.PI/2;
       p.embedded.visible=!!(phase==='play'&&q.body&&q.death?.kind==='knife'&&now-q.death.at>=850);
       p.energy.visible=!!(strike&&isEnergy&&age>180&&age<1680);
       const deathAge=now-(q.death?.at||0), energyCorpse=!q.isGhost&&q.death?.kind==='energy'&&deathAge>=960;
       p.residue.visible=!!(q.body&&energyCorpse);
       p.residue.rotation.y+=delta*.73;
       p.residue.scale.setScalar(1+.12*Math.sin(ts*.007));
       const faint=isCounter&&strike?smooth(counterHitAt,1100,age)*(1-smooth(1510,counterDuration,age)):0;
       const falling=q.body&&q.death?.kind!=='energy'?smooth(1070,1740,deathAge):faint;
       p.stain.visible=!!(phase==='play'&&q.body&&q.death?.kind==='knife'&&deathAge>=1080);
       if(p.stain.visible)p.stain.scale.setScalar(.16+.84*smooth(1080,3850,deathAge));
       p.banana.visible=bananas&&q.alive&&!strike&&!q.isGhost;
       p.suit.visible=!p.banana.visible&&!energyCorpse;
       p.tag.position.y=q.alive?2.5:.68;
       p.tag.visible=!report&&!flight&&!ejection&&!obscure&&!bananas&&(socialLobby||q!==me)&&q.sourceId!==state.me.id&&(q.alive||(q.body&&Math.hypot(q.x-viewPoint.x,q.z-viewPoint.z)<3))&&(waiting||councilMode||visible(viewPoint,q));
       p.outline.visible=!!(state.admin?.wall&&phase==='play'&&q.alive&&!q.ally&&q.id!==state.me.id);
       p.speech.visible=p.tag.visible&&q.alive&&speaking.has(q.sourceId||q.id);
       p.speech.position.y=p.tag.position.y+.30;
       const text=nearbyChat.get(q.sourceId||q.id);
       if(p.chatText!==text){
         p.chat?.removeFromParent();p.chat?.material.map.dispose();p.chat?.material.dispose();
         p.chat=text?label(text,'#ffffff',true,Math.max(1.5,Math.min(5,text.length*.19))):null;
         p.chatText=text;
         if(p.chat){p.chat.material.depthTest=true;p.chat.position.y=3.03;p.root.add(p.chat);}
       }
       if(p.chat)p.chat.visible=!intro&&!bananas&&!obscure&&(q.id===state.me.id?thirdPerson:waiting||visible(viewPoint,q));
       const emoteAge=now-(q.emote||0);
       const doingEmote=emoteAge>=0&&emoteAge<2000;
       p.digits.forEach(d=>d.visible=doingEmote);
       const cloakLeft=phase==='play'?(q.cloakUntil||0)-now:0;
       const hiddenFlash=cloakLeft>0&&cloakLeft<=cloakWarning&&Math.floor(cloakLeft/115)%2===0;
       if(q.id!==state.me.id&&hiddenFlash)p.root.visible=false;
       const selfCloak=q.id===state.me.id&&cloakLeft>0;
       setTranslucent(p.suit,selfCloak?(hiddenFlash?.18:.39):1);
       p.shadow.visible=!q.isGhost&&!selfCloak&&(q.alive||q.body);
       const gait=!q.isGhost&&q.alive&&(localActor?localView.moving:q.moving)&&!strike?1:0;
       p.weight=blend(p.weight,gait,Math.min(1,delta*9));
       p.run=blend(p.run,q.sprinting&&gait?1:0,Math.min(1,delta*8));
       const travel=carriers.has(q.id)?motion.carry:motion.walk;
       p.stride+=(q.backward?-1:1)*delta*p.weight*(1+.10*p.run)/blend(travel.seconds,motion.run.seconds,p.run);
       const idlePhase=ts/(1000*motion.idle.seconds)+q.slot*.143;
       const speechAge=lastSpeech?.speaker===q.sourceId||lastSpeech?.speaker===q.id?now-lastSpeech?.at:Infinity;
       const talking=Number.isFinite(speechAge)?smooth(0,190,speechAge)*(1-smooth(2200,2850,speechAge)):0;
       const interaction=report?smooth(0,220,timeInPhase)*(1-smooth(650,1150,timeInPhase)):0;
       const bob=(1-Math.cos(p.stride*4*Math.PI))*(.017+.024*p.run)*p.weight+Math.sin(idlePhase*2*Math.PI)*.008*(1-p.weight);
       p.suit.position.y=bob*(p.appearance.model ? .45 : 1)+falling*.12;
       const stagger=reacting&&!isEnergy?(smooth(770,990,age)-smooth(990,1180,age))*.21:0;
       p.suit.rotation.y=0;
       p.suit.rotation.z=-falling*Math.PI*.48+stagger+.036*Math.sin(p.stride*2*Math.PI)*p.weight-turn*.08;
       p.suit.rotation.x=falling*.25+p.run*.135-(reacting&&isEnergy?.19*Math.sin(age*.019):0);
       if(q.isGhost){p.suit.rotation.x=q.moving?.13:.025;p.suit.rotation.z=Math.sin(ts*.0019+q.slot)*.025;}
       if(flight)p.suit.rotation.x=lift*.98;
       if(!icy&&!cargo&&ejection?.target===q.id){
         p.suit.rotation.z=smooth(550,1250,ejectedFor)*.66+Math.max(0,ejectedFor-1750)*.0016;
         p.suit.rotation.x=Math.max(0,ejectedFor-1900)*.0013;
         p.suit.rotation.y=Math.max(0,ejectedFor-3100)*.00065;
       }
       if(icy&&q.id===ejection.target&&shotAge>=0){
         p.suit.rotation.set(-Math.min(plunge*1.75,5.9),plunge*.43,Math.sin(plunge*2.8)*.56);
       }
       if(returning&&q.id===ejection.target){
         const flip=smooth(timing.returnAt,timing.escapeAt-290,ejectedFor);
         p.suit.rotation.set(cargo?-flip*Math.PI*2:icy?-.62*Math.sin(comeback*Math.PI):-.30*Math.sin(comeback*Math.PI),0,0);
       }
       p.banana.position.y=bob;
       for(const {leg,knee,ankle,arm,elbow,s} of p.limbs){
         const angle=channel=>{
           const index=(s===1?6:0)+channel;
           const idleMotion=clipAngle(motion.idle,idlePhase,index);
           const neutral=[-.065,.12,-.055,.075,-.28,s*.14][channel];
           const rest=p.appearance.model?blend(neutral,idleMotion,.13):idleMotion;
           const stride=blend(clipAngle(travel,p.stride,index),clipAngle(motion.run,p.stride,index),p.run);
           const idle=channel>=3&&talking?blend(rest,clipAngle(motion.talk,speechAge/2933,index,false),talking):rest;
           const pose=blend(blend(idle,stride,p.weight),airborne?clipAngle(jumpClip,jumpProgress,index,false):idle,jumpMix);
           return interaction&&s===-1?blend(pose,clipAngle(motion.interact,timeInPhase/1200,index,false),interaction):pose;
         };
         leg.rotation.x=angle(0)+falling*(s===1?.18:-.29);
         knee.rotation.x=angle(1)+falling*.46;
         ankle.rotation.x=angle(2);
         arm.rotation.x=angle(3)-falling*.38-stagger*1.4;
         elbow.rotation.x=angle(4)-falling*.42;
         arm.rotation.z=angle(5)*.68;
         if(isCounter&&reacting){
           const block=smooth(330,610,age)*(1-smooth(990,1370,age));
           const jab=smooth(630,counterHitAt,age)*(1-smooth(830,1050,age));
           arm.rotation.x=s===-1?-1.60*block:-1.20*jab-.24*block;
           arm.rotation.z=s*(.19+.31*block);
           elbow.rotation.x=s===-1?-1.06*block:-.40*jab;
           knee.rotation.x+=jab*.31;
         }else if(isCounter&&strike&&s===1){
           const raised=smooth(110,490,age)*(1-smooth(730,1040,age));
           arm.rotation.x-=1.97*raised;elbow.rotation.x-=.84*raised;arm.rotation.z+=.28*raised;
         }else if(strike||reacting){
           if(reacting){
             const reach=(smooth(690,990,age)-smooth(1170,1710,age))*.9;
             arm.rotation.x-=reach;elbow.rotation.x-=reach*.75;
           }else if(s===1){
             if(isEnergy){
               const lift=smooth(130,800,age)-smooth(1150,1600,age);
               arm.rotation.x=-lift*1.58;elbow.rotation.x=-lift*.71;
             }else{
               const draw=smooth(40,400,age)-smooth(425,670,age);
               const raise=smooth(275,620,age)-smooth(660,855,age);
               const strikeDown=smooth(660,850,age)-smooth(875,1320,age);
               arm.rotation.x=-raise*2.95-strikeDown*1.13;
               arm.rotation.z=.16+draw*.31+raise*.21;
               elbow.rotation.x=-raise*.71-strikeDown*.35;
             }
           }
         }
         if(icy&&q.id===ejection.kicker){
           const reach=smooth(130,1450,ejectedFor),raise=smooth(1450,2480,ejectedFor);
           arm.rotation.x=blend(-reach*.75,-1.25,raise)-.28*(smooth(0,72,shotAge)-smooth(72,330,shotAge));
           arm.rotation.z=s*(.24+.14*reach);elbow.rotation.x=-.46-.9*reach+.30*raise;
         }
         if(icy&&q.id===ejection.target&&shotAge>=0){
           const strength=smooth(0,115,shotAge)*Math.exp(-plunge*.36);
           arm.rotation.x=-.45+Math.sin(plunge*6+s)*strength;
           arm.rotation.z=s*(.46+.39*strength);elbow.rotation.x=-.5-.3*strength;
           leg.rotation.x=Math.sin(plunge*5+s)*strength*.67;knee.rotation.x=.3+.58*strength;
         }
         if(!icy&&!cargo&&ejection?.target===q.id&&ejectedFor>=1870){
           const drift=smooth(1870,2430,ejectedFor);
           arm.rotation.x=-.65*drift;arm.rotation.z=s*(.24+drift*.53);
           elbow.rotation.x=-.58*drift;leg.rotation.x=s*.20*drift;knee.rotation.x=.34*drift;
         }
         if(meetingShot?.shooter===q.id&&s===1){
           const draw=smooth(120,770,meetingAge)*(1-smooth(1340,2050,meetingAge));
           const recoil=smooth(950,1010,meetingAge)-smooth(1010,1250,meetingAge);
           arm.rotation.x=-draw*1.53-recoil*.26;arm.rotation.z=.11;elbow.rotation.x=-draw*.12;
         }
         if(returning&&q.id===ejection.target){
           arm.rotation.x=-.88*Math.sin(comeback*Math.PI);arm.rotation.z=s*.29;
           elbow.rotation.x=-.37;knee.rotation.x=.56*Math.sin(comeback*Math.PI);
         }
         if(q.isGhost){
           leg.rotation.x=-.19+s*.025;knee.rotation.x=.26;ankle.rotation.x=-.16;
           arm.rotation.x=.12+Math.sin(ts*.002+q.slot+s)*.055;elbow.rotation.x=-.16;arm.rotation.z=s*.20;
         }
         if(q.ventMotion&&phase==='play'){
           const crouch=q.ventMotion.arrived?1-smooth(2650,3050,grateAge):smooth(90,630,grateAge);
           leg.rotation.x-=crouch*.69;knee.rotation.x+=crouch*1.18;arm.rotation.x-=crouch*.58;
         }
         if(departure&&q.id===state.escapeBy?.id){
           const launch=smooth(520,1900,timeInPhase);
           arm.rotation.x=-.7-launch*.55;leg.rotation.x=s*.16;knee.rotation.x=.31;
         }
         if(flight){arm.rotation.x=-lift*2.2;leg.rotation.x=lift*.25*s;}
         if(report&&s===1){
           const push=smooth(100,520,timeInPhase)-smooth(730,1180,timeInPhase);
           const lift=smooth(1250,2050,timeInPhase);arm.rotation.x=-push*1.32-lift*.88;elbow.rotation.x=-lift*1.94;
         }
         if(!icy&&!cargo&&ejection?.kicker===q.id&&s===1)leg.rotation.x=-1.39*(smooth(230,620,ejectedFor)-smooth(620,990,ejectedFor));
         if(!icy&&!cargo&&ejection?.operator===q.id&&s===1)arm.rotation.x=-1.4*(smooth(1330,1740,ejectedFor)-smooth(1740,2000,ejectedFor));
         if(doingEmote){
           const beat=Math.sin(emoteAge*.012+s*Math.PI/2);
           const weight=smooth(0,180,emoteAge)*(1-smooth(1750,2000,emoteAge));
           arm.rotation.x=blend(arm.rotation.x,-.88+beat*.27,weight);
           arm.rotation.z=blend(arm.rotation.z,s*.72,weight);
           elbow.rotation.x=blend(elbow.rotation.x,-1.18+beat*.28,weight);
         }
       }
       if(p.appearance.model){
         const grounded=!airborne&&!flight&&!ejection&&!falling&&!q.isGhost&&!report;
         p.appearance.model.pose(p.limbs,{phase:p.stride,weight:p.weight,sprint:p.run,turn,
           breathe:Math.sin(idlePhase*2*Math.PI),grounded});
         p.appearance.model.plantFeet(grounded,delta);
       }
     }
     if(isEnergy&&attacker&&victim&&age>=875&&age<1160){
       const source=scenePlayers.get(attacker.id);
       source.energy.getWorldPosition(arcStart);
       arcEnd.set(victim.x,elevation(victim.x,victim.z)+1.26,victim.z);
       arc.position.copy(arcStart).lerp(arcEnd,.5);arcEnd.sub(arcStart);
       arc.scale.set(1+Math.sin(ts*.14)*.31,arcEnd.length(),1);
       arc.quaternion.setFromUnitVectors(up,arcEnd.normalize());
       arc.material.opacity=1-smooth(923,1160,age);arc.visible=true;
     }
     if(animated&&!isCounter&&age>=(isEnergy?920:810)&&cinema!==cut){
       const subject=scenePlayers.get(cut.target);
       if(subject)impact(subject.root.position,isEnergy);
       cinema=cut;
     }
     const focus=scenePlayers.get(!cinematic&&me.ghost?me.id+'/ghost':me.id)?.root.position||new T.Vector3(viewPoint.x,sceneHeight(viewPoint.x,viewPoint.z),viewPoint.z);
     walkWeight=blend(walkWeight,!me.ghost&&(localView?.moving??me.moving)?1:0,Math.min(1,delta*8));
     const swing=0;
     tool.visible=phase==='play'&&state.tasks.some(t=>t.carrier===me.id);
     runWeight=blend(runWeight,!me.ghost&&(localView?.sprinting??me.sprinting)?1:0,Math.min(1,delta*7));
     motionPhase+=delta*(7.5+runWeight*4.7);
     tool.position.set(.275,-.258,-.57);tool.rotation.set(-swing*1.65,.16,-.31+swing*.56);
     const sleeveMaterial=mat(suits[suitIndex(me.suit)].shell);
     hands.forEach((hand,i)=>{
       if(!hand.userData.cloakMaterials?.has(hand.userData.sleeve))hand.userData.sleeve.material=sleeveMaterial;
       hand.visible=i===0||!tool.visible;
       const step=motionPhase+i*Math.PI, breathing=Math.sin(ts*.0022)*.005;
       hand.position.set(i===0?-.233:.236,-.392+breathing+Math.sin(step)*.032*walkWeight,-.48+Math.cos(step)*.048*walkWeight);
       hand.rotation.set(.11+Math.cos(step)*.13*walkWeight,i===0?.19:-.19,i===0?-.11:.11);
       const emoteAge=now-(me.emote||0);
       rigDigits[i].visible=emoteAge<2000&&emoteAge>=0;
       if(rigDigits[i].visible){hand.position.y+=.18+Math.sin(emoteAge*.012+i*Math.PI)*.045;hand.rotation.x-=.53;}
       setTranslucent(hand,state.me.cloakUntil>now?.39:1);
     });
     const fov=(socialLobby?Math.min(61,Math.max(46,49/camera.aspect)):thirdPerson&&!cinematic&&!intro?65:67)+(rig.visible?runWeight*5:0);
     if(Math.abs(fov-camera.fov)>.06){camera.fov=fov;camera.updateProjectionMatrix();}
     if(cinematic&&victim&&attacker){
       const subject=new T.Vector3(victim.x,elevation(victim.x,victim.z)+1.30,victim.z);
       direction.set(victim.x-attacker.x,0,victim.z-attacker.z).normalize();
       if(direction.lengthSq()===0)direction.z=1;
       sideCam.set(direction.z,0,-direction.x);
       targetCamera.copy(subject).addScaledVector(sideCam,2.15).addScaledVector(direction,-1.06);
       if(!canOccupy(targetCamera.x,targetCamera.z,.15))targetCamera.copy(subject).addScaledVector(sideCam,-2.05).addScaledVector(direction,-.92);
       if(!canOccupy(targetCamera.x,targetCamera.z,.15))targetCamera.copy(subject).addScaledVector(direction,-1.18);
       targetCamera.y+=.27+smooth(930,1950,age)*.36;
       if(!camera.userData.cinematic)camera.position.copy(targetCamera);
       camera.position.lerp(targetCamera,Math.min(1,delta*10));camera.lookAt(subject.x,subject.y-smooth(1120,1850,age)*.65,subject.z);
     }else{
       const base=sceneHeight(viewPoint.x,viewPoint.z);
       const cutBack=camera.userData.cinematic||camera.userData.third!==thirdPerson;
       direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
       cameraAnchor.set(focus.x,focus.y+(thirdPerson?1.70:1.94),focus.z);
       if(thirdPerson){
         const freeAt=distance=>waiting?Math.abs(focus.x-direction.x*distance)<13.1&&focus.z-direction.z*distance>-7.45&&focus.z-direction.z*distance<9.3:canOccupy(focus.x-direction.x*distance,focus.z-direction.z*distance,.13);
         const fullArm=3.7;
         let clear=0;
         for(let step=.2;step<fullArm+.2;step+=.2){
           const check=Math.min(step,fullArm);
           if(!freeAt(check)){
             let blocked=check;
             for(let i=0;i<4;i++){
               const middle=(clear+blocked)/2;
               if(freeAt(middle))clear=middle;else blocked=middle;
             }
             break;
           }
           clear=check;
         }
         if(cutBack||!camera.userData.playing||Math.abs((previousFocus??base)-base)>4)cameraArm=clear;
         else cameraArm=Math.min(clear,blend(cameraArm,clear,1-Math.exp(-delta*7)));
         camera.position.copy(cameraAnchor).addScaledVector(direction,-cameraArm);
         camera.position.y=clamp(camera.position.y+.54*(cameraArm/fullArm),base+1.24,base+3.12);
         camera.lookAt(targetCamera.copy(camera.position).add(direction));
       }else{
         camera.position.copy(cameraAnchor);
         camera.position.y+=(Math.cos(motionPhase*2)-.30)*(.012+.017*runWeight)*walkWeight-swing*.027;
         camera.lookAt(targetCamera.copy(camera.position).add(direction));
       }
       camera.userData.third=thirdPerson;
       previousFocus=base;
     }
     camera.userData.cinematic=cinematic;
   }else{
     for(const p of scenePlayers.values())dispose(p);scenePlayers.clear();
     camera.position.set(46+Math.sin(ts*.00018)*6,57,69);camera.lookAt(0,0,-6);
     renderer.toneMappingExposure=1.23;
   }
   const playerId=state?.me.id;
   for(const marker of objectiveMarkers)if(marker)marker.visible=false;
   if(phase==='play'&&!obscure&&me){
     const occupied=new Set();
     for(const [i,progress] of state.tasks.entries()){
       if(progress.done||progress.carrier&&progress.carrier!==playerId)continue;
       const task=tasks[i],p=task&&taskTarget(task,progress);
       if(!p||occupied.has(p)||Math.hypot(me.x-p.x,me.z-p.z)>21||!visible(me,p))continue;
       occupied.add(p);
       const marker=objectiveMarkers[i]??=buildObjectiveMarker(task);
       marker.visible=true;marker.position.set(p.x,elevation(p.x,p.z),p.z);
     }
   }
   ejectButton.position.y=1.12-(ejection?.operator?(smooth(1370,1510,ejectedFor)-smooth(1540,1800,ejectedFor))*.095:0);
   const returningActor=returning&&scenePlayers.get(ejection.target);
   if(returningActor&&icy&&comeback>.001&&comeback<1){
     jets.visible=true;
     const pulse=.8+.23*Math.sin(ts*.065);
     returningActor.limbs.forEach(({elbow,ankle},i)=>{
       const handJet=jets.children[i],bootJet=jets.children[i+2];
       handJet.position.copy(elbow.localToWorld(new T.Vector3(0,-.38,.02)));
       bootJet.position.copy(ankle.localToWorld(new T.Vector3(0,-.12,.015)));
       handJet.quaternion.setFromUnitVectors(jetDirection,new T.Vector3(i===0?-.37:.37,-.90,.17).normalize());
       bootJet.rotation.z=Math.PI;handJet.scale.setScalar(pulse);bootJet.scale.setScalar(pulse*1.23);
     });
   }
   const shooter=meetingShot&&scenePlayers.get(meetingShot.shooter);
   if(shooter&&meetingAge>350&&meetingAge<1850){
     const hand=shooter.limbs[1].elbow;
     councilPistol.visible=true;
     councilPistol.position.copy(hand.localToWorld(new T.Vector3(0,-.33,.035)));
     councilPistol.rotation.set(-.6*(1-smooth(350,770,meetingAge)),shooter.root.rotation.y,0);
     councilFlash.visible=meetingAge>=meetingShotTiming.hit&&meetingAge<meetingShotTiming.hit+110;
   }
   for(const [i,petal] of petals.entries()){
     const opening=station?smooth(1570,1930,ejectedFor)*(returning?1-smooth(timing.escapeAt-440,timing.escapeAt,ejectedFor):1):0;
     petal.position.x=Math.cos((i+.5)*Math.PI/4)*opening*2.8;
     petal.position.z=-Math.sin((i+.5)*Math.PI/4)*opening*2.8;
   }
   if(report){
     const elapsed=Math.max(0,timeInPhase), lifted=smooth(1210,2150,elapsed),press=smooth(100,525,elapsed)-smooth(525,755,elapsed);
     reportButton.position.y=1.06-.055*press;
     glass.rotation.x=-1.62*smooth(570,1140,elapsed);glass.position.y=1.205+.23*smooth(570,1140,elapsed);
     handset.position.set(blend(-.08,.93,lifted),blend(1.13,1.95,lifted),blend(-.08,.34,lifted));handset.rotation.z=blend(Math.PI/2,.14,lifted);
     camera.position.set(2.95-elapsed*.00035,106.32,3.45);camera.lookAt(.38,105.3,.1);
   }else if(flight){
     const u=lift;
     const path=flightPath(me,u);
     const x=me.x+path.x,y=bayY+path.y,z=me.z+path.z;
     camera.position.set(x+2.55,y+3.1,z+6.5);
     camera.lookAt(x,y+1.3,z);
     streakPoints.forEach((p,i)=>{
       const z=(p.z+i+timeInPhase*(.006+.025*u))%75-21;
       streakData.set([x+p.x,y+6+p.y,me.z+path.z+z,x+p.x,y+6+p.y,me.z+path.z+z-1.4-u*5.2],i*6);
     });streakGeo.attributes.position.needsUpdate=true;
   }else if(councilMode){
     if(shooter){
       const origin=shooter.root.position,actor=scenePlayers.get(meetingShot.target)||scenePlayers.get(meetingShot.target+'/ghost');
       const target=actor?.root.position||origin;
       const dx=target.x-origin.x,dz=target.z-origin.z,length=Math.max(.1,Math.hypot(dx,dz));
       camera.position.set(origin.x-dx*.17+dz/length*2.5,councilY+2.55,origin.z-dz*.17-dx/length*2.5);
       camera.lookAt(blend(origin.x,target.x,.5),councilY+1.34,blend(origin.z,target.z,.5));
     }else if(icy){
       const liftGun=smooth(700,2450,ejectedFor);
       const kick=smooth(0,72,shotAge)-smooth(72,330,shotAge);
       propGun.visible=ejectedFor>690&&shotAge<1180;
       propGun.position.set(blend(-.86,-.29,liftGun),blend(.86,1.46,liftGun),blend(-1.34,-.73,liftGun)-.15*kick);
       propGun.rotation.set(blend(.68,.035,liftGun)-kick*.21,Math.PI,blend(.8,0,liftGun));
       flash.visible=shotAge>=0&&shotAge<86;
       const target=scenePlayers.get(ejection.target)?.root.position;
       if(ejectedFor<650){
         camera.position.set(3.4,councilY+2.6,-3.7);camera.lookAt(0,councilY+1,1.6);
       }else if(ejectedFor<2530){
         camera.position.set(blend(.75,1.37,liftGun),councilY+blend(1.1,1.63,liftGun),blend(-1.55,-.82,liftGun));
         camera.lookAt(propGun.position.x,councilY+propGun.position.y+.08,propGun.position.z+.24);
       }else if(shotAge<690){
         camera.position.set(3.08,councilY+1.84,1.45);camera.lookAt(0,councilY+1.16,.37);
       }else if(target){
         const pan=smooth(690,2450,shotAge);
         camera.position.set(2.6+pan*1.15,Math.max(councilY-25,target.y+2.2),target.z+3.44);
         camera.lookAt(target.x,target.y+.8,target.z);
       }
     }else if(cargo){
       const loading=smooth(220,1130,ejectedFor),flight=smooth(timing.dropAt-630,timing.splashAt,ejectedFor);
       const sinking=smooth(timing.splashAt,timing.burstAt,ejectedFor);
       const afterBurst=Math.max(0,(ejectedFor-timing.burstAt)/1000);
       crate.position.set(0,-7.45*crateDrop-1.64*sinking,blend(.13,5.4,flight));
       crate.rotation.x=crateDrop*.35;
       crate.visible=ejectedFor<timing.burstAt;
       crateDoor.rotation.y=-1.68*(1-loading);
       for(const [i,bar] of timerBars.entries())bar.visible=ejectedFor>=timing.timerAt&&ejectedFor<timing.burstAt-i*1000;
       const wave=smooth(timing.splashAt,timing.splashAt+1250,ejectedFor);
       splashRing.visible=wave>0&&wave<1;splashRing.scale.setScalar(.75+wave*4.5);splashRing.material.opacity=(1-wave)*.72;
       burstGroup.visible=ejectedFor>=timing.burstAt&&afterBurst<1.18;
       for(const [i,ball] of fireballs.entries()){
         const a=i*Math.PI*2/fireballs.length,r=afterBurst*(2.2+i%3);
         ball.position.set(Math.cos(a)*r,1+afterBurst*(2.7+i%4),Math.sin(a)*r);
         ball.scale.setScalar(1+afterBurst*2.55);
       }
       if(ejectedFor<timing.dropAt-550){
         camera.position.set(blend(3.85,2.56,loading),councilY+2.43,-3.29);
         camera.lookAt(0,councilY+1.13,-.55);
       }else{
         const pan=smooth(timing.dropAt-550,timing.splashAt+550,ejectedFor);
         camera.position.set(blend(5.4,7.2,pan),councilY+blend(1.26,-3.15,pan),blend(-.25,9.8,pan));
         camera.lookAt(0,councilY+Math.max(-7.25,crate.position.y+1),crate.position.z);
       }
     }else if(ejection){
       const target=scenePlayers.get(ejection.target)?.root.position;
       if(ejectedFor>=3250&&target){
         const coast=smooth(3250,6100,ejectedFor);
         camera.position.set(target.x+blend(2.65,4.55,coast),target.y+blend(.65,1.75,coast),target.z+blend(4.05,6.8,coast));
         camera.lookAt(target.x,target.y+.86,target.z);
       }
       else if(ejectedFor>=1890&&target){
         const drop=smooth(1890,3200,ejectedFor);
         camera.position.set(blend(1.5,.83,drop),councilY+blend(3.0,1.9,drop),blend(1.15,.75,drop));
         camera.lookAt(target.x,Math.max(councilY-8,target.y+.8),target.z);
       }else{
         const push=smooth(0,1450,ejectedFor);
         camera.position.set(blend(5.4,4.1,push),councilY+blend(5.1,3.7,push),blend(10.3,7.4,push));
         camera.lookAt((target?.x||0)*.5,councilY+.9,(target?.z||0)*.5);
       }
     }else{
       const pos=roomSeat(me?.seat??0);
       camera.position.set(pos.x*1.25,councilY+2.37,pos.z*1.25);
       camera.lookAt(camera.position.x+Math.sin(yaw)*10,councilY+1.1+Math.sin(pitch)*8,camera.position.z+Math.cos(yaw)*10);
     }
   }
   if(returningActor){
     const target=returningActor.root.position;
     camera.position.set(target.x+3.8,target.y+1.85,target.z+(icy?-4.7:5.4));
     camera.lookAt(target.x,target.y+1.0,target.z);
   }
   revealStage.visible=intro;
   if(intro)introScene(state,me,now);
   if(socialLobby){
     const wide=Math.max(.84,Math.min(1.5,1.25/camera.aspect));
     camera.position.set(-.72,lobbyY+4.55,15.3*wide);camera.lookAt(-.35,lobbyY+1.42,-3.15);
   }else if(gateOpening){
     const orbit=smooth(0,3650,timeInPhase);
     camera.position.set(blend(gateShot.start.x,gateShot.end.x,orbit),portal.position.y+blend(1.72,1.54,orbit),blend(gateShot.start.z,gateShot.end.z,orbit));
     camera.lookAt(exit.x,portal.position.y+gateHeight,exit.z);
     if(!reducedMotion.matches){
       const surge=smooth(500,750,timeInPhase)*(1-smooth(1040,2310,timeInPhase));
       const lock=smooth(2360,2460,timeInPhase)*(1-smooth(2500,2980,timeInPhase));
       const shake=.075*surge+.04*lock;
       camera.translateX(Math.sin(timeInPhase*.066)*shake);
       camera.translateY(Math.sin(timeInPhase*.091)*shake*.64);
       camera.rotateZ(Math.sin(timeInPhase*.052)*shake*.21);
     }
   }else if(departure){
     const flyer=scenePlayers.get(state.escapeBy?.id)?.root.position;
     if(flyer){
       const follow=smooth(430,3650,timeInPhase);
       camera.position.set(flyer.x+blend(3.9,5.4,follow),flyer.y+blend(2.0,1.2,follow),flyer.z-blend(4.4,8.7,follow));
       camera.lookAt(flyer.x,flyer.y+1.03,flyer.z+follow*1.3);
     }
   }else if(crawl){
     const progress=smooth(690,2440,ventAge),travel=-8.15+16.8*progress;
     const crawlStep=ventAge*.0138;
     camera.position.set(269+Math.sin(crawlStep)*.034,29+.58+Math.sin(crawlStep*2)*.028,travel);
     camera.lookAt(269,29+.59,travel+3.3);
     for(const [i,arm] of crawlHands.entries()){
       const s=i?1:-1,beat=Math.sin(crawlStep+i*Math.PI);
       arm.position.set(s*.23, .151+Math.max(0,beat)*.075,travel+.66+beat*.27);
       arm.rotation.set(beat*.28,Math.PI+s*.13,0);
     }
   }
   if(crawl||gateOpening||departure)rig.visible=false;
   if(gateSurface.visible&&!crawl&&(gateOpening||now-gatePaint>=(qualityLevel==='high'?66:105))&&(gateOpening||camera.position.distanceToSquared(portal.position)<620)){
     gatePaint=now;
     // The rendered view shares the eye's position relative to the opening, not a fixed view of the deck.
     const side=camera.position.z>=exit.z?1:-1;
     const distance=Math.max(.15,Math.abs(camera.position.z-exit.z));
     const eyeX=refuge.x-side*(camera.position.x-exit.x),eyeY=camera.position.y-portal.position.y;
     gateCamera.position.set(eyeX,eyeY,refugeReturn.z-distance);
     gateCamera.lookAt(eyeX,eyeY,refugeReturn.z+1);
     const clip=distance+.035,ratio=clip/distance,half=gateWidth/2;
     gateCamera.projectionMatrix.makePerspective((eyeX-refuge.x-half)*ratio,(eyeX-refuge.x+half)*ratio,
       (gateHeight*2-eyeY)*ratio,-eyeY*ratio,clip,195);
     gateCamera.projectionMatrixInverse.copy(gateCamera.projectionMatrix).invert();
     if(side<0){
       const width=gateView.texture.repeat.x;
       gateView.texture.repeat.x=-width;gateView.texture.offset.x+=width;
     }
     gateSurface.visible=false;gateMarker.visible=false;
     renderer.setRenderTarget(gateView);renderer.render(scene,gateCamera);renderer.setRenderTarget(null);
     gateSurface.visible=true;gateMarker.visible=phase==='play';
   }
   if(renderer.shadowMap.enabled&&ts-shadowAt>=55){
     shadowAt=ts;renderer.shadowMap.needsUpdate=true;
     shadow.target.position.set(camera.position.x,camera.position.y-2,camera.position.z);
     shadow.position.set(camera.position.x-5,camera.position.y+8,camera.position.z+4);
   }
   fill.visible=!!(phase==='play'&&!obscure&&!crawl);
   if(fill.visible)fill.position.set(camera.position.x,camera.position.y+.52,camera.position.z);
   camera.userData.playing=play&&!ejection&&!intro&&!report&&!councilMode&&!flight;
   for(const particle of particles){particle.left-=delta;particle.v.y-=7*delta;particle.m.position.addScaledVector(particle.v,delta);particle.m.position.y=Math.max(particle.base+.06,particle.m.position.y);}
   particles=particles.filter(p=>{if(p.left>0)return true;scene.remove(p.m);return false;});
   renderer.render(scene,camera);
 }
 function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}
 addEventListener('resize',resize);
 return {update,quality,dispose(){
   removeEventListener('resize',resize);
   scene.traverse(o=>{o.geometry?.dispose();if(o.material){for(const value of Object.values(o.material))if(value?.isTexture)value.dispose();o.material.dispose();}});
   stainGeometry.dispose();stainMaterial.dispose();stainTexture.dispose();
   for(const geometry of geometries.values())geometry.dispose();
   gateView.dispose();reflection?.dispose();shadow.shadow.map?.dispose();renderer.dispose();renderer.domElement.remove();
 }};

}
