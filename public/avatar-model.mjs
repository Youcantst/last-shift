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
 [[/body/i,'#313c56','#cbab5a',0],[/hair/i,'#2e273a','#58506a',0],[/faceacc/i,'#3a4059','#d3b26d',0],[/head/i,'#ae8271','#d4a794',0]],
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
 const worldX=new T.Vector3(1,0,0),worldZ=new T.Vector3(0,0,1);
 const joints=['thigh','calf','foot','upperarm','lowerarm'].map(joint=>['l','r'].map(side=>{
   const bone=bones.get(joint+'_'+side);
   if(!bone)return null;
   const inverse=bone.getWorldQuaternion(new T.Quaternion()).invert();
   return {bone,rest:bone.quaternion.clone(),x:worldX.clone().applyQuaternion(inverse),z:worldZ.clone().applyQuaternion(inverse)};
 }));
 const q=new T.Quaternion(),roll=new T.Quaternion();
 function pose(limbs){
   for(const [i,limb] of limbs.entries()){
     const radians=[limb.leg.rotation.x,limb.knee.rotation.x,limb.ankle.rotation.x,limb.arm.rotation.x,limb.elbow.rotation.x];
     for(const [j,angle] of radians.entries()){
       const joint=joints[j][i];
       if(!joint)continue;
       joint.bone.quaternion.copy(joint.rest).multiply(q.setFromAxisAngle(joint.x,angle));
       if(j===3)joint.bone.quaternion.multiply(roll.setFromAxisAngle(joint.z,limb.arm.rotation.z*.45));
     }
   }
 }
 const wrist=new T.Vector3(),position=new T.Vector3(),toward=new T.Vector3(),wanted=new T.Vector3();
 const baseRotation=new T.Quaternion(),delta=new T.Quaternion(),parentRotation=new T.Quaternion();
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
 return {pose,handsTo,head:bones.get('head')};
}
