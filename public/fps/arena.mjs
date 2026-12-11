import {rayBox,direction} from '../build-lab/town.mjs';
export {rayBox,direction};

export const maps=[{name:'貨物ヤード',street:true},{name:'水処理プラント',street:false}].map(({name,street},id)=>{
 const solids=[],terrain=[];
 function block(x,z,w,d,h,base=0,style='wall'){solids.push({x,z,w,d,h,base,style});}
 function platform(x,z,w,d,y,style='deck'){
   terrain.push({x,z,w,d,y,style});
   block(x,z,w,d,.28,y-.28,style);
 }
 function ramp(x,z,w,d,from,to,axis='x'){
   terrain.push({x,z,w,d,y:from,to,axis,style:'ramp'});
 }
 for(const side of [-1,1]){
   block(0,side*31,81,1,4);
   block(side*41,0,1,63,4);
   block(side*36,-12,10,.7,3.8);block(side*36,12,10,.7,3.8);
   block(side*30,-25,6,1,2.9);block(side*30,23,5,1,2.9);
 }
 if(street){
   // Warehouse walls enclose traversable ground-floor bays.
   for(const side of [-1,1]){
     block(side*20,-25,22,.75,6.2);
     block(side*30,-18,.75,13,6.2);
     block(side*24,-11,8,.78,6.2);
     block(side*12,-11,2,.72,6.2);
     platform(side*20,-19,18,11,3.4);
     ramp(side*16,-5,3.1,13,side<0?3.4:0,side<0?0:3.4,'z');
   }
   // Freight deck ramps connect to an elevated route with a traversable underside.
   platform(0,14,39,5.6,3.7);
   ramp(-25,14,11,4,0,3.7);
   ramp(25,14,11,4,3.7,0);
   for(const x of [-18,-8,8,18])block(x,16.2,.46,.46,3.43,0,'steel');
   for(const z of [11.25,16.75])for(const x of [-14,0,14])block(x,z,9,.23,.65,3.7,'rail');
   block(-2,0,10,2,3.3);block(7,2,2.3,6,2.5);
   for(const [x,z,w,d] of [[-21,2,7,2.9],[-12,6,3,7],[14,-5,8,2.8],[22,6,7,2.9],[-16,24,9,3],[15,24,9,3],[-6,-18,4,2.9],[6,-21,4,3]])block(x,z,w,d,2.65,0,'cargo');
 }else{
   for(const side of [-1,1]){
     block(side*21,-25,21,.8,6.8);
     block(side*30,-18,.8,13,6.8);
     block(side*16,-12,8,.8,6.8);
     block(side*26,-12,3,.8,6.8);
     platform(side*18,-20,16,8,4.3);
     ramp(side*20,-23,3.2,11,4.3,0,'z');
   }
   for(const [x,z,w,d] of [[-10,1,5,6],[1,0,7,8],[12,2,5,7]])block(x,z,w,d,4,0,'tank');
   platform(0,-7,36,5,3.3);
   ramp(-23,-7,10,4,0,3.3);ramp(23,-7,10,4,3.3,0);
   for(const x of [-16,-8,8,16])block(x,-5.1,.52,.52,3,0,'steel');
   for(const x of [-12,4,15])block(x,-9,7,.18,.56,3.3,'rail');
   // The north gallery is tall; this southern inspection run has a low ceiling.
   platform(1,19,27,8,2.62);
   for(const x of [-12,13])block(x,22,.55,5,2.34);
   for(const [x,z,w,d] of [[-22,5,5,2],[21,6,5,2],[-24,24,4,.8],[24,24,4,.8],[-7,27,4,1],[8,27,4,1]])block(x,z,w,d,1.38,0,'steel');
 }
 return {id,name,street,solids,terrain};
});
const within=(q,x,z,r=0)=>Math.abs(x-q.x)<q.w/2+r&&Math.abs(z-q.z)<q.d/2+r;
export function sampleGround(arena,x,z,limit){
 let y=0;
 for(const q of arena.terrain){
   if(!within(q,x,z,q.axis?0:.29))continue;
   const h=q.axis?q.y+(q.to-q.y)*((q.axis==='x'?x-q.x:z-q.z)/(q.axis==='x'?q.w:q.d)+.5):q.y;
   if(h<=limit&&h>y)y=h;
 }
 return y;
}
export function solidAt(arena,x,y,z,crouched=false){
 return arena.solids.some(q=>within(q,x,z,.28)&&y+.04<q.base+q.h&&y+(crouched?1.15:1.7)>q.base);
}
export function move(arena,p,dx,dz,buy=false){
 for(const [x,z] of [[p.x+dx,p.z],[null,p.z+dz]]){
   const nx=x??p.x;
   if(Math.abs(nx)>40||Math.abs(z)>30||buy&&(p.team==='A'?nx>-31:nx<31))continue;
   const floor=sampleGround(arena,nx,z,p.y+.48),y=Math.max(p.y,floor);
   if(!solidAt(arena,nx,y,z,p.crouch||p.slide))Object.assign(p,{x:nx,z,y});
 }
}
export function heightStep(arena,p,dt){
 const floor=sampleGround(arena,p.x,p.z,p.y+.06),next=p.y+p.vy*dt;
 if(p.vy>0&&solidAt(arena,p.x,next,p.z,p.crouch)){p.vy=0;return;}
 p.y=Math.max(floor,next);p.vy=p.y<=floor+.002?0:p.vy-18*dt;
}
export function spawn(team,index){
 return {x:team==='A'?-36:36,z:(index-2)*2.1,y:0,vy:0,yaw:team==='A'?-Math.PI/2:Math.PI/2,pitch:0};
}
export function obstacle(arena,origin,vector){
 let closest=vector[1]<0?-origin[1]/vector[1]:Infinity;
 for(const q of arena.solids){
   closest=Math.min(closest,rayBox(origin,vector,[q.x-q.w/2,q.base,q.z-q.d/2],[q.x+q.w/2,q.base+q.h,q.z+q.d/2]));
 }
 for(const q of arena.terrain){
   if(!q.axis)continue;
   const index=q.axis==='x'?0:2,extent=index===0?q.w:q.d,center=index===0?q.x:q.z;
   const slope=(q.to-q.y)/extent,delta=vector[1]-slope*vector[index];
   if(Math.abs(delta)<1e-8)continue;
   const t=(q.y+slope*(origin[index]-center+extent/2)-origin[1])/delta;
   if(t>=0&&t<closest&&within(q,origin[0]+t*vector[0],origin[2]+t*vector[2]))closest=t;
 }
 return closest;
}
