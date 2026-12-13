import assert from 'node:assert/strict';
import test from 'node:test';
import {ideal,landingStart,lip,newRun,pressJump,rampY,snowY,stadium,stepRun,windowStart} from '../public/ski/course.mjs';

const tick=1/80;
function replay(launch,lean=.65){
 const run=newRun(),phases=new Set();
 let begins,ends,distanceAtLanding,peak=0,airPeak=-Infinity;
 for(let i=0;i<4000&&!run.done;i++){
   if(run.phase==='run'&&run.z>=windowStart)begins??=run.time;
   if(run.phase==='run'&&run.z>=launch)pressJump(run);
   stepRun(run,{lean,side:0},tick);
   if(run.phase!=='run')ends??=run.time;
   if(run.phase==='runout')distanceAtLanding??=run.distance;
   phases.add(run.phase);peak=Math.max(peak,run.v);
   if(run.phase==='air')airPeak=Math.max(airPeak,run.y);
   assert.ok(run.y>=snowY(run.z)-1e-6);
 }
 return {run,phases,begins,ends,distanceAtLanding,peak,airPeak};
}

test('alpine ski keeps the takeoff window near three seconds at sustained speeds',()=>{
 for(const lean of [-1,0,.85]){
   const {ends,begins,peak}=replay(Infinity,lean);
   assert.ok(ends-begins>=2.65&&ends-begins<=3.25);
   assert.ok(peak>=36);
 }
});

test('a timed jump scores only at touchdown and sails through to the stands',()=>{
 assert.ok(rampY(lip-20)<rampY(lip-24));
 assert.ok(rampY(lip)>rampY(lip-6)+.8);
 const big=replay(ideal),early=replay(windowStart);
 assert.equal(big.run.launch,lip);
 assert.equal(early.run.launch,lip);
 assert.ok(lip+early.run.distance/1000>landingStart);
 assert.ok(snowY(lip)-snowY(lip+.5)>15);
 assert.ok(big.run.distance>180000);
 assert.ok(big.peak>49);
 assert.ok(big.airPeak-rampY(lip)<2.5);
 assert.ok(stadium-landingStart>=390);
 assert.ok(early.run.distance>0&&early.run.distance<big.run.distance);
 assert.equal(big.distanceAtLanding,big.run.distance);
 assert.deepEqual([...big.phases],['run','air','runout','cheer']);
 assert.equal(big.run.z,stadium);
 assert.equal(big.run.done,true);
});

test('missing the lip produces an invalid hop, crash, and no distance',()=>{
 const {run,phases}=replay(lip);
 assert.deepEqual([...phases],['run','miss','crash']);
 assert.equal(run.invalid,true);
 assert.equal(run.landed,undefined);
 assert.equal(run.distance,0);
 assert.equal(run.done,true);
});


test('sustained full forward lean fills the warning and invalidates the run',()=>{
 const p=newRun();
 let warning=false;
 for(let i=0;i<1200&&!p.done;i++){
   stepRun(p,{lean:1},.025);
   warning||=p.balance>.45&&p.balance<1;
 }
 assert.equal(warning,true);
 assert.equal(p.phase,'crash');
 assert.equal(p.invalid,true);
 assert.equal(p.distance,0);
 assert.equal(p.done,true);
});
