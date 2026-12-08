import {originalSuitModel} from '../original-avatar.mjs';
import {motion} from '../motion.mjs';
import {loadAvatar,createRig} from '../avatar-model.mjs';
import {suits,suitIndex} from '../rules.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const scene=new T.Scene(), camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.06,220);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
document.querySelector('#world').append(renderer.domElement);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
scene.background=new T.Color(0x91b3bd);scene.fog=new T.FogExp2(0xabc2c0,.012);
scene.add(new T.HemisphereLight(0xfff4dd,0x747a71,2.35));
const sun=new T.DirectionalLight(0xffe8b9,2.6);sun.position.set(-12,27,0);sun.target.position.set(0,0,-15);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-23;sun.shadow.camera.right=23;sun.shadow.camera.top=24;sun.shadow.camera.bottom=-24;sun.shadow.camera.near=1;sun.shadow.camera.far=85;sun.shadow.normalBias=.033;sun.shadow.bias=-.00012;
scene.add(sun,sun.target);
const materials=new Map();
const material=color=>{if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.73,metalness:.10}));return materials.get(color);};
function box(w,h,d,color,x,y,z,parent=scene,shadow=true){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material(color));mesh.position.set(x,y,z);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function pavement(){
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');
 ctx.fillStyle='#aaa492';ctx.fillRect(0,0,256,256);
 for(let i=0;i<5800;i++){ctx.fillStyle=i%2?'#97918333':'#dbd7c13c';ctx.fillRect((i*59)%256,(i*31+Math.floor(i/256)*47)%256,1+i%4,1);}
 ctx.strokeStyle='#706d61';ctx.lineWidth=2;ctx.strokeRect(1,1,254,254);
 const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(20,16);texture.anisotropy=8;
 const ground=new T.Mesh(new T.PlaneGeometry(60,48),new T.MeshStandardMaterial({map:texture,roughness:.92}));ground.rotation.x=-Math.PI/2;ground.position.set(0,0,-14);ground.receiveShadow=true;scene.add(ground);
 return ground;
}
const ground=pavement();
const obstacles=[],fixed=[];
function barrier(w,h,d,x,z,color=0x747c73){
 const object=box(w,h,d,color,x,h/2,z);
 fixed.push(object);obstacles.push({x,z,w:w/2,d:d/2,h});return object;
}
const backdrop=new T.Mesh(new T.PlaneGeometry(500,500),material(0x868b76));backdrop.rotation.x=-Math.PI/2;backdrop.position.y=-.12;scene.add(backdrop);
for(let i=0;i<33;i++){
 const angle=(i*2.4)%6.28,r=65+i%5*17;
 const peak=new T.Mesh(new T.ConeGeometry(6+(i*7)%18,8+(i*11)%23,4+(i%3)),material([0x88978d,0x7e9590,0xb3b2a5,0x788a8a][i%4]));
 peak.position.set(Math.sin(angle)*r,1.8,Math.cos(angle)*r-11);peak.rotation.y=i;scene.add(peak);
}
for(const sign of [-1,1]){
 barrier(.65,1.12,47,sign*29.6,-14);
 barrier(59,1.08,.6,0,-37.6);
 for(let j=0;j<6;j++){
   const z=7-j*8.4;
   const pole=box(.25,3.3,.25,0x434d4a,sign*28.65,1.65,z);
   box(.39,.085,.39,0xdac28d,pole.position.x,3.29,z);
 }
}
barrier(59,.82,.65,0,9.66);
for(const side of [-1,1]){
 for(let i=0;i<6;i++){
   const z=-4-i*5.35;
   box(.115,.019,2.6,0xd9b879,side*15,.012,z,scene,false);
 }
 for(let i=0;i<4;i++){
   const x=side*(20+(i%2)*4),z=-16+Math.floor(i/2)*8;
   barrier(2.7,1.66,2.2,x,z,side<0?0x8d9982:0xb57458);
   for(const dx of [-1.1,1.1])box(.10,1.6,2.24,0xbda991,x+dx,.84,z);
 }
}
function gantry(){
 const color=0x434d47;
 for(const x of [-16,16]){
   barrier(1.1,6.5,1.35,x,-32,color);
   box(1.35,.28,1.55,0xab8753,x,.25,-32);
 }
 box(33.2,.73,1.35,color,0,6.08,-32);
 box(33,.10,1.39,0xd3a45e,0,6.42,-32);
 const c=document.createElement('canvas');c.width=768;c.height=160;const ctx=c.getContext('2d');
 ctx.fillStyle='#29342f';ctx.fillRect(0,0,768,160);ctx.fillStyle='#ebc17c';ctx.font='900 75px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('FRAME YARD',384,88);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.PlaneGeometry(11,2.3),new T.MeshBasicMaterial({map}));sign.position.set(0,5.15,-31.25);scene.add(sign);
}
gantry();
for(const [i,x,z] of [[1,-9,-10],[2,4,-14],[3,11,-23],[4,-5,-26]]){
 box(3,.045,3,0x617774,x,.025,z,scene,false);
 box(2.65,.03,.053,0xd4b685,x,.052,z+1.17,scene,false);
}
function ringShadow(){
 const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(64,64,4,64,64,63);
 g.addColorStop(0,'#18262488');g.addColorStop(1,'#18262400');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
 const mesh=new T.Mesh(new T.PlaneGeometry(1.55,1.55),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}));
 mesh.rotation.x=-Math.PI/2;scene.add(mesh);return mesh;
}
function target(x,z){
 const root=new T.Group();root.position.set(x,0,z);scene.add(root);
 const unit={root,x,z,hp:100,shield:50,reset:0,shake:0};
 const a=box(.67,.79,.42,0xe4b279,0,1.08,0,root);
 const b=new T.Mesh(new T.IcosahedronGeometry(.27,2),material(0x5f8a86));b.position.y=1.68;b.castShadow=true;root.add(b);
 for(const s of [-1,1]){
   box(.19,.75,.20,0x516360,s*.222,.415,0,root);
   box(.207,.22,.27,0x273c3a,s*.222,.15,.02,root);
   box(.137,.60,.14,0xa58158,s*.375,1.06,0,root);
 }
 const patch=box(.414,.26,.015,0x3e5753,0,1.13,.218,root);
 const em=new T.Mesh(new T.RingGeometry(.087,.131,30),new T.MeshBasicMaterial({color:0xfcc563,side:T.DoubleSide}));em.position.set(0,1.14,.232);root.add(em);
 for(const m of [a,b,patch,em])m.userData.unit=unit;
 b.userData.head=true;return unit;
}
const targets=[target(-9,-10),target(4,-14),target(11,-23),target(-5,-26)];
const avatar=new T.Group();scene.add(avatar);
const shadow=ringShadow();
const proxy=new T.Group();avatar.add(proxy);box(.52,.83,.36,0x344f49,0,1.18,0,proxy);box(.42,.41,.43,0xd2a979,0,1.79,0,proxy);
for(const x of [-.14,.14])box(.18,.80,.22,0x65796b,x,.43,0,proxy);
const weapon=new T.Group();weapon.position.set(.34,1.31,-.07);avatar.add(weapon);
let baseRig,styleAvatar=null,runner=null,equipTime=1,skin='sage';

