export function adminPanel(socket,onChange,withRoles=false,onShortcut){
 const modal=document.createElement('dialog');modal.className='panel dialog';document.body.append(modal);
 let unlocked=false, context='';
 const prefs={god:false,lock:false,wall:false,ghosts:false,counter:false,escapeExecution:false};
 let roles=[],nextImpostor=false;
 function draw(){
   const title=document.createElement('h2');title.textContent='管理パネル';
   const close=document.createElement('button');close.textContent='閉じる';close.className='secondary';close.onclick=()=>modal.close();
   modal.replaceChildren(title);
   if(context){const info=document.createElement('p');info.textContent=context;modal.append(info);}
   if(!unlocked){
     const form=document.createElement('form'),key=document.createElement('input'),submit=document.createElement('button'),error=document.createElement('p');
     key.type='password';key.placeholder='パスコード';key.required=true;key.autocomplete='off';
     submit.textContent='開く';submit.className='primary';
     form.append(key,submit,error);modal.append(form);
     form.onsubmit=e=>{
       e.preventDefault();submit.disabled=true;
       socket.timeout(4000).emit('adminUnlock',key.value,(failed,message)=>{
         submit.disabled=false;
         if(failed||message){error.textContent=message||'サーバーに接続できません';return;}
         unlocked=true;draw();onChange(prefs);
       });
     };
   }else{
     for(const [id,label] of [['god','無敵'],['lock','照準アシスト'],['wall','敵の位置を表示'],...(withRoles?[['ghosts','幽霊を表示'],['counter','ナイフ攻撃にカウンター'],['escapeExecution','自分の追放から脱出']]:[])]){
       const row=document.createElement('p'),name=document.createElement('label'),toggle=document.createElement('input');
       toggle.type='checkbox';toggle.checked=prefs[id];
       toggle.onchange=()=>{prefs[id]=toggle.checked;onChange(prefs);};
       name.append(toggle,' '+label);row.append(name);modal.append(row);
     }
     if(withRoles){
       const reserve=document.createElement('button'),status=document.createElement('p');
       reserve.className='secondary';
       reserve.textContent=nextImpostor?'インポスター予約を取り消す':'次の試合でインポスターを予約';
       reserve.onclick=()=>{
         reserve.disabled=true;
         socket.timeout(4000).emit('shiftNextImpostor',!nextImpostor,(err,message)=>{
           reserve.disabled=false;status.textContent=message||(err?'サーバーに接続できません':'');
         });
       };
       modal.append(reserve,status);
       const list=document.createElement('div');
       for(const p of roles){
         const row=document.createElement('p');row.textContent=p.name+' — '+p.role;
         if(p.canRevive){
           const revive=document.createElement('button');revive.className='secondary';revive.textContent='復活';
           revive.setAttribute('aria-label',p.name+' を復活');
           revive.onclick=()=>{
             revive.disabled=true;
             socket.timeout(4000).emit('shiftRevive',p.id,(err,message)=>{
               revive.disabled=false;
               if(err||message)status.textContent=message||'サーバーに接続できません';
             });
           };
           row.append(' ',revive);
         }
         if(p.canTarget){
           const actions=[['force',p.forced?'追放指定を解除':'追放先に指定']];
           if(p.canShoot)actions.unshift(['shoot','会議中に排除']);
           for(const [action,label] of actions){
             const control=document.createElement('button');control.className='secondary';control.textContent=label;
             control.onclick=()=>{
               control.disabled=true;
               socket.timeout(4000).emit('shiftMeetingTarget',{id:p.id,action},(err,message)=>{
                 control.disabled=false;
                 if(err||message)status.textContent=message||'サーバーに接続できません';
                 else if(action==='shoot')modal.close();
               });
             };
             row.append(' ',control);
           }
         }
         list.append(row);
       }
       modal.append(list);
     }
   }
   modal.append(close);
 }
 function show(note=''){
   if(modal.open)return;
   context=note;draw();
   document.exitPointerLock?.();modal.showModal();
 }
 addEventListener('keydown',e=>{
   if(e.code!=='F2'||e.repeat)return;
   e.preventDefault();
   if(modal.open){modal.close();return;}
   if(onShortcut?.(e))return;
   show();
 });
 socket.on('disconnect',()=>{unlocked=false;Object.assign(prefs,{god:false,lock:false,wall:false,ghosts:false,counter:false,escapeExecution:false});roles=[];nextImpostor=false;draw();});
 return {show,get open(){return modal.open;},sync(){if(unlocked)onChange(prefs);},setRoles(value,reserved=false){
   if(JSON.stringify(value)===JSON.stringify(roles)&&reserved===nextImpostor)return;
   roles=value;nextImpostor=reserved;if(unlocked)draw();
 }};
}
