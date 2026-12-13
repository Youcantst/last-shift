import * as T from 'three';
import {buildVenue,skier} from './venue.mjs';
import {skiSound} from './sound.mjs';
import {clamp,lip,windowStart,laneX,skis,rampY,snowY} from './course.mjs';

const $=id=>document.getElementById(id),meters=value=>(value/1000).toFixed(3)+' m';
const auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const sound=skiSound(),pressed=new Set();
let state,socket,offset=0,frameAt=0,roundSignature='',lastCue='',lastPhase='',lastResult='';
const tap=()=>{sound.unlock();if(state?.phase==='play'&&!document.querySelector('dialog[open]'))socket.emit('skiJump');};
const formatDate=new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'});
function rows(element,records){
 $(element).replaceChildren(...records.map(record=>{
   const row=document.createElement('tr');
   for(const value of record){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}
   return row;
 }));
}
function exit(){
 socket?.disconnect();
 if(parent!==window)parent.postMessage({type:'ski-return'},location.origin);
 else location.href='/';
}
$('exit').onclick=exit;
$('music').onclick=()=>{$('music').textContent=sound.toggle()?'音 オン':'音 オフ';};
document.addEventListener('pointerdown',()=>sound.unlock(),{once:true,capture:true});
document.addEventListener('keydown',e=>{
 sound.unlock();
 if(document.querySelector('dialog[open]')||e.target instanceof HTMLButtonElement)return;
 if(['KeyA','KeyD','KeyW','KeyS','Space'].includes(e.code))e.preventDefault();
 if(e.code==='Space'&&!e.repeat)tap();
 pressed.add(e.code);
});
document.addEventListener('keyup',e=>pressed.delete(e.code));
window.addEventListener('blur',()=>pressed.clear());
for(const button of document.querySelectorAll('[data-key]')){
 const key=button.dataset.key;
 button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);pressed.add(key);};
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>pressed.delete(key));
}
$('jump').onpointerdown=e=>{e.preventDefault();tap();};
async function ranking(){
 if(!$('ranking').open)$('ranking').showModal();
 $('rankStatus').textContent='読み込み中…';
 try{
   const req=await fetch('./records',{cache:'no-store'});
   if(!req.ok)throw Error('records');
   const board=await req.json();
   rows('records',board.map(r=>[r.rank,r.name,meters(r.distance),formatDate.format(r.at)]));
   $('rankStatus').textContent=board.length?'':'まだ記録がありません';
 }catch{$('rankStatus').textContent='ランキングを取得できませんでした';}
}
$('rank').onclick=$('resultRank').onclick=ranking;
$('rankClose').onclick=()=>$('ranking').close();
function shop(){
 if(!state||!['waiting','result'].includes(state.phase))return;
 if(!$('store').open)$('store').showModal();
 drawShop();
}
function drawShop(){
 const {coins,selected,owned}=state.stats;
 $('wallet').textContent=coins.toLocaleString()+' コイン　·　すべての板は同じ性能';
 $('boards').replaceChildren(...skis.map(s=>{
   const button=document.createElement('button'),stripe=document.createElement('i');
   stripe.style.setProperty('--ski-color','#'+s.color.toString(16));
   button.append(stripe,s.name,selected===s.id?'装備中':owned.includes(s.id)?'装備する':s.cost+' コイン');
   button.disabled=s.id===selected||(!owned.includes(s.id)&&s.cost>coins);
   button.onclick=()=>{
     button.disabled=true;
     socket.timeout(4000).emit('skiEquip',s.id,(err,message)=>{
       $('shopStatus').textContent=message||(err?'接続を確認してください':'装備しました');
       if(err||message)drawShop();else sound.cue('shop');
     });
   };
   return button;
 }));
}
$('shop').onclick=$('resultShop').onclick=shop;
$('shopClose').onclick=()=>$('store').close();
$('next').onclick=()=>{
 if(state?.maxRounds>1&&state.round===state.maxRounds){exit();return;}
 socket.emit('skiContinue');
 $('next').disabled=true;
 $('next').textContent='待機中…';
};

