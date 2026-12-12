import * as T from 'three';
import {weapons} from './arsenal.mjs';
import {weaponModel} from './weapon-model.mjs';
import {disposeGear} from './gear-models.mjs';

const thumbnails=new Map();
let renderer,scene,camera,queue=Promise.resolve();
function frame(id){
 return new Promise(resolve=>{
   if(!renderer){
     try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});}
     catch{resolve(null);return;}
     renderer.setSize(168,88,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.36;
     scene=new T.Scene();
     scene.add(new T.HemisphereLight(0xdeefff,0xbdc7d2,3.7));
     const key=new T.DirectionalLight(0xffeedb,3.2);key.position.set(-2,3,2);scene.add(key);
     camera=new T.PerspectiveCamera(27,168/88,.01,20);
   }
   const w=weapons[id],asset=weaponModel(w,draw);
   let done=false;
   function draw(){
     if(done)return;
     done=true;
     const box=new T.Box3().setFromObject(asset.root);
     if(box.isEmpty()){disposeGear(asset.root);resolve(null);return;}
     asset.root.position.sub(box.getCenter(new T.Vector3()));
     const d=box.getSize(new T.Vector3()).length();
     scene.add(asset.root);
     camera.position.set(d*1.05,d*.37,d*.39);camera.lookAt(0,0,0);
     renderer.render(scene,camera);
     const url=renderer.domElement.toDataURL('image/webp',.84);
     disposeGear(asset.root);resolve(url);
   }
   if(w.family!=='melee'||w.model)draw();
   else setTimeout(()=>{if(!done){disposeGear(asset.root);done=true;resolve(null);}},5000);
 });
}
const lazy=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
   if(!isIntersecting)continue;
   lazy.unobserve(target);
   const id=target.dataset.weaponImage;
   if(!thumbnails.has(id)){
     const result=queue.then(()=>new Promise(requestAnimationFrame)).then(()=>frame(id));
     thumbnails.set(id,result);queue=result.catch(()=>null);
   }
   thumbnails.get(id).then(url=>{if(url)target.src=url;}).catch(()=>{});
 }
});
export function weaponThumbnail(id){
 const image=document.createElement('img');
 image.className='weapon-image';image.alt='';
 if(id){image.dataset.weaponImage=id;lazy.observe(image);}
 else image.classList.add('empty');
 return image;
}

export function discardWeaponThumbnails(container){
 for(const image of container.querySelectorAll('img[data-weapon-image]'))lazy.unobserve(image);
}
