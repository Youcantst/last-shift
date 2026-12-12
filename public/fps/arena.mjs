import {addComplex} from './arena-complexes.mjs';
import {rayBox,direction} from '../build-lab/town.mjs';
import {buildDistrict} from './arena-districts.mjs';
import {arenaNames,outerDistrict} from './arena-layouts.mjs';
export {rayBox,direction};

export const arenaBounds={x:74,z:70,staging:31};

export const maps=arenaNames.map((name,id)=>{
 const street=id===0||id===2;
 const solids=[],terrain=[];
 function block(x,z,w,d,h,base=0,style='wall'){solids.push({x,z,w,d,h,base,style});}
 function platform(x,z,w,d,y,style='deck'){
   terrain.push({x,z,w,d,y,style});
   block(x,z,w,d,.28,y-.28,style);
 }
 function ramp(x,z,w,d,from,to,axis='x',style='ramp'){
   terrain.push({x,z,w,d,y:from,to,axis,style});
 }
 function court(x,z,w,d,y){
   terrain.push({x,z,w,d,y,style:'court'});
   block(x,z,w,d,y,0,'court');
 }
 for(const side of [-1,1]){
   block(0,side*(arenaBounds.z+1),arenaBounds.x*2+2,1,4);
   block(side*(arenaBounds.x+1),0,1,arenaBounds.z*2+3,4);
   block(side*36,-12,10,.7,3.8);block(side*36,12,10,.7,3.8);
   block(side*30,-25,6,1,2.9);block(side*30,23,5,1,2.9);
 }
 if(id===0){
   // Ground approach opens into a raised loading court, sheltered dock and overpass.
   block(-16,-10,25,.72,5.4,0,'facade');
   block(-19,-24,19,.78,6.4,0,'facade');
   block(-28,-18,.68,11,6.4,0,'facade');
   platform(-19,-17,17,12,3.55);
   ramp(-19,-28,4.6,6,0,3.55,'z','stairs');
   block(-19,-9.4,8,.82,3.15,0,'facade');
   block(-18,8,14,.85,5.7,0,'facade');
   block(-24,8.4,.72,3.25,5.7,0,'facade');
   block(-24,19.1,.72,4.4,5.7,0,'facade');
   platform(-15,13,8,10,3.7);
   block(-19,17,8,.7,6,0,'facade');
   // Main court is solid below its paving; two stairs and a ramp reach the court.
   court(1,-3,22,17,1.3);
   ramp(-14,-6.8,8,4.5,0,1.3,'x','stairs');
   ramp(16,-4,8,5,1.3,0,'x','stairs');
   ramp(7,9,5,7,1.3,0,'z');
   block(1,-11.25,20,.26,.61,1.3,'parapet');
   block(4,5.3,8,.31,.68,1.3,'fence');
   block(8,-3.7,1.8,.65,2.1,1.3,'steel');
   platform(1.1,-3,4.3,19,5.35,'bridge');
   ramp(-5.8,-5.3,9.5,3.1,1.3,5.35,'x','stairs');
   ramp(7.45,-.3,8.35,3.15,5.35,1.3,'x','stairs');
   for(const z of [-12,5.65])block(1.1,z,.62,.62,4.7,z< -11.5?0:1.3,'steel');
   for(const [x,gap] of [[-.99,-5.3],[3.19,-.3]]){
     for(const [start,end] of [[-12.5,gap-1.72],[gap+1.72,6.5]])block(x,(start+end)/2,.14,end-start,.79,5.35,'rail');
   }
   block(22,-16,14,.8,6.7,0,'facade');
   block(29,-10,.82,12,6.7,0,'facade');
   block(22,-4,13,.72,6.7,0,'shutter');
   block(16,-9,.7,5,6.7,0,'facade');
   platform(22,-10,13,11,4.05);
   block(23,10,10,.74,5.7,0,'facade');
   block(28,19.8,.73,4.1,5.7,0,'facade');
   platform(23,15,9,9,3.7);
   platform(0,14,39,5.6,3.7);
   ramp(-25,14,11,4,0,3.7,'x','stairs');
   ramp(25,14,11,4,3.7,0,'x','stairs');
   for(const x of [-12,-4,8,16]){
     block(x,16.3,.64,.64,3.42,0,'steel');
     block(x,16.3,.85,.85,.44,0,'parapet');
   }
   for(const z of [11.25,16.75])for(const x of [-11,0,11])block(x,z,9,.15,.76,3.7,'rail');
   for(const [x,z,w,d] of [[-21,3,3,5.5],[-14,2.5,3.5,4.4],[16,3.4,4.1,3],[23,6,5.6,3],[-15,24,7,3],[16,24,7,3],[-5,-20,4,2.9],[8,-22,5,3]])block(x,z,w,d,2.65,0,'cargo');
   block(-15,23,7,3,2.65,2.65,'cargo');
   block(0,21,.65,5,1.55,0,'parapet');
 }else if(id===1){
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
   block(-20,-1,.72,8.5,4.8,0,'facade');
   block(22,-1,.72,9,5.3,0,'facade');
   block(-18,26,12,.72,5.6,0,'facade');
   block(19,26,12,.72,5.6,0,'facade');
   court(-21,12,12,9,1.05);
   court(21,12,12,9,1.05);
   ramp(-21,5,4.8,5,0,1.05,'z','stairs');
   ramp(21,5,4.8,5,0,1.05,'z','stairs');
   platform(0,20,29,7,2.62);
   ramp(-17,20,5,4,1.05,2.62);
   ramp(17,20,5,4,2.62,1.05);
   for(const x of [-8,0,8])block(x,17,.22,.19,.86,2.62,'rail');
   // The north gallery is tall; this southern inspection run has a low ceiling.
   for(const x of [-12,13])block(x,22,.55,5,2.34);
   for(const [x,z,w,d] of [[-22,5,5,2],[21,6,5,2],[-24,24,4,.8],[24,24,4,.8],[-7,27,4,1],[8,27,4,1]])block(x,z,w,d,1.38,0,'steel');
 }
 if(id===0){
   // Stagger the cargo rows so players can cross only through offset gaps.
   for(const [x,z,w,d,h] of [
     [-29,-37,14,4,3.4],[-10,-31,12,4,4.6],[7,-38,13,4,3.4],[26,-32,15,4,4.7],
     [-29,32,10,4,4.3],[-11,39,15,4,3.6],[9,32,15,4,4.6],[31,38,12,4,3.6]
   ])block(x,z,w,d,h,0,'cargo');
   block(-10,-36,1,7,2.5,0,'steel');block(21,36,.8,8,2.6,0,'steel');
   block(-42,17,.8,11,3.5,0,'facade');block(42,-15,.8,13,3.5,0,'facade');
   block(-8,4,.75,5.4,2,0,'steel');block(10,1,6,.68,2,1.3,'steel');
 }else if(id===1){
   // Separate the open-air settling basins with short cross walls and doglegs.
   for(const [x,z,w,d,h] of [
     [-23,-34,17,1.2,4.5],[-10,-38,1.2,9,4],[3,-37,13,1.2,4],
     [15,-33,1.2,10,4.3],[29,-38,14,1.2,4.8],
     [-23,37,16,1.2,4.3],[-13,32,1.2,9,3.5],[-2,35,11,1.2,3.4],
     [11,39,1.2,8,4.5],[26,34,15,1.2,4.1]
   ])block(x,z,w,d,h,0,'facade');
   for(const [x,z] of [[-6,-31],[22,-36],[-26,31],[5,40],[39,6],[-41,-6]])
     block(x,z,3.6,3.4,2.1,0,'steel');
   block(-7,4,6,.8,2.3,0,'wall');block(9,7,.8,6,2.1,0,'wall');
 }
 outerDistrict(id,{block,platform,ramp,court});
 const zones=buildDistrict(id,{block,platform,ramp});
 const roofDesigns=[
   {name:'積込管制棟',x:-9,z:50,h:6.8,w:16,d:10,style:'cargo'},
   {name:'取水監視棟',x:5,z:-49,h:7.5,w:14,d:12,style:'tank'},
   {name:'信号取扱所',x:10,z:49,h:6.2,w:17,d:9,style:'steel'},
   {name:'採石選別棟',x:-6,z:-50,h:8.4,w:13,d:12,style:'rock'},
   {name:'圧力制御棟',x:4,z:52,h:8,w:18,d:9,style:'shutter'}
 ];
 const roof=roofDesigns[id];
 const edge=roof.z-Math.sign(roof.z)*roof.d/2;
 const stairLength=roof.h*2.1,sign=Math.sign(roof.z);
 const topZ=edge+sign*.2,stairZ=topZ-sign*stairLength/2;
 const clearance=[
   {x:roof.x,z:stairZ,w:4.35,d:stairLength+2},
   ...[-1,1].flatMap(side=>[{x:side*54,z:0,w:12.6,d:15.6},{x:side*37,z:0,w:24,d:5.6}])
 ];
 for(let i=solids.length-1;i>=0;i--){
   const q=solids[i];
   if(q.base<roof.h+1.7&&clearance.some(c=>Math.abs(c.x-q.x)<(c.w+q.w)/2&&Math.abs(c.z-q.z)<(c.d+q.d)/2))solids.splice(i,1);
 }
 platform(roof.x,roof.z,roof.w,roof.d,roof.h);
 block(roof.x,roof.z+sign*(roof.d/2-.3),roof.w,.6,roof.h-.28,0,roof.style);
 for(const side of [-1,1]){
   block(roof.x+side*(roof.w/2-.3),roof.z,.6,roof.d,roof.h-.28,0,roof.style);
   block(roof.x+side*(roof.w/2-.3),roof.z,.18,roof.d,.82,roof.h,'rail');
 }
 ramp(roof.x,stairZ,3.7,stairLength,sign>0?0:roof.h,sign>0?roof.h:0,'z','stairs');
 for(const side of [-1,1]){
   platform(side*54,0,12,15,2.5,'deck');
   platform(side*44,0,13,5,2.5,'bridge');
   ramp(side*34,0,8,5,side<0?2.5:0,side<0?0:2.5,'x','stairs');
   for(const z of [-2.57,2.57])block(side*44,z,13,.16,.80,2.5,'rail');
   for(const z of [-7.36,7.36])block(side*54,z,12,.22,.95,2.5,'rail');
   block(side*59.8,0,.22,15,.95,2.5,'rail');
 }
 const complex=addComplex(id,{block,platform,ramp,solids,terrain});
 return {id,name,street,solids,terrain,zones,roof,complex};
});
export const trainingMap=maps.length;
const rangeCover=[
 [-10,-15,5,3,2.4],[-3,13,4,3,2.1],[9,-14,4,7,2.5],[24,-14,5,5,3.6],[33,10,4,6,3],
 [43,0,.8,32,5],[-42,0,.8,46,4],[0,-25,84,.8,3],[0,25,84,.8,3]
];
const practiceArena={
 id:trainingMap,name:'ソロ訓練場',street:false,zones:[],
 solids:rangeCover.map(([x,z,w,d,h])=>({x,z,w,d,h,base:0,style:'steel'})).concat([
   {x:21,z:15,w:14,d:6,h:.3,base:3.9,style:'deck'}
 ]),
 terrain:[{x:21,z:15,w:14,d:6,y:4.2,style:'deck'},{x:9,z:15,w:10,d:4,y:0,to:4.2,axis:'x',style:'stairs'}]
};
export const arenaFor=id=>id===trainingMap?practiceArena:maps[id];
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
function inBounds(p,x,z,staging){
 return Math.abs(x)<=arenaBounds.x&&Math.abs(z)<=arenaBounds.z&&
   (!staging||(p.team==='A'?x<=-arenaBounds.staging:x>=arenaBounds.staging));
}
export function unstuck(arena,p,staging=false){
 const low=p.crouch||p.slide;
 if(!solidAt(arena,p.x,p.y,p.z,low))return true;
 for(let radius=.24;radius<=3.2;radius+=.24)for(let side=0;side<16;side++){
   const angle=side*Math.PI/8,x=p.x+Math.cos(angle)*radius,z=p.z+Math.sin(angle)*radius;
   if(!inBounds(p,x,z,staging))continue;
   const y=Math.max(sampleGround(arena,x,z,p.y+.48),p.y);
   if(!solidAt(arena,x,y,z,low)){Object.assign(p,{x,y,z,vy:0});return true;}
 }
 return false;
}
export function move(arena,p,dx,dz,staging=false){
 if(!unstuck(arena,p,staging))return;
 const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.14));
 const low=p.crouch||p.slide;
 for(let i=0;i<steps;i++)for(const [dxStep,dzStep] of [[dx/steps,0],[0,dz/steps]]){
   if(!dxStep&&!dzStep)continue;
   const x=p.x+dxStep,z=p.z+dzStep;
   if(!inBounds(p,x,z,staging))continue;
   const y=Math.max(p.y,sampleGround(arena,x,z,p.y+.48));
   if(!solidAt(arena,x,y,z,low))Object.assign(p,{x,z,y});
 }
}
export function heightStep(arena,p,dt){
 const height=p.crouch||p.slide?1.15:1.7,dy=p.vy*dt;
 let floor=sampleGround(arena,p.x,p.z,p.y+.06),ceiling=Infinity;
 for(const q of arena.solids){
   if(!within(q,p.x,p.z,.28))continue;
   const top=q.base+q.h;
   if(top<=p.y+.001&&top>floor)floor=top;
   if(q.base>=p.y+height-.001)ceiling=Math.min(ceiling,q.base-height);
 }
 const next=p.y+dy;
 if(dy>0&&next>=ceiling){p.y=Math.max(p.y,ceiling-.001);p.vy=0;return;}
 p.y=Math.max(floor,next);
 p.vy=p.y<=floor+.002?0:p.vy-18*dt;
}
export const slideDuration=740;
export const slideSpeed=remaining=>5+10*Math.max(0,Math.min(1,remaining/slideDuration));
export function spawn(team,index){
 return {x:team==='A'?-54:54,z:(index-2)*2.1,y:2.5,vy:0,yaw:team==='A'?-Math.PI/2:Math.PI/2,pitch:0};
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

export const movementSpeed=(heal,crouch,sprint,aim)=>heal?2.7:crouch?2.35:sprint&&!aim?7.6:5;

// Only use level surfaces reachable from at least one staging area at ground level.
const respawnPoints=new WeakMap();
function groundSpawnPoints(arena){
 if(respawnPoints.has(arena))return respawnPoints.get(arena);
 const visited=new Set(),points=[],queue=[[-40,-6],[-40,6],[40,-6],[40,6]];
 for(let i=0;i<queue.length;i++){
   const [x,z]=queue[i],key=x+':'+z;
   if(visited.has(key)||Math.abs(x)>=arenaBounds.x-2||Math.abs(z)>=arenaBounds.z-2)continue;
   visited.add(key);
   if(solidAt(arena,x,0,z)||sampleGround(arena,x,z,Infinity)>.05)continue;
   points.push({x,y:0,z});
   for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2]]){
     if(!solidAt(arena,x+dx*.5,0,z+dz*.5))queue.push([x+dx,z+dz]);
   }
 }
 respawnPoints.set(arena,points);
 return points;
}
export function respawnLocation(arena,player,players,random=Math.random){
 const living=players.filter(p=>p!==player&&p.socket&&p.hp>0);
 const friends=living.filter(p=>p.team===player.team),enemies=living.filter(p=>p.team!==player.team);
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 const points=groundSpawnPoints(arena).filter(point=>living.every(p=>distance(point,p)>2));
 const safe=points.filter(point=>enemies.every(p=>distance(point,p)>=12));
 const near=safe.filter(point=>friends.some(p=>distance(point,p)<=17&&Math.abs(p.y-point.y)<4));
 const pool=near.length?near:safe.length?safe:points;
 let point=pool[Math.floor(random()*pool.length)];
 for(let attempt=0;attempt<28&&pool.length;attempt++){
   const candidate=pool[Math.floor(random()*pool.length)];
   if(enemies.every(p=>{
     const heading=[p.x-candidate.x,p.y-candidate.y,p.z-candidate.z],d=Math.hypot(...heading);
     return d>=28||obstacle(arena,[candidate.x,candidate.y+1.59,candidate.z],heading.map(n=>n/d))<d;
   })){
     point=candidate;break;
   }
 }
 const friend=point&&friends.reduce((best,p)=>!best||distance(point,p)<distance(point,best)?p:best,null);
 return point?{...point,vy:0,pitch:0,yaw:friend?Math.atan2(point.x-friend.x,point.z-friend.z):random()*Math.PI*2}:spawn(player.team,player.index);
}
