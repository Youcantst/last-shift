const titles={win:['ラウンド勝利','勝利'],loss:['ラウンド敗北','敗北'],draw:['ラウンド引き分け','引き分け']};

export function matchResult(container,audioContext){
 const part=id=>container.querySelector('#'+id);
 const particles=container.querySelector('.result-particles');
 for(let i=0;i<26;i++){
   const spark=document.createElement('i');
   const angle=i*2.399963;
   spark.style.setProperty('--x',Math.cos(angle)*(140+i*11)+'px');
   spark.style.setProperty('--y',Math.sin(angle)*(95+i*8)+'px');
   spark.style.setProperty('--delay',((i%7)*.021)+'s');
   spark.style.setProperty('--spin',i*37+'deg');
   particles.append(spark);
 }
 let shown='';
 function stinger(outcome,final){
   const audio=audioContext();
   if(audio?.state!=='running')return;
   const notes=outcome==='win'?[130.81,196,261.63,329.63,392]:outcome==='loss'?[174.61,130.81,98,65.41]:[130.81,146.83,130.81];
   const start=audio.currentTime+.02;
   for(const [index,frequency] of notes.entries()){
     const time=start+index*(final?.115:.085),osc=audio.createOscillator(),gain=audio.createGain();
     osc.type=index===0?'triangle':'sine';osc.frequency.value=frequency;
     gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(final?.105:.07,time+.018);
     gain.gain.exponentialRampToValueAtTime(.0001,time+(final?.72:.36));
     osc.connect(gain).connect(audio.destination);osc.start(time);osc.stop(time+(final?.74:.38));
   }
 }
 return function render(state){
   if(state.phase!=='result'){container.hidden=true;return;}
   const key=state.id+':'+state.round;
   if(key===shown){container.hidden=false;return;}
   shown=key;
   const outcome=!state.winner?'draw':state.me.spectator||state.winner===state.me.team?'win':'loss';
   container.dataset.outcome=outcome;container.dataset.final=String(state.finished);
   part('resultRound').textContent=state.finished?'試合終了':'ラウンド '+state.round;
   part('resultTitle').textContent=state.me.spectator&&state.winner?state.winner+'チーム勝利':titles[outcome][Number(state.finished)];
   part('resultScore').textContent=state.score.A+' – '+state.score.B;
   part('resultKills').textContent=(state.forfeit?'相手チームが退出':'キル数　'+state.kills.A+' – '+state.kills.B);
   container.hidden=false;stinger(outcome,state.finished);
 };
}
