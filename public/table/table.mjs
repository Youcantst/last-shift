import * as T from 'three';
import {originalSuitModel} from '../original-avatar.mjs';
import {suits,suitIndex} from '../rules.mjs';
import {motion} from '../motion.mjs';
import {holdButton} from '../hold-button.mjs';
import {rigArm} from '../arm-ik.mjs';
import {canPlace} from './rules.mjs';

const $=id=>document.getElementById(id);
const auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const socket=window.io('/table',{autoConnect:false});
const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,innerWidth/innerHeight,.06,60);
const renderer=new T.WebGLRenderer({antialias:!matchMedia('(pointer:coarse)').matches});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;
$('view').append(renderer.domElement);
scene.background=new T.Color(0x343d4b);scene.fog=new T.FogExp2(0x354050,.046);
scene.add(new T.HemisphereLight(0xdfebff,0x59605a,2.4));
const sunlight=new T.DirectionalLight(0xffe9d2,3.6);sunlight.position.set(-3.6,6,1.1);sunlight.castShadow=true;
sunlight.shadow.mapSize.set(1024,1024);sunlight.shadow.normalBias=.025;scene.add(sunlight);
const mat=(color,roughness=.67,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const wood=mat(0x744834),trim=mat(0x292f39,.45,.32),floor=mat(0x353d46),boardMat=mat(0xceba91);
const tileMat=[mat(0xe6d4ac),mat(0xddc9a4)],highlight=mat(0xc6ec93);
const seatMat=[mat(0xbd4b4d),mat(0x427bcc)],pieceMat=[mat(0xe35354,.79),mat(0x478cdd,.79)];
const roundWall=mat(0x44515e),warm=mat(0xe1c88f,.34,.47);
function box(material,x,y,z,w,h,d,parent=scene){
 const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),material);
 mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
