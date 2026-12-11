import { complementaryPhase } from "./solid-geometry.mjs";

export function componentCount(shape) {
  const parts=shape.decompose();
  try{return parts.filter(p=>p.volume()>1e-10).length;}finally{parts.forEach(p=>p.delete());}
}

// Disconnected specks are reassigned to the opposite phase, never silently
// exported as separate particles or deleted from the A+B partition.
export function manufacturingPartition(runtime,source,geometry,range) {
  const {Manifold}=runtime,{plan}=geometry;
  const minimum=plan.minFeature??plan.width;
  const minimumVolume=minimum*minimum*plan.height*0.3;
  let a=source.translate([0,0,0]),b=null;
  let removedA=0,filledB=0,removedPieces=0,filledPieces=0;
  const parts=a.decompose();
  try {
    const small=parts.filter(p=>p.volume()>1e-10&&p.volume()<minimumVolume);
    if(small.length){
      const specks=Manifold.union(small),next=a.subtract(specks);
      removedA=Math.max(0,a.volume()-next.volume());removedPieces=small.length;
      a.delete();a=next;specks.delete();
    }
  }finally{parts.forEach(p=>p.delete());}
  if(range) {
    b=complementaryPhase(runtime,a,geometry,range);
    const components=b.decompose();
    try {
      const positive=components.filter(p=>p.volume()>1e-10).sort((p,q)=>q.volume()-p.volume());
      const islands=positive.slice(1);
      if(islands.length){
        const specks=Manifold.union(islands),next=a.add(specks);
        filledB=Math.max(0,next.volume()-a.volume());filledPieces=islands.length;
        a.delete();a=next;specks.delete();
        b.delete();b=complementaryPhase(runtime,a,geometry,range);
      }
    }finally{components.forEach(p=>p.delete());}
  }
  const counts=[componentCount(a),...(b?[componentCount(b)]:[])];
  const valid=counts[0]===1&&(!b||(counts[1]===1&&b.volume()>=minimumVolume));
  const reason=counts[0]!==1?"A is not a single printable body. Increase cell size or enable local grain connections."
    :b&&(!counts[1]||b.volume()<minimumVolume)?"No printable B channel fits. Increase rod spacing or sample size.":null;
  return {a,b,report:{valid,reason,counts,minimumWidth:minimum,minimumVolume,
    removedA,filledB,removedPieces,filledPieces}};
}
