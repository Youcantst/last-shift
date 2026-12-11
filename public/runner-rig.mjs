import * as T from 'three';
import {GLTFLoader} from './build-lab/vendor/addons/loaders/GLTFLoader.js';
import {clone} from './build-lab/vendor/addons/utils/SkeletonUtils.js';

const assets=new Map();
export async function attachRunner(parent,{height=1.78,yaw=0,color,source='/build-lab/assets/runner.glb'}={}){
 if(!assets.has(source))assets.set(source,new GLTFLoader().loadAsync(source).catch(error=>{assets.delete(source);throw error;}));
 const {scene,animations}=await assets.get(source);
 const actor=clone(scene),wrapper=new T.Group();
 actor.updateMatrixWorld(true);
 const bounds=new T.Box3().setFromObject(actor),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
 const scale=height/Math.max(.01,size.y);
 actor.scale.multiplyScalar(scale);
 actor.position.x-=center.x*scale;actor.position.y-=bounds.min.y*scale;actor.position.z-=center.z*scale;
 if(color!==undefined)actor.traverse(mesh=>{
   if(!mesh.isMesh)return;
   mesh.castShadow=true;mesh.receiveShadow=true;
   const tint=material=>{const copy=material.clone();copy.color?.lerp(new T.Color(color),.29);return copy;};
   mesh.material=Array.isArray(mesh.material)?mesh.material.map(tint):tint(mesh.material);
 });
 wrapper.rotation.y=yaw;wrapper.add(actor);parent.add(wrapper);
 const mixer=new T.AnimationMixer(actor),actions=new Map();
 for(const clip of animations){
   const animation=clip.clone();
   animation.tracks=animation.tracks.filter(track=>!/^(?:root|armature|scene)\.position$/i.test(track.name));
   actions.set(clip.name,mixer.clipAction(animation));
 }
 let current='Idle',hitTime=0;
 actions.get(current)?.play();
 return {
   actor,
   update(dt,{speed=0,jumping=false,hit=0,action=null}={}){
     if(hit&&hit!==hitTime){
       hitTime=hit;
       const action=actions.get('Hit');
       if(action){action.reset().setLoop(T.LoopOnce,1);action.setEffectiveWeight(.76).play();}
     }
     const extended=actions.has('Jog');
     const performing=extended&&action&&['interact','water','tin','battery'].includes(action.kind);
     const travel=extended
       ?speed>5.3?'Run':speed>4.15?'Jog':speed>.16?'Walk':'Idle'
       :speed>4.6?'Run':speed>.1?'Walk':'Idle';
     const next=performing?'Use':jumping?'Jump':travel;
     if(current!==next){
       const action=actions.get(next),previous=actions.get(current);
       action?.reset().setEffectiveWeight(1).play();previous?.crossFadeTo(action,.17,false);current=next;
     }
     if(['Walk','Jog','Run'].includes(next)){
       const reference=extended?{Walk:3.65,Jog:4.8,Run:6.1}[next]:next==='Walk'?3.2:5.3;
       actions.get(next)?.setEffectiveTimeScale(T.MathUtils.clamp(speed/reference,extended?.55:.64,extended?1.5:1.48));
     }
     mixer.update(dt);
   },
   dispose(){
     mixer.stopAllAction();
     if(color!==undefined)actor.traverse(mesh=>{if(mesh.isMesh)for(const mat of [].concat(mesh.material))mat.dispose();});
     wrapper.removeFromParent();
   }
 };
}