box(floor,0,-.13,0,21,.23,21);
box(roundWall,0,1.7,-5.5,13,3.6,.35);box(roundWall,0,1.7,5.5,13,3.6,.35);
for(const side of [-1,1]){
 box(trim,side*5.1,1.55,0,.25,3.4,12);
 for(let i=-5;i<=5;i++){
   box(warm,side*4.95,1.5,i,.05,2.3,.035);
   box(trim,i,1.48,side*5.27,.045,2.5,.035);
 }
 box(seatMat[side>0?0:1],0,.44,side*1.47,.72,.14,.61);
 box(seatMat[side>0?0:1],0,.85,side*1.75,.73,.81,.11);
 box(trim,0,.19,side*1.48,.09,.39,.09);
}
box(wood,0,.87,0,3.48,.19,1.79);
for(const x of [-1.46,1.46])for(const z of [-.68,.68])box(trim,x,.42,z,.105,.83,.105);
box(boardMat,0,.982,0,1.45,.07,1.45);
const cells=Array.from({length:9},(_,i)=>{
 const x=(i%3-1)*.46,z=(Math.floor(i/3)-1)*.46;
 const mesh=box(tileMat[(i+Math.floor(i/3))%2],x,1.025,z,.426,.021,.426);
 mesh.userData.index=i;
 return mesh;
});
const tray=(side,size)=>new T.Vector3(home(side)*(size===2?1.08:.85),.971,home(side)*[-.046,.28,.64][size-1]);
const home=side=>side===0?1:-1;
const rims=[],cupDetails=[];
for(const size of [1,2,3]){
 const top=.058+.030*size,base=top+.044,h=.135+.064*size;
 // A continuous cross-section from the inset paper bottom to the open rolled lip.
 const section=[
   [0,h-.006],[top-.010,h-.006],[top-.006,h],[top+.001,h],
   [top+.005,h-.012],[base-.006,.023],[base+.004,.013],
   [base+.008,.008],[base+.006,.003],[base-.001,.001],[base-.009,.005],
   [base-.012,.014],[top-.013,h-.019],[0,h-.019],
 ];
 rims[size]=new T.LatheGeometry(section.reverse().map(([x,y])=>new T.Vector2(x,y)),44);
 const seamCurve=new T.LineCurve3(new T.Vector3(base+.001,.019,0),new T.Vector3(top+.006,h-.017,0));
 cupDetails[size]={
   seam:new T.TubeGeometry(seamCurve,1,.0014,5,false),
   cap:new T.RingGeometry(Math.max(.01,top-.017),top-.014,44),
   height:h,
 };
}
const shadedPaper=[mat(0x9e3b43,.84),mat(0x34659e,.84)];
const bars=new T.BoxGeometry(.304,.065,.049),circle=new T.TorusGeometry(.12,.030,10,30);
function piece(side,size,game){
 const group=new T.Group();
 if(game==='cups'){
   const cup=new T.Mesh(rims[size],pieceMat[side]);cup.castShadow=cup.receiveShadow=true;group.add(cup);
   const detail=cupDetails[size],seam=new T.Mesh(detail.seam,shadedPaper[side]);
   const cap=new T.Mesh(detail.cap,shadedPaper[side]);cap.rotation.x=-Math.PI/2;cap.position.y=detail.height-.005;
   group.add(seam,cap);
 }else if(side===0){
   for(const angle of [-Math.PI/4,Math.PI/4]){
     const mesh=new T.Mesh(bars,pieceMat[side]);mesh.rotation.y=angle;mesh.position.y=.036;mesh.castShadow=true;group.add(mesh);
   }
 }else{
   const mesh=new T.Mesh(circle,pieceMat[side]);mesh.rotation.x=-Math.PI/2;mesh.position.y=.042;mesh.castShadow=true;group.add(mesh);
 }
 return group;
}
let state,offset=0,exiting=false,renderedGame,lastBoard='',moving=null,pendingSize=0;
const avatars=new Map(),pieces=new Map(),reserve=new Map(),held=new Map();
const goal=new T.Vector3(),target=new T.Vector3(),cameraTarget=new T.Vector3();
function enterActor(player){
 const root=originalSuitModel(suits[suitIndex(player.suit)],player.side?0x72afff:0xff8a82);
 const bones=new Map(),bodyMeshes=[];
 root.traverse(node=>{
   if(node.isBone)bones.set(node.name.toLowerCase(),node);
   if(!node.isMesh)return;
   node.castShadow=true;
   bodyMeshes.push(node);
 });
 const dir=home(player.side);
 root.rotation.y=dir>0?Math.PI:0;root.position.set(0,-.24,dir*1.43);
 for(const s of ['l','r']){
   bones.get('thigh_'+s).rotation.x=-1.36;bones.get('calf_'+s).rotation.x=1.36;
 }
 scene.add(root);return {root,bones,dir,bodyMeshes};
}
function setup(){
 renderedGame=state.game;
 for(const player of state.players){
   avatars.set(player.side,enterActor(player));
   const choices=[];
   for(let size=1;size<=3;size++){
     const model=piece(player.side,size,'cups');
     model.position.copy(tray(player.side,size));model.userData.size=size;scene.add(model);choices[size]=model;
   }
   reserve.set(player.side,choices);
 }
}
function syncPieces(){
 const key=JSON.stringify(state.board);
 if(key!==lastBoard){
   for(const model of pieces.values())model.removeFromParent();
   pieces.clear();lastBoard=key;
   for(const [i,entry] of state.board.entries()){
     if(!entry)continue;
     const model=piece(entry.side,entry.size,state.game);
     model.position.set(cells[i].position.x,1.036,cells[i].position.z);
     model.userData.index=i;scene.add(model);pieces.set(i,model);
   }
 }
 if(moving?.start!==state.move?.start){
   moving?.model.removeFromParent();moving=null;
   if(state.move){
     moving={...state.move,model:piece(state.move.side,state.move.size,state.game)};
     scene.add(moving.model);
   }
 }
}
const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const viewArm=new T.Group();
const sleeve=mat(0x263944),glove=mat(0x14252c);
const armSegments=[.094,.076,.081].map((radius,i)=>{
 const mesh=new T.Mesh(new T.CapsuleGeometry(radius,1,6,12),i===2?glove:sleeve);
 viewArm.add(mesh);return mesh;
});
scene.add(viewArm);
const armUp=new T.Vector3(0,1,0);
function armSegment(mesh,a,b){
 const length=a.distanceTo(b);
 mesh.position.copy(a).lerp(b,.5);
 mesh.quaternion.setFromUnitVectors(armUp,new T.Vector3().subVectors(b,a).normalize());
 mesh.scale.y=length;
}
function animateHands(now){
 viewArm.visible=false;
 for(const p of state.players){
   const a=avatars.get(p.side),dir=a.dir,selected=state.game==='cups'?p.selected:0;
   const thirdPerson=state.phase==='intro'||state.self!==p.side;
   for(const mesh of a.bodyMeshes)mesh.visible=thirdPerson;
   const active=moving?.side===p.side;
   const size=active?moving.size:selected;
   const relaxed=new T.Vector3(-.30,1.19,.29);
   const left=new T.Vector3(.35,1.20,.22);
   const base=tray(p.side,size||1);
   const introduction=state.phase==='intro',age=introduction?Math.max(0,now-state.start):9000;
   const entry=smooth(350+p.side*260,2480+p.side*260,age),sit=smooth(2400+p.side*260,3430+p.side*260,age);
   a.root.position.set((1-entry)*(p.side?.85:-.85),-.24*sit,dir*(1.43+(1-entry)*1.85));
   a.bones.get('spine_02').rotation.x=.20*sit;
   const walking=introduction&&entry>0&&entry<1;
   const clip=motion.walk.frames,frame=clip[Math.floor((age/1000%motion.walk.seconds)/motion.walk.seconds*clip.length)];
   for(const [key,index] of [['r',0],['l',6]]){
     a.bones.get('thigh_'+key).rotation.x=walking?frame[index]:-1.36*sit;
     a.bones.get('calf_'+key).rotation.x=walking?frame[index+1]:1.36*sit;
   }
   for(let i=1;i<=3;i++)reserve.get(p.side)[i].visible=state.game==='cups'&&p.stock[i]>0&&size!==i;
   let preview=held.get(p.side);
   if(selected&&!active){
     if(!preview||preview.size!==selected){
       preview?.model.removeFromParent();preview={size:selected,at:now,model:piece(p.side,selected,state.game)};
       held.set(p.side,preview);scene.add(preview.model);
     }
     const pickup=smooth(0,330,now-preview.at);
     goal.copy(base).lerp(target.set(dir*.27,1.20,dir*.98),pickup);
     goal.y+=Math.sin(pickup*Math.PI)*.12;
     preview.model.position.copy(goal);
     preview.model.rotation.z=Math.sin(pickup*Math.PI)*dir*.14;
   }else if(preview){preview.model.removeFromParent();held.delete(p.side);}
   if(active){
     const age=now-moving.start,duration=state.game==='cups'?850:550;
     const t=smooth(0,duration,age),tile=cells[moving.index].position;
     const from=state.game==='cups'?new T.Vector3(dir*.27,1.20,dir*.98):base.set(dir*.28,1.17,dir*1.12);
     goal.copy(from).lerp(target.set(tile.x,1.037,tile.z),t);
     goal.y+=Math.sin(t*Math.PI)*.24;
     moving.model.position.copy(goal);
     moving.model.rotation.z=state.game==='cups'?Math.sin(t*Math.PI)*dir*.11:0;
   }
   if(size){
     // Follow the player's grip to the selected square while the lower body stays at their seat.
     const reach=Math.max(0,Math.abs(a.root.position.z-goal.z)-.47);
     a.root.position.z-=dir*reach;
     a.root.position.x=goal.x+.15*dir;
     a.root.updateMatrixWorld(true);
     const gripHeight=state.game==='cups'?.10:.034;
     const grip=goal.clone();grip.y+=gripHeight;grip.x-=dir*.095;
     rigArm(a.root,a.bones,'r',a.root.worldToLocal(grip));
     const hand=a.bones.get('hand_r').getWorldPosition(new T.Vector3());
     hand.y-=gripHeight;hand.x+=dir*.095;
     const release=active?smooth(state.game==='cups'?690:430,state.game==='cups'?850:550,now-moving.start):0;
     const prop=active?moving.model:preview.model;
     prop.position.copy(thirdPerson?hand:goal).lerp(goal,release);
     if(!thirdPerson&&release<1){
       const shoulder=new T.Vector3(dir*.53,1.31,dir*1.64);
       const tip=new T.Vector3(goal.x+dir*.065,goal.y+gripHeight,goal.z+dir*.065);
       const elbow=shoulder.clone().lerp(tip,.52);elbow.x+=dir*.12;elbow.y-=.065;
       const wrist=tip.clone().lerp(elbow,.22);
       armSegment(armSegments[0],shoulder,elbow);armSegment(armSegments[1],elbow,wrist);armSegment(armSegments[2],wrist,tip);
       viewArm.visible=true;
     }

   }else rigArm(a.root,a.bones,'r',relaxed);
   rigArm(a.root,a.bones,'l',left);
 }
}
function view(now){
 const side=home(state.self);
 if(state.phase==='intro'){
   const age=Math.max(0,now-state.start);
   if(age<2800){
     const t=smooth(0,2800,age);
     camera.position.set(4.25-t*1.2,2.57+t*.10,4.25-t*1.15);
     cameraTarget.set(0,1.06,0);
   }else if(age<5450){
     const t=smooth(2800,5450,age);
     camera.position.set(-2.5+t*.47,1.59+t*.65,-1.2+1.9*t);
     cameraTarget.set(0,1.17,0);
   }else{
     const t=smooth(5450,9000,age);
     camera.position.set(.84*(1-t),T.MathUtils.lerp(3.03,1.93,t),side*T.MathUtils.lerp(2.9,1.48,t));
     cameraTarget.set(0,1.02,0);
   }
 }else{
   const portrait=innerWidth<innerHeight;
   camera.position.set(0,portrait?2.04:1.93,side*(portrait?1.69:1.48));
   cameraTarget.set(0,1.02,0);
 }
 const fov=innerWidth<innerHeight?78:state.phase==='intro'&&now-state.start<5450?46:64;
 if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
 camera.lookAt(cameraTarget);
}
const resultCard=document.createElement('div');
resultCard.className='table-result';resultCard.hidden=true;resultCard.setAttribute('role','status');
document.body.append(resultCard);
let lastResult='',resultAudio;
document.addEventListener('pointerdown',()=>{
 resultAudio??=new AudioContext();
 if(resultAudio.state==='suspended')resultAudio.resume();
});
document.addEventListener('keydown',()=>{
 resultAudio??=new AudioContext();
 if(resultAudio.state==='suspended')resultAudio.resume();
});
function showResult(s){
 const result=s.phase==='roundResult'||s.phase==='complete';
 resultCard.hidden=!result;
 const key=s.round+'-'+s.phase;
 if(!result||key===lastResult)return;
 lastResult=key;
 const tone=s.winner===null?'draw':s.winner===s.self?'win':'loss';
 resultCard.dataset.tone=tone;
 const title=document.createElement('strong'),details=document.createElement('span');
 title.textContent={win:'勝利',loss:'敗北',draw:'引き分け'}[tone];
 details.textContent=s.game==='cups'?'赤 '+s.score[0]+' — '+s.score[1]+' 青':'第 '+s.round+' 局';
 resultCard.replaceChildren(title,details);
 if(resultAudio){
   const notes=tone==='win'?[392,523,659,784]:tone==='loss'?[392,294,196]:[392,440];
   notes.forEach((frequency,i)=>{
     const at=resultAudio.currentTime+i*.105,osc=resultAudio.createOscillator(),env=resultAudio.createGain();
     osc.type='triangle';osc.frequency.value=frequency;
     env.gain.setValueAtTime(.085,at);env.gain.exponentialRampToValueAtTime(.001,at+.26);
     osc.connect(env).connect(resultAudio.destination);osc.start(at);osc.stop(at+.27);
   });
 }
 resultCard.animate([{opacity:0,scale:'.77'},{opacity:1,scale:'1.04',offset:.45},{opacity:1,scale:'1'}],{duration:510,easing:'ease-out'});
}
function updateUI(){
 const my=state.players.find(p=>p.side===state.self);
 const other=state.players.find(p=>p.side!==state.self);
 const cups=state.game==='cups',intro=state.phase==='intro',play=state.phase==='play';
 $('title').textContent=cups?'カップゲーム':'○×ゲーム';
 $('score').textContent=cups?'赤 '+state.score[0]+'  ·  '+state.score[1]+' 青':'第 '+Math.max(1,state.round)+' 局';
 $('intro').hidden=!intro;document.body.classList.toggle('intro',intro);
 $('votes').textContent=state.players.filter(p=>p.skip).length+'/2';
 $('skip').disabled=my.skip;
 if(!intro||my.skip)introHold.end();
 showResult(state);
 $('sizes').hidden=!cups||(!play&&state.phase!=='placing');
 for(const button of document.querySelectorAll('[data-size]')){
   const size=Number(button.dataset.size);
   button.querySelector('output').textContent=my.stock[size];
   button.disabled=!play||state.turn!==state.self||my.stock[size]===0;
   button.setAttribute('aria-pressed',String(my.selected===size));
 }
 const name=state.winner===state.self?my.name:other.name;
 $('status').textContent=state.phase==='complete'?name+' の勝利！':state.phase==='roundResult'?(state.winner===null?'引き分け':name+' がこの局を獲得'):
   state.phase==='placing'?'配置中…':play?(state.turn===state.self?(cups&&!my.selected?'カップを選んでください':'置くマスを選んでください'):other.name+' の手番'):'相手を待っています';
 for(const [i,cell] of cells.entries())cell.material=state.line?.includes(i)?highlight:tileMat[(i+Math.floor(i/3))%2];
}
const pointer=new T.Vector2(),ray=new T.Raycaster();
function pick(e){
 if(state?.phase!=='play'||state.turn!==state.self)return;
 const my=state.players.find(p=>p.side===state.self),bounds=renderer.domElement.getBoundingClientRect();
 pointer.set((e.clientX-bounds.left)/bounds.width*2-1,1-(e.clientY-bounds.top)/bounds.height*2);
 ray.setFromCamera(pointer,camera);
 const size=state.game==='cups'?(pendingSize||my.selected):1;
 const tile=ray.intersectObjects(cells,false)[0]?.object.userData.index;
 if(canPlace(state.board,my.stock,state.game,tile,size)){socket.emit('tablePlace',tile);return;}
 const ownCups=state.game==='cups'?reserve.get(state.self).filter(model=>model.visible):[];
 const hit=ray.intersectObjects([...pieces.values(),...ownCups],true)[0];
 const data=hit?.object.parent.userData;
 if(data?.size){chooseSize(data.size);return;}
 if(canPlace(state.board,my.stock,state.game,data?.index,size))socket.emit('tablePlace',data.index);
}
function chooseSize(size){
 pendingSize=size;
 socket.emit('tableSelect',size);
}
renderer.domElement.addEventListener('click',pick);
for(const button of document.querySelectorAll('[data-size]'))button.onclick=()=>chooseSize(Number(button.dataset.size));
const introHold=holdButton($('skip'),pressed=>socket.emit('tableSkipHold',pressed));
function exit(){
 if(exiting)return;exiting=true;
 if(parent!==window)parent.postMessage({type:'table-return'},location.origin);else location.href='/';
}
$('leave').onclick=()=>{socket.emit('tableLeave');exit();};
socket.on('connect',()=>socket.emit('tableJoin',auth,error=>{if(error)$('status').textContent=error;}));
socket.on('tableEnd',exit);socket.on('disconnect',exit);
socket.on('tableState',snapshot=>{
 state=snapshot;offset=snapshot.now-Date.now();
 if(state.phase!=='play'||state.turn!==state.self||state.players.find(p=>p.side===state.self).selected===pendingSize)pendingSize=0;
 if(!renderedGame)setup();syncPieces();updateUI();
});
addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();});
document.addEventListener('keydown',event=>{
 const n=Number(event.key);
 if(state?.phase==='play'&&n>=1&&n<=9)socket.emit('tablePlace',n-1);
});
renderer.setAnimationLoop(()=>{
 if(state){const now=Date.now()+offset;view(now);animateHands(now);}
 else{camera.position.set(2.4,3.5,3.1);camera.lookAt(0,.96,0);}
 renderer.render(scene,camera);
});
if(auth.match)socket.connect();else $('status').textContent='ロビーから参加してください';
