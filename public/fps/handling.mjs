export const jumpVelocity=7.0;
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function viewMotion(state,along,side,sprint,dt){
 const pace=Math.min(1,Math.hypot(along,side));
 const effort=pace*(along>.08?.37:sprint?1.56:.80);
 state.weight+=(effort-state.weight)*(1-Math.exp(-dt*11));
 state.side+=(side-state.side)*(1-Math.exp(-dt*10));
 state.phase+=dt*(sprint?16.5:10.8)*pace;
 const sine=Math.sin(state.phase), rise=Math.sin(state.phase*2);
 return [sine*.017*state.weight-state.side*.015,rise*.014*state.weight,
   sine*.011*state.weight,rise*.032*state.weight,sine*.026*state.weight,-state.side*.062+sine*.042*state.weight];
}
const reloadPoses={
 box:[-.105,-.048,.13,-.32,.32,.78],
 tube:[-.036,-.055,.10,-.34,.18,-.44],
 cylinder:[-.085,-.013,.12,-.45,.27,.97],
 break:[-.08,-.071,.102,.29,-.18,.62],
 bolt:[-.073,-.025,.16,-.25,.39,.58]
};
export function reloadPose(action,t,variant){
 const lift=smooth(t/.19)*(1-smooth((t-.76)/.24));
 const snap=Math.sin(Math.PI*smooth((t-.69)/.26))*lift;
 return (reloadPoses[action]||reloadPoses.box).map((value,i)=>lift*value*(.92+(variant%5)*.045)+(i===1?snap*.045:i===3?snap*.18:0));
}


export function sprintCarry(state,sprinting,dt){
 state.carry+=(Number(sprinting)-state.carry)*(1-Math.exp(-dt*(sprinting?10:17)));
 return smooth(state.carry);
}
