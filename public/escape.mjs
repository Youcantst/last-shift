export const openingTime=3700;
export const departureTime=4200;
export const refuge={x:225,z:0};
export const refugeArrival={x:225,z:-7.1};
export const refugeReturn={x:225,z:-9.8};
export const launchButton={x:225,z:9.2};
export function insideRefuge(x,z){
 return Math.abs(x-refuge.x)<6.6&&z> -10.9&&z<11.9;
}
export const reaches=(a,b,r)=>Math.hypot(a.x-b.x,a.z-b.z)<r;

export function crossGate(p,exit,now,canOccupy){
 if((p.gateCooldown||0)>now)return false;
 const returning=insideRefuge(p.x,p.z);
 if(!reaches(p,returning?refugeReturn:exit,returning?.7:.78))return false;
 const destination=returning?[
   {x:exit.x,z:exit.z-1.6},{x:exit.x,z:exit.z+1.6},
   {x:exit.x-1.4,z:exit.z},{x:exit.x+1.4,z:exit.z}
 ].find(p=>canOccupy(p.x,p.z)):refugeArrival;
 if(!destination)return false;
 const angle=returning?Math.atan2(destination.x-exit.x,destination.z-exit.z):0;
 Object.assign(p,destination,{angle,jumpAt:0,gateCooldown:now+1700});
 return true;
}
