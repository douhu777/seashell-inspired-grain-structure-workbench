import { printProfile, profileFraction, strandIndices } from "./print-mesh.mjs";

export function* strandMesh(model, plan) {
  const count = plan.layers.reduce((sum, layer) => sum + layer.tracks.length, 0);
  const profile = printProfile(plan.width, plan.height, count);
  const defaultIndices = new Uint32Array(strandIndices(profile.length));
  for (const [layerIndex, layer] of plan.layers.entries()) {
    const bottom = (plan.layers.length - 1 - layerIndex) * plan.pitch;
    for (const track of layer.tracks) {
      const {width}=track;
      const startFace=track.solidStartFace??track.startFace,endFace=track.solidEndFace??track.endFace;
      const section=track.connector?[{t:1,y:0},{t:1,y:plan.height},{t:0,y:plan.height},{t:0,y:0}]:profile;
      const triVerts=track.connector?new Uint32Array(strandIndices(4)):defaultIndices;
      const xyz = [];
      for (const [[ax, ay], [bx, by]] of [startFace, endFace]) {
        for (const sample of section) {
          const t = track.connector?sample.t:profileFraction(sample, width, plan.height);
          xyz.push(ax + (bx - ax) * t, model.height - (ay + (by - ay) * t), bottom + sample.y);
        }
      }
      yield { numProp: 3, vertProperties: new Float32Array(xyz), triVerts };
    }
  }
}