function showResult(me){
 const key=state.round+'-'+me.run.distance;
 if(lastResult!==key){
   lastResult=key;
   $('resultTitle').textContent=state.maxRounds===1?'ジャンプ結果':state.round===state.maxRounds?'最終結果':'第'+state.round+'本の結果';
   $('resultNote').textContent=me.run.distance?
     [me.run.clean?'きれいな着地':'着地', '+'+state.reward+' コイン',state.personalBest?'自己ベスト更新':'',state.rank?'ランキング '+state.rank+'位':''].filter(Boolean).join('　·　')
     :'踏み切り失敗　·　0.000 m';
   const sorted=state.players.map(p=>({...p,total:p.results.reduce((a,b)=>a+b,0)})).sort((a,b)=>b.total-a.total);
   rows('standings',sorted.map((p,i)=>[i+1,p.name,meters(p.run.distance),meters(p.total)]));
   if(!$('results').open)$('results').showModal();
 }
 $('next').disabled=Boolean(me.ready);
 $('next').textContent=me.ready?'待機中…':state.maxRounds===1?'もう一度':state.round===state.maxRounds?'ロビーへ':'次のジャンプ';
}
function startView(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,innerWidth/innerHeight,.05,540);
 scene.background=new T.Color(0x87bbdf);scene.fog=new T.FogExp2(0x98beda,.0026);
 const renderer=new T.WebGLRenderer({antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.15:1.6));
 renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 $('world').append(renderer.domElement);
 scene.add(new T.HemisphereLight(0xd2efff,0x60748e,2.4));
 const sun=new T.DirectionalLight(0xffebce,2.8);
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.03;
 Object.assign(sun.shadow.camera,{left:-26,right:26,top:27,bottom:-27,far:145});
 scene.add(sun,sun.target);
 const look=new T.Vector3(0,41,-12),desired=new T.Vector3(0,59,7),target=new T.Vector3();
 camera.position.copy(desired);camera.lookAt(look);
 addEventListener('resize',()=>{
   renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 });
 let actors,last=performance.now();
 function render(now){
   requestAnimationFrame(render);
   const dt=Math.min(.06,(now-last)/1000);last=now;
   if(state){
     if(!actors){
       buildVenue(scene,state.players.length);
       actors=state.players.map((_,i)=>skier(scene,i));
     }
     const me=state.players.find(p=>p.id===state.self),meIndex=me.lane,p=me.run;
     const age=state.phase==='play'?clamp((now-frameAt)/1000,0,.085):0;
     const key=state.round+':'+state.phase;
     if(roundSignature!==key){roundSignature=key;if(state.phase==='count')camera.position.set(laneX(meIndex,actors.length),p.y+3.2,5.4);}
     for(const [i,item] of state.players.entries()){
       const run=item.run,actor=actors[i],z=run.z+(run.done?0:age*run.v);
       const y=run.phase==='air'?run.y+run.vy*age:run.phase==='run'?rampY(Math.min(z,lip)):run.phase==='runout'?snowY(z):run.y;
       target.set(laneX(i,actors.length)+run.x,y+.03,-z);
       actor.root.position.lerp(target,1-Math.exp(-dt*18));
       if(state.phase==='count')actor.root.position.copy(target);
       actor.root.visible=!item.left;actor.pose(run,dt);
       actor.boardMaterial.color.setHex(skis.find(s=>s.id===item.board)?.color??skis[0].color);
     }
     const own=actors[meIndex].root.position,air=p.phase==='air';
     desired.set(own.x+(p.done?2.2:0),own.y+(air?3.1:2.28),own.z+(air?6.65:5.6));
     target.set(own.x,own.y+(air?-.95:.12),own.z-(air?13:10));
     camera.position.lerp(desired,1-Math.exp(-dt*9));look.lerp(target,1-Math.exp(-dt*10));camera.lookAt(look);
     sun.target.position.copy(own);sun.position.copy(own).add(desired.set(-28,61,18));
     drawHud(me,age,now);
   }
   renderer.render(scene,camera);
 }
 requestAnimationFrame(render);
}
function drawHud(me,age,now){
 const p=me.run,play=state.phase==='play',estimate=p.z+(play&&!p.done?age*p.v:0);
 const showing=play&&p.phase==='run'&&estimate>=windowStart&&estimate<lip;
 $('metrics').hidden=false;$('timing').hidden=!showing;
 $('needle').style.left=100*clamp((lip-estimate)/(lip-windowStart),0,1)+'%';
 $('round').textContent=state.maxRounds===1?'個人記録':Math.max(1,state.round)+' / 5 本';
 const distance=p.phase==='air'?Math.max(0,estimate-p.launch)*1000:p.distance;
 $('distance').textContent=meters(distance);
 $('speed').textContent=Math.round(p.v*3.6)+' km/h';
 let banner='';
 if(state.phase==='waiting')banner='選手を待機中';
 else if(state.phase==='count')banner=String(clamp(Math.ceil((state.goAt-Date.now()-offset)/1000),1,3));
 else if(Date.now()+offset<state.goAt+710)banner='GO!';
 else if(p.phase==='crash'&&!p.done)banner='0.000 m';
 $('count').textContent=banner;$('count').hidden=!banner;
 if(banner!==lastCue){
   if(/^[1-3]$/.test(banner))sound.cue('count');
   if(banner==='GO!')sound.cue('go');
   lastCue=banner;
 }
 if(p.phase!==lastPhase){
   if(p.phase==='air')sound.cue('jump');
   if(p.phase==='runout')sound.cue(state.personalBest?'best':'land');
   if(p.phase==='crash')sound.cue('crash');
   lastPhase=p.phase;
 }
}
if(!auth.match){
 $('count').hidden=true;$('shop').hidden=true;$('mode').textContent='上位50件';
 ranking();
}else{
 try{startView();}catch(e){$('count').textContent='3D描画を初期化できませんでした';throw e;}
 $('hint').hidden=false;$('touch').hidden=!matchMedia('(pointer:coarse)').matches;
 socket=window.io('/ski');
 let key=localStorage.getItem('last-shift-ski-key');
 if(!/^[a-f0-9]{64}$/.test(key||'')){
   key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
   localStorage.setItem('last-shift-ski-key',key);
 }
 socket.on('connect',()=>socket.emit('skiJoin',{...auth,key},error=>{if(error){$('count').hidden=false;$('count').textContent=error;}}));
 socket.on('skiEnd',exit);
 socket.on('skiState',next=>{
   const walletChanged=JSON.stringify(state?.stats)!==JSON.stringify(next.stats);
   state=next;offset=state.now-Date.now();frameAt=performance.now();
   if(state.phase==='count'&&!lastCue)sound.unlock();
   $('mode').textContent=state.maxRounds===1?'記録更新':'対決';
   $('shop').disabled=!['waiting','result'].includes(state.phase);
   if($('store').open&&walletChanged)drawShop();
   const me=state.players.find(p=>p.id===state.self);
   if(state.phase==='result')showResult(me);
   else {
     lastResult='';
     if($('results').open)$('results').close();
     if($('store').open&&state.phase!=='waiting')$('store').close();
   }
 });
 setInterval(()=>{
   if(!socket.connected||state?.phase!=='play')return;
   const menu=document.querySelector('dialog[open]');
   socket.volatile.emit('skiInput',{lean:menu?0:Number(pressed.has('KeyW'))-Number(pressed.has('KeyS')),
     side:menu?0:Number(pressed.has('KeyD'))-Number(pressed.has('KeyA'))});
 },45);
}
