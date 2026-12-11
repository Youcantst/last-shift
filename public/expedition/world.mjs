import {ammoTypes,levelFeatures,weapons} from './features.mjs';
export const expeditionLevels=[
 {name:'黄色い迷宮',subtitle:'蛍光灯の音が途切れる先に',size:22,tile:16,ceiling:3.55,wall:0xafa15e,floor:0x78694a,light:0xffedbe,accent:0xdac884,style:'wallpaper',opening:4.8,block:3},
 {name:'地下プール',subtitle:'反響する水音と上下に重なる回廊',size:21,tile:18,ceiling:10.4,wall:0x3d6663,floor:0x567575,light:0xccebed,accent:0xc2e9dc,style:'pool',opening:6.8,block:3},
 {name:'閉鎖駅',subtitle:'停電したホームと長い保守線',size:23,tile:17,ceiling:5.8,wall:0x7a7770,floor:0x474c50,light:0xffebca,accent:0xe3a43b,style:'station',opening:5.6,block:4},
 {name:'保守トンネル',subtitle:'配管の振動をたどる',size:23,tile:15,ceiling:3.85,wall:0x67605c,floor:0x54504d,light:0xffdba0,accent:0xb67c46,style:'service',opening:3.8,block:2},
 {name:'果てのないホテル',subtitle:'同じ部屋番号が何度も現れる',size:22,tile:17,ceiling:4.45,wall:0x70484d,floor:0x452c38,light:0xffd0a1,accent:0xc49758,style:'hotel',opening:4.2,block:3},
 {name:'夜のスーパーマーケット',subtitle:'冷蔵棚だけが光る売り場',size:22,tile:17,ceiling:5.8,wall:0x737d70,floor:0x65736a,light:0xbfdeee,accent:0x8aa3b0,style:'market',opening:6.8,block:4},
 {name:'水没資料庫',subtitle:'水面上の橋と傾いた書庫',size:22,tile:17,ceiling:7.7,wall:0x45655e,floor:0x5a6051,light:0xd9ecd1,accent:0xb3a56c,style:'archive',opening:5.4,block:3},
 {name:'霧の街',subtitle:'街灯の輪を渡り歩く',size:24,tile:18,ceiling:13,wall:0x46474e,floor:0x4c5053,light:0xffd7a0,accent:0xc0aa84,style:'street',opening:8,block:4},
 {name:'鏡面施設',subtitle:'反射の奥を移動する影',size:23,tile:16,ceiling:5.7,wall:0x5f7484,floor:0x43545c,light:0xcdedff,accent:0x9dceda,style:'mirror',opening:5.7,block:3},
 {name:'脱出ターミナル',subtitle:'非常灯の先に白い扉が見える',size:24,tile:17,ceiling:7.2,wall:0x828b8a,floor:0x717ab0,light:0xe7f8ff,accent:0x89c2e7,style:'terminal',opening:6.2,block:4}
];
export const lootItems={
 ...weapons,
 ...ammoTypes,
 teleporter:{name:'テレポーター',icon:'teleporter'},
 water:{name:'アーモンドウォーター',icon:'water'},
 tin:{name:'缶詰',icon:'tin'},
 flashlight:{name:'懐中電灯',icon:'flashlight'},
 battery:{name:'交換用電池',icon:'battery'},
 marker:{name:'蛍光マーカー',icon:'marker'}
};
const lootTable=['water','tin','battery','shell','shell','pistolAmmo','rifleAmmo','marker','shotgun','pistol','rifle','smg','sniper','knife','axe','shell'];
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const mod=(n,d)=>((n%d)+d)%d;
const random=seed=>()=>{
 seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 return seed/4294967296;
};
const worlds=new Map();
export function worldAt(level){
 if(worlds.has(level))return worlds.get(level);
 const data=expeditionLevels[level],{size,tile,opening,block,style}=data;
 const rng=random(129203+level*37187), count=size*size;
 const sites=[
   {i:3+level%3,j:3,type:style==='pool'?'flood':style==='station'?'platform':'atrium'},
   {i:Math.floor(size*.52),j:Math.floor(size*.42),type:'shaft'},
   {i:size-5,j:size-6,type:style==='street'?'plaza':style==='archive'?'flood':'terrace'}
 ];
 const vicinity=(i,j)=>sites.find(site=>Math.abs(i-site.i)<=1&&Math.abs(j-site.j)<=1);
 function region(x,z){
   const i=Math.floor(x/tile),j=Math.floor(z/tile),site=vicinity(i,j);
   const section=(Math.floor(i/5)+2*Math.floor(j/5)+level)%4;
   return {i,j,section,site,center:!!site&&site.i===i&&site.j===j};
 }
 function overVoid(x,z){
   const patch=region(x,z);
   if(!patch.center||patch.site.type!=='shaft')return false;
   const u=Math.abs(mod(x,tile)-tile/2),v=Math.abs(mod(z,tile)-tile/2);
   return u>1.28&&v>1.28&&u<tile*.43&&v<tile*.43;
 }
 const horizontal=new Uint8Array(count),vertical=new Uint8Array(count),visited=new Uint8Array(count);
 const index=(x,z)=>z*size+x, valid=(x,z)=>x>=0&&x<size&&z>=0&&z<size;
 const center=(x,z)=>({x:(x+.5)*tile,z:(z+.5)*tile});
 const cellAt=(x,z)=>({i:Math.floor(x/tile),j:Math.floor(z/tile)});
 const neighbors=(x,z)=>[[x+1,z],[x-1,z],[x,z+1],[x,z-1]].filter(([i,j])=>valid(i,j));
 function link(x,z,i,j){
   if(x===i)vertical[index(x,Math.min(z,j))]=1;
   else horizontal[index(Math.min(x,i),z)]=1;
 }
 function open(x,z,i,j){
   if(!valid(x,z)||!valid(i,j))return false;
   return x===i?vertical[index(x,Math.min(z,j))]===1:horizontal[index(Math.min(x,i),z)]===1;
 }
 const trail=[[0,0]];
 visited[0]=1;
 while(trail.length){
   const [x,z]=trail.at(-1);
   const next=neighbors(x,z).filter(([i,j])=>!visited[index(i,j)]);
   if(!next.length){trail.pop();continue;}
   const [i,j]=next[Math.floor(rng()*next.length)];
   link(x,z,i,j);visited[index(i,j)]=1;trail.push([i,j]);
 }
 // Large rooms, long sightlines, and loops replace portions of the narrow maze.
 for(let z=0;z<size;z++)for(let x=0;x<size;x++){
   const site=vicinity(x,z),zone=region(x*tile+.1,z*tile+.1).section;
   if(x<size-1&&((zone===0&&z%6===2)||(zone===3&&z%5===1&&x%5<3)))link(x,z,x+1,z);
   if(z<size-1&&((zone===2&&x%6===3)||(zone===1&&x%5===2&&z%5<3)))link(x,z,x,z+1);
   if(site&&x<size-1&&vicinity(x+1,z)===site)link(x,z,x+1,z);
   if(site&&z<size-1&&vicinity(x,z+1)===site)link(x,z,x,z+1);
   const basin=(style==='pool'||style==='archive')&&x%4<3&&z%4<3;
   if(x<size-1&&(basin&&x%4<2||style==='station'&&z%5===2||x%block<block-2&&z%block===1||rng()<.16))link(x,z,x+1,z);
   if(z<size-1&&(basin&&z%4<2||style==='street'&&x%4===1||z%block<block-2&&x%block===1||rng()<.16))link(x,z,x,z+1);
 }
 // Early junctions offer forward and backward routes before the deep maze.
 for(let j=0;j<4;j++){
   for(let i=0;i<4;i++){
     if(i<3)link(i,j,i+1,j);
     if(j<3)link(i,j,i,j+1);
   }
 }
 link(3,3,4,3);
 const features=levelFeatures(level,center);
 function passageWidth(x,z,i,j){
   if(!open(x,z,i,j))return 0;
   if(Math.max(x,z,i,j)<=3)return tile*.88;
   const place=vicinity(x,z);
   if(place&&vicinity(i,j)===place)return tile*.91;
   if((style==='pool'||style==='archive')&&Math.floor(x/4)===Math.floor(i/4)&&Math.floor(z/4)===Math.floor(j/4)&&
      Math.max(x,i)%4<3&&Math.max(z,j)%4<3)return tile*.87;
   const large=(Math.min(x,i)%block===1&&Math.min(z,j)%block===1)||style==='station'&&z===j&&z%5===2||style==='street'&&x===i&&x%4===1;
   return large?tile*.72:opening;
 }
 function walkable(x,z){
   const {i,j}=cellAt(x,z);
   if(!valid(i,j))return false;
   const u=mod(x,tile),v=mod(z,tile),border=.20;
   return (u>=border||Math.abs(v-tile/2)<passageWidth(i,j,i-1,j)/2)
       &&(u<=tile-border||Math.abs(v-tile/2)<passageWidth(i,j,i+1,j)/2)
       &&(v>=border||Math.abs(u-tile/2)<passageWidth(i,j,i,j-1)/2)
       &&(v<=tile-border||Math.abs(u-tile/2)<passageWidth(i,j,i,j+1)/2);
 }
 function propHit(x,z,r){
   const u=mod(x,tile)-tile/2,v=mod(z,tile)-tile/2,side=Math.abs(u);
   if(style==='wallpaper')return Math.abs(side-tile*.29)<.41+r&&Math.abs(v-tile*.27)<.40+r;
   if(style==='pool'||style==='archive'){
     if(Math.abs(side-tile*.31)<.56+r&&Math.abs(v+tile*.32)<.54+r)return true;
   }
   if(style==='market'||style==='archive')return Math.abs(side-tile*.28)<1.40+r&&Math.abs(v-tile*.24)<.30+r;
   if(style==='street')return Math.abs(u+tile*.34)<1.6+r&&Math.abs(v+tile*.36)<1.7+r||
      Math.abs(u-tile*.34)<1.65+r&&Math.abs(v-tile*.37)<1.45+r;
   return false;
 }
 const safe=(x,z,r=.29)=>!overVoid(x-r,z)&&!overVoid(x+r,z)&&!overVoid(x,z-r)&&!overVoid(x,z+r)&&walkable(x-r,z)&&walkable(x+r,z)&&walkable(x,z-r)&&walkable(x,z+r)&&!propHit(x,z,r);
 function move(p,dx,dz){
   const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));
   for(let s=0;s<steps;s++){
     if(safe(p.x+dx/steps,p.z))p.x+=dx/steps;
     if(safe(p.x,p.z+dz/steps))p.z+=dz/steps;
   }
 }
 function visible(a,b){
   const steps=Math.ceil(dist(a,b)/.34);
   for(let n=1;n<steps;n++){
     const rate=n/steps;
     const x=a.x+(b.x-a.x)*rate,z=a.z+(b.z-a.z)*rate;
     if(!walkable(x,z)||propHit(x,z,0))return false;
   }
   return true;
 }
 const plaza=center(3,3);
 function maintenanceHeight(x,z){
   if(level!==0)return 0;
   const u=Math.abs(x-plaza.x),v=z-plaza.z;
   if(u>=19||v<=-8||v>=13)return 0;
   const width=clamp((19-u)/5,0,1);
   const drop=v<-.5?clamp((v+8)/7.5,0,1):v<=6?1:clamp((13-v)/7,0,1);
   return -Math.round(width*drop*3.4/.17)*.17;
 }
 function height(x,z){
   if(level===0&&Math.abs(z-plaza.z)<15&&Math.abs(x-plaza.x)<24)return maintenanceHeight(x,z);
   if(style==='pool'||style==='archive'){
     const cycle=mod(z,tile*7)/(tile*7),max=style==='pool'?5.4:3.8;
     const ramp=cycle<.2?0:cycle<.35?(cycle-.2)/.15*max:cycle<.61?max:cycle<.76?(1-(cycle-.61)/.15)*max:0;
     return Math.round(ramp/.18)*.18;
   }
   const rolling=mod(z+(level%3)*tile,tile*9)/(tile*9);
   const slope=rolling<.18?0:rolling<.32?(rolling-.18)/.14:rolling<.57?1:rolling<.74?(1-(rolling-.57)/.17):0;
   return Math.round((slope*(style==='hotel'?3.3:style==='wallpaper'?1.8:3.9)+(style==='street'?Math.sin(z*.02)*.5:0))/.15)*.15;
 }
 const entry=center(0,0),exit=center(size-1,size-1),floorBreach=center(Math.floor(size*.51),size-3);
 const found=neighbors(2,2).find(([i,j])=>!open(2,2,i,j));
 const wallBreach=found?{
   x:center(2,2).x+(found[0]-2)*(tile/2-.62),z:center(2,2).z+(found[1]-2)*(tile/2-.62),
   to:center(...found)
 }:{...center(2,2),to:center(3,3)};
 const loot=[],bodies=[],hazards=[],nests=[];
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
   if(i===size-1&&j===size-1||!i&&!j)continue;
   const p=center(i,j),code=index(i,j),roll=rng();
   if(roll<.29)loot.push({id:code,type:lootTable[Math.floor(rng()*lootTable.length)],x:p.x+tile*.19,z:p.z-tile*.17});
   if(roll>=.31&&roll<.355)bodies.push({id:'b'+code,x:p.x-tile*.38,z:p.z+tile*.27,yaw:Math.PI/2,pose:code%4,items:[code%2?'shell':'water',code%3?'shell':'battery']});
   if(roll>.88)hazards.push({id:code,x:p.x,z:p.z});
   if(level===6?(i+j>2&&(i*7+j*11)%9===0):(i+j)>7&&(i*7+j*11)%37===0)nests.push({id:code,...p});
 }
 loot.unshift(...['water','tin','battery','shotgun','shell','shell','shell'].map((type,i)=>({id:-i-1,type,x:entry.x+2.1+i*.75,z:entry.z+1.9})));
 loot.push({id:'rare',type:'teleporter',...center(Math.floor(size*.55),size-5)});
 const levelWorld={...data,level,features,maintenanceHeight,region,overVoid,center,cellAt,neighbors,open,passageWidth,height,safe,visible,move,entry,exit,floorBreach,wallBreach,loot,bodies,hazards,nests};
 worlds.set(level,levelWorld);
 return levelWorld;
}
