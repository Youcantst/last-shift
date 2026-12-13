import assert from 'node:assert/strict';
import test from 'node:test';
import {replayFrame,replayPose} from '../public/ski/replay.mjs';

test('replay interpolates recorded poses and preserves the exact landing sample',()=>{
 const frames=[
   {phase:'run',time:0,x:0,z:0,y:113,v:0,vy:0,lean:0},
   {phase:'run',time:.025,x:.125,z:1,y:112,v:40,vy:0,lean:.5,timing:.9},
   {phase:'air',time:.05,x:.25,z:195,y:51,v:41,vy:5,lean:.5,launch:195},
   {phase:'runout',time:.075,x:.32,z:402.712,y:-32,v:40,vy:0,lean:.5,launch:195,landTime:.075}
 ].map(replayFrame);
 assert.equal(replayPose(frames,.0125).z,.5);
 assert.equal(replayPose(frames,.0125).x,.0625);
 assert.equal(replayPose(frames,.025).timing,1);
 assert.equal(replayPose(frames,.05).phase,'air');
 assert.equal(replayPose(frames,.075).phase,'runout');
 assert.equal(replayPose(frames,10).z,402.712);
});
