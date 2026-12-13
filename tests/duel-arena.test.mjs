import assert from 'node:assert/strict';
import test from 'node:test';
import {bases,clearPath,floorAt,move,walkable} from '../public/duel/arena.mjs';

test('open-front bases allow statue access and side stairs reach the roof',()=>{
 for(const base of bases){
   assert.ok(walkable(base.spawn.x,0,base.spawn.z));
   assert.ok(walkable(base.statue.x,0,base.statue.z));
   assert.ok(clearPath({...base.spawn,y:0},{...base.statue,y:0}));
   assert.equal(clearPath({x:base.x-6,z:-5,y:0},{x:base.x,z:-5,y:0}),false);
   const climber={x:base.x+6.25,y:0,z:1.2,vy:0};
   for(let i=0;i<185;i++)move(climber,0,-.052);
   assert.ok(climber.y>=3.4);
   assert.ok(floorAt(base.x,-5)>3);
 }
});
