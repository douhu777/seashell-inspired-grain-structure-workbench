import { placeStrands } from "./print-paths.mjs";

// Paths carry the clipping region. Do not shorten a cylinder by its radius:
// the solid, including its oblique end section, is intersected with the prism.
export function planSolid(model, width, spacing, base) {
  const height = width / 2;
  let count = 0;
  const layers = model.grids.map((cells, index) => {
    const tracks = [], regions = [];
    const grouped = new Map();
    if (base) for (const track of base.layers[index].tracks) {
      if (!grouped.has(track.clipRegions)) grouped.set(track.clipRegions, {
        angle: track.angle, color: track.color, points: track.clipRegions.flat(),
        polygons: track.clipRegions, source: [],
      });
      grouped.get(track.clipRegions).source.push(track);
    }
    const entries = base ? [...grouped.values()] : cells;
    for (const cell of entries) {
      const radians = cell.angle * Math.PI / 180;
      const u = [Math.cos(radians), -Math.sin(radians)];
      const v = [-u[1], u[0]];
      const along = cell.points.map(p => p[0] * u[0] + p[1] * u[1]);
      const lo = Math.min(...along) - width, hi = Math.max(...along) + width;
      const world = (a, b) => [u[0] * a + v[0] * b, u[1] * a + v[1] * b];
      const region = regions.length;
      regions.push(cell.polygons ?? [cell.points]);
      for (const track of cell.source ?? placeStrands(cell.points, cell.angle, width, model.edge, 0, spacing).tracks) {
        const offset = track.start[0] * v[0] + track.start[1] * v[1];
        const face = a => [world(a, offset - width / 2), world(a, offset + width / 2)];
        tracks.push({ ...track, width, color: cell.color, region,
          start: world(lo, offset), end: world(hi, offset), startFace: face(lo), endFace: face(hi) });
      }
    }
    count += tracks.length;
    return { ...base?.layers[index], tracks, regions, boundaries: cells.map(cell=>cell.points),
      gaps: [], matchingEdges: base?.layers[index].matchingEdges ?? 0, joinedStrokes: base?.layers[index].joinedStrokes ?? 0 };
  });
  if (count > 12000) throw Error("Solid geometry supports up to 12,000 rods. Increase spacing or reduce sample size.");
  return { width, height, pitch: height, stackHeight: height * layers.length,
    layers, solidGeometry: true, connectorWidth: model.connectBoundaries === false ? 0 : width / 2 };
}
