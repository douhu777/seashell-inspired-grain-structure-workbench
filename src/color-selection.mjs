import {lineIndex} from './programming.mjs';

export function colorTargets(model,layer,anchor,scope){
  const cells=model.grids[layer]??[],all=model.grids.flat();
  if(scope==='plane')return cells;
  if(scope==='volume')return all;
  if(!anchor)return [];
  if(scope==='angle-plane'||scope==='angle-volume')return (scope==='angle-plane'?cells:all)
    .filter(c=>Math.abs(((c.angle-anchor.angle)%180+180)%180)<1e-7);
  if(scope.startsWith('line-')){
    const direction=+scope.slice(5),key=lineIndex(direction,anchor.q,anchor.r);
    return cells.filter(c=>lineIndex(direction,c.q,c.r)===key);
  }
  return [anchor];
}
