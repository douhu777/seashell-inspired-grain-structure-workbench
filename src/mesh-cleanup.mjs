// Weld numerical duplicates before float32 serialization and cancel coincident
// opposite facets, which otherwise become zero-thickness sheets in STL/3MF.
export function cleanMesh({vertices,indices},tolerance=1e-5){
 const buckets=new Map(),positions=[],mapping=new Uint32Array(vertices.length/3),parents=Uint32Array.from(mapping,(_,i)=>i);
 const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
 for(let i=0;i<mapping.length;i++){
  const p=Array.from(vertices.subarray(i*3,i*3+3)),cell=p.map(v=>Math.floor(v/tolerance));
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   const candidates=buckets.get([cell[0]+x,cell[1]+y,cell[2]+z].join(','))??[];
   for(const index of candidates)if(Math.hypot(...p.map((v,j)=>v-vertices[index*3+j]))<=tolerance){const a=root(i),b=root(index);parents[Math.max(a,b)]=Math.min(a,b);}
  }
  const key=cell.join(',');if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(i);
 }
 const compact=new Map();
 for(let i=0;i<mapping.length;i++){
  const r=root(i);if(!compact.has(r)){compact.set(r,positions.length/3);positions.push(...vertices.subarray(r*3,r*3+3));}mapping[i]=compact.get(r);
 }
 const faces=new Map();
 for(let i=0;i<indices.length;i+=3){
  const t=[mapping[indices[i]],mapping[indices[i+1]],mapping[indices[i+2]]];if(new Set(t).size<3)continue;
  const key=t.slice().sort((a,b)=>a-b).join(','),sign=((t[0]>t[1])+(t[0]>t[2])+(t[1]>t[2]))%2?-1:1;
  if(!faces.has(key))faces.set(key,{sum:0});const face=faces.get(key);face.sum+=sign;face[sign]=t;
 }
 const triangles=[];for(const face of faces.values())if(face.sum)triangles.push(...face[Math.sign(face.sum)]);
 const edges=new Map();
 for(let i=0;i<triangles.length;i+=3)for(let j=0;j<3;j++){
  const a=triangles[i+j],b=triangles[i+(j+1)%3],key=a<b?a+','+b:b+','+a;
  if(!edges.has(key))edges.set(key,{count:0,winding:0});const edge=edges.get(key);edge.count++;edge.winding+=a<b?1:-1;
 }
 if([...edges.values()].some(e=>e.count!==2||e.winding!==0))throw Error('The export has unresolved mesh contacts. Adjust rod spacing or cell size.');
 return {vertices:new Float32Array(positions),indices:new Uint32Array(triangles)};
}
