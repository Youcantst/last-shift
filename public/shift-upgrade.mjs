export const cloakDuration=10000;
export const cloakCooldown=70000;
export const cloakWarning=2000;
export const mapVoteDuration=15000;
export const waitingPhase=phase=>phase==='mapVote'||phase==='countdown';

export function loungeHeight(x,z){
 if(Math.abs(x-8)<1.55&&z<=5&&z>-2)return Math.min(2.8,Math.floor((5-z)/.5)*.2);
 return z<=-2&&z>=-7.5?2.8:0;
}
export function loungeMove(player,dx,dz){
 function step(x,z){
   const from=loungeHeight(player.x,player.z),to=loungeHeight(x,z);
   if(Math.abs(x)>13.1||z<-7.45||z>9.3||Math.abs(to-from)>.33)return;
   if(z>1.75&&z<2.2&&Math.abs(x)>10.5)return;
   if(z>-1.55&&z<.25&&x>-12.1&&x<-8.15)return;
   player.x=x;player.z=z;
 }
 step(player.x+dx,player.z);step(player.x,player.z+dz);
}

export const movementTick=56;
export const movementSendInterval=48;
export function movementSpeed(sprint,ghost){
 return (sprint?5.73:3.66)*(ghost?1.65:1);
}
