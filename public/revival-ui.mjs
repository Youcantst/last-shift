import {revivalGames} from './revival-games.mjs';

export function revivalUI(socket,inLobby,openAdmin){
 const $=id=>document.getElementById(id);
 const vote=$('revivalVote'),results=$('revivalResults'),form=$('revivalForm');
 const filter=$('revivalFilter'),rows=$('revivalRows'),status=$('revivalStatus');
 const date=new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'medium'});
 let game,submission=0,request=0,answers=[];
 function render(){
   rows.replaceChildren();
   const selected=answers.filter(answer=>answer.game===filter.value);
   for(const a of selected){
     const row=rows.insertRow();
     for(const value of [a.player,'★'+a.stars,date.format(a.sentAt)])row.insertCell().textContent=value;
   }
   status.textContent=selected.length?'':'このゲームへの回答はまだありません';
 }
 for(const card of document.querySelectorAll('[data-revival]')){
   card.onclick=()=>{
     submission++;game=card.dataset.revival;
     $('modeList').close();form.reset();form.hidden=false;$('revivalThanks').hidden=true;
     $('revivalError').hidden=true;$('revivalSend').disabled=false;
     $('revivalGame').textContent=revivalGames[game];vote.showModal();
   };
 }
 const showError=message=>{$('revivalError').textContent=message;$('revivalError').hidden=false;};
 form.onsubmit=event=>{
   event.preventDefault();
   if(!inLobby()){showError('送信するにはロビーでログインしてください');return;}
   const stars=Number(new FormData(form).get('stars')),version=++submission;
   $('revivalSend').disabled=true;$('revivalError').hidden=true;
   socket.timeout(5000).emit('act',{type:'revivalSubmit',game,stars},(error,message)=>{
     if(version!==submission||!vote.open)return;
     $('revivalSend').disabled=false;
     if(error||message){showError(message||'サーバーに接続できません');return;}
     filter.value=game;form.hidden=true;$('revivalThanks').hidden=false;$('revivalDone').focus();
   });
 };
 $('revivalCancel').onclick=$('revivalDone').onclick=()=>vote.close();
 filter.onchange=render;
 $('revivalAdmin').onclick=()=>{results.close();openAdmin();};
 return ()=>{
   if(!inLobby())return false;
   if(results.open){results.close();return true;}
   vote.close();$('modeList').close();document.exitPointerLock?.();
   results.showModal();
   answers=[];rows.replaceChildren();status.textContent='読み込み中…';
   const version=++request;
   socket.timeout(5000).emit('act',{type:'revivalList'},(error,data)=>{
     if(version!==request||!results.open)return;
     if(error||!Array.isArray(data)){status.textContent=typeof data==='string'?data:'回答を読み込めませんでした';return;}
     answers=data;render();
   });
   return true;
 };
}
