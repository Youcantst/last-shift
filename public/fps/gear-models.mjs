import * as T from 'three';
import {GLTFLoader} from '../build-lab/vendor/addons/loaders/GLTFLoader.js';

const loader=new GLTFLoader(),assets=new Map();
const meleeSpecs={
 'Twin Blades':['twin',.24,-.53],Crescent:['crescent',.32,-.57],
 Prism:['prism',.24,-.56],Volta:['volta',.32,0],
 Atlas:['atlas',.36,-.77],Vector:['vector',.32,-.23],
 Ember:['ember',.37,-.61],Thread:['thread',.32,-.48],
 Orbit:['orbit',.33,-.37],Pike:['pike',.34,-.50]
};
export function gearModel(id,onReady=()=>{}){
 const root=new T.Group();
 if(!assets.has(id)){
   assets.set(id,loader.loadAsync('/fps/assets/'+id+'.glb').catch(error=>{
     assets.delete(id);throw error;
   }));
 }
 assets.get(id).then(({scene})=>{
   if(root.userData.disposed)return;
   const model=scene.clone(true);
   model.traverse(node=>{if(node.isMesh)node.geometry=node.geometry.clone();});
   root.add(model);onReady(model);
 }).catch(error=>console.warn('FPS model unavailable',id,error));
 return root;
}
export function disposeGear(root){
 root.traverse(node=>{node.userData.disposed=true;node.geometry?.dispose();});
 root.removeFromParent();
}
export function meleeModel(id,ready){
 const [asset,scale,grip]=meleeSpecs[id];
 const root=new T.Group(),muzzle=new T.Group(),flash=new T.Group(),offhand=new T.Group();
 const body=gearModel(asset,model=>{
   model.position.x=-grip;
   if(id==='Volta'&&root.userData.worn){
     for(const item of model.children)if(item.position.z<-.20||item.position.x>.30)item.visible=false;
     model.position.set(0,.014,.061);
   }
   if(id==='Twin Blades'){
     const second=new T.Group();
     for(const item of [...model.children]){
       if(new T.Box3().setFromObject(item).getCenter(new T.Vector3()).z<0)second.add(item);
     }
     model.position.z=-.29;second.position.set(-grip,0,.35);
     offhand.add(second);
   }
   ready?.();
 });
 body.rotation.y=id==='Volta'?0:Math.PI/2;body.scale.setScalar(scale);
 root.userData.wear=()=>{root.userData.worn=true;body.scale.setScalar(.145);const model=body.children[0];if(model){for(const item of model.children)if(item.position.z<-.20||item.position.x>.30)item.visible=false;model.position.set(0,.014,.061);}};
 offhand.rotation.y=Math.PI/2;offhand.scale.setScalar(scale);
 root.add(body,muzzle,flash,offhand);
 muzzle.position.z=-.47;flash.visible=false;
 return {root,muzzle,flash,offhand};
}

