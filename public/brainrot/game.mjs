import * as T from 'three';
import {brainrotAudio} from './audio.mjs';
import {creatureModel as model} from './creatures.mjs';
import {buildDistrict,districtWalkable,bases,baseScale,limits,redPath,greenPath} from './world.mjs';
import {buildLanePools,chooseLane,candyWindow,fusionTraits} from './balance.mjs';
import {originalSuitModel} from '../original-avatar.mjs';
import {createRig,loadAvatar} from '../avatar-model.mjs';
import {motion} from '../motion.mjs';
import {colors,suits,suitIndex} from '../rules.mjs';
const $=id=>document.getElementById(id);
const rnd=a=>a[Math.random()*a.length|0], clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const money=n=>{n=typeof n==='bigint'?n:BigInt(Math.floor(n));for(const [suffix,power] of [['Oc',27],['Sp',24],['Sx',21],['Qi',18],['Qa',15],['T',12],['B',9],['M',6],['K',3]]){const div=10n**BigInt(power);if(n>=div)return String(n/div)+(n%div*100n/div?'.'+String(n%div*100n/div).padStart(2,'0').replace(/0$/,''):'')+suffix;}return String(n);};
const attributes={normal:['ノーマル',100,0],gold:['ゴールド',125,0xffd34b],diamond:['ダイヤ',150,0x76e6ff],rainbow:['レインボー',1000,0x9cffcb],candy:['キャンディ',400,0xff73c6],galaxy:['ギャラクシー',700,0x8064fc],crystal:['クリスタル',1300,0xbdf4ff],yin:['陰陽',750,0xb7b7ba]};
const mutations={fire:['炎',600,'🔥'],taco:['タコス',300,'🌮'],crab:['カニ',500,'🦀'],bubble:['バブル',400,'🫧'],spark:['花火',700,'🎆'],glitch:['グリッチ',500,'👾']};
const tiers=['Common','Rare','Epic','Mythic','Brainrot God','Secret','Eternal','ABSOLUDE','OG'];
const named=[['Amber Owlet',700e6,8],['Berry Mammoth',750e6,8],['Hollow Rider',650e6,8,'fuse'],['Porcelain Prankster',500e6,8],['Sungold Gryphon',409e6,7],['Frost Ribbon Drake',400e6,7],['Pasta Wyvern',250e6,7],['Ember Trijaw',175e6,6],['Corsair Whale',160e6,6],['Biscuit & Cream',140e6,6],['Sheet & Lantern',80e6,6],['Noodle Basin',60e6,6],['Salt & Custard',50e6,5],['Tickwheel',37.5e6,5],['Woven Sprout',35e6,5],['Bellhouse',30e6,5],['Patchwork Parade',10e6,5]];
const adjectives=['Copper','Velvet','Neon','Cloud','Lime','Dusky','Maple','Fizzy','Mint','Twilight','Rusty','Amber','Pepper','Tidal','Moss','Solar','Marble','Icy','Coral','Toasted'];
const forms=['Newt','Kite','Kettle','Rook','Crab','Bun','Lynx','Bud','Snail','Moth','Beetle','Ray','Totem','Quail','Mule','Turnip','Squid','Bloom','Puff','Comet'];
const counts={lane:0,fuse:0,seed:0}, roster=[];
function add(name,base,rank,source='lane'){const id=roster.length;roster.push({id,name,base,rank,source,shape:id%12,coat:(id*.61803399)%1});counts[source]++;}
for(const row of named)add(...row);
const bands=[[60,850],[900,8000],[8400,50000],[52000,145000],[150000,475000],[500000,53990000],[54000000,209000000],[210000000,489000000]];
for(let i=0;counts.lane<380;i++){const r=i%20<8?0:i%20<12?1:i%20<15?2:i%20<17?3:i%20===17?4:i%20===18?5:6+(i%40<20?0:1),[lo,hi]=bands[r];add(adjectives[i%20]+' '+forms[Math.floor(i/20)%20],Math.round(lo+(hi-lo)*((i*13)%91)/91),r);}
for(let i=counts.fuse;i<12;i++){const r=i>=9?7:i>=5?6:5;add('Forge '+forms[i],Math.round(bands[r][0]+(bands[r][1]-bands[r][0])*(i%5)/5),r,'fuse');}
const seedKinds=[['エターナル種',54e6,75e6,6],['強化エターナル種',75e6,100e6,6],['最強エターナルの種',100e6,145e6,6],['シークレットの種',20e6,35e6,5],['強化シークレットの種',35e6,50e6,5]];
for(let j=0;j<seedKinds.length;j++){const [,lo,hi,r]=seedKinds[j],n=j===0?5:4;for(let k=0;k<n;k++)add('Garden '+adjectives[j*3]+' '+forms[j*3+k],Math.round(lo+(hi-lo)*(k+.5)/n),r,'seed');}
const ordered=[...roster].sort((a,b)=>a.rank-b.rank||a.base-b.base), lane=roster.filter(r=>r.source==='lane');
const key='oddity-crossing-offline-001';
let saveUnavailable=false;
function cleanSave(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||!/^\d{1,100}$/.test(value.cash??''))throw Error('セーブ形式が違います');
 const int=(n,min,max,fallback=min)=>Number.isSafeInteger(n)?clamp(n,min,max):fallback;
 const id=n=>Number.isInteger(n)&&roster[n];
 const own=o=>({id:o.id,attr:Object.hasOwn(attributes,o.attr)?o.attr:'normal',
   mut:[...new Set(Array.isArray(o.mut)?o.mut.filter(m=>Object.hasOwn(mutations,m)):[])],level:int(o.level,1,350)});
 const list=(v,n)=>Array.isArray(v)?v.filter(o=>o&&id(o.id)).slice(0,n).map(own):[];
 const rebirth=int(value.rebirth,0,18),owned=list(value.owned,10+rebirth);
 const timer=value.fuse;
 const fuse=timer&&Number.isSafeInteger(timer.end)&&timer.end>=0?
   {end:timer.end,total:int(timer.total,0,Number.MAX_SAFE_INTEGER),special:timer.special===true,inputs:list(timer.inputs,4)}:null;
 const rawEvent=value.event;
 const event=rawEvent&&Number.isSafeInteger(rawEvent.end)&&rawEvent.end>Date.now()?
   {end:rawEvent.end,attribute:Object.hasOwn(attributes,rawEvent.attribute)?rawEvent.attribute:'',
   mutation:Object.hasOwn(mutations,rawEvent.mutation)?rawEvent.mutation:'',boost:int(rawEvent.boost,0,675),duration:5}:null;
 const range=(v,min,max,fallback)=>Number.isFinite(v)?clamp(v,min,max):fallback;
 const arrivals=Array.isArray(value.arrivals)?value.arrivals.filter(o=>o&&id(o.id)&&Number.isFinite(o.x)&&Number.isFinite(o.z)).slice(0,10+rebirth-owned.length).map(o=>({...own(o),x:range(o.x,limits.left,limits.right,0),z:range(o.z,-limits.depth,limits.depth,0)})):[];
 return {cash:value.cash,owned,rebirth,discovered:[...new Set([...(Array.isArray(value.discovered)?value.discovered.filter(id):[]),...owned.map(o=>o.id)])],
   stock:seedKinds.map((_,i)=>int(value.stock?.[i],0,1000000)),fuseInputs:list(value.fuseInputs,4),fuse,
   luck:int(value.luck,0,675),items:[...new Set(Array.isArray(value.items)?value.items.filter(i=>['スピードシューズ','バット','メデューサ','シャベル'].includes(i)):[])],
   equipment:typeof value.equipment==='string'?value.equipment:'',selectedSeed:int(value.selectedSeed,-1,seedKinds.length-1,-1),
   event,arrivals,lockUntil:int(value.lockUntil,0,Number.MAX_SAFE_INTEGER),
   position:{x:range(value.position?.x,limits.left,limits.right,-31),z:range(value.position?.z,-limits.depth,limits.depth,-13)},
   camera:{yaw:range(value.camera?.yaw,-Math.PI*2,Math.PI*2,0),pitch:range(value.camera?.pitch,-1.18,1.32,.54),zoom:range(value.camera?.zoom,0,18,9)}};
}
let saved=cleanSave({cash:'1500000'});
try{const previous=localStorage.getItem(key);if(previous)saved=cleanSave(JSON.parse(previous));}catch{saveUnavailable=true;}
let cash=BigInt(saved.cash), owned=saved.owned, discovered=new Set(saved.discovered), stock=saved.stock, fuseInputs=saved.fuseInputs, fuse=saved.fuse, held=null,
 selectedSeed=stock[saved.selectedSeed]>0?saved.selectedSeed:-1, luck=saved.luck, rebirth=saved.rebirth, items=saved.items,
 equipment=items.includes(saved.equipment)?saved.equipment:'', event=null, cinematic=null, pendingAdmin=[], appTime=0;
