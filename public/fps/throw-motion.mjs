import {obstacle} from './arena.mjs';

export function throwSpeed(charge){
 return 9+Math.min(1,Math.max(0,Number(charge)||0))*12;
}
export function throwVelocity(vector,speed){
 return [vector[0]*speed,vector[1]*speed+2,vector[2]*speed];
}
export function stepThrow(arena,point,velocity,dt){
 velocity[1]-=15*dt;
 const speed=Math.hypot(...velocity);
 if(speed<1e-5)return false;
 const vector=velocity.map(n=>n/speed);
 const distance=obstacle(arena,point,vector);
 const length=Math.max(0,Math.min(distance-.035,speed*dt));
 for(let i=0;i<3;i++)point[i]+=vector[i]*length;
 return distance<=speed*dt;
}
