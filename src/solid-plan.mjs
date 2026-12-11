import { insetGrain, lineSpan } from "./print-paths.mjs";
import { clipToRectangle } from "./hex-lattice.mjs";
import {balancedRoads,convexEnvelope} from './balanced-roads.mjs';

const key=p=>p.map(v=>Math.round(v*1e7)).join(',');
const length=t=>Math.hypot(t.end[0]-t.start[0],t.end[1]-t.start[1]);
function closest(point,track) {
  const d=track.end.map((v,i)=>v-track.start[i]);
  const t=Math.max(0,Math.min(1,d.reduce((s,v,i)=>s+v*(point[i]-track.start[i]),0)/d.reduce((s,v)=>s+v*v,0)));
  return track.start.map((v,i)=>v+t*d[i]);
}
function connector(a,b,width,region,color) {
  const distance=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if(distance<1e-8)return null;
  const u=b.map((v,i)=>(v-a[i])/distance),v=[-u[1],u[0]],overlap=width*0.2;
  const start=a.map((n,i)=>n-overlap*u[i]),end=b.map((n,i)=>n+overlap*u[i]);
  const face=p=>[-1,1].map(s=>p.map((n,i)=>n+s*width*v[i]/2));
  return {start,end,startFace:face(start),endFace:face(end),width,region,color,
    angle:(Math.atan2(-u[1],u[0])*180/Math.PI+360)%180,connector:true};
}

export function planSolid(model,width,spacing,base) {
  const height=width/2,dual=!!model.dualMaterial;
  // A full-width B channel must fit between A roads. The outside B frame
  // connects those channels without adding closed A walls around every grain.
  const matrixMargin=dual?width:0;
  if(dual&&Math.min(model.width,model.height)<=width*3)
    throw Error("The sample must be wider than three strand widths for two printable materials.");
  const centerSpacing=Math.max(spacing??width*(dual?2:1.1),width*(dual?2:1));
  let count=0;
  const layers=model.grids.map((cells,index)=>{
    const tracks=[],regions=[],entries=[];
    const groups=new Map();
    if(base)for(const track of base.layers[index].tracks) {
      if(!groups.has(track.clipRegions))groups.set(track.clipRegions,[]);
      groups.get(track.clipRegions).push(track);
    }
    const sources=model.merge&&base&&!dual?[...groups].map(([polygons,source])=>({polygons,source,angle:source[0].angle,color:source[0].color}))
      :cells.map(c=>({polygons:[c.points],angle:c.angle,color:c.color}));
    for(const source of sources) {
      const adjacency=source.polygons.map(p=>clipToRectangle(p,model.width,model.height,matrixMargin)).filter(p=>p.length>=3);
      const polygons=adjacency.map(p=>dual?insetGrain(p,width/2):p).filter(p=>p.length>=3);
      if(!polygons.length)continue;
      // Merge uses the same boundary-fitted layout; the convex envelope only
      // supplies candidate roads. Region clipping preserves concavities/holes.
      const local=balancedRoads(polygons.length===1?polygons[0]:convexEnvelope(polygons),source.angle,width,centerSpacing);
      const printable=local.filter(t=>length(t)>=width);
      if(!printable.length)continue;
      const region=regions.length;regions.push(polygons);
      const rad=source.angle*Math.PI/180,u=[Math.cos(rad),-Math.sin(rad)],v=[-u[1],u[0]];
      const project=p=>p[0]*u[0]+p[1]*u[1];
      const bounds=polygons.flat().map(project),lo=Math.min(...bounds)-width,hi=Math.max(...bounds)+width;
      const world=(a,b)=>[u[0]*a+v[0]*b,u[1]*a+v[1]*b];
      const safe=polygons.length===1?insetGrain(polygons[0],width*0.51).map(p=>[project(p),p[0]*v[0]+p[1]*v[1]]):null;
      const roads=printable.map(t=>{
        const offset=t.start[0]*v[0]+t.start[1]*v[1];
        const face=a=>[world(a,offset-width/2),world(a,offset+width/2)];
        const span=safe?.length?lineSpan(safe,offset):null;
        const attach=span&&Number.isFinite(span[0])&&span[1]>span[0]
          ?{attachStart:world(span[0],offset),attachEnd:world(span[1],offset)}:{};
        return {...t,...attach,width,region,color:source.color,solidStartFace:face(lo),solidEndFace:face(hi)};
      });
      tracks.push(...roads);entries.push({region,polygons,adjacency,roads});
      if(model.connectBoundaries!==false)for(let i=1;i<roads.length;i++) {
        const side=i%2?'attachEnd':'attachStart',fallback=i%2?'end':'start';
        const bridge=connector(roads[i-1][side]??roads[i-1][fallback],roads[i][side]??roads[i][fallback],width,region,source.color);
        if(bridge)tracks.push(bridge);
      }
    }
    if(model.connectBoundaries!==false) {
      // A spanning forest uses one local link per neighboring grain, not rings.
      const edges=new Map(),adj=entries.map(()=>[]);
      entries.forEach((entry,i)=>entry.adjacency.forEach(p=>p.forEach((a,j)=>{
        const b=p[(j+1)%p.length],edge=[key(a),key(b)].sort().join(':');
        if(Math.hypot(b[0]-a[0],b[1]-a[1])<width*1.05)return;
        if(edges.has(edge)) {const other=edges.get(edge);adj[i].push({other:other.i,a,b});adj[other.i].push({other:i,a,b});}
        else edges.set(edge,{i});
      })));
      const visited=new Set();
      for(let root=0;root<entries.length;root++) {
        if(visited.has(root))continue;
        const pending=[root];visited.add(root);
        for(let n=0;n<pending.length;n++)for(const {other,a,b}of adj[pending[n]]) {
          if(visited.has(other))continue;
          visited.add(other);pending.push(other);
          const one=entries[pending[n]],two=entries[other],mid=a.map((x,i)=>(x+b[i])/2);
          const near=entry=>entry.roads.map(t=>closest(mid,{start:t.attachStart??t.start,end:t.attachEnd??t.end})).sort((p,q)=>Math.hypot(p[0]-mid[0],p[1]-mid[1])-Math.hypot(q[0]-mid[0],q[1]-mid[1]))[0];
          const region=regions.length;regions.push([...one.adjacency,...two.adjacency]);
          for(const [start,end]of [[near(one),mid],[mid,near(two)]]) {
            const bridge=connector(start,end,width,region,one.roads[0].color);if(bridge)tracks.push(bridge);
          }
        }
      }
    }
    count+=tracks.length;
    return {tracks,regions,gaps:[],matchingEdges:base?.layers[index].matchingEdges??0,joinedStrokes:base?.layers[index].joinedStrokes??0};
  });
  if(count>12000)throw Error("Manufacturing geometry supports up to 12,000 roads. Reduce size or increase spacing.");
  return {width,height,pitch:height,stackHeight:height*layers.length,layers,solidGeometry:true,
    matrixMargin,dualMaterial:dual,centerSpacing,minFeature:width,connectBoundaries:model.connectBoundaries!==false};
}
