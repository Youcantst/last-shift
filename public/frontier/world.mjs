import * as T from 'three';

const get=id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(69,innerWidth/innerHeight,.06,104);
scene.background=new T.Color(0x96cbd4);scene.fog=new T.FogExp2(0xb2d9d9,.013);
const materials=[
 ['草地',0x7c9e63],['粘土',0xb58063],['石材',0x899fa5],['木材',0xb99161],['銅材',0x63a99c],['葉',0x4b765e],
];
const radius=24,heightLimit=28,spawn=new T.Vector3(.5,10,5.5),position=spawn.clone();
const blocks=new Map(), edits=new Map(), saveKey='last-shift-frontier-world-v1';
const key=(x,y,z)=>[x,y,z].join(',');
const valid=(x,y,z)=>[x,y,z].every(Number.isInteger)&&x>=-radius&&x<radius&&z>=-radius&&z<radius&&y>=0&&y<heightLimit;
const noise=(x,z)=>((Math.imul(x,374761393)^Math.imul(z,668265263))>>>0)%997/997;
function height(x,z){
 return Math.round(3+Math.sin(x*.19)*1.15+Math.cos(z*.24)*.65+
  Math.max(0,1-Math.hypot(x+15,z+14)/16)*5+Math.max(0,1-Math.hypot(x-15,z-16)/15)*5);
}
for(let x=-radius;x<radius;x++)for(let z=-radius;z<radius;z++){
 const h=height(x,z);
 for(let y=0;y<=h;y++)blocks.set(key(x,y,z),y===h?0:y>=h-2?1:2);
 if(Math.hypot(x,z)<7||noise(x,z)<.981)continue;
 for(let y=1;y<=3;y++)blocks.set(key(x,h+y,z),3);
 for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=2;dy<=4;dy++){
   if(Math.abs(dx)+Math.abs(dz)+Math.abs(dy-3)>3||!valid(x+dx,h+dy,z+dz))continue;
   const cell=key(x+dx,h+dy,z+dz);
   if(!blocks.has(cell))blocks.set(cell,5);
 }
}
try{
 const data=JSON.parse(localStorage.getItem(saveKey)??'[]');
 if(Array.isArray(data))for(const [cell,type] of data.filter(item=>Array.isArray(item)).slice(0,(radius*2)**2*heightLimit)){
   if(typeof cell!=='string')continue;
   const coordinates=cell.split(',').map(Number);
   if(coordinates.length!==3||!valid(...coordinates)||key(...coordinates)!==cell||!(type===null||Number.isInteger(type)&&type>=0&&type<materials.length))continue;
   edits.set(cell,type);
   if(type===null)blocks.delete(cell);else blocks.set(cell,type);
 }
}catch{get('message').textContent='ワールドの保存データを読み込めませんでした';}
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true});}catch{
 get('message').textContent='3Dを起動できません。ブラウザーのWebGL設定を確認してください。';throw Error('WebGL unavailable');
}
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));get('world').append(renderer.domElement);
scene.add(new T.HemisphereLight(0xffffed,0x637d81,2.15));
const sunlight=new T.DirectionalLight(0xffedd1,2.4);sunlight.position.set(-10,22,5);scene.add(sunlight);
const geometry=new T.BoxGeometry(), worldMaterial=new T.MeshStandardMaterial({roughness:.92});
let terrain;
const neighbors=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const transform=new T.Matrix4(), tint=new T.Color();
function drawTerrain(){
 const visible=[];
 for(const [cell,type] of blocks){
   const [x,y,z]=cell.split(',').map(Number);
   if(neighbors.some(([dx,dy,dz])=>!blocks.has(key(x+dx,y+dy,z+dz))))visible.push([x,y,z,type]);
 }
 if(terrain){scene.remove(terrain);terrain.dispose();}
 terrain=new T.InstancedMesh(geometry,worldMaterial,visible.length);
 for(const [index,[x,y,z,type]] of visible.entries()){
   terrain.setMatrixAt(index,transform.makeTranslation(x+.5,y+.5,z+.5));
   terrain.setColorAt(index,tint.setHex(materials[type][1]).multiplyScalar(.91+noise(x+y,z-y)*.12));
 }
 terrain.instanceMatrix.needsUpdate=true;terrain.instanceColor.needsUpdate=true;
 terrain.computeBoundingSphere();scene.add(terrain);
}
drawTerrain();
const marker=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.012,1.012,1.012)),new T.LineBasicMaterial({color:0xffebad}));
marker.visible=false;scene.add(marker);
const keys=new Set(),direction=new T.Vector3(),right=new T.Vector3(),ray=new T.Raycaster();
const sample=new T.Vector3(), normal=new T.Vector3(),moved=new T.Vector3();
let yaw=0,pitch=-.12,vertical=0,grounded=false,selection=0,saveTimer,statusTimer;
const canvas=renderer.domElement,touch=matchMedia('(pointer:coarse)').matches;
if(touch)get('touch').style.display='flex';
function status(message){
 get('message').textContent=message;clearTimeout(statusTimer);
 statusTimer=setTimeout(()=>get('message').textContent='',2400);
}
function save(manual=false){
 clearTimeout(saveTimer);
 try{localStorage.setItem(saveKey,JSON.stringify([...edits]));if(manual)status('ワールドを保存しました');return true;}
 catch{status('ワールドを保存できませんでした');return false;}
}
get('save').onclick=()=>save(true);
get('exit').onclick=()=>{
 if(!save())return;
 if(parent===window)location.assign('/');else parent.postMessage({type:'frontier-return'},location.origin);
};
addEventListener('pagehide',()=>{if(saveTimer)save();});
function select(index){
 selection=(index+materials.length)%materials.length;
 [...get('tools').children].forEach((button,i)=>button.setAttribute('aria-pressed',String(i===selection)));
}
for(const [i,[name,color]] of materials.entries()){
 const button=document.createElement('button'),swatch=document.createElement('i');
 swatch.style.setProperty('--color','#'+color.toString(16));button.append(swatch,name);
 button.onclick=()=>select(i);get('tools').append(button);
}
select(0);
function bodyOverlap(x,y,z,at){
 return x+1>at.x-.28&&x<at.x+.28&&y+1>at.y+.001&&y<at.y+1.72&&z+1>at.z-.28&&z<at.z+.28;
}
function blocked(at){
 if(at.x< -radius+.28||at.x>radius-.28||at.z< -radius+.28||at.z>radius-.28||at.y<0)return true;
 for(let x=Math.floor(at.x-.28);x<=Math.floor(at.x+.28);x++)
  for(let y=Math.floor(at.y);y<=Math.floor(at.y+1.72);y++)
   for(let z=Math.floor(at.z-.28);z<=Math.floor(at.z+.28);z++)
    if(blocks.has(key(x,y,z))&&bodyOverlap(x,y,z,at))return true;
 return false;
}
function targeted(){
 ray.setFromCamera({x:0,y:0},camera);
 ray.far=7;
 return ray.intersectObject(terrain,false)[0];
}
function change(place){
 const hit=targeted();if(!hit?.face)return;
 normal.copy(hit.face.normal);
 sample.copy(hit.point).addScaledVector(normal,place ? .015 : -.015).floor();
 const {x,y,z}=sample,cell=key(x,y,z);
 if(!valid(x,y,z)||y===0||place&&(blocks.has(cell)||bodyOverlap(x,y,z,position)))return;
 if(place)blocks.set(cell,selection);else blocks.delete(cell);
 edits.set(cell,place?selection:null);drawTerrain();clearTimeout(saveTimer);saveTimer=setTimeout(save,550);
}
get('break').onclick=()=>change(false);get('place').onclick=()=>change(true);
const locked=()=>document.pointerLockElement===canvas;
get('play').onclick=()=>{
 try{canvas.requestPointerLock()?.catch(()=>status('視点操作を開始できませんでした'));}
 catch{status('視点操作を開始できませんでした');}
};
document.addEventListener('pointerlockchange',()=>{get('play').hidden=locked();keys.clear();});
canvas.addEventListener('pointerdown',e=>{if(locked()&&[0,2].includes(e.button))change(e.button===2);});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function look(dx,dy){yaw-=dx*.003;pitch=T.MathUtils.clamp(pitch-dy*.003,-1.52,1.52);}
document.addEventListener('mousemove',e=>{if(locked())look(e.movementX,e.movementY);});
let finger=null;
canvas.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||finger)return;
 finger={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove',e=>{
 if(finger?.id!==e.pointerId)return;
 look(e.clientX-finger.x,e.clientY-finger.y);finger.x=e.clientX;finger.y=e.clientY;
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])
 canvas.addEventListener(event,e=>{if(finger?.id===e.pointerId)finger=null;});
