import {createHash,timingSafeEqual} from 'node:crypto';

const hash=text=>createHash('sha256').update(text).digest();
const defaultCodeHash=Buffer.from('eb53749449649827ea1880288198da25a6b3307963b05d31007e3c569baf9d57','hex');

export function attachAdminAccess(socket){
 let nextAttempt=0;
 socket.on('adminUnlock',(value,reply)=>{
   if(typeof reply!=='function')return;
   const now=Date.now(),code=process.env.GAME_ADMIN_CODE?.trim();
   if(now<nextAttempt)return reply('数秒待ってください');
   nextAttempt=now+3000;
   const expected=code?hash(code.normalize('NFKC')):defaultCodeHash;
   if(typeof value!=='string'||value.length>80||!timingSafeEqual(hash(value.normalize('NFKC').trim()),expected))return reply('パスコードが違います');
   socket.data.gameAdmin=true;reply(null);
 });
}
