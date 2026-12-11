import test from 'node:test';
import assert from 'node:assert/strict';
import {maps,move,spawn,obstacle,heightStep,solidAt} from '../public/fps/arena.mjs';
import {weapons} from '../public/fps/arsenal.mjs';

test('weapon families ship with 38 named profiles',()=>{
 const entries=Object.values(weapons);
 assert.equal(entries.length,38);
 assert.deepEqual(['ar','sg','sr','hg','smg'].map(f=>entries.filter(w=>w.family===f).length),[12,7,4,7,8]);
 assert.equal(new Set(entries.map(w=>w.reload)).size,38);
});
for(const arena of maps){
 test(arena.name+' supports an upper route, a passable underside, and protected staging',()=>{
   const z=arena.street?14:-7,p={x:arena.street?-30.4:-27.9,y:0,z,vy:0,team:'A'};
   for(let i=0;i<180;i++){move(arena,p,.1,0);heightStep(arena,p,.02);}
   assert.ok(p.x>-15&&p.y>=3);
   const ground={x:0,y:0,z:z-.1,vy:0,team:'A'};
   assert.equal(solidAt(arena,ground.x,ground.y,ground.z),false);
   assert.equal(obstacle(arena,[ground.x,1,ground.z],[0,1,0])<3.5,true);
   const wait={...spawn('A',2),team:'A'};
   for(let i=0;i<130;i++)move(arena,wait,.08,0,true);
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
