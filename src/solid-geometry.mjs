import { strandMesh } from "./strand-volume.mjs";
import { insetGrain } from "./print-paths.mjs";

export function buildSolid(runtime, { width, height, plan }) {
  const { Manifold, Mesh, CrossSection } = runtime;
  const owned = [];
  const own = value => (owned.push(value), value);
  try {
    const pieces = [];
    for (const [index, layer] of plan.layers.entries()) {
      const z = (plan.layers.length - index - 1) * plan.pitch;
      const groups = layer.regions?.map(() => []);
      const oneLayer = { ...plan, layers: [layer] };
      let i = 0;
      for (const options of strandMesh({ height }, oneLayer)) {
        const rod = own(new Manifold(new Mesh(options)));
        if (groups) groups[layer.tracks[i++].region].push(rod);
        else pieces.push(own(rod.translate([0, 0, z])));
      }
      if (!groups) continue;
      const sectionFor = polygons => own(CrossSection.union(polygons.map(points => own(
        new CrossSection([points.map(([x, y]) => [x, height - y]).reverse()])))));
      for (const [region, polygons] of layer.regions.entries()) {
        // Flip screen Y and reverse winding to preserve the polygon interior.
        const section = sectionFor(polygons);
        const prism = own(section.extrude(plan.height));
        if (groups[region].length) {
          const rods = own(Manifold.union(groups[region]));
          const cut = own(rods.intersect(prism));
          pieces.push(own(cut.translate([0, 0, z])));
        }
      }
      if (plan.connectorWidth > 0) {
        for (const points of layer.boundaries) {
          const section = sectionFor([points]);
          // A full-height band has finite bonding area to every rod and to
          // neighboring layers. Rounded beads alone can meet only tangentially.
          const margins = points.map(([x,y],i) => {
            const [nx,ny] = points[(i+1)%points.length];
            const outer = [0,width].some(b=>Math.abs(x-b)<1e-7&&Math.abs(nx-b)<1e-7) ||
              [0,height].some(b=>Math.abs(y-b)<1e-7&&Math.abs(ny-b)<1e-7);
            return outer ? 2*plan.connectorWidth : plan.connectorWidth;
          });
          const inset = insetGrain(points,margins);
          const ring = inset.length>=3 ? own(section.subtract(sectionFor([inset]))) : section;
          const band = own(ring.extrude(plan.height));
          pieces.push(own(band.translate([0, 0, z])));
        }
      }
    }
    const blank = own(Manifold.cube([width, height, plan.stackHeight]));
    const merged = own(Manifold.union(pieces));
    const result = merged.intersect(blank);
    if (result.status() !== "NoError") { result.delete(); throw Error("Could not build a closed material A solid."); }
    return result;
  } finally {
    for (const item of owned.reverse()) item.delete();
  }
}

export function complementaryPhase(runtime, solid, { width, height, plan }, range) {
  const [first, last] = range;
  if (!Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || last > plan.layers.length)
    throw Error("Select a valid material B layer range.");
  const slab = runtime.Manifold.cube([width, height, (last - first + 1) * plan.pitch]);
  const region = slab.translate([0, 0, (plan.layers.length - last) * plan.pitch]);
  slab.delete();
  try { return region.subtract(solid); } finally { region.delete(); }
}
