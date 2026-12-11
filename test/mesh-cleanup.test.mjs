import {test} from 'node:test';import assert from 'node:assert/strict';
import {cleanMesh} from '../src/mesh-cleanup.mjs';
test('float32 export welds duplicate vertices, removes collapsed faces and cancels opposite sheets',()=>{
 const p=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]],faces=[[0,2,1],[0,1,3],[1,2,3],[2,0,3]];
 const vertices=[],indices=[];
 for(const face of [...faces,faces[0],...[[0,1,2],[0,2,1]], [0,0,1]])for(const id of face){indices.push(vertices.length/3);vertices.push(...p[id].map((x,i)=>x+(vertices.length%3+i)*1e-8));}
 const mesh=cleanMesh({vertices:new Float32Array(vertices),indices:new Uint32Array(indices)});
 assert.equal(mesh.vertices.length/3,4);assert.equal(mesh.indices.length/3,4);
 const edges=new Map();for(let i=0;i<mesh.indices.length;i+=3)for(let j=0;j<3;j++){
  const edge=[mesh.indices[i+j],mesh.indices[i+(j+1)%3]].sort().join(',');edges.set(edge,(edges.get(edge)||0)+1);
 }
 assert.ok([...edges.values()].every(n=>n===2));
});
test('an open export mesh is rejected rather than written as a printable solid',()=>{
 assert.throws(()=>cleanMesh({vertices:new Float32Array([0,0,0,1,0,0,0,1,0]),indices:new Uint32Array([0,1,2])}),/unresolved mesh contacts/);
});
