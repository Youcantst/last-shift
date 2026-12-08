import * as T from 'three';
import {GLTFLoader} from './build-lab/vendor/addons/loaders/GLTFLoader.js';
import {clone} from './build-lab/vendor/addons/utils/SkeletonUtils.js';

const models=new Map();
const loader=new GLTFLoader();
export async function loadAvatar(asset){
 if(!models.has(asset))models.set(asset,loader.loadAsync('/avatar-assets/'+asset+'.glb').then(value=>value.scene).catch(error=>{models.delete(asset);throw error;}));
 const model=clone(await models.get(asset));
 const frame=new T.Group();frame.add(model);
 model.traverse(node=>{
   if(!node.isMesh)return;
   const adjust=material=>{
     if(!material?.isMeshStandardMaterial)return material;
     const result=material.clone();
     result.metalnessMap=null;result.metalness=Math.min(.18,result.metalness);
     result.roughness=Math.max(.48,result.roughness);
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
 return {frame,pose,head:bones.get('head')};
}
