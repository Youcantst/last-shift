import {clamp} from './course.mjs';

export function skiOrbit(surface,canMove=()=>true){
 const pointers=new Map();
 const orbit={active:false,yaw:0,pitch:.30,distance:6.5,reset(){
   orbit.active=false;orbit.yaw=0;orbit.pitch=.30;
 }};
 function zoom(factor){
   orbit.active=true;
   orbit.distance=clamp(orbit.distance*factor,2.7,15);
 }
 function pinch(){
   const [a,b]=pointers.values();
   return Math.hypot(a.x-b.x,a.y-b.y);
 }
 surface.addEventListener('pointerdown',e=>{
   if(!canMove()||(e.pointerType==='mouse'&&e.button!==0)||pointers.size>=2)return;
   surface.setPointerCapture(e.pointerId);
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 });
 surface.addEventListener('pointermove',e=>{
   const previous=pointers.get(e.pointerId);
   if(!previous)return;
   if(!canMove()){pointers.delete(e.pointerId);return;}
   const x=e.clientX,y=e.clientY;
   if(pointers.size===2){
     const before=pinch();
     pointers.set(e.pointerId,{x,y});
     if(before>0)zoom(before/Math.max(1,pinch()));
   }else{
     orbit.active=true;
     orbit.yaw-=(x-previous.x)*.008;
     orbit.pitch=clamp(orbit.pitch+(y-previous.y)*.007,-.20,1.28);
     pointers.set(e.pointerId,{x,y});
   }
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture']){
   surface.addEventListener(event,e=>pointers.delete(e.pointerId));
 }
 surface.addEventListener('wheel',e=>{
   e.preventDefault();
   if(!canMove())return;
   const units=e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1;
   zoom(Math.exp(clamp(e.deltaY*units,-200,200)*.0028));
 },{passive:false});
 return orbit;
}
