import * as T from 'three';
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
   {end:timer.end,total:int(timer.total,0,Number.MAX_SAFE_INTEGER),special:timer.special===true}:null;
 const rawEvent=value.event;
 const event=rawEvent&&Number.isSafeInteger(rawEvent.end)&&rawEvent.end>Date.now()?
   {end:rawEvent.end,attribute:Object.hasOwn(attributes,rawEvent.attribute)?rawEvent.attribute:'',
   mutation:Object.hasOwn(mutations,rawEvent.mutation)?rawEvent.mutation:'',boost:int(rawEvent.boost,0,675),duration:5}:null;
 const range=(v,min,max,fallback)=>Number.isFinite(v)?clamp(v,min,max):fallback;
 const arrivals=Array.isArray(value.arrivals)?value.arrivals.filter(o=>o&&id(o.id)&&Number.isFinite(o.x)&&Number.isFinite(o.z)).slice(0,10+rebirth-owned.length).map(o=>({...own(o),x:range(o.x,-56,56,0),z:range(o.z,-35,35,0)})):[];
 return {cash:value.cash,owned,rebirth,discovered:[...new Set([...(Array.isArray(value.discovered)?value.discovered.filter(id):[]),...owned.map(o=>o.id)])],
   stock:seedKinds.map((_,i)=>int(value.stock?.[i],0,1000000)),fuseInputs:list(value.fuseInputs,4),fuse,
   luck:int(value.luck,0,675),items:[...new Set(Array.isArray(value.items)?value.items.filter(i=>['スピードシューズ','バット','メデューサ','シャベル'].includes(i)):[])],
   equipment:typeof value.equipment==='string'?value.equipment:'',selectedSeed:int(value.selectedSeed,-1,seedKinds.length-1,-1),
   event,arrivals,lockUntil:int(value.lockUntil,0,Number.MAX_SAFE_INTEGER),
   position:{x:range(value.position?.x,-56,56,-31),z:range(value.position?.z,-35,35,-12)},
   camera:{yaw:range(value.camera?.yaw,-Math.PI*2,Math.PI*2,0),pitch:range(value.camera?.pitch,-1.18,1.32,.54),zoom:range(value.camera?.zoom,0,18,9)}};
}
let saved=cleanSave({cash:'1500000'});
try{const previous=localStorage.getItem(key);if(previous)saved=cleanSave(JSON.parse(previous));}catch{saveUnavailable=true;}
let cash=BigInt(saved.cash), owned=saved.owned, discovered=new Set(saved.discovered), stock=saved.stock, fuseInputs=saved.fuseInputs, fuse=saved.fuse, held=null,
 selectedSeed=stock[saved.selectedSeed]>0?saved.selectedSeed:-1, luck=saved.luck, rebirth=saved.rebirth, items=saved.items,
 equipment=items.includes(saved.equipment)?saved.equipment:'', event=null, cinematic=null, pendingAdmin=[], appTime=0;
