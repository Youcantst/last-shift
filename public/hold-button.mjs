export function holdButton(button,send,{duration=1000,onComplete}={}){
 let began=null,frame=0;
 const render=()=>{
   if(began===null)return;
   const progress=Math.min(1,(performance.now()-began)/duration);
   button.style.setProperty('--hold',progress*100+'%');
   if(progress<1)frame=requestAnimationFrame(render);
   else onComplete?.();
 };
 function begin(){
   if(button.disabled||began!==null)return false;
   began=performance.now();send?.(true);frame=requestAnimationFrame(render);return true;
 }
 function end(){
   if(began===null)return;
   began=null;send?.(false);cancelAnimationFrame(frame);button.style.removeProperty('--hold');
 }
 button.addEventListener('pointerdown',e=>{if(e.button===0&&begin())button.setPointerCapture?.(e.pointerId);});
 for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])button.addEventListener(type,end);
 button.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();begin();}});
 button.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();end();}});
 window.addEventListener('blur',end);
 return {begin,end};
}
