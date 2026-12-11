import initialize from "manifold-3d/manifold.js";
import wasmBinary from "manifold-3d/manifold.wasm";
import { buildSolid, complementaryPhase } from "./solid-geometry.mjs";

const runtime = initialize({ wasmBinary, locateFile: name => name }).then(module => {
  module.setup();
  return module;
});
let solid, specimen;

function topology(shape) {
  const parts = shape.decompose();
  // decompose() also returns negatively oriented shells of enclosed voids.
  const count = parts.filter(part => part.volume() > 1e-10).length;
  for (const part of parts) part.delete();
  return count;
}

function mesh(shape) {
  if (shape.status() !== "NoError") throw Error("The geometry could not be resolved into a closed solid.");
  const { vertProperties, triVerts } = shape.getMesh();
  return { vertices: new Float32Array(vertProperties), indices: new Uint32Array(triVerts) };
}

function layerMeshes(runtime, shape, specimen) {
  const { width, height, plan } = specimen;
  return plan.layers.map((_, index) => {
    const cube = runtime.Manifold.cube([width, height, plan.pitch]);
    const slab = cube.translate([0, 0, (plan.layers.length - index - 1) * plan.pitch]);
    cube.delete();
    const part = shape.intersect(slab);
    try { return mesh(part); } finally { part.delete(); slab.delete(); }
  });
}

self.onmessage = async ({ data }) => {
  const { id, geometry, range } = data;
  const temporaries = [];
  const own = shape => (temporaries.push(shape), shape);
  try {
    await runtime;
    if (geometry) {
      solid?.delete();
      solid = null;
      const { width, height, plan } = geometry;
      const count = plan.layers.reduce((sum, layer) => sum + layer.tracks.length, 0);
      if (count > 12000) throw Error("Volume analysis supports up to 12,000 print roads. Reduce the specimen size or increase rod spacing.");
      const material = buildSolid(await runtime, geometry);
      solid = material;
      specimen = { width, height, thickness: plan.height, layers: plan.layers.length, plan };
    }
    if (!solid) throw Error("Generate a valid print layout first.");
    const { width, height, thickness, layers } = specimen;
    const envelope = width * height * thickness * layers;
    const a = Math.max(0, solid.volume());
    const result = { id, envelope, a };
    if (range) {
      const b = own(complementaryPhase(await runtime, solid, specimen, range));
      result.b = Math.max(0, b.volume());
      result.components = [topology(solid), topology(b)];
      result.phaseA = mesh(solid);
      result.phaseB = mesh(b);
      result.layerB = layerMeshes(await runtime, b, specimen);
    }
    result.phaseA ??= mesh(solid);
    result.layerA = layerMeshes(await runtime, solid, specimen);
    result.components ??= [topology(solid)];
    self.postMessage(result);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  } finally {
    for (const shape of temporaries.reverse()) shape.delete();
  }
};

