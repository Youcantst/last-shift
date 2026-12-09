export const weapons={
 ar:{name:'アサルトライフル',magazine:30,damage:30,interval:125,reload:1780,range:60,spread:.009,pellets:1},
 shotgun:{name:'ポンプショットガン',magazine:5,damage:15,interval:770,reload:640,range:27,spread:.084,pellets:9},
 sniper:{name:'ヘビースナイパー',magazine:5,damage:90,interval:1090,reload:2400,range:94,spread:.003,pellets:1},
 smg:{name:'サブマシンガン',magazine:25,damage:20,interval:87,reload:1430,range:44,spread:.023,pellets:1}
};

export const townBlocks=[
 [-16,-12,9,11,6,0xb27865],[-16,5,9,13,7,0xe1caa4],[-13,17,12,7,5,0x879991],
 [14,-14,11,7,7,0xaba389],[17,0,8,12,6,0xbc886d],[15,15,11,10,8,0xa4a39c],
 [-5,-5,4,6,3.7,0x9eafb1],[7,7,4,8,4.8,0xe2c79e],
 [-7,10,2,2,1.2,0x587064],[5,-13,3,2,1.1,0x806748],[3,1,2,3,1.1,0x697788],
 [-4,14,2.6,1.1,1.32,0x908676],[5,17,2.5,1.2,1.42,0x586b70],
 [-5,-15,3.6,1.4,1.32,0x8e9d92],[5,-17.5,2.4,1.2,1.43,0x586b70],
 [-2,6,1.4,2.1,1.16,0x818a7b],[2,-5,1.35,2.4,1.25,0x867658],
 [11,2,2.8,1.2,1.22,0x986c56],[-10,-2,2.7,1.5,1.29,0x687976],
 [0,-24,48,1,3,0x747f80],[0,24,48,1,3,0x747f80],[-24,0,1,48,3,0x747f80],[24,0,1,48,3,0x747f80]
];

export function canWalk(x,z){
 return Math.abs(x)<23&&Math.abs(z)<23&&!townBlocks.some(([a,b,w,d])=>Math.abs(x-a)<w/2+.29&&Math.abs(z-b)<d/2+.29);
}
export function spawn(team,index){
 return {x:[-6,0,6][index],z:team==='A'?20.5:-20.5,yaw:team==='A'?0:Math.PI,pitch:0};
}
export function rayBox(origin,direction,min,max){
 let near=0,far=Infinity;
 for(let i=0;i<3;i++){
   if(Math.abs(direction[i])<1e-8){
     if(origin[i]<min[i]||origin[i]>max[i])return Infinity;
     continue;
   }
   const a=(min[i]-origin[i])/direction[i],b=(max[i]-origin[i])/direction[i];
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
   if(near>far)return Infinity;
 }
 return near;
}
export function wallDistance(origin,vector){
 return Math.min(...townBlocks.map(([x,z,w,d,h])=>rayBox(origin,vector,[x-w/2,0,z-d/2],[x+w/2,h,z+d/2])));
}
export function direction(yaw,pitch){
 return [-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];
}
