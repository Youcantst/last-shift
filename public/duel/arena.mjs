export const bounds={x:26,z:17};
export const medusaRange=5.1;
export const bases=[-13,13].map((x,side)=>({
 x,z:-5,spawn:{x,z:2.5,yaw:side?-Math.PI/2:Math.PI/2},
 statue:{x:x+(side?-3.15:3.15),z:-2.5},
}));
export const baseHeight=4.1;
const solids=[];
const floors=[];
for(const b of bases){
 const box=(x,z,w,d,h,base=0,kind='concrete')=>solids.push({x,z,w,d,h,base,kind});
 box(b.x,-9.6,10.4,.42,baseHeight);
 for(const side of [-1,1]){
   box(b.x+side*5,-5,.36,8.8,.8);
   box(b.x+side*5,-5,.12,8.8,baseHeight-.8,.8,'glass');
 }
 box(b.x,-5,10.4,9.6,.28,baseHeight);
 floors.push(solids.at(-1));
 for(let i=0;i<22;i++){
   box(b.x+6.25,.4-i*.408,2.1,.42,(i+1)*(baseHeight+.28)/22);
   floors.push(solids.at(-1));
 }
}
for(const side of [-1,1]){
 solids.push({x:side*(bounds.x+.42),z:0,w:.84,d:bounds.z*2+1.6,h:2.7,base:0,kind:'dirt'});
 solids.push({x:0,z:side*(bounds.z+.42),w:bounds.x*2,d:.84,h:2.7,base:0,kind:'dirt'});
}
export {solids};

export function floorAt(x,z,ceiling=Infinity,margin=.03){
 let y=0;
 for(const q of floors){
   const top=q.base+q.h;
   if(top<=ceiling&&Math.abs(x-q.x)<=q.w/2+margin&&Math.abs(z-q.z)<=q.d/2+margin)y=Math.max(y,top);
 }
 return y;
}
export function walkable(x,y,z){
 if(Math.abs(x)>bounds.x-.35||Math.abs(z)>bounds.z-.35)return false;
 return !solids.some(q=>y+1.8>q.base+.02&&y+.24<q.base+q.h&&Math.abs(x-q.x)<q.w/2+.28&&Math.abs(z-q.z)<q.d/2+.28);
}
export function move(p,dx,dz){
 const oldY=p.y;
 for(const [axis,delta] of [['x',dx],['z',dz]]){
   const x=p.x+(axis==='x'?delta:0),z=p.z+(axis==='z'?delta:0);
   const step=p.vy<=0?floorAt(x,z,oldY+.26,.28):0;
   if(walkable(x,Math.max(p.y,step),z)){
     p[axis]+=delta;
     if(step>p.y)p.y=step;
   }
 }
}
export function clearPath(a,b){
 for(const q of solids){
   let enter=0,exit=1;
   for(const [from,to,min,max] of [
     [a.x,b.x,q.x-q.w/2,q.x+q.w/2],
     [a.z,b.z,q.z-q.d/2,q.z+q.d/2],
     [a.y+1,b.y+1,q.base,q.base+q.h]
   ]){
     if(Math.abs(to-from)<1e-8){
       if(from<=min||from>=max){enter=1;exit=0;break;}
       continue;
     }
     const near=(min-from)/(to-from),far=(max-from)/(to-from);
     enter=Math.max(enter,Math.min(near,far));exit=Math.min(exit,Math.max(near,far));
     if(enter>=exit)break;
   }
   if(enter<exit)return false;
 }
 return true;
}
