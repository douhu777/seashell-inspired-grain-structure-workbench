import {test,before} from "node:test";
import assert from "node:assert/strict";
import initialize from "manifold-3d";
import {hexCell,clipToRectangle} from "../src/hex-lattice.mjs";
import {stackOffset} from "../src/programming.mjs";
import {planSolid} from "../src/solid-plan.mjs";
import {buildSolid} from "../src/solid-geometry.mjs";
import {manufacturingPartition,componentCount} from "../src/manufacturing.mjs";
import {shadedMesh} from "../src/solid-mesh.mjs";
import {clippedLayerMesh} from "../src/clipped-preview.mjs";
import {printProfile,profileFraction} from "../src/print-mesh.mjs";
import {solidMesh} from '../src/solid-mesh.mjs';
let engine;
before(async()=>{engine=await initialize();engine.setup();});
function grid(width,height,edge,letter="α"){
  const cells=[],offset=stackOffset(letter,edge);
  for(let r=-3;r<Math.ceil(height/(1.5*edge))+3;r++)
    for(let q=-Math.ceil(height/edge)-4;q<Math.ceil(width/(Math.sqrt(3)*edge))+4;q++){
      const points=clipToRectangle(hexCell(q,r,edge,offset),width,height);
      const area=points.reduce((a,p,i)=>a+p[0]*points[(i+1)%points.length][1]-p[1]*points[(i+1)%points.length][0],0)/2;
      if(area>1e-9)cells.push({points,angle:[30,90,150][((q-r)%3+3)%3]});
    }
  return cells;
}
test("canonical neighboring hexagons share bit-identical vertices",()=>{
  for(const edge of [.25,.7,2,3.7]){
    const one=hexCell(0,0,edge),two=hexCell(1,0,edge);
    assert.deepEqual(one[1],two[5]);assert.deepEqual(one[2],two[4]);
  }
});
test("all three stacking lattices tile the complete plane without gaps or overlap",()=>{
  for(const [width,height,edge]of [[35,24,2],[9,6,1.5],[4.3,3.1,.7]])for(const letter of ["α","β","γ"]){
    const shapes=grid(width,height,edge,letter).map(c=>new engine.CrossSection([c.points]));
    const union=engine.CrossSection.union(shapes);
    try{
      const area=width*height,total=shapes.reduce((s,p)=>s+p.area(),0);
      assert.ok(Math.abs(union.area()-area)<1e-5,`${letter} has missing area`);
      assert.ok(Math.abs(total-union.area())<1e-5,`${letter} has overlapping cells`);
    }finally{union.delete();shapes.forEach(p=>p.delete());}
  }
});
test("planar cut faces have planar normals, while curved rod sides remain smooth",()=>{
  const cube=engine.Manifold.cube([2,3,1]),mesh=shadedMesh(cube);cube.delete();
  for(let i=0;i<mesh.vertices.length;i+=3){
    const n=Array.from(mesh.normals.subarray(i,i+3));
    assert.equal(n.filter(x=>Math.abs(x)>.99).length,1);
    assert.ok(n.every(x=>Math.abs(x)<1e-6||Math.abs(Math.abs(x)-1)<1e-6));
  }
  const plan={width:1,height:1,layers:[{tracks:[{width:1,region:0,startFace:[[-1,.5],[-1,1.5]],endFace:[[5,.5],[5,1.5]]}],regions:[[[[1,0],[4,0],[4,2],[3,2]]]]}]};
  const raw=clippedLayerMesh(plan.layers[0],plan,{width:4,height:2},printProfile(1,1,1),profileFraction,0,1,()=>[1,.5,0]);
  let cap=0;
  for(let i=0;i<raw.positions.length;i+=9){
    if([0,3,6].every(j=>Math.abs(raw.positions[i+j]-raw.positions[i+j+2])<1e-5)){
      cap++;
      for(const j of [0,3,6]){
        assert.ok(Math.abs(raw.normals[i+j]+Math.SQRT1_2)<1e-5);
        assert.ok(Math.abs(raw.normals[i+j+1])<1e-5);
        assert.ok(Math.abs(raw.normals[i+j+2]-Math.SQRT1_2)<1e-5);
      }
    }
  }
  assert.ok(cap>4);
});
for(const n of [1,2])test(`both printable phases are connected in a ${n}-layer hexagonal specimen`,()=>{
  const model={width:9,height:6,edge:1.5,dualMaterial:true,connectBoundaries:true,
    grids:Array.from({length:n},(_,i)=>grid(9,6,1.5,["α","β"][i]))};
  const plan=planSolid(model,.6,.7),geometry={...model,plan};
  assert.equal(plan.centerSpacing,1.2);
  assert.equal(plan.matrixMargin,.6);
  assert.ok(plan.layers.every(l=>l.tracks.filter(t=>!t.connector).every(t=>Math.hypot(t.end[0]-t.start[0],t.end[1]-t.start[1])>=.6)));
  const source=buildSolid(engine,geometry),part=manufacturingPartition(engine,source,geometry,[1,n]);
  const overlap=part.a.intersect(part.b);
  try{
    assert.equal(componentCount(part.a),1);assert.equal(componentCount(part.b),1);
    assert.equal(part.report.valid,true);
    assert.ok(Math.abs(part.a.volume()+part.b.volume()-9*6*.3*n)<1e-5);
    assert.ok(Math.abs(overlap.volume())<1e-8);
  }finally{[source,part.a,part.b,overlap].forEach(p=>p.delete());}
});
test("isolated unprintable specks are reassigned without losing partition volume",()=>{
  const big=engine.Manifold.cube([2,2,.3]),small=engine.Manifold.cube([.03,.03,.03]);
  const shifted=small.translate([3,3,.1]),source=big.add(shifted);
  const geometry={width:4,height:4,plan:{width:.6,height:.3,pitch:.3,stackHeight:.3,minFeature:.6,layers:[{}]}};
  const part=manufacturingPartition(engine,source,geometry,[1,1]);
  try{
    assert.equal(part.report.removedPieces,1);
    assert.deepEqual(part.report.counts,[1,1]);
    assert.ok(Math.abs(part.a.volume()+part.b.volume()-4.8)<1e-6);
  }finally{[big,small,shifted,source,part.a,part.b].forEach(p=>p.delete());}
});
test('connected single-material links and their clipped preview stay inside every sample boundary',()=>{
 const model={width:9,height:6,edge:1.5,connectBoundaries:true,grids:[grid(9,6,1.5)]};
 const plan=planSolid(model,.6,.6),geometry={...model,plan};
 const source=buildSolid(engine,geometry),part=manufacturingPartition(engine,source,geometry,null);
 try{
  assert.equal(part.report.valid,true);
  const mesh=solidMesh(part.a);
  for(let i=0;i<mesh.vertices.length;i+=3){
   assert.ok(mesh.vertices[i]>=-1e-5&&mesh.vertices[i]<=9+1e-5);
   assert.ok(mesh.vertices[i+1]>=-1e-5&&mesh.vertices[i+1]<=6+1e-5);
   assert.ok(mesh.vertices[i+2]>=-1e-5&&mesh.vertices[i+2]<=.3+1e-5);
  }
  const raw=clippedLayerMesh(plan.layers[0],plan,model,printProfile(.6,.3,1),profileFraction,0,1,()=>[1,.5,0]);
  for(let i=0;i<raw.positions.length;i+=3){
   assert.ok(Math.abs(raw.positions[i])<=4.5+1e-5);
   assert.ok(Math.abs(raw.positions[i+2])<=3+1e-5);
  }
 }finally{part.a.delete();source.delete();}
});
