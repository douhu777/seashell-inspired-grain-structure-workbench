import { test, before } from "node:test";
import assert from "node:assert/strict";
import initialize from "manifold-3d";
import { planSolid } from "../src/solid-plan.mjs";
import { buildSolid, complementaryPhase } from "../src/solid-geometry.mjs";
import { exportPhaseSTL, export3MF } from "../src/model-export.mjs";

let runtime;
before(async () => { runtime = await initialize(); runtime.setup(); });
const cells = [
  { angle: 30, points: [[0,0],[3,0],[4,2],[3,4],[0,4]] },
  { angle: 150, points: [[3,0],[7,0],[7,4],[3,4],[4,2]] },
];
const fixture = (layers, connect = true) => {
  const model = { width: 7, height: 4, edge: 2, grids: Array.from({length:layers}, () => cells), connectBoundaries: connect };
  return { ...model, plan: planSolid(model, 0.6, 1.2) };
};
const components = shape => {
  const parts = shape.decompose(); const count = parts.filter(part=>part.volume()>1e-10).length;
  parts.forEach(part => part.delete()); return count;
};
function watertight(shape) {
  assert.equal(shape.status(), "NoError");
  const {triVerts} = shape.getMesh(), edges = new Map();
  for (let i=0; i<triVerts.length; i+=3) {
    const t = Array.from(triVerts.subarray(i,i+3));
    for (const [a,b] of [[t[0],t[1]],[t[1],t[2]],[t[2],t[0]]]) {
      const key = a<b ? `${a},${b}` : `${b},${a}`;
      const edge = edges.get(key) ?? [0,0]; edge[a<b?0:1]++; edges.set(key,edge);
    }
  }
  assert.ok([...edges.values()].every(([a,b]) => a===1 && b===1));
}
for (const n of [1,2]) test(`${n} layers form one bonded watertight A solid`, () => {
  const geometry = fixture(n), a = buildSolid(runtime,geometry);
  try { watertight(a); assert.equal(components(a),1); } finally { a.delete(); }
});
test("B is the exact closed complement, with no overlap and full volume coverage", async () => {
  const geometry = fixture(2), a = buildSolid(runtime,geometry);
  const b = complementaryPhase(runtime,a,geometry,[1,2]);
  const intersection = a.intersect(b), combined = a.add(b);
  try {
    watertight(a); watertight(b);
    assert.ok(b.volume()>0);
    assert.ok(Math.abs(intersection.volume())<1e-8);
    assert.ok(Math.abs(a.volume()+b.volume()-16.8)<1e-5);
    assert.ok(Math.abs(combined.volume()-16.8)<1e-5);
    const {vertProperties,triVerts} = b.getMesh();
    const mesh = {vertices:vertProperties,indices:triVerts};
    const stl = await exportPhaseSTL(mesh).arrayBuffer();
    assert.equal(new DataView(stl).getUint32(80,true),triVerts.length/3);
    assert.equal(stl.byteLength,84+triVerts.length/3*50);
    const blob = export3MF(geometry,{...geometry.plan,mesh});
    assert.ok(blob.size>100);
  } finally { [a,b,intersection,combined].forEach(x=>x.delete()); }
});
test("selected layer complement stays in its slab", () => {
  const geometry = fixture(2), a=buildSolid(runtime,geometry);
  const b=complementaryPhase(runtime,a,geometry,[1,1]);
  try {
    const {vertProperties:p}=b.getMesh();
    for(let i=2;i<p.length;i+=3) assert.ok(p[i]>=0.3-1e-7&&p[i]<=0.6+1e-7);
    assert.throws(()=>complementaryPhase(runtime,a,geometry,[0,3]));
  } finally {a.delete();b.delete();}
});
test("oblique rod caps lie on the clipping wall rather than on a normal cap", () => {
  const geometry=fixture(1,false), a=buildSolid(runtime,geometry);
  try {
    watertight(a);
    const {vertProperties:p}=a.getMesh(); let boundary=0;
    for(let i=0;i<p.length;i+=3) {
      assert.ok(p[i]>=-1e-6&&p[i]<=7+1e-6&&p[i+1]>=-1e-6&&p[i+1]<=4+1e-6);
      if(Math.abs(p[i])<1e-6) boundary++;
    }
    assert.ok(boundary>=4,"the oblique profile must reach the sample plane");
  } finally {a.delete();}
});

test("a circular rod cut at 45 degrees has an elliptical cap on the actual plane", () => {
  const geometry={width:4,height:2,plan:{width:1,height:1,pitch:1,stackHeight:1,connectorWidth:0,
    layers:[{tracks:[{region:0,width:1,startFace:[[-1,0.5],[-1,1.5]],endFace:[[5,0.5],[5,1.5]]}],
      regions:[[[[1,0],[4,0],[4,2],[3,2]]]],boundaries:[]}]}};
  const a=buildSolid(runtime,geometry);
  try {
    watertight(a);
    const {vertProperties:p}=a.getMesh(); let cap=0,major=0;
    for(let i=0;i<p.length;i+=3) if(Math.abs(p[i]+p[i+1]-3)<1e-5) {
      const longitudinal=(p[i]-2)**2+(p[i+1]-1)**2;
      const ellipse=longitudinal/0.5+(p[i+2]-0.5)**2/0.25;
      assert.ok(Math.abs(ellipse-1)<1e-5);
      major=Math.max(major,Math.sqrt(longitudinal)); cap++;
    }
    assert.ok(cap>=16);
    assert.ok(Math.abs(major-Math.SQRT1_2)<1e-5);
  } finally {a.delete();}
});
