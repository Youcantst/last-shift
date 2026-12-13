import assert from 'node:assert/strict';
import test from 'node:test';
import {freshGrid,supplies,canPlace,winningLine,hasMoves} from '../public/table/rules.mjs';

test('cup sizes only cover smaller cups and each team has five of each',()=>{
 const grid=freshGrid(),stock=supplies();
 assert.deepEqual(stock,[0,5,5,5]);
 grid[0]={side:1,size:1};
 assert.equal(canPlace(grid,stock,'cups',0,1),false);
 assert.equal(canPlace(grid,stock,'cups',0,2),true);
 assert.equal(canPlace(grid,stock,'cups',0,3),true);
 grid[0].size=2;
 assert.equal(canPlace(grid,stock,'cups',0,3),true);
 grid[0].size=3;
 assert.equal(canPlace(grid,stock,'cups',0,3),false);
 stock[3]=0;
 assert.equal(canPlace(grid,stock,'cups',3,3),false);
});
test('only the visible side counts toward a line, and occupied OX cells cannot be played',()=>{
 const grid=freshGrid();
 for(const i of [0,4,8])grid[i]={side:0,size:1};
 assert.deepEqual(winningLine(grid),[0,4,8]);
 grid[4]={side:1,size:2};
 assert.equal(winningLine(grid),undefined);
 assert.equal(canPlace(grid,supplies(),'oxo',0,1),false);
 assert.equal(canPlace(grid,supplies(),'oxo',1,1),true);
 assert.equal(hasMoves(Array.from({length:9},()=>({side:1,size:3})),supplies(),'cups'),false);
});
