export function adminPanel(socket,onChange,withRoles=false){
 const modal=document.createElement('dialog');modal.className='panel dialog';document.body.append(modal);
 let unlocked=false;
 const prefs={god:false,lock:false,wall:false};
 let roles=[];
 function draw(){
   const title=document.createElement('h2');title.textContent='管理パネル';
   const close=document.createElement('button');close.textContent='閉じる';close.className='secondary';close.onclick=()=>modal.close();
   modal.replaceChildren(title);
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
     for(const [id,label] of [['god','無敵'],['lock','照準アシスト'],['wall','敵の位置を表示']]){
       const row=document.createElement('p'),name=document.createElement('label'),toggle=document.createElement('input');
       toggle.type='checkbox';toggle.checked=prefs[id];
       toggle.onchange=()=>{prefs[id]=toggle.checked;onChange(prefs);};
       name.append(toggle,' '+label);row.append(name);modal.append(row);
     }
     if(withRoles){
       const list=document.createElement('div');
       for(const p of roles){const row=document.createElement('p');row.textContent=p.name+' — '+p.role;list.append(row);}
       modal.append(list);
     }
   }
   modal.append(close);
 }
 addEventListener('keydown',e=>{
   if(e.code!=='F2'||e.repeat)return;
   e.preventDefault();
   if(modal.open){modal.close();return;}
   if(!unlocked)draw();
   document.exitPointerLock?.();modal.showModal();
 });
 socket.on('disconnect',()=>{unlocked=false;Object.assign(prefs,{god:false,lock:false,wall:false});roles=[];draw();});
 return {get open(){return modal.open;},setRoles(value){
   if(JSON.stringify(value)===JSON.stringify(roles))return;
   roles=value;if(unlocked)draw();
 }};
}
