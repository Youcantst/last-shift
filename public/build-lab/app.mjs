import {duelStairSupport,isBuildInFront} from './build-reach.mjs';
import {duelClient} from './duel.mjs';
import {T,scene,camera,renderer,ground,targets,fixed,avatar,ready,applySkin,drawWeapon,sceneryCollision,animateAvatar,duelSkin,showDuel,duelFloor,duelTreads,duelBlocked,duelTargets} from './world.mjs';
import {shapes,fullMask,showEditCells,cellSize,descriptor,createBuild,removeBuild,validEdit,hasSupport,touchesBuild,verticalContact,intersectsBody} from './building.mjs';
const $=id=>document.getElementById(id), world=$('world'), panel=$('panel'), overlay=$('overlay');
const itemDefs={
 ar:{name:'アサルトライフル',short:'AR',rounds:30,damage:32,delay:.127,reload:1.38,range:87,auto:true},
 shotgun:{name:'ポンプショットガン',short:'SG',rounds:5,damage:108,delay:.85,reload:1.5,range:30,auto:false},
 sniper:{name:'ヘビースナイパー',short:'SR',rounds:1,damage:132,delay:1.06,reload:2.0,range:125,auto:false},
 smg:{name:'サブマシンガン',short:'SMG',rounds:35,damage:19,delay:.074,reload:1.25,range:52,auto:true},
 mini:{name:'ミニシールドポーション',short:'ミニ',shield:25,cap:50,consume:1.1},
 shield:{name:'シールドポーション',short:'シールド',shield:50,cap:100,consume:1.55},
 med:{name:'医療キット',short:'医療',health:100,consume:2.0},
 splash:{name:'チャグスプラッシュ',short:'チャグ',either:20,consume:.25},
 fish:{name:'スラープフィッシュ',short:'フィッシュ',either:40,consume:.8},
};
const defaultBindings={wall:'KeyQ',floor:'KeyC',ramp:'KeyV',roof:'KeyX',place:'Mouse0',build:'KeyB',rotate:'KeyR',edit:'KeyG',confirm:'KeyG',reset:'Mouse2',reload:'KeyT',camera:'KeyZ',jump:'Space',sprint:'ShiftLeft'};
const labels={wall:'壁',floor:'床',ramp:'階段',roof:'屋根',place:'設置',build:'建築の切り替え',rotate:'建築回転',edit:'編集開始・確定',reload:'リロード',camera:'視点切替',jump:'ジャンプ',sprint:'ダッシュ'};
const useStorage=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('frame-yard-'+key))??fallback;}catch{return fallback;}};
const store=(k,v)=>{try{localStorage.setItem('frame-yard-'+k,JSON.stringify(v));}catch{}};
const savedKeys=useStorage('keys',{});
if(!useStorage('edit-v2',false)){Object.assign(savedKeys,{edit:'KeyG',confirm:'KeyG',reset:'Mouse2'});store('keys',savedKeys);store('edit-v2',true);}
const settings={bindings:{...defaultBindings,...savedKeys},auto:useStorage('auto-v2',false),skin:useStorage('skin','sage')};
const player={x:0,y:0,z:3,yaw:0,pitch:-.14,vy:0,grounded:true,health:100,shield:100};
const loadout=['ar','shotgun','sniper','smg','mini'], ammo={};
for(const [name,item] of Object.entries(itemDefs))if(item.rounds)ammo[name]=item.rounds;
const builds=new Map(), keys=new Set(), damageFx=[], tracers=[];
const ray=new T.Raycaster(), center=new T.Vector2(), forward=new T.Vector3(), lookAt=new T.Vector3(), tmp=new T.Vector3();
const worldAxis=new T.Vector3(), shotPoint=new T.Vector3();
let selected=0, building=false, buildType='wall', turn=0, editor=null, showThird=true;
let preview=null, previewKey='', heldBuild=false, nextBuild=0, activeMenu='', bindingKey='', firing=false, firstLock=false, task=null, nextShot=0, hits=0, zoom=false;
let crouched=false,duelToken='',lastDuelSend=0;
let last=performance.now(),sim=0,toastTimer,audio;
const names=Object.keys(shapes);
function text(tag,value,cls){
 const e=document.createElement(tag);if(value!==undefined)e.textContent=value;if(cls)e.className=cls;return e;
}
function button(label,fn,cls=''){
 const b=text('button',label,cls);b.type='button';b.onclick=fn;return b;
}
function notify(msg){clearTimeout(toastTimer);$('toast').textContent=msg;toastTimer=setTimeout(()=>$('toast').textContent='',2200);}
const mouseNames={Mouse0:'左クリック',Mouse2:'右クリック',Mouse3:'サイドボタン1',Mouse4:'サイドボタン2'};
function keyName(code){
 return mouseNames[code]||(code==='ShiftLeft'||code==='ShiftRight'?'Shift':code?.replace(/^(Key|Digit)/,'')||'未設定');
}
const duel=duelClient({
 changed(value){
   const joined=!duelToken&&!!value;
   showDuel(value,duel.id);
   const self=value?.players.find(p=>p.id===duel.id);
   if(value&&!self)return;
   if(self&&value.phase!=='lobby'&&(player.health!==self.hp||player.shield!==self.shield)){
     player.health=self.hp;player.shield=self.shield;refresh();
   }
   if(value?.phase==='approach'&&(pendingDuelReset||mySide!==self?.side)){pendingDuelReset=false;mySide=self?.side??-1;resetDuelPlayer();}
   if(!value){mySide=-1;pendingDuelReset=false;}
   if(!value)$('duelStatus').textContent='フリーモード';
   else{
     const winner=value.players.find(p=>p.id===value.winner);
     $('duelStatus').textContent=value.phase==='lobby'?'ソロ練習 · 招待 '+value.code:
       value.phase==='approach'?(self.side<0?'観戦中':value.starts?'まもなく開始':'階段を下り、中央の壁に近づく'):
       value.phase==='fight'?(self.side<0?'観戦中':'対戦中'):winner?.name+' の勝ち';
   }
   const token=value?JSON.stringify([value.code,value.phase,value.players.map(p=>p.name),value.winner]):'';
   if(joined){closeMenu();notify('ルーム '+value.code+' · 参加者を待ちながら練習できます');}
   if(token!==duelToken){
     const before=duelToken;duelToken=token;
     if(value?.phase==='fight'&&before.includes('approach'))notify('勝負開始！');
     if(activeMenu==='duel'||value?.phase==='result')openMenu('duel');
   }
 },
 reset(){for(const p of builds.values())removeBuild(p.mesh);builds.clear();
   pendingDuelReset=true;
 },
 hit({amount,shield,x,y,z}){hits++;damageEffect(new T.Vector3(x,y,z),amount,shield);refresh();},
 build(data){
   removeBuild(builds.get(data.key)?.mesh);builds.delete(data.key);
   if(data.remove)return;
   const piece={key:data.key,type:data.kind,x:data.x,y:data.y,z:data.z,angle:data.turn,mask:data.bits,hp:235};
   scene.add(createBuild(piece));builds.set(piece.key,piece);
 },
 error:notify,
});
let pendingDuelReset=false;
let mySide=-1;
function resetDuelPlayer(){
 closeMenu();task=null;nextShot=0;
 for(const [id,item] of Object.entries(itemDefs))if(item.rounds)ammo[id]=item.rounds;
 refresh();
 const self=duel.state?.players.find(p=>p.id===duel.id);
 if(self?.side>=0)Object.assign(player,{x:self.x,y:self.y,z:self.z,yaw:self.yaw,pitch:-.06,vy:0,grounded:true});
}
function duelMenu(){
 const room=duel.state;
 panel.replaceChildren(text('h2','1v1ルーム'));
 if(!room){
   const name=document.createElement('input'),code=document.createElement('input'),list=text('div','公開ルームを取得中…');
   name.placeholder='プレイヤー名';name.maxLength=16;code.placeholder='招待コード';code.maxLength=6;
   name.value=localStorage.getItem('shift-name')||'';
   code.value=new URLSearchParams(location.search).get('room')||'';
   name.oninput=()=>localStorage.setItem('shift-name',name.value.trim());
   const join=(value,create=false)=>{
     const roomCode=value.trim().toUpperCase();
     if(!create&&!/^[A-F0-9]{6}$/.test(roomCode)){notify('6文字の招待コードを入力してください');return;}
     duel.join({name:name.value,code:roomCode,create,suit:Number(localStorage.getItem('shift-suit'))});
   };
   const update=rooms=>{
     list.replaceChildren(...rooms.map(r=>button(r.host+' の部屋　'+r.count+'/4',()=>join(r.code))));
     if(!rooms.length)list.textContent='参加できる公開ルームはありません';
   };
   duel.list(update);
   code.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();join(code.value);}};
   panel.append(row('プレイヤー名',name),row('招待コード',code),button('部屋を作成',()=>join('',true),'primary'),button('参加',()=>join(code.value)),list);
 }else{
   panel.append(text('p',room.code+'　'+room.players.length+'/4人'),button('招待リンクをコピー',async()=>{
     const url=new URL(location.pathname,location.origin);url.searchParams.set('room',room.code);
     try{await navigator.clipboard.writeText(url.href);notify('招待リンクをコピーしました');}
     catch{notify('招待コード '+room.code);}
   }));
   for(const p of room.players)panel.append(text('p',p.name+(p.id===room.host?'　ホスト':p.side<0&&room.phase!=='lobby'?'　観戦':'')));

   panel.append(button('装備を選ぶ',()=>openMenu('armory')),button('ルームを退出',()=>{duel.leave();closeMenu();}));
 }
 panel.append(button('LAST SHIFTに戻る',returnToLastShift),button('閉じる',()=>{closeMenu();lock();}));
}
function refresh(){
 $('hp').value=$('hpText').textContent=player.health;$('shield').value=$('shieldText').textContent=player.shield;
 $('counter').textContent='命中 '+hits;
 $('mode').textContent=building?'建築':'装備';
 const current=itemDefs[loadout[selected]];
 $('itemName').textContent=building?shapes[buildType]:current.name;
 $('ammo').textContent=building?'資材 ∞':task?task.label:current.rounds?ammo[loadout[selected]]+' / ∞':'∞';
 const slots=building?names.map(type=>[shapes[type],type===buildType,()=>selectBuild(type)]):loadout.map((name,i)=>[String(i+1)+' '+itemDefs[name].short,i===selected,()=>selectItem(i)]);
 $('slots').replaceChildren(...slots.map(([name,on,action])=>button(name,action,on?'active':'')));
 const k=settings.bindings;
 $('controls').textContent=building
   ? 'WASD 移動  ·  '+keyName(k.place)+' 設置  ·  '+keyName(k.rotate)+' 回転  ·  '+keyName(k.edit)+' 編集  ·  '+keyName(k.build)+' 武器に戻る'
   : 'WASD 移動  ·  '+keyName(k.sprint)+' ダッシュ  ·  '+keyName(k.build)+' 建築  ·  '+keyName(k.edit)+' 編集  ·  Tab 装備';
}
function selectItem(slot){
 selected=slot;building=false;task=null;zoom=false;drawWeapon(loadout[selected]);refresh();
}
function selectBuild(type){
 if(!building)turn=0;
 building=true;buildType=type;task=null;zoom=false;refresh();
}
function clearControls(){keys.clear();firing=false;zoom=false;heldBuild=false;if(editor)editor.pressed=null;}
function closeMenu(){overlay.hidden=true;activeMenu='';bindingKey='';clearControls();}
function openMenu(name){
 if(editor)closeEdit();
 activeMenu=name;bindingKey='';overlay.hidden=false;clearControls();
 if(document.pointerLockElement)document.exitPointerLock();
 renderMenu();
}
function row(label,field){
 const labelEl=text('label',undefined,'setting');labelEl.append(text('span',label),field);return labelEl;
}
function renderMenu(){
 if(activeMenu==='duel'){duelMenu();return;}
 const exit=button(activeMenu==='intro'?'練習開始':'練習に戻る',()=>{closeMenu();lock();},'primary');
 const title=activeMenu==='intro'?'FRAME YARD':activeMenu==='armory'?'装備を選ぶ':'操作設定';
 panel.replaceChildren(text('small','フリーモード','eyebrow'),text(activeMenu==='intro'?'h1':'h2',title));
 if(activeMenu==='intro'){
   panel.append(button('オンライン1v1',()=>openMenu('duel'),'primary'));
   panel.append(text('p','資材無限の建築練習場。壁を組み、グリッドを編集し、標的で武器を試せます。'));
 }else if(activeMenu==='armory'){
   const slot=document.createElement('select');
   loadout.forEach((_,i)=>{const o=text('option','スロット '+(i+1));o.value=i;slot.append(o);});slot.value=selected;
   panel.append(row('差し替えるスロット',slot));
   const columns=text('div',undefined,'columns');
   for(const [name,item] of Object.entries(itemDefs)){
     const choose=button('',()=>{loadout[Number(slot.value)]=name;selectItem(Number(slot.value));closeMenu();lock();},'choice');
     choose.append(text('b',item.name),text('small',item.rounds?'装弾数 '+item.rounds+' · 弾薬無限':'回復アイテム · 使用回数無限'));
     columns.append(choose);
   }
   panel.append(columns);
 }else{
   const flag=document.createElement('input');flag.type='checkbox';flag.checked=settings.auto;
   flag.onchange=()=>{settings.auto=flag.checked;store('auto-v2',settings.auto);};
   const skin=document.createElement('select');
   for(const [id,name] of [['sage','セージ'],['copper','コッパー'],['slate','スレート']]){
     const o=text('option',name);o.value=id;skin.append(o);
   }
   skin.value=settings.skin;skin.onchange=()=>{settings.skin=skin.value;applySkin(skin.value);store('skin',skin.value);};
   panel.append(row('左右クリックを離して編集確定',flag),row('スキンカラー',skin));
   for(const [name,label] of Object.entries(labels)){
     const bindButton=button(bindingKey===name?'キー／サイドボタンを押す':keyName(settings.bindings[name]),()=>{bindingKey=name;renderMenu();},'binding');
     bindButton.setAttribute('aria-label',label+'の割り当て '+keyName(settings.bindings[name]));
     panel.append(row(label,bindButton));
     if(bindingKey===name){
       const mouse=text('div',undefined,'actions');
       if(name==='place')mouse.append(button('左クリック',()=>bind('Mouse0')),button('右クリック',()=>bind('Mouse2')));
       mouse.append(button('サイドボタン1',()=>bind('Mouse3')),button('サイドボタン2',()=>bind('Mouse4')));
       panel.append(mouse);
     }
   }
 }
 const controls=text('div',undefined,'actions');
 if(activeMenu==='settings'){
   controls.append(button('初期キーに戻す',()=>{settings.bindings={...defaultBindings};store('keys',settings.bindings);renderMenu();refresh();}));
   controls.append(button('建築を全消去',()=>{for(const p of builds.values())removeBuild(p.mesh);builds.clear();notify('建築を消去しました');closeMenu();lock();}));
 }else if(activeMenu==='intro')controls.append(button('操作設定',()=>openMenu('settings')));
 if(activeMenu==='armory'&&!duel.state)controls.append(button('体力・シールドを減らす',()=>{player.health=55;player.shield=15;refresh();closeMenu();lock();}));
 controls.append(button('LAST SHIFTに戻る',returnToLastShift),exit);panel.append(controls);
}
function bind(code){
 const action=bindingKey;
 if(!action)return false;
 if(['Escape','Tab','KeyW','KeyA','KeyS','KeyD'].includes(code)){
   bindingKey='';renderMenu();notify('移動とメニューのキーは固定です');return true;
 }
 if((code==='Mouse0'||code==='Mouse2')&&action!=='place')return true;
 if(!code.startsWith('Mouse')||Object.hasOwn(mouseNames,code)){
   const previous=settings.bindings[action];
   const other=Object.keys(settings.bindings).find(k=>k!==action&&k!=='confirm'&&k!=='reset'&&settings.bindings[k]===code);
   if(other){
     const setup=defaultBindings[other];
     const usable=previous&&(other==='place'||(previous!=='Mouse0'&&previous!=='Mouse2'));
     const unusedDefault=!Object.entries(settings.bindings).some(([k,value])=>k!==action&&k!==other&&value===setup);
     settings.bindings[other]=usable?previous:unusedDefault?setup:null;
   }
   settings.bindings[action]=code;if(action==='edit')settings.bindings.confirm=code;store('keys',settings.bindings);
 }
 bindingKey='';renderMenu();refresh();return true;
}
function lock(){if(document.pointerLockElement||activeMenu)return;try{world.requestPointerLock()?.catch(()=>{});}catch{}}
function aim(max=120,includeTargets=false){
 camera.updateMatrixWorld();
 ray.setFromCamera(center,camera);ray.far=max;
 const objects=[ground,...fixed,...[...builds.values()].map(p=>p.mesh)];
 if(includeTargets)objects.push(...(duel.state&&duel.state.phase!=='lobby'?duelTargets():targets.filter(t=>!t.reset).map(t=>t.root)));
 return ray.intersectObjects(objects,true)[0];
}
function reachHit(range){
 const origin=new T.Vector3(player.x,player.y+(crouched?1.12:1.54),player.z);
 ray.set(origin,forward);ray.far=range;
 const meshes=[ground,...fixed,...(duel.state?duelTreads:[]),...[...builds.values()].map(p=>p.mesh)];
 for(const mesh of meshes)mesh.updateMatrixWorld(true);
 return ray.intersectObjects(meshes,true)[0];
}
function proposed(){
 // Use the player's reach, not the third-person camera's offset.
 const hit=reachHit(7.3);
 const atFeet=buildType==='floor'&&forward.y<-.62;
 const point=atFeet?new T.Vector3(player.x,player.y,player.z):hit?.point.clone()||new T.Vector3(player.x+forward.x*4.3,player.y,player.z+forward.z*4.3);
 const hitPiece=!atFeet&&hit?.object.userData.build;
 if(hitPiece){
   worldAxis.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
   if(worldAxis.dot(forward)>0)worldAxis.negate();
   if(hitPiece.type==='wall'&&buildType==='wall'&&point.y>hitPiece.y+cellSize-.34)point.y=hitPiece.y+cellSize+.03;
   else point.addScaledVector(worldAxis,.10);
 }
 if(Math.abs(point.x)>28.4||point.z< -36.2||point.z>8.2)return null;
 const quarter=(Math.round(player.yaw/(Math.PI/2))+turn+4)%4;
 let p=descriptor(buildType,point,quarter);
 const stairHeight=duel.state?duelStairSupport(p):0;
 if(stairHeight&&point.y<=stairHeight+.2)p=descriptor(buildType,point,quarter,stairHeight);
 if(!isBuildInFront(p,player)||Math.hypot(p.x-player.x,p.z-player.z)>8.4||sceneryCollision(p.x,p.y,p.z)||builds.has(p.key)||
    !(stairHeight&&p.y===stairHeight)&&!hasSupport(p,builds.values()))return null;
 return p;
}
function place(quiet=false){
 const p=proposed();
 if(duel.state&&duel.state.phase!=='lobby'&&(duel.state.phase!=='fight'||mySide<0))return;
 if(!p){if(!quiet)notify('目の前の、支えがある場所に建築できます');return;}
 if(builds.size>=340)return notify('建築数の上限です。設定から全消去できます');
 scene.add(createBuild(p));builds.set(p.key,p);if(duel.state)duel.build(p);sound('place');updatePreview();
}
function updatePreview(){
 const p=building&&!editor&&!activeMenu?proposed():null;
 if((p?.key||'')===previewKey)return;
 if(preview)removeBuild(preview);
 preview=p?createBuild(p,true):null;previewKey=p?.key||'';
 if(preview)scene.add(preview);
}
function editMark(){
 const {bits,piece,tint,hover}=editor;
 showEditCells(tint,piece.type,bits,hover);
 $('editTip').textContent=validEdit(piece.type,bits)
   ? settings.auto?'離すと確定 · 右クリックでリセット':keyName(settings.bindings.edit)+' 確定 · 右クリックでリセット'
   :'残るマスをひとつにつなげてください';
}
function startEdit(){
 const hit=aim(12),piece=hit?.object.userData.build;
 if(!piece||piece.type==='ramp'||Math.hypot(hit.point.x-player.x,hit.point.y-player.y,hit.point.z-player.z)>8.4){
   return notify('壁・床・屋根に照準を合わせてください');
 }
 const tint=createBuild(piece,'edit');
 piece.mesh.visible=false;scene.add(tint);
 editor={piece,tint,bits:piece.mask,visited:new Set(),add:null,hover:null,pressed:null};
 $('editTip').hidden=false;clearControls();lock();
 editMark();updatePreview();
}
function targetEditCell(){
 if(!editor)return;
 editor.tint.updateMatrixWorld(true);
 camera.updateMatrixWorld();
 ray.setFromCamera(center,camera);ray.far=12;
 const hit=ray.intersectObjects(editor.tint.children,false)[0],cell=hit?.object.userData.cell??null;
 if(cell!==editor.hover){editor.hover=cell;editMark();}
 if(editor.pressed!==0||cell===null||editor.visited.has(cell))return;
 editor.visited.add(cell);
 if(editor.add===null)editor.add=!(editor.bits&(1<<cell));
 if(editor.add)editor.bits|=1<<cell;else editor.bits&=~(1<<cell);
 editMark();
}
function closeEdit(){
 if(editor){removeBuild(editor.tint);editor.piece.mesh.visible=true;}
 editor=null;$('editTip').hidden=true;clearControls();
}
function confirmEdit(){
 if(!editor)return;
 const {piece,bits}=editor;
 if(!validEdit(piece.type,bits)){editMark();return;}
 closeEdit();removeBuild(piece.mesh);piece.mask=bits;
 scene.add(createBuild(piece));if(duel.state)duel.build(piece);sound('place');lock();
}
function resetEdit(){if(editor){editor.bits=fullMask(editor.piece.type);editMark();}}
let noiseBuffer;
function sound(type,kind){
 try{
   audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});
   const now=audio.currentTime, shot=type==='shoot';
   const [low,high,tail,level]=({ar:[91,2350,.19,.26],shotgun:[61,1680,.33,.34],sniper:[53,2840,.39,.34],smg:[118,3050,.13,.18]}[kind]||[156,820,.13,.11]);
   if(!noiseBuffer){
     noiseBuffer=audio.createBuffer(1,Math.round(audio.sampleRate*.45),audio.sampleRate);
     const samples=noiseBuffer.getChannelData(0);
     for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
   }
   const crunch=audio.createBufferSource(),filter=audio.createBiquadFilter(),air=audio.createGain();
   crunch.buffer=noiseBuffer;filter.type='lowpass';filter.frequency.setValueAtTime(high,now);
   filter.frequency.exponentialRampToValueAtTime(160,now+tail);
   air.gain.setValueAtTime(level,now);air.gain.exponentialRampToValueAtTime(.001,now+tail);
   crunch.connect(filter).connect(air).connect(audio.destination);crunch.start(now);crunch.stop(now+tail);
   const body=audio.createOscillator(),thump=audio.createGain();
   body.type='sine';body.frequency.setValueAtTime(low*1.8,now);body.frequency.exponentialRampToValueAtTime(low*.52,now+.09);
   thump.gain.setValueAtTime(level*(shot?.82:.54),now);thump.gain.exponentialRampToValueAtTime(.001,now+.105);
   body.connect(thump).connect(audio.destination);body.start(now);body.stop(now+.11);
 }catch{}
}
function damageEffect(point,n,shieldHit){
 const el=text('div',String(n),'damage'+(shieldHit?' shieldHit':''));$('fx').append(el);
 const fragments=[];
 for(let i=0;i<5;i++){const e=text('i',undefined,'fragment');$('fx').append(e);fragments.push(e);}
 damageFx.push({point:point.clone().add(new T.Vector3(0,.36,0)),el,fragments,at:sim});
}
function removeFloating(){
 const unlinked=new Set(builds.values()),supported=[];
 for(const piece of unlinked)if(piece.y===0||(duel.state&&duelStairSupport(piece)===piece.y)){unlinked.delete(piece);supported.push(piece);}
 for(const item of supported)for(const piece of unlinked)if(touchesBuild(item,piece)){unlinked.delete(piece);supported.push(piece);}
 for(const item of unlinked){removeBuild(item.mesh);builds.delete(item.key);if(duel.state)duel.build(item,true);}
}
function damage(hit,item){
 const unit=hit.object.userData.unit,p=hit.object.userData.build;
 const close=item===itemDefs.shotgun?Math.max(.24,1-(Math.max(hit.distance-5,0))*.053):1;
 const amount=Math.round(item.damage*close*(hit.object.userData.head?1.55:1));
 if(unit){
   hits++;const shieldHit=unit.shield>0, shieldUsed=Math.min(unit.shield,amount);
   unit.shield-=shieldUsed;unit.hp-=amount-shieldUsed;
   damageEffect(hit.point,amount,shieldHit);unit.shake=sim;
   if(unit.hp<=0){unit.reset=sim+1.55;unit.root.visible=false;}
 }else if(p){
   p.hp-=amount;damageEffect(hit.point,amount,false);
   if(p.hp<=0){removeBuild(p.mesh);builds.delete(p.key);if(duel.state)duel.build(p,true);removeFloating();}
 }
}
function shot(){
 const id=loadout[selected],item=itemDefs[id];
 if(sim<nextShot||task||duel.state&&duel.state.phase!=='lobby'&&(duel.state.phase!=='fight'||mySide<0))return;
 if(!item.rounds)return duel.state?notify('対戦では回復アイテムを使えません'):heal(item);
 if(ammo[id]<=0)return reload();
 nextShot=sim+item.delay;ammo[id]--;sound('shoot',id);
 const hit=aim(item.range,true);
 if(hit?.object.userData.duelTarget)duel.fire(id,hit.object.userData.duelTarget);
 else if(hit)damage(hit,item);
 const end=hit?.point||ray.ray.at(Math.min(item.range,45),shotPoint);
 const from=new T.Vector3(player.x,player.y+1.36,player.z).addScaledVector(forward,.7);
 const trace=new T.Line(new T.BufferGeometry().setFromPoints([from,end]),new T.LineBasicMaterial({color:0xffd781,transparent:true,opacity:.9}));
 scene.add(trace);tracers.push({trace,until:sim+.105});refresh();
}
function reload(){
 const id=loadout[selected],item=itemDefs[id];if(task||!item.rounds||ammo[id]>=item.rounds)return;
 task={label:'リロード中',until:sim+item.reload,done:()=>{ammo[id]=item.rounds;}};
 refresh();
}
function heal(item){
 if((item.health&&player.health>=100)||(item.shield&&player.shield>=item.cap)||item.either&&player.health>=100&&player.shield>=100)return notify('回復は必要ありません');
 task={label:'使用中',until:sim+item.consume,done:()=>{
   if(item.health)player.health=Math.min(100,player.health+item.health);
   if(item.shield)player.shield=Math.min(item.cap,player.shield+item.shield);
   if(item.either){const add=Math.min(100-player.health,item.either);player.health+=add;player.shield=Math.min(100,player.shield+item.either-add);}
   notify(item.name+'を使用');
 }};refresh();
}
function movement(dt){
 if(activeMenu||editor||duel.state&&duel.state.phase!=='lobby'&&(!['approach','fight'].includes(duel.state.phase)||mySide<0))return false;
 const right=Number(keys.has('KeyD'))-Number(keys.has('KeyA')), front=Number(keys.has('KeyW'))-Number(keys.has('KeyS')), length=Math.hypot(front,right)||1;
 const sprint=front>0&&!crouched&&keys.has(settings.bindings.sprint), speed=crouched?2.45:sprint?7.2:4.65, cy=Math.cos(player.yaw),sy=Math.sin(player.yaw);
 const dx=(right*cy-front*sy)/length*speed*dt,dz=(-front*cy-right*sy)/length*speed*dt;
 const wall=(x,z)=>sceneryCollision(x,player.y+.04,z)||(duel.state&&duelBlocked(x,player.y,z)&&(!duelBlocked(player.x,player.y,player.z)||Math.abs(z+10)<Math.abs(player.z+10)))||[...builds.values()].some(p=>{
   if(!intersectsBody(p,x,player.y,z))return false;
   const wallDistance=(u,v)=>Math.abs((u-p.x)*Math.sin(p.angle)+(v-p.z)*Math.cos(p.angle));
   return !intersectsBody(p,player.x,player.y,player.z)||wallDistance(x,z)<=wallDistance(player.x,player.z);
 });
 if(!wall(player.x+dx,player.z))player.x+=dx;
 if(!wall(player.x,player.z+dz))player.z+=dz;
 const base=duel.state?duelFloor(player.x,player.z):0;
 const previous=player.y;
 player.vy-=16*dt;
 const next=previous+player.vy*dt;
 const contact=verticalContact(builds.values(),player.x,player.z,previous,next,crouched?1.17:1.69);
 if(Number.isFinite(contact.ceiling)){
   player.y=contact.ceiling;player.vy=0;player.grounded=false;
 }else if(next<=Math.max(base,contact.floor)){
   player.y=Math.max(base,contact.floor);player.vy=0;player.grounded=true;
 }else{player.y=next;player.grounded=false;}
 return !!(right||front);
}
function toCamera(){
 forward.set(-Math.sin(player.yaw)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(player.yaw)*Math.cos(player.pitch));
 if(duel.state&&mySide<0&&duel.state.phase!=='lobby'){camera.position.set(10,8,-3);camera.lookAt(0,2,-10);return;}
 const eye=player.y+(crouched?1.04:1.56);
 camera.position.set(player.x,eye,player.z);
 if(showThird){
   let arm=0;
   for(let i=.2;i<=4.399;i+=.2){
     const x=player.x-forward.x*i,z=player.z-forward.z*i,y=eye-forward.y*i;
     if(sceneryCollision(x,y,z)||[...builds.values()].some(p=>intersectsBody(p,x,y-.22,z)))break;arm=i;
   }
   camera.position.addScaledVector(forward,-arm);
   camera.position.x+=Math.cos(player.yaw)*.46*(arm/4.2);
   camera.position.z-=Math.sin(player.yaw)*.46*(arm/4.2);
   camera.position.y+=.14*(arm/4.2);
 }
 camera.lookAt(lookAt.copy(camera.position).add(forward));
 const desired=zoom?(itemDefs[loadout[selected]]===itemDefs.sniper?32:49):66;
 if(Math.abs(camera.fov-desired)>.1){camera.fov+=(desired-camera.fov)*.28;camera.updateProjectionMatrix();}
}
function visualEffects(){
 for(let i=damageFx.length-1;i>=0;i--){
   const e=damageFx[i],age=sim-e.at;
   if(age>.84){e.el.remove();e.fragments.forEach(e=>e.remove());damageFx.splice(i,1);continue;}
   tmp.copy(e.point);tmp.y+=age*.75;tmp.project(camera);
   const l=(tmp.x+1)*innerWidth/2,t=(1-tmp.y)*innerHeight/2;
   e.el.style.left=l+'px';e.el.style.top=t+'px';e.el.style.opacity=tmp.z>1?0:Math.min(1,(.84-age)*4);
   e.el.style.transform='translate(-50%,-75%) scale('+Math.min(1,age*7+.63)+') rotate('+Math.max(0,age-.25)*8+'deg)';
   const burst=Math.max(0,age-.16);
   e.fragments.forEach((f,i)=>{
     const a=i*1.25;f.style.left=l+'px';f.style.top=t+'px';
     f.style.transform='translate('+Math.cos(a)*burst*100+'px,'+Math.sin(a)*burst*77+'px) rotate('+burst*230+'deg)';
     f.style.opacity=tmp.z>1||age<.16?0:Math.max(0,1-burst*2.1);
   });
 }
 for(let i=tracers.length-1;i>=0;i--)if(sim>=tracers[i].until){
   const {trace}=tracers[i];scene.remove(trace);trace.geometry.dispose();trace.material.dispose();tracers.splice(i,1);
 }
 for(const t of targets){
   if(t.reset&&sim>=t.reset){t.reset=0;t.hp=100;t.shield=50;t.root.visible=true;}
   const remaining=Math.max(0,.18-(sim-t.shake));t.root.rotation.x=-remaining*.72;
 }
}
function loop(now){
 const elapsed=Math.min(.12,(now-last)/1000);last=now;sim+=elapsed;
 const steps=Math.max(1,Math.ceil(elapsed/.03));
 let moving=false;
 for(let i=0;i<steps;i++)moving=movement(elapsed/steps)||moving;
 const dt=Math.min(.05,elapsed);
 toCamera();targetEditCell();updatePreview();
 if(heldBuild&&building&&!editor&&!activeMenu&&sim>=nextBuild){nextBuild=sim+.105;place(true);}
 if(task&&sim>=task.until){task.done();task=null;refresh();}
 if(firing&&!building&&!activeMenu&&!editor&&itemDefs[loadout[selected]].auto)shot();
 const backward=keys.has('KeyS')&&!keys.has('KeyW');
 animateAvatar(player,dt,showThird&&(!duel.state||duel.state.phase==='lobby'||mySide>=0),moving,!backward&&!crouched&&keys.has(settings.bindings.sprint),building,backward,crouched);
 if(duel.state&&mySide>=0&&now-lastDuelSend>45){lastDuelSend=now;duel.move(player);}
 visualEffects();renderer.render(scene,camera);requestAnimationFrame(loop);
}
document.addEventListener('pointerlockchange',()=>{
 firstLock=document.pointerLockElement===world;
 if(!firstLock)clearControls();
});
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement!==world||activeMenu)return;
 const d=Math.hypot(e.movementX,e.movementY);
 if(!d)return;
 if(firstLock){firstLock=false;return;}
 if(d>340)return;
 player.yaw-=e.movementX*.003;player.pitch=Math.max(-1.12,Math.min(1.12,player.pitch-e.movementY*.0025));
});
world.addEventListener('mousedown',e=>{
 if(activeMenu||sideButton(e))return;
 if(editor){
   if(document.pointerLockElement!==world)lock();
   if((e.button===0||e.button===2)&&editor.pressed===null){
     editor.pressed=e.button;editor.visited.clear();editor.add=null;
     if(e.button===2)resetEdit();else targetEditCell();
   }
   return;
 }
 if(document.pointerLockElement!==world){lock();return;}
 if(building&&settings.bindings.place==='Mouse'+e.button){heldBuild=true;nextBuild=sim+.105;place();return;}
 if(e.button===2&&!building){zoom=true;return;}
 if(e.button===0&&!building){firing=true;shot();}
});
addEventListener('mouseup',e=>{
 if(editor?.pressed===e.button){
   const changed=e.button===2||editor.visited.size>0;
   editor.pressed=null;
   if(settings.auto&&changed)confirmEdit();
   return;
 }
 if(settings.bindings.place==='Mouse'+e.button)heldBuild=false;if(e.button===0)firing=false;if(e.button===2)zoom=false;});
