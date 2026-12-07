import * as T from 'three';
import {rooms,colors,marks,panel,exit,mining,mineAreas,meetingTableRadius,roomEquipment,canOccupy,elevation,underground,walkable,visible} from './rules.mjs';

import {deckCells,deckEdges,gridSize,hubRadius,sectorColors,spokes,ring,cover,localPoint,roomEntrances} from './deck.mjs';

const world=document.querySelector('#world');
export function createScene(){
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer: coarse)').matches?1.5:2));renderer.setSize(innerWidth,innerHeight);
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;world.append(renderer.domElement);
 const scene=new T.Scene();scene.background=new T.Color(0x07121d);scene.fog=new T.FogExp2(0x07121d,.009);
 const camera=new T.PerspectiveCamera(67,innerWidth/innerHeight,.075,500);
 const ceiling=new T.Group();scene.add(ceiling);
 scene.add(new T.HemisphereLight(0xffedda,0x5e4a51,2.6));
 const key=new T.DirectionalLight(0xfff2ce,2.15);key.position.set(-12,28,14);scene.add(key);
 const edge=new T.DirectionalLight(0xdccbff,1.05);edge.position.set(11,10,-24);scene.add(edge);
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
 function label(text, color='#b0fbeb',sprite=false,width=4){
   const canvas=document.createElement('canvas');canvas.width=384;canvas.height=88;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#0a1b27e9';ctx.beginPath();ctx.roundRect(2,4,380,80,16);ctx.fill();
   ctx.font='bold 38px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(text,192,45,365);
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
 function deckMesh(data, material, target=scene){
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(data.points,3));
   g.setAttribute('color',new T.Float32BufferAttribute(data.colors,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));
   g.computeVertexNormals();target.add(new T.Mesh(g,material));
 }
 const sheet=()=>({points:[],colors:[],uv:[]});
 const deck=sheet(),walls=sheet(),trim=sheet(),roof=sheet();
 function quad(data,vertices,palette,uv){
   for(const i of [0,1,2,0,2,3]){
     data.points.push(...vertices[i]);const color=palette[i%palette.length];
     data.colors.push(color.r,color.g,color.b);data.uv.push(...uv[i]);
   }
 }
 const roofHeight=(x,z)=>3.55+Math.max(0,Math.min(1,(hubRadius-Math.hypot(x,z))/3.8))*3.25;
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
 const wallMaterial=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.65,metalness:.14});
 for(const cell of deckCells){
   const {i,j,room,sector,x,z}=cell,hub=Math.hypot(x,z)<hubRadius;
   const corners=[[i,j],[i,j+1],[i+1,j+1],[i+1,j]].map(pair=>pair.map(n=>n*gridSize));
   const c=hub?0xc4b8a5:room>=0?0x9a8c76:0x687477;
   const fraction=(Math.abs(i*23+j*17)%13)/13;
   quad(deck,corners.map(([x,z])=>[x,elevation(x,z),z]),[tint(c,(hub?.87:room>=0?.65:.56)+fraction*.085)],corners.map(([x,z])=>[x*.46,z*.46]));
   quad(roof,corners.map(([x,z])=>[x,elevation(x,z)+roofHeight(x,z),z]),[tint(hub?0xbeb3a4:room>=0?0x85837c:0x667577,hub?.76:.60)],corners.map(([x,z])=>[x*.38,z*.38]));
 }
 const uv=[[0,0],[1,0],[1,1],[0,1]];
 for(const edge of deckEdges()){
   const [[x,z],[u,v]]=edge.points, y=elevation(x,z),h=elevation(u,v);
   const hub=Math.hypot(edge.x,edge.z)<hubRadius+.3;
   const c=hub?0xa6937d:edge.room>=0?rooms[edge.room].color:0x899191;
   const warm=hub?0xd5cabc:edge.room>=0?0xad9e89:0x8d9695;
   const topA=roofHeight(x,z),topB=roofHeight(u,v);
   quad(walls,[[x,y-.12,z],[u,h-.12,v],[u,h+topB,v],[x,y+topA,z]],
     [tint(warm,.50),tint(warm,.50),tint(warm,.91),tint(warm,.91)],uv);
   const layers=[[.04,.22,.30],[.82,.89,.54],[2.56,2.69,.36]];
   for(const [lo,hi,shade] of layers){
     const inwardX=(edge.x-(x+u)/2)*.034,inwardZ=(edge.z-(z+v)/2)*.034;
     quad(trim,[[x+inwardX,y+lo,z+inwardZ],[u+inwardX,h+lo,v+inwardZ],[u+inwardX,h+hi,v+inwardZ],[x+inwardX,y+hi,z+inwardZ]],[tint(c,shade)],uv);
   }
 }
 deckMesh(deck,material);deckMesh(walls,wallMaterial);
 deckMesh(trim,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
 deckMesh(roof,material,ceiling);
 for(const [i,path] of spokes.entries()){
   const color=0xe1daca;
   for(const section of [path,ring[i]]){
     for(let j=1;j<section.length;j++){
       const a=section[j-1],b=section[j],len=Math.hypot(a.x-b.x,a.z-b.z);
       const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
       const lens=box(.18,.09,len*.64,color,x,elevation(x,z)+3.19,z,ceiling,1.5);
       lens.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
       lens.rotation.x=-Math.atan2(elevation(b.x,b.z)-elevation(a.x,a.z),len);
     }
   }
 }
 for(const entry of roomEntrances){
   const room=rooms[entry.room],y=elevation(entry.x,entry.z);
   const frame=new T.Group();frame.position.set(entry.x,y,entry.z);frame.rotation.y=entry.angle;scene.add(frame);
   const half=entry.width/2;
   for(const side of [-1,1]){
     box(.18,2.61,.30,0x545753,side*half,1.302,0,frame);
     box(.032,1.21,.32,room.color,side*(half-.103),1.29,0,frame,.17);
   }
   box(entry.width+.20,.43,.34,0x454945,0,2.79,0,frame);
   box(entry.width-.21,.05,.19,0xe6d9bf,0,2.58,0,frame,.68);
   const name=label(room.name,'#f7edd8',false,Math.min(entry.width-.45,2.83));
   name.position.set(0,2.82,.182);frame.add(name);
   const returnSign=label('← 連絡通路','#dbe2e0',false,2.36);
   returnSign.rotation.y=Math.PI;returnSign.position.set(0,2.82,-.182);frame.add(returnSign);
   const strip=sheet(),cos=Math.cos(entry.angle),sin=Math.sin(entry.angle);
   const corners=[[-half,-.32],[-half,.37],[half,.37],[half,-.32]].map(([u,v])=>{
     const x=entry.x+u*cos+v*sin,z=entry.z-u*sin+v*cos;
     return [x,elevation(x,z)+.024,z];
   });
   quad(strip,corners,[tint(0xb8ab8b,.96)],uv);deckMesh(strip,wallMaterial);
 }
 for(const pillar of cover){
   const bottom=elevation(pillar.x,pillar.z);
   const body=new T.Mesh(new T.CylinderGeometry(pillar.radius+.08,pillar.radius+.14,3.45,12),mat(0x918a7c,.025));
   body.position.set(pillar.x,bottom+1.68,pillar.z);scene.add(body);
 }
 const trimRing=new T.Mesh(new T.RingGeometry(10.72,10.82,96),new T.MeshBasicMaterial({color:0xd8c29a,side:T.DoubleSide}));
 trimRing.rotation.x=-Math.PI/2;trimRing.position.y=.017;scene.add(trimRing);
 const chandelier=new T.Mesh(new T.TorusGeometry(7.7,.075,10,80),mat(0xffe2ab,2.4));
 chandelier.rotation.x=Math.PI/2;chandelier.position.y=5.48;ceiling.add(chandelier);
 const dome=new T.Mesh(new T.TorusGeometry(8.13,.13,10,80),mat(0x8b5945,.2));
 dome.rotation.x=Math.PI/2;dome.position.y=5.70;ceiling.add(dome);
 const hubSign=label('中央ホール  /  LAST SHIFT','#ffe0aa',false,4.6);
 hubSign.position.set(0,4.18,-11.2);scene.add(hubSign);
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
   const marker=label(r.name,'#fff2df',false,3.8);marker.position.set(r.x,base+2.85,r.z);
   marker.rotation.y=r.angle;scene.add(marker);
   const a=panel(r),bottom=elevation(a.x,a.z);
   const station=new T.Group();station.position.set(a.x,bottom,a.z);station.rotation.y=r.angle;scene.add(station);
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
       if(i===2){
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
 const portal=new T.Group();portal.position.set(exit.x,elevation(exit.x,exit.z),exit.z);scene.add(portal);
 for(const n of [-1,1])box(.33,2.3,.65,0x4cc5da,n*1.8,1.15,0,portal,.62);
 box(3.95,.32,.65,0x4cc5da,0,2.36,0,portal,.55);const escapeLabel=label('脱出口','#8ff7ef');escapeLabel.position.set(0,2.9,0);portal.add(escapeLabel);
 const terrain=new T.Group();scene.add(terrain);
 function floorMark(labelText,position,color){
   const y=elevation(position.x,position.z);
   box(2,.08,2,color,position.x,y+.04,position.z,scene,.35);
   const sign=label(labelText,'#f9e3bf',true,2.8);sign.material.depthTest=true;sign.position.set(position.x,y+2,position.z);terrain.add(sign);
 }
 floorMark('工具ラック',mining.tools,0xc78341);
 floorMark('鉱石納品箱',mining.depot,0xc78341);
 const rack=new T.Group();rack.position.set(mining.tools.x,elevation(mining.tools.x,mining.tools.z),mining.tools.z);scene.add(rack);
 box(1.82,1.09,.32,0x334350,0,.60,-.86,rack);
 for(const x of [-.53,0,.53]){
   const pick=new T.Group();pick.position.set(x,.74,-.64);pick.rotation.z=.21;rack.add(pick);
   box(.044,.52,.05,0xa57c54,0,0,0,pick);
   box(.27,.058,.059,0x9dabb1,0,.23,0,pick);
 }
 const crate=new T.Group();crate.position.set(mining.depot.x,elevation(mining.depot.x,mining.depot.z),mining.depot.z-.56);scene.add(crate);
 box(1.49,.78,.73,0x33434c,0,.39,0,crate);
 box(1.35,.2,.035,0x9e7741,0,.51,.38,crate,.18);
 for(const x of [-.54,.54])box(.08,.81,.77,0x687b87,x,.43,0,crate);
 floorMark('地下行きリフト',mining.surface,0x5e9684);
 floorMark('地上行きリフト',mining.lift,0x5e9684);
 for(const a of mineAreas){
   floor(a.w,a.d,a.x,a.z,0x463c32,-8);
   box(a.w,.22,a.d,0x31404a,a.x,-4.72,a.z,ceiling);
   box(Math.min(a.w*.65,3),.065,.19,0xe9aa60,a.x,-4.89,a.z,ceiling,1);
   for(const side of [-1,1]){
     for(let j=-a.w/2+.35;j<a.w/2;j+=.65){
       const x=a.x+j,z=a.z+side*a.d/2;
       if(!walkable(x,z+side*.25))box(.67,3.2,.23,0x534a3e,x,-6.4,z);
     }
     for(let j=-a.d/2+.35;j<a.d/2;j+=.65){
       const x=a.x+side*a.w/2,z=a.z+j;
       if(!walkable(x+side*.25,z))box(.23,3.2,.67,0x504538,x,-6.4,z);
     }
   }
 }
 const veins=mining.veins.map((v,i)=>{
   const group=new T.Group();group.position.set(v.x,-7.65,v.z);scene.add(group);
   for(let j=0;j<7;j++){
     const rock=new T.Mesh(new T.DodecahedronGeometry(.13+j*.041),mat(j%3===0?0xffba54:0x6c5644,j%3===0?.65:0));
     rock.position.set(Math.sin(j*3)*.55,j*.071,Math.cos(j*3)*.42);rock.rotation.set(j,.27*j,j*2);
     group.add(rock);
   }
   floorMark('鉱脈 '+(i+1),v,0x7d5835);
   return group;
 });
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
 function character(slot,name,ghost=false) {
   const root=new T.Group(),suit=new T.Group();root.add(suit);scene.add(root);
   const color=colors[slot],limbs=[];
   function capsule(radius,length,c,x,y,z,owner){
     const mesh=new T.Mesh(new T.CapsuleGeometry(radius,length,5,12),mat(c));
     mesh.position.set(x,y,z);owner.add(mesh);return mesh;
   }
   const torso=capsule(.32,.4,color,0,1.37,0,suit);torso.scale.set(1.13,1.02,.62);
   rounded(.45,.36,.13,0x41484b,0,1.48,.172,suit);
   rounded(.224,.122,.046,0x283532,-.055,1.51,.247,suit);
   for(let n=0;n<3;n++)box(.045,.012,.014,n===0?0x96b792:0x5e7262,-.112+n*.057,1.538,.277,suit,.41);
   for(const s of [-1,1]){
     rounded(.079,.37,.068,0x515457,s*.211,1.37,.136,suit).rotation.z=s*.12;
     rounded(.172,.053,.076,color,s*.20,1.123,.10,suit);
   }
   rounded(.47,.43,.247,0x383f44,0,1.49,-.237,suit);
   rounded(.272,.19,.068,0x505458,0,1.54,-.386,suit);
   box(.23,.028,.02,color,0,1.567,-.429,suit,.37);
   for(const x of [-.192,.192])capsule(.055,.29,0x777a77,x,1.47,-.314,suit);
   capsule(.22,.14,0x2c3f4b,0,.99,0,suit).scale.set(1.2,.68,.85);
   capsule(.095,.12,0x203440,0,1.79,0,suit);
   sphere(.246,color,0,1.98,.014,suit).scale.set(.94,1.12,.98);
   sphere(.216,0x202837,0,1.985,.177,suit).scale.set(.94,.58,.52);
   const glint=sphere(.110,0x8abfd9,-.036,2.027,.262,suit,.35);
   glint.scale.set(1.12,.078,.105);glint.rotation.z=-.055;
   for(const side of [-1,1]){
     const cap=sphere(.061,0x303341,side*.219,1.965,.013,suit);cap.scale.set(.69,1.16,.96);
     box(.061,.043,.032,0xe8c380,side*.157,1.52,.245,suit,.31);
   }
   for(const s of [-1,1]){
     const leg=new T.Group();leg.position.set(s*.17,1.02,0);suit.add(leg);
     capsule(.113,.25,color,0,-.216,0,leg);
     const knee=new T.Group();knee.position.y=-.43;leg.add(knee);
     capsule(.087,.29,0x354b59,0,-.209,0,knee);
     box(.17,.16,.11,0x4f6473,0,.01,.073,knee);
     const ankle=new T.Group();ankle.position.y=-.456;knee.add(ankle);
     rounded(.183,.145,.31,0x31383b,0,-.047,.083,ankle);
     rounded(.186,.031,.32,0x202322,0,-.124,.087,ankle);
     for(let bar=0;bar<3;bar++)box(.102,.012,.013,0x666a61,0,.02,.063+bar*.037,ankle);
     const arm=new T.Group();arm.position.set(s*.36,1.67,0);suit.add(arm);
     sphere(.149,color,0,0,0,arm);
     capsule(.084,.19,color,0,-.16,0,arm);
     const elbow=new T.Group();elbow.position.y=-.31;arm.add(elbow);
     capsule(.069,.17,0x344d58,0,-.14,0,elbow);
     capsule(.06,.08,0x172b37,0,-.30,.028,elbow);
     limbs.push({leg,knee,ankle,arm,elbow,s});
   }
   const hand=limbs[1].elbow;
   const knife=makeKnife();knife.position.set(0,-.29,.09);hand.add(knife);knife.visible=false;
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
   const tag=label(marks[slot]+' '+name,color,true,2.55);tag.position.y=2.5;root.add(tag);tag.visible=!ghost;
   return {root,suit,limbs,banana,knife,energy,residue,tag,name,ghost,shadow:contact(1.28,.93,0,0,0,root)};
 }
 const scenePlayers=new Map(), props=[];
 for(const [i,x,z] of [[0,2.5,0],[3,6,0],[4,10,-1],[5,15,-14],[1,-2,-5]]){
   const p=character(i,'',true);p.root.position.set(x,elevation(x,z),z);p.root.rotation.y=i;props.push(p);
 }
 const stage=new T.Group();stage.position.set(0,44,0);scene.add(stage);
 box(12,.3,8,0x182e3f,0,-.15,0,stage);
 box(12,4.4,.2,0x203b4c,0,2.2,-3.9,stage);
 for(let i=-5;i<=5;i++)box(.025,.02,8,0x3a6876,i,0,0,stage);
 for(const x of [-5.5,5.5])box(.16,.07,7.6,0x61deca,x,.05,0,stage,.9);
 const monkey=new T.Group();monkey.position.set(3.5,0,.1);stage.add(monkey);
 sphere(.45,0x8a5336,0,.55,0,monkey).scale.y=1.1;
 sphere(.43,0xa36543,0,1.17,0,monkey);
 for(const x of [-.4,.4])sphere(.16,0xd09264,x,1.2,.02,monkey);
 sphere(.3,0xd79064,0,1.05,.27,monkey).scale.set(1,.68,.55);
 for(const x of [-.13,.13])sphere(.048,0x221b21,x,1.24,.363,monkey);
 const tail=new T.QuadraticBezierCurve3(new T.Vector3(.1,.4,-.22),new T.Vector3(.9,.53,-.5),new T.Vector3(.56,1.21,-.5));
 monkey.add(new T.Mesh(new T.TubeGeometry(tail,16,.065,6,false),mat(0xa36543)));
 const beam=box(1,.055,.055,0x71ecff,0,1.33,.06,stage,2.3);
 const sidearm=box(.49,.15,.17,0x559fae,0,0,0,stage,.38);
 let cast=null, particles=[],cinema=null;
 function exile(state,now){
   const c=state.cinema,d=now-c.at;
   if(cast?.at!==c.at){
     if(cast)for(const p of [cast.shooter,cast.target])dispose(p);
     const make=id=>{const q=state.players.find(p=>p.id===id);return character(q.slot,q.name,true);};
     cast={at:c.at,shooter:make(c.shooter),target:make(c.target)};
     cast.shooter.root.rotation.y=Math.PI/2;cast.target.root.rotation.y=-Math.PI/2;
     cast.shooter.root.position.set(-2.7,44,0);cast.target.root.position.set(1.05,44,0);
   }
   const {shooter,target}=cast;
   shooter.limbs[0].arm.rotation.x=-Math.min(1,d/750)*Math.PI/2;
   sidearm.position.set(-2.7+Math.min(1,d/750)*.57,1.24,.38);
   beam.visible=d>=820&&d<1030;beam.scale.x=Math.min(3.5,Math.max(0,(d-820)/25));
   beam.position.set(-2+beam.scale.x/2,1.26,.24);
   target.suit.visible=d<1250;target.banana.visible=d>=1250&&d<4110;
   const travel=T.MathUtils.clamp((d-2100)/1500,0,1);
   target.root.position.set(1.05+travel*2.45,44+Math.sin(travel*Math.PI)*.9-travel*.24,travel*.84);
   target.banana.rotation.z=travel*1.3;
   monkey.rotation.y=-.6+travel*.6;
   monkey.scale.setScalar(d>4110?1+Math.sin((d-4110)*.03)*.07:1);
   camera.position.set(3.4-d*.00043,47.3,12);camera.lookAt(.35,45,0);
   scene.fog.color.setHex(0x07121d);renderer.toneMappingExposure=1.16;
 }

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
     model=character(me.slot,'',true);revealStage.add(model.root);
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
 box(.045,.56,.05,0xa07c58,0,0,0,tool);
 box(.31,.056,.075,0x8b9caa,0,.26,0,tool);
 box(.095,.036,.06,0xb9c6cd,.17,.248,0,tool).rotation.z=-.32;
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
   const sleeve=new T.Mesh(new T.CapsuleGeometry(.066,.24,5,12),mat(0x515956));
   sleeve.rotation.x=Math.PI/2-.27;sleeve.position.set(0,-.057,.116);hand.add(sleeve);
   const glove=rounded(.112,.091,.138,0x333a39,0,0,-.035,hand);
   glove.rotation.x=-.10;
   rounded(.075,.027,.081,0x555e57,-side*.007,.042,-.038,hand);
   rounded(.046,.064,.099,0x363e3a,-side*.044,-.011,-.013,hand);
   return hand;
 });
 const cameraAnchor=new T.Vector3();
 const direction=new T.Vector3();
 const sideCam=new T.Vector3();
 const targetCamera=new T.Vector3();
 const clamp=T.MathUtils.clamp;
 const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
 const blend=T.MathUtils.lerp;
 let previousFocus, walkWeight=0, runWeight=0, motionPhase=0, cameraArm=0, lastSceneTime=0;
 function dispose(p){
   p.root.removeFromParent();p.tag.material.map.dispose();p.tag.material.dispose();
   for(const material of p.ghostMaterials||[])material.dispose();
 }
 function spectral(p){
   p.ghostMaterials=[];
   p.suit.traverse(obj=>{
     if(!obj.isMesh)return;
     const material=obj.material.clone();
     material.color.lerp(new T.Color(0x99dbe9),.53);
     material.emissive.setHex(0x426c83);material.emissiveIntensity=.31;
     material.opacity=.33;material.transparent=true;material.depthWrite=false;
     obj.material=material;p.ghostMaterials.push(material);
   });
 }
 function update(state,ts,delta,cut,offset,{yaw=0,pitch=0,thirdPerson=false}={}) {
   const now=Math.max(lastSceneTime,Date.now()+offset);
   lastSceneTime=now;
   const play=state?.phase&&state.phase!=='lobby';
   const intro=state?.phase==='play'&&state.introUntil>now;
   const me=play&&state.players.find(p=>p.id===state.me.id);
   const age=cut?Math.max(0,now-cut.at):Infinity;
   const animated=age<2400, isEnergy=cut?.kind==='energy';
   const cinematic=animated&&(cut.attacker===me?.id||cut.target===me?.id);
   ceiling.visible=!!play;arc.visible=false;
   rig.visible=!!(play&&me.alive&&!thirdPerson&&!cinematic&&!intro&&state.phase==='play');
   for(const p of props)p.root.visible=!play;
   if(play){
     const spectators=state.players.filter(q=>q.ghost).map(q=>({...q,...q.ghost,id:q.id+'/ghost',sourceId:q.id,body:false,alive:true,isGhost:true}));
     const castPlayers=[...state.players,...spectators];
     for(const [id,p] of scenePlayers)if(!castPlayers.some(q=>q.id===id)){dispose(p);scenePlayers.delete(id);}
     const viewPoint=!cinematic&&me.ghost?me.ghost:me;
     const bananas=state.banana>now,dark=state.blackout>now;
     scene.fog.color.setHex(dark?0x10271f:0x07121d);
     renderer.toneMappingExposure=dark?.68:1.29;
     const attacker=animated?state.players.find(p=>p.id===cut.attacker):null;
     const victim=animated?state.players.find(p=>p.id===cut.target):null;
     for(const q of castPlayers){
       let p=scenePlayers.get(q.id);
       if(!p||p.name!==q.name){if(p)dispose(p);p=character(q.slot,q.name);p.root.position.set(q.x,elevation(q.x,q.z),q.z);p.stride=0;p.weight=0;p.run=0;if(q.isGhost)spectral(p);scenePlayers.set(q.id,p);}
       const base=elevation(q.x,q.z);
       const strike=attacker===q&&victim;
       const reacting=victim===q&&attacker;
       const reach=strike&&!isEnergy?.68*(smooth(430,810,age)-smooth(1450,2040,age)):0;
       let tx=q.x,tz=q.z;
       if(reach){
         const d=Math.hypot(victim.x-q.x,victim.z-q.z);
         const approach=Math.max(0,d-.58)/Math.max(d,.1)*reach;
         tx=blend(tx,victim.x,approach);tz=blend(tz,victim.z,approach);
       }
       if(Math.abs(p.root.position.x-tx)>16||Math.abs(p.root.position.y-base)>4)p.root.position.set(tx,base,tz);
       else{
         p.root.position.x=blend(p.root.position.x,tx,Math.min(1,delta*18));
         p.root.position.z=blend(p.root.position.z,tz,Math.min(1,delta*18));
         p.root.position.y=elevation(p.root.position.x,p.root.position.z);
       }
       p.root.visible=(q.alive||q.body)&&(q!==me||!me.alive||cinematic||thirdPerson)&&(q.sourceId!==me.id||thirdPerson&&!cinematic);
       p.root.rotation.y=q===me&&thirdPerson&&!strike&&!reacting?yaw:strike?Math.atan2(victim.x-q.x,victim.z-q.z):reacting?Math.atan2(attacker.x-q.x,attacker.z-q.z):(q.angle||0);
       p.knife.visible=!!(strike&&!isEnergy&&age>290&&age<2190);
       p.energy.visible=!!(strike&&isEnergy&&age>180&&age<1680);
       const deathAge=now-(q.death?.at||0), energyCorpse=!q.isGhost&&q.death?.kind==='energy'&&deathAge>=960;
       p.residue.visible=!!(q.body&&energyCorpse);
       p.residue.rotation.y+=delta*.73;
       p.residue.scale.setScalar(1+.12*Math.sin(ts*.007));
       const falling=q.body&&q.death?.kind!=='energy'?smooth(1070,1740,deathAge):0;
       p.banana.visible=bananas&&q.alive&&!strike&&!q.isGhost;
       p.suit.visible=!p.banana.visible&&!energyCorpse;
       p.tag.position.y=q.alive?2.5:.68;
       p.tag.visible=q!==me&&q.sourceId!==me.id&&(!bananas||q.isGhost)&&(q.alive||(q.body&&Math.hypot(q.x-viewPoint.x,q.z-viewPoint.z)<3))&&visible(viewPoint,q);
       p.shadow.visible=!q.isGhost&&(q.alive||q.body);
       const gait=q.alive&&q.moving&&!strike?1:0;
       p.weight=blend(p.weight,gait,Math.min(1,delta*9));
       p.run=blend(p.run,q.sprinting&&gait?1:0,Math.min(1,delta*8));
       p.stride+=delta*(.4+p.weight*(8.2+4*p.run));
       const bob=(1-Math.cos(p.stride*2))*(.021+.024*p.run)*p.weight;
       p.suit.position.y=bob+falling*.12;
       const stagger=reacting&&!isEnergy?(smooth(770,990,age)-smooth(990,1180,age))*.21:0;
       p.suit.rotation.z=-falling*Math.PI*.48+stagger+.038*Math.sin(p.stride)*p.weight;
       p.suit.rotation.x=falling*.25+p.run*.135-(reacting&&isEnergy?.19*Math.sin(age*.019):0);
       p.banana.position.y=bob;
       for(const {leg,knee,ankle,arm,elbow,s} of p.limbs){
         const step=Math.sin(p.stride)*s*p.weight;
         leg.rotation.x=step*(.52+.34*p.run)+falling*(s===1?.18:-.29);
         knee.rotation.x=Math.max(0,-step)*(.68+.52*p.run)+falling*.46+(q.body&&q.death?.kind==='knife'?(smooth(1000,1330,deathAge)-smooth(1480,1760,deathAge))*.78:0);
         ankle.rotation.x=-leg.rotation.x*.27-knee.rotation.x*.18+Math.max(0,step)*p.run*.24;
         arm.rotation.x=-step*(.39+.33*p.run)-falling*.38-stagger*1.4;
         elbow.rotation.x=-.17-p.run*.76-Math.max(0,step)*.35-falling*.42;
         arm.rotation.z=s*.13;
         if(strike||reacting){
           if(reacting){
             const reach=(smooth(690,990,age)-smooth(1170,1710,age))*.9;
             arm.rotation.x-=reach;elbow.rotation.x-=reach*.75;
           }else if(s===1){
             if(isEnergy){
               const lift=smooth(130,800,age)-smooth(1150,1600,age);
               arm.rotation.x=-lift*1.58;elbow.rotation.x=-lift*.71;
             }else{
               const draw=smooth(40,400,age)-smooth(425,670,age);
               const stab=smooth(575,840,age)-smooth(1550,1990,age);
               arm.rotation.x=draw*.65-stab*1.83;
               arm.rotation.z=.16+draw*.41+falling*.14;
               elbow.rotation.x=-draw*1.16-stab*.45;
             }
           }
         }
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
     if(animated&&age>=(isEnergy?920:810)&&cinema!==cut){
       const subject=scenePlayers.get(cut.target);
       if(subject)impact(subject.root.position,isEnergy);
       cinema=cut;
     }
     const focus=scenePlayers.get(!cinematic&&me.ghost?me.id+'/ghost':me.id)?.root.position||new T.Vector3(viewPoint.x,elevation(viewPoint.x,viewPoint.z),viewPoint.z);
     walkWeight=blend(walkWeight,(me.moving||me.ghost?.moving)?1:0,Math.min(1,delta*8));
     const shaft=now-(me.swing||0), swing=shaft>=0&&shaft<740?Math.sin(shaft/740*Math.PI):0;
     tool.visible=!!me.pick&&(swing>0||underground(me.x));
     runWeight=blend(runWeight,me.sprinting||me.ghost?.sprinting?1:0,Math.min(1,delta*7));
     motionPhase+=delta*(7.5+runWeight*4.7);
     tool.position.set(.275,-.258,-.57);tool.rotation.set(-swing*1.65,.16,-.31+swing*.56);
     hands.forEach((hand,i)=>{
       hand.visible=i===0||!tool.visible;
       hand.position.set(i===0?-.233:.236,-.392+Math.sin(motionPhase+i*Math.PI)*.030*walkWeight,-.48);
       hand.rotation.set(.11+Math.cos(motionPhase+i*Math.PI)*.11*walkWeight,i===0?.19:-.19,i===0?-.11:.11);
     });
     const fov=(thirdPerson&&!cinematic&&!intro?65:67)+(rig.visible?runWeight*5:0);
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
       const base=elevation(viewPoint.x,viewPoint.z);
       const cutBack=camera.userData.cinematic||camera.userData.third!==thirdPerson;
       direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
       cameraAnchor.set(focus.x,focus.y+1.94,focus.z);
       if(thirdPerson){
         const freeAt=distance=>canOccupy(focus.x-direction.x*distance,focus.z-direction.z*distance,.13);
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
     for(const [i,vein] of veins.entries()){
       const recentlyMined=(state.ore?.veins[i]||0)-now;
       vein.scale.setScalar(recentlyMined>1650?1+Math.sin(ts*.053)*.09:1);
     }
   }else{
     for(const p of scenePlayers.values())dispose(p);scenePlayers.clear();
     camera.position.set(46+Math.sin(ts*.00018)*6,57,69);camera.lookAt(0,0,-6);
     renderer.toneMappingExposure=1.23;
   }
   const ejection=state?.phase==='result'&&state.cinema?.type==='eject';
   if(ejection)exile(state,now);
   else if(cast){
     for(const p of [cast.shooter,cast.target])dispose(p);
     cast=null;
   }
   stage.visible=ejection;
   revealStage.visible=intro;
   if(intro)introScene(state,me,now);
   camera.userData.playing=play&&!ejection&&!intro;
   for(const particle of particles){particle.left-=delta;particle.v.y-=7*delta;particle.m.position.addScaledVector(particle.v,delta);particle.m.position.y=Math.max(particle.base+.06,particle.m.position.y);}
   particles=particles.filter(p=>{if(p.left>0)return true;scene.remove(p.m);return false;});
   renderer.render(scene,camera);
 }
 addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
 return {update};
}
