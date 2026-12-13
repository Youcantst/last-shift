export function touchStick(surface){
 const state={x:0,y:0};
 const knob=surface.firstElementChild;
 let pointer;
 function point(event){
   const bounds=surface.getBoundingClientRect(),radius=bounds.width*.32;
   const x=(event.clientX-bounds.left-bounds.width/2)/radius;
   const y=(event.clientY-bounds.top-bounds.height/2)/radius;
   const length=Math.max(1,Math.hypot(x,y));
   state.x=x/length;state.y=y/length;
   knob.style.transform='translate('+state.x*radius+'px,'+state.y*radius+'px)';
 }
 surface.onpointerdown=e=>{
   if(pointer!==undefined)return;
   e.preventDefault();pointer=e.pointerId;surface.setPointerCapture(pointer);point(e);
 };
 surface.onpointermove=e=>{if(e.pointerId===pointer)point(e);};
 function reset(){
   pointer=undefined;state.x=state.y=0;knob.style.transform='';
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{if(e.pointerId===pointer)reset();});
 addEventListener('blur',reset);
 return {get x(){return state.x;},get y(){return state.y;},reset};
}
