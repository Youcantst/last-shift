import * as T from 'three';
import {attachRagdoll} from '../expedition/ragdoll.mjs';
import {sampleGround} from './arena.mjs';

const identity=new T.Quaternion();
export function deathEffects(scene){
 const bodies=[];
 function remove(body){
   body.physics?.dispose();
   body.root.removeFromParent();body.ash.removeFromParent();
   body.ash.geometry.dispose();body.ash.material.dispose();
 }
 function add(root,event,arena){
   const [x,y,z]=event.point;
   const material=new T.PointsMaterial({color:0xa8afb6,size:.065,transparent:true,opacity:0,depthWrite:false});
   const geometry=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(180),3));
   const ash=new T.Points(geometry,material);ash.frustumCulled=false;scene.add(ash);
   const body={root,ash,started:performance.now(),elapsed:0,removed:false,origin:new T.Vector3(x,y,z)};
   bodies.push(body);
   if(bodies.length>10){const old=bodies.shift();old.removed=true;remove(old);}
   const impulse={x:event.vector[0]*9.6,y:2.35,z:event.vector[2]*9.6};
   const terrain={height:(px,pz)=>sampleGround(arena,px,pz,y+.45),overVoid:()=>false};
   const boxes=arena.solids.filter(q=>Math.abs(q.x-x)<q.w/2+4&&Math.abs(q.z-z)<q.d/2+4).map(q=>({
     position:new T.Vector3(q.x,q.base+q.h/2,q.z),size:new T.Vector3(q.w,q.h,q.d),rotation:identity
   }));
   attachRagdoll(root,terrain,()=>boxes,{zone:event.zone,impulse}).then(physics=>{
     if(body.removed)physics?.dispose();else body.physics=physics;
   }).catch(()=>{});
 }
 function update(dt){
   for(let i=bodies.length-1;i>=0;i--){
     const body=bodies[i];body.elapsed=(performance.now()-body.started)/1000;
     if(body.elapsed>=3){body.removed=true;remove(body);bodies.splice(i,1);continue;}
     body.physics?.update(dt);
     if(!body.physics){body.root.rotation.z=Math.min(1.48,body.elapsed*2.8);body.root.position.y=body.origin.y+.12*Math.sin(Math.min(body.elapsed*5,Math.PI));}
     if(body.elapsed<2.3)continue;
     const fade=(body.elapsed-2.3)/.7;
     body.root.visible=fade<.42;
     const p=body.ash.geometry.attributes.position;
     for(let j=0;j<p.count;j++){
       const angle=j*2.3999,d=(.09+(j%9)*.035)*(1+fade*2.5);
       p.setXYZ(j,body.origin.x+Math.cos(angle)*d,body.origin.y+.16+(j%11)*.049+fade*.8,body.origin.z+Math.sin(angle)*d);
     }
     p.needsUpdate=true;body.ash.material.opacity=.85*Math.sin(fade*Math.PI);
   }
 }
 return {add,update};
}
