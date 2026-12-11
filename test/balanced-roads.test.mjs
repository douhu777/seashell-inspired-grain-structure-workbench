import {test} from 'node:test';
import assert from 'node:assert/strict';
import {balancedRoads} from '../src/balanced-roads.mjs';
import {hexCell} from '../src/hex-lattice.mjs';
import {colorTargets} from '../src/color-selection.mjs';

test('outer road envelopes touch both hex boundaries and slack is shared by internal spaces',()=>{
 for(const angle of [0,30,60,90,120,150])for(const spacing of [.6,.7,1.2]){
  const points=hexCell(0,0,2),rad=angle*Math.PI/180,v=[Math.sin(rad),Math.cos(rad)];
  const project=p=>p[0]*v[0]+p[1]*v[1],values=points.map(project);
  const roads=balancedRoads(points,angle,.6,spacing),offsets=roads.map(t=>project(t.start));
  assert.ok(roads.length>1);
  assert.ok(Math.abs(offsets[0]-.3-Math.min(...values))<1e-8);
  assert.ok(Math.abs(offsets.at(-1)+.3-Math.max(...values))<1e-8);
  const gaps=offsets.slice(1).map((x,i)=>x-offsets[i]-.6);
  assert.ok(gaps.every(g=>g>=spacing-.6-1e-8));
  assert.ok(Math.max(...gaps)-Math.min(...gaps)<1e-8);
 }
});
test('batch coloring supports straight lattice lines, layers and specimen-wide orientations',()=>{
 const grids=Array.from({length:2},(_,layer)=>Array.from({length:9},(_,i)=>({id:layer+':'+i,layer:layer+1,q:i%3,r:Math.floor(i/3),angle:i%2?90:30})));
 const model={grids},anchor=grids[0][4];
 assert.equal(colorTargets(model,0,anchor,'cell').length,1);
 assert.equal(colorTargets(model,0,anchor,'line-0').length,3);
 assert.equal(colorTargets(model,0,anchor,'line-120').length,3);
 assert.equal(colorTargets(model,0,null,'plane').length,9);
 assert.equal(colorTargets(model,0,anchor,'angle-plane').length,5);
 assert.equal(colorTargets(model,0,anchor,'angle-volume').length,10);
 assert.equal(colorTargets(model,0,null,'volume').length,18);
 assert.equal(colorTargets(model,0,null,'line-90').length,0);
});
