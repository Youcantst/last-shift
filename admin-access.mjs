import {createHash,timingSafeEqual} from 'node:crypto';

export function attachAdminAccess(socket){
 let nextAttempt=0;
 socket.on('adminUnlock',(value,reply)=>{
   if(typeof reply!=='function')return;
   const now=Date.now(),code=process.env.GAME_ADMIN_CODE;
   if(!code)return reply('サーバーに管理コードが設定されていません');
   if(now<nextAttempt)return reply('数秒待ってください');
   nextAttempt=now+3000;
   const hash=text=>createHash('sha256').update(text).digest();
   if(typeof value!=='string'||value.length>80||!timingSafeEqual(hash(value),hash(code)))return reply('パスコードが違います');
   socket.data.gameAdmin=true;reply(null);
 });
}
