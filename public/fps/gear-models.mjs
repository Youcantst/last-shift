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
       if(item.position.z<0)second.add(item);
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
