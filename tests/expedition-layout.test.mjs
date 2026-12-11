import assert from 'node:assert/strict';
import test from 'node:test';
import {checkpoint,newPlayer} from '../public/expedition/game.mjs';
import {expeditionLevels,worldAt} from '../public/expedition/world.mjs';

for(let level=0;level<expeditionLevels.length;level++){
 const world=worldAt(level);
 test('LEVEL '+(level+1)+' has connected passages and reachable saved landmarks',()=>{
   const queue=[[0,0]],seen=new Set(['0:0']);
   for(const [i,j] of queue){
     for(const [k,l] of world.neighbors(i,j)){
       const passage=world.passage(i,j,k,l);
       if(!passage.width)continue;
       const key=k+':'+l;
       if(seen.has(key))continue;
       const a=world.center(i,j),b=world.center(k,l),east=j===l;
       const x=(a.x+b.x)/2+(east?0:passage.offset);
       const z=(a.z+b.z)/2+(east?passage.offset:0);
       const p={x:x-Math.sign(k-i)*.65,z:z-Math.sign(l-j)*.65};
       world.move(p,Math.sign(k-i)*1.3,Math.sign(l-j)*1.3);
       assert.ok(Math.hypot(x-p.x,z-p.z)>.60);
       assert.ok(east?(p.x-x)*(k-i)>0:(p.z-z)*(l-j)>0);
       seen.add(key);queue.push([k,l]);
     }
   }
   assert.equal(seen.size,world.size**2);
   for(const point of [world.entry,world.exit,world.floorBreach,...world.features,...world.loot]){
     assert.ok(world.safe(point.x,point.z,point.kind==='wall'?0:.29),JSON.stringify(point));
   }
 });
 test('LEVEL '+(level+1)+' preserves inventory and valid saved position',()=>{
   const point=world.center(1,1);
   const saved={version:1,level,...point,ammo:12,health:80,items:[{type:'shotgun',loaded:2}]};
   const actual=checkpoint(newPlayer('qa','QA',saved));
   assert.equal(actual.level,level);
   assert.deepEqual({x:actual.x,z:actual.z},point);
   assert.equal(actual.ammo,12);
   assert.equal(actual.health,80);
   assert.deepEqual(actual.items[0],{type:'shotgun',loaded:2});
 });
}
