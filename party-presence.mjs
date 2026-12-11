export function partyPresence(io,clean,now){
 const online=new Map(),invites=new Map();
 function publish(){
   io.emit('partyOnline',[...online.values()].map(({socket,name,info})=>({id:socket.id,name,...info()})));
 }
 function detach(socket){
   online.delete(socket.id);invites.delete(socket.id);
   for(const pending of invites.values())pending.delete(socket.id);
   publish();
 }
 return {publish,attach(socket,info,join,register){
   const reply=(callback,result)=>{if(typeof callback==='function')callback(result);};
   const find=id=>typeof id==='string'?online.get(id):null;
   socket.on('partyProfile',(value,callback)=>{
     const name=clean(value?.name??value,16);
     if(!name)return reply(callback,'プレイヤー名を入力してください');
     const previous=online.get(socket.id),party=info().party;
     const error=register(name,value?.suit);
     if(error)return reply(callback,error);
     if(previous?.name!==name||party!==info().party){
       online.set(socket.id,{socket,name,info});publish();
     }
     reply(callback,null);
   });
   socket.emit('partyOnline',[...online.values()].map(({socket:peer,name,info:status})=>({id:peer.id,name,...status()})));
   socket.on('partyJoin',(targetId,callback)=>{
     const target=find(targetId),self=find(socket.id);
     if(!target||!self||target===self)return reply(callback,'プレイヤーが見つかりません');
     const party=target.info().party;
     if(!party)return reply(callback,'相手のパーティーに接続できません');
     reply(callback,join(party));
   });
   socket.on('partyInvite',(targetId,callback)=>{
     const self=find(socket.id),target=find(targetId);
     if(!self||!target||target===self)return reply(callback,'招待できるプレイヤーがいません');
     const party=self.info().party;
     if(!party)return reply(callback,'パーティーに接続できません');
     if(target.info().party===party)return reply(callback,'すでに同じパーティーです');
     const pending=invites.get(targetId)||new Map();
     if((pending.get(socket.id)?.until||0)>now())return reply(callback,'このプレイヤーには招待を送信済みです');
     const invite={from:socket.id,name:self.name,party,until:now()+120000};
     pending.set(socket.id,invite);invites.set(targetId,pending);
     target.socket.emit('partyInvite',invite);
     reply(callback,null);
   });
   socket.on('partyAccept',(from,callback)=>{
     const pending=invites.get(socket.id),invite=pending?.get(from);
     if(!invite||invite.until<now()||find(from)?.info().party!==invite.party)return reply(callback,'招待の有効期限が切れました');
     const error=join(invite.party);
     if(!error)pending.delete(from);
     reply(callback,error);
   });
   let lastMessage=0;
   socket.on('partyDirect',(data,callback)=>{
     const from=find(socket.id),to=find(data?.to),text=clean(data?.text,300);
     if(!from||!to||from===to||!text)return reply(callback,'メッセージを送れません');
     if(now()-lastMessage<550)return reply(callback,'少し待ってから送信してください');
     lastMessage=now();
     const message={from:socket.id,to:to.socket.id,name:from.name,text,at:lastMessage};
     to.socket.emit('partyDirect',message);socket.emit('partyDirect',message);
     reply(callback,null);
   });
   socket.on('disconnect',()=>detach(socket));
 }};
}
