import * as T from 'three';
import {GLTFLoader} from './build-lab/vendor/addons/loaders/GLTFLoader.js';
import {clone} from './build-lab/vendor/addons/utils/SkeletonUtils.js';

const fabric=[
 [[/body/i,'#262837','#a3282c',0],[/faceacc/i,'#1e2631','#515761',1],[/head/i,'#d9a27f','#fbc78e',0]],
 [[/winter_ghoul/i,'#76262e','#c4573c',1]],
 [[/cowgirl_suit/i,'#463a42','#ab765e',0],[/cowgirl_body/i,'#6c5060','#b6826c',0],[/head/i,'#bc8472','#e3ab8d',1]],
 [[/hair/i,'#713725','#ae643a',0],[/baseball.*faceacc/i,'#234d72','#e7d9b7',0],[/head/i,'#be987b','#edba92',1],[/body/i,'#344f73','#b6c7d6',0]],
 [[/body2/i,'#b69985','#b58e70',0],[/body1/i,'#333243','#c48270',0],[/head/i,'#e8d9c5','#bd847d',0]],
 [[/blackknight.*body|body.*blackknight/i,'#31343a','#5e6066',0],[/nutcracker|nohair/i,'#272827','#565356',0]],
 [[/body/i,'#355947','#639274',1],[/faceacc/i,'#3c5051','#94958d',1],[/head/i,'#9caba9','#c5bab0',0]],
 [[/body/i,'#292f43','#7d7050',0],[/hair/i,'#292633','#55505e',0],[/faceacc/i,'#303340','#8e7b52',0],[/head/i,'#ae8271','#d4a794',0]],
];
const recolored=new WeakMap();
function fabricMap(texture,base,detail,channel){
 if(!texture?.image)return null;
 let versions=recolored.get(texture);
 if(!versions){versions=new Map();recolored.set(texture,versions);}
 const key=base+detail+channel;
 if(versions.has(key))return versions.get(key);
 const source=texture.image;
 const canvas=document.createElement('canvas');
 const ratio=Math.min(1,1024/Math.max(source.width,source.height));
 canvas.width=Math.max(1,Math.floor(source.width*ratio));canvas.height=Math.max(1,Math.floor(source.height*ratio));
 const ctx=canvas.getContext('2d');ctx.drawImage(source,0,0,canvas.width,canvas.height);
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),bytes=pixels.data;
 const rgb=hex=>[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)),a=rgb(base),b=rgb(detail);
 for(let i=0;i<bytes.length;i+=4){
   const t=bytes[i+channel]/255,textureLight=.83+.17*Math.max(bytes[i],bytes[i+1],bytes[i+2])/255;
   for(let c=0;c<3;c++)bytes[i+c]=Math.round((a[c]+(b[c]-a[c])*t)*textureLight);
 }
 ctx.putImageData(pixels,0,0);
 const result=new T.CanvasTexture(canvas);
 result.colorSpace=T.SRGBColorSpace;result.flipY=texture.flipY;
 result.wrapS=texture.wrapS;result.wrapT=texture.wrapT;result.channel=texture.channel;
 result.offset.copy(texture.offset);result.repeat.copy(texture.repeat);result.rotation=texture.rotation;
 versions.set(key,result);return result;
}
const models=new Map();
const loader=new GLTFLoader();
export async function loadAvatar(asset){
 if(!models.has(asset))models.set(asset,loader.loadAsync('/avatar-assets/'+asset+'.glb').then(value=>value.scene).catch(error=>{models.delete(asset);throw error;}));
 const model=clone(await models.get(asset));
 const frame=new T.Group();frame.add(model);
 const palette=fabric[Number(asset.split('-').at(-1))]||[];
 model.traverse(node=>{
   if(!node.isMesh)return;
   const adjust=material=>{
     if(!material?.isMeshStandardMaterial)return material;
     const style=palette.find(([match])=>match.test(material.name));
     const map=style?fabricMap(material.map,...style.slice(1)):material.map;
     const color=style?(map?0xffffff:Number('0x'+style[1].slice(1))):material.color;
     const result=new T.MeshStandardMaterial({
       name:material.name,map,color,roughness:.72,metalness:.05,side:material.side,
       alphaTest:material.alphaTest,opacity:material.opacity,transparent:material.transparent,
       emissive:style?color:0x000000,emissiveMap:style?map:null,emissiveIntensity:.24,
       normalMap:style?null:material.normalMap,
     });
     return result;
   };
   node.material=Array.isArray(node.material)?node.material.map(adjust):adjust(node.material);
 });
 // These exports face +Z. Scale their height to the base game's avatar size.
 model.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(model,true),centre=bounds.getCenter(new T.Vector3());
 const scale=2.19/Math.max(.1,bounds.max.y-bounds.min.y);
 model.scale.multiplyScalar(scale);
 model.position.sub(new T.Vector3(centre.x,bounds.min.y,centre.z).multiplyScalar(scale));
 return {frame,...createRig(frame)};
}

