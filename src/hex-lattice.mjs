// Integer lattice vertices give neighboring cells identical shared edges.
export function hexCell(q,r,edge,[dx,dy]=[0,0]) {
  const x=2*q+r+1,y=2+3*r;
  return [[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]].map(([a,b])=>
    [Math.sqrt(3)*edge*(x+a)/2+dx,edge*(y+b)/2+dy]);
}
export function clipToRectangle(points,width,height,margin=0) {
  for(const [axis,bound,sign] of [[0,margin,1],[0,width-margin,-1],[1,margin,1],[1,height-margin,-1]]) {
    const next=[];
    for(let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      const inside=(a[axis]-bound)*sign>=-1e-12,other=(b[axis]-bound)*sign>=-1e-12;
      if(inside)next.push(a);
      if(inside!==other) {
        const t=(bound-a[axis])/(b[axis]-a[axis]);
        const p=a.map((v,j)=>v+t*(b[j]-v));p[axis]=bound;next.push(p);
      }
    }
    points=next;
  }
  const clean=[];
  for(const p of points) {
    const point=p.map(v=>Math.round(v*1e10)/1e10);
    if(!clean.length||Math.hypot(...point.map((v,i)=>v-clean.at(-1)[i]))>1e-9)clean.push(point);
  }
  if(clean.length>1&&Math.hypot(...clean[0].map((v,i)=>v-clean.at(-1)[i]))<1e-9)clean.pop();
  return clean;
}
