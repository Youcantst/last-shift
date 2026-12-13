export const lip=195,windowStart=77,ideal=189,landingStart=lip+14,stadium=lip+407;
export const laneX=(lane,count)=>(lane-(count-1)*.5)*8;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const bend=lip-26;
export function rampY(z){
 const approach=clamp(z,0,77);
 const uphill=clamp(z-bend,0,lip-bend);
 const run=Math.max(0,z-77);
 return 113-.95*approach+.004*approach**2-.16*run-5.22*(1-Math.exp(-run/30))+.0068*uphill**2;
}
export function landingY(z){
 const d=Math.max(0,z-landingStart),steep=Math.min(d,275),flatten=clamp((d-275)/74,0,1);
 return rampY(lip)-8-.20*steep-.00090*steep**2-51.43*(flatten-.5*flatten**2);
}
export function snowY(z){
 if(z<=lip)return rampY(z);
 return z<landingStart?rampY(lip)-23:landingY(z);
}
export const skis=[
 {id:'summit',name:'サミット',color:0x38d5de,cost:0},{id:'sunrise',name:'サンライズ',color:0xff8354,cost:270},
 {id:'aurora',name:'オーロラ',color:0xb696ff,cost:580},{id:'lime',name:'ライム',color:0xa5ef65,cost:950},
 {id:'ice',name:'アイスブルー',color:0x81aeff,cost:1450},{id:'gold',name:'ゴールド',color:0xffd058,cost:2100}
];
export const newRun=()=>({z:0,x:0,y:rampY(0),v:0,vy:0,lean:0,balance:0,phase:'run',distance:0,time:0,landAt:-10,done:false});
export function pressJump(p){
 if(p.phase==='run'&&p.z>=windowStart&&p.z<lip&&p.timing===undefined){
   p.timing=Math.exp(-((p.z-ideal)**2)/1700);
 }else if(p.phase==='air')p.landAt=p.time;
}
function flight(p,dt,gravity){
 const oldZ=p.z,oldY=p.y;
 p.vy-=gravity*dt;p.z+=p.v*dt;p.y+=p.vy*dt;
 if(p.z<landingStart||p.y>landingY(p.z))return false;
 const previous=oldY-landingY(oldZ),current=p.y-landingY(p.z);
 p.z=Math.max(landingStart,oldZ+(p.z-oldZ)*clamp(previous/(previous-current||1),0,1));
 p.y=landingY(p.z);
 return true;
}
export function stepRun(p,input,dt){
 if(p.done)return;
 p.time+=dt;
 const steering=input.side||0,lean=input.lean||0;
 p.lean+=(lean-p.lean)*Math.min(1,5*dt);
 if(p.phase==='run'||p.phase==='air'){
   const pressed=lean>.88&&p.v>17;
   p.balance=clamp(p.balance+(pressed?(p.phase==='air'?.42:.29):-.67)*dt,0,1);
   if(p.balance>=1){
     p.invalid=true;p.distance=0;
     if(p.phase==='air'){p.phase='miss';return;}
     p.phase='crash';p.crashAt=p.time;p.v=Math.min(p.v,12);
     return;
   }
 }
 if(p.phase==='run'){
   p.x=clamp(p.x+steering*3.2*dt,-2.72,2.72);
   const top=40+3*p.lean;
   p.v=Math.min(top,p.v+(9.7+1.4*p.lean-.58*Math.abs(steering)-.16*Math.abs(p.x))*dt);
   p.z+=p.v*dt;p.y=rampY(Math.min(p.z,lip));
   if(p.z>=lip){
     p.z=lip;
     if(p.timing===undefined){
       p.phase='miss';p.invalid=true;p.vy=2.3;
     }else{
       p.phase='air';p.launch=lip;
       p.v+=5.2+5.8*p.timing;
       p.vy=2.6+3.9*p.timing-1.15*Math.abs(p.lean-.45);
     }
   }
 }else if(p.phase==='air'){
   p.x=clamp(p.x+steering*2.2*dt,-3.46,3.46);
   const idealLean=p.z-p.launch<55?.32:.66,form=Math.max(0,1-Math.abs(p.lean-idealLean));
   p.v=Math.max(27,p.v-(.85+.68*Math.abs(p.x)-.60*form)*dt);
   if(flight(p,dt,13.1-2.1*form)){
     p.distance=Math.round((p.z-p.launch)*1000);
     p.clean=p.time-p.landAt<.32&&p.lean<.70&&Math.abs(p.x)<2.7;
     p.phase='runout';p.landed=true;p.landTime=p.time;p.landSpeed=p.v;
   }
 }else if(p.phase==='runout'){
   const remaining=stadium-p.z;
   const goal=Math.min(p.landSpeed,Math.sqrt(Math.max(0,remaining)*19));
   p.v+=(goal-p.v)*Math.min(1,5*dt);p.z+=p.v*dt;p.y=snowY(p.z);
   if(p.z>=stadium-.16){p.z=stadium;p.y=snowY(p.z);p.phase='cheer';p.cheerAt=p.time;p.v=0;}
 }else if(p.phase==='cheer'){
   if(p.time-p.cheerAt>2)p.done=true;
 }else if(p.phase==='miss'){
   if(flight(p,dt,26)){p.phase='crash';p.crashAt=p.time;p.v=14;}
 }else if(p.phase==='crash'){
   p.v=Math.max(0,p.v-13*dt);p.z=Math.min(p.z<=lip?lip:stadium,p.z+p.v*dt);p.y=snowY(p.z);
   if(p.time-p.crashAt>2.6)p.done=true;
 }
}
