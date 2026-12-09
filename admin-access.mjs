import {createHash,timingSafeEqual} from 'node:crypto';

export function attachAdminAccess(socket){
 let nextAttempt=0;
 socket.on('adminUnlock',(value,reply)=>{
   if(typeof reply!=='function')return;
   const now=Date.now(),code=process.env.GAME_ADMIN_CODE?.trim();
   if(!code)return reply('Renderの環境変数 GAME_ADMIN_CODE が未設定です');
   if(now<nextAttempt)return reply('数秒待ってください');
   nextAttempt=now+3000;
   const hash=text=>createHash('sha256').update(text).digest();
   if(typeof value!=='string'||value.length>80||!timingSafeEqual(hash(value.normalize('NFKC').trim()),hash(code.normalize('NFKC'))))return reply('パスコードが違います');
   socket.data.gameAdmin=true;reply(null);
 });
}
