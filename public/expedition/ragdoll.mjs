import * as T from 'three';

let engine;
function loadPhysics(){
 return engine??=import('/physics/rapier.mjs').then(async module=>{
   await module.default.init();
   return module.default;
 }).catch(error=>{engine=null;throw error;});
}
const yAxis=new T.Vector3(0,1,0);
const segments=[
 ['pelvis','spine_02',null,.145,7],['spine_02','neck_01','pelvis',.16,12],['head','head_leaf','spine_02',.102,4],
 ...['l','r'].flatMap(side=>[
   ['upperarm_'+side,'lowerarm_'+side,'spine_02',.068,2],
   ['lowerarm_'+side,'hand_'+side,'upperarm_'+side,.054,1.5,'elbow'],
   ['hand_'+side,'middle_01_'+side,'lowerarm_'+side,.044,.45],
   ['thigh_'+side,'calf_'+side,'pelvis',.092,5],
   ['calf_'+side,'foot_'+side,'thigh_'+side,.066,3,'knee'],
   ['foot_'+side,'ball_'+side,'calf_'+side,.055,.8]
 ])
];

export async function attachRagdoll(actor,terrain,boxes,impact={}){
 const R=await loadPhysics();
 if(!actor.parent)return null;
 actor.updateWorldMatrix(true,true);
 const bones=new Map();
 actor.traverse(node=>{if(node.isBone)bones.set(node.name.toLowerCase(),node);});
 if(!segments.every(([start,end])=>bones.has(start)&&(bones.has(end)||start==='head'||start.startsWith('hand_'))))return null;
 const sim=new R.World({x:0,y:-9.81,z:0}),parts=new Map();
 sim.timestep=1/60;
 const center=actor.getWorldPosition(new T.Vector3());
 const points=[],triangles=[],n=20,gap=.45,half=n*gap/2;
 for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){
   const px=center.x-half+x*gap,pz=center.z-half+z*gap;
   points.push(px,terrain.height(px,pz),pz);
 }
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){
   if(terrain.overVoid(center.x-half+(x+.5)*gap,center.z-half+(z+.5)*gap))continue;
   const a=z*(n+1)+x,b=a+n+1;triangles.push(a,b,a+1,b,b+1,a+1);
 }
 if(triangles.length)sim.createCollider(R.ColliderDesc.trimesh(new Float32Array(points),new Uint32Array(triangles)).setFriction(.82));
 for(const {position,rotation,size} of boxes(center)){
   sim.createCollider(R.ColliderDesc.cuboid(size.x/2,size.y/2,size.z/2)
     .setTranslation(position.x,position.y,position.z).setRotation(rotation).setFriction(.76));
 }
 for(const [name,child,parent,radius,mass,hinge] of segments){
   const bone=bones.get(name),pivot=bone.getWorldPosition(new T.Vector3());
   const tip=bones.get(child);
   const end=tip?tip.getWorldPosition(new T.Vector3()):bone.localToWorld(new T.Vector3(0,name==='head'?.22:-.11,0));
   const axis=end.clone().sub(pivot);
   const length=axis.length(),mid=pivot.clone().lerp(end,.5);
   const q=new T.Quaternion().setFromUnitVectors(yAxis,axis.normalize()),inv=q.clone().invert();
   const original=bone.getWorldQuaternion(new T.Quaternion());
   const desc=R.RigidBodyDesc.dynamic().setTranslation(mid.x,mid.y,mid.z)
     .setRotation(q).setCcdEnabled(true).setCanSleep(true)
     .setLinearDamping(impact.velocity?1.35:.42).setAngularDamping(impact.stable?2.6:1.25);
   if(impact.velocity)desc.setLinvel(impact.velocity.x,impact.velocity.y,impact.velocity.z);
   const rigid=sim.createRigidBody(desc);
   sim.createCollider(R.ColliderDesc.capsule(Math.max(.015,length*.5-radius),radius)
     .setMass(mass).setFriction(.74).setCollisionGroups(0x00020001),rigid);
   const offset=pivot.clone().sub(mid).applyQuaternion(inv),rotationOffset=inv.clone().multiply(original);
   parts.set(name,{bone,rigid,offset,rotationOffset});
   if(parent){
     const anchor=parts.get(parent).rigid;
     const parentRotation=new T.Quaternion().copy(anchor.rotation()).invert();
     const anchorOffset=pivot.clone().sub(anchor.translation()).applyQuaternion(parentRotation);
     const hingeAxis=new T.Vector3(1,0,0).applyQuaternion(actor.getWorldQuaternion(new T.Quaternion()));
     const joint=impact.stable&&!hinge&&['spine_02','head','hand_l','hand_r','foot_l','foot_r'].includes(name)
       ?R.JointData.fixed(anchorOffset,parentRotation.clone().multiply(q),offset,new T.Quaternion())
       :hinge||impact.stable
       ?R.JointData.revoluteWithAxes(anchorOffset,offset,hingeAxis.clone().applyQuaternion(parentRotation),hingeAxis.clone().applyQuaternion(inv))
       :R.JointData.spherical(anchorOffset,offset);
     const handle=sim.createImpulseJoint(joint,anchor,rigid,true);handle.setContactsEnabled(false);
     if(hinge){
       const knee=hinge==='knee';
       if(impact.stable)handle.setLimits(knee?-.1:-.22,knee?1.85:2.1);
       else handle.setLimits(knee?-.13:-.35,knee?2.35:2.55);
     }
     else if(impact.stable&&typeof handle.setLimits==='function')handle.setLimits(-.68,.68);
   }
 }
 const torso=parts.get(impact.zone==='head'?'head':impact.zone==='leg'?'thigh_l':'spine_02').rigid;
 torso.applyImpulse(impact.impulse||{x:(impact.side||.4)*4.5,y:1.1,z:-3.4},true);
 let elapsed=0,pending=0,finished=false;
 return {
   update(dt){
     if(finished)return;
     elapsed+=dt;pending+=Math.min(dt,.05);
     while(pending>=sim.timestep){sim.step();pending-=sim.timestep;}
     for(const {bone,rigid,offset,rotationOffset} of parts.values()){
       const q=new T.Quaternion().copy(rigid.rotation());
       const position=offset.clone().applyQuaternion(q).add(rigid.translation());
       bone.position.copy(bone.parent.worldToLocal(position));
       bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(q).multiply(rotationOffset));
       bone.updateWorldMatrix(false,true);
     }
     if(elapsed>8||elapsed>.8&&[...parts.values()].every(({rigid})=>rigid.isSleeping()))this.dispose();
   },
   dispose(){if(!finished){sim.free();finished=true;}}
 };
}