function snapshot(){
 return {version:3,cash:String(cash),owned,discovered:[...discovered],stock,fuseInputs,fuse,luck,rebirth,items,equipment,selectedSeed,
   event,lockUntil,arrivals:active.filter(o=>o.delivery).map(o=>({...obj(o),x:o.x,z:o.z})),
   position:{x:actor.position.x,z:actor.position.z},camera:{yaw:yaw%(2*Math.PI),pitch,zoom}};
}
let importing=false;
function save(){
 if(importing)return true;
 try{localStorage.setItem(key,JSON.stringify(snapshot()));return true;}catch{saveUnavailable=true;return false;}
}
const levelMult=l=>Math.exp(Math.log(130e9)*(l-1)/349);
const income=o=>BigInt(Math.floor(roster[o.id].base*levelMult(o.level??1)*((attributes[o.attr]?.[1]??100)+(o.mut??[]).reduce((n,m)=>n+mutations[m][1],0))/100));

const scene=new T.Scene(), camera=new T.PerspectiveCamera(63,innerWidth/innerHeight,.08,180);
let renderer;
try{renderer=new T.WebGLRenderer({antialias:true});}catch{ $('hint').textContent='3Dを起動できません。ブラウザーでWebGLを有効にしてください。';throw Error('WebGL unavailable'); }
renderer.setPixelRatio(Math.min(devicePixelRatio,1.45));renderer.setSize(innerWidth,innerHeight);renderer.toneMapping=T.ACESFilmicToneMapping;$('scene').append(renderer.domElement);
scene.background=new T.Color(0x9bcfdb);scene.fog=new T.Fog(0x9bcfdb,60,145);scene.add(new T.HemisphereLight(0xe6faff,0x5a6172,2.4));const sun=new T.DirectionalLight(0xffedc9,2.6);sun.position.set(-30,54,15);scene.add(sun);
const mats=new Map(), geos={box:new T.BoxGeometry(),ball:new T.SphereGeometry(.5,14,10),cone:new T.ConeGeometry(.5,1,9),diamond:new T.OctahedronGeometry(.5),cyl:new T.CylinderGeometry(.5,.5,1,12)};
function mat(color,black=false){const c=new T.Color(color),key=c.getHex()+'-'+black;if(!mats.has(key))mats.set(key,black?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.64,metalness:.1}));return mats.get(key);}
function mesh(kind,color,x,y,z,w,h,d,parent=scene,black=false){const o=new T.Mesh(geos[kind],mat(color,black));o.position.set(x,y,z);o.scale.set(w,h,d);parent.add(o);return o;}
const box=(...args)=>mesh('box',...args);
function sign(label,x,y,z,scale=5,color='#defff2',parent=scene){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const ctx=canvas.getContext('2d');const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}));sprite.position.set(x,y,z);sprite.scale.set(scale,scale*.1875,1);parent.add(sprite);sprite.userData.update=(value)=>{if(sprite.userData.text===value)return;sprite.userData.text=value;ctx.clearRect(0,0,512,96);ctx.fillStyle='#102437ee';ctx.beginPath();ctx.roundRect(0,4,512,88,16);ctx.fill();ctx.fillStyle=color;ctx.font='bold 43px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,256,49,480);texture.needsUpdate=true;};sprite.userData.update(label);return sprite;}
const {ground,roofs}=buildDistrict(scene,{box,mesh,sign});
const groundColor=ground.material.color.clone();
const gates=new Map();
function gate(x,z,color,label){
 const arch=new T.Group();scene.add(arch);arch.position.set(x,0,z);
 box(0x263b4e,0,2.32,0,1.4,4.64,6.7,arch);
 box(0x091727,.75,2.13,0,.2,4.08,5.25,arch);
 for(const side of [-1,1]){box(0x667d87,.86,2.13,side*2.75,.27,4.25,.37,arch);box(color,1.01,2.16,side*2.47,.12,4.03,.10,arch);}
 box(color,1.01,4.16,0,.12,.09,5.03,arch);
 sign(label,0,5.14,0,6,'#eafffd',arch);
 const shine=new T.Group();arch.add(shine);shine.visible=false;
 const beam=new T.Mesh(new T.PlaneGeometry(5.8,5.1),new T.MeshBasicMaterial({color:0xfff0c1,transparent:true,opacity:.64,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}));beam.rotation.y=Math.PI/2;beam.position.set(1.1,2.5,0);shine.add(beam);
 const light=new T.PointLight(0xffb74d,0,22,1.7);light.position.set(3,2.5,0);shine.add(light);
 const smoke=Array.from({length:13},(_,i)=>mesh('ball',i%2?0x8d1835:0xe6404d,0,0,0,.68,.66,.69,shine));
 const bolts=Array.from({length:8},(_,i)=>{
   const points=Array.from({length:9},(_,j)=>new T.Vector3(1.1+Math.sin(i*7+j*3)*.8,8-j*.91,(i-3.5)*.86+Math.sin(j*19+i)*.66));
   const l=new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:i%2?0xfab7cf:0xfff6d6}));shine.add(l);return l;
 });
 gates.set(x+','+z,{shine,beam,light,smoke,bolts,start:-20,duration:0,storm:false});
}
gate(-62,0,0xff756a,'メイン入口');gate(...greenPath[0],0x89ffa5,'ラック入口');gate(89,0,0x88b4ed,'共通出口');
box(0x4a5f6a,-51,.9,-10,6,1.8,.5);
const boardSign=sign('通知ボード',-51,2.03,-10,6.6);
const home=bases[0], slots=[], placed=new Map();
function capacity(){return Math.min(28,10+rebirth);}
function pad(i){return {x:home.x+(i%10<5?-1:1)*(4.4+Math.floor(i/10)*2.05),z:home.z-5+(i%5)*2.36};}
function refreshSlots(){for(const s of slots)s.removeFromParent();slots.length=0;for(let i=0;i<capacity();i++){
 const p=pad(i);slots.push(box(0x293e45,p.x,.438,p.z,2.37,.13,1.67),box(0x87a1a4,p.x,.515,p.z,2.18,.038,1.46),
 box(0x75cd96,p.x-Math.sign(p.x-home.x)*1.7,.429,p.z,1.0,.028,1.24));
 }
 for(const [o,m] of placed){if(!owned.includes(o)){m.removeFromParent();placed.delete(o);}}
 owned.forEach((o,i)=>{if(o===held)return;let m=placed.get(o);if(!m){m=model(roster[o.id],o.attr);scene.add(m);placed.set(o,m);}const p=pad(i);m.position.set(p.x,.56,p.z);});
}
const stations=[];
function station(kind,name,x,z,color){const root=new T.Group();root.position.set(x,0,z);scene.add(root);box(0x233d4d,0,.17,0,5,.34,3.2,root);box(color,0,1.05,0,4,1.55,2.1,root);box(0x101e32,0,1.27,1.08,2.6,.77,.10,root);const board=sign(name,0,2.7,0,5,'#dbffe2',root);const s={kind,name,x,z,root,board};stations.push(s);return s;}
station('shop','アイテムショップ',-12,-9,0xc68c58);station('luck','ラックショップ',11,9,0x5cae76);station('trade','トレードマシン',28,-9,0x598aaf);
const fs=station('fuse','FUSE MACHINE',-2,9,0xc64955);box(0x46aa68,0,1.84,0,4.4,.46,2.22,fs.root);
box(0x293830,.74,1.08,-1.132,2.46,1.60,.10,fs.root);
for(const x of [-.56,1.98]){box(0x23864a,x,1.18,-1.24,.31,1.95,.34,fs.root);box(0x95af92,x,1.15,-1.425,.06,1.47,.03,fs.root);}
box(0xc13b42,-1.2,.62,-1.38,1.17,.77,.68,fs.root);
box(0x183136,-1.29,1.28,-1.18,1.16,.49,.12,fs.root);
box(0x8be8a7,-1.29,1.28,-1.25,.83,.052,.035,fs.root,true);
mesh('cyl',0x5dff8b,-1.28,1.055,-1.53,.25,.10,.25,fs.root,true);
mesh('cyl',0x485459,-.91,1.10,-1.48,.08,.31,.08,fs.root).rotation.x=-.31;
mesh('ball',0xe93542,-.91,1.26,-1.52,.17,.16,.16,fs.root);
const shutter=new T.Group();shutter.position.set(.7,1.14,-1.31);fs.root.add(shutter);
const slats=Array.from({length:8},(_,i)=>box(i%2?0xb88458:0x966745,0,-.63+i*.18,0,2.25,.166,.15,shutter));
const roller=mesh('cyl',0x526268,.7,1.88,-1.37,.24,2.36,.24,fs.root);roller.rotation.z=Math.PI/2;
const wreath=new T.Mesh(new T.TorusGeometry(.49,.11,8,28),mat(0x238359));wreath.position.set(0,.11,-.13);shutter.add(wreath);
box(0xe43646,0,.58,-.13,.14,.19,.15,shutter);
for(const dir of [-1,1]){
 const ribbon=mesh('diamond',0xe43646,dir*.19,.59,-.14,.36,.23,.09,shutter);
 ribbon.rotation.z=dir*.25;
 box(0xea5260,dir*.078,.43,-.14,.10,.25,.06,shutter).rotation.z=dir*.30;
}
const collect={x:fs.x,z:fs.z-2.4};box(0x77f186,collect.x,.06,collect.z,3.8,.1,1.5);sign('COLLECT ZONE',collect.x,.43,collect.z,3.4);
for(const x of [-1.4,1.4]){mesh('cyl',0xffece0,x,2.44,0,.34,1.12,.34,fs.root);for(let n=0;n<3;n++)mesh('cyl',0xf06b69,x,2.03+n*.32,0,.37,.14,.37,fs.root);}
for(let i=0;i<7;i++)mesh('ball',i%2?0xffe194:0x93ffe4,-1.8+i*.59,1.94,-1.145,.16,.16,.16,fs.root);
const avatarParams=new URLSearchParams(location.search);
let storedSuit=0;try{storedSuit=Number(localStorage.getItem('shift-suit'));}catch{}
const avatarStyle=suitIndex(Number(avatarParams.get('suit')??storedSuit));
const avatarDesign=suits[avatarStyle],avatarColor=colors[Number(avatarParams.get('slot'))]??colors[0];
const actor=new T.Group(),avatar=originalSuitModel(avatarDesign,avatarColor);
actor.add(avatar);scene.add(actor);
let avatarRig=createRig(avatar);
if(avatarDesign.asset)loadAvatar(avatarDesign.asset).then(rig=>{
 avatar.visible=false;actor.add(rig.frame);avatarRig=rig;
}).catch(()=>{});
actor.position.set(saved.position.x,0,saved.position.z);
const active=[], projection=new T.Vector3(), keys=new Set();
let yaw=saved.camera.yaw,pitch=saved.camera.pitch,zoom=saved.camera.zoom,actualZoom=saved.camera.zoom,preferred=9,drag=null,focus=null,holding=0,holdFired=false,carryModel=null,lockUntil=saved.lockUntil,openAt=0,announceAt=0,noticeUntil=0;
const now=()=>Date.now();
const pools=buildLanePools(lane);
const sound=brainrotAudio($('bgm'));
let audio;
function prepareAudio(){audio=sound.start();}
document.addEventListener('pointerdown',prepareAudio,{once:true});
document.addEventListener('keydown',prepareAudio,{once:true});
function gateSound(storm){
 if(audio?.state!=='running')return;
 const t=audio.currentTime;
 for(const [i,note] of (storm?[51,75,95,157,210]:[130,196,262]).entries()){
   const osc=audio.createOscillator(), gain=audio.createGain(),start=t+i*.055;
   osc.type=i===0?'triangle':'sine';
   osc.frequency.setValueAtTime(note*1.65,start);osc.frequency.exponentialRampToValueAtTime(note,start+.33);
   gain.gain.setValueAtTime(.001,start);gain.gain.exponentialRampToValueAtTime(.095,start+.07);gain.gain.exponentialRampToValueAtTime(.001,start+.58);
   osc.connect(gain).connect(audio.destination);osc.start(start);osc.stop(start+.6);
 }
}
function gateEffect(path,storm=false){
 const gate=gates.get(path[0].join(','));
 if(!gate)return;
 gate.start=appTime;gate.duration=storm?3.1:1.35;gate.storm=storm;gateSound(storm);
}
function guaranteedEternal(){
 const pool=Math.random()<.035?pools.high:pools.nearby;
 if(!pool.length)return;
 gateEffect(redPath,true);
 pendingAdmin.push({id:rnd(pool).id,gift:false,at:appTime+2.0});
 announce('Eternal確定 · メインゲート');
}
function drawGates(){
 for(const fx of gates.values()){
   const age=appTime-fx.start,enabled=age>=0&&age<fx.duration;
   fx.shine.visible=enabled;if(!enabled){fx.storm=false;continue;}
   const gain=Math.sin(Math.PI*age/fx.duration)**.45;
   fx.beam.material.opacity=gain*(fx.storm?.87:.72);fx.beam.scale.setScalar(1+gain*.28);fx.light.intensity=gain*(fx.storm?90:50);
   for(const [i,o] of fx.smoke.entries()){
     const a=i*2.399+age*.5;
     o.visible=fx.storm;o.position.set(1.5+Math.sin(a)*1.1,.31+(i%5)*.53+age*.72,Math.cos(a)*(1.4+(i%3)*.28));o.scale.setScalar(.50+age*.29);
   }
   for(const [i,o] of fx.bolts.entries())o.visible=fx.storm&&Math.sin(age*29+i*4.5)>.0;
 }
}

