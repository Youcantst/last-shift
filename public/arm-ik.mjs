import * as T from 'three';
const axis=new T.Vector3(0,-1,0),elbow=new T.Vector3(),vector=new T.Vector3();
export function rigArm(root,bones,side,wrist){
 const upper=bones.get('upperarm_'+side),lower=bones.get('lowerarm_'+side);
 if(!upper||!lower)return;
 // All targets are in the model's local frame.
 const shoulder=upper.parent.worldToLocal(upper.getWorldPosition(new T.Vector3()));
 const target=upper.parent.worldToLocal(root.localToWorld(wrist.clone()));
 vector.copy(target).sub(shoulder);
 const length=T.MathUtils.clamp(vector.length(),.07,.59);vector.normalize();
 const bend=new T.Vector3(side==='r'?-.34:.34,-1,.16);bend.addScaledVector(vector,-bend.dot(vector)).normalize();
 const jointDistance=(length*length+.31**2-.30**2)/(2*length);
 elbow.copy(shoulder).addScaledVector(vector,jointDistance).addScaledVector(bend,Math.sqrt(Math.max(0,.31**2-jointDistance**2)));
 upper.quaternion.setFromUnitVectors(axis,elbow.clone().sub(shoulder).normalize());
 lower.quaternion.setFromUnitVectors(axis,shoulder.clone().addScaledVector(vector,length).sub(elbow).normalize().applyQuaternion(upper.quaternion.clone().invert()));
}
