import {lineSpan} from './print-paths.mjs';

export function convexEnvelope(polygons){
  const points=polygons.flat().slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=list=>{const result=[];for(const p of list){while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=1e-10)result.pop();result.push(p);}return result;};
  return [...half(points).slice(0,-1),...half(points.reverse()).slice(0,-1)];
}

// Anchor the outer road envelopes to both transverse boundaries. Distribute
// the leftover width over the internal spaces instead of two empty margins.
export function balancedRoads(points,angle,width,spacing){
  const rad=angle*Math.PI/180,u=[Math.cos(rad),-Math.sin(rad)],v=[-u[1],u[0]];
  const polygon=points.map(p=>[p[0]*u[0]+p[1]*u[1],p[0]*v[0]+p[1]*v[1]]);
  const offsets=polygon.map(p=>p[1]),min=Math.min(...offsets),max=Math.max(...offsets),available=max-min-width;
  if(available<-1e-9)return [];
  const count=Math.max(1,Math.floor((available+1e-9)/spacing)+1);
  const pitch=count>1?available/(count-1):0;
  const world=(a,b)=>[a*u[0]+b*v[0],a*u[1]+b*v[1]];
  return Array.from({length:count},(_,i)=>{
    const offset=count===1?(min+max)/2:min+width/2+i*pitch;
    const [a,b]=lineSpan(polygon,offset);
    const face=x=>[world(x,offset-width/2),world(x,offset+width/2)];
    return {angle,start:world(a,offset),end:world(b,offset),startFace:face(a),endFace:face(b)};
  }).filter(t=>t.start.every(Number.isFinite)&&Math.hypot(t.end[0]-t.start[0],t.end[1]-t.start[1])>=width-1e-9);
}