function announce(msg,say){$('announce').textContent=msg;$('announce').hidden=false;announceAt=appTime+5;if(say&&window.speechSynthesis){speechSynthesis.cancel();const line=new SpeechSynthesisUtterance(say);line.lang='en-US';speechSynthesis.speak(line);}}
function currentLuck(){return Math.min(675,luck+(event?.boost??0));}
const luckBounds=[0,1,8,18,32,52,80,115,160,220,300,390,475,675];
function tier(n){return luckBounds.findLastIndex(v=>n>=v);}
function attrRoll(){const r=Math.random();if(event?.attribute&&r<.25)return event.attribute;const shift=event?.attribute?.length ? .25 : 0;const n=r-shift;return n<.10?'gold':n<.15?'diamond':n<.16?'rainbow':'normal';}
function spawn(id=null,path=redPath,gift=false,restored=null){
 const isGreen=path===greenPath;
 const def=id===null?chooseLane(pools,isGreen,tier(currentLuck())):roster[id];if(!def)return;
 const o={lanePath:path,id:def.id,attr:attrRoll(),mut:[],level:1,path,seg:1,x:path[0][0],z:path[0][1],gift,required:isGreen?(def.rank>=7?13:def.rank===6?10:0):0,mutationAt:appTime+2};
 if(restored)Object.assign(o,restored);
 o.mesh=model(def,o.attr);scene.add(o.mesh);
 o.label=creatureLabel(o);
 o.mesh.position.set(o.x,.06,o.z);active.push(o);
 if(!restored&&def.rank===5)sound.secret();
 if(!restored&&def.rank>=6&&gates.get(path[0].join(','))?.storm!==true)gateEffect(path);
 if(!restored&&(def.rank>5||def.rank===5&&def.base>=20e6))announce(tiers[def.rank]+' が出現：'+def.name,def.name);
}
const rankColors=['#eff3f1','#80d8ff','#daacff','#ffd37a','#f49aff','#ff8f96','#fbd477','#b5efff','#fff0ad'];
function creatureLabel(o){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=215;
 const ctx=canvas.getContext('2d'),texture=new T.CanvasTexture(canvas);
 texture.colorSpace=T.SRGBColorSpace;
 const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false}));
 sprite.position.y=o.mesh.userData.labelHeight+.52;sprite.scale.set(3.35,1.40,1);o.mesh.add(sprite);
 return sprite;
}
function updateCreatureLabels(){
 const seen=[],point=new T.Vector3();
 for(const o of active)o.label.visible=false;
 const nearby=active.map(o=>({o,distance:camera.position.distanceToSquared(o.mesh.position)}))
   .filter(({o,distance})=>o.mesh.visible&&distance<34**2)
   .sort((a,b)=>Number(b.o===focus?.o)-Number(a.o===focus?.o)||a.distance-b.distance);
 for(const {o,distance} of nearby){
   point.copy(o.mesh.position);point.y+=o.label.position.y;point.project(camera);
   if(Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1)continue;
   const x=(point.x+1)*innerWidth/2,y=(1-point.y)*innerHeight/2;
   const halfWidth=innerHeight*.85/Math.max(3,Math.sqrt(distance)), halfHeight=halfWidth*.43;
   if(seen.some(rect=>Math.abs(x-rect.x)<halfWidth+rect.w&&Math.abs(y-rect.y)<halfHeight+rect.h))continue;
   seen.push({x,y,w:halfWidth,h:halfHeight});o.label.visible=true;
   const texture=o.label.material.map,ctx=texture.image.getContext('2d'),def=roster[o.id];
   const marks=o.mut.map(m=>mutations[m][2]).join(' '), fresh=o.markUntil>appTime?mutations[o.mut.at(-1)][2]:'';
   const lines=[tiers[def.rank],def.name,'$'+money(income(o))+'/s · Lv.'+o.level,[o.attr==='normal'?'':attributes[o.attr][0],marks].filter(Boolean).join(' '),o.delivery?'配送中':o.gift?'FREE':'$'+money(price(def))];
   const key=lines.join('|')+fresh;
   if(o.label.userData.key===key)continue;
   o.label.userData.key=key;ctx.clearRect(0,0,512,215);
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=8;ctx.strokeStyle='#111c24';
   lines.forEach((line,i)=>{
     if(!line)return;
     ctx.fillStyle=[rankColors[def.rank],'#fff','#e8ff87','#fff4cb','#83f48c'][i];
     ctx.font='800 '+[30,43,30,38,32][i]+'px system-ui';ctx.strokeText(line,256,22+i*43,495);ctx.fillText(line,256,22+i*43,495);
   });
   if(fresh){ctx.font='49px system-ui';ctx.fillText(fresh,458,36);}
   texture.needsUpdate=true;
 }
}
const mutationTextures=new Map();
function poseMutations(model,keys,born=-Infinity){
 const sprites=model.userData.mutationSprites??=new Map();
 for(const [index,key] of keys.entries()){
   if(!sprites.has(key)){
     if(!mutationTextures.has(key)){
       const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
       const ctx=canvas.getContext('2d');ctx.font='65px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
       ctx.fillText(mutations[key][2],48,52);
       const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;mutationTextures.set(key,texture);
     }
     sprites.set(key,Array.from({length:3},()=>{
       const sprite=new T.Sprite(new T.SpriteMaterial({map:mutationTextures.get(key),transparent:true,depthWrite:false,toneMapped:false}));
       model.add(sprite);return sprite;
     }));
   }
   for(const [i,sprite] of sprites.get(key).entries()){
     const phase=(appTime*.64+i/3+index*.17)%1,angle=phase*Math.PI*2+i*2.4+index*.8;
     const fresh=index===keys.length-1&&i===0&&Number.isFinite(born)?clamp((born-appTime)/.7,0,1):0;
     sprite.position.set(Math.cos(angle)*.85,.3+phase*model.userData.labelHeight,Math.sin(angle)*.85);
     sprite.scale.setScalar(.28+Math.sin(phase*Math.PI)*.24+fresh*1.2);
     sprite.material.opacity=Math.max(fresh,Math.sin(phase*Math.PI)*.86);
   }
 }
}
function dropEntity(o){for(const sprites of o.mesh.userData.mutationSprites?.values()??[])for(const sprite of sprites)sprite.material.dispose();o.label?.material.map.dispose();o.label?.material.dispose();o.mesh.removeFromParent();active.splice(active.indexOf(o),1);}
function deliver(o){
 o.delivery=true;
 const entry=home.z-home.dir*7.1*baseScale.z, slot=pad(owned.length);
 o.path=[[o.x,o.z],[home.x,entry],[home.x,slot.z],[slot.x,slot.z]];o.seg=1;
}
function obj(o){return {id:o.id,attr:o.attr,mut:[...o.mut],level:o.level};}
function receive(o){if(owned.length>=capacity())return false;owned.push(obj(o));o.delivery=false;discovered.add(o.id);refreshSlots();save();return true;}
function useSeed(){
 if(selectedSeed<0||!stock[selectedSeed]){announce('持ち物から種を装備してください');return;}
 if(owned.length+active.filter(o=>o.delivery).length>=capacity()){announce('基地に空きがありません');return;}
 const [label,lo,hi,rank]=seedKinds[selectedSeed];const d=rnd(roster.filter(r=>r.source==='seed'&&r.rank===rank&&r.base>=lo&&r.base<hi));
 stock[selectedSeed]--;spawn(d.id,[[actor.position.x,actor.position.z],[actor.position.x,actor.position.z-1]],true);deliver(active.at(-1));save();announce(label+'：'+d.name,d.name);
}
$('use').onclick=useSeed;
renderer.domElement.addEventListener('click',e=>{if(selectedSeed>=0&&(!drag||!drag.moved)&&!$('dialog').open)useSeed();});
function button(label,action,disabled=false){const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=action;return b;}
function row(parent,...nodes){const d=document.createElement('div');d.className='row';d.append(...nodes);parent.append(d);return d;}
function p(parent,s){const el=document.createElement('p');el.textContent=s;parent.append(el);return el;}
let panelNow='', preview=null;
function panel(title,draw,style=''){panelNow=title;$('dialog').className=style;$('title').textContent=title;$('body').replaceChildren();$('notice').textContent='';draw($('body'));if(!$('dialog').open)$('dialog').showModal();keys.clear();}
$('close').onclick=()=>$('dialog').close();
$('dialog').addEventListener('close',()=>{if(preview){preview.renderer.dispose();preview=null;}});
function dex(){
 panel('図鑑  '+discovered.size+' / '+roster.length,root=>{
  const grid=document.createElement('div');grid.className='grid';const list=document.createElement('div');list.className='list';const pane=document.createElement('div');const viewport=document.createElement('div');viewport.className='preview';pane.append(viewport);const details=p(pane,'');grid.append(list,pane);root.append(grid);
  const world=new T.Scene();world.background=new T.Color(0x264658);world.add(new T.HemisphereLight(0xe3f9ff,0x3d6168,3.3));const light=new T.DirectionalLight(0xffebcc,2);light.position.set(3,5,2);world.add(light);
  const cam=new T.PerspectiveCamera(40,1,.1,20);cam.position.set(2,1.8,-4.4);cam.lookAt(0,1,0);
  const rr=new T.WebGLRenderer({antialias:true});viewport.append(rr.domElement);
  preview={renderer:rr,world,cam,viewport,model:null};
  function choose(d,b){for(const prev of list.querySelectorAll('.selected'))prev.classList.remove('selected');b.classList.add('selected');if(preview.model)preview.model.removeFromParent();const found=discovered.has(d.id);preview.model=model(d,'normal',!found);world.add(preview.model);details.textContent=found?d.name+' · '+tiers[d.rank]+' · '+money(d.base)+'/s':'未登録 · '+tiers[d.rank];}
  for(const d of ordered){const b=button(discovered.has(d.id)?d.name:'？？？ · '+tiers[d.rank],()=>choose(d,b));list.append(b);}
  choose(ordered[0],list.firstChild);
 });
}
$('dex').onclick=dex;
function bag(){panel('持ち物',root=>{for(const [i,[name]] of seedKinds.entries())row(root,button(name+' ×'+stock[i],()=>{selectedSeed=i;$('dialog').close();announce('装備：'+name);},!stock[i]));for(const item of items)row(root,button(item+(equipment===item?' · 装備中':''),()=>{equipment=item;selectedSeed=-1;$('dialog').close();announce('装備：'+item);}));row(root,button('装備を外す',()=>{equipment='';selectedSeed=-1;$('dialog').close();}));});}
$('bag').onclick=bag;
const shopItems=[['スピードシューズ',35000000n],['バット',35000000n],['メデューサ',50000000n],['シャベル',15000000n]];
function shop(){panel('アイテムショップ',root=>{for(const [name,price] of shopItems)row(root,button(name+' · '+money(price),()=>{cash-=price;items.push(name);save();shop();},items.includes(name)||cash<price));p(root,'ソロモードでは、他のプレイヤーに向けた装備効果は発生しません。');});}
const milestones=[[0,0n],[100,27000000000n],[250,350000000000000000000000000n],[400,2200000000000000000000000000n],[475,5500000000000000000000000000n],[575,17000000000000000000000000000n],[650,38000000000000000000000000000n],[675,50000000000000000000000000000n]];
function pointsCost(l){const i=milestones.findIndex(x=>x[0]>=l);if(i===0)return 0n;const [x,a]=milestones[i-1],[y,b]=milestones[i];return a+(b-a)*BigInt(l-x)/BigInt(y-x);}
function luckShop(){panel('ラックショップ',root=>{p(root,'ラック '+luck+' / 675 · Tier '+tier(luck));for(const increment of [1,5,10,100]){const n=Math.min(675,luck+increment),price=pointsCost(n)-pointsCost(luck);row(root,button('+'+(n-luck)+' · '+money(price),()=>{cash-=price;luck=n;save();luckShop();},n===luck||cash<price));}p(root,'Tier 12は475、Tier 13は675。');});}
function price(d){return BigInt(d.base)*20n;}
function levelCost(o,n){let amount=0n;for(let l=o.level;l<Math.min(350,o.level+n);l++)amount+=BigInt(roster[o.id].base)*(240n+BigInt(l*l))/4n;return amount;}
function detail(o){panel(roster[o.id].name,root=>{p(root,tiers[roster[o.id].rank]+' · Lv '+o.level+' · '+money(income(o))+'/s');p(root,attributes[o.attr][0]+' '+o.mut.map(m=>mutations[m][2]).join(' '));for(const n of [1,10,100]){const c=levelCost(o,n),to=Math.min(350,o.level+n);row(root,button('Lv '+to+' · '+money(c),()=>{o.level=to;cash-=c;save();detail(o);},to===o.level||cash<c));}
 row(root,button('売却 · '+money(price(roster[o.id])/2n),()=>{if(held===o)return;owned.splice(owned.indexOf(o),1);cash+=price(roster[o.id])/2n;refreshSlots();save();$('dialog').close();}));});}
