const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
const normal=points=>unit(cross(points[1].p.map((v,i)=>v-points[0].p[i]),points[2].p.map((v,i)=>v-points[0].p[i])));

// Clip convex bead face polygons, adding a separately shaded planar end face
// at every cell/sample cut. This is a direct preview of the same convex solids
// sent to the Boolean exporter; it does not wait for a whole-stack union.
function cut(faces,n,d){
  const output=[],hits=new Map();
  for(const face of faces){
    const points=[];
    let before=face.at(-1),a=dot(before.p,n)-d;
    for(const point of face){
      const b=dot(point.p,n)-d;
      if((a>=-1e-9)!==(b>=-1e-9)){
        const t=a/(a-b),p=before.p.map((v,i)=>v+t*(point.p[i]-v));
        const hit={p,n:unit(before.n.map((v,i)=>v+t*(point.n[i]-v)))};
        points.push(hit);hits.set(p.map(v=>Math.round(v*1e8)).join(','),p);
      }
      if(b>=-1e-9)points.push(point);
      before=point;a=b;
    }
    if(points.length>=3)output.push(points);
  }
  if(hits.size>=3){
    const points=[...hits.values()],center=[0,0,0];
    points.forEach(p=>p.forEach((v,i)=>center[i]+=v/points.length));
    const u=[n[1],-n[0],0];
    points.sort((p,q)=>Math.atan2(p[2]-center[2],dot(p.map((v,i)=>v-center[i]),u))-
      Math.atan2(q[2]-center[2],dot(q.map((v,i)=>v-center[i]),u)));
    output.push(points.map(p=>({p,n:n.map(v=>-v)})));
  }
  return output;
}

export function clippedLayerMesh(layer,plan,model,profile,fraction,bottom,scale,colorFor){
  const positions=[],normals=[],colors=[];
  for(const track of layer.tracks){
    const first=track.solidStartFace??track.startFace,last=track.solidEndFace??track.endFace;
    const section=track.connector?[{t:1,y:0},{t:1,y:plan.height},{t:0,y:plan.height},{t:0,y:0}]:profile;
    const across=unit([first[1][0]-first[0][0],first[0][1]-first[1][1],0]);
    const along=unit([last[0][0]+last[1][0]-first[0][0]-first[1][0],first[0][1]+first[1][1]-last[0][1]-last[1][1],0]);
    const rings=[first,last].map(([[ax,ay],[bx,by]])=>section.map(sample=>{
      const t=track.connector?sample.t:fraction(sample,track.width,plan.height);
      return {p:[ax+(bx-ax)*t,model.height-ay-(by-ay)*t,sample.y],
        n:track.connector?[0,0,0]:[across[0]*sample.across,across[1]*sample.across,sample.up]};
    }));
    let original=[];
    for(let i=0;i<section.length;i++){
      const j=(i+1)%section.length,face=[rings[0][i],rings[1][i],rings[1][j],rings[0][j]];
      if(track.connector){const n=normal(face);original.push(face.map(p=>({p:p.p,n})));}
      else original.push(face);
    }
    original.push(rings[0].map(p=>({p:p.p,n:along.map(v=>-v)})),[...rings[1]].reverse().map(p=>({p:p.p,n:along})));
    const polygons=layer.regions?.[track.region]??[[[0,0],[model.width,0],[model.width,model.height],[0,model.height]]];
    const tint=colorFor(track);
    for(const polygon of polygons){
      let faces=original;
      // Screen polygons are CCW in screen coordinates, hence the physical
      // inward plane normal is (-dy,-dx) after reversing physical Y.
      for(let i=0;i<polygon.length&&faces.length;i++){
        const a=polygon[i],b=polygon[(i+1)%polygon.length];
        const n=unit([-(b[1]-a[1]),-(b[0]-a[0]),0]);
        faces=cut(faces,n,dot([a[0],model.height-a[1],0],n));
      }
      for(const face of faces)for(let i=1;i<face.length-1;i++)for(const {p,n}of [face[0],face[i],face[i+1]]){
        positions.push((p[0]-model.width/2)*scale,bottom+p[2]*scale,(model.height/2-p[1])*scale);
        normals.push(n[0],n[2],-n[1]);colors.push(...tint);
      }
    }
  }
  return {positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)};
}