export function createRig(frame){
 frame.updateMatrixWorld(true);
 const bones=new Map();
 frame.traverse(node=>{if(node.isBone)bones.set(node.name.toLowerCase(),node);if(node.isMesh)node.frustumCulled=false;});
 const origin=new T.Vector3(),childPosition=new T.Vector3();
 const worldRotation=new T.Quaternion(),inverse=new T.Quaternion();
 const joints=[['thigh','calf'],['calf','foot'],['foot','ball'],['upperarm','lowerarm'],['lowerarm','hand']].map(([name,child])=>['l','r'].map(side=>{
   const bone=bones.get(name+'_'+side),tip=bones.get(child+'_'+side);
   if(!bone||!tip)return null;
   bone.getWorldPosition(origin);tip.getWorldPosition(childPosition);
   inverse.copy(bone.getWorldQuaternion(worldRotation)).invert();
   const direction=childPosition.clone().sub(origin).normalize().applyQuaternion(inverse);
   return {bone,rest:bone.quaternion.clone(),direction};
 }));
 const wrist=new T.Vector3(),position=new T.Vector3(),toward=new T.Vector3(),wanted=new T.Vector3();
 const baseRotation=new T.Quaternion(),delta=new T.Quaternion(),parentRotation=new T.Quaternion();
 const frameRotation=new T.Quaternion();
 const target=new T.Vector3(),pitch=new T.Quaternion(),roll=new T.Quaternion();
 const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1);
 const pelvis=bones.get('pelvis');
 const trunk=[pelvis,bones.get('spine_02'),bones.get('spine_03'),bones.get('neck_01')].filter(Boolean);
 const trunkRest=trunk.map(bone=>({bone,rest:bone.quaternion.clone()}));
 const leanRotation=new T.Quaternion(),twistRotation=new T.Quaternion(),axis=new T.Vector3();
 const chestRotation=new T.Quaternion(),hipsRotation=new T.Quaternion();
 const armSide=joints[3].map((joint,i)=>{
   if(!joint)return i===0?-1:1;
   const p=frame.worldToLocal(joint.bone.getWorldPosition(origin));
   const opposite=joints[3][1-i]?.bone;
   return opposite?Math.sign(p.x-frame.worldToLocal(opposite.getWorldPosition(childPosition)).x):Math.sign(p.x);
 });
 function turnBone(bone,x,y,z){
   if(!bone)return;
   bone.getWorldQuaternion(baseRotation);
   leanRotation.setFromAxisAngle(axis.copy(axisZ).applyQuaternion(frameRotation),z);
   pitch.setFromAxisAngle(axis.copy(axisX).applyQuaternion(frameRotation),x);
   twistRotation.setFromAxisAngle(axis.copy(axisY).applyQuaternion(frameRotation),y);
   baseRotation.premultiply(leanRotation.multiply(twistRotation).multiply(pitch));
   bone.parent.getWorldQuaternion(parentRotation).invert();
   bone.quaternion.copy(parentRotation.multiply(baseRotation));
   bone.updateMatrixWorld(true);
 }
 const toes=['l','r'].flatMap(side=>[bones.get('foot_'+side),bones.get('ball_'+side)]).filter(Boolean);
 function lowestFoot(){
   return Math.min(...toes.map(toe=>frame.worldToLocal(toe.getWorldPosition(position)).y));
 }
 const neutralFoot=lowestFoot();
 let floorOffset=0;
 function pose(limbs,{phase=0,weight=0,sprint=0,breathe=0,turn=0,grounded=false}={}){
   frame.getWorldQuaternion(frameRotation);
   for(const row of joints)for(const joint of row)if(joint)joint.bone.quaternion.copy(joint.rest);
   for(const {bone,rest} of trunkRest)bone.quaternion.copy(rest);
   frame.updateMatrixWorld(true);
   const rhythm=Math.sin(phase*Math.PI*2)*weight;
   const shift=Math.cos(phase*Math.PI*2)*weight;
   turnBone(pelvis,0,rhythm*.095,shift*.031);
   turnBone(bones.get('spine_02'),weight*(.035+.085*sprint)+breathe*.021,-rhythm*.135,turn*.065-shift*.050);
   turnBone(bones.get('spine_03'),breathe*.014,-rhythm*.042,-shift*.012);
   turnBone(bones.get('neck_01'),-weight*.028-breathe*.021,rhythm*.036,shift*.016);
   hipsRotation.copy(frameRotation).multiply(twistRotation.setFromAxisAngle(axisY,rhythm*.035));
   chestRotation.copy(frameRotation).multiply(twistRotation.setFromAxisAngle(axisY,-rhythm*.077));
   for(const [i,{leg,knee,ankle,arm,elbow}] of limbs.entries()){
     const stride=grounded?T.MathUtils.clamp(leg.rotation.x,-.54-.20*sprint,.53+.12*sprint):leg.rotation.x;
     const kneeFlex=grounded?T.MathUtils.clamp(knee.rotation.x,.035,.86+.28*sprint):knee.rotation.x;
     const shank=stride+kneeFlex;
     const footAngle=shank+ankle.rotation.x;
     const cuff=armSide[i]*T.MathUtils.clamp(Math.abs(arm.rotation.z),.18,.88);
     const directions=[
       [stride,0,false],
       [shank,0,false],
       [grounded?T.MathUtils.clamp(footAngle,-.24,.31):footAngle,0,true],
       [arm.rotation.x,cuff,false],
       [arm.rotation.x+elbow.rotation.x,cuff*.74,false],
     ];
     for(const [j,[angle,spread,foot]] of directions.entries()){
       const joint=joints[j][i];
       if(!joint)continue;
       const {bone,direction}=joint;
       target.set(0,foot?0:-1,foot?1:0)
         .applyQuaternion(pitch.setFromAxisAngle(axisX,angle))
         .applyQuaternion(roll.setFromAxisAngle(axisZ,spread)).applyQuaternion(j<2?hipsRotation:j===2?frameRotation:chestRotation);
       bone.getWorldQuaternion(baseRotation);toward.copy(direction).applyQuaternion(baseRotation);
       baseRotation.premultiply(delta.setFromUnitVectors(toward,target));
       bone.parent.getWorldQuaternion(parentRotation).invert();
       bone.quaternion.copy(parentRotation.multiply(baseRotation));
       bone.updateMatrixWorld(true);
     }
   }
 }
 function plantFeet(enabled,dt,maxOffset=.20){
   const correction=enabled&&Number.isFinite(neutralFoot)?T.MathUtils.clamp(neutralFoot-lowestFoot(),-maxOffset,maxOffset):0;
   floorOffset=T.MathUtils.lerp(floorOffset,correction,Math.min(1,dt*18));
   frame.position.y=floorOffset;
 }
 function handsTo(grips){
   for(const [i,side] of ['l','r'].entries()){
     const hand=bones.get('hand_'+side),upper=bones.get('upperarm_'+side),lower=bones.get('lowerarm_'+side);
     if(!hand||!upper||!lower)continue;
     const goal=grips[i];
     for(let pass=0;pass<5;pass++)for(const joint of [lower,upper]){
       joint.getWorldPosition(position);hand.getWorldPosition(wrist);
       toward.subVectors(wrist,position);wanted.subVectors(goal,position);
       if(toward.lengthSq()<.00002||wanted.lengthSq()<.00002)continue;
       delta.setFromUnitVectors(toward.normalize(),wanted.normalize());
       joint.getWorldQuaternion(baseRotation).premultiply(delta);
       joint.parent.getWorldQuaternion(parentRotation).invert();
       joint.quaternion.copy(parentRotation.multiply(baseRotation));
       joint.updateMatrixWorld(true);
     }
   }
 }
 return {pose,plantFeet,handsTo,head:bones.get('head')};
}