function snapshot(){
 return {version:2,cash:String(cash),owned,discovered:[...discovered],stock,fuseInputs,fuse,luck,rebirth,items,equipment,selectedSeed,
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
const rgb=(h,s=.65,l=.57)=>new T.Color().setHSL(h,s,l);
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
const ground=box(0x669871,0,-.28,0,119,.5,73);
box(0xb84d57,0,.014,0,96,.06,5.6);box(0x318e63,-38,.025,13,20,.06,4.9);box(0x318e63,-28,.025,6.7,4.9,.06,15);
for(const z of [-2.9,2.9])box(0xffcbad,0,.035,z,96,.06,.14);
const redPath=[[-47,0],[48,0]],greenPath=[[-48,13],[-28,13],[-28,0],[48,0]];
function gate(x,z,color,label){const arch=new T.Group();scene.add(arch);arch.position.set(x,0,z);box(0x294050,0,1.65,0,.65,3.3,5.2,arch);box(color,-.35,1.45,0,.13,2.9,3.75,arch);box(color,.35,1.45,0,.13,2.9,3.75,arch);sign(label,0,3.8,0,4.6,'#eafffd',arch);}
gate(-48,0,0xff756a,'メイン入口');gate(-48,13,0x89ffa5,'ラック入口');gate(49,0,0x88b4ed,'共通出口');
const bases=[];for(let i=0;i<8;i++){const x=-33+Math.floor(i/2)*22,z=(i%2?1:-1)*25,dir=Math.sign(z);bases.push({x,z,dir});box(i?0x354d59:0x426670,x,.13,z,17,.26,12);box(0x263f52,x,1.65,z+dir*6,17,3,.3);for(const s of [-1,1]){box(0x2c5261,x+s*8.5,1.55,z,.24,3.1,12);box(0x5f8192,x+s*8.3,1.58,z-dir*5.8,.3,3.2,.3);}box(0x596f7e,x,3.2,z+dir*4.8,17,.22,2.7);sign(i===0?'自分の基地':'空き基地 '+(i+1),x,3,z-dir*5.8,5);if(i===0)box(0x71dc90,x,.08,z-dir*7.1,4,.12,1.7);}
const home=bases[0], slots=[], placed=new Map();
function capacity(){return Math.min(28,10+rebirth);}
function pad(i){return {x:home.x+(i%10<5?-1:1)*(3.1+Math.floor(i/10)*1.65),z:home.z-4+(i%5)*1.86};}
function refreshSlots(){for(const s of slots)s.removeFromParent();slots.length=0;for(let i=0;i<capacity();i++){const p=pad(i);slots.push(box(0x70ae8b,p.x,.19,p.z,1.7,.07,1.36));}
 for(const [o,m] of placed){if(!owned.includes(o)){m.removeFromParent();placed.delete(o);}}
 owned.forEach((o,i)=>{if(o===held)return;let m=placed.get(o);if(!m){m=model(roster[o.id],o.attr);scene.add(m);placed.set(o,m);}const p=pad(i);m.position.set(p.x,.22,p.z);});
}
const stations=[];
function station(kind,name,x,z,color){const root=new T.Group();root.position.set(x,0,z);scene.add(root);box(0x233d4d,0,.17,0,5,.34,3.2,root);box(color,0,1.05,0,4,1.55,2.1,root);box(0x101e32,0,1.27,1.08,2.6,.77,.10,root);const board=sign(name,0,2.7,0,5,'#dbffe2',root);const s={kind,name,x,z,root,board};stations.push(s);return s;}
station('shop','アイテムショップ',-12,-9,0xc68c58);station('luck','ラックショップ',11,9,0x5cae76);station('trade','トレードマシン',28,-9,0x598aaf);
const fs=station('fuse','FUSE MACHINE',-2,9,0xc64955);box(0x46aa68,0,1.84,0,4.4,.46,2.22,fs.root);
const shutter=box(0x9a6347,.7,1.14,-1.13,2.25,1.43,.13,fs.root);
for(let i=0;i<5;i++)box(0x794a37,.7,.6+i*.23,-1.215,2.25,.044,.04,fs.root);
const collect={x:fs.x,z:fs.z-2.4};box(0x77f186,collect.x,.06,collect.z,3.8,.1,1.5);sign('COLLECT ZONE',collect.x,.43,collect.z,3.4);
for(const x of [-1.4,1.4]){mesh('cyl',0xffece0,x,2.44,0,.34,1.12,.34,fs.root);for(let n=0;n<3;n++)mesh('cyl',0xf06b69,x,2.03+n*.32,0,.37,.14,.37,fs.root);}
for(let i=0;i<7;i++)mesh('ball',i%2?0xffe194:0x93ffe4,-1.8+i*.59,1.94,-1.145,.16,.16,.16,fs.root);
for(let i=0;i<28;i++){const x=-54+i*4,z=(i%2?1:-1)*34;mesh('cyl',0x72533b,x,.7,z,.4,1.4,.4);mesh('cone',0x356952,x,2.25,z,2.4,3.2,2.4);}
function model(d,attribute='normal',silhouette=false){
 const root=new T.Group(), h=.87+(d.shape%5)*.145, tint=attributes[attribute]?.[2]||null, c=silhouette?0x000000:tint??rgb(d.coat), trim=silhouette?0x000000:tint?rgb((d.coat+.14)%1,.40,.73):rgb((d.coat+.12)%1,.66,.72);
 const style=d.shape;
 mesh(style%3===0?'box':'ball',c,0,.85*h,0,.9,1.1*h,.74,root,silhouette);
 const face=mesh(style%4===0?'diamond':style%4===1?'box':'ball',trim,0,1.56*h,-.045,.94,.77,.7,root,silhouette);
 const limbs=[];
 for(const s of [-1,1]){
  if(style%3!==0)mesh(style%2?'cone':'ball',c,s*.33,1.91*h,0,.36,.55,.34,root,silhouette).rotation.z=-s*.23;
  for(const z of (style%4===2?[-.25,.24]:[.015])){const leg=new T.Group();leg.position.set(s*.28,.62*h,z);root.add(leg);mesh('cyl',c,0,-.21,0,.19,.43,.19,leg,silhouette);mesh('ball',trim,0,-.42,-.09,.28,.22,.39,leg,silhouette);limbs.push([leg,s,z]);}
  if(style%4===3){mesh('diamond',trim,s*.64,1.08*h,.1,.8,.52,.26,root,silhouette).rotation.z=s*.42;}
  if(!silhouette){mesh('ball',0x101923,s*.17,1.62*h,-.363,.16,.17,.08,root);mesh('ball',0xfff9e4,s*.17-.026,1.65*h,-.405,.043,.05,.026,root);}
 }
 if(style>6)mesh('cone',trim,0,1.05*h,.48,.42,.7,.45,root,silhouette).rotation.x=.9;
 root.userData.pose=(t,walk)=>{for(const [leg,s,z] of limbs)leg.rotation.x=walk?Math.sin(t*9+s*1.48+z*8)*.55:Math.sin(t*2+s)*.045;face.rotation.z=Math.sin(t*(walk?6:2))*(walk?.08:.046);};
 return root;
}
const actor=new T.Group();scene.add(actor);const body=box(0x3f7c92,0,1.02,0,.58,.7,.32,actor);mesh('ball',0xf4c9a0,0,1.57,0,.5,.49,.46,actor);
box(0x3b5a66,0,1.77,0,.73,.12,.53,actor);box(0xffca78,0,1.87,0,.45,.22,.43,actor);
const arms=[-.39,.39].map(x=>{const g=new T.Group();g.position.set(x,1.3,0);actor.add(g);box(0xd7e6dd,0,-.22,0,.19,.48,.20,g);return g;});
const legs=[-.16,.16].map(x=>{const g=new T.Group();g.position.set(x,.72,0);actor.add(g);box(0x273b56,0,-.34,0,.215,.66,.23,g);return g;});
actor.position.set(saved.position.x,0,saved.position.z);
const active=[], projection=new T.Vector3(), keys=new Set();
let yaw=saved.camera.yaw,pitch=saved.camera.pitch,zoom=saved.camera.zoom,actualZoom=saved.camera.zoom,preferred=9,drag=null,focus=null,holding=0,holdFired=false,carryModel=null,lockUntil=saved.lockUntil,openAt=0,announceAt=0,noticeUntil=0;
const now=()=>Date.now();
function announce(msg,say){$('announce').textContent=msg;$('announce').hidden=false;announceAt=appTime+5;if(say&&window.speechSynthesis){speechSynthesis.cancel();const line=new SpeechSynthesisUtterance(say);line.lang='en-US';speechSynthesis.speak(line);}}
function currentLuck(){return Math.min(675,luck+(event?.boost??0));}
const luckBounds=[0,1,8,18,32,52,80,115,160,220,300,390,475,675];
function tier(n){return luckBounds.findLastIndex(v=>n>=v);}
function attrRoll(){const r=Math.random();if(event?.attribute&&r<.25)return event.attribute;const shift=event?.attribute?.length ? .25 : 0;const n=r-shift;return n<.10?'gold':n<.15?'diamond':n<.16?'rainbow':'normal';}
function spawn(id=null,path=redPath,gift=false,restored=null){
 const isGreen=path===greenPath, level=tier(currentLuck()),roll=Math.random();
 const rank=roll<.00017+level*.00004?8:roll<.0012+level*.0003?7:roll<.007+level*.003?6:roll<.035+level*.009?5:roll<.13?4:roll<.23?3:roll<.35?2:roll<.57?1:0;
 const def=id===null?rnd(lane.filter(d=>d.rank===(isGreen?rank:Math.min(6,rank)))):roster[id];if(!def)return;
 const o={id:def.id,attr:attrRoll(),mut:[],level:1,path,seg:1,x:path[0][0],z:path[0][1],gift,required:isGreen?(def.rank>=7?13:def.rank===6?10:0):0,mutationAt:appTime+2};
 if(restored)Object.assign(o,restored);
 o.mesh=model(def,o.attr);scene.add(o.mesh);
 o.label=sign(def.name,0,2.7,0,3.8,'#fff5d2',o.mesh);active.push(o);
 if(!restored&&(def.rank>5||def.rank===5&&def.base>=20e6))announce(tiers[def.rank]+' が出現：'+def.name,def.name);
}
function dropEntity(o){o.label?.material.map.dispose();o.label?.material.dispose();o.mesh.removeFromParent();active.splice(active.indexOf(o),1);}
function deliver(o){o.delivery=true;o.path=[[o.x,o.z],[home.x,home.z-home.dir*5.4],[home.x,home.z],[pad(owned.length).x,pad(owned.length).z]];o.seg=1;}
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
function panel(title,draw){panelNow=title;$('title').textContent=title;$('body').replaceChildren();$('notice').textContent='';draw($('body'));if(!$('dialog').open)$('dialog').showModal();keys.clear();}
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
function fuseOptions(){
 const total=fuseInputs.reduce((n,o)=>n+roster[o.id].base,0),special=total>=500e6;
 const pool=roster.filter(d=>d.source==='fuse'&&d.name!=='Hollow Rider');
 return {total,special,pool};
}
function fusePanel(){panel('FUSE MACHINE',root=>{const {total,special,pool}=fuseOptions();p(root,fuse?'入手まではE長押し · '+(now()<fuse.end?'処理中':'受取可能'):fuseInputs.length+' / 4 · 基本合計 '+money(total)+'/s');
 for(const o of fuseInputs)p(root,roster[o.id].name);
 if(!fuse){
 const odds=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='出現候補と確率';odds.append(summary);root.append(odds);
 if(special)p(odds,'Hollow Rider · 0.300%');
 for(const rank of ['high','base']){
   const group=pool.filter(d=>rank==='high'?d.rank>=6:d.rank===5);
   for(const d of group)p(odds,d.name+' · '+((rank==='high'?(special?7.7:8):92)/group.length).toFixed(3)+'%');
 }
 row(root,button('フューズ開始 · 90分',()=>{fuse={end:now()+5400000,total,special};fuseInputs=[];save();fusePanel();},fuseInputs.length!==4),button('投入を取り消す',()=>{if(owned.length+fuseInputs.length>capacity())return;owned.push(...fuseInputs);fuseInputs=[];refreshSlots();save();fusePanel();},!fuseInputs.length||owned.length+fuseInputs.length>capacity()));}
 });}
function receiveFuse(){if(!fuse||now()<fuse.end||owned.length+active.filter(o=>o.delivery).length>=capacity())return;const r=Math.random(),d=fuse.special&&r<.003?roster.find(d=>d.name==='Hollow Rider'):rnd(roster.filter(d=>d.source==='fuse'&&d.name!=='Hollow Rider'&&(r<.08?d.rank>=6:d.rank===5)));fuse=null;openAt=appTime;spawn(d.id,[[fs.x,fs.z-1],[fs.x,fs.z-3]],true);deliver(active.at(-1));save();announce('フューズ完成：'+d.name,d.name);}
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
let authed=false, nextRed=1,nextGreen=2,nextHour=Math.floor(now()/3600000+1)*3600000;
function select(options,selected){const s=document.createElement('select');for(const [value,label] of options)s.add(new Option(label,value));if(selected!==undefined)s.value=selected;return s;}
function number(min,max,value){const i=document.createElement('input');i.type='number';i.min=min;i.max=max;i.value=value;i.style.width='6rem';return i;}
function labelled(parent,label,control){const l=document.createElement('label');l.append(label+' ',control);row(parent,l);return control;}
function admin(){
 if(!authed){panel('管理パネル',root=>{
  const code=document.createElement('input');code.type='password';code.autocomplete='off';code.placeholder='パスコード';
  const enter=()=>{if(code.value==='96553525'){authed=true;admin();}else $('notice').textContent='パスコードが違います';};
  code.onkeydown=e=>{if(e.key==='Enter')enter();};row(root,code,button('開く',enter));
 });return;}
 panel('管理パネル',root=>{
  p(root,'ソロモード · 操作の対象はこの端末のソロセッション');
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
$('admin').onclick=admin;
function snap(config){
 const root=new T.Group();scene.add(root);
 mesh('ball',0xf0c99c,0,1.57,0,.52,.48,.45,root);mesh('cyl',0x2b263d,0,1.83,0,.95,.12,.72,root);mesh('cone',0xd45677,0,2.01,0,.68,.44,.58,root);
 box(0x283868,0,1.03,0,.67,.67,.41,root);box(0x4b6d7d,0,.42,0,.58,.65,.32,root);
 const arm=new T.Group();arm.position.set(-.42,1.31,0);root.add(arm);box(0xf4d2b2,0,-.23,0,.18,.47,.17,arm);
 const other=box(0xdca983,.42,1.08,0,.18,.47,.17,root);
 const aura=[];for(let i=0;i<18;i++)aura.push(mesh('ball',i%3===0?0xe04459:0x210e22,0,0,0,.11,.14,.11,root));
 root.position.set(-47,0,0);cinematic={root,arm,other,aura,start:appTime,config};
}
const decorations=new T.Group();scene.add(decorations);
function setEvent(options){
 event={...options,end:options.end??now()+options.duration*60000};decorations.clear();
 const theme=options.attribute||options.mutation;
 const palette={candy:[0x6aad80,0xfac0d6,0xffeeeb],galaxy:[0x3b5194,0x181a3c,0x737de2],crystal:[0x559ba8,0xcdedff,0xadf9ff],yin:[0x616674,0x8998a5,0xe2e7f2],fire:[0x9b765d,0xe99479,0xff965b],taco:[0xa5985e,0xffd995,0xffcc67],crab:[0xc2a875,0x90ddec,0xf48273],bubble:[0x74a1a2,0xc5c4f5,0xffb4ec],spark:[0x586784,0x222245,0xffcd85],glitch:[0x49786b,0x45255c,0xb97afa]};
 const [grass,sky,tint]=palette[theme]??[0x6f9e73,0x9bcfdb,0xc7eab8];
 ground.material=mat(grass);scene.background.setHex(sky);scene.fog.color.setHex(sky);
 for(let i=0;i<14;i++){const x=-46+i*6.7,z=i%2?-33:33;
  if(theme==='candy'){mesh('cyl',0xfff0ec,x,1.45,z,.42,2.9,.42,decorations);for(let n=0;n<6;n++)mesh('cyl',0xe95065,x,.26+n*.44,z,.45,.19,.45,decorations).rotation.z=.13;mesh('ball',0xffbcc7,x+.29,2.99,z,.93,.55,.43,decorations);if(i===3||i===10){box(0xff82bb,x+1.2,1.85,z,.78,3.7,1.8,decorations);mesh('ball',0xffc6e1,x+1.2,.22,z,2.75,.4,2.45,decorations);}}
  else{const ornament=mesh(theme==='galaxy'?'cyl':'diamond',tint,x,theme==='galaxy'?.05:1.2,z,theme==='galaxy'?5:1.25,theme==='galaxy'?.16:2.8,theme==='galaxy'?5:1.25,decorations);if(theme!=='galaxy')ornament.rotation.z=(i%3-1)*.33;}
 }
 if(theme==='galaxy')for(let i=0;i<45;i++)mesh('ball',0xf4e9ff,Math.sin(i*67)*70,13+i%9*3,Math.cos(i*67)*46,.15,.15,.15,decorations);
}
function stopEvent(){event=null;decorations.clear();ground.material=mat(0x669871);scene.background.setHex(0x9bcfdb);scene.fog.color.setHex(0x9bcfdb);}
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
 if(code==='KeyE'&&!repeat){holding=appTime;holdFired=false;}
 keys.add(code);
}
function stopKey(code){if(code==='KeyE'&&keys.has(code)&&!holdFired&&canAct())action(false);keys.delete(code);}
document.addEventListener('keydown',e=>{if(e.code==='F2'||!$('dialog').open&&['KeyW','KeyA','KeyS','KeyD','KeyE','KeyV'].includes(e.code)){e.preventDefault();startKey(e.code,e.repeat);}});
document.addEventListener('keyup',e=>stopKey(e.code));
for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);startKey(b.dataset.key);};for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,()=>stopKey(b.dataset.key));}
window.addEventListener('blur',()=>keys.clear());
const distance=(x,z)=>Math.hypot(actor.position.x-x,actor.position.z-z);
const lock={x:home.x,z:home.z+3.3}, unlock={x:home.x+5.1,z:home.z+2.7};
mesh('cyl',0xffd86b,lock.x,.22,lock.z,1.15,.15,1.15);
box(0x9cb8c5,unlock.x,.52,unlock.z,.65,.65,.22);
const lasers=new T.Group();scene.add(lasers);for(let i=-8;i<=8;i++)box(0xfb5b79,home.x+i*.57,1.57,home.z-home.dir*5.84,.07,2.9,.08,lasers);
function target(){
 if(held&&distance(collect.x,collect.z)<1.65&&fuseInputs.length<4&&!fuse)return {kind:'deposit',label:'フューズに投入'};
 if(held){const i=owned.indexOf(held),at=pad(i);if(distance(at.x,at.z)<2.2)return {kind:'return',label:'E 長押し · 元のスロットに戻す'};return null;}
 const available=active.filter(o=>!o.delivery&&distance(o.x,o.z)<2.6).sort((a,b)=>distance(a.x,a.z)-distance(b.x,b.z));
 if(available.length){const o=available[0],d=roster[o.id];return {kind:'buy',o,label:o.required>tier(currentLuck())?'購入にはLuck Tier '+o.required+'が必要':'E 長押し · '+d.name+' · '+(o.gift?'配布':money(price(d)))};}
 for(const station of stations)if(distance(station.x,station.z)<3.35)return {...station,label:station.kind==='fuse'&&fuse&&now()>=fuse.end?'E 長押し · フューズを開封':'E · '+station.name};
 for(const [i,o] of owned.entries()){const s=pad(i);if(distance(s.x,s.z)<1.35)return {kind:'owned',o,label:'E · 詳細 / E 長押し · 持ち上げる'};}
 if(distance(unlock.x,unlock.z)<1.45&&lockUntil>now())return {kind:'unlock',label:'E 長押し · 基地を解除'};
 return null;
}
function action(long){
 const f=target();if(!f)return;
 switch(f.kind){
 case 'buy':{
  if(!long)return;const o=f.o,d=roster[o.id],v=o.gift?0n:price(d);
  if(tier(currentLuck())<o.required){announce('Luck Tierが足りません');return;}
  if(cash<v||owned.length+active.filter(item=>item.delivery).length>=capacity()){announce(cash<v?'所持金が足りません':'基地に空きがありません');return;}
  cash-=v;deliver(o);save();announce(d.name+' が基地へ移動中');return;}
 case 'owned':
  if(long){held=f.o;carryModel=placed.get(held);placed.delete(held);actor.add(carryModel);carryModel.position.set(0,.92,.87);}
  else detail(f.o);return;
 case 'return':
  if(long){carryModel.removeFromParent();carryModel=null;held=null;refreshSlots();}return;
 case 'unlock':if(long)lockUntil=0;return;
 case 'fuse':if(long)receiveFuse();else fusePanel();return;
 case 'shop':if(!long)shop();return;
 case 'luck':if(!long)luckShop();return;
 case 'trade':if(!long)panel('トレードマシン',root=>p(root,'オフライン · 接続中の相手はいません'));return;
 }
}
function moveCreature(o,dt){
 const dest=o.path[o.seg];if(!dest)return;
 const dx=dest[0]-o.x,dz=dest[1]-o.z,len=Math.hypot(dx,dz),travel=(o.delivery?6.1:3.15)*dt;
 if(len>0){o.mesh.rotation.y=Math.atan2(-dx,-dz);const advance=Math.min(len,travel);o.x+=dx/len*advance;o.z+=dz/len*advance;}
 if(len<=travel){
  o.seg++;
  if(o.seg>=o.path.length){if(!o.delivery||receive(o))dropEntity(o);else o.seg--;return;}
 }
 o.mesh.position.set(o.x,.06+Math.sin(appTime*10+o.id)*.032,o.z);o.mesh.userData.pose(appTime+o.id,true);
 if(o.mutationAt<=appTime){
  o.mutationAt=appTime+2;
  if(event?.mutation&&!o.mut.includes(event.mutation)&&Math.random()<.1){o.mut.push(event.mutation);o.markUntil=appTime+.7;}
 }
 const d=roster[o.id], marks=o.mut.map(m=>mutations[m][2]).join(' '),prefix=o.markUntil>appTime?mutations[o.mut.at(-1)][2]+' ':'';
 o.label.userData.update(prefix+d.name+' · '+money(income(o))+'/s '+marks);
}
function tick(dt){
 appTime+=dt;
 if(now()>=nextHour){nextHour+=3600000;if(!event&&!cinematic)setEvent({attribute:'candy',mutation:'',boost:0,duration:5});}
 if(event&&event.end<=now())stopEvent();
 if(appTime>=nextRed){nextRed=appTime+3;spawn();}
 if(appTime>=nextGreen){nextGreen=appTime+5;spawn(null,greenPath);}
 for(const cmd of pendingAdmin.filter(cmd=>cmd.at<=appTime))spawn(cmd.id,redPath,cmd.gift);
 pendingAdmin=pendingAdmin.filter(cmd=>cmd.at>appTime);
 let x=0,z=0;
 if(canAct()){x=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));z=Number(keys.has('KeyW'))-Number(keys.has('KeyS'));}
 const walking=x||z;
 if(walking){const a=Math.hypot(x,z),velocity=(held ? .70 : equipment==='スピードシューズ'?1.2:1)*8*dt/a,dx=x*Math.cos(yaw)+z*Math.sin(yaw),dz=z*Math.cos(yaw)-x*Math.sin(yaw);actor.position.x=clamp(actor.position.x+dx*velocity,-56,56);actor.position.z=clamp(actor.position.z+dz*velocity,-35,35);actor.rotation.y=Math.atan2(dx,dz);}
 for(let i=0;i<2;i++){legs[i].rotation.x=walking?Math.sin(appTime*11+i*Math.PI)*.47:0;arms[i].rotation.x=held?-1.37:walking?-.72*legs[i].rotation.x:0;}
 body.position.y=1.02+(walking?Math.sin(appTime*22)*.02:0);
 if(held&&distance(collect.x,collect.z)<1.4&&fuseInputs.length<4&&!fuse){
  owned.splice(owned.indexOf(held),1);fuseInputs.push(held);held=null;carryModel.removeFromParent();carryModel=null;refreshSlots();save();announce('投入 '+fuseInputs.length+' / 4');
 }
 if(distance(lock.x,lock.z)<.85&&lockUntil<=now()&&!tick.lockedPad){lockUntil=now()+Math.min(250,60+11*rebirth)*1000;announce('基地をロックしました');}
 tick.lockedPad=distance(lock.x,lock.z)<.85;
 lasers.visible=lockUntil>now();
 for(const o of [...active])moveCreature(o,dt);
 for(const [o,m] of placed){m.userData.pose(appTime+o.id,false);m.rotation.y=.2;}
 shutter.position.y=1.14+(openAt?Math.max(0,1-Math.abs(appTime-openAt-.9)/.9)*1.4:0);
 fs.board.userData.update(fuse?now()>=fuse.end?'開封可能':seconds((fuse.end-now())/1000):'FUSE MACHINE');
 if(keys.has('KeyE')&&!holdFired&&appTime-holding>=1&&canAct()){holdFired=true;action(true);}
 focus=target();$('hint').textContent=focus?.label??(held?'運搬中 · フューズの緑のゾーンへ':selectedSeed>=0?'装備中 · クリックで種を開封':lockUntil>now()&&tick.lockedPad?'ロック中です':'レーンのキャラに近づいて購入');
 if(keys.has('KeyE')&&!holdFired&&focus)$('hint').textContent+=' ['+Math.floor(clamp(appTime-holding,0,1)*100)+'%]';
 if(appTime>announceAt)$('announce').hidden=true;
 $('event').hidden=!event;
 if(event)$('event').textContent=[attributes[event.attribute]?.[0],mutations[event.mutation]?.[0],event.boost?'ラック +'+event.boost:'',seconds((event.end-now())/1000)].filter(Boolean).join(' · ');
 if(appTime-(tick.incomeAt??0)>=1){
  tick.incomeAt=appTime;cash+=owned.filter(o=>o!==held).reduce((sum,o)=>sum+income(o),0n)*BigInt(1+rebirth);
  $('cash').textContent='$'+money(cash);$('luckHud').textContent='Luck '+currentLuck()+' · Tier '+tier(currentLuck())+' · 基地 '+owned.length+'/'+capacity();
 }
 actualZoom+=(zoom-actualZoom)*(1-Math.exp(-dt*9));actor.visible=actualZoom>.48;
 const focusPoint=new T.Vector3(actor.position.x,1.52,actor.position.z), cos=Math.cos(pitch), forward=new T.Vector3(Math.sin(yaw)*cos,-Math.sin(pitch),Math.cos(yaw)*cos);
 if(actualZoom>.48){camera.position.copy(focusPoint).addScaledVector(forward,-actualZoom);camera.position.y=Math.max(.35,camera.position.y);camera.lookAt(focusPoint);}
 else{camera.position.copy(focusPoint);camera.lookAt(focusPoint.clone().add(forward));}
 if(cinematic){
  const c=cinematic,age=appTime-c.start,progress=clamp(age/5,0,1);
  c.root.position.x=-47+progress*13;c.root.rotation.y=-Math.PI/2;
  c.root.scale.setScalar(.48+2.52*progress);c.arm.rotation.x=age>=4.45?-1.7+(.25*Math.sin(age*31)):Math.sin(age*8)*.45;c.other.rotation.x=-Math.sin(age*8)*.35;
  for(const [i,fx] of c.aura.entries())fx.position.set(Math.cos(i+age*3)*.65,(i%8)*.24,Math.sin(i+age*3)*.47);
  camera.position.set(c.root.position.x+5,3.7+progress*1.4,8);camera.lookAt(c.root.position.x,1.45+progress*2,0);
  if(age>=5){document.body.classList.add('grey');$('skull').hidden=false;camera.position.x+=Math.sin(age*61)*.39;camera.position.y+=Math.cos(age*54)*.29;}
  if(age>=7){document.body.classList.remove('grey');$('skull').hidden=true;c.root.removeFromParent();cinematic=null;setEvent(c.config);}
 }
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
if(saved.event)setEvent(saved.event);
for(const item of saved.arrivals){
 spawn(item.id,[[item.x,item.z],[home.x,home.z]],true,item);deliver(active.at(-1));
}
$('view').textContent=zoom<.65?'三人称へ':'一人称へ';
refreshSlots();$('cash').textContent='$'+money(cash);$('luckHud').textContent='Luck '+luck;
let prev=performance.now();renderer.setAnimationLoop(t=>{const dt=clamp((t-prev)/1000,.001,.067);prev=t;tick(dt);});
