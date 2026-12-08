import {duelClient} from './duel.mjs';
import {T,scene,camera,renderer,ground,targets,fixed,avatar,ready,applySkin,drawWeapon,sceneryCollision,animateAvatar,duelSkin,showDuel,duelFloor,duelBlocked,duelTargets} from './world.mjs';
import {shapes,fullMask,descriptor,createBuild,validEdit,floorAt,intersectsBody} from './building.mjs';
const $=id=>document.getElementById(id), world=$('world'), panel=$('panel'), overlay=$('overlay'), editPanel=$('edit');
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
const defaultBindings={wall:'KeyQ',floor:'KeyC',ramp:'KeyV',roof:'KeyX',place:'Mouse0',build:'KeyB',rotate:'KeyR',edit:'KeyF',confirm:'Enter',reset:'KeyG',reload:'KeyT',camera:'KeyZ',jump:'Space',sprint:'ShiftLeft'};
const labels={wall:'壁',floor:'床',ramp:'階段',roof:'屋根',place:'設置',build:'建築の切り替え',rotate:'建築回転',edit:'編集開始',confirm:'編集確定',reset:'編集リセット',reload:'リロード',camera:'視点切替',jump:'ジャンプ',sprint:'ダッシュ'};
const useStorage=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('frame-yard-'+key))??fallback;}catch{return fallback;}};
const store=(k,v)=>{try{localStorage.setItem('frame-yard-'+k,JSON.stringify(v));}catch{}};
const settings={bindings:{...defaultBindings,...useStorage('keys',{})},auto:useStorage('auto',true),skin:useStorage('skin','sage')};
const player={x:0,y:0,z:3,yaw:0,pitch:-.14,vy:0,grounded:true,health:100,shield:100};
const loadout=['ar','shotgun','sniper','smg','mini'], ammo={};
for(const [name,item] of Object.entries(itemDefs))if(item.rounds)ammo[name]=item.rounds;
const builds=new Map(), keys=new Set(), damageFx=[], tracers=[];
const ray=new T.Raycaster(), center=new T.Vector2(), forward=new T.Vector3(), lookAt=new T.Vector3(), tmp=new T.Vector3();
const worldAxis=new T.Vector3(), shotPoint=new T.Vector3();
let selected=0, building=false, buildType='wall', turn=0, editor=null, editingPointer=null, showThird=true;
let preview=null, previewKey='', activeMenu='', bindingKey='', firing=false, firstLock=false, task=null, nextShot=0, hits=0, zoom=false;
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
   if(self&&value.phase!=='lobby'&&(player.health!==self.hp||player.shield!==self.shield)){
     player.health=self.hp;player.shield=self.shield;refresh();
   }
   if(value?.phase==='approach'&&(pendingDuelReset||mySide!==self?.side)){pendingDuelReset=false;mySide=self?.side??-1;resetDuelPlayer();}
   if(!value){mySide=-1;pendingDuelReset=false;}
   if(!value)$('duelStatus').textContent='フリーモード';
   else{
     const winner=value.players.find(p=>p.id===value.winner);
     $('duelStatus').textContent=value.phase==='lobby'?'ソロ練習 · 招待 '+value.code:
       value.phase==='approach'?(self.side<0?'観戦中':value.starts?'まもなく開始':'階段を上り、中央の壁に近づく'):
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
 reset(){for(const p of builds.values())p.mesh.removeFromParent();builds.clear();
   pendingDuelReset=true;
 },
 hit({amount,shield,x,y,z}){hits++;damageEffect(new T.Vector3(x,y,z),amount,shield);refresh();},
 build(data){
   builds.get(data.key)?.mesh.removeFromParent();builds.delete(data.key);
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
   const name=document.createElement('input'),code=document.createElement('input');
   name.placeholder='プレイヤー名';code.placeholder='招待コード';
   name.value=localStorage.getItem('shift-name')||'';
   const join=code=>{if(name.value.trim())localStorage.setItem('shift-name',name.value.trim());duel.join({name:name.value,code,suit:Number(localStorage.getItem('shift-suit'))});};
   panel.append(row('プレイヤー名',name),row('招待コード',code),button('部屋を作成',()=>join(''),'primary'),button('参加',()=>join(code.value)));
 }else{
   panel.append(text('p',room.code+'　'+room.players.length+'/4人'));
   for(const p of room.players)panel.append(text('p',p.name+(p.id===room.host?'　ホスト':p.side<0&&room.phase!=='lobby'?'　観戦':'')));

   panel.append(button('装備を選ぶ',()=>openMenu('armory')),button('ルームを退出',()=>{duel.leave();closeMenu();}));
 }
 panel.append(button('閉じる',()=>{closeMenu();lock();}));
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
function clearControls(){keys.clear();firing=false;zoom=false;}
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
   flag.onchange=()=>{settings.auto=flag.checked;store('auto',settings.auto);};
   const skin=document.createElement('select');
   for(const [id,name] of [['sage','セージ'],['copper','コッパー'],['slate','スレート']]){
     const o=text('option',name);o.value=id;skin.append(o);
   }
   skin.value=settings.skin;skin.onchange=()=>{settings.skin=skin.value;applySkin(skin.value);store('skin',skin.value);};
   panel.append(row('マウスを離して編集確定',flag),row('スキンカラー',skin));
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
   controls.append(button('建築を全消去',()=>{for(const p of builds.values())scene.remove(p.mesh);builds.clear();notify('建築を消去しました');closeMenu();lock();}));
 }else if(activeMenu==='intro')controls.append(button('操作設定',()=>openMenu('settings')));
 if(activeMenu==='armory'&&!duel.state)controls.append(button('体力・シールドを減らす',()=>{player.health=55;player.shield=15;refresh();closeMenu();lock();}));
 controls.append(exit);panel.append(controls);
}
function bind(code){
 const action=bindingKey;
 if(!action)return false;
 if(['Escape','Tab','KeyW','KeyA','KeyS','KeyD','Digit1','Digit2','Digit3','Digit4','Digit5'].includes(code)){
   bindingKey='';renderMenu();notify('移動・メニュー・装備のキーは固定です');return true;
 }
 if((code==='Mouse0'||code==='Mouse2')&&action!=='place')return true;
 if(!code.startsWith('Mouse')||Object.hasOwn(mouseNames,code)){
   const previous=settings.bindings[action];
   const other=Object.keys(settings.bindings).find(k=>k!==action&&settings.bindings[k]===code);
   if(other){
     const setup=defaultBindings[other];
     const usable=previous&&(other==='place'||(previous!=='Mouse0'&&previous!=='Mouse2'));
     const unusedDefault=!Object.entries(settings.bindings).some(([k,value])=>k!==action&&k!==other&&value===setup);
     settings.bindings[other]=usable?previous:unusedDefault?setup:null;
   }
   settings.bindings[action]=code;store('keys',settings.bindings);
 }
 bindingKey='';renderMenu();refresh();return true;
}
function lock(){if(document.pointerLockElement||activeMenu||editor)return;try{world.requestPointerLock()?.catch(()=>{});}catch{}}
function aim(max=120,includeTargets=false){
 camera.updateMatrixWorld();
 ray.setFromCamera(center,camera);ray.far=max;
 const objects=[ground,...fixed,...[...builds.values()].map(p=>p.mesh)];
 if(includeTargets)objects.push(...(duel.state&&duel.state.phase!=='lobby'?duelTargets():targets.filter(t=>!t.reset).map(t=>t.root)));
 return ray.intersectObjects(objects,true)[0];
}
function proposed(){
 const hit=aim(25), actor=new T.Vector3(player.x,player.y+1.3,player.z);
 if(!hit&&Math.abs(forward.y)<.02)return null;
 const point=hit?.point.clone()||actor.addScaledVector(forward,8);
 if(hit?.object.userData.build){
   const hitPiece=hit.object.userData.build;
   worldAxis.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
   if(worldAxis.dot(forward)>0)worldAxis.negate();
   if(hitPiece.type==='wall'&&buildType==='wall'&&Math.abs(point.y-hitPiece.y-3)<.18)point.y=hitPiece.y+3.04;
   else if(hitPiece.type!=='wall'&&buildType==='floor'&&worldAxis.y>.6)point.y=hitPiece.y+3.02;
   else point.addScaledVector(worldAxis,.1);
 }
 if(Math.hypot(point.x-player.x,point.z-player.z)>19||Math.abs(point.x)>28.4||point.z< -36.2||point.z>8.2)return null;
 const quarter=(Math.round(player.yaw/(Math.PI/2))+turn)%4;
 const p=descriptor(buildType,point,(quarter+4)%4);
 if(sceneryCollision(p.x,p.y,p.z)||builds.has(p.key)||intersectsBody(p,player.x,player.y,player.z))return null;
 return p;
}
function place(){
 const p=proposed();
 if(duel.state&&duel.state.phase!=='lobby'&&(duel.state.phase!=='fight'||mySide<0))return;
 if(!p)return notify('その位置には建築できません');
 if(builds.size>=340)return notify('建築数の上限です。設定から全消去できます');
 scene.add(createBuild(p));builds.set(p.key,p);if(duel.state)duel.build(p);sound('place');updatePreview();
}
function updatePreview(){
 const p=building&&!editor&&!activeMenu?proposed():null;
 if((p?.key||'')===previewKey)return;
 if(preview)scene.remove(preview);
 preview=p?createBuild(p,true):null;previewKey=p?.key||'';
 if(preview)scene.add(preview);
}
function editMark(){
 const bits=editor.bits;
 [...$('grid').children].forEach((box,i)=>{const removed=!(bits&(1<<i));box.classList.toggle('removed',removed);box.textContent=removed?'×':'·';box.setAttribute('aria-pressed',String(removed));});
 $('editMessage').textContent=validEdit(bits)?(settings.auto?'離すと確定':'確定キーで適用'):'残るマスをひとつにつなげてください';
}
function startEdit(){
 const p=aim(19)?.object.userData.build;
 if(!p)return notify('建築物に照準を合わせてください');
 editor={piece:p,bits:p.mask,visited:new Set(),add:false};
 $('editTitle').textContent=shapes[p.type];editPanel.hidden=false;clearControls();
 if(document.pointerLockElement)document.exitPointerLock();
 editMark();updatePreview();
}
function tileEdit(i){
 if(!editor||editor.visited.has(i))return;editor.visited.add(i);
 if(editor.add)editor.bits|=1<<i;else editor.bits&=~(1<<i);
 editMark();
}
function closeEdit(){editor=null;editingPointer=null;editPanel.hidden=true;clearControls();}
function confirmEdit(){
 if(!editor)return;
 const {piece,bits}=editor;
 if(!validEdit(bits)){editMark();return;}
 if(intersectsBody({...piece,mask:bits},player.x,player.y,player.z))return notify('建築に重なる位置では確定できません');
 scene.remove(piece.mesh);piece.mask=bits;scene.add(createBuild(piece));if(duel.state)duel.build(piece);closeEdit();sound('place');lock();
}
function resetEdit(){if(editor){editor.bits=fullMask;editMark();}}
for(let i=0;i<9;i++){
 const b=button('·',()=>{});b.dataset.index=i;b.setAttribute('aria-label','マス '+(i+1));$('grid').append(b);
}
$('grid').addEventListener('pointerdown',e=>{
 const cell=e.target.closest('[data-index]');if(!editor||!cell||e.button!==0)return;
 e.preventDefault();editingPointer=e.pointerId;editor.visited.clear();
 const i=Number(cell.dataset.index);editor.add=!(editor.bits&(1<<i));tileEdit(i);
 $('grid').setPointerCapture(e.pointerId);
});
$('grid').addEventListener('pointermove',e=>{
 if(!editor||e.pointerId!==editingPointer)return;
 const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-index]');if(cell)tileEdit(Number(cell.dataset.index));
});
$('grid').addEventListener('pointerup',e=>{if(e.pointerId!==editingPointer)return;editingPointer=null;if(settings.auto)confirmEdit();});
$('grid').addEventListener('pointercancel',()=>{editingPointer=null;});
$('resetEdit').onclick=resetEdit;$('cancelEdit').onclick=()=>{closeEdit();lock();};$('confirmEdit').onclick=confirmEdit;
function sound(type){
 try{
   audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});
   const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime,shot=type==='shoot';
   osc.type=shot?'sawtooth':'triangle';osc.frequency.setValueAtTime(shot?158:370,now);
   osc.frequency.exponentialRampToValueAtTime(shot?38:210,now+.085);
   gain.gain.setValueAtTime(shot?.12:.046,now);gain.gain.exponentialRampToValueAtTime(.001,now+.11);
   osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+.115);
 }catch{}
}
function damageEffect(point,n,shieldHit){
 const el=text('div',String(n),'damage'+(shieldHit?' shieldHit':''));$('fx').append(el);
 const fragments=[];
 for(let i=0;i<5;i++){const e=text('i',undefined,'fragment');$('fx').append(e);fragments.push(e);}
 damageFx.push({point:point.clone().add(new T.Vector3(0,.36,0)),el,fragments,at:sim});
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
   if(p.hp<=0){scene.remove(p.mesh);builds.delete(p.key);if(duel.state)duel.build(p,true);}
 }
}
function shot(){
 const id=loadout[selected],item=itemDefs[id];
 if(sim<nextShot||task||duel.state&&duel.state.phase!=='lobby'&&(duel.state.phase!=='fight'||mySide<0))return;
 if(!item.rounds)return duel.state?notify('対戦では回復アイテムを使えません'):heal(item);
 if(ammo[id]<=0)return reload();
 nextShot=sim+item.delay;ammo[id]--;sound('shoot');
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
 const wall=(x,z)=>sceneryCollision(x,player.y+.04,z)||(duel.state&&duelBlocked(x,player.y,z)&&(!duelBlocked(player.x,player.y,player.z)||Math.abs(z+10)<Math.abs(player.z+10)))||[...builds.values()].some(p=>intersectsBody(p,x,player.y,z));
 if(!wall(player.x+dx,player.z))player.x+=dx;
 if(!wall(player.x,player.z+dz))player.z+=dz;
 let floor=duel.state?duelFloor(player.x,player.z):0;
 for(const p of builds.values()){
   const v=floorAt(p,player.x,player.z);
   if(v<=player.y+(player.grounded?.33:.035))floor=Math.max(floor,v);
 }
 player.vy-=16*dt;player.y+=player.vy*dt;
 if(player.y<=floor){player.y=floor;player.vy=0;player.grounded=true;}
 else player.grounded=false;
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
 const dt=Math.min(.033,(now-last)/1000);last=now;sim+=dt;
 const moving=movement(dt);
 toCamera();updatePreview();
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
 if(document.pointerLockElement!==world||activeMenu||editor)return;
 const d=Math.hypot(e.movementX,e.movementY);
 if(!d)return;
 if(firstLock){firstLock=false;return;}
 if(d>340)return;
 player.yaw-=e.movementX*.003;player.pitch=Math.max(-1.12,Math.min(1.12,player.pitch-e.movementY*.0025));
});
world.addEventListener('mousedown',e=>{
 if(activeMenu||editor||sideButton(e))return;
 if(document.pointerLockElement!==world){lock();return;}
 if(building&&settings.bindings.place==='Mouse'+e.button){place();return;}
 if(e.button===2&&!building){zoom=true;return;}
 if(e.button===0&&!building){firing=true;shot();}
});
addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2)zoom=false;});
document.addEventListener('contextmenu',e=>e.preventDefault());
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
 if(code===k.place&&building)place();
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
 e.preventDefault();keys.delete('Mouse'+e.button);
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
 if(/^Digit[1-5]$/.test(e.code)){selectItem(Number(e.code.at(-1))-1);return;}
 runAction(e.code);
});
addEventListener('keyup',e=>keys.delete(e.code));
$('duelRoom').onclick=()=>openMenu('duel');
$('backMode').onclick=event=>{
 event.preventDefault();document.body.classList.add('modeBack');
 setTimeout(()=>location.assign('/'),420);
};
duelSkin(Number(localStorage.getItem('shift-suit')));
$('armory').onclick=()=>openMenu('armory');$('settings').onclick=()=>openMenu('settings');
drawWeapon(loadout[selected]);applySkin(settings.skin);refresh();openMenu('intro');requestAnimationFrame(loop);
ready.then(clips=>{document.body.dataset.motionClips=clips.join(',');});
