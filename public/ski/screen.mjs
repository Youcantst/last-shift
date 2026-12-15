import {holdButton} from '../hold-button.mjs';
import {replayPose} from './replay.mjs';
import * as T from 'three';
import {buildVenue} from './venue.mjs';
import {skier} from './skier.mjs';
import {openRanking} from './ranking.mjs';
import {skiOrbit} from './orbit.mjs';
import {skiSound} from './sound.mjs';
import {clamp,lip,windowStart,laneX,skis,snowY,stadium} from './course.mjs';

const $=id=>document.getElementById(id),meters=value=>(value/1000).toFixed(3)+' m';
const auth=Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
const sound=skiSound(),pressed=new Set();
const loadReplay=id=>fetch('/ski/replay/'+encodeURIComponent(id)).then(response=>{
 if(!response.ok)throw Error('replay');
 return response.json();
});
const replayReady=auth.ghost?loadReplay(auth.ghost).catch(()=>null):null;
let state,socket,previousState,offset=0,frameAt=0,lastCue='',lastPhase='',lastResult='';
let skippedIntro=false,skippedFinish=false;
function movie(p,until){
 if(state.phase==='count'&&until>3.12&&!skippedIntro)return 'intro';
 if(state.phase==='play'&&['runout','cheer','crash'].includes(p.phase)&&!skippedFinish)return 'finish';
 return '';
}
function currentMovie(){
 const p=state?.players.find(item=>item.id===state.self)?.run;
 return p?movie(p,(state.goAt-Date.now()-offset)/1000):'';
}
const skipHold=holdButton($('skip'),null,{onComplete:()=>{
 if(currentMovie())tap(true);
}});
function tap(skip=false){
 sound.unlock();
 if(!state||document.querySelector('dialog[open]'))return;
 const showing=currentMovie();
 if(showing&&!skip){skipHold.begin();return;}
 if(showing==='intro'){skippedIntro=true;socket.emit('skiSkipIntro');return;}
 if(showing==='finish'){skippedFinish=true;return;}
 if(state.phase==='play')socket.emit('skiJump');
}
function rows(element,records){
 $(element).replaceChildren(...records.map(record=>{
   const row=document.createElement('tr');
   for(const value of record){const cell=document.createElement('td');cell.textContent=value;row.append(cell);}
   return row;
 }));
}
function exit(record){
 socket?.disconnect();
 if(parent!==window)parent.postMessage({type:'ski-return',record:typeof record==='string'?record:undefined},location.origin);
 else location.href='/';
}
$('exit').onclick=()=>exit();
$('music').onclick=()=>{$('music').textContent=sound.toggle()?'音 オン':'音 オフ';};
document.addEventListener('pointerdown',()=>sound.unlock(),{once:true,capture:true});
document.addEventListener('contextmenu',e=>{if(e.target.closest('button,canvas'))e.preventDefault();});
document.addEventListener('keydown',e=>{
 if(e.code==='F2'&&parent!==window){
   e.preventDefault();
   if(!e.repeat){
     pressed.clear();skipHold.end();
     parent.postMessage({type:'ski-admin'},location.origin);
   }
   return;
 }
 sound.unlock();
 if(document.querySelector('dialog[open]')||(e.code==='Space'&&e.target instanceof HTMLButtonElement))return;
 if(['KeyA','KeyD','KeyW','KeyS','Space'].includes(e.code))e.preventDefault();
 if(e.code==='Space'&&!e.repeat)tap();
 pressed.add(e.code);
});
document.addEventListener('keyup',e=>{pressed.delete(e.code);if(e.code==='Space')skipHold.end();});
window.addEventListener('blur',()=>pressed.clear());
for(const button of document.querySelectorAll('[data-key]')){
 const key=button.dataset.key;
 button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);pressed.add(key);};
 for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,()=>pressed.delete(key));
}
$('jump').onpointerdown=e=>{e.preventDefault();$('jump').setPointerCapture(e.pointerId);tap();};
for(const type of ['pointerup','pointercancel','lostpointercapture'])$('jump').addEventListener(type,skipHold.end);
const ranking=()=>openRanking($('ranking'),$('records'),$('rankStatus'),parent!==window?record=>exit(record):undefined);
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
$('results').addEventListener('cancel',e=>e.preventDefault());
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
     :'今回の記録は無効です';
   const sorted=state.players.map(p=>({...p,total:p.results.reduce((a,b)=>a+b,0)})).sort((a,b)=>b.total-a.total);
   rows('standings',sorted.map((p,i)=>[i+1,p.name,p.run.invalid?'無効':meters(p.run.distance),meters(p.total)]));
   if(!$('results').open)$('results').showModal();
 }
 $('next').disabled=Boolean(me.ready);
 $('next').textContent=me.ready?'待機中…':state.maxRounds===1?'もう一度':state.round===state.maxRounds?'ロビーへ':'次のジャンプ';
}
function startView(){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,innerWidth/innerHeight,.12,2100);
 scene.background=new T.Color(0xb9d1e5);scene.fog=new T.FogExp2(0xb6cbdc,.00086);
 const mobile=matchMedia('(pointer:coarse)').matches;
 const renderer=new T.WebGLRenderer({antialias:!mobile});
 let pixelRatio=Math.min(devicePixelRatio,mobile?1:1.4);
 renderer.setPixelRatio(pixelRatio);
 renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 $('world').append(renderer.domElement);
 const orbit=skiOrbit(renderer.domElement,()=>{
   if(!state||state.phase==='waiting')return false;
   const own=state.players.find(p=>p.id===state.self);
   return Boolean(own&&!movie(own.run,(state.goAt-Date.now()-offset)/1000));
 });
 renderer.shadowMap.autoUpdate=false;
 scene.add(new T.HemisphereLight(0xb9d9ff,0x84949f,1.58));
 const sun=new T.DirectionalLight(0xffe4c2,3.2);
 sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:1536,mobile?1024:1536);sun.shadow.normalBias=.045;
 Object.assign(sun.shadow.camera,{left:-31,right:31,top:31,bottom:-31,far:155});
 scene.add(sun,sun.target);
 const look=new T.Vector3(),desired=new T.Vector3(),target=new T.Vector3(),impact=new T.Vector3();
 const head=new T.Vector3(),orbitTarget=new T.Vector3();
 addEventListener('resize',()=>{
   renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 });
 let actors,ghost,ghostRun,lanes,last=performance.now(),shot='',attempt,shadowAt=0,hudAt=0,slowFrames=0;
 function render(now){
   requestAnimationFrame(render);
   const elapsed=now-last,dt=Math.min(.10,elapsed/1000);last=now;
   if(elapsed>25&&elapsed<150)slowFrames++;
   else slowFrames=Math.max(0,slowFrames-2);
   if(slowFrames>=30&&pixelRatio>.76){
     pixelRatio=Math.max(.75,pixelRatio*.84);
     renderer.setPixelRatio(pixelRatio);
     slowFrames=0;
   }
   if(state){
     if(!actors){
       lanes=state.players.length;
       buildVenue(scene,lanes);
       actors=state.players.map(p=>skier(scene,p));
       if(state.ghost)(replayReady??loadReplay(state.ghost)).then(replay=>{
         if(!replay)throw Error('replay');
         const ghostMaterial=new T.MeshBasicMaterial({color:0x70eaff,opacity:.46,transparent:true,depthWrite:false});
         const actor=skier(scene,{suit:replay.suit,slot:0,lane:0},ghostMaterial);
         ghost={actor,replay};actor.root.visible=false;
       }).catch(()=>{$('ghostDelta').textContent='ゴーストを読み込めませんでした';$('ghostDelta').hidden=false;});

     }
     const me=state.players.find(p=>p.id===state.self),meIndex=me.lane,p=me.run;
     const age=state.phase==='play'?clamp((now-frameAt)/1000,0,.085):0;
     const reset=attempt!==state.attempt;
     if(reset){attempt=state.attempt;orbit.reset();}
     for(const [i,item] of state.players.entries()){
       const run=item.run,actor=actors[i],predicted=run.z+(run.done?0:age*run.v);
       const previous=previousState?.players[i]?.run;
       const canInterpolate=state.phase==='play'&&previous&&previousState.attempt===state.attempt
         && previous.phase===run.phase&&previous.time<run.time&&state.now-previousState.now<200;
       const blend=canInterpolate?clamp(age*1000/(state.now-previousState.now),0,1):1;
       const progress=canInterpolate?T.MathUtils.lerp(previous.z,run.z,blend):predicted;
       const z=run.phase==='run'?Math.min(lip,progress):progress;
       const flying=run.phase==='air'||run.phase==='miss';
       const height=canInterpolate?T.MathUtils.lerp(previous.y,run.y,blend):run.y+run.vy*age;
       const y=flying?Math.max(snowY(z),height):snowY(z);
       const x=canInterpolate?T.MathUtils.lerp(previous.x,run.x,blend):run.x;
       target.set(laneX(i,lanes)+x,y+.025,-z);
       const cinematicCut=(actor.phase==='air'&&run.phase==='runout')||(actor.phase==='run'&&flying)||(actor.phase==='miss'&&run.phase==='crash');
       actor.phase=run.phase;
       if(reset)actor.resetPose();
       if(reset||cinematicCut||state.phase==='count')actor.root.position.copy(target);
       else actor.root.position.lerp(target,1-Math.exp(-dt*24));
       actor.root.visible=!item.left;actor.pose(run,dt);
       actor.boardMaterial.color.setHex(skis.find(s=>s.id===item.board)?.color??skis[0].color);
     }
     if(ghost){
       const elapsed=state.phase==='waiting'||state.phase==='count'?0:Math.min(state.elapsed+age,ghost.replay.frames.length*.025);
       ghostRun=replayPose(ghost.replay.frames,elapsed);
       ghost.actor.root.visible=true;
       ghost.actor.root.position.set(laneX(meIndex,lanes)+ghostRun.x,ghostRun.y+.025,-ghostRun.z);
       if(reset)ghost.actor.resetPose();
       ghost.actor.pose(ghostRun,dt);
     }
     const own=actors[meIndex].root.position,until=(state.goAt-Date.now()-offset)/1000;
     const showing=movie(p,until);
     let view='ride',fov=57+clamp(p.v/48,0,1)*10,caption='';
     const gateBlend=clamp(p.z/12,0,1);
     desired.set(own.x+.38,own.y+2.65+gateBlend,own.z+3.15+gateBlend*2.55);
     target.set(own.x,own.y+.95,own.z-2.8);
     if(state.phase==='waiting'||(showing==='intro'&&until>6.02)){
       view='overview';caption='アルパイン・ジャンプ台';
       const pan=clamp((9.7-until)/3.68,0,1),side=meIndex<(actors.length-1)/2?-1:1;
       desired.set(side*(36-pan*12),own.y+17-pan*5,37-pan*14);
       target.set(own.x*.4,own.y-25,-119);fov=59;
     }else if(showing==='intro'&&until>4.35){
       view='lip';caption='踏み切り台';
       const pan=clamp((6.02-until)/1.67,0,1);
       desired.set(63+pan*9,snowY(lip)+21,-lip+25-pan*7.2);
       target.set(0,snowY(lip)-4,-lip+18);fov=52;
     }else if(showing==='intro'){
       view='gate';caption='スタートゲート';
       const pan=clamp((4.35-until)/1.23,0,1);
       desired.set(own.x+2.18-pan*.53,own.y+1.85+pan*.25,own.z-3.5+pan*.62);
       target.set(own.x,own.y+1.07,own.z+.15);fov=52;
     }else if(p.phase==='air'||p.phase==='miss'){
       view='air';
       const flight=clamp((p.z-(p.launch??lip))/50,0,1);
       desired.set(own.x+1.4-flight*.70,own.y+3.85-flight*.70,own.z+4.3+flight*1.95);
       target.set(own.x,own.y+.74,own.z-.7);
       fov=55;
     }else if(showing==='finish'&&p.phase==='runout'){
       const since=Math.max(0,p.time-p.landTime);
       view=since<1.75?'touchdown':'stadium';
       caption=since<1.75?'着地':'フィニッシュ滑走';
       if(view==='touchdown'){
         desired.set(own.x+6.5-since*1.25,own.y+2.55+since*.34,own.z-4.4+since*2.5);
         fov=50-since*6;
       }else{
         const closing=clamp((stadium-p.z)/48,0,1);
         desired.set(own.x-4.0-closing*4.8,own.y+2.38+closing*3.1,own.z-5-closing*4.2);
         fov=45+closing*11;
       }
       target.set(own.x,own.y+1.02,own.z);
     }else if(showing==='finish'&&p.phase==='cheer'){
       view='cheer';caption='フィニッシュ';
       const pan=clamp((p.time-p.cheerAt)*.5,0,1);
       desired.set(own.x-3.45+pan*1.5,own.y+2.28,own.z-5.8+pan*1.06);
       target.set(own.x,own.y+1.1,own.z);fov=41-pan*4;
     }else if(p.phase==='crash'){
       view=showing?'crash':'ride';caption=showing?'記録無効':'';
       actors[meIndex].crashPosition(impact);
       desired.set(impact.x+(showing?4.25:.38),impact.y+2.65,impact.z+(showing?4.3:5.7));
       target.copy(impact);fov=49;
     }
     if(showing&&orbit.active)orbit.reset();
     if(orbit.active&&!showing){
       view='orbit';caption='';
       actors[meIndex].headPosition(head);
       const radius=orbit.distance*Math.cos(orbit.pitch);
       orbitTarget.set(Math.sin(orbit.yaw)*radius,Math.sin(orbit.pitch)*orbit.distance,Math.cos(orbit.yaw)*radius);
       desired.copy(head).add(orbitTarget);target.copy(head);fov=55;
     }
     // The camera moves back along an uphill slope. Clamp against the actual
     // surface beneath the lens, including after interpolation.
     const cut=reset||view!==shot;
     if(cut||view==='air'||view==='orbit'||view==='ride'){camera.position.copy(desired);look.copy(target);camera.fov=fov;}
     else{
       camera.position.lerp(desired,1-Math.exp(-dt*(view==='ride'?18:9)));
       look.lerp(target,1-Math.exp(-dt*13));
       camera.fov=T.MathUtils.lerp(camera.fov,fov,1-Math.exp(-dt*8));
     }
     shot=view;
     camera.position.y=Math.max(camera.position.y,snowY(-camera.position.z)+1.15);
     camera.updateProjectionMatrix();camera.lookAt(look);
     if(reset||(now>=shadowAt&&state.phase!=='result')){
       shadowAt=now+(mobile?62:44);
       sun.target.position.copy(own);sun.position.copy(own).add(desired.set(-47,77,-38));
       renderer.shadowMap.needsUpdate=true;
     }
     if(now>=hudAt){
       hudAt=now+48;
       $('shot').textContent=caption;$('shot').hidden=!caption||state.phase==='result';
       $('skip').hidden=!showing;
       $('jump').textContent=showing?'長押しでスキップ':p.phase==='air'?'着地':'ジャンプ';
       document.body.classList.toggle('cinema',Boolean(caption)&&state.phase!=='result');
       drawHud(me,age);
       if(ghostRun){
         const delta=me.run.z-ghostRun.z;
         $('ghostDelta').textContent=ghost.replay.name+'　'+(delta>=0?'+':'')+delta.toFixed(1)+' m';
         $('ghostDelta').hidden=false;
       }
     }
   }
   renderer.render(scene,camera);
 }
 requestAnimationFrame(render);
}
function drawHud(me,age){
 const p=me.run,play=state.phase==='play',estimate=p.z+(play&&!p.done?age*p.v:0);
 const showing=play&&p.phase==='run'&&estimate>=windowStart;
 const armed=p.timing!==undefined;
 $('timing').classList.toggle('armed',armed);
 $('timingLabel').textContent=armed?'踏み切りセット':'踏み切りゾーン';
 $('metrics').hidden=false;$('timing').hidden=!showing;
 $('needle').style.left=100*clamp((lip-estimate)/(lip-windowStart),0,1)+'%';
 $('round').textContent=state.maxRounds===1?'個人記録':Math.max(1,state.round)+' / 5 本';
 const distance=p.phase==='air'?Math.max(0,estimate-p.launch)*1000:p.distance;
 $('distance').textContent=meters(p.invalid?0:distance);
 $('balance').hidden=!play||p.balance<.45||p.invalid||!['run','air'].includes(p.phase);
 $('balanceFill').style.height=100*(p.balance||0)+'%';
 sound.motion(p.v,p.phase);
 $('speed').textContent=Math.round(p.v*3.6)+' km/h';
 let banner='';
 if(state.phase==='waiting')banner='選手を待機中';
 else if(state.phase==='count'&&state.goAt-Date.now()-offset<=3050)banner=String(clamp(Math.ceil((state.goAt-Date.now()-offset)/1000),1,3));
 else if(play&&Date.now()+offset<state.goAt+710)banner='GO!';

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
 socket=window.io('/ski',{autoConnect:false});
 let key=localStorage.getItem('last-shift-ski-key');
 if(!/^[a-f0-9]{64}$/.test(key||'')){
   key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
   localStorage.setItem('last-shift-ski-key',key);
 }
 socket.on('connect',()=>socket.emit('skiJoin',{...auth,key},error=>{if(error){$('count').hidden=false;$('count').textContent=error;}}));
 socket.on('skiEnd',()=>exit());
 socket.on('skiState',next=>{
   const walletChanged=JSON.stringify(state?.stats)!==JSON.stringify(next.stats);
   const counting=state?.phase!=='count'&&next.phase==='count';
   if(counting&&$('ranking').open)$('ranking').close();
   if(state?.attempt!==next.attempt){skippedIntro=false;skippedFinish=false;}
   previousState=state;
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
 if(replayReady)replayReady.then(replay=>{
   if(replay)socket.connect();
   else $('count').textContent='ゴーストを読み込めませんでした。ロビーから入り直してください';
 });
 else socket.connect();
 setInterval(()=>{
   if(!socket.connected||state?.phase!=='play')return;
   const menu=document.querySelector('dialog[open]');
   socket.volatile.emit('skiInput',{lean:menu?0:Number(pressed.has('KeyW'))-Number(pressed.has('KeyS')),
     side:menu?0:Number(pressed.has('KeyD'))-Number(pressed.has('KeyA'))});
 },45);
}
