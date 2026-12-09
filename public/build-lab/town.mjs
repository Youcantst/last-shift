export const captureRadius=2.3;
export const captureHold=3000;
export const matchTarget=5;

export const weapons={
 ar:{name:'アサルトライフル',magazine:30,damage:30,interval:125,reload:1780,range:60,spread:.009,pellets:1},
 shotgun:{name:'ポンプショットガン',magazine:5,damage:11,interval:770,reload:640,range:27,spread:.084,pellets:9},
 sniper:{name:'ヘビースナイパー',magazine:5,damage:90,interval:1090,reload:2400,range:94,spread:.003,pellets:1},
 smg:{name:'サブマシンガン',magazine:25,damage:20,interval:87,reload:1430,range:44,spread:.023,pellets:1}
};

export const townBlocks=[
 [-14,-13,4,9,2.75,0x5e7160],[-15,3,4,12,2.75,0x747568],[-14,15,4,7,2.75,0x7b6956],
 [14,-15,4,8,2.75,0x827653],[15,-2,4,10,2.75,0x5f716b],[14,13,4,9,2.75,0x69786a],
 [-6,-6,5,.43,2.36,0xa68c62],[7,7,5,.43,2.36,0xa68c62],
 [-4,14,2.6,1.1,1.32,0x908676],[5,17,2.5,1.2,1.42,0x586b70],
 [-5,-15,3.6,1.4,1.32,0x8e9d92],[5,-17.5,2.4,1.2,1.43,0x586b70],
 [-2,6,1.4,2.1,1.16,0x818a7b],[2,-5,1.35,2.4,1.25,0x867658],
 [11,2,2.8,1.2,1.22,0x986c56],[-10,-2,2.7,1.5,1.29,0x687976],
 [-8,3,.48,4.8,2.4,0x988463],[8,-4,.48,4.8,2.4,0xa38c67],
 [-6,-12,2.1,2.1,1.5,0x737f79],[6,12,2.1,2.1,1.5,0x737f79],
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
