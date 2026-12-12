import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,move,spawn,obstacle,heightStep,solidAt,arenaBounds,sampleGround,respawnLocation} from '../public/fps/arena.mjs';
import {weapons} from '../public/fps/arsenal.mjs';

test('the armory has all 123 weapons in the requested families',()=>{
 const entries=Object.values(weapons);
 assert.equal(entries.length,123);
 assert.deepEqual(['ar','sg','smg','sr','hg','melee'].map(f=>entries.filter(w=>w.family===f).length),[21,19,16,16,25,26]);
 assert.equal(new Set(entries.map(w=>w.id)).size,123);
 assert.ok(entries.every(w=>w.damage>0&&w.interval>0&&w.range>0));
});
for(const arena of maps.slice(0,2)){
 test(arena.name+' supports an upper route, a passable underside, and protected staging',()=>{
   const z=arena.street?14:-7,p={x:arena.street?-30.4:-27.9,y:0,z,vy:0,team:'A'};
   for(let i=0;i<180;i++){move(arena,p,.1,0);heightStep(arena,p,.02);}
   assert.ok(p.x>-15&&p.y>=3);
   const ground={x:0,y:0,z:z-.1,vy:0,team:'A'};
   assert.equal(solidAt(arena,ground.x,ground.y,ground.z),false);
   assert.equal(obstacle(arena,[ground.x,1,ground.z],[0,1,0])<3.5,true);
   const wait={...spawn('A',2),team:'A'};
   for(let i=0;i<330;i++)move(arena,wait,.08,0,true);
   assert.ok(wait.x<=-31);
   for(let i=0;i<35;i++)move(arena,wait,.08,0,false);
   assert.ok(wait.x>-31);
 });
}

test('cargo approach climbs the loading court and reaches the crosswalk',()=>{
 const arena=maps[0],p={x:-18.5,z:-5.3,y:0,vy:0,team:'A'};
 for(let i=0;i<85;i++){move(arena,p,.1,0);heightStep(arena,p,.02);}
 assert.ok(p.y>=1.3&&p.y<2);
 for(let i=0;i<105;i++){move(arena,p,.1,0);heightStep(arena,p,.02);}
 assert.ok(p.x>0&&p.y===5.35);
 assert.equal(solidAt(arena,2,1.3,-4.3),false);
});

test('all five outdoor arenas have safe, varied respawns near teammates when possible',()=>{
 assert.equal(maps.length,5);
 assert.ok(arenaBounds.x*arenaBounds.z>=47*44*2.5);
 for(const arena of maps){
   const player={team:'A',index:2},friend={...spawn('A',2),team:'A',socket:true,hp:100};
   const enemy={...spawn('B',2),team:'B',socket:true,hp:100};
   let seed=27;
   const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
   const spawned=new Set();
   for(let i=0;i<12;i++){
     const next=respawnLocation(arena,player,[friend,enemy],random);
     assert.ok(Math.hypot(next.x-friend.x,next.z-friend.z)<=17);
     assert.ok(!solidAt(arena,next.x,next.y,next.z));
     assert.equal(sampleGround(arena,next.x,next.z,Infinity),next.y);
     spawned.add(next.x+':'+next.z);
   }
   assert.ok(spawned.size>3);
   const solo=respawnLocation(arena,player,[enemy],random);
   assert.ok(Math.hypot(solo.x-enemy.x,solo.z-enemy.z)>=12);
   assert.ok(!solidAt(arena,solo.x,solo.y,solo.z));
 }
});

test('districts preserve clear staging and traversable north and south routes on every map',()=>{
 for(const arena of maps){
   for(const side of ['A','B'])for(let index=0;index<5;index++){
     const start=spawn(side,index);
     assert.equal(solidAt(arena,start.x,start.y,start.z),false,arena.name+' '+side+' spawn '+index);
   }
   for(const flank of [-1,1]){
     const reached=new Set(),pending=[[-36,-4]];
     while(pending.length){
       const [x,z]=pending.pop(),key=x+':'+z;
       if(reached.has(key)||Math.abs(x)>=arenaBounds.x||Math.abs(z)>=arenaBounds.z||flank*z< -9||solidAt(arena,x,0,z))continue;
       reached.add(key);
       for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]])pending.push([x+dx,z+dz]);
     }
     assert.ok(reached.has('36:-4')&&reached.has('0:'+(flank*60)),arena.name+' accessible flank '+flank);
   }
 }
});

test('fast movement cannot tunnel through thin walls and overlap recovery clears the collider',()=>{
 const arena={terrain:[],solids:[{x:0,z:0,w:.1,d:5,h:3,base:0}]};
 const p={x:-1,z:0,y:0,vy:0};
 move(arena,p,3,0);
 assert.ok(p.x<-.3);
 p.x=0;
 move(arena,p,0,0);
 assert.ok(!solidAt(arena,p.x,p.y,p.z));
});

test('fast vertical movement lands on a solid deck and cannot tunnel upward through a ceiling',()=>{
 const arena={terrain:[],solids:[{x:0,z:0,w:5,d:5,h:.2,base:3}]};
 const falling={x:0,z:0,y:4,vy:-25};
 heightStep(arena,falling,.09);
 assert.equal(falling.y,3.2);
 const jumping={x:0,z:0,y:0,vy:25};
 heightStep(arena,jumping,.1);
 assert.ok(jumping.y<1.301);
 assert.ok(!solidAt(arena,jumping.x,jumping.y,jumping.z));
});

test('both spawn bridges and the new roof route are traversable on every FPS map',()=>{
 for(const arena of maps){
   for(const side of ['A','B']){
     const p={...spawn(side,2),team:side},dx=side==='A'?.1:-.1;
     for(let i=0;i<280;i++){move(arena,p,dx,0,true);heightStep(arena,p,.02);}
     assert.ok(Math.abs(p.x)>=arenaBounds.staging,arena.name+' staging '+side);
     for(let i=0;i<20;i++){move(arena,p,dx,0);heightStep(arena,p,.02);}
     assert.ok(Math.abs(p.x)<arenaBounds.staging,arena.name+' bridge '+side);
   }
   const roof=arena.roof,sign=Math.sign(roof.z),length=roof.h*2.1;
   const p={x:roof.x,z:roof.z-sign*(roof.d/2+length+.2),y:0,vy:0};
   for(let i=0;i<Math.ceil((length+2)*10);i++){move(arena,p,0,sign*.1);heightStep(arena,p,.02);}
   assert.ok(p.y>=roof.h-.01,arena.name+' roof access');
 }
});

test('every added complex connects its street interior, stair, rooftop and bridge',()=>{
 const walk=(arena,p,dx,dz,count)=>{
   for(let i=0;i<count;i++){move(arena,p,dx,dz);heightStep(arena,p,.02);}
 };
 for(const arena of maps){
   const c=arena.complex,inside={x:c.east,y:0,z:c.z-c.d/2-2,vy:0};
   walk(arena,inside,0,.1,Math.ceil((c.d+4)*10));
   assert.ok(inside.z>c.z+c.d/2,arena.name+' street passage');
   const p={x:c.west,y:0,z:c.rampIn-.35,vy:0};
   walk(arena,p,0,.1,Math.ceil((c.steps+c.d/2+.35)*10));
   assert.ok(Math.abs(p.y-c.h)<.02,arena.name+' stairs');
   walk(arena,p,.1,0,Math.ceil((c.east-c.west)*10));
   assert.ok(Math.abs(p.x-c.east)<.15&&Math.abs(p.y-c.h)<.02,arena.name+' roof bridge');
 }
});
