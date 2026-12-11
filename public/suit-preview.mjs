import * as T from 'three';
import {originalSuitModel} from './original-avatar.mjs';
import {loadAvatar} from './avatar-model.mjs';
import {suits} from './rules.mjs';

export function suitPreview(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true});
 const scene=new T.Scene(),stage=new T.Group();
 scene.add(stage,new T.HemisphereLight(0xf1f5ff,0x51536a,2.5));
 const key=new T.DirectionalLight(0xffede1,2.8);key.position.set(3,5,4);scene.add(key);
 const rim=new T.DirectionalLight(0x5bbaff,1.9);rim.position.set(-3,3,-3);scene.add(rim);
 const camera=new T.PerspectiveCamera(32,1,.03,20);
 renderer.setSize(256,256,false);renderer.toneMapping=T.ACESFilmicToneMapping;
 let selection,model,angle=.4,request,drag=null;
 function draw(head=false){
   camera.position.set(0,head?2.06:1.6,head?1.48:4.7);
   camera.lookAt(0,head?2.05:1.25,0);
   stage.rotation.y=head?.28:angle;renderer.render(scene,camera);
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX;};
 canvas.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.017;drag=e.clientX;draw();};
 canvas.onlostpointercapture=()=>{drag=null;};
 canvas.tabIndex=0;
 canvas.onkeydown=e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();angle+=(e.key==='ArrowLeft'?-1:1)*.3;draw();};
 return {
  show(id){
   selection=id;stage.clear();model=originalSuitModel(suits[id]);stage.add(model);angle=.4;draw();
   if(!suits[id].asset)return;
   const ticket=request={};
   loadAvatar(suits[id].asset).then(avatar=>{
     if(request!==ticket||id!==selection||!avatar?.frame)return;
     stage.clear();stage.add(avatar.frame);draw();
   }).catch(()=>{});
  },
  portrait(id){
   stage.clear();stage.add(originalSuitModel(suits[id]));draw(true);
   return canvas.toDataURL('image/png');
  }
 };
}