function fuseOptions(inputs=fuse?.inputs??fuseInputs){
 const total=fuse?.total??inputs.reduce((n,o)=>n+roster[o.id].base,0),special=total>=500e6;
 const pool=roster.filter(d=>d.source==='fuse'&&d.name!=='Hollow Rider');
 const high=pool.filter(d=>d.rank>=6), low=pool.filter(d=>d.rank===5);
 const odds=[...low.map(d=>[d,92/low.length]),...high.map(d=>[d,(special?7.7:8)/high.length])];
 if(special)odds.push([roster.find(d=>d.name==='Hollow Rider'),.3]);
 return {total,special,odds};
}
function el(tag,className,text){
 const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;
}
const portraits=new Map();
let portraitStudio;
function portrait(id,attr='normal'){
 const key=id+':'+attr;
 if(!portraits.has(key)){
   if(!portraitStudio){
     const rr=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});rr.setSize(124,98);rr.toneMapping=T.ACESFilmicToneMapping;
     const stage=new T.Scene();stage.add(new T.HemisphereLight(0xeafffa,0x687c95,2.6));
     const lamp=new T.DirectionalLight(0xffeccc,1.7);lamp.position.set(-3,5,-4);stage.add(lamp);
     const lens=new T.PerspectiveCamera(37,124/98,.1,22);portraitStudio={rr,stage,lens};
   }
   const {rr,stage,lens}=portraitStudio,o=model(roster[id],attr);
   const h=o.userData.labelHeight;lens.position.set(h*.86,h*.68,-h*1.66);lens.lookAt(0,h*.42,0);stage.add(o);rr.render(stage,lens);stage.remove(o);
   portraits.set(key,rr.domElement.toDataURL('image/png'));
 }
 const image=el('img');image.src=portraits.get(key);image.alt='';return image;
}
function fusePanel(){
 panel('冬のフューズ工房',root=>{
   const inputs=fuse?.inputs??fuseInputs,{total,special,odds}=fuseOptions(inputs);
   const grid=el('div','fuse-layout'), main=el('section','fuse-main'), side=el('aside','fuse-side');
   root.append(grid);grid.append(main,side);
   main.append(el('h3',null,'素材 '+inputs.length+' / 4'),el('p','muted','基本収益の合計 '+money(total)+'/s'));
   const slots=el('div','fuse-slots');main.append(slots);
   for(let index=0;index<4;index++){
     const o=inputs[index],card=el('article','fuse-card');
     slots.append(card);
     if(!o){card.append(el('span','muted','空き枠 '+(index+1)));continue;}
     const d=roster[o.id];card.append(portrait(d.id,o.attr),el('strong',null,d.name),el('small','muted',attributes[o.attr][0]+' · '+tiers[d.rank]));
     if(!fuse)card.append(button('戻す',()=>{const [restored]=fuseInputs.splice(index,1);owned.push(restored);refreshSlots();save();fusePanel();},owned.length+active.filter(e=>e.delivery).length>=capacity()));
   }
   const candidates=el('div','fuse-odds');
   main.append(el('h3',null,'結果候補'),candidates);
   for(const [d,percent] of odds){
     const card=el('article','fuse-card');
     card.append(portrait(d.id),el('strong',null,d.name),el('b','fuse-percent',percent.toFixed(3).replace(/\.?0+$/,'')+'%'));candidates.append(card);
   }
   const attrs=[...new Set(inputs.map(o=>o.attr).filter(k=>k!=='normal'))], traits=[...new Set(inputs.flatMap(o=>o.mut))];
   const attributesPanel=el('section','fuse-side-panel');side.append(attributesPanel);
   attributesPanel.append(el('h3',null,'属性'));
   if(!attrs.length&&!event?.attribute)attributesPanel.append(el('p','muted','候補なし'));
   for(const a of attrs)attributesPanel.append(el('p',null,attributes[a][0]+' · 15%'));
   if(event?.attribute)attributesPanel.append(el('p',null,attributes[event.attribute][0]+' · イベント 15%'));
   const mutationPanel=el('section','fuse-side-panel');side.append(mutationPanel);
   mutationPanel.append(el('h3',null,'変異'));
   if(!traits.length)mutationPanel.append(el('p','muted','候補なし'));
   for(const m of traits)mutationPanel.append(el('p',null,mutations[m][2]+' '+mutations[m][0]+' · 15%'));
   if(fuse){
     const time=el('p','fuse-percent');time.id='fuseTime';main.append(time);updateFuseTime();
   }else{
     row(main,button('フューズ開始 · 1時間30分',()=>{
       if(fuse||fuseInputs.length!==4)return;
       fuse={end:now()+5400000,total,special,inputs:fuseInputs};fuseInputs=[];save();fusePanel();
     },fuseInputs.length!==4));
   }
 },'fuse-dialog');
}
function updateFuseTime(){
 const time=$('fuseTime');
 if(time&&fuse)time.textContent=now()>=fuse.end?'開封可能 · パネルを閉じてE長押し':'残り '+seconds((fuse.end-now())/1000);
}
function receiveFuse(){
 if(!fuse||now()<fuse.end||owned.length+active.filter(o=>o.delivery).length>=capacity())return;
 const {odds}=fuseOptions(), traits=fusionTraits(fuse.inputs??[],event?.attribute);
 let pick=Math.random()*100;
 const [d]=odds.find(([,chance])=>(pick-=chance)<0)??odds.at(-1);
 fuse=null;openAt=appTime;
 spawn(d.id,[[fs.x,fs.z-1],[fs.x,fs.z-3]],true,traits);
 deliver(active.at(-1));save();announce('フューズ完成：'+d.name,d.name);
}
const fuseSkipChannel=typeof BroadcastChannel==='function'?new BroadcastChannel('oddity-crossing-fuse-v1'):null;
function completePendingFuse(){
 if(!fuse||fuse.end<=now())return false;
 fuse.end=now();save();
 fs.board.userData.update('開封可能');
 return true;
}
if(fuseSkipChannel)fuseSkipChannel.onmessage=({data})=>{
 if(data?.type==='complete-active-fuses'&&completePendingFuse())announce('グローバルフューズスキップ · 受取可能');
};
function skipFuse(scope){
 if(!authed)return;
 const completed=completePendingFuse();
 if(scope==='global')fuseSkipChannel?.postMessage({type:'complete-active-fuses'});
 const body=$('body');
 for(const control of body.querySelectorAll('[data-fuse-skip="self"]'))control.disabled=true;
 $('notice').textContent=scope==='global'
   ?(completed?'自分のフューズは受取可能。':'このタブに進行中のフューズはありません。')+' 同じブラウザー内のブレインロットにも通知しました。'
   :completed?'自分のフューズは受取可能です。マシン前でE長押し。':'進行中のフューズがありません。';
}
let authed=false, nextRed=1,nextGreen=2, lastCandyHour=-1;
function select(options,selected){const s=document.createElement('select');for(const [value,label] of options)s.add(new Option(label,value));if(selected!==undefined)s.value=selected;return s;}
function number(min,max,value){const i=document.createElement('input');i.type='number';i.min=min;i.max=max;i.value=value;i.style.width='6rem';return i;}
function labelled(parent,label,control){const l=document.createElement('label');l.append(label+' ',control);row(parent,l);return control;}
const sharedSocket=window.io('/brainrot-events',{timeout:5000});
let boardMessage='',globalUntil=0;
function sendAdmin(command){
 if(!sharedSocket.connected){$('notice').textContent='サーバーに接続できていません。';return;}
 sharedSocket.timeout(4000).emit('brainrotAdmin',command,(error,message)=>{
   if(error||message)$('notice').textContent=message||'サーバーが応答しませんでした。';
   else if(command.type==='eternal')$('dialog').close();
   else $('notice').textContent='反映しました。';
 });
}
sharedSocket.on('noticeBoard',message=>{boardMessage=message;$('boardCopy').textContent=message||'現在のお知らせはありません';boardSign.userData.update(message?message.slice(0,42):'通知ボード');});
sharedSocket.on('brainrotChat',message=>{$('globalChat').textContent='管理者　'+message;$('globalChat').hidden=false;globalUntil=now()+5000;});
sharedSocket.on('brainrotEternal',guaranteedEternal);
sharedSocket.on('disconnect',()=>{authed=false;if(panelNow==='管理パネル'&&$('dialog').open)admin();});
$('boardOpen').onclick=()=>panel('通知ボード',host=>p(host,boardMessage||'現在のお知らせはありません'));
function admin(){
 if(!authed){panel('管理パネル',root=>{
  const code=document.createElement('input');code.type='password';code.autocomplete='off';code.placeholder='パスコード';
  const enter=()=>{
   if(!sharedSocket.connected){$('notice').textContent='サーバーに接続できていません。';return;}
   sharedSocket.timeout(4000).emit('adminUnlock',code.value,(err,message)=>{
     if(err||message){$('notice').textContent=message||'サーバーが応答しませんでした。';return;}
     authed=true;admin();
   });
  };
  code.onkeydown=e=>{if(e.key==='Enter')enter();};row(root,code,button('開く',enter));queueMicrotask(()=>code.focus());
 });return;}
 panel('管理パネル',root=>{
  p(root,'共有サーバー操作');
  row(root,button('Eternal確定 · 自分のみ',()=>sendAdmin({type:'eternal',scope:'self'})),button('Eternal確定 · グローバル',()=>sendAdmin({type:'eternal',scope:'global'})));
  const board=el('input');board.maxLength=130;board.placeholder='通知ボードの内容';board.value=boardMessage;
  const chat=el('input');chat.maxLength=140;chat.placeholder='5秒間表示するメッセージ';
  row(root,board,button('通知ボードを更新',()=>sendAdmin({type:'board',text:board.value})));
  row(root,chat,button('グローバル送信',()=>sendAdmin({type:'chat',text:chat.value})));
  p(root,'ソロセッション操作');
  const selfSkip=button('自分だけフューズスキップ',()=>skipFuse('self'),!fuse||fuse.end<=now());
  selfSkip.dataset.fuseSkip='self';
  row(root,selfSkip,button('グローバルフューズスキップ',()=>skipFuse('global')));
  p(root,'ソロ版のグローバル操作は、このブラウザーで開いている同じサイトのブレインロットに適用されます。');
  const d=labelled(root,'キャラクター',select(ordered.map(d=>[String(d.id),d.name+' · '+tiers[d.rank]]),String(ordered.at(-1).id)));
  const count=labelled(root,'体数',number(1,50,1));
  function queue(gift){const n=clamp(Math.floor(Number(count.value))||1,1,50),id=Number(d.value);for(let i=0;i<(gift?1:n);i++)pendingAdmin.push({id,gift,at:appTime+.15+i*.7});$('dialog').close();}
  row(root,button('このサーバーのレーンに出す',()=>queue(false)),button('ランダム配布（現在1人）',()=>queue(true)),button('全員に配布（現在1人）',()=>queue(true)));
  const a=labelled(root,'属性イベント',select([['','なし'],...Object.entries(attributes).slice(1).map(([id,[name]])=>[id,name])],'candy'));
  const m=labelled(root,'変異イベント',select([['','なし'],...Object.entries(mutations).map(([id,[name]])=>[id,name])],'fire'));
  const b=labelled(root,'ラックブースト',number(0,675,70));
  const duration=labelled(root,'分',number(1,180,5));
  row(root,button('スナップで実行',()=>{const config={attribute:a.value,mutation:m.value,boost:clamp(Number(b.value)||0,0,675),duration:clamp(Number(duration.value)||5,1,180)};$('dialog').close();snap(config);},Boolean(cinematic)));
  const weights=seedKinds.map(([name],i)=>labelled(root,name+' の配布重み',number(0,100,i===0?100:0)));
  row(root,button('種を配布',()=>{const nums=weights.map(w=>clamp(Number(w.value)||0,0,100));let r=Math.random()*nums.reduce((s,n)=>s+n,0);const index=nums.findIndex(w=>(r-=w)<0);if(index<0){$('notice').textContent='どれかの配布重みを1以上にしてください';return;}stock[index]++;save();$('notice').textContent='配布：'+seedKinds[index][0];}));
 });
}

