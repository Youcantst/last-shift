export function createPartyMenu(socket,{getState,field,selectedSuit,leave,kick,transfer}){
 const $=id=>document.getElementById(id);
 const drawer=$('onlineDrawer'),pages=$('drawerPages'),invites=new Map(),threads=new Map(),unread=new Set();
 let directory=[],target=null,page=0,open=false;
 function button(label,action,kind='secondary'){
   const control=document.createElement('button');
   control.type='button';control.className=kind;control.textContent=label;control.onclick=action;
   return control;
 }
 function notice(text){
   const item=document.createElement('div');item.className='party-notice';item.textContent=text;
   const list=$('partyNotices');list.append(item);
   while(list.childElementCount>4)list.firstElementChild.remove();
   setTimeout(()=>item.classList.add('out'),4000);
   setTimeout(()=>item.remove(),4260);
 }
 function request(event,data,success){
   socket.timeout(4000).emit(event,data,(err,result)=>{
     if(err||result){notice(result||'接続がタイムアウトしました');return;}
     success?.();
   });
 }
 function profile(requireName=true){
   const name=field.value.trim();
   if(!name){
     if(requireName){$('frontError').textContent='プレイヤー名を入力してください';close();field.focus();}
     return false;
   }
   $('frontError').textContent='';
   try{localStorage.setItem('shift-name',name);}catch{}
   if(socket.connected)socket.timeout(5000).emit('partyProfile',{name,suit:selectedSuit()},(err,message)=>{
     if(err||message){
       const text=message||'接続がタイムアウトしました';
       $('frontError').textContent=text;notice(text);
     }
   });
   else if(requireName)$('frontError').textContent='サーバーに接続中です';
   return true;
 }
 function changePage(next){
   page=next;pages.style.setProperty('--drawer-page',String(page));
   for(const [i,id] of ['directoryPage','profilePage','directPage'].entries())$(id).inert=i!==page;
   if(open)$(page===0?'directoryClose':page===1?'profileBack':'directText').focus({preventScroll:true});
 }
 function setOpen(next){
   if(open===next)return;
   open=next;drawer.inert=!open;drawer.classList.toggle('open',next);
   $('onlineOpen').setAttribute('aria-expanded',String(open));
   if(open){document.exitPointerLock?.();changePage(0);drawDirectory();}
   else if(drawer.contains(document.activeElement)&&!$('onlineOpen').hidden)$('onlineOpen').focus({preventScroll:true});
 }
 const close=()=>setOpen(false);
 const toggle=()=>setOpen(!open);
 function drawInvites(){
   const actions=[];
   for(const [from,invite] of invites){
     if(invite.until<=Date.now()){invites.delete(from);continue;}
     actions.push(button(invite.name+'からの招待を承認',()=>{
       if(profile())request('partyAccept',from,()=>{invites.delete(from);drawInvites();close();});
     }));
   }
   $('partyInvites').replaceChildren(...actions);
 }
 function drawDirectory(){
   const peers=directory.filter(p=>p.id!==socket.id);
   const rows=peers.map(p=>{
     const row=button('',()=>{target=p;drawProfile();changePage(1);},'secondary directory-row');
     const name=document.createElement('strong'),status=document.createElement('small');
     name.textContent=p.name+(p.host?' 👑':'')+(unread.has(p.id)?' ●':'');status.textContent=p.status;row.append(name,status);
     return row;
   });
   $('onlineRows').replaceChildren(...rows);
   if(!peers.length)$('onlineRows').textContent='オンラインのプレイヤーはいません';
   updateLeave();
   drawInvites();
 }
 function drawProfile(){
   const pane=$('profileContent');pane.replaceChildren();
   if(!target)return;
   const name=document.createElement('h2'),status=document.createElement('p');
   name.textContent=target.name+(target.host?' 👑':'');status.textContent=target.status;
   pane.append(name,status);
   const members=directory.filter(player=>target.party&&player.party===target.party)
     .sort((a,b)=>Number(b.host)-Number(a.host)||a.name.localeCompare(b.name,'ja'));
   if(members.length){
     const heading=document.createElement('h3'),list=document.createElement('ul');
     heading.textContent=`パーティーメンバー（${members.length}人）`;list.className='party-roster';
     for(const member of members){
       const item=document.createElement('li');
       item.textContent=member.name+(member.host?' 👑':'')+(member.id===socket.id?' · 自分':'');
       list.append(item);
     }
     pane.append(heading,list);
   }
   const state=getState(),same=!!state?.code&&target.party===state.code;
   const invite=button('招待',()=>{if(profile())request('partyInvite',target.id,()=>notice(target.name+'に招待を送信しました'));});
   invite.disabled=same;
   const join=button('参加',()=>{if(profile())request('partyJoin',target.id,close);},'primary');
   join.disabled=same||!target.party;
   pane.append(invite,join,button('メッセージを送信',()=>{
     if(!profile())return;
     unread.delete(target.id);drawMessages();changePage(2);
   }));
   if(same&&state.me.id===state.host&&target.member&&target.member!==state.me.id){
     const targetId=target.member;
     pane.append(button('リーダーを譲る',()=>transfer(targetId)));
     pane.append(button('キック',()=>{
       if(window.confirm(target.name+'をパーティーから退出させますか？')){kick(targetId);changePage(0);}
     },'secondary party-danger'));
   }
 }
 function drawMessages(){
   const log=$('directLog');
   $('directName').textContent=target?.name||'メッセージ';
   log.replaceChildren();
   for(const message of threads.get(target?.id)||[]){
     const line=document.createElement('div');
     line.className=message.from===socket.id?'direct-line mine':'direct-line';
     line.textContent=message.text;log.append(line);
   }
   log.scrollTop=log.scrollHeight;
 }
 $('onlineOpen').onclick=toggle;$('directoryClose').onclick=close;
 $('profileBack').onclick=()=>{drawDirectory();changePage(0);};
 $('directBack').onclick=()=>{drawProfile();changePage(1);};
 $('partyLeave').onclick=()=>{leave();changePage(0);drawDirectory();};
 $('directForm').onsubmit=e=>{
   e.preventDefault();
   const input=$('directText'),text=input.value.trim();
   if(!target||!text)return;
   request('partyDirect',{to:target.id,text},()=>{if(input.value.trim()===text)input.value='';});
 };
 socket.on('partyOnline',value=>{
   directory=value;drawDirectory();
   if(target){
     const fresh=directory.find(p=>p.id===target.id);
     if(fresh){target=fresh;if(page===1)drawProfile();}
     else if(page===1){target=null;changePage(0);}
   }
 });
 socket.on('partyNotice',notice);
 socket.on('partyInvite',invite=>{invites.set(invite.from,invite);drawInvites();notice(invite.name+'からパーティー招待が届きました');});
 socket.on('partyDirect',message=>{
   const incoming=message.from!==socket.id,id=incoming?message.from:message.to;
   const thread=threads.get(id)||[];thread.push(message);
   if(thread.length>80)thread.shift();threads.set(id,thread);
   if(open&&page===2&&target?.id===id)drawMessages();
   else if(incoming){unread.add(id);drawDirectory();notice(message.name+'からメッセージが届きました');}
 });
 socket.on('disconnect',()=>{directory=[];target=null;invites.clear();threads.clear();unread.clear();if(open)changePage(0);drawDirectory();});
 function updateLeave(){
   const state=getState();
   $('partyLeave').hidden=!state?.code||state.partyPhase==='lobby'&&state.players.length<=1;
 }
 drawDirectory();
 return {get open(){return open;},close,toggle,profile,notify:notice,update:updateLeave};
}
