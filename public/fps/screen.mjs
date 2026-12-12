import {deathEffects} from './death-effects.mjs';
import {weaponThumbnail,discardWeaponThumbnails} from './weapon-thumbnails.mjs';
import {jumpVelocity,viewMotion,reloadPose,sprintCarry,magazineTrack} from './handling.mjs';
import {gearModel,disposeGear} from './gear-models.mjs';
import {meleePose} from './melee-motion.mjs';
import {throwSpeed,throwVelocity,stepThrow} from './throw-motion.mjs';
import {gadgets} from './gear.mjs';
import {matchResult} from './match-result.mjs';
import {createMedAnimation} from './med-animation.mjs';
import * as T from 'three';
import {groups,weapons,medPrice} from './arsenal.mjs';
import {arenaFor,arenaBounds,move,heightStep,slideSpeed,movementSpeed,solidAt,obstacle,direction} from './arena.mjs';
import {weaponModel} from './weapon-model.mjs';
import {loadAvatar,createRig} from '../avatar-model.mjs';
import {originalSuitModel} from '../original-avatar.mjs';
import {suits,suitIndex} from '../rules.mjs';
import {motion} from '../motion.mjs';
import {batchScenery} from '../static-batches.mjs';

const $=id=>document.getElementById(id),surface=$('world');
const socket=window.io('/fps'),auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const arenaRoot=new T.Group(),actors=new Map(),shots=[],markers=[];
const bulletGeometry=new T.SphereGeometry(.024,8,6);
const bulletMaterial=new T.MeshBasicMaterial({color:0xffc983});
function smokeRibbon(){
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
   transparent:true,depthWrite:false,side:T.DoubleSide,
   uniforms:{fade:{value:0}},
   vertexShader:`varying vec2 ribbonUv;void main(){ribbonUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`varying vec2 ribbonUv;uniform float fade;void main(){
     float across=pow(max(0.0,1.0-abs(ribbonUv.y*2.0-1.0)),1.8);
     float along=smoothstep(0.0,.10,ribbonUv.x)*(1.0-smoothstep(.92,1.0,ribbonUv.x));
     gl_FragColor=vec4(.78,.83,.86,across*along*fade);
   }`
 }));
 mesh.frustumCulled=false;return mesh;
}
const trailSide=new T.Vector3(),trailLook=new T.Vector3(),trailTail=new T.Vector3(),trailHead=new T.Vector3();
const lastMuzzle=new T.Vector3();
const scene=new T.Scene(),camera=new T.PerspectiveCamera(73,innerWidth/innerHeight,.035,190);
const deaths=deathEffects(scene);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
scene.background=new T.Color(0x9caebf);scene.fog=new T.Fog(0x9bafc5,75,160);
const atmosphere=[
 [0xc4deef,0x3779b4,0xffedca,[-34,42,-21],.56],
 [0xb4c3bd,0x526b82,0xf0f5ed,[-47,66,12],.76],
 [0xffc39b,0x565fa1,0xffb06d,[35,25,-34],.50],
 [0xf0c296,0x567f9e,0xffd4a3,[-41,36,28],.68],
 [0xdb9a87,0x303c63,0xffb786,[47,28,18],.65],
 [0xc9deec,0x507fa9,0xffdfac,[-29,37,-17],.46]
];
const sky=new T.Mesh(new T.SphereGeometry(170,48,24),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{horizon:{value:new T.Color()},zenith:{value:new T.Color()},sunTint:{value:new T.Color()},
   lightHeading:{value:new T.Vector3()},cover:{value:.5},seed:{value:0}},
 vertexShader:`varying vec3 heading;void main(){heading=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
 fragmentShader:`
 varying vec3 heading;
 uniform vec3 horizon,zenith,sunTint,lightHeading;
 uniform float cover,seed;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise2(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);
   return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
 void main(){
   vec3 d=normalize(heading);
   vec3 color=mix(horizon,zenith,smoothstep(-.025,.73,d.y));
   vec2 uv=d.xz/max(.16,d.y+.21)*1.95+seed*3.6;
   float puff=noise2(uv)*.54+noise2(uv*2.11)*.27+noise2(uv*4.4)*.13+noise2(uv*9.7)*.06;
   float cloud=smoothstep(.78-cover*.36,.93-cover*.36,puff)*smoothstep(.006,.22,d.y);
   color=mix(color,mix(horizon,vec3(.86,.88,.90),.64),cloud*.69);
   float light=max(0.0,dot(d,lightHeading));
   color+=sunTint*(pow(light,13.0)*.21+smoothstep(.998,.9997,light)*1.1);
   gl_FragColor=vec4(color,1.0);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
}));
sky.renderOrder=-10;scene.add(sky);
surface.append(renderer.domElement);
scene.add(arenaRoot,camera,new T.HemisphereLight(0xd8eafa,0x656765,2.1));
const sun=new T.DirectionalLight(0xffe3b7,3.3);
sun.position.set(-29,37,-17);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-108,right:108,bottom:-103,top:103,far:220});
sun.shadow.mapSize.set(1536,1536);sun.shadow.bias=-.00024;sun.shadow.normalBias=.032;
scene.add(sun);
const quality=$('quality');
quality.value=localStorage.getItem('shift-quality')||(matchMedia('(pointer:coarse)').matches?'low':'medium');
if(!quality.value)quality.value='medium';
function applyQuality(){
 const mode=quality.value;
 renderer.setPixelRatio(Math.min(devicePixelRatio,{low:.85,medium:1.25,high:1.8}[mode]));
 renderer.setSize(innerWidth,innerHeight);
 renderer.shadowMap.enabled=mode!=='low';
 const size=mode==='high'?4096:2048;
 sun.shadow.radius=mode==='high'?2.5:1.6;
 if(sun.shadow.mapSize.x!==size){
   sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size);
 }
 renderer.shadowMap.needsUpdate=true;sun.shadow.needsUpdate=true;
}
quality.addEventListener('change',()=>{localStorage.setItem('shift-quality',quality.value);applyQuality();});
applyQuality();
const gunMount=new T.Group(),muzzle=new T.PointLight(0xffae63,0,3,.9);camera.add(gunMount,muzzle);

let texturesLoaded=false,readySent=false;
const textureManager=new T.LoadingManager();
textureManager.onProgress=(_url,loaded,total)=>{
 if(state?.phase==='connect'||!state)$('loadingStatus').textContent='マップ素材を読み込み中 '+loaded+' / '+total;
};
textureManager.onLoad=()=>{texturesLoaded=true;};
const loader=new T.TextureLoader(textureManager);
function pbr(name,color,metalness=0,repeats=9){
 const get=(suffix,srgb=false)=>{
   const tex=loader.load('/expedition/materials/'+name+'-'+suffix+'.jpg');
   if(srgb)tex.colorSpace=T.SRGBColorSpace;
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.setScalar(repeats);tex.anisotropy=6;return tex;
 };
 return new T.MeshStandardMaterial({color,map:get('color',true),normalMap:get('normal'),roughnessMap:get('arm'),roughness:.89,metalness});
}
const concrete=pbr('concrete_floor_02',0xd1d4d2,0,2),ground=pbr('worn_asphalt',0xb4b4ad,0,12);
const deck=pbr('metal_plate',0x7a8f96,.39,3);
const slab=new T.MeshStandardMaterial({color:0x8e969c,normalMap:concrete.normalMap,roughness:.85});
slab.normalScale.set(.22,.22);
const shale=pbr('concrete_floor_02',0x82745d,0,4);
const grout=new T.MeshStandardMaterial({color:0x4d535b,roughness:.94});
const cement=new T.MeshStandardMaterial({color:0xa39f98,normalMap:concrete.normalMap,roughness:.86});
cement.normalScale.set(.25,.25);
const palette=Object.fromEntries(Object.entries({steel:0x536675,rail:0xc49a50,cargo:0x456f87,tank:0x527578,light:0xe0dab7,paint:0xd7ae56,window:0x263c50,cladding:0x7c8d9b,pipe:0x78939a}).map(([id,color])=>[id,new T.MeshStandardMaterial({color,roughness:.72,metalness:id==='steel'?.4:.13})]));
const geo=new T.BoxGeometry(1,1,1);
const groupObject=(parent,geometry,mat,x,y,z,w,h,d,shadow=true)=>{
 const mesh=new T.Mesh(geometry,mat);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);mesh.castShadow=shadow;mesh.receiveShadow=true;parent.add(mesh);return mesh;
};
const box=(parent,mat,x,y,z,w,h,d,shadow=true)=>groupObject(parent,geo,mat,x,y,z,w,h,d,shadow);
const barrelGeometry=new T.CylinderGeometry(.5,.5,1,28);
function rampMesh(q){
 const {x,z,w,d,y,to,axis}=q;
 const height=(xx,zz)=>axis==='x'?y+(to-y)*(xx/w+.5):y+(to-y)*(zz/d+.5);
 if(q.style==='stairs'){
   const raised=Math.abs(to-y),count=Math.max(4,Math.round(raised/.18)),extent=axis==='x'?w:d;
   for(let i=0;i<count;i++){
     const fraction=(i+.5)/count-.5,px=axis==='x'?x+fraction*w:x,pz=axis==='z'?z+fraction*d:z;
     const top=height(px-x,pz-z),step=raised/count;
     box(arenaRoot,cement,px,top-step*.49,pz,axis==='x'?w/count+.014:w,step+.036,axis==='z'?d/count+.014:d);
     const rising=to>y?-1:1;
     const rimX=axis==='x'?px+rising*extent/(count*2):px,rimZ=axis==='z'?pz+rising*extent/(count*2):pz;
     box(arenaRoot,palette.steel,rimX,top+.008,rimZ,axis==='x'?.045:w,.025,axis==='z'?.045:d,false);
   }
   return;
 }
 const g=new T.BufferGeometry(),points=[[-w/2,-d/2],[w/2,-d/2],[-w/2,d/2],[w/2,d/2]];
 g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([xx,zz])=>[x+xx,height(xx,zz),z+zz]),3));
 g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,2,1,1,2,3]);g.computeVertexNormals();
 const mesh=new T.Mesh(g,deck);mesh.receiveShadow=true;arenaRoot.add(mesh);
 const rails=Math.max(6,Math.round(Math.abs(to-y)/.4));
 for(let j=0;j<rails;j++){
   const t=(j+.5)/rails-.5,xx=axis==='x'?x+t*w:x,zz=axis==='z'?z+t*d:z;
   box(arenaRoot,palette.steel,xx,height(xx-x,zz-z)+.01,zz,axis==='z'?w:.055,.045,axis==='x'?d:.055,false);
 }
}
const barriers=[];
function yardSign(words,x,y,z,rotation=0){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
 const paint=canvas.getContext('2d');
 paint.fillStyle='#24587d';paint.font='bold 134px system-ui';paint.textBaseline='middle';paint.fillText(words,22,103,466);
 paint.globalCompositeOperation='destination-out';
 for(let i=0;i<125;i++)paint.fillRect((i*83)%512,(i*151)%192,1+i%6,1+i%3);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const sign=new T.Mesh(new T.PlaneGeometry(4.8,1.8),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}));
 sign.position.set(x,y,z);sign.rotation.y=rotation;arenaRoot.add(sign);
}
function buildArena(arena){
 const [horizon,zenith,tint,light,cloud]=atmosphere[arena.id]||atmosphere[5];
 const uniforms=sky.material.uniforms;
 uniforms.horizon.value.setHex(horizon);uniforms.zenith.value.setHex(zenith);uniforms.sunTint.value.setHex(tint);
 uniforms.cover.value=cloud;uniforms.seed.value=arena.id;uniforms.lightHeading.value.set(...light).normalize();
 scene.fog.color.setHex(horizon);sun.color.setHex(tint);sun.position.set(...light);

 arenaRoot.clear();barriers.length=0;
 box(arenaRoot,arena.street||!arena.roof?cement:ground,0,-.20,0,arenaBounds.x*2+3,.39,arenaBounds.z*2+3,false);
 if(arena.street){
   for(let x=-arenaBounds.x+1;x<arenaBounds.x;x+=4)box(arenaRoot,grout,x,.002,0,.016,.009,arenaBounds.z*2,false);
   for(let z=-arenaBounds.z+1;z<arenaBounds.z;z+=4)box(arenaRoot,grout,0,.003,z,arenaBounds.x*2,.009,.016,false);
   for(const z of [-.8,2.8])box(arenaRoot,palette.paint,-25,.016,z,10.3,.023,.09,false);
   for(let i=0;i<7;i++)box(arenaRoot,palette.paint,-17-i*.85,.022,2.8,.31,.017,.66,false).rotation.y=.70;
   yardSign('A →',-15.3,2.82,-9.627);
   yardSign('B ←',23,3.1,-3.63);
 }else{
   yardSign('P-02',22.371,2.8,-.6,Math.PI/2);
 }
 for(const q of arena.solids){
   const {x,z,w,d,h,base,style}=q;
   const mat=style==='district'?slab:style==='penthouse'?palette.cladding:style==='girder'?palette.steel:style==='cratebank'?palette.rail:style==='rock'?shale:style==='deck'||style==='bridge'?deck:style==='court'?cement:style==='shutter'?deck:style==='facade'||style==='parapet'?slab:palette[style]||concrete;
   if(style==='fence'){
     const wire=new T.BufferGeometry(),coords=[];
     for(let dx=-w*.5;dx<=w*.5;dx+=.20){
       coords.push(x+dx,base,z,x+Math.min(dx+.42,w*.5),base+h,z);
       coords.push(x+dx,base+h,z,x+Math.min(dx+.42,w*.5),base,z);
     }
     wire.setAttribute('position',new T.Float32BufferAttribute(coords,3));
     arenaRoot.add(new T.LineSegments(wire,new T.LineBasicMaterial({color:0x8a9294})));
     for(const dy of [.04,h])box(arenaRoot,palette.steel,x,base+dy,z,w,.05,.06);
     for(const dx of [-w*.5,0,w*.5])box(arenaRoot,palette.rail,x+dx,base+h*.5,z,.13,h,.12);
     continue;
   }
   const cistern=style==='tank';
   if(cistern){
     groupObject(arenaRoot,barrelGeometry,mat,x,base+h/2,z,w,h,d);
     for(const offset of [.28,h-.25])groupObject(arenaRoot,barrelGeometry,palette.steel,x,base+offset,z,w+.12,.13,d+.12);
     box(arenaRoot,palette.steel,x,base+h+.25,z,.27,.5,.27);
     continue;
   }
   box(arenaRoot,mat,x,base+h/2,z,w,h,d);
   if(style==='district'){
     const side=z>0?-1:1,face=z+side*d*.501;
     box(arenaRoot,palette.steel,x,base+1.1,face,w,2.15,.075,false);
     box(arenaRoot,palette.rail,x,base+h*.68,face,w,.14,.12,false);
     box(arenaRoot,palette.steel,x,base+h-.13,z,w+.26,.25,d+.2,false);
     for(let dx=-w*.4;dx<w*.45;dx+=2.55){
       box(arenaRoot,palette.cladding,x+dx,base+h*.50,face,.11,h,.12,false);
       box(arenaRoot,palette.window,x+dx+.92,base+h*.76,face+side*.04,1.25,.80,.06,false);
     }
     yardSign(['LOADING','CONTROL','DEPOT','QUARRY','PROCESS'][arena.id],x,base+2.96,face+side*.08,side<0?Math.PI:0);
   }else if(style==='cratebank'){
     for(const dx of [-.39,.39])box(arenaRoot,palette.steel,x+dx*w,base+h*.5,z,w*.06,h+.055,d+.07,false);
     box(arenaRoot,palette.steel,x,base+h*.86,z,w+.08,.09,d+.08,false);
   }else if(style==='cargo'){
     for(let shift=-w*.44;shift<w*.49;shift+=.43)for(const side of [-1,1])
       box(arenaRoot,palette.steel,x+shift,base+h*.50,z+side*(d/2+.026),.053,h*.90,.06,false);
     box(arenaRoot,palette.steel,x,base+h-.08,z,w+.09,.13,d+.08,false);
   }else if(style==='shutter'){
     for(let up=.24;up<h*.66;up+=.19)box(arenaRoot,palette.steel,x,base+up,z+d*.54,w,.048,.08,false);
     for(const side of [-1,1])box(arenaRoot,palette.cargo,x+side*w*.48,base+h*.51,z+d*.55,.18,h,.12);
     box(arenaRoot,palette.light,x,base+h*.73,z+d*.60,2.2,.14,.20,false);
   }else if((style==='wall'||style==='facade')&&h>=5&&w>4){
     box(arenaRoot,palette.cargo,x,base+.68,z,w,.95,d+.023,false);
     for(let dx=-w*.46;dx<w*.47;dx+=3.1)box(arenaRoot,palette.cladding,x+dx,base+h*.50,z+d/2+.028,.046,h,.044,false);
     for(let shift=-w*.38;shift<w*.44;shift+=2.65){
       box(arenaRoot,palette.window,x+shift,base+h*.76,z+d/2+.018,1.32,.86,.048,false);
       box(arenaRoot,palette.steel,x+shift,base+h*.76,z+d/2+.05,.07,.86,.03,false);
     }
     box(arenaRoot,palette.steel,x,base+h-.17,z,w+.13,.21,d+.16,false);
   }else if(style==='bridge'){
     for(const side of [-1,1]){
       const edge=x+side*(w*.5-.13);
       box(arenaRoot,palette.steel,edge,base-.23,z,.21,.34,d);
       box(arenaRoot,palette.rail,edge,base+1.55,z,.14,.17,d);
       for(let z0=z-d*.5+.45;z0<z+d*.5-1;z0+=2.15){
         const diagonal=box(arenaRoot,palette.rail,edge,base+.72,z0,.10,2.24,.10);
         diagonal.rotation.x=.67;
       }
     }
   }else if(style==='rail'){
     const axis=w>=d,count=Math.max(1,Math.floor((axis?w:d)/.87));
     for(let i=0;i<count;i++){
       const shift=(i+.5)/count-.5;
       box(arenaRoot,palette.steel,x+(axis?shift*w:0),base+.36,z+(axis?0:shift*d),.06,.72,.06);
     }
   }
 }
 for(const q of arena.terrain)if(q.axis)rampMesh(q);
 if(arena.complex){
   const {name,west,east,wingWidth,w,z,d,h,tint}=arena.complex;
   const stripe=new T.MeshStandardMaterial({color:tint,metalness:.23,roughness:.58});
   const glazing=new T.MeshStandardMaterial({color:0x456a7a,roughness:.26,metalness:.65});
   const steelFrame=palette.steel;
   const frameWidth=(east-west)-w/2-wingWidth/2;
   for(const side of [-1,1]){
     const zz=z+side*1.57,cx=(west+w/2+east-wingWidth/2)/2;
     box(arenaRoot,steelFrame,cx,h-.34,zz,frameWidth,.23,.21);
     box(arenaRoot,stripe,cx,h+.91,zz,frameWidth,.09,.12);
     for(let n=0;n<5;n++){
       const x=cx+frameWidth*((n+.5)/5-.5);
       const diagonal=box(arenaRoot,steelFrame,x,h+.46,zz,.09,1.12,.09);
       diagonal.rotation.z=n%2?.64:-.64;
     }
     for(const x of [west+w*.39,east-wingWidth*.39])box(arenaRoot,steelFrame,x,h*.50,zz,.22,h,.20);
   }
   for(const [center,width,depth] of [[west,w,d],[east,wingWidth,d*.84]]){
     for(const side of [-1,1]){
       const edge=center+side*(width/2-.31);
       box(arenaRoot,palette.steel,edge,1.95,z,.16,.17,depth);
       box(arenaRoot,stripe,edge,h-.48,z,.20,.24,depth+.2);
       for(let dz=-depth*.43;dz<depth*.45;dz+=1.22){
         box(arenaRoot,glazing,edge,h*.49,z+dz,.22,.98,1.11);
         box(arenaRoot,palette.steel,edge,h*.49,z+dz-.59,.25,1.23,.069);
       }
       for(const x of [center-width*.43,center+width*.43]){
         box(arenaRoot,palette.steel,x,h*.50,z+side*(depth/2+.07),.18,h,.20);
         box(arenaRoot,stripe,x,.105,z+side*(depth/2+.34),.38,.19,.32);
       }
       box(arenaRoot,stripe,center,h-.48,z+side*(depth/2+.022),width,.24,.10);
     }
     yardSign(name,center,h*.72,z-depth/2-.018,Math.PI);
     for(const rz of [z-depth*.25,z+depth*.24]){
       box(arenaRoot,palette.light,center,h-.35,rz,width*.45,.052,.10,false);
       box(arenaRoot,palette.steel,center,h-.28,rz,width,.11,.23);
     }
   }
   switch(arena.id){
     case 0:
       for(const x of [west-w*.36,east+wingWidth*.36]){
         box(arenaRoot,stripe,x,h+.92,z+3,.27,1.9,.28);
         box(arenaRoot,stripe,x,h+1.86,z+1.4,.25,.27,3.6);
       }
       break;
     case 1:
       for(const x of [west,east]){
         const pipe=groupObject(arenaRoot,barrelGeometry,steelFrame,x,h+.24,z+.93,.26,4.2,.26);
         pipe.rotation.z=Math.PI/2;
         for(const dx of [-1.9,0,1.9])box(arenaRoot,stripe,x+dx,h+.08,z+.93,.10,.32,.32);
       }
       break;
     case 2:
       for(const x of [west-w*.31,east+wingWidth*.27]){
         box(arenaRoot,steelFrame,x,h+.71,z+2,.14,1.47,.14);
         for(const y of [.8,1.08,1.34])box(arenaRoot,palette.light,x,h+y,z+2,.23,.14,.19);
       }
       break;
     case 3:
       for(const x of [west-1,east+1]){
         box(arenaRoot,stripe,x,h+.22,z+2,3.95,.16,.88).rotation.y=.31;
         box(arenaRoot,steelFrame,x,h+.34,z+2,3.85,.10,.63).rotation.y=.31;
       }
       break;
     case 4:
       for(const x of [west-2,east+2]){
         groupObject(arenaRoot,barrelGeometry,steelFrame,x,h+1.2,z+2,.55,2.4,.55);
         groupObject(arenaRoot,barrelGeometry,stripe,x,h+2.19,z+2,.70,.15,.70);
       }
       break;
   }
 }
 if(arena.roof){
   const roof=arena.roof,sign=Math.sign(roof.z),rear=roof.z+sign*(roof.d/2-.64);
   for(const side of [-1,1]){
     const x=roof.x+side*(roof.w/2-.6);
     for(let level=1;level<roof.h-1;level+=2.25){
       box(arenaRoot,palette.steel,x,level,roof.z,.14,.22,roof.d-.95);
       for(let z=roof.z-roof.d*.33;z<roof.z+roof.d*.36;z+=1.45)
         box(arenaRoot,palette.window,x-side*.13,level+.62,z,.12,.84,.92);
     }
   }
   for(let x=roof.x-roof.w*.37;x<roof.x+roof.w*.38;x+=1.65)
     box(arenaRoot,palette.window,x,roof.h*.63,rear,.84,1.08,.14);
   yardSign(roof.name,roof.x,roof.h*.48,rear-sign*.09,sign>0?Math.PI:0);
 }

 for(const side of [-1,1]){
   const area=box(arenaRoot,palette.paint,side*35,.009,0,9,.025,18,false);area.material=palette.paint.clone();
   area.material.transparent=true;area.material.opacity=.42;
   if(arena.roof){
     const water=new T.MeshBasicMaterial({color:0x284e60});
     box(arenaRoot,water,side*44,.015,0,16,.022,20,false);
     for(let i=0;i<6;i++)box(arenaRoot,deck,side*(37+i*2.8),.034,0,.04,.014,19,false);
     for(const z of [-6.3,6.3])box(arenaRoot,palette.steel,side*52,1.12,z,.72,2.25,.74);
   }
   const barrier=new T.Group();
   barrier.position.x=side*arenaBounds.staging;
   const color=side<0?0x62dcff:0xffa460;
   const width=arenaBounds.z*2+1,height=3.32;
   const film=new T.MeshBasicMaterial({color,transparent:true,opacity:.23,depthWrite:false});
   const trim=new T.MeshBasicMaterial({color});
   box(barrier,film,0,height/2,0,.045,height,width,false);
   for(const y of [.09,height])box(barrier,trim,0,y,0,.085,.07,width,false);
   const bays=Math.ceil(width/4);
   for(let i=0;i<=bays;i++){
     const z=width*(i/bays-.5);
     box(barrier,trim,0,height/2,z,.085,height,.048,false);
   }
   arenaRoot.add(barrier);barriers.push(barrier);
 }
 if(!arena.roof){
   for(const z of [-15,-9,-3,3,9,15]){
     box(arenaRoot,palette.paint,-4,.011,z,48,.02,.065,false);
     box(arenaRoot,palette.paint,-22,.019,z+2,1.8,.025,.088,false);
   }
   for(const [x,label] of [[2,'10 M'],[12,'20 M'],[22,'30 M']]){
     box(arenaRoot,palette.paint,x,.018,0,.062,.025,31,false);
     yardSign(label,x,2.3,-18,-Math.PI/2);
   }
 }
 // Utility frames and service conduits span the walkable yards.
 for(const z of (!arena.roof?[]:arena.street?[-16,9]:[-18,8])){
   for(const x of [-23,23])box(arenaRoot,palette.steel,x,4.7,z,.64,9.4,.63);
   box(arenaRoot,palette.steel,0,9.2,z,47,.55,.63);
   box(arenaRoot,palette.steel,0,8.05,z,47,.21,.28);
   for(let x=-22;x<22;x+=3.4){
     const strut=box(arenaRoot,palette.rail,x,8.7,z,.16,1.35,.18);strut.rotation.z=-.64;
   }
 }
 for(const side of [-1,1]){
   // Attached facade masses form a skyline beyond the playable boundary.
   for(const [x,w,height] of [[-34,11,10.2],[-20,15,13.4],[-3,19,8.8],[14,14,15.1],[29,11,10.7]]){
     const z=side*(arenaBounds.z+3.5+(x%3)*.2);
     box(arenaRoot,palette.cladding,x,height/2,z,w,height,4.1,false);
     box(arenaRoot,palette.steel,x,height+.12,z,w+.32,.22,4.32,false);
     for(let dx=-w*.40;dx<w*.45;dx+=2.3)for(let level=4.7;level<height-1;level+=2.65)
       box(arenaRoot,palette.window,x+dx,level,z-side*2.06,1.28,.94,.025,false);
   }
 }
 if(!arena.street){
   for(const z of [3.2,6.7]){
     const pipe=groupObject(arenaRoot,barrelGeometry,palette.pipe,0,5.15,z,.46,45,.46,false);pipe.rotation.z=Math.PI/2;
     for(const x of [-21,-13,-5,5,13,21]){
       const sleeve=groupObject(arenaRoot,barrelGeometry,palette.rail,x,5.15,z,.55,.24,.55,false);sleeve.rotation.z=Math.PI/2;
     }
   }
   for(const [x,z] of [[-10,1],[1,0],[12,2]]){
     groupObject(arenaRoot,barrelGeometry,palette.pipe,x,4.72,z,.48,1.44,.48,false);
   }
 }
 batchScenery(arenaRoot);
 renderer.shadowMap.needsUpdate=true;
}
let sleeveSuit, state,me,arena,view,yaw=0,pitch=0,aim=false,fire=false,movement={x:0,z:0},clockOffset=0;
let held=null,gun=null,flashUntil=0,recoil=0,ads=0,previous=performance.now(),nextInput=0,nextFire=0,shopTab='ar',shopKey='',slotKey='',lastRound='',lastHealth=0,ended=false;
let touchSprint=false, reloadSoundStage=0, lookTouch=null,lookPoint=null,stickTouch=null,slidePressed=0,reloadStarted=0,drawnAt=0,displayKey='',hudAt=0;
const keys=new Set(),stick=$('stick'),markersRoot=$('markers');
const remote=new T.Vector3(),tmp=new T.Vector3(),tagPoint=new T.Vector3(),tagRay=new T.Vector3(),remoteGrips=[new T.Vector3(),new T.Vector3()];
const audioBuffers=new Map();
let audio;
const renderResult=matchResult($('roundResult'),()=>audio);
let reflectedAt=-1000;
const effectAudio={
 slash:['swing',.51],special:['energy-slash',.48],throw:['gadget-throw',.42],
 shock:['shockwave',.72],glider:['glider',.56],grapple:['grapple',.55],
 pearl:['pearl',.50],reflect:['reflect',.36],land:['glider-land',.50]
};
const soundSources=new Map([
 ...[['shot','shotgun'],['rack','rack'],['step','cave-steps']].map(([id,file])=>[id,'/expedition/archive/audio/'+file+'.ogg']),
 ...Object.values(effectAudio).map(([id])=>[id,'/audio/'+id+'.mp3']),
 ...['edge-fast','edge-deep','shaft-cut','wire-snap','edge-hit'].map(id=>[id,'/audio/'+id+'.mp3'])
]);
const soundPoint=new T.Vector3();
function unlockSound(){
 const Context=window.AudioContext||window.webkitAudioContext;
 if(!Context)return;
 if(!audio)audio=new Context();
 audio.resume().catch(()=>{});
 for(const [id,url] of soundSources){
   if(audioBuffers.has(id))continue;
   audioBuffers.set(id,null);
   fetch(url).then(r=>{if(!r.ok)throw Error('Audio '+r.status);return r.arrayBuffer();}).then(b=>audio.decodeAudioData(b)).then(b=>audioBuffers.set(id,b)).catch(()=>audioBuffers.delete(id));
 }
}
function sound(id,volume,position,rate=1){
 const buffer=audioBuffers.get(id);if(!buffer||audio?.state!=='running')return;
 const sample=audio.createBufferSource(),gain=audio.createGain();sample.buffer=buffer;sample.playbackRate.value=rate;gain.gain.value=volume;
 if(position){
   const p=audio.createPanner();p.panningModel='HRTF';p.refDistance=2;p.maxDistance=80;
   camera.worldToLocal(soundPoint.set(...position));
   p.positionX.value=soundPoint.x;p.positionY.value=soundPoint.y;p.positionZ.value=soundPoint.z;
   sample.connect(p);p.connect(gain);
 }else sample.connect(gain);
 gain.connect(audio.destination);if(id==='step')sample.start(0,.42,.35);else sample.start();
}
function arm(side){
 const glove=new T.MeshStandardMaterial({color:0x283039,roughness:.88});
 const pads=new T.MeshStandardMaterial({color:0x38414a,roughness:.83});
 const fabric=new T.MeshStandardMaterial({color:0x444d51,roughness:.94});
 const bundle=new T.Group(),hand=new T.Group();
 const limb=new T.Mesh(new T.CylinderGeometry(.038,.064,1,16),fabric);
 bundle.add(limb,hand);
 const cuff=new T.Mesh(new T.CylinderGeometry(.040,.045,.033,16),pads);
 bundle.add(cuff);
 const wrist=new T.Mesh(new T.CapsuleGeometry(.022,.038,5,14),glove);
 wrist.rotation.x=Math.PI/2;wrist.position.z=.030;hand.add(wrist);
 const palm=new T.Mesh(new T.SphereGeometry(1,20,14),glove);
 palm.scale.set(.031,.025,.042);hand.add(palm);
 const knuckle=new T.Mesh(new T.SphereGeometry(1,16,10),pads);
 knuckle.scale.set(.025,.008,.027);knuckle.position.set(0,.021,-.007);hand.add(knuckle);
 function joint(x,y,z,r,length,parent){
   const pivot=new T.Group();pivot.position.set(x,y,z);parent.add(pivot);
   const mesh=new T.Mesh(new T.CapsuleGeometry(r,length,4,10),glove);
   mesh.position.z=-length*.41;mesh.rotation.x=Math.PI/2;pivot.add(mesh);
   return pivot;
 }
 const digits=Array.from({length:4},(_,i)=>{
   const r=i===3?.007:.008,length=[.022,.025,.023,.019][i];
   const finger=joint(side*(-.023+i*.015),-.006,-.028,r,length,hand);
   const tip=joint(0,0,-length,r*.78,length*.68,finger);
   return {finger,tip};
 });
 const thumb=joint(-side*.025,-.009,.010,.010,.026,hand);
 thumb.rotation.set(-.55,side*.58,side*.25);
 joint(0,0,-.025,.008,.016,thumb).rotation.x=-.45;
 return {bundle,limb,cuff,hand,digits,thumb,fabric,side};
}
const right=arm(1),left=arm(-1);gunMount.add(right.bundle,left.bundle);
const healing=createMedAnimation(gunMount);
const up=new T.Vector3(0,1,0),wristSpot=new T.Vector3(),elbowSpot=new T.Vector3(),axis=new T.Vector3();
function poseArm(a,goal,elbow,grip,pistol=false,rotation){
 a.hand.position.set(...goal);
 a.hand.rotation.set(...(rotation||[pistol?.27:.13,a.side*(pistol?.53:.19),a.side*(pistol?.97:.35)]));
 wristSpot.set(0,0,.054).applyEuler(a.hand.rotation).add(a.hand.position);
 elbowSpot.set(...elbow);
 axis.copy(wristSpot).sub(elbowSpot);
 const length=axis.length();
 axis.normalize();
 a.limb.position.copy(elbowSpot).lerp(wristSpot,.49);
 a.limb.scale.y=length;
 a.limb.quaternion.setFromUnitVectors(up,axis);
 a.cuff.position.copy(wristSpot).addScaledVector(axis,-.012);
 a.cuff.quaternion.copy(a.limb.quaternion);
 for(const [i,{finger,tip}] of a.digits.entries()){
   const bend=pistol&&a.side===1&&i===0?.40:grip+i*.085;
   finger.rotation.x=-bend;
   tip.rotation.x=-bend*.72;
 }
}
function setWeapon(id){
 if(id===held)return;
 if(gun){
   disposeGear(gun.root);
 }
 if(guarding){guarding=false;socket.emit('fpsGuard',{down:false});}
 held=id;gun=id?weaponModel(weapons[id]):null;drawnAt=performance.now();swingAt=-1000;guardBlend=0;voltaCharge=0;throwAway=0;
 $('crosshair').dataset.weapon=id?weapons[id].family:'';
 if(gun){if(id==='Volta')gun.root.userData.wear();gunMount.add(gun.root);}
}
const gearChoice=$('gadgetChoice'),effects=[];
function wing(){
 const model=gearModel('glider');model.visible=false;return model;
}
const playerWing=wing();camera.add(playerWing);playerWing.position.set(0,.55,-1.4);
const gearModels=Object.fromEntries(Object.keys(gadgets).map(id=>{
 const model=gearModel(id);
 camera.add(model);model.visible=false;
 return [id,model];
}));
const trajectoryGeometry=new T.BufferGeometry();
const trajectoryPoints=new Float32Array(200*3);
trajectoryGeometry.setAttribute('position',new T.BufferAttribute(trajectoryPoints,3).setUsage(T.DynamicDrawUsage));
const projectedPath=new T.Line(trajectoryGeometry,new T.LineBasicMaterial({color:0x70caff,transparent:true,opacity:.75,depthWrite:false}));
const projectedLanding=new T.Mesh(new T.RingGeometry(.36,.54,48),new T.MeshBasicMaterial({color:0x69caff,transparent:true,opacity:.82,side:T.DoubleSide,depthWrite:false}));
projectedPath.frustumCulled=false;projectedLanding.rotation.x=-Math.PI/2;
scene.add(projectedPath,projectedLanding);projectedPath.visible=projectedLanding.visible=false;
function updateThrowPreview(now){
 const visible=Boolean(gearArmed&&gearCharge&&canFire());
 projectedPath.visible=visible;projectedLanding.visible=false;
 if(!visible)return;
 const point=[me.x,me.y+(me.crouch||me.slide?1.04:1.59),me.z];
 const velocity=throwVelocity(direction(yaw,pitch),throwSpeed((now-gearCharge)/850));
 let count=0;
 for(let i=0;i<200;i++){
   trajectoryPoints.set(point,count*3);count++;
   if(stepThrow(arena,point,velocity,.025)){
     projectedLanding.position.set(point[0],point[1]+.018,point[2]);projectedLanding.visible=true;break;
   }
 }
 trajectoryGeometry.setDrawRange(0,count);
 trajectoryGeometry.attributes.position.needsUpdate=true;
}
let gearArmed=false,gearCharge=0,guarding=false,swingAt=-1000,landAt=-1000,specialSwing=false,guardBlend=0,gearDraw=0,wingDraw=0,swingCombo=0,voltaCharge=0,voltaFlash=0,throwAway=0;
const weaponAnchor=new T.Vector3(),inverseMount=new T.Matrix4();
const heldMelee=()=>weapons[held]?.family==='melee';
for(const [id,gear] of Object.entries(gadgets))gearChoice.add(new Option(gear.name,id));
gearChoice.onchange=()=>socket.emit('fpsGadgetSelect',gearChoice.value);
function armGear(){
 if(!canFire())return;
 gearArmed=!gearArmed;gearCharge=0;gearDraw=0;fire=aim=false;hud();
}
$('gadgetArm').onclick=armGear;
function shootDown(){
 if(!canFire())return;
 if(gearArmed){
   if(['shock','pearl'].includes(state.me.gadget)){gearCharge=performance.now();return;}
   releaseGear(0);return;
 }
 if(held==='Volta'){
   if(!voltaCharge&&!guarding&&!me.disarmed&&state.me.specialUntil<=Date.now()+clockOffset){
     voltaCharge=performance.now();socket.emit('fpsVoltaCharge',{});
   }
   return;
 }
 fire=true;fireNow();
}
function releaseGear(charge){
 if(!gearArmed||!canFire())return;
 socket.emit('fpsGadget',{yaw,pitch,charge});
 gearArmed=false;gearCharge=0;hud();
}
function shootUp(cancel=false){
 fire=false;
 if(voltaCharge){voltaCharge=0;socket.emit('fpsVoltaCharge',{cancel:true});}
 if(gearCharge&&!cancel)releaseGear(limit((performance.now()-gearCharge)/850,0,1));
 gearCharge=0;
}
function guard(down){
 if(down&&!canFire())return;
 guarding=down;
 socket.emit('fpsGuard',{down,yaw,pitch});
}
function meleeOrReload(){
 if(heldMelee()){
   if(canFire()&&!gearArmed&&!guarding)socket.emit('fpsMeleeAction',{yaw,pitch});
 }else weaponAction('fpsReload');
}
function showEffect({kind,point,end,vector,speed,color,gear,player,combo=0,range,weapon}){
 if(kind==='melee-hit'){sound('edge-hit',.48,point);return;}
 if(kind==='boomerang-return'){
   const item=effects.find(e=>e.kind==='boomerang'&&e.player===player);
   if(item){item.returnPoint=point;item.at=performance.now();item.ttl=range/27*1000;if(player===me?.id)throwAway=item.at+item.ttl;}
   return;
 }
 if(kind==='reflect'){
   const at=performance.now();
   if(player===me?.id){reflectedAt=at;swingAt=at;swingCombo=1;specialSwing=false;}
   else if(actors.has(player))Object.assign(actors.get(player),{reflectedAt:at,swingAt:at,swingCombo:1,specialSwing:false});
 }
 const cue=effectAudio[kind==='ground-slam'?'land':kind==='sweep'?'special':kind];
 if(cue){
   const id=player===me?.id?held:actors.get(player)?.weapon,w=weapons[id];
   const rate=kind==='slash'&&w?.family==='melee'?.82+(76-w.damage)*.006+combo*.061:1;
   let sample=cue[0];
   if(kind==='slash'&&w){
     if(['Thread','Suture'].includes(id))sample='wire-snap';
     else if(['Pike','Trident','Spar','Vector'].includes(id))sample='shaft-cut';
     else sample=w.damage>=61?'edge-deep':'edge-fast';
   }
   sound(sample,cue[1],player===me?.id&&!['land','shock','pearl'].includes(kind)?undefined:point,rate);
 }
 if(kind==='volta'){
   sound('energy-slash',.58,player===me?.id?undefined:point);
   if(player===me?.id)voltaFlash=performance.now()+360;
   electricBeams(point,end,vector,player);
   return;
 }
 if(kind==='boomerang'){
   sound('swing',.56,player===me?.id?undefined:point);
   const model=weaponModel(weapons[weapon]).root;
   model.position.set(...point);scene.add(model);
   const outbound=Math.max(.08,range/weapons[weapon].speed);
   if(player===me?.id){throwAway=performance.now()+(outbound+range/27)*1000;swingAt=performance.now();swingCombo=2;specialSwing=true;}
   effects.push({node:model,kind,at:performance.now(),ttl:(outbound+range/27)*1000,point,vector,range,outbound,player});
   return;
 }
 if(['slash','special','sweep','ground-slam'].includes(kind)){
   const at=performance.now(),special=kind!=='slash';
   if(player===me?.id){swingAt=at;specialSwing=special;swingCombo=special?2:combo;}
   else if(actors.has(player))Object.assign(actors.get(player),{swingAt:at,specialSwing:special,swingCombo:combo});
 }
 if(kind==='lift'){if(player===me?.id)wingDraw=0;return;}
 const tone=color??(kind==='shock'?0x8c82ff:kind==='reflect'?0xe6fdff:kind==='pearl'||gear==='pearl'?0x8df2cc:0x9fdcff);
 const material=new T.MeshBasicMaterial({color:tone,transparent:true,opacity:.88,depthWrite:false});
 let geometry,ttl=460,path=null;
 if(kind==='grapple'){
   const from=new T.Vector3(...point),to=new T.Vector3(...end),axis=to.clone().sub(from);
   geometry=new T.CylinderGeometry(.018,.018,axis.length(),6);
   path={from,to,axis};ttl=700;
 }else if(kind==='throw'){
   ttl=5000;
 }else if(kind==='land'){
   const lines=[];
   for(let j=0;j<11;j++){
     const a=j*2.399,r=.38+j%4*.16,x=Math.cos(a),z=Math.sin(a);
     lines.push(0,0,0,x*r,0,z*r,x*r,0,z*r,x*(r+.48)-z*.22,0,z*(r+.48)+x*.22);
   }
   geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(lines,3));
   ttl=3000;
   if(player===me?.id)landAt=performance.now();
 }else if(kind==='shock'||kind==='pearl'||kind==='ground-slam'){
   geometry=new T.TorusGeometry(1,.044,6,56);ttl=630;
 }else if(kind==='special'||kind==='sweep'||kind==='slash'){
   if(kind==='slash'){material.dispose();return;}
   geometry=new T.TorusGeometry(.61,.034,6,30,Math.PI*.77);ttl=840;
 }else geometry=new T.IcosahedronGeometry(.15,0);
 const node=kind==='throw'?gearModel(gear):kind==='land'?new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x24323b,transparent:true,depthWrite:false})):new T.Mesh(geometry,material);
 if(kind==='land'||kind==='throw')material.dispose();
 if(kind==='throw')node.scale.setScalar(.105);
 node.position.set(point[0],point[1]+.035,point[2]);
 if(path){
   node.position.copy(path.from).lerp(path.to,.5);
   node.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),path.axis.normalize());
 }else if(kind==='shock'||kind==='pearl'||kind==='ground-slam')node.rotation.x=-Math.PI/2;
 else if(kind==='special'||kind==='sweep')node.rotation.set(Math.PI/2,-Math.atan2(vector[0],-vector[2]),.25);
 if(kind==='shock'){
   const spikes=[];
   for(let n=0;n<13;n++){
     const a=n*Math.PI*2/13,reach=.75+(n%4)*.14;
     let last=[0,.022,0];
     for(let j=1;j<=6;j++){
       const r=j/6*reach,offset=Math.sin(n*3+j*9)*.10*j/6;
       const next=[Math.cos(a)*r+Math.sin(a)*offset,.016+(j%3)*.009,Math.sin(a)*r-Math.cos(a)*offset];
       spikes.push(...last,...next);last=next;
     }
   }
   const wire=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(spikes,3));
   const arc=new T.LineSegments(wire,new T.LineBasicMaterial({color:0xb29dff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
   arc.position.set(point[0],point[1]+.03,point[2]);scene.add(arc);
   effects.push({node:arc,kind:'shock-arc',at:performance.now(),ttl:420});
 }
 effects.push({node,kind,at:performance.now(),ttl,point:[...point],velocity:kind==='throw'?throwVelocity(vector,speed):null,stepped:0,vector});scene.add(node);
}
function electricBeams(point,end,vector,player){
 for(const [index,color] of [0x55e9ff,0x9e73ff,0xff64a6,0xffde68,0x64ff9c].entries()){
   const shape=new T.BufferGeometry();
   shape.setAttribute('position',new T.BufferAttribute(new Float32Array(51),3));
   const line=new T.Line(shape,new T.LineBasicMaterial({color,transparent:true,blending:T.AdditiveBlending}));
   line.frustumCulled=false;scene.add(line);
   effects.push({node:line,kind:'beam',at:performance.now(),ttl:360,point,end,vector,player,index});
 }
}
const beamStart=new T.Vector3(),beamEnd=new T.Vector3(),beamSide=new T.Vector3();
function animateEffects(now){
 for(let i=effects.length-1;i>=0;i--){
   const effect=effects[i],{node,kind,at,ttl,point,vector}=effect,t=(now-at)/ttl,u=(now-at)/1000;
   if(t>=1||!node.visible){
     disposeGear(node);node.material?.dispose();effects.splice(i,1);continue;
   }
   if(node.material)node.material.opacity=kind==='land'?Math.min(.8,(1-t)*2):.85*(1-t);
   if(kind==='beam'){
     const {end,player,index}=effect;
     beamStart.set(...point);
     if(player===me?.id&&held==='Volta'){
       const finger=index===4?right.thumb:right.digits[index].tip;
       finger.localToWorld(beamStart.set(0,0,-.014));
     }else{
       beamSide.set(-vector[2],0,vector[0]).multiplyScalar((index-2)*.055);
       beamStart.add(beamSide);beamStart.y-=.15;
     }
     beamEnd.set(...end);
     const coordinates=node.geometry.attributes.position;
     for(let j=0;j<17;j++){
       const f=j/16,k=Math.sin(Math.PI*f)*.18;
       coordinates.setXYZ(j,T.MathUtils.lerp(beamStart.x,beamEnd.x,f)+Math.sin(j*8+index*3+now*.07)*k,
         T.MathUtils.lerp(beamStart.y,beamEnd.y,f)+Math.cos(j*4+index*9+now*.08)*k,
         T.MathUtils.lerp(beamStart.z,beamEnd.z,f));
     }
     coordinates.needsUpdate=true;
   }else if(kind==='boomerang'){
     const distance=Math.min(effect.range,u*effect.range/effect.outbound);
     node.position.set(...point).addScaledVector(soundPoint.set(...vector),distance);
     if(effect.returnPoint){
       node.position.set(...effect.returnPoint);
       const owner=state?.players.find(p=>p.id===effect.player);
       if(owner)node.position.lerp(soundPoint.set(owner.x,owner.y+1.4,owner.z),t);
     }else if(u>effect.outbound){
       const owner=state?.players.find(p=>p.id===effect.player);
       if(owner)node.position.lerp(soundPoint.set(owner.x,owner.y+1.4,owner.z),limit((u-effect.outbound)/(ttl/1000-effect.outbound),0,1));
     }
     node.rotation.set(u*7,u*20,.2);
   }else if(kind==='ground-slam')node.scale.setScalar(.25+t*6);
   else if(kind==='shock'||kind==='shock-arc')node.scale.setScalar(.4+t*(kind==='shock'?7:5));
   else if(kind==='pearl')node.scale.setScalar(.3+t*2);
   else if(kind==='special'||kind==='sweep'){
     node.position.set(...point).addScaledVector(soundPoint.set(...vector),u*22);
     node.scale.setScalar(.60+t);
   }else if(kind==='throw'){
     while(effect.stepped+.025<=u&&node.visible){
       effect.stepped+=.025;
       if(stepThrow(arena,point,effect.velocity,.025))node.visible=false;
     }
     if(node.visible){node.position.set(...point);node.rotation.set(u*6,u*4,0);}
   }
 }
}
socket.on('fpsEffect',showEffect);
let cameraRise=0,cameraPeak=0,cameraSettle=0,recoilVelocity=0, recoilSide=0, recoilSideVelocity=0, fireCount=0, healNotice='', healNoticeUntil=0;
const recoilReturn={hg:31,smg:33,ar:28,sg:22,sr:19,melee:27};
function recoilStep(dt){
 // Critically damped springs. The weapon changes the return speed and impulse.
 const riseBlend=1-Math.exp(-dt*13), settleBlend=1-Math.exp(-dt*12);
 cameraPeak*=Math.exp(-dt*15);
 cameraRise+=(cameraPeak-cameraRise)*riseBlend;
 const retained=cameraSettle*settleBlend;
 pitch=limit(pitch+retained,-1.48,1.48);cameraSettle-=retained;
 const rate=recoilReturn[weapons[held]?.family]||27,decay=Math.exp(-rate*dt);
 const rise=recoilVelocity+rate*recoil,drift=recoilSideVelocity+rate*recoilSide;
 recoil=(recoil+rise*dt)*decay;
 recoilVelocity=(recoilVelocity-rate*rise*dt)*decay;
 recoilSide=(recoilSide+drift*dt)*decay;
 recoilSideVelocity=(recoilSideVelocity-rate*drift*dt)*decay;
}
const zoom=t=>t*t*(3-2*t);
const bladeHistory=[],trailPositions=new Float32Array(8*18);
const trailGeometry=new T.BufferGeometry();
trailGeometry.setAttribute('position',new T.BufferAttribute(trailPositions,3).setUsage(T.DynamicDrawUsage));
const bladeTrail=new T.Mesh(trailGeometry,new T.MeshBasicMaterial({
 color:0x83dcff,side:T.DoubleSide,transparent:true,opacity:.24,depthWrite:false,blending:T.AdditiveBlending
}));
scene.add(bladeTrail);bladeTrail.frustumCulled=false;bladeTrail.visible=false;
let trailSwing,trailWeapon;
function updateBladeTrail(w,now){
 const duration=w.interval*.86,age=now-swingAt;
 if(trailSwing!==swingAt||trailWeapon!==held){bladeHistory.length=0;trailSwing=swingAt;trailWeapon=held;}
 if(age>duration||age<duration*.18||!gun.root.visible||held==='Volta'){
   bladeTrail.visible=false;return;
 }
 const previous=bladeHistory.at(-1);
 if(!previous||now-previous.at>12){
   gunMount.updateWorldMatrix(true,false);
   const tip=gunMount.localToWorld(new T.Vector3(0,0,-Math.max(.32,w.length))).toArray();
   const mid=gunMount.localToWorld(new T.Vector3(0,0,-Math.max(.17,w.length*.59))).toArray();
   bladeHistory.push({at:now,tip,mid});
   if(bladeHistory.length>8)bladeHistory.shift();
 }
 for(let i=1;i<bladeHistory.length;i++){
   const a=bladeHistory[i-1],b=bladeHistory[i];
   trailPositions.set([...a.tip,...a.mid,...b.tip,...b.tip,...a.mid,...b.mid],(i-1)*18);
 }
 trailGeometry.setDrawRange(0,Math.max(0,(bladeHistory.length-1)*6));
 trailGeometry.attributes.position.needsUpdate=true;
 bladeTrail.material.color.setHex(w.color);bladeTrail.material.opacity=.38*(1-age/duration);
 bladeTrail.visible=bladeHistory.length>1;
}
function animateGun(now,dt,motionOffset,carry){
 if(!gun||!state)return;
 const w=weapons[held],v=w.variant,sniper=w.family==='sr';
 if(w.family==='melee'){
   const draw=1-zoom(limit((now-drawnAt)/320,0,1));
   guardBlend+=(Number(guarding)-guardBlend)*(1-Math.exp(-dt*19));
   const deflect=1-limit((now-reflectedAt)/285,0,1);
   const pose=meleePose(held,now-swingAt,specialSwing,guardBlend*(1-deflect),draw,swingCombo);
   const flick=Math.sin(Math.PI*deflect);
   pose[4]+=.72*flick;pose[5]-=.48*flick;
   muzzle.intensity=0;
   camera.fov+=(73-camera.fov)*(1-Math.exp(-dt*13));camera.updateProjectionMatrix();
   gunMount.position.set(...pose.slice(0,3).map((n,i)=>n+motionOffset[i]));
   gunMount.rotation.set(...pose.slice(3).map((n,i)=>n+motionOffset[i+3]));
   gunMount.updateMatrix();
   const inverse=inverseMount.copy(gunMount.matrix).invert();
   const elbow=(x,y,z)=>weaponAnchor.set(x,y,z).applyMatrix4(inverse).toArray();
   left.bundle.visible=right.bundle.visible=gun.root.visible=true;
   gun.root.visible=now>=throwAway;
   if(held==='Volta'){
     const open=Boolean(voltaCharge||now<voltaFlash);
     poseArm(right,[.005,-.014,.011],elbow(.39,-.45,.08),open?.23:.96,false,[open?-.62:.27,.08,.14]);
     right.hand.updateMatrix();gun.root.matrix.copy(right.hand.matrix);gun.root.matrixAutoUpdate=false;
   }else poseArm(right,[.005,-.029,.011],elbow(.40,-.49,.12),1.43,false,[swingCombo===2?.53:.38,.12,swingCombo===1?.54:.91]);
   const dual=held==='Twin Blades',heavy=['Atlas','Ember','Pike'].includes(held)||['great','trident','staff','maul','halberd'].includes(w.model);
   if(dual){
     const elapsed=now-swingAt,off=meleePose(held,elapsed-85,false,guardBlend,draw);
     const goal=weaponAnchor.set(-off[0],off[1]-.057,off[2]+.06).applyMatrix4(inverse);
     gun.offhand.position.copy(goal);
     gun.offhand.rotation.set(off[3]-pose[3],-off[4]-pose[4]+Math.PI/2,-off[5]-pose[5]);
     poseArm(left,goal.toArray(),elbow(-.36,-.46,.08),1.48,false,[.39,-.22,-.85]);
   }else if(heavy){
     const long=['Pike','Trident','Spar','Halberd'].includes(held);
     poseArm(left,[.014,-.023,long?-.16:-.093],elbow(-.39,-.50,.12),1.48,false,[.27,-.26,-.86]);
   }else{
     const support=weaponAnchor.set(-.27,-.30+guardBlend*.09,-.43).applyMatrix4(inverse).toArray();
     poseArm(left,support,elbow(-.40,-.48,.12),.43,false,[.39,-.39,-.42]);
   }
   updateBladeTrail(w,now);
   $('scope').hidden=true;$('crosshair').hidden=!canFire();
   return;
 }
 ads+=(Number(aim&&!state.me.reload)-ads)*(1-Math.exp(-dt*13));
 camera.fov+=(73-(sniper?73-(11+w.variant%4*3):gun.magnified?45:15)*ads-camera.fov)*(1-Math.exp(-dt*13));camera.updateProjectionMatrix();
 $('scope').hidden=!(ads>.85&&sniper&&canFire());
 const t=state.me.reload?limit(1-(state.me.reload-(Date.now()+clockOffset))/(state.me.reloadDuration||w.reload),0,1):0;
 const phase=(time,a,b)=>zoom(limit((time-a)/(b-a),0,1));
 const reloading=Boolean(state.me.reload);
 if(gun.barrels)gun.barrels.rotation.x=reloading?-1.02*phase(t,.08,.29)*(1-phase(t,.71,.91)):0;
 const ammoNeeded=w.magazine-state.me.ammo[held];
 const insertion=(t*ammoNeeded)%1;
 const draw=1-zoom(Math.min(1,(now-drawnAt)/280));
 const cycle=now<flashUntil+590?Math.max(0,1-(flashUntil+590-now)/590):0;
 const [dx,dy,dz,rx,ry,rz]=motionOffset.map(n=>n*(1-ads*.82));
 const load=reloadPose(gun.action,t,v);
 const carryX=.105+Math.min(w.length,.94)*.20;
 gunMount.position.set(T.MathUtils.lerp(.205*(1-ads),carryX,carry)+dx+load[0],
   -.232*(1-ads)-gun.opticY*ads-.11*draw+dy+load[1]-.087*carry,
   -.50+(gun.magnified?.32*ads:0)+recoil*.20+dz+load[2]-.15*carry);
 gunMount.rotation.set(.04*(1-ads)+draw*.57+recoil*.22+rx+load[3]-.09*carry,
   recoilSide*.15+ry+load[4]+carry*(gun.hand?.78:.84),rz+load[5]+.11*carry,'YXZ');
 gun.flash.visible=now<flashUntil;muzzle.intensity=gun.flash.visible?8:0;
 muzzle.position.set(gunMount.position.x,gunMount.position.y,-.58-w.length);
 gun.bolt.position.x=0;gun.bolt.position.z=recoil*(w.family==='hg'?.048:.025);
 const release=state.me.reload?phase(t,.09,.24+v%5*.023)*(1-phase(t,.53,.75+v%4*.024)):0;
 const charging=reloading&&!gun.pump&&!['cylinder','break'].includes(gun.action)?phase(t,.83,.91)*(1-phase(t,.91,.99)):0;
 if(reloading&&!gun.pump){
   const stage=t>=.89?3:t>=.73?2:t>=.20?1:0;
   if(stage>reloadSoundStage){reloadSoundStage=stage;sound('rack',stage===3?.24:.13);}
 }else if(!reloading)reloadSoundStage=0;
 gun.shell.visible=false;
 gun.bolt.position.z+=charging*.076;
 gun.bolt.rotation.z=gun.action==='cylinder'?release*.38:gun.action==='bolt'?charging*.25:0;
 const swap=reloading&&gun.action==='box';
 const magazine=magazineTrack(swap?t:0);
 gun.mag.visible=gun.action==='box'&&magazine.visible;
 gun.mag.position.set(magazine.x,magazine.y,magazine.z);
 gun.mag.rotation.set(.28*magazine.roll,.43*magazine.roll,magazine.roll);
 let leftGoal=gun.pip?[-.017,-.098,-.009]:[-.041,-.050,-(gun.hand?.051:w.length*.58)];
 if(gun.pump){
   const base=-w.length*.34-.067;
   const pull=Math.sin(Math.PI*limit((cycle-.20)*1.6,0,1))*.10;
   gun.fore.position.z=base+pull;
   leftGoal=[-.027,-.066,base+pull];
   if(state.me.reload){
     const insert=phase(insertion,.17,.67);
     gun.shell.visible=insertion>.17&&insertion<.73;
     gun.shell.position.set(-.095+insert*.086,-.140+insert*.096,-.132);
     const shellGrip=[gun.shell.position.x-.027,gun.shell.position.y-.019,gun.shell.position.z];
     const reaching=phase(insertion,.02,.18)*(1-phase(insertion,.78,.97));
     leftGoal=leftGoal.map((n,i)=>T.MathUtils.lerp(n,shellGrip[i],reaching));
   }
 }else if(state.me.reload){
   if(gun.action==='break'){
     const open=phase(t,.07,.27)*(1-phase(t,.74,.93));
     gun.mag.visible=false;gun.shell.visible=t>.31&&t<.68;
     gun.shell.position.set(-.095+open*.034,-.16+phase(t,.34,.65)*.118,-.195);
     leftGoal=t>.30&&t<.70?gun.shell.position.toArray():[-.041,-.049-open*.19,-w.length*.53+open*.18];
   }
   else if(gun.action==='cylinder'){
     gun.bolt.position.x=-.052*release;gun.bolt.rotation.z=release*.77;
     gun.shell.visible=t>.33&&t<.65;
     gun.shell.position.set(-.13+phase(t,.34,.65)*.062,-.094,-.098);
     leftGoal=gun.shell.visible?gun.shell.position.toArray():[-.035-release*.069,-.085-release*.08,-.095];
   }
   else{
     const handAtMag=[gun.mag.position.x-.021,-.105+gun.mag.position.y,gun.mag.position.z-w.length*(gun.hand?.08:.37)];
     leftGoal=leftGoal.map((n,i)=>T.MathUtils.lerp(n,handAtMag[i],magazine.reach));
     const rack=phase(t,.77,.86)*(1-phase(t,.94,1));
     const handAtBolt=[-.022,.035,-.085+charging*.076];
     leftGoal=leftGoal.map((n,i)=>T.MathUtils.lerp(n,handAtBolt[i],rack));
   }
 }
 let rightGrip=gun.pip?[.026,-.083,.021]:[.036,-.11,.01];
 if(reloading&&gun.action==='bolt'){
   leftGoal=[-.036,-.06,-w.length*.47];
   const operate=phase(t,.10,.24)*(1-phase(t,.76,.91));
   const handle=[.068,.024,-.092+charging*.083];
   rightGrip=rightGrip.map((v,i)=>T.MathUtils.lerp(v,handle[i],operate));
   gun.bolt.position.z=.095*(phase(t,.20,.35)*(1-phase(t,.65,.79)));
   gun.bolt.rotation.z=.5*operate;
   gun.shell.visible=t>.40&&t<.65;
   gun.shell.position.set(.015,.042,-.12-phase(t,.45,.65)*.075);
 }
 if(reloading&&gun.pump){
   const close=.11*phase(t,.83,.91)*(1-phase(t,.92,.995));
   gun.fore.position.z+=close;leftGoal[2]+=close*(insertion<.14?1:.3);
 }
 if(carry>.001){
   gunMount.updateMatrix();
   const inverse=inverseMount.copy(gunMount.matrix).invert();
   const elbow=(usual,x,y,z)=>{
     const anchored=weaponAnchor.set(x,y,z).applyMatrix4(inverse);
     return usual.map((n,i)=>T.MathUtils.lerp(n,anchored.getComponent(i),carry));
   };
   const support=gun.hand?[-.035,-.106,.015]:[-.028,-.061,-w.length*.55];
   leftGoal=leftGoal.map((n,i)=>T.MathUtils.lerp(n,support[i],carry));
   poseArm(right,rightGrip,elbow([.122,-.25,.22],.40,-.53,.09),.99,gun.pip,[.18,.21,.64]);
   poseArm(left,leftGoal,elbow([-.175,-.25,.24],-.34,-.55,.08),1.17,gun.pip,[.42,-.24,-.52]);
 }else{
   poseArm(right,rightGrip,[.122,-.25,.22],.86,gun.pip);
   const manipulating=reloading?Math.sin(Math.PI*t):0;
   poseArm(left,leftGoal,[-.175-manipulating*.075,-.25-manipulating*.065,.24],
     1.02+manipulating*.31,gun.pip,manipulating>.01?[.13+.39*manipulating,-.19,-.35-.25*manipulating]:undefined);
 }
 gun.root.visible=$('scope').hidden;left.bundle.visible=right.bundle.visible=$('scope').hidden;
 $('crosshair').hidden=!canFire()||!$('scope').hidden||(gun.magnified&&ads>.65);
}
const limit=(n,a,b)=>Math.min(b,Math.max(a,n));
function own(){
 if(!state)return null;
 if(state.me.spectator)return {id:state.me.id,team:null,hp:0,shield:0,overShield:0,x:0,y:0,z:0,yaw:0,suit:0};
 return state.players.find(p=>p.id===state.me.id);
}
function canFire(){return state?.phase==='fight'&&me?.hp>0&&!state.me.heal&&!tacticalMap.open&&!backpack.open&&$('shop').hidden;}
function useMed(){
 if(!state||!me?.hp||state.me.heal||backpack.open)return;
 socket.emit('fpsHeal',message=>{
   if(!message)return;
   healNotice=message;healNoticeUntil=performance.now()+1800;hud();
 });
}
function weaponAction(event,...args){
 if(state&&!state.me.heal)socket.emit(event,...args);
}
function timer(ms){const secs=Math.max(0,Math.ceil(ms/1000));return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');}
let inspected=null,modelPreview=null,trainingShopOpen=false;
function inspectWeapon(id){
 inspected=id;
 const w=weapons[id],owned=state.me.inventory.includes(id),isMed=id==='med';
 $('shopPrice').textContent=state.training?'無料':(isMed?medPrice:w.price)+' C';
 for(const item of $('shopList').children)item.setAttribute('aria-pressed',String(item.dataset.weapon===id));
 $('shopName').textContent=isMed?'回復 ×1':id;
 $('shopStats').textContent=isMed
   ?'体力・シールド 最大70回復 · 使用に5秒'
   :w.family==='melee'?w.label+' · '+w.damage+' ダメージ · 通常射程 '+w.range+' m · 特殊 '+w.specialDamage+' · '+w.cooldown/1000+'秒'+(w.doubleJump?' · 二段ジャンプ':'')
   :[w.damage+(w.pellets>1?' × '+w.pellets:'')+' ダメージ',w.magazine+'発',Math.round(60000/w.interval)+' 発/分',(w.reload/1000).toFixed(2)+'秒 装填',w.speed+' m/s 弾速',w.range+' m 射程'].join('　·　');
 $('shopBuy').textContent=state.training?'無料で装備':owned?'購入済み':isMed?'回復を購入':'購入してバッグへ';
 $('shopBuy').disabled=state.training?Boolean(state.me.heal):isMed?state.me.meds>=3||state.me.cash<medPrice:owned||state.me.cash<w.price;
 renderPreview(w);
}
function renderPreview(w){
 const host=$('shopPreview');
 host.hidden=!w;
 if(!w||modelPreview?.id===w.id)return;
 if(!modelPreview){
   try{
     const graphics=new T.WebGLRenderer({antialias:true,alpha:true});
     const scene=new T.Scene(),camera=new T.PerspectiveCamera(33,1.65,.01,10);
     const light=new T.DirectionalLight(0xffedd6,3.8);light.position.set(1,2,2);
     scene.add(new T.HemisphereLight(0xdcecff,0x565a5d,2.1),light);
     graphics.setSize(330,200,false);graphics.toneMapping=T.ACESFilmicToneMapping;
     host.append(graphics.domElement);
     modelPreview={graphics,scene,camera};
   }catch{host.hidden=true;return;}
 }
 const {graphics,scene,camera}=modelPreview;
 if(modelPreview.model)disposeGear(modelPreview.model);
 const group=new T.Group();
 function fit(){
   if(modelPreview.model!==group)return;
   asset.root.position.set(0,0,0);group.rotation.y=0;
   const bounds=new T.Box3().setFromObject(asset.root),size=bounds.getSize(new T.Vector3()).length();
   asset.root.position.sub(bounds.getCenter(new T.Vector3()));group.rotation.y=.25;
   const distance=Math.max(.35,size*1.78);
   camera.position.set(distance*.82,distance*.48,distance*.51);camera.lookAt(0,0,0);
   graphics.render(scene,camera);
 }
 const asset=weaponModel(w,fit);
 group.add(asset.root);scene.add(group);
 Object.assign(modelPreview,{id:w.id,model:group});fit();
}
$('shopBuy').onclick=()=>{
 if(!inspected)return;
 if(state.training){
   socket.emit('fpsEquip',{weapon:inspected,slot:state.me.slot},error=>{
     $('shopError').textContent=error||inspected+' を装備しました';
   });
 }else socket.emit('fpsBuy',{weapon:inspected},error=>{$('shopError').textContent=error||'';});
};
let previewPointer=null;
$('shopPreview').onpointerdown=e=>{
 previewPointer=e.clientX;
 $('shopPreview').setPointerCapture(e.pointerId);
};
$('shopPreview').onpointermove=e=>{
 if(previewPointer===null||!modelPreview?.model)return;
 modelPreview.model.rotation.y+=(e.clientX-previewPointer)*.018;previewPointer=e.clientX;
 modelPreview.graphics.render(modelPreview.scene,modelPreview.camera);
};
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('shopPreview').addEventListener(type,()=>{previewPointer=null;});
function renderShop(){
 const key=JSON.stringify([shopTab,state.training,state.me.cash,state.me.meds,state.me.inventory]);
 if(key===shopKey)return;
 shopKey=key;const items=shopTab==='med'?[{id:'med',price:medPrice}]:Object.values(weapons).filter(w=>w.family===shopTab);
 $('shopList').replaceChildren(...items.map(w=>{
   const el=document.createElement('button'),title=document.createElement('span'),price=document.createElement('strong');
   el.dataset.weapon=w.id;
   title.textContent=w.id==='med'?'回復 ×1':w.id;
   price.className='item-price';price.textContent=state.training?'無料':w.price+' C';
   el.append(title,price);el.onclick=()=>inspectWeapon(w.id);return el;
 }));
 inspectWeapon(items.some(w=>w.id===inspected)?inspected:items[0].id);
}
for(const {family,label} of [...groups,{family:'med',label:'回復'}]){
 const btn=document.createElement('button');btn.textContent=label;
 btn.dataset.family=family;
 btn.onclick=()=>{shopTab=family;renderShop();for(const b of $('shopTabs').children)b.classList.toggle('selected',b===btn);};
 if(family===shopTab)btn.classList.add('selected');$('shopTabs').append(btn);
}
const tacticalMap=$('tacticalMap'),mapCache=new Map(),backpack=$('backpack');
const bagFamily=$('bagFamily');
bagFamily.add(new Option('すべて',''));
for(const {family,label} of groups)bagFamily.add(new Option(label,family));
bagFamily.onchange=()=>renderBackpack();
let bagKey='';
function renderBackpack(){
 if(!state||!backpack.open)return;
 const {slots,inventory}=state.me;
 const key=JSON.stringify([slots,inventory,bagFamily.value]);
 if(key===bagKey)return;
 bagKey=key;
 const equip=$('equipSlot'),index=equip.options.length?Number(equip.value):0;
 equip.replaceChildren(...slots.map((id,i)=>new Option(['メイン','サブ','予備'][i]+'　'+(id||'空き'),String(i))));
 equip.value=String(index);
 discardWeaponThumbnails($('bagWeapons'));
 $('bagWeapons').replaceChildren(...inventory.filter(id=>!bagFamily.value||weapons[id].family===bagFamily.value).map(id=>{
   const button=document.createElement('button'),title=document.createElement('strong'),meta=document.createElement('small');
   const worn=slots.indexOf(id),w=weapons[id];
   title.textContent=id;
   meta.textContent=(groups.find(g=>g.family===w.family)?.label||'')+' · '+w.damage+' DMG'+(worn>=0?' · '+['メイン','サブ','予備'][worn]:'');
   button.classList.toggle('equipped',worn>=0);
   button.append(weaponThumbnail(id),title,meta);
   button.onclick=()=>socket.emit('fpsEquip',{weapon:id,slot:Number(equip.value)},error=>{
     $('bagError').textContent=error||id+' を装備しました';
   });
   return button;
 }));
}
function toggleBag(){
 if(backpack.open){backpack.close();return;}
 if(!me?.hp||state.me.spectator||state.phase==='result')return;
 aim=fire=false;keys.clear();document.exitPointerLock?.();bagKey='';$('equipSlot').replaceChildren();
 $('bagError').textContent='';backpack.showModal();renderBackpack();
}
$('bagOpen').onclick=toggleBag;$('bagClose').onclick=toggleBag;$('shopBag').onclick=toggleBag;

let watchedId=null,watchModel=null,watchWeapon=null;
const watchedMount=new T.Group();camera.add(watchedMount);
function watchable(){
 const living=state?.players.filter(p=>p.id!==me.id&&p.hp)||[];
 const allies=living.filter(p=>p.team===me.team);
 return state?.me.spectator?living:allies.length?allies:state?.duel?living:[];
}
function cycleWatch(step){
 const pool=watchable();
 if(!pool.length)return;
 const index=pool.findIndex(p=>p.id===watchedId);
 watchedId=pool[((index<0?0:index)+step+pool.length)%pool.length].id;
}
$('watchPrev').onclick=()=>cycleWatch(-1);$('watchNext').onclick=()=>cycleWatch(1);
function spectatorView(){
 const pool=watchable(),target=pool.find(p=>p.id===watchedId)||pool[0];
 const show=state.phase==='fight'||state.me.spectator;
 $('spectatorControls').hidden=!show;
 $('watchName').textContent=target?'観戦中　'+target.name:'観戦できるプレイヤーを待っています';
 $('watchPrev').disabled=$('watchNext').disabled=pool.length<2;
 if(!target){watchedMount.visible=false;return;}
 watchedId=target.id;
 const actor=actors.get(target.id);
 const tracking=actor?.root.position||target;
 camera.position.set(tracking.x,tracking.y+(target.crouch||target.slide?1.04:1.59),tracking.z);
 camera.rotation.set(target.pitch||0,target.yaw,0,'YXZ');
 const weapon=weapons[target.weapon];
 if(weapon?.id!==watchWeapon){
   watchModel?.root.traverse(node=>node.geometry?.dispose());
   watchModel?.root.removeFromParent();
   watchWeapon=weapon?.id;watchModel=weapon?weaponModel(weapon):null;
   if(watchModel){watchModel.flash.visible=false;watchedMount.add(watchModel.root);}
 }
 watchedMount.visible=Boolean(weapon&&!target.healing);
 const aiming=target.aim&&watchedMount.visible;
 if(watchModel)watchedMount.position.set(aiming?0:.205,aiming?-watchModel.opticY:-.232,aiming&&watchModel.magnified?-.18:-.50);
 camera.fov=aiming?(weapon.magnified?28:58):73;camera.updateProjectionMatrix();
}
function revealingEnemy(){
 return state?.phase==='fight'&&me?.hp>0&&state.me.revealUntil>Date.now()+clockOffset;
}
function drawMap(canvas,large){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 const scale=Math.min(w*.91/(arenaBounds.x*2),h*.90/(arenaBounds.z*2));
 const x=n=>w/2+n*scale,z=n=>h/2+n*scale;
 const key=arena.id+':'+w+':'+h+':'+large;
 if(!mapCache.has(key)){
   const background=document.createElement('canvas');background.width=w;background.height=h;
   const base=background.getContext('2d');
   base.fillStyle='#182c3a';base.fillRect(0,0,w,h);
   base.fillStyle='#64859a';base.fillRect(x(-arenaBounds.x),z(-arenaBounds.z),arenaBounds.x*2*scale,arenaBounds.z*2*scale);
   base.fillStyle='#1e3348';
   for(const q of arena.solids){
     if(q.base>2||q.h<.65)continue;
     base.fillRect(x(q.x-q.w/2),z(q.z-q.d/2),q.w*scale,q.d*scale);
   }
   base.strokeStyle='#a6c9db';base.lineWidth=large?2:.75;
   for(const q of arena.terrain.filter(q=>q.y>1.5&&!q.axis))
     base.strokeRect(x(q.x-q.w/2),z(q.z-q.d/2),q.w*scale,q.d*scale);
   if(large){
     base.font='700 16px system-ui';base.textAlign='center';base.textBaseline='middle';
     for(const [name,px,pz] of arena.zones){
       const size=base.measureText(name).width;
       base.fillStyle='#162735ed';base.fillRect(x(px)-size/2-6,z(pz)-12,size+12,24);
       base.fillStyle='#f2f9ff';base.fillText(name,x(px),z(pz));
     }
   }
   mapCache.set(key,background);
 }
 c.drawImage(mapCache.get(key),0,0);
 c.strokeStyle='#e8c37e';c.setLineDash([2,3]);
 if(['warmup','buy'].includes(state.phase)){c.beginPath();for(const offset of [-arenaBounds.staging,arenaBounds.staging]){c.moveTo(x(offset),z(-arenaBounds.z));c.lineTo(x(offset),z(arenaBounds.z));}c.stroke();}c.setLineDash([]);
 const reveal=revealingEnemy();
 for(const p of state.players){
   if(!p.hp||p.team!==me.team&&!reveal)continue;
   c.fillStyle=p.id===me.id?'#fff5cb':p.team===me.team?'#7cd3ee':'#ff787e';
   c.beginPath();c.arc(x(p.x),z(p.z),(large?2:1)*(p.id===me.id?3.5:2.4),0,Math.PI*2);c.fill();
 }
}
function radar(){
 drawMap($('minimap'),false);
 if(tacticalMap.open){$('tacticalName').textContent=arena.name;drawMap($('tacticalCanvas'),true);}
}
function toggleMap(){
 if(tacticalMap.open){tacticalMap.close();return;}
 if(!arena||!state||!$('shop').hidden||state.phase==='result')return;
 aim=fire=false;keys.clear();document.exitPointerLock?.();
 tacticalMap.showModal();radar();
}
$('map').onclick=toggleMap;$('closeMap').onclick=toggleMap;

let dismissRelocation=false,lastRelocation=0;
function confirmRelocation(){
 if(!state?.me.canRelocate)return;
 dismissRelocation=true;$('relocatePrompt').hidden=true;socket.emit('fpsRelocate');
}
$('relocateYes').onclick=confirmRelocation;
$('relocateNo').onclick=()=>{dismissRelocation=true;$('relocatePrompt').hidden=true;};
function hud(){
 if(!state||!me)return;
 const now=Date.now()+clockOffset,remaining=timer(state.until-now);
 const waiting=state.phase==='warmup';
 $('loadingScreen').hidden=state.phase!=='connect';
 $('warmupClock').hidden=!waiting;
 if(waiting)$('warmupSeconds').textContent=Math.max(0,Math.ceil((state.until-now)/1000));
 if(!state.me.canRelocate)dismissRelocation=false;
 $('relocatePrompt').hidden=!state.me.canRelocate||dismissRelocation||tacticalMap.open;
 $('clock').textContent=state.training?'訓練':waiting?'2:00':remaining;
 $('scoreA').textContent=state.score.A;
 $('scoreB').textContent=state.score.B;
 $('roundKills').textContent=state.round?'キル '+state.kills.A+' – '+state.kills.B:'';
 const board=state.players.map(p=>({...p,revive:!p.hp&&p.respawn?Math.max(0,Math.ceil((p.respawn-now)/1000)):0}));
 const boardKey=JSON.stringify(board.map(p=>[p.id,p.name,p.team,p.suit,Boolean(p.hp),p.revive]));
 if(boardKey!==displayKey){
   displayKey=boardKey;
   for(const side of ['A','B'])$('team'+side).replaceChildren(...board.filter(p=>p.team===side).map(p=>{
     const card=document.createElement('div'),portrait=document.createElement('div'),image=document.createElement('img'),name=document.createElement('small');
     card.className='team-card';card.classList.toggle('dead',!p.hp);
     card.title=p.name+' · '+(p.hp?'生存':p.revive?'復活まで '+p.revive+'秒':'ダウン');
     card.setAttribute('aria-label',card.title);
     portrait.className='portrait';
     const id=suitIndex(p.suit),suit=suits[id];
     image.src=suit.variant?'/portraits/'+id+'.png':'/avatar-assets/'+(suit.asset||'original-'+id)+'.png';
     image.onerror=()=>{image.onerror=null;image.src='/avatar-assets/original-0.png';};
     image.alt='';
     portrait.append(image);
     if(!p.hp){
       const timer=document.createElement('span');timer.className='respawn';timer.textContent=p.revive||'–';portrait.append(timer);
     }
     name.textContent=p.name;card.append(portrait,name);
     return card;
   }));
 }
 $('mapName').textContent=arena.name;
 $('status').textContent=state.phase==='connect'?'メンバーの接続を待っています':state.phase==='buy'?'バリア解除まで '+remaining:(['result','warmup'].includes(state.phase)||state.me.spectator)?'':!me.hp?'復活まで '+timer(me.respawn-now):'';
 $('overShield').textContent=me.overShield;$('overShieldBar').value=me.overShield;
 $('hp').textContent=me.hp;$('hpBar').value=me.hp;$('shield').textContent=me.shield;$('shieldBar').value=me.shield;$('cash').textContent=state.me.cash+' C';
 $('med').textContent=state.me.heal?'回復中 '+Math.max(0,(state.me.heal-now)/1000).toFixed(1)+'秒':performance.now()<healNoticeUntil?healNotice:'Q　回復 ×'+state.me.meds;
 $('med').disabled=!me.hp||state.phase!=='fight'||Boolean(state.me.heal);
 const gear=state.me.gadget;
 const gadgetWait=Math.max(0,Math.ceil((state.me.gadgetUntil-now)/1000));
 $('gearHud').hidden=state.me.spectator||!me.hp;
 gearChoice.value=gear;gearChoice.disabled=!state.training&&!['warmup','buy'].includes(state.phase);
 $('gadgetArm').textContent=gearArmed?'E　解除':'E　装備';
 $('gadgetArm').disabled=!!gadgetWait||!canFire();
 $('gearState').textContent=gadgetWait?gadgetWait+'秒':gearArmed?gadgets[gear].description:'使用可能';
 $('ammo').textContent=heldMelee()?(me.disarmed?'使用不可 '+Math.max(0,Math.ceil((state.me.disarmedUntil-now)/1000))+'秒':guarding?'反射構え':state.me.specialUntil>now?'特殊 '+Math.ceil((state.me.specialUntil-now)/1000)+'秒':'近接攻撃'):state.me.reload?'装填中':(state.me.ammo[held]??0)+' / ∞';
 const slots=JSON.stringify([state.me.slots,state.me.slot,Boolean(state.me.heal)]);
 if(slots!==slotKey){
   slotKey=slots;discardWeaponThumbnails($('slots'));$('slots').replaceChildren(...state.me.slots.map((id,i)=>{
     const btn=document.createElement('button'),label=document.createElement('span'),number=document.createElement('kbd');
     label.textContent=id||'空き';number.textContent=i+1;
     btn.append(number,weaponThumbnail(id),label);btn.disabled=!id||Boolean(state.me.heal);
     btn.classList.toggle('selected',i===state.me.slot);btn.onclick=()=>weaponAction('fpsSwitch',i);return btn;
   }));
 }
 const show=Boolean(me.hp>0&&!state.me.spectator&&(state.training?trainingShopOpen:state.phase==='buy'&&!state.me.shopClosed));
 $('trainingShop').hidden=!state.training||!me.hp||show;
 $('shopTitle').textContent=state.training?'訓練装備':'ラウンド間ショップ';
 $('shopTabs').querySelector('[data-family="med"]').hidden=state.training;
 $('bagOpen').hidden=$('med').hidden=state.me.spectator;
 $('bagOpen').disabled=!me.hp||show;
 $('health').hidden=$('loadout').hidden=state.me.spectator;
 $('mobile').hidden=!matchMedia('(pointer:coarse)').matches||state.me.spectator;
 if(backpack.open&&(!me.hp||state.phase==='result'))backpack.close();
 renderBackpack();
 if(show&&$('shop').hidden)document.exitPointerLock?.();
 $('shop').hidden=!show;$('shopClock').textContent=state.training?'全武器無料':remaining+'  ·  '+state.me.cash+' C';
 $('crosshair').hidden=!canFire()||!$('scope').hidden;
 if(show)renderShop();
 radar();
}
function updateActors(dt){
 const online=new Set();
 for(const other of state.players){
   if(other.id===me.id||!other.hp)continue;
   online.add(other.id);
   let actor=actors.get(other.id);
   if(!actor){
     const root=new T.Group();root.position.set(other.x,other.y,other.z);scene.add(root);const tag=document.createElement('span');tag.className='player-tag';tag.hidden=true;
     $('nameTags').append(tag);actor={root,tag};actors.set(other.id,actor);
     const suit=suits[suitIndex(other.suit)],model=originalSuitModel(suit,other.team==='A'?0x4285ad:0xbc7160);
     root.add(model);model.scale.setScalar(.80);
     actor.wing=wing();actor.wing.position.set(0,2.25,0);root.add(actor.wing);
     if(other.target){
       const marker=new T.Group();
       for(const [r,color] of [[.245,0xf2f9fa],[.175,0xe96936],[.095,0xfcf2bb]]){
         const disk=new T.Mesh(new T.CircleGeometry(r,20),new T.MeshBasicMaterial({color,side:T.DoubleSide}));
         disk.position.z=.29+(.25-r)*.05;marker.add(disk);
       }
       marker.position.y=1.08;root.add(marker);
     }
     actor.model={frame:model,...createRig(model)};
     actor.limbs=Array.from({length:2},()=>Object.fromEntries(['leg','knee','ankle','arm','elbow'].map(key=>[key,new T.Object3D()])));
     actor.phase=0;actor.pace=0;actor.crouch=0;actor.slide=0;actor.air=0;
     actor.mount=new T.Group();root.add(actor.mount);
     if(suit.asset)loadAvatar(suit.asset).then(loaded=>{
       if(!root.parent)return;
       model.visible=false;loaded.frame.scale.setScalar(.80);root.add(loaded.frame);
       actor.model=loaded;
     }).catch(()=>{});

   }
   if(actor.tag.textContent!==other.name)actor.tag.textContent=other.name;
   actor.friendly=other.team===me.team;
   actor.wing.visible=other.gliding;
   actor.wing.scale.x=T.MathUtils.lerp(actor.wing.scale.x,other.gliding?.86:.06,1-Math.exp(-dt*8));
   actor.root.visible=!(other.id===watchedId&&!me.hp);
   actor.spawnTagUntil=other.spawnTagUntil;
   actor.tag.classList.toggle('enemy',!actor.friendly);
   const dx=other.x-actor.root.position.x,dz=other.z-actor.root.position.z;
   const rawVelocity=Math.min(7,Math.hypot(dx,dz)*14);
   const backward=dx*Math.sin(other.yaw)+dz*Math.cos(other.yaw)>.05;
   const smoothing=1-Math.exp(-dt*14);
   actor.pace=T.MathUtils.lerp(actor.pace,rawVelocity,smoothing);
   actor.root.position.lerp(remote.set(other.x,other.y,other.z),smoothing);
   actor.root.rotation.y+=Math.atan2(Math.sin(other.yaw+Math.PI-actor.root.rotation.y),Math.cos(other.yaw+Math.PI-actor.root.rotation.y))*smoothing;
   actor.crouch=T.MathUtils.lerp(actor.crouch,Number(Boolean(other.crouch)),smoothing);
   actor.slide=T.MathUtils.lerp(actor.slide,Number(Boolean(other.slide)),smoothing);
   actor.air=T.MathUtils.lerp(actor.air,Number(Boolean(other.airborne)),smoothing);
   const {crouch,slide,air}=actor,weight=Math.min(1,actor.pace/3.8)*(1-slide)*(1-air);
   const weapon=weapons[other.weapon];
   if(other.weapon!==actor.weapon){
     if(actor.gun)disposeGear(actor.gun.root);
     actor.weapon=other.weapon;actor.gun=weapon?weaponModel(weapon):null;
     if(actor.gun){actor.gun.flash.visible=false;actor.mount.add(actor.gun.root);}
   }
   const clip=actor.pace>4.9&&!backward?motion.run:motion.walk;
   actor.phase=(actor.phase+dt*weight*(backward?-1:1)/clip.seconds+1)%1;
   const frames=clip.frames;
   const frame=actor.phase*(frames.length-1),left=Math.floor(frame);
   for(let i=0;i<2;i++){
     const {leg,knee,ankle,arm,elbow}=actor.limbs[i],angle=j=>T.MathUtils.lerp(frames[left][j],frames[Math.min(left+1,frames.length-1)][j],frame-left)*weight;
     leg.rotation.x=angle(i*6)-crouch*.94-slide*(i===1?1.16:.93)-air*(i===1?.93:.16);
     knee.rotation.x=Math.abs(angle(i*6+1))+.07+crouch*1.65+slide*(i===1?.29:1.40)+air*(i===1?1.28:.45);
     ankle.rotation.x=angle(i*6+2)-crouch*.48-slide*.15;
     arm.rotation.x=-.38+angle(i*6+3)*.12;arm.rotation.z=i===0?-.37:.31;elbow.rotation.x=-1.02;
     if(other.healing){
       const treatment=Math.sin(performance.now()*.006);
       arm.rotation.x=i===0?-.81:-.55+treatment*.14;
       arm.rotation.z=i===0?-.20:.23;
       elbow.rotation.x=i===0?-1.03:-1.37+treatment*.18;
     }
   }
   const special=Math.max(crouch,air,slide)>.05;
   actor.model.pose(actor.limbs,{phase:actor.phase,weight,sprint:other.sprint?1:0,grounded:!special});
   actor.model.plantFeet(!other.airborne,dt,.23+.27*Math.max(crouch,slide));
   actor.mount.visible=!other.healing&&!other.disarmed;
   if(actor.gun&&!other.healing){
     const pistol=actor.gun.hand,forward=other.aim?.40:.30;
     actor.mount.position.set(-.11,1.20+actor.model.frame.position.y-slide*.21,forward);
     actor.mount.rotation.set(other.aim?0:-.12,Math.PI,other.aim?0:.10,'YXZ');
     if(weapon.family==='melee'){
       const pose=meleePose(weapon.id,performance.now()-(actor.swingAt??-1000),actor.specialSwing,Number(other.guarding)*limit((performance.now()-(actor.reflectedAt??-1000))/270,0,1),0,actor.swingCombo);
       actor.mount.position.set(-pose[0]*.68,1.51+pose[1]+actor.model.frame.position.y-slide*.20,-pose[2]*.75);
       actor.mount.rotation.set(pose[3],Math.PI+pose[4],pose[5],'YXZ');
       if(weapon.id==='Twin Blades'){
         actor.gun.offhand.position.set(-.245,-.04,.02);
       }
     }
     actor.mount.updateWorldMatrix(true,false);
     actor.model.handsTo([
       actor.mount.localToWorld(remoteGrips[0].set(weapon.id==='Twin Blades'?-.245:-.031,-.079,pistol?-.021:weapon.family==='melee'?-.035:-weapon.length*.54)),
       actor.mount.localToWorld(remoteGrips[1].set(.022,-.089,.016))
     ]);
   }
 }
 for(const [id,a] of actors)if(!online.has(id)){if(a.gun)disposeGear(a.gun.root);disposeGear(a.wing);a.root.removeFromParent();a.tag.remove();actors.delete(id);}
}
function positionNameTags(){
 if(!state||!arena)return;
 const origin=camera.position.toArray();
 const playing=['warmup','buy','fight'].includes(state.phase),reveal=revealingEnemy(),now=Date.now()+clockOffset;
 $('revealCallout').hidden=!reveal;
 if(reveal)$('revealCallout').textContent='敵の位置　'+Math.max(0,(state.me.revealUntil-Date.now()-clockOffset)/1000).toFixed(1)+'秒';
 for(const actor of actors.values()){
   if(actor.model.head)actor.model.head.getWorldPosition(tagPoint);
   else tagPoint.copy(actor.root.position).setY(actor.root.position.y+actor.model.frame.position.y+1.61);
   tagPoint.y+=.30;
   tagRay.subVectors(tagPoint,camera.position);
   const distance=tagRay.length();
   const tracked=actor.spawnTagUntil>now||reveal&&!actor.friendly;actor.tag.classList.toggle('revealed',tracked);
   if(!actor.root.visible||!playing||(!actor.friendly&&!tracked&&(!me.hp||distance>4||distance<.01||
     obstacle(arena,origin,tagRay.divideScalar(distance).toArray())<distance-.08))){
     actor.tag.hidden=true;continue;
   }
   tagPoint.project(camera);
   actor.tag.hidden=tagPoint.z< -1||tagPoint.z>1||Math.abs(tagPoint.x)>.97||Math.abs(tagPoint.y)>.93;
   if(!actor.tag.hidden){
     actor.tag.style.left=(tagPoint.x*.5+.5)*100+'%';
     actor.tag.style.top=(.5-tagPoint.y*.5)*100+'%';
   }
 }
}

function fireNow(now=performance.now()){
 if(!canFire()||!held||now<nextFire||state.me.reload||state.me.heal)return;
 if(heldMelee()){
   if(me.disarmed||guarding)return;
   nextFire=now+weapons[held].interval;swingAt=now;specialSwing=false;
   socket.emit('fpsFire',{aim:false,yaw,pitch});return;
 }
 if(!state.me.ammo[held]){weaponAction('fpsReload');return;}
 nextFire=now+weapons[held].interval;
 gun?.muzzle.getWorldPosition(lastMuzzle);
 socket.emit('fpsFire',{aim,yaw:yaw+recoilSide*.038,pitch:pitch+cameraRise});
 const impulse=weapons[held].recoil*(aim?.68:1);
 recoilVelocity+=impulse*23;
 cameraPeak=Math.min(.115,cameraPeak+impulse*.069);
 cameraSettle=Math.min(.08,cameraSettle+impulse*.009);
 recoilSideVelocity+=impulse*(++fireCount%2?4:-3.2)*(.72+(weapons[held].variant%5)*.16);
 flashUntil=now+55;
}
function finish(){
 if(ended)return;ended=true;socket.disconnect();document.exitPointerLock?.();
 if(parent!==window)parent.postMessage({type:'fps-return'},location.origin);else location.href='/';
}
$('exit').onclick=finish;$('med').onclick=()=>useMed();
$('trainingShop').onclick=()=>{
 if(!state?.training||!me?.hp)return;
 trainingShopOpen=true;aim=fire=false;keys.clear();gearArmed=false;gearCharge=0;
 if(guarding){guarding=false;socket.emit('fpsGuard',{down:false});}
 $('shopError').textContent='';hud();
};
$('shopClose').onclick=()=>{
 if(state?.training){trainingShopOpen=false;hud();}
 else {$('shop').hidden=true;socket.emit('fpsShopClose');}
};
socket.on('connect',()=>{
 readySent=false;
 if(!auth.match){$('loadingStatus').textContent='ロビーでFPSを選んで準備OK';return;}
 socket.emit('fpsJoin',auth,error=>{if(error){$('status').textContent=error;$('loadingStatus').textContent=error;}});
});
socket.on('fpsEnd',finish);
socket.on('fpsState',next=>{
 state=next;me=own();if(!me)return;
 renderResult(state);
 if(state.me.heal){
   aim=false;fire=false;gearArmed=false;gearCharge=0;guarding=false;voltaCharge=0;
   document.querySelector('[data-action="aim"]').setAttribute('aria-pressed','false');
 }
 if(sleeveSuit!==me.suit){sleeveSuit=me.suit;right.fabric.color.setHex(suits[suitIndex(me.suit)].shell).lerp(new T.Color(0x263039),.64);left.fabric.color.copy(right.fabric.color);}
 clockOffset=next.now-Date.now();
 if(arena?.id!==next.map){
   arena=arenaFor(next.map);buildArena(arena);
   $('loadingMap').textContent=arena.name;
   drawMap($('loadingPlan'),true);
 }
 if(!view||lastRelocation!==next.me.relocatedAt||Math.hypot(me.x-view.x,me.z-view.z)>9||me.hp>0&&!lastHealth){
   lastRelocation=next.me.relocatedAt;
   recoil=recoilVelocity=recoilSide=recoilSideVelocity=cameraRise=cameraPeak=cameraSettle=0;
   view={x:me.x,y:me.y,z:me.z,vy:0,height:me.crouch?1.04:1.59,team:me.team,crouch:me.crouch};yaw=me.yaw;pitch=0;
 }
 lastHealth=me.hp;
 setWeapon(state.me.slots[state.me.slot]);
 if(state.me.reload&&state.me.reload!==reloadStarted){reloadStarted=state.me.reload;reloadSoundStage=0;if(gun?.pump)sound('rack',.16);}
 if(state.phase!==lastRound){lastRound=state.phase;$('shopError').textContent='';if(state.phase==='result'){document.exitPointerLock?.();if(tacticalMap.open)tacticalMap.close();}}
 if(performance.now()>hudAt){hudAt=performance.now()+90;hud();}
});
socket.on('fpsShot',event=>{
 const w=weapons[event.weapon];
 if(w.family!=='melee'){if(event.id!==me?.id)sound('shot',.30,event.origin);else sound('shot',.32);}
 for(const trace of event.traces){
   const start=new T.Vector3(...event.origin),direction=new T.Vector3(...trace.vector);
   const bullet=new T.Mesh(bulletGeometry,bulletMaterial);
   bullet.position.copy(start);bullet.scale.set(1,1,3.3);bullet.quaternion.setFromUnitVectors(axis.set(0,0,1),direction);
   const visualMuzzle=w.family==='melee'?null:event.id===me?.id?lastMuzzle:actors.get(event.id)?.gun?.muzzle.getWorldPosition(tmp);
   const offset=visualMuzzle?visualMuzzle.clone().sub(start).clampLength(0,.65):new T.Vector3();
   const smoke=smokeRibbon();
   scene.add(bullet,smoke);
   shots.push({smoke,bullet,offset,start:performance.now(),trace,origin:start,direction,speed:trace.speed??w.speed});
 }
});
socket.on('fpsBulletStop',({id,distance})=>{
 const shot=shots.find(s=>s.trace.id===id);
 if(shot)shot.trace.length=Math.min(shot.trace.length,distance);
});
socket.on('fpsDeath',event=>{
 if(!arena)return;
 const actor=actors.get(event.id);
 let root;
 if(actor){
   root=actor.root;
   if(actor.gun)disposeGear(actor.gun.root);
   disposeGear(actor.wing);actor.tag.remove();actors.delete(event.id);
 }else{
   const suit=suits[suitIndex(event.suit)];
   root=new T.Group();const model=originalSuitModel(suit,event.team==='A'?0x4285ad:0xbc7160);
   model.scale.setScalar(.80);root.add(model);scene.add(root);
 }
 root.visible=true;root.position.set(...event.point);root.rotation.set(0,event.yaw+Math.PI,0);
 deaths.add(root,event,arena);
});
socket.on('fpsImpact',()=>{$('impact').style.opacity='1';setTimeout(()=>{$('impact').style.opacity='0';},90);});
socket.on('fpsElimination',({player,defeated})=>{
 const feed=$('eliminations'),notice=document.createElement('p');
 notice.className=defeated?'defeated':'eliminated';
 const name=document.createElement('strong');name.textContent=player;
 notice.append(name,defeated?' に撃破された':' を撃破した');
 if(feed.childElementCount>=3)feed.firstElementChild.remove();
 feed.append(notice);
 setTimeout(()=>notice.remove(),4200);
});
socket.on('fpsHit',({point,damage,shieldDamage=0,healthDamage=damage})=>{
 const el=document.createElement('span');el.className='hit';
 for(const [value,kind] of [[shieldDamage,'shield'],[healthDamage,'health']]){
   if(!value)continue;
   const amount=document.createElement('span');amount.className='hit-'+kind;amount.textContent=value;el.append(amount);
 }
 if(!el.childElementCount)return;
 markersRoot.append(el);markers.push({el,point,start:performance.now()});
});
document.addEventListener('pointerdown',unlockSound,{once:true,capture:true});
document.addEventListener('keydown',unlockSound,{once:true,capture:true});
document.addEventListener('keydown',e=>{
 if(e.code==='Tab'&&!e.repeat&&me?.hp&&!state.me.spectator&&(backpack.open||
    (state.phase==='fight'&&$('shop').hidden&&!tacticalMap.open))){
   e.preventDefault();toggleBag();return;
 }
 if(backpack.open)return;
 if(!me?.hp&&e.code==='ArrowLeft'){cycleWatch(-1);return;}
 if(!me?.hp&&e.code==='ArrowRight'){cycleWatch(1);return;}
 if(e.code==='KeyP'&&!e.repeat){confirmRelocation();return;}
 if(e.code==='KeyM'&&!e.repeat){toggleMap();return;}
 if(tacticalMap.open)return;
 if(e.target instanceof HTMLSelectElement)return;
 keys.add(e.code);if(e.repeat)return;
 if(e.code==='Space'){e.preventDefault();socket.emit('fpsJump');if(view&&canFire()&&!me.gliding&&!me.airborne&&Math.abs(view.y-me.y)<.15&&!view.vy)view.vy=jumpVelocity;}
 if(e.code==='KeyF')changeStance();
 if(e.code==='KeyE')armGear();
 if(e.code==='KeyR')meleeOrReload();
 if(e.code==='KeyQ'&&!e.repeat)useMed();
 if(/^Digit[123]$/.test(e.code))weaponAction('fpsSwitch',Number(e.code.at(-1))-1);
});
document.addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==surface||!$('shop').hidden)return;
 yaw-=e.movementX*.0022*(aim?.58:1);pitch=limit(pitch-e.movementY*.0022,-1.48,1.48);
});
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||!$('shop').hidden||e.target.closest('button, #stick, select'))return;
 e.preventDefault();unlockSound();
 if(lookTouch===null){lookTouch=e.pointerId;lookPoint={x:e.clientX,y:e.clientY};surface.setPointerCapture(e.pointerId);}
});
surface.addEventListener('mousedown',e=>{
 if(e.sourceCapabilities?.firesTouchEvents)return;
 unlockSound();
 if(document.pointerLockElement!==surface){surface.requestPointerLock?.();return;}
 if(e.button===2){e.preventDefault();if(heldMelee())guard(true);else if(canFire()&&!gearArmed)aim=true;}
 if(e.button===0)shootDown();
});
document.addEventListener('mouseup',e=>{if(e.button===0)shootUp();if(e.button===2){if(guarding)guard(false);aim=false;}});
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement){keys.clear();aim=fire=false;shootUp(true);if(guarding){guarding=false;socket.emit('fpsGuard',{down:false});}}});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('selectstart',e=>e.preventDefault());
document.addEventListener('dragstart',e=>e.preventDefault());
surface.addEventListener('wheel',e=>{
 if(!state)return;e.preventDefault();
 const slots=state.me.slots;
 for(let step=1;step<=3;step++){
   const i=(state.me.slot+Math.sign(e.deltaY)*step+3)%3;
   if(slots[i]){weaponAction('fpsSwitch',i);break;}
 }
},{passive:false});
document.addEventListener('pointermove',e=>{
 if(lookTouch!==e.pointerId||!lookPoint)return;
 yaw-=(e.clientX-lookPoint.x)*.005;
 pitch=limit(pitch-(e.clientY-lookPoint.y)*.005,-1.48,1.48);
 lookPoint={x:e.clientX,y:e.clientY};
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,e=>{if(e.pointerId===lookTouch){lookTouch=null;lookPoint=null;}});
function pad(e){
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2,f=Math.max(r.width*.38,Math.hypot(x,z));
 movement={x:x/f,z:z/f};stick.firstElementChild.style.transform=`translate(${movement.x*r.width*.30}px,${movement.z*r.width*.30}px)`;
}
stick.onpointerdown=e=>{unlockSound();stickTouch=e.pointerId;stick.setPointerCapture(e.pointerId);pad(e);};
stick.onpointermove=e=>{if(stickTouch===e.pointerId)pad(e);};
for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,e=>{
 if(stickTouch===e.pointerId){stickTouch=null;movement={x:0,z:0};stick.firstElementChild.style.transform='';}
});
$('mobile').hidden=!matchMedia('(pointer:coarse)').matches;
for(const button of $('touchActions').querySelectorAll('button')){
 button.onpointerdown=e=>{
   unlockSound();button.setPointerCapture(e.pointerId);
   const action=button.dataset.action;
   if(action==='shoot')shootDown();
   if((action==='shoot'||action==='aim')&&lookTouch===null){
     lookTouch=e.pointerId;lookPoint={x:e.clientX,y:e.clientY};
   }
   if(action==='aim'&&heldMelee())guard(true);
   else if(action==='aim'&&canFire()&&!gearArmed){aim=!aim;button.setAttribute('aria-pressed',String(aim));}
   if(action==='jump')socket.emit('fpsJump');
   if(action==='stance')changeStance();
   if(action==='reload')meleeOrReload();
   if(action==='sprint'){touchSprint=!touchSprint;button.setAttribute('aria-pressed',String(touchSprint));}
 };
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>{if(button.dataset.action==='shoot')shootUp(type!=='pointerup');if(button.dataset.action==='aim'&&guarding)guard(false);});
}
const handlingMotion={weight:0,side:0,phase:0,carry:0};
let stride=0,mouseVector={x:0,z:0};
function moveIntent(){
 const turn=Math.sin(yaw),forward=Math.cos(yaw);
 const side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'))+movement.x;
 const along=Number(keys.has('KeyS'))-Number(keys.has('KeyW'))+movement.z;
 const scale=Math.max(1,Math.hypot(side,along));
 return {along,x:(side*forward+along*turn)/scale,z:(along*forward-side*turn)/scale};
}
function changeStance(){
 slidePressed=performance.now();
 const {x,z}=moveIntent();
 socket.emit('fpsStance',{x,z});
}
function frame(now){
 requestAnimationFrame(frame);
 bladeTrail.visible=false;
 const dt=Math.min(.05,(now-previous)/1000);previous=now;recoilStep(dt);deaths.update(dt);
 if(state&&me&&arena&&view){
   const {x,z,along}=moveIntent();
   mouseVector={x,z};
   const sprint=Boolean((keys.has('ShiftLeft')||keys.has('ShiftRight')||touchSprint)&&along<-.08&&!aim&&!state.me.heal);
   const lateral=x*Math.cos(yaw)-z*Math.sin(yaw);
   const motionOffset=viewMotion(handlingMotion,along,lateral,sprint,dt);
   const carry=sprintCarry(handlingMotion,sprint&&!heldMelee()&&!fire&&!state.me.reload&&!gearArmed&&!me.gliding&&now>flashUntil,dt);
   if(me.hp>0&&['warmup','buy','fight'].includes(state.phase)){
     $('spectatorControls').hidden=true;watchedMount.visible=false;watchedId=null;
     if(now>nextInput){nextInput=now+33;socket.volatile.emit('fpsInput',{...mouseVector,yaw:yaw+recoilSide*.038,pitch:pitch+cameraRise,aim,sprint});}
     const sliding=me.slide>Date.now()+clockOffset;
     view.crouch=me.crouch;view.slide=sliding;
     const speed=sliding?slideSpeed(me.slide-(Date.now()+clockOffset)):movementSpeed(state.me.heal,me.crouch,sprint,aim);
     const travel=sliding&&me.slideDirection?me.slideDirection:mouseVector;
     move(arena,view,travel.x*speed*dt,travel.z*speed*dt,state.phase!=='fight');heightStep(arena,view,dt);
     const blend=1-Math.exp(-dt*11);
     const syncY=T.MathUtils.lerp(view.y,me.y,blend);
     move(arena,view,(me.x-view.x)*blend,(me.z-view.z)*blend,state.phase!=='fight');
     if(!solidAt(arena,view.x,syncY,view.z,view.crouch||view.slide))view.y=syncY;
     stride+=Math.hypot(mouseVector.x,mouseVector.z)*speed*dt;
     if(stride>1.65){stride%=1.65;if(!sliding)sound('step',.12);}
     let height=(me.crouch||sliding?1.04:1.59)+.09*Math.sin((now-landAt)/28)*Math.max(0,1-(now-landAt)/400);
     if(now-slidePressed<120&&sliding)height+=.09;
     view.height=T.MathUtils.lerp(view.height,height,1-Math.exp(-dt*15));
     camera.position.set(view.x,view.y+view.height,view.z);camera.rotation.set(pitch+cameraRise,yaw+recoilSide*.038,-recoilSide*.035,'YXZ');
   }else{
     spectatorView();
   }
   for(const barrier of barriers)barrier.visible=['warmup','buy'].includes(state.phase);
   const treating=Boolean(me.hp&&state.me.heal&&state.phase==='fight');
   gunMount.visible=Boolean(me.hp&&held&&!gearArmed&&!me.disarmed&&['fight','buy'].includes(state.phase));
   healing.root.visible=treating;
   playerWing.visible=Boolean(me.gliding);
   wingDraw=T.MathUtils.lerp(wingDraw,Number(playerWing.visible),1-Math.exp(-dt*8));
   playerWing.scale.set(Math.max(.08,wingDraw)*.85,.85,.85);
   playerWing.rotation.z=Math.sin(now*.004)*.033;
   const tool=gearArmed&&!treating&&me.hp>0;
   for(const [name,model] of Object.entries(gearModels))model.visible=tool&&name===state.me.gadget;
   if(tool||me.gliding){
     gunMount.visible=true;gunMount.position.set(0,0,0);gunMount.rotation.set(0,0,0);
     left.bundle.visible=right.bundle.visible=true;
     if(gun)gun.root.visible=false;
     muzzle.intensity=0;
     if(tool){
       gearDraw=Math.min(1,gearDraw+dt*5);
       const current=state.me.gadget,model=gearModels[current];
       const charge=gearCharge?limit((now-gearCharge)/850,0,1):0;
       const lift=(1-zoom(gearDraw))*.23;
       model.position.set(.23+charge*.05,-.22-lift,-.45+charge*.05);
       model.rotation.set(.13+charge*.37,current==='grapple'?Math.PI/2:-.36,.22);
       if(current==='glider')model.scale.set(.044,.155,.115);
       else model.scale.setScalar(current==='grapple'?.105:.078);
       poseArm(right,[model.position.x+.035,model.position.y-.067,model.position.z+.072],[.38,-.49,.08],1.39);
       poseArm(left,[-.24,-.26,-.41],[-.39,-.49,.10],.48);
     }else{
       for(const arm of [right,left]){
         const handle=weaponAnchor.set(arm.side*.53,-.81,.14).multiply(playerWing.scale).applyEuler(playerWing.rotation).add(playerWing.position);
         poseArm(arm,handle.toArray(),[arm.side*.44,-.36,-.18],1.49,false,[.28,arm.side*.10,arm.side*.83]);
       }
     }
   }
   updateThrowPreview(now);
   if(treating){
     gun.root.visible=false;muzzle.intensity=0;$('scope').hidden=true;$('crosshair').hidden=true;
     camera.fov+=(73-camera.fov)*(1-Math.exp(-dt*13));camera.updateProjectionMatrix();
     gunMount.position.set(0,0,0);gunMount.rotation.set(0,0,0);
     left.bundle.visible=right.bundle.visible=true;
     healing.pose(limit(1-(state.me.heal-Date.now()-clockOffset)/5000,0,1),now,(wrist,hand)=>{
       poseArm(right,wrist,[.16,-.26,-.29],.35);
       poseArm(left,hand,[-.19,-.31,-.34],.82);
     });
   }else if(gunMount.visible&&!tool&&!me.gliding)animateGun(now,dt,motionOffset,carry);else $('scope').hidden=true;
   if(voltaCharge&&now-voltaCharge>=500){
     voltaCharge=0;
     if(canFire()&&held==='Volta'&&!gearArmed){voltaFlash=now+380;socket.emit('fpsVoltaCharge',{release:true,yaw,pitch});}
     else socket.emit('fpsVoltaCharge',{cancel:true});
   }
   if(fire&&weapons[held]?.auto)fireNow(now);
   updateActors(dt);
 }
 for(let i=shots.length-1;i>=0;i--){
   const s=shots[i],age=(now-s.start)/1000;
   const flight=s.trace.length/s.speed,fade=Math.max(0,age-flight);
   if(fade>=1){
     s.smoke.material.dispose();s.smoke.geometry.dispose();s.smoke.removeFromParent();
     s.bullet.removeFromParent();shots.splice(i,1);continue;
   }
   const distance=Math.min(s.trace.length,age*s.speed);
   s.bullet.position.copy(s.origin).addScaledVector(s.direction,distance).addScaledVector(s.offset,Math.exp(-distance*2));
   s.bullet.visible=age<flight;
   const tail=Math.max(0,distance-Math.min(18,s.speed*.075));
   trailTail.copy(s.origin).addScaledVector(s.direction,tail).addScaledVector(s.offset,Math.exp(-tail*2));
   trailHead.copy(s.bullet.position);
   s.smoke.visible=distance-tail>.035;
   if(s.smoke.visible){
     trailLook.copy(camera.position).sub(trailHead);
     trailSide.crossVectors(s.direction,trailLook);
     if(trailSide.lengthSq()<.00001)trailSide.set(0,1,0);
     trailSide.normalize().multiplyScalar(.031+fade*.048);
     const pos=s.smoke.geometry.attributes.position;
     for(let j=0;j<4;j++){
       const end=j%2?trailHead:trailTail,sign=j<2?1:-1;
       pos.setXYZ(j,end.x+trailSide.x*sign,end.y+trailSide.y*sign+fade*.09,end.z+trailSide.z*sign);
     }
     pos.needsUpdate=true;s.smoke.material.uniforms.fade.value=.26*(1-fade)**2;
   }

 }
 camera.updateMatrixWorld();positionNameTags();
 for(let i=markers.length-1;i>=0;i--){
   const m=markers[i],t=(now-m.start)/1000;
   if(t>.8){m.el.remove();markers.splice(i,1);continue;}
   tmp.set(...m.point);tmp.y+=t*.8;tmp.project(camera);
   m.el.style.left=(tmp.x*.5+.5)*innerWidth+'px';m.el.style.top=(.5-tmp.y*.5)*innerHeight+'px';m.el.style.opacity=1-t/.8;
 }
 animateEffects(now);
 renderer.render(scene,camera);
 if(arena&&state?.phase==='connect'){
   if(texturesLoaded&&!readySent){
     readySent=true;$('loadingStatus').textContent=state.training?'訓練用装備を準備しています':'他のプレイヤーの準備を待っています';
     socket.emit('fpsLoaded');
   }
 }
}
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
requestAnimationFrame(frame);