function snap(config){
 const root=new T.Group();scene.add(root);
 mesh('ball',0xf0c99c,0,1.57,0,.52,.48,.45,root);mesh('cyl',0x2b263d,0,1.83,0,.95,.12,.72,root);mesh('cone',0xd45677,0,2.01,0,.68,.44,.58,root);
 box(0x283868,0,1.03,0,.67,.67,.41,root);box(0x4b6d7d,0,.42,0,.58,.65,.32,root);
 const arm=new T.Group();arm.position.set(-.42,1.31,0);root.add(arm);box(0xf4d2b2,0,-.23,0,.18,.47,.17,arm);
 const other=box(0xdca983,.42,1.08,0,.18,.47,.17,root);
 const aura=[];for(let i=0;i<18;i++)aura.push(mesh('ball',i%3===0?0xe04459:0x210e22,0,0,0,.11,.14,.11,root));
 root.position.set(redPath[0][0],0,0);cinematic={root,arm,other,aura,start:appTime,config};
}
const decorations=new T.Group();scene.add(decorations);
function setEvent(options){
 event={...options,end:options.end??now()+options.duration*60000};decorations.clear();
 const theme=options.attribute||options.mutation;
 const palette={candy:[0x6aad80,0xfac0d6,0xffeeeb],galaxy:[0x3b5194,0x181a3c,0x737de2],crystal:[0x559ba8,0xcdedff,0xadf9ff],yin:[0x616674,0x8998a5,0xe2e7f2],fire:[0x9b765d,0xe99479,0xff965b],taco:[0xa5985e,0xffd995,0xffcc67],crab:[0xc2a875,0x90ddec,0xf48273],bubble:[0x74a1a2,0xc5c4f5,0xffb4ec],spark:[0x586784,0x222245,0xffcd85],glitch:[0x49786b,0x45255c,0xb97afa]};
 const [grass,sky,tint]=palette[theme]??[0x6f9e73,0x9bcfdb,0xc7eab8];
 ground.material.color.setHex(grass);scene.background.setHex(sky);scene.fog.color.setHex(sky);
 for(let i=0;i<14;i++){const x=-46+i*6.7,z=i%2?-33:33;
  if(theme==='candy'){mesh('cyl',0xfff0ec,x,1.45,z,.42,2.9,.42,decorations);for(let n=0;n<6;n++)mesh('cyl',0xe95065,x,.26+n*.44,z,.45,.19,.45,decorations).rotation.z=.13;mesh('ball',0xffbcc7,x+.29,2.99,z,.93,.55,.43,decorations);if(i===3||i===10){box(0xff82bb,x+1.2,1.85,z,.78,3.7,1.8,decorations);mesh('ball',0xffc6e1,x+1.2,.22,z,2.75,.4,2.45,decorations);}}
  else{const ornament=mesh(theme==='galaxy'?'cyl':'diamond',tint,x,theme==='galaxy'?.05:1.2,z,theme==='galaxy'?5:1.25,theme==='galaxy'?.16:2.8,theme==='galaxy'?5:1.25,decorations);if(theme!=='galaxy')ornament.rotation.z=(i%3-1)*.33;}
 }
 if(theme==='galaxy')for(let i=0;i<45;i++)mesh('ball',0xf4e9ff,Math.sin(i*67)*70,13+i%9*3,Math.cos(i*67)*46,.15,.15,.15,decorations);
}
function stopEvent(){event=null;decorations.clear();ground.material.color.copy(groundColor);scene.background.setHex(0x9bcfdb);scene.fog.color.setHex(0x9bcfdb);}
function seconds(s){const n=Math.max(0,Math.ceil(s));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}
function changeView(){if(zoom<.65){zoom=preferred;pitch=.52;}else{preferred=zoom;zoom=0;pitch=.04;} $('view').textContent=zoom<.65?'三人称へ':'一人称へ';}
$('view').onclick=changeView;
const surface=renderer.domElement;
surface.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom+Math.sign(e.deltaY)*1.2,0,18);$('view').textContent=zoom<.65?'三人称へ':'一人称へ';},{passive:false});
const touches=new Map();let pinch=0;
surface.addEventListener('pointerdown',e=>{surface.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===1)drag={id:e.pointerId,moved:false};});
surface.addEventListener('pointermove',e=>{const old=touches.get(e.pointerId);if(!old)return;touches.set(e.pointerId,[e.clientX,e.clientY]);if(touches.size===2){const [a,b]=[...touches.values()],size=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch)zoom=clamp(zoom+(pinch-size)*.035,0,18);pinch=size;if(drag)drag.moved=true;return;}if(drag?.id!==e.pointerId)return;const dx=e.clientX-old[0],dy=e.clientY-old[1];if(dx||dy)drag.moved=true;yaw-=dx*.006;pitch=clamp(pitch+dy*.005,-1.18,1.32);});
for(const type of ['pointerup','pointercancel'])surface.addEventListener(type,e=>{touches.delete(e.pointerId);pinch=0;});
function canAct(){return !$('dialog').open&&!cinematic;}
function startKey(code,repeat=false){
 if(code==='F2'&&!repeat){admin();return;}
 if(!canAct())return;
 if(code==='KeyV'&&!repeat)changeView();
 if(code==='KeyE'&&!repeat){holding=appTime;holdFired=false;holdObject=target()?.o??null;}
 keys.add(code);
}
function stopKey(code){if(code==='KeyE'&&keys.has(code)&&!holdFired&&canAct())action(false);keys.delete(code);}
document.addEventListener('keydown',e=>{if(e.code==='F2'||!$('dialog').open&&['KeyW','KeyA','KeyS','KeyD','KeyE','KeyV'].includes(e.code)){e.preventDefault();startKey(e.code,e.repeat);}});
document.addEventListener('keyup',e=>stopKey(e.code));
for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);startKey(b.dataset.key);};for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,()=>stopKey(b.dataset.key));}
window.addEventListener('blur',()=>keys.clear());
const distance=(x,z)=>Math.hypot(actor.position.x-x,actor.position.z-z);
const attributeIcons={gold:'🟡',diamond:'💎',rainbow:'🌈',candy:'🍬',galaxy:'🌌',crystal:'🔮',yin:'☯'};
const interact=$('interact'),interactName=$('interactName'),interactHint=$('interactHint');
let holdObject=null;
function positionInteraction(){
 const o=focus?.o;
 const object=focus?.kind==='buy'?o?.mesh:focus?.kind==='owned'?placed.get(o):null;
 interact.hidden=!object||!canAct();
 if(interact.hidden)return;
 object.getWorldPosition(projection);projection.y+=Math.min(1.65,object.userData.labelHeight*.49);
 projection.project(camera);
 if(Math.abs(projection.x)>.93||Math.abs(projection.y)>.84||projection.z< -1||projection.z>1){interact.hidden=true;return;}
 interact.style.left=(1+projection.x)*50+'%';interact.style.top=(1-projection.y)*50+'%';
 interactName.textContent=roster[o.id].name;
 interactHint.textContent=focus.kind==='buy'
   ?(o.required>tier(currentLuck())?'必要 Luck Tier '+o.required:tiers[roster[o.id].rank]+' · '+money(income(o))+'/s · '+(o.gift?'配布':money(price(roster[o.id]))))
   :'持ち上げる';
 const progress=keys.has('KeyE')&&holdObject===o?clamp(appTime-holding,0,1):0;
 interact.style.setProperty('--progress',progress+'turn');
}
const lock={x:home.x,z:home.z+3.3}, unlock={x:home.x+5.1,z:home.z+2.7};
mesh('cyl',0xffd86b,lock.x,.22,lock.z,1.15,.15,1.15);
box(0x9cb8c5,unlock.x,.52,unlock.z,.65,.65,.22);
const lasers=new T.Group();scene.add(lasers);for(let i=-11;i<=11;i++)box(0xfb5b79,home.x+i*.57,1.57,home.z-home.dir*6.64*baseScale.z,.07,3.65,.08,lasers);
function target(){
 if(held&&distance(collect.x,collect.z)<1.65&&fuseInputs.length<4&&!fuse)return {kind:'deposit',label:'フューズに投入'};
 if(held){const i=owned.indexOf(held),at=pad(i);if(distance(at.x,at.z)<2.2)return {kind:'return',label:'E 長押し · 元のスロットに戻す'};return null;}
 const locked=keys.has('KeyE')&&!holdFired&&holdObject?.mesh&&active.includes(holdObject)&&!holdObject.delivery&&distance(holdObject.x,holdObject.z)<3.85?holdObject:null;
 const available=locked??active.filter(o=>!o.delivery&&distance(o.x,o.z)<2.6).sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z))[0];
 if(available){const o=available,d=roster[o.id];return {kind:'buy',o,label:o.required>tier(currentLuck())?'購入にはLuck Tier '+o.required+'が必要':'E 長押し · '+d.name+' · '+(o.gift?'配布':money(price(d)))};}
 for(const station of stations)if(distance(station.x,station.z)<3.35)return {...station,label:station.kind==='fuse'&&fuse&&now()>=fuse.end?'E 長押し · フューズを開封':'E · '+station.name};
 for(const [i,o] of owned.entries()){const s=pad(i);if(distance(s.x,s.z)<1.35)return {kind:'owned',o,label:'E · 詳細 / E 長押し · 持ち上げる'};}
 if(distance(-51,-10)<3.2)return {kind:'board',label:'E · 通知ボード'};
 if(distance(unlock.x,unlock.z)<1.45&&lockUntil>now())return {kind:'unlock',label:'E 長押し · 基地を解除'};
 return null;
}
function action(long){
 const f=target();if(!f||long&&(f.o??null)!==holdObject)return;
 switch(f.kind){
 case 'buy':{
  if(!long)return;const o=f.o,d=roster[o.id],v=o.gift?0n:price(d);
  if(tier(currentLuck())<o.required){announce('Luck Tierが足りません');return;}
  if(cash<v||owned.length+active.filter(item=>item.delivery).length>=capacity()){announce(cash<v?'所持金が足りません':'基地に空きがありません');return;}
  cash-=v;deliver(o);save();announce(d.name+' が基地へ移動中',d.name);return;}
 case 'owned':
  if(long){held=f.o;carryModel=placed.get(held);placed.delete(held);actor.add(carryModel);carryModel.position.set(0,.92,.87);announce(roster[held.id].name+' を持ち上げました',roster[held.id].name);}
  else detail(f.o);return;
 case 'return':
  if(long){carryModel.removeFromParent();carryModel=null;held=null;refreshSlots();}return;
 case 'unlock':if(long)lockUntil=0;return;
 case 'fuse':if(long)receiveFuse();else fusePanel();return;
 case 'board':if(!long)$('boardOpen').click();return;
 case 'shop':if(!long)shop();return;
 case 'luck':if(!long)luckShop();return;
 case 'trade':if(!long)panel('トレードマシン',root=>p(root,'オフライン · 接続中の相手はいません'));return;
 }
}
function moveCreature(o,dt){
 const dest=o.path[o.seg];if(!dest)return;
 const dx=dest[0]-o.x,dz=dest[1]-o.z,len=Math.hypot(dx,dz);
 let travel=(o.delivery?6.1:3.15)*dt;
 if(!o.delivery){
   const advance=Math.min(len,travel), nextX=o.x+(len?dx/len*advance:0),nextZ=o.z+(len?dz/len*advance:0);
   const obstructed=active.some(other=>other!==o&&!other.delivery&&
     (other.x>o.x+.05||(other.lanePath===o.lanePath&&other.seg>o.seg))&&
     Math.hypot(nextX-other.x,nextZ-other.z)<6.0);
   if(obstructed)travel=0;
 }
 if(len>0&&travel>0){
  const heading=Math.atan2(-dx,-dz);
  const delta=T.MathUtils.euclideanModulo(heading-o.mesh.rotation.y+Math.PI,2*Math.PI)-Math.PI;
  if(!o.headingSet){o.mesh.rotation.y=heading;o.headingSet=true;}
  else o.mesh.rotation.y+=delta*(1-Math.exp(-dt*12));
  const advance=Math.min(len,travel);o.x+=dx/len*advance;o.z+=dz/len*advance;}
 if(len<=travel){
  o.seg++;
  if(o.seg>=o.path.length){if(!o.delivery||receive(o))dropEntity(o);else o.seg--;return;}
 }
 o.mesh.position.set(o.x,o.delivery&&Math.abs(o.z-home.z)<6.6*baseScale.z?.46:.09,o.z);
 const nearby=Math.hypot(o.x-actor.position.x,o.z-actor.position.z);
 o.mesh.visible=nearby<91;
 if(o.mesh.visible)o.mesh.userData.pose(appTime+o.id,travel>0);
 if(o.mesh.visible)poseMutations(o.mesh,o.mut,o.markUntil);
 if(o.mutationAt<=appTime){
  o.mutationAt=appTime+2;
  if(event?.mutation&&!o.mut.includes(event.mutation)&&Math.random()<.1){o.mut.push(event.mutation);o.markUntil=appTime+.7;}
 }

}
function tick(dt){
 appTime+=dt;
 const clock=now();
 if(event&&event.end<=clock)stopEvent();
 const scheduled=candyWindow(clock),hour=Math.floor(clock/3600000);
 if(scheduled&&!event&&!cinematic&&lastCandyHour!==hour){lastCandyHour=hour;setEvent(scheduled);}
 drawGates();
 const entryClear=path=>active.every(o=>Math.hypot(o.x-path[0][0],o.z-path[0][1])>=7.5);
 if(entryClear(redPath)){
   const command=pendingAdmin.findIndex(cmd=>cmd.at<=appTime);
   if(command>=0){const [cmd]=pendingAdmin.splice(command,1);spawn(cmd.id,redPath,cmd.gift);nextRed=appTime+3;}
   else if(appTime>=nextRed){nextRed=appTime+3;spawn();}
 }
 if(appTime>=nextGreen&&entryClear(greenPath)){nextGreen=appTime+5;spawn(null,greenPath);}
 if(!$('globalChat').hidden&&now()>=globalUntil)$('globalChat').hidden=true;
 let x=0,z=0;
 if(canAct()){x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));}
 const walking=x||z;
 if(walking){const a=Math.hypot(x,z),velocity=(held ? .70 : equipment==='スピードシューズ'?1.2:1)*8*dt/a,dx=x*Math.cos(yaw)+z*Math.sin(yaw),dz=z*Math.cos(yaw)-x*Math.sin(yaw);const toX=clamp(actor.position.x+dx*velocity,limits.left,limits.right),toZ=clamp(actor.position.z+dz*velocity,-limits.depth,limits.depth);
 if(districtWalkable(toX,actor.position.z))actor.position.x=toX;
 if(districtWalkable(actor.position.x,toZ))actor.position.z=toZ;actor.rotation.y=Math.atan2(dx,dz);}
 actor.position.y=bases.some(base=>Math.abs(actor.position.x-base.x)<9.5*baseScale.x&&Math.abs(actor.position.z-base.z)<6.6*baseScale.z)?.40:0;
  const clip=walking?motion.walk:motion.idle,phase=(appTime/clip.seconds)%1;
 const frame=clip.frames[Math.floor(phase*clip.frames.length)];
 const limbs=[0,1].map(index=>({
   leg:{rotation:{x:frame[index*6],z:0}},knee:{rotation:{x:frame[index*6+1]}},
   arm:{rotation:{x:held?-1.35:frame[index*6+3],z:0}},elbow:{rotation:{x:held?-.45:frame[index*6+4]}},
   ankle:{rotation:{x:frame[index*6+2]}},
 }));
 avatarRig.pose(limbs,{phase,weight:walking?1:0,breathe:Math.sin(appTime*2)*.02,grounded:!walking});
 if(held&&distance(collect.x,collect.z)<1.4&&fuseInputs.length<4&&!fuse){
  owned.splice(owned.indexOf(held),1);fuseInputs.push(held);held=null;carryModel.removeFromParent();carryModel=null;refreshSlots();save();announce('投入 '+fuseInputs.length+' / 4');
 }
 if(distance(lock.x,lock.z)<.85&&lockUntil<=now()&&!tick.lockedPad){lockUntil=now()+Math.min(250,60+11*rebirth)*1000;announce('基地をロックしました');}
 tick.lockedPad=distance(lock.x,lock.z)<.85;
 lasers.visible=lockUntil>now();
 for(const o of [...active])moveCreature(o,dt);
 for(const [o,m] of placed){m.userData.pose(appTime+o.id,false);poseMutations(m,o.mut);m.rotation.y=.2;}
 const opened=openAt?Math.max(0,1-Math.abs(appTime-openAt-.9)/.9):0;
 for(const [i,slat] of slats.entries()){
   const lift=-.63+i*.18+opened*1.46;
   slat.position.y=Math.min(.72,lift);slat.visible=lift<.72;
 }
 wreath.visible=opened<.48;
 for(const decor of shutter.children.slice(slats.length+1))decor.visible=opened<.48;
 updateFuseTime();
 fs.board.userData.update(fuse?now()>=fuse.end?'開封可能':seconds((fuse.end-now())/1000):'FUSE MACHINE');
 focus=target();
 if(keys.has('KeyE')&&!holdFired&&holdObject!==(focus?.o??null)){holdFired=true;}
 if(keys.has('KeyE')&&!holdFired&&appTime-holding>=1&&canAct()){action(true);holdFired=true;focus=target();}
 $('hint').textContent=focus?.label??(held?'運搬中 · フューズの緑のゾーンへ':selectedSeed>=0?'装備中 · クリックで種を開封':lockUntil>now()&&tick.lockedPad?'ロック中です':'');
 if(focus?.o)$('hint').textContent='';
 if(appTime>announceAt)$('announce').hidden=true;
 $('event').hidden=!event;
 if(event){
   $('eventIcon').textContent=(attributeIcons[event.attribute]??'')+(mutations[event.mutation]?.[2]??'')||'🍀';
   $('eventName').textContent=[attributes[event.attribute]?.[0],mutations[event.mutation]?.[0],event.boost?'ラック +'+event.boost:''].filter(Boolean).join(' · ');
   $('eventTime').textContent=seconds((event.end-now())/1000);
 }
 if(appTime-(tick.incomeAt??0)>=1){
  tick.incomeAt=appTime;cash+=owned.filter(o=>o!==held).reduce((sum,o)=>sum+income(o),0n)*BigInt(1+rebirth);
  $('cash').textContent='$'+money(cash);$('luckHud').textContent='Luck '+currentLuck()+' · Tier '+tier(currentLuck())+' · 基地 '+owned.length+'/'+capacity();
 }
 actualZoom+=(zoom-actualZoom)*(1-Math.exp(-dt*9));actor.visible=actualZoom>.48;
 const focusPoint=new T.Vector3(actor.position.x,1.78+actor.position.y,actor.position.z), cos=Math.cos(pitch), forward=new T.Vector3(Math.sin(yaw)*cos,-Math.sin(pitch),Math.cos(yaw)*cos);
 if(actualZoom>.48){camera.position.copy(focusPoint).addScaledVector(forward,-actualZoom);camera.position.y=Math.max(.35,camera.position.y);camera.lookAt(focusPoint);}
 else{camera.position.copy(focusPoint);camera.lookAt(focusPoint.clone().add(forward));}
 if(cinematic){
  const c=cinematic,age=appTime-c.start,progress=clamp(age/5,0,1);
  c.root.position.x=redPath[0][0]+progress*13;c.root.rotation.y=-Math.PI/2;
  c.root.scale.setScalar(.48+2.52*progress);c.arm.rotation.x=age>=4.45?-1.7+(.25*Math.sin(age*31)):Math.sin(age*8)*.45;c.other.rotation.x=-Math.sin(age*8)*.35;
  for(const [i,fx] of c.aura.entries())fx.position.set(Math.cos(i+age*3)*.65,(i%8)*.24,Math.sin(i+age*3)*.47);
  camera.position.set(c.root.position.x+5,3.7+progress*1.4,8);camera.lookAt(c.root.position.x,1.45+progress*2,0);
  if(age>=5){document.body.classList.add('grey');$('skull').hidden=false;camera.position.x+=Math.sin(age*61)*.39;camera.position.y+=Math.cos(age*54)*.29;}
  if(age>=7){document.body.classList.remove('grey');$('skull').hidden=true;c.root.removeFromParent();cinematic=null;setEvent(c.config);}
 }
 const overBase=actualZoom>3&&Math.abs(actor.position.x-home.x)<10*baseScale.x&&Math.abs(actor.position.z-home.z)<6.65*baseScale.z&&camera.position.y>3.7*baseScale.y;
 roofs[0].visible=!overBase;
 camera.updateMatrixWorld();
 updateCreatureLabels();
 positionInteraction();
 renderer.render(scene,camera);
 if(preview&&preview.model){const {renderer:r,world,cam,viewport,model:o}=preview,w=viewport.clientWidth,h=viewport.clientHeight;if(w&&h){if(r.domElement.width!==w||r.domElement.height!==h){r.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}o.rotation.y+=dt*.65;r.render(world,cam);}}
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function savePanel(){
 panel('セーブデータ',root=>{
  p(root,'このブラウザーに自動保存します。別の端末やダウンロード版へ移す場合は、バックアップを使ってください。');
  const file=document.createElement('input');file.type='file';file.accept='.json,application/json';
  async function restore(){
   if(!file.files[0])return;
   try{
    const data=cleanSave(JSON.parse(await file.files[0].text()));
    if(!window.confirm('現在の進行を選んだセーブで置き換えますか？'))return;
    localStorage.setItem(key,JSON.stringify(data));
    importing=true;location.reload();
   }catch{$('notice').textContent='このファイルを読み込めません。現在のセーブは保持されました。';}
  }
  row(root,button('今すぐ保存',()=>{$('notice').textContent=save()?'保存しました。':'ブラウザー保存に失敗しました。バックアップを書き出してください。';}),button('バックアップを書き出す',()=>{
   save();
   const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot(),null,2)],{type:'application/json'})),a=document.createElement('a');
   a.href=url;a.download='Oddity-Crossing-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }));
  row(root,file,button('読み込む',restore));
  if(saveUnavailable)$('notice').textContent='ブラウザーの保存を確認できませんでした。バックアップを書き出せます。';
 });
}
$('saveMenu').onclick=savePanel;
$('backLobby').onclick=()=>{
 save();
 if(window.parent!==window)window.parent.postMessage({type:'brainrot-return'},location.origin);
 else location.assign('/');
};
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});setInterval(save,60000);
if(saved.event){setEvent(saved.event);if(saved.event.attribute==='candy'&&saved.event.end===candyWindow(now())?.end)lastCandyHour=Math.floor(now()/3600000);}
for(const item of saved.arrivals){
 spawn(item.id,[[item.x,item.z],[home.x,home.z]],true,item);deliver(active.at(-1));
}
$('view').textContent=zoom<.65?'三人称へ':'一人称へ';
refreshSlots();$('cash').textContent='$'+money(cash);$('luckHud').textContent='Luck '+luck;
let prev=performance.now();renderer.setAnimationLoop(t=>{const dt=clamp((t-prev)/1000,.001,.067);prev=t;tick(dt);});
