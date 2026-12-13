const date=new Intl.DateTimeFormat('ja-JP',{dateStyle:'medium',timeStyle:'short'});
export async function openRanking(dialog,body,status,challenge){
 if(!dialog.open)dialog.showModal();
 status.textContent='読み込み中…';
 body.replaceChildren();
 try{
   const response=await fetch('/ski/records',{cache:'no-store'});
   if(!response.ok)throw Error('records');
   const records=await response.json();
   for(const entry of records){
     const row=body.insertRow();
     for(const value of [entry.rank,entry.name,(entry.distance/1000).toFixed(3)+' m',date.format(entry.at)])row.insertCell().textContent=value;
     if(challenge){
       const cell=row.insertCell(),button=document.createElement('button');
       button.type='button';button.textContent='挑戦する';button.disabled=!entry.id;
       if(entry.id)button.onclick=()=>challenge(entry.id);
       else button.title='この記録の走行データは保存されていません';
       cell.append(button);
     }
   }
   status.textContent=records.length?'':'まだ記録がありません';
 }catch{status.textContent='ランキングを取得できませんでした';}
}
