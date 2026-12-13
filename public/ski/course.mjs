export const lip=48,windowStart=39.5,ideal=46.65;
export const laneX=(lane,count)=>(lane-(count-1)*.5)*8;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const rampY=z=>55-.70*z+.0044*z*z;
export function snowY(z){
 const d=Math.max(0,z-lip);
 return rampY(lip)-4.5-.39*Math.min(d,127)-Math.max(0,d-127)*.075;
}
export const skis=[
 {id:'summit',name:'サミット',color:0x38d5de,cost:0},{id:'sunrise',name:'サンライズ',color:0xff8354,cost:270},
 {id:'aurora',name:'オーロラ',color:0xb696ff,cost:580},{id:'lime',name:'ライム',color:0xa5ef65,cost:950},
 {id:'ice',name:'アイスブルー',color:0x81aeff,cost:1450},{id:'gold',name:'ゴールド',color:0xffd058,cost:2100}
];
export const newRun=()=>({z:0,x:0,y:rampY(0),v:7,vy:0,lean:0,phase:'run',distance:0,time:0,landAt:-10,done:false});
export function pressJump(p){
 if(p.phase==='run'&&p.z>=windowStart&&p.z<lip){
   const timing=Math.exp(-((p.z-ideal)**2)/7);
   p.phase='air';p.launch=p.z;p.v+=2.2*timing;p.vy=1+4.2*timing-.5*Math.abs(p.lean-.45);
 }else if(p.phase==='air')p.landAt=p.time;
}
export function stepRun(p,input,dt){
 if(p.done)return;
 p.time+=dt;
 const steering=input.side||0,lean=input.lean||0;
 p.lean+=(lean-p.lean)*Math.min(1,5*dt);
 if(p.phase==='run'){
   p.x=clamp(p.x+steering*2.6*dt,-2.72,2.72);
   p.v=Math.min(32,p.v+(6.8+1.4*p.lean-.58*Math.abs(steering)-.16*Math.abs(p.x))*dt);
   p.z+=p.v*dt;p.y=rampY(p.z);
   if(p.z>=lip){p.z=lip;p.y=rampY(lip);p.phase='crash';p.crashAt=p.time;}
 }else if(p.phase==='air'){
   const oldZ=p.z,oldY=p.y;
   p.x=clamp(p.x+steering*2.2*dt,-3.55,3.55);
   const idealLean=p.z-p.launch<48?.32:.66,form=Math.max(0,1-Math.abs(p.lean-idealLean));
   p.v=Math.max(18,p.v-(.78+.52*Math.abs(p.x)-.54*form)*dt);
   p.vy-= (9.25-1.82*form)*dt;
   p.z+=p.v*dt;p.y+=p.vy*dt;
   if(p.z>=lip&&p.y<=snowY(p.z)){
     const previous=oldY-snowY(oldZ),current=p.y-snowY(p.z);
     const blend=clamp(previous/(previous-current||1),0,1);
     p.z=oldZ+(p.z-oldZ)*blend;p.y=snowY(p.z);
     p.distance=Math.max(0,Math.round((p.z-p.launch)*1000));
     p.clean=p.time-p.landAt<.32&&p.lean<.66&&Math.abs(p.x)<2.7;
     p.phase='runout';p.landed=true;p.stopAt=Math.max(p.z+8,lip+146);
   }
 }else if(p.phase==='runout'){
   p.v=Math.max(6,p.v-8.1*dt);p.z+=p.v*dt;p.y=snowY(p.z);
   if(p.z>=p.stopAt){p.phase='cheer';p.done=true;p.v=0;}
 }else if(p.phase==='crash'){
   p.z+=Math.max(0,1-(p.time-p.crashAt))*8*dt;p.y=Math.max(snowY(p.z),p.y-4*dt);
   if(p.time-p.crashAt>1.15)p.done=true;
 }
}