document.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('wheel',e=>{
 if(activeMenu||editor||!e.deltaY)return;
 e.preventDefault();selectItem((selected+Math.sign(e.deltaY)+loadout.length)%loadout.length);
},{passive:false});
function runAction(code){
 const k=settings.bindings;
 if(editor){
   if(code===k.confirm)confirmEdit();
   else if(code===k.reset)resetEdit();
   return;
 }
 if(activeMenu)return;
 const type=names.find(type=>k[type]===code);
 if(type){selectBuild(type);return;}
 if(code===k.build){if(building)selectItem(selected);else selectBuild(buildType);}
 if(code===k.rotate&&building){turn=(turn+1)%4;updatePreview();}
 if(code===k.place&&building){heldBuild=true;nextBuild=sim+.105;place();}
 if(code===k.edit)startEdit();
 if(code===k.reload&&!building)reload();
 if(code===k.camera){showThird=!showThird;notify(showThird?'三人称':'一人称');}
 if(code===k.jump&&player.grounded){player.vy=6.25;player.grounded=false;}
}
function sideButton(e){return e.button===3||e.button===4;}
document.addEventListener('mousedown',e=>{
 if(!sideButton(e)){
   if(bindingKey==='place'&&e.button===2){e.preventDefault();bind('Mouse2');}
   return;
 }
 e.preventDefault();
 const code='Mouse'+e.button;
 if(bindingKey){bind(code);return;}
 if(activeMenu)return;
 if(!editor&&keys.has(code))return;
 keys.add(code);runAction(code);
},true);
document.addEventListener('mouseup',e=>{
 if(!sideButton(e))return;
 e.preventDefault();keys.delete('Mouse'+e.button);if(settings.bindings.place==='Mouse'+e.button)heldBuild=false;
},true);
document.addEventListener('auxclick',e=>{if(sideButton(e))e.preventDefault();},true);
addEventListener('blur',clearControls);
addEventListener('keydown',e=>{
 if(e.target.closest?.('input,select,textarea'))return;
 if(e.code==='Tab'||e.code==='Space')e.preventDefault();
 if(e.code.startsWith('Control')&&!e.repeat&&!activeMenu&&!editor){crouched=!crouched;e.preventDefault();return;}
 if(bindingKey){if(e.code==='Escape'){bindingKey='';renderMenu();}else bind(e.code);return;}
 if(editor){
   if(e.code==='Escape'){closeEdit();lock();}
   else if(!e.repeat)runAction(e.code);
   return;
 }
 if(e.code==='Escape'){if(activeMenu)closeMenu();else openMenu('settings');return;}
 if(e.code==='Tab'){if(activeMenu==='armory'){closeMenu();lock();}else openMenu('armory');return;}
 if(activeMenu)return;
 keys.add(e.code);
 if(e.repeat)return;
 if(/^Digit[1-5]$/.test(e.code)&&!Object.values(settings.bindings).includes(e.code)){selectItem(Number(e.code.at(-1))-1);return;}
 runAction(e.code);
});
addEventListener('keyup',e=>{keys.delete(e.code);if(e.code===settings.bindings.place)heldBuild=false;});
$('duelRoom').onclick=()=>openMenu('duel');
function returnToLastShift(){
 if(document.body.classList.contains('modeBack'))return;
 document.body.classList.add('modeBack');
 if(document.pointerLockElement)document.exitPointerLock();
 clearControls();
 if(duel.state)duel.leave();
 setTimeout(()=>location.assign('/'),420);
}
$('backMode').onclick=event=>{event.preventDefault();returnToLastShift();};
duelSkin(Number(localStorage.getItem('shift-suit')));
$('armory').onclick=()=>openMenu('armory');$('settings').onclick=()=>openMenu('settings');
drawWeapon(loadout[selected]);applySkin(settings.skin);refresh();openMenu('intro');requestAnimationFrame(loop);
ready.then(clips=>{document.body.dataset.motionClips=clips.join(',');});

if(new URLSearchParams(location.search).has('room'))openMenu('duel');
