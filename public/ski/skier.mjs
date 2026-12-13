import * as T from 'three';
import {originalSuitModel} from '../original-avatar.mjs';
import {loadAvatar} from '../avatar-model.mjs';
import {colors,suits,suitIndex} from '../rules.mjs';
import {clamp,landingY,lip,rampY,snowY} from './course.mjs';

const physics=import('/physics/rapier.mjs').then(async ({default:R})=>{await R.init();return R;}).catch(error=>{
 console.error('Ski crash physics could not load',error);
 return null;
});
const segments=[
 ['pelvis',null,.21,.16,[0,.10,0]],['spine_03','pelvis',.23,.18,[0,.04,0]],
 ['head','spine_03',.22,.035,[0,0,0]],
 ...['l','r'].flatMap(s=>[
   ['thigh_'+s,'pelvis',.11,.13,[0,-.19,0]],['calf_'+s,'thigh_'+s,.10,.14,[0,-.20,0]],
   ['foot_'+s,'calf_'+s,.09,.064,[0,-.04,.06]],
   ['upperarm_'+s,'spine_03',.09,.10,[0,-.16,0]],['lowerarm_'+s,'upperarm_'+s,.08,.11,[0,-.16,0]]
 ])
];
function falling(R,frame,bones,position,speed){
 const world=new R.World({x:0,y:-16,z:0});world.timestep=1/90;
 const z=-position.z,vertices=[],indices=[];
 for(let i=0;i<=55;i++){
   const along=z-6+i,y=landingY(along);
   vertices.push(-30,y,-along,30,y,-along);
   if(i){const j=(i-1)*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
 }
 world.createCollider(R.ColliderDesc.trimesh(new Float32Array(vertices),new Uint32Array(indices)).setFriction(.56));
 const active=new Map(),tmp=new T.Vector3(),local=new T.Vector3(),q=new T.Quaternion(),orientation=new T.Quaternion();
 frame.updateWorldMatrix(true,true);
 for(const [id,parent,radius,half,offset] of segments){
   const bone=bones.get(id);if(!bone)continue;
   const joint=bone.getWorldPosition(new T.Vector3()),rotation=bone.getWorldQuaternion(new T.Quaternion());
   const center=new T.Vector3(...offset).applyQuaternion(rotation).add(joint);
   const height=Math.max(0,center.y-snowY(-center.z));
   const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...center.toArray())
     .setRotation(rotation).setLinvel(1.2,-1.2,-Math.min(speed,22)-height*4.4).setAngvel({x:-3.7,y:.8,z:1.4})
     .setLinearDamping(.60).setAngularDamping(.75).setCcdEnabled(true));
   const collider=R.ColliderDesc.capsule(half,radius).setFriction(.68).setRestitution(.12).setCollisionGroups(0x00020001);
   world.createCollider(collider,body);
   const data={bone,body,offset:new T.Vector3(...offset)};
   active.set(id,data);
   const linked=active.get(parent);
   if(linked){
     const a=joint.clone().sub(linked.body.translation()).applyQuaternion(q.copy(linked.body.rotation()).invert());
     const b=data.offset.clone().negate();
     world.createImpulseJoint(R.JointData.spherical(a,b),linked.body,body,true);
   }
 }
 let simulated=0;
 return {step(elapsed){
   for(let steps=0;steps<8&&simulated+world.timestep<=elapsed;steps++){world.step();simulated+=world.timestep;}
   for(const {bone,body,offset} of active.values()){
     const rotation=orientation.copy(body.rotation());
     local.copy(body.translation()).sub(tmp.copy(offset).applyQuaternion(rotation));
     bone.parent.worldToLocal(local);
     bone.position.copy(local);
     bone.quaternion.copy(bone.parent.getWorldQuaternion(q).invert().multiply(rotation));
     bone.updateWorldMatrix(false,true);
   }
 },position(result){return result.copy(active.get('pelvis').body.translation());},free(){world.free();}};
}
export function skier(scene,player,ghostMaterial){
 const root=new T.Group(),pivot=new T.Group();
 root.add(pivot);scene.add(root);
 const design=suits[suitIndex(player.suit)],accent=colors[player.slot]??colors[player.lane];
 let model,R,doll;
 physics.then(engine=>{R=engine;});
 function attach(frame,imported=false){
   if(model)pivot.remove(model.frame);
   pivot.add(frame);frame.rotation.y=Math.PI;
   const bones=new Map();
   frame.traverse(part=>{
     if(part.isMesh){part.castShadow=part.receiveShadow=!ghostMaterial;if(ghostMaterial)part.material=ghostMaterial;}
     if(part.isBone)bones.set(part.name.toLowerCase(),part);
   });
   model={frame,bones,imported,rests:new Map([...bones].map(([name,bone])=>[name,{q:bone.quaternion.clone(),p:bone.position.clone()}]))};
 }
 attach(originalSuitModel(design,accent));
 if(design.asset)loadAvatar(design.asset).then(({frame})=>{if(!doll)attach(frame,true);}).catch(()=>{});
 const surf=new T.MeshStandardMaterial({color:0x38d5de,roughness:.37,metalness:.26});
 const sidewall=new T.MeshStandardMaterial({color:0x22343c,roughness:.6});
 const boards=[-1,1].map(side=>{
   const ski=new T.Group();root.add(ski);
   function add(w,h,d,y,z,m){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),ghostMaterial??m);mesh.position.set(0,y,z);mesh.castShadow=!ghostMaterial;ski.add(mesh);return mesh;}
   add(.205,.065,2.15,.05,-.34,sidewall);
   add(.216,.036,2.17,.095,-.34,surf);
   add(.209,.052,.26,.144,-1.51,surf).rotation.x=.35;
   add(.21,.11,.42,.16,-.15,sidewall);
   ski.position.x=.18*side;
   return ski;
 });
 let lastPhase='',angle=0,lean=0;
 const axis=new T.Vector3(1,0,0),turnAxis=new T.Vector3(0,0,1),turn=new T.Quaternion();
 const parentRotation=new T.Quaternion(),delta=new T.Quaternion(),worldAxis=new T.Vector3();
 const anklePosition=new T.Vector3(),ankleRotation=new T.Quaternion(),inverseRoot=new T.Quaternion(),worldYaw=new T.Quaternion();
 const soles=new T.Vector3(0,-.205,.018);
 function rotate(name,pitch,roll=0){
   const bone=model.bones.get(name),rest=model.rests.get(name);
   if(!bone||!rest)return;
   if(model.imported){
     bone.parent.getWorldQuaternion(parentRotation).invert();
     worldAxis.copy(axis).applyQuaternion(parentRotation);
     delta.setFromAxisAngle(worldAxis,-pitch).multiply(turn.setFromAxisAngle(worldAxis.copy(turnAxis).applyQuaternion(parentRotation),roll));
     bone.quaternion.copy(delta).multiply(rest.q);
     bone.updateWorldMatrix(false,true);
   }else{
     bone.quaternion.copy(rest.q).multiply(delta.setFromAxisAngle(axis,pitch)).multiply(turn.setFromAxisAngle(turnAxis,roll));
   }
 }
 function secureBoard(ski,key,ragdoll){
   const ankle=model.bones.get('foot_'+key);
   if(!ankle)return;
   ankle.getWorldPosition(anklePosition);
   if(!model.imported){
     ankle.getWorldQuaternion(ankleRotation);
     anklePosition.add(worldAxis.copy(soles).applyQuaternion(ankleRotation));
     if(ragdoll){
       root.getWorldQuaternion(inverseRoot).invert();
       ski.quaternion.copy(inverseRoot).multiply(ankleRotation).multiply(worldYaw.setFromAxisAngle(T.Object3D.DEFAULT_UP,Math.PI));
     }
   }else anklePosition.y-=.15;
   root.worldToLocal(anklePosition);
   ski.position.copy(anklePosition);
 }
 function resetPose(){
   doll?.free();doll=null;
   for(const [name,rest] of model.rests){
     const bone=model.bones.get(name);
     bone.position.copy(rest.p);bone.quaternion.copy(rest.q);
   }
   angle=0;lean=0;lastPhase='';
   pivot.rotation.set(0,0,0);pivot.position.set(0,.14,0);
 }
 const head=new T.Vector3();
 return {root,boardMaterial:surf,resetPose,headPosition(result){
   const bone=model.bones.get('head');
   if(bone)return bone.getWorldPosition(result);
   return root.localToWorld(result.copy(head.set(0,1.95,0)));
 },crashPosition(result){return doll?doll.position(result):result.copy(root.position);},pose(p,dt){
   const finishing=p.phase==='cheer';
   if(p.phase!=='crash'&&doll)resetPose();
   if(p.phase==='crash'&&R&&!doll&&model.bones.has('pelvis')){
     pivot.rotation.set(-.59,0,.31);pivot.position.y=.27;
     doll=falling(R,model.frame,model.bones,root.position,p.v);
   }
   if(doll){
     doll.step(Math.min(2.6,p.time-p.crashAt));
     boards.forEach((ski,i)=>secureBoard(ski,i===0?'l':'r',true));
     lastPhase=p.phase;return;
   }
   const air=p.phase==='air',miss=p.phase==='miss',run=p.phase==='run',runout=p.phase==='runout',crash=p.phase==='crash';
   const blend=1-Math.exp(-dt*12);
   lean=T.MathUtils.lerp(lean,p.lean,blend);
   const pitch=air?-.17+.36*lean:0;
   const z=p.z,surface=run?rampY:landingY,grade=(surface(z+.4)-surface(z-.4))/.8;
   const nextAngle=air?pitch:miss?-.09:Math.atan(grade);
   angle=runout&&lastPhase==='air'?nextAngle:T.MathUtils.lerp(angle,nextAngle,blend);
   pivot.rotation.set(crash?-1.23:angle*.58,0,crash?.9:-p.x*.04);
   const windup=run&&p.timing!==undefined?clamp((z-lip+11)/11,0,1):0;
   const tuck=run?clamp(p.v/32,0,1)*(.45+.38*lean)+windup*.14:runout?.20:0;
   const contact=runout?Math.max(0,1-(p.time-p.landTime)*3):0;
   const cheer=finishing?clamp((p.time-p.cheerAt)*3,0,1):0;
   const flight=air?clamp((p.z-p.launch)/13,0,1):0;
   const bow=tuck*1.27+flight*(.70+.42*lean)+contact*.37;
   pivot.position.y=.14-tuck*.29-contact*.16+flight*.05;
   rotate('spine_02',bow*.62);
   rotate('spine_03',bow*.38);
   rotate('neck_01',-bow*.36);
   boards.forEach((ski,i)=>{
     const side=i===0?-1:1,key=side<0?'l':'r';
     const stride=contact*side*.16;
     const thigh=-tuck*.88-contact*.56+stride+flight*.12,calf=tuck*1.44+contact*.85-flight*.07;
     rotate('thigh_'+key,thigh,-flight*side*.30);
     rotate('calf_'+key,calf);
     rotate('foot_'+key,-thigh-calf,flight*side*.23);
     rotate('upperarm_'+key,tuck*.68+flight*.78-cheer*(2.54+.12*Math.sin(p.time*10+i)),side*(.10+flight*.31+cheer*.38));
     rotate('lowerarm_'+key,-tuck*.64-flight*.20-cheer*.32-contact*.43);
     ski.rotation.set(angle,0,side*flight*.07);
     ski.position.z=stride;ski.position.x=side*(.18+flight*.065);
     ski.position.y=(run?Math.max(0,rampY(Math.max(0,p.z-.34))-p.y)*.32:0);
     if(air||miss||crash)secureBoard(ski,key,false);
   });
   if(air){
     const spacing=Math.max(0,boards[1].position.x-boards[0].position.x);
     // Keep enough clear width between the tails as the tips open outward.
     const tailClearance=Math.asin(clamp((spacing-.245)/1.66,0,1));
     const yaw=Math.min(flight*.19,tailClearance);
     boards[0].rotation.y=yaw;boards[1].rotation.y=-yaw;
   }
   lastPhase=p.phase;
 }};
}
