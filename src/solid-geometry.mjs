import { strandMesh } from "./strand-volume.mjs";

// Each layer is solved independently during interaction. Full-stack union is
// deferred to the explicit manufacturing export.
export function* buildLayers(runtime,{width,height,plan}) {
  const {Manifold,Mesh,CrossSection}=runtime;
  for(const layer of plan.layers) {
    const owned=[],own=value=>(owned.push(value),value);
    try{
      const groups=layer.regions?.map(()=>[]),pieces=[];
      let i=0;
      for(const options of strandMesh({height},{...plan,layers:[layer]})){
        const rod=own(new Manifold(new Mesh(options)));
        if(groups)groups[layer.tracks[i++].region].push(rod);else pieces.push(rod);
      }
      if(groups)for(const [region,polygons]of layer.regions.entries()){
        if(!groups[region].length)continue;
        const section=own(CrossSection.union(polygons.map(points=>own(
          new CrossSection([points.map(([x,y])=>[x,height-y]).reverse()])))));
        const prism=own(section.extrude(plan.height));
        const rods=own(Manifold.union(groups[region]));
        pieces.push(own(rods.intersect(prism)));
      }
      const merged=own(Manifold.union(pieces));
      const blank=own(Manifold.cube([width,height,plan.height]));
      const result=merged.intersect(blank);
      if(result.status()!=="NoError"){result.delete();throw Error("Could not build a closed material A layer.");}
      yield result;
    }finally{owned.reverse().forEach(p=>p.delete());}
  }
}

export function buildSolid(runtime,geometry,layerSolids) {
  const layers=[];
  try{
    let index=0;
    for(const layer of buildLayers(runtime,geometry)){
      const shifted=layer.translate([0,0,(geometry.plan.layers.length-1-index++)*geometry.plan.pitch]);
      layer.delete();layers.push(shifted);
      if(layerSolids)layerSolids.push(shifted.translate([0,0,0]));
    }
    const result=runtime.Manifold.union(layers);
    if(result.status()!=="NoError"){result.delete();throw Error("Could not union the printed layers.");}
    return result;
  }finally{layers.forEach(p=>p.delete());}
}

export function complementaryPhase(runtime,solid,{width,height,plan},range){
  const [first,last]=range;
  if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>plan.layers.length)
    throw Error("Select a valid material B layer range.");
  const slab=runtime.Manifold.cube([width,height,(last-first+1)*plan.pitch]);
  const region=slab.translate([0,0,(plan.layers.length-last)*plan.pitch]);slab.delete();
  try{return region.subtract(solid);}finally{region.delete();}
}
