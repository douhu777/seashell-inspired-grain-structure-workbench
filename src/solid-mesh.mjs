export function solidMesh(shape) {
  if(shape.status()!=="NoError")throw Error("The geometry is not a closed solid.");
  const {vertProperties,triVerts}=shape.getMesh();
  return {vertices:new Float32Array(vertProperties),indices:new Uint32Array(triVerts)};
}

export function shadedMesh(shape) {
  if(shape.status()!=="NoError")throw Error("The geometry is not a closed solid.");
  // Manifold preserves coplanar face normals and splits sharp creases. Averaging
  // all shared vertices would visually round the actual planar clipping faces.
  const shaded=shape.calculateNormals(0,30);
  try{
    const {vertProperties:p,triVerts,numProp}=shaded.getMesh();
    const vertices=new Float32Array(p.length/numProp*3),normals=new Float32Array(vertices.length);
    for(let i=0,j=0;i<p.length;i+=numProp,j+=3){
      vertices.set(p.subarray(i,i+3),j);normals.set(p.subarray(i+3,i+6),j);
    }
    return {vertices,normals,indices:new Uint32Array(triVerts)};
  }finally{shaded.delete();}
}

export function combineLayerMeshes(parts) {
  const vertices=new Float32Array(parts.reduce((n,p)=>n+p.vertices.length,0));
  const normals=new Float32Array(vertices.length);
  const indices=new Uint32Array(parts.reduce((n,p)=>n+p.indices.length,0));
  let vertex=0,triangle=0;
  for(const part of parts){
    vertices.set(part.vertices,vertex);normals.set(part.normals,vertex);
    for(let i=0;i<part.indices.length;i++)indices[triangle+i]=part.indices[i]+vertex/3;
    vertex+=part.vertices.length;triangle+=part.indices.length;
  }
  return {vertices,normals,indices};
}