const steel=new T.MeshStandardMaterial({color:0x788997,metalness:.75,roughness:.33});
const handle=new T.MeshStandardMaterial({color:0x202a34,roughness:.82});
const contours={
 curved:[[0,-.15],[.083,-.23],[.091,-.40],[-.005,-.48],[-.055,-.40],[-.026,-.27]],
 great:[[-.09,-.13],[.09,-.13],[.10,-.53],[0,-.66],[-.10,-.53]],
 trident:[[-.10,-.20],[.10,-.20],[.13,-.51],[.068,-.44],[.036,-.34],[0,-.59],[-.036,-.34],[-.068,-.44],[-.13,-.51]],
 shear:[[-.095,-.17],[.095,-.17],[.16,-.49],[.034,-.39],[0,-.24],[-.034,-.39],[-.16,-.49]],
 hook:[[-.032,-.13],[.045,-.13],[.109,-.30],[.104,-.44],[.013,-.51],[-.054,-.43],[.025,-.43],[.043,-.35],[-.025,-.23]],
 wing:[[-.04,-.14],[.036,-.14],[.14,-.30],[.17,-.48],[.034,-.39],[-.11,-.26]],
 dagger:[[-.048,-.12],[.048,-.12],[.067,-.31],[0,-.47],[-.067,-.31]],
 halberd:[[-.03,-.15],[.024,-.16],[.14,-.34],[.125,-.53],[.025,-.46],[0,-.63],[-.042,-.44],[-.11,-.36]],
 shield:[[-.18,-.13],[.18,-.13],[.19,-.32],[.09,-.45],[0,-.50],[-.09,-.45],[-.19,-.32]]
};
const glowCache=new Map();
export function craftedMelee(w){
 if(!glowCache.has(w.id))glowCache.set(w.id,new T.MeshStandardMaterial({
   color:w.color,metalness:.46,roughness:.24,emissive:w.color,emissiveIntensity:.36
 }));
 const edge=glowCache.get(w.id),root=new T.Group(),muzzle=new T.Group(),flash=new T.Group(),offhand=new T.Group();
 function mesh(geometry,material,x,y,z){
   const part=new T.Mesh(geometry,material);part.position.set(x,y,z);root.add(part);return part;
 }
 function shaft(z,length,r,material){
   return mesh(new T.CylinderGeometry(r,r*.97,length,12),material,0,0,z).rotateX(Math.PI/2);
 }
 function blade(points,x=0){
   const outline=new T.Shape();
   points.forEach(([dx,z],index)=>outline[index?'lineTo':'moveTo'](dx,-z));
   outline.closePath();
   const geometry=new T.ExtrudeGeometry(outline,{depth:.017,bevelEnabled:true,bevelSize:.007,bevelThickness:.006,bevelSegments:2});
   geometry.rotateX(-Math.PI/2);mesh(geometry,edge,x,-.008,0);
 }
 shaft(.08,.23,.028,handle);
 for(let i=0;i<5;i++)shaft(.155-i*.035,.009,.031,steel);
 shaft(-.13,.24,.020,steel);
 if(contours[w.model])blade(contours[w.model]);
 else if(w.model==='staff'){
   shaft(-.26,.48,.021,handle);shaft(-.48,.12,.026,edge);
   shaft(.27,.29,.023,steel);shaft(.42,.085,.025,edge);
 }else if(w.model==='maul'){
   mesh(new T.BoxGeometry(.24,.137,.15),steel,0,0,-.34);
   for(const x of [-.125,.125])mesh(new T.CylinderGeometry(.077,.064,.03,8),edge,x,0,-.34).rotateZ(Math.PI/2);
 }else if(w.model==='mace'){
   mesh(new T.IcosahedronGeometry(.105,1),edge,0,0,-.32);
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3;
     mesh(new T.ConeGeometry(.034,.09,5),steel,.10*Math.cos(a),.10*Math.sin(a),-.32).rotateZ(a-Math.PI/2);
   }
 }else if(w.model==='claw'){
   for(const x of [-.077,0,.077])blade([[-.026,-.09],[.024,-.09],[.047,-.25],[.012,-.35],[-.010,-.25]],x);
   mesh(new T.BoxGeometry(.19,.05,.09),steel,0,0,-.07);
 }else if(w.model==='chain'){
   for(let i=0;i<6;i++){
     const x=Math.sin(i*.7)*.075;
     mesh(new T.TorusGeometry(.038,.008,7,14),i%2?edge:steel,x,0,-.17-i*.063).rotateX(i%2?0:Math.PI/2);
   }
 }else{
   for(const x of w.model==='rings'?[-.076,.076]:[0]){
     mesh(new T.TorusGeometry(w.model==='saw'?.121:.076,.014,10,32),edge,x,0,-.32).rotateX(Math.PI/2);
     if(w.model==='saw')for(let i=0;i<12;i++){
       const a=i*Math.PI/6;
       mesh(new T.ConeGeometry(.024,.042,4),steel,x+Math.cos(a)*.127,0,-.32+Math.sin(a)*.127).rotation.set(Math.PI/2,0,a);
     }
   }
 }
 flash.visible=false;muzzle.position.set(0,0,-.52);root.add(muzzle,flash,offhand);
 return {root,muzzle,flash,offhand};
}
