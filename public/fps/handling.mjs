export const jumpVelocity=7.0;
const clamp=t=>Math.min(1,Math.max(0,t));
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
export function viewMotion(state,along,side,sprint,dt){
 const pace=Math.min(1,Math.hypot(along,side));
 const effort=pace*(along>.08?.37:sprint?1.26:.80);
 state.weight+=(effort-state.weight)*(1-Math.exp(-dt*11));
 state.side+=(side-state.side)*(1-Math.exp(-dt*10));
 state.phase+=dt*(sprint?13.8:10.8)*pace;
 const sine=Math.sin(state.phase), rise=Math.sin(state.phase*2);
 return [sine*.017*state.weight-state.side*.015,rise*.014*state.weight,
   sine*.011*state.weight,rise*.032*state.weight,sine*.026*state.weight,-state.side*.062+sine*.042*state.weight];
}
const reloadPoses={
 box:[[0,0,0,0,0,0],[-.07,.10,.025,.09,.27,.40],[-.10,.13,.045,.15,.15,.32]],
 tube:[[0,0,0,0,0,0],[-.045,.075,.048,.22,-.20,-.50],[-.03,.11,.08,.16,-.18,-.38]],
 cylinder:[[0,0,0,0,0,0],[-.08,.095,.08,-.12,.45,.72],[-.03,.135,.05,.01,.38,.55]],
 break:[[0,0,0,0,0,0],[-.08,.10,.08,.19,-.28,.47],[-.04,.14,.06,.04,-.17,.53]],
 bolt:[[0,0,0,0,0,0],[-.05,.10,.10,.14,.26,.42],[-.08,.06,.13,.06,.31,.36]]
};
export function phase(t,a,b){return smooth((t-a)/(b-a));}
export function reloadPose(action,t,variant){
 const [rest,access,seat]=reloadPoses[action]||reloadPoses.box;
 const enter=phase(t,.01,.19),insert=phase(t,.38,.66),exit=phase(t,.82,1);
 const scale=.92+variant%5*.035;
 return rest.map((_,i)=>(access[i]+(seat[i]-access[i])*insert)*enter*(1-exit)*scale);
}
export function magazineTrack(t){
 if(t<.18)return {x:0,y:0,z:0,roll:0,reach:phase(t,.035,.17),visible:true};
 const out=phase(t,.18,.36),incoming=phase(t,.45,.72);
 if(t<.40)return {x:-.125*out,y:-.135*phase(t,.18,.29),z:.028*out,roll:-.45*out,reach:1,visible:true};
 if(t<.45)return {x:-.16,y:-.12,z:.035,roll:-.39,reach:1,visible:false};
 return {x:-.16*(1-incoming),y:-.12*(1-phase(t,.52,.76)),z:.035*(1-incoming),
   roll:-.39*(1-incoming),reach:1-phase(t,.76,.87),visible:true};
}

export function sprintCarry(state,sprinting,dt){
 state.carry+=(Number(sprinting)-state.carry)*(1-Math.exp(-dt*(sprinting?10:17)));
 return smooth(state.carry);
}