for(const button of document.querySelectorAll('[data-key]')){
 button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(button.dataset.key);};
 for(const event of ['pointerup','pointercancel','lostpointercapture'])
   button.addEventListener(event,()=>keys.delete(button.dataset.key));
}
document.addEventListener('keydown',e=>{
 if(!locked())return;
 if(/^Digit[1-6]$/.test(e.code))select(Number(e.code.at(-1))-1);
 if(['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)){e.preventDefault();keys.add(e.code);}
});
document.addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
canvas.addEventListener('wheel',e=>{if(locked()){e.preventDefault();select(selection+Math.sign(e.deltaY));}},{passive:false});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function move(axis,amount){
 const count=Math.max(1,Math.ceil(Math.abs(amount)/.075)), step=amount/count;
 for(let i=0;i<count;i++){
   moved.copy(position);moved[axis]+=step;
   if(blocked(moved))return false;
   position[axis]=moved[axis];
 }
 return true;
}
let previous=performance.now();
renderer.setAnimationLoop(time=>{
 const dt=Math.min(.044,(time-previous)/1000);previous=time;
 right.set(Math.cos(yaw),0,-Math.sin(yaw));
 direction.set(-Math.sin(yaw),0,-Math.cos(yaw))
   .multiplyScalar(Number(keys.has('KeyW'))-Number(keys.has('KeyS')))
   .addScaledVector(right,Number(keys.has('KeyD'))-Number(keys.has('KeyA')));
 if(direction.lengthSq()>0){direction.normalize();move('x',direction.x*5.6*dt);move('z',direction.z*5.6*dt);}
 if(keys.has('Space')&&grounded){vertical=7.4;grounded=false;keys.delete('Space');}
 vertical-=22*dt;
 if(move('y',vertical*dt))grounded=false;else{grounded=vertical<0;vertical=0;}
 camera.position.copy(position);camera.position.y+=1.54;
 camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld();
 const hit=targeted();
 marker.visible=Boolean(hit?.face);
 if(marker.visible)marker.position.copy(sample.copy(hit.point).addScaledVector(hit.face.normal,-.015).floor().addScalar(.5));
 renderer.render(scene,camera);
});
