import initialize from "manifold-3d/manifold.js";
import wasmBinary from "manifold-3d/manifold.wasm";
import {buildLayers} from "./solid-geometry.mjs";
import {manufacturingPartition,componentCount} from "./manufacturing.mjs";
import {solidMesh,shadedMesh,combineLayerMeshes} from "./solid-mesh.mjs";
const runtime=initialize({wasmBinary,locateFile:name=>name}).then(module=>{module.setup();return module;});
let specimen,baseLayers=[],aLayers=[],bLayers=[],exact;
const dispose=parts=>parts.forEach(p=>p?.delete());
function touches(one,two,height){
  const top=one.slice(height*(1-1e-5)),bottom=two.slice(height*1e-5),overlap=top.intersect(bottom);
  try{return overlap.area()>1e-9;}finally{top.delete();bottom.delete();overlap.delete();}
}
self.onmessage=async({data})=>{
  const {id,geometry,range}=data;
  const locals=[];
  try{
    const engine=await runtime;
    if(data.type==="export"){
      if(!aLayers.length)throw Error("Generate valid manufacturing geometry first.");
      if(!exact){
        const a=engine.Manifold.union(aLayers),b=bLayers.some(Boolean)?engine.Manifold.union(bLayers.filter(Boolean)):null;
        try{
          if(componentCount(a)!==1||(b&&componentCount(b)!==1))throw Error("The final bodies are disconnected. Adjust cell size, spacing, or grain connections.");
          exact={phaseA:solidMesh(a),...(b?{phaseB:solidMesh(b)}:{})};
        }finally{a.delete();b?.delete();}
      }
      self.postMessage({id,type:"export",exportId:data.exportId,...exact});return;
    }
    if(geometry){
      dispose(baseLayers);baseLayers=[];
      self.postMessage({id,progress:"Building printable layers…"});
      for(const layer of buildLayers(engine,geometry)){
        baseLayers.push(layer);
        self.postMessage({id,progress:"Built layer "+baseLayers.length+" / "+geometry.plan.layers.length});
      }
      specimen=geometry;
    }
    if(!specimen)throw Error("Generate a valid layout first.");
    dispose(aLayers);dispose(bLayers);aLayers=[];bLayers=[];exact=null;
    const {width,height,plan}=specimen,layerA=[],layerB=[],reports=[];
    let a=0,b=0,connectedA=true,connectedB=true,previousA,previousB;
    for(let i=0;i<baseLayers.length;i++){
      self.postMessage({id,progress:"Checking minimum features and connectivity: layer "+(i+1)+" / "+baseLayers.length});
      const selected=range&&i+1>=range[0]&&i+1<=range[1];
      const local={width,height,plan:{...plan,layers:[plan.layers[i]],stackHeight:plan.height}};
      const part=manufacturingPartition(engine,baseLayers[i],local,selected?[1,1]:null);
      locals.push(part.a,part.b);
      reports.push(part.report);
      if(previousA&&!touches(part.a,previousA,plan.height))connectedA=false;
      if(previousB&&part.b&&!touches(part.b,previousB,plan.height))connectedB=false;
      previousA=part.a;previousB=part.b;
      a+=part.a.volume();b+=part.b?.volume()??0;
      const z=(baseLayers.length-i-1)*plan.pitch;
      const worldA=part.a.translate([0,0,z]);aLayers.push(worldA);if(range)layerA.push(shadedMesh(worldA));
      const worldB=part.b?.translate([0,0,z]);bLayers.push(worldB??null);
      if(range)layerB.push(worldB?shadedMesh(worldB):{vertices:new Float32Array(),normals:new Float32Array(),indices:new Uint32Array()});
      // Keep local bodies for the next layer-contact check until the loop ends.
    }
    const counts=[connectedA?Math.max(...reports.map(r=>r.counts[0])):2];
    if(range)counts.push(connectedB?Math.max(...reports.map(r=>r.counts[1]??0)):2);
    const valid=connectedA&&connectedB&&reports.every(r=>r.valid);
    const manufacturing={valid,counts,minimumWidth:plan.minFeature??plan.width,
      reason:reports.find(r=>!r.valid)?.reason??(!connectedA?"A layers do not have a printable bond. Change the stacking or rod spacing.":!connectedB?"B layers do not connect. Change the layer range.":null)};
    for(const key of ["removedA","filledB","removedPieces","filledPieces"])manufacturing[key]=reports.reduce((sum,r)=>sum+r[key],0);
    // Local partition bodies are independent references, not the cached base bodies.
    // Contact tests need only one previous pair; all temporary locals are deleted below.
    const result={id,envelope:width*height*plan.pitch*baseLayers.length,a,components:counts,manufacturing,
      ready:true,preview:true};
    if(range)Object.assign(result,{b,phaseA:combineLayerMeshes(layerA),layerA,phaseB:combineLayerMeshes(layerB),layerB});
    self.postMessage(result);
  }catch(error){self.postMessage({id,error:error.message,...(data.type==="export"?{type:"export",exportId:data.exportId}:{})});}
  finally{dispose(locals);}
};
