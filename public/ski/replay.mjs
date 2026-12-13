const phases=['run','air','runout','cheer','miss','crash'];
const fields=['time','z','x','y','v','vy','lean','launch','landTime','cheerAt'];
export function replayFrame(run){
 return [phases.indexOf(run.phase),Number(run.timing!==undefined),...fields.map(key=>Math.round((run[key]??0)*1000))];
}
export function replayPose(frames,time){
 if(!frames.length)return null;
 const tick=Math.max(0,time/.025),nearest=Math.round(tick);
 const index=Math.min(frames.length-1,Math.abs(tick-nearest)<1e-9?nearest:tick);
 const first=frames[Math.floor(index)],next=frames[Math.ceil(index)],blend=index%1;
 const run={phase:phases[first[0]],timing:first[1]?1:undefined};
 for(const [i,key] of fields.entries()){
   const a=first[i+2],b=next[i+2];
   run[key]=(key==='launch'||key==='landTime'||key==='cheerAt'||next[0]!==first[0]?a:a+(b-a)*blend)/1000;
 }
 return run;
}