const palettes={sage:0x64897a,copper:0xb26e4d,slate:0x616e8e};
const ready=new GLTFLoader().loadAsync(new URL('./assets/runner.glb',import.meta.url).href).then(({scene:model,animations})=>{
 model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.material=o.material.clone();}});
 model.rotation.y=Math.PI;
 avatar.add(model);runner=model;baseRig=createRig(model);
 if(styleAvatar)runner.visible=false;
 proxy.visible=false;applySkin(skin);
 return animations.map(clip=>clip.name);
}).catch(e=>{console.warn('Animation asset could not load',e);return [];});
function applySkin(name){
 skin=name;
 avatar.children.find(o=>o!==proxy&&o!==weapon)?.traverse(o=>{
   if(o.isMesh&&o.name.includes('SuperHero')){o.material.color.setHex(palettes[name]||palettes.sage);o.material.roughness=.66;}
 });
}
async function duelAppearance(id){
 const design=suits[suitIndex(id)];
 if(design.asset)return loadAvatar(design.asset);
 const frame=originalSuitModel(design);
 return {frame,...createRig(frame)};
}
export async function duelSkin(id){
 try{
   const loaded=await duelAppearance(id);
   styleAvatar?.frame.removeFromParent();styleAvatar=loaded;
   loaded.frame.rotation.y=Math.PI;avatar.add(loaded.frame);
   if(runner)runner.visible=false;
   proxy.visible=false;
 }catch{}
}
let foreGrip=-.34;
function drawWeapon(kind){
 for(const o of [...weapon.children]){weapon.remove(o);o.geometry.dispose();}
 equipTime=0;
 const styles={ar:[.74,.145,0x697d67],shotgun:[.91,.145,0xa56e49],sniper:[1.20,.14,0x677c93],smg:[.49,.16,0x726486]};
 if(!styles[kind])return;
 const [length,h,color]=styles[kind];foreGrip=-length*.34;
 const steel=0x283842,rail=0x3c4a50;
 function tube(radius,depth,y,z,tint=steel){
   const m=new T.Mesh(new T.CylinderGeometry(radius,radius,depth,12),material(tint));
   m.rotation.x=Math.PI/2;m.position.set(0,y,z);weapon.add(m);
 }
 box(.124,h,length*.61,color,0,.017,-length*.17,weapon);
 box(.132,.049,length*.52,rail,0,.084,-length*.17,weapon);
 tube(.032,length*.58,.026,-length*.46);
 tube(.043,.10,.026,-length*.75,rail);
 box(.089,.133,.18,steel,0,-.02,.25,weapon).rotation.x=.09;
 box(.103,.092,.09,rail,0,-.021,.36,weapon);
 box(.080,.106,.073,steel,0,-.066,.049,weapon).rotation.x=-.28;
 if(kind==='ar'||kind==='smg')box(.075,.169,.12,rail,0,-.111,-.13,weapon).rotation.x=.19;
 if(kind==='shotgun'){
   tube(.024,.27,-.026,-.35);
   box(.123,.101,.249,0x8e583c,0,-.022,-.37,weapon);
   for(let k=0;k<5;k++)box(.128,.108,.011,0x9a6948,0,-.022,-.46+k*.04,weapon);
 }
 for(let k=0;k<5;k++)box(.098,.021,.012,0x66777f,0,.113,-.24+k*.046,weapon);
 if(kind==='sniper'){tube(.046,.40,.158,-.12);for(const z of [-.32,.07])tube(.064,.085,.158,z);box(.069,.072,.12,rail,0,.115,-.05,weapon);}
 else for(const z of [.05,-length*.47])box(.044,.044,.057,steel,0,.126,z,weapon);
}
function sceneryCollision(x,y,z){
 if(Math.abs(x)>29.30||z>9.3||z< -37.25)return true;
 return obstacles.some(o=>y<o.h&&Math.abs(x-o.x)<o.w+.27&&Math.abs(z-o.z)<o.d+.27);
}
let locomotion='idle',motionClock=0,lastGrounded=true,gaitWeight=0,runWeight=0;
let poseOffsets=null,lastPose=null,blendAge=1;
const gripLeft=new T.Vector3(),gripRight=new T.Vector3();
const lowerBody=['idle','walk','run','crouchIdle','crouchWalk'];
function sample(clip,t,loop){
 const duration=Math.max(.001,clip.seconds);
 const position=(loop?(t/duration%1+1)%1:T.MathUtils.clamp(t/duration,0,1))*(clip.frames.length-1);
 const a=Math.floor(position),b=Math.min(a+1,clip.frames.length-1);
 return clip.frames[a].map((angle,i)=>T.MathUtils.lerp(angle,clip.frames[b][i],position-a));
}
function animateAvatar(player,dt,thirdPerson,move,sprint,buildMode,backward,crouched){
 animateDuelActors(dt);
 const rig=styleAvatar||baseRig,model=styleAvatar?.frame||runner;
 avatar.position.set(player.x,player.y,player.z);avatar.rotation.y=player.yaw;
 avatar.visible=thirdPerson;weapon.visible=!buildMode&&weapon.children.length>0;
 shadow.position.set(player.x,player.y+.03,player.z);
 if(!rig)return;
 let next=crouched?(move?'crouchWalk':'crouchIdle'):move?(sprint?'run':'walk'):'idle';
 if(!player.grounded)next=lastGrounded?'takeoff':locomotion==='takeoff'&&motionClock<.92*motion.takeoff.seconds?'takeoff':'air';
 else if(!lastGrounded||locomotion==='land'&&motionClock<.20)next='land';
 lastGrounded=player.grounded;
 if(next!==locomotion){poseOffsets=lastPose;blendAge=0;motionClock=0;locomotion=next;}
 blendAge=Math.min(1,blendAge+dt/(next==='land'?.10:.16));
 const looping=lowerBody.includes(next)||next==='air';
 motionClock+=dt*(backward&&looping&&move?-1:1);
 const target=sample(motion[next]||motion.idle,motionClock,looping);
 const channels=target.map((a,i)=>poseOffsets?T.MathUtils.lerp(poseOffsets[i],a,blendAge):a);
 gaitWeight=T.MathUtils.lerp(gaitWeight,move&&player.grounded?1:0,Math.min(1,dt*10));
 runWeight=T.MathUtils.lerp(runWeight,sprint&&move?1:0,Math.min(1,dt*8));
 lastPose=channels;
 model.position.y=T.MathUtils.lerp(model.position.y,crouched&&player.grounded?-.25:0,Math.min(1,dt*12));
 equipTime=Math.min(1,equipTime+dt*1.8);
 const pace=Math.sin(motionClock/(motion[next]?.seconds||1)*Math.PI*2)*gaitWeight;
 const reach=T.MathUtils.smoothstep(equipTime,0,.28),over=T.MathUtils.smoothstep(equipTime,.28,.60),settle=T.MathUtils.smoothstep(equipTime,.56,1);
 // The handle starts behind the neck, travels above the shoulder, then settles in the firing grip.
 const raised=.22*Math.sin(Math.PI*over);
 weapon.position.set(T.MathUtils.lerp(.09,.27,settle)+pace*.031,
   T.MathUtils.lerp(1.66+.29*reach+raised,crouched?1.05:1.37,settle)+Math.abs(pace)*.037,
   T.MathUtils.lerp(.30-.16*over,-.42,settle));
 weapon.rotation.set(T.MathUtils.lerp(-.76+over*1.14,0,settle),0,T.MathUtils.lerp(-.27,0,settle));
 rig.pose([-1,1].map((s,i)=>{
   const j=i*6;
   return {leg:{rotation:{x:channels[j]}},knee:{rotation:{x:channels[j+1]}},ankle:{rotation:{x:channels[j+2]}},
     arm:{rotation:{x:weapon.visible?-.68-reach*(1-settle)*1.12:channels[j+3],z:weapon.visible?s*(.21+reach*(1-settle)*.48):channels[j+5]*.68}},
     elbow:{rotation:{x:weapon.visible?-1.02:channels[j+4]}}};
 }),{phase:motionClock/(motion[next]?.seconds||1),weight:gaitWeight,sprint:runWeight,
   breathe:Math.sin(performance.now()*.0025),grounded:player.grounded&&!crouched});
 if(styleAvatar&&!crouched)rig.plantFeet(player.grounded,dt);
 if(weapon.visible){
   avatar.updateMatrixWorld(true);
   weapon.localToWorld(gripLeft.set(-.036,-.02,foreGrip));
   weapon.localToWorld(gripRight.set(.018,-.095,.052));
   rig.handsTo([gripLeft,gripRight]);
 }
}
export {T,scene,camera,renderer,ground,targets,fixed,avatar,ready,applySkin,drawWeapon,sceneryCollision,animateAvatar};

