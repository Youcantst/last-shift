import {readFileSync,mkdirSync,renameSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {attachAdminAccess} from './admin-access.mjs';

export function attachBrainrotEvents(namespace,file=process.env.BRAINROT_BOARD_FILE||'data/brainrot-board.json'){
 let board='';
 try{const value=JSON.parse(readFileSync(file,'utf8'));if(typeof value==='string')board=value;}catch{}
 const validText=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
 namespace.on('connection',socket=>{
   attachAdminAccess(socket);
   socket.emit('noticeBoard',board);
   const next=new Map();
   socket.on('brainrotAdmin',(command,reply)=>{
     if(typeof reply!=='function')return;
     if(!socket.data.gameAdmin)return reply('認証が必要です。');
     if(!['board','chat','eternal'].includes(command?.type))return reply('操作を選んでください。');
     if(Date.now()<(next.get(command.type)??0))return reply('少し待ってください。');
     next.set(command.type,Date.now()+900);
     if(command?.type==='board'){
       const message=validText(command.text,130);
       try{mkdirSync(dirname(file),{recursive:true});writeFileSync(file+'.tmp',JSON.stringify(message));renameSync(file+'.tmp',file);}
       catch{return reply('通知ボードを保存できませんでした。');}
       board=message;namespace.emit('noticeBoard',board);
     }else if(command?.type==='chat'){
       const message=validText(command.text,140);
       if(!message)return reply('メッセージを入力してください。');
       namespace.emit('brainrotChat',message);
     }else if(command?.type==='eternal'&&['global','self'].includes(command.scope)){
       (command.scope==='global'?namespace:socket).emit('brainrotEternal');
     }else return reply('操作を選んでください。');
     reply(null);
   });
 });
}