const duelGateZ=-10, duelWidth=3.6, duelRise=2.4;
const arena=new T.Group();arena.visible=false;scene.add(arena);
for(const side of [-1,1]){
 for(let step=0;step<12;step++){
   const h=(step+1)*.2,z=duelGateZ+side*(6-(step+.5)*.5);
   box(duelWidth,h,.5,side>0?0xb68557:0x51818c,0,h/2,z,arena);
   box(duelWidth,.024,.046,0xe2d0a1,0,h,z-side*.21,arena,false);
 }
}
const duelGate=box(duelWidth,2.4,.16,0xc7eeec,0,duelRise+1.2,duelGateZ,arena);
duelGate.material=new T.MeshStandardMaterial({color:'#8be8f0',emissive:'#276271',transparent:true,opacity:.76});
const duelActors=new Map();
function showDuel(state,self){
 arena.visible=!!state;duelGate.visible=!!state?.gate;
 const index=fixed.indexOf(duelGate);
 if(state?.gate&&index<0)fixed.push(duelGate);
 if(!state?.gate&&index>=0)fixed.splice(index,1);
 for(const t of targets)t.root.visible=(!state||state.phase==='lobby')&&!t.reset;
 const others=state?.players.filter(p=>p.side>=0&&p.id!==self&&p.hp>0)||[];
 for(const [id,actor] of duelActors)if(!others.some(p=>p.id===id)){actor.root.removeFromParent();duelActors.delete(id);}
 for(const p of others){
   let actor=duelActors.get(p.id);
   if(!actor){
     actor=target(p.x,p.z);duelActors.set(p.id,actor);
     actor.stride=0;actor.gait=0;actor.aim=new T.Vector3(p.x,p.y,p.z);
     actor.root.traverse(o=>{if(o.isMesh)o.userData.duelTarget=p.id;});
     duelAppearance(p.suit).then(appearance=>{
       const {frame}=appearance;
       if(!duelActors.has(p.id))return;
       frame.rotation.y=Math.PI;
       actor.root.traverse(o=>{if(o.isMesh){o.material=new T.MeshBasicMaterial({visible:false});}});
       frame.traverse(o=>{if(o.isMesh)o.userData.duelTarget=p.id;});
       actor.root.add(frame);actor.appearance=appearance;
     }).catch(()=>{});
   }
   actor.motion=Math.hypot(actor.aim.x-p.x,actor.aim.z-p.z)>.025?1:0;
   actor.aim.set(p.x,p.y,p.z);actor.root.rotation.y=p.yaw;
 }
}
function animateDuelActors(dt){
 for(const actor of duelActors.values()){
   let blend=T.MathUtils.clamp(dt*20,0,1);
   if(actor.root.position.distanceTo(actor.aim)>6)blend=1;
   actor.root.position.lerp(actor.aim,blend);
   if(!actor.appearance)continue;
   actor.gait=T.MathUtils.lerp(actor.gait,actor.motion,Math.min(1,dt*9));
   actor.stride+=dt*actor.gait;
   const clock=actor.stride/motion.walk.seconds,steps=sample(motion.walk,actor.stride,true);
   const neutral=[-.065,.12,-.055,.075,-.28,.22];
   const angle=(i,j)=>T.MathUtils.lerp(neutral[j],steps[i*6+j],actor.gait);
   actor.appearance.pose([-1,1].map((side,i)=>({
     leg:{rotation:{x:angle(i,0)}},knee:{rotation:{x:angle(i,1)}},ankle:{rotation:{x:angle(i,2)}},
     arm:{rotation:{x:angle(i,3),z:side*Math.abs(angle(i,5))}},elbow:{rotation:{x:angle(i,4)}},
   })),{phase:clock,weight:actor.gait,grounded:true});
   actor.appearance.plantFeet(true,dt);
 }
}
function duelFloor(x,z){
 const depth=Math.abs(z-duelGateZ);
 if(Math.abs(x)>duelWidth/2||depth>=6)return 0;
 return Math.min(duelRise,Math.ceil((6-depth)*2)*.2);
}
function duelBlocked(x,y,z){return duelGate.visible&&Math.abs(x)<2&&Math.abs(z-duelGateZ)<.35&&y<4.8&&y+1.7>duelRise;}
const duelTargets=()=>[...duelActors.values()].map(t=>t.root);
export {showDuel,duelFloor,duelBlocked,duelTargets};
