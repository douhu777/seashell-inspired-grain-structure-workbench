const {test}=require('node:test'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),path=require('node:path');
test('clean figures, physical axes, batch colors and through-thickness examples',async t=>{
 const browser=await chromium.launch({executablePath:process.env.GRAIN_TEST_CHROMIUM||undefined,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});t.after(()=>browser.close());
 const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
 await page.evaluate(()=>{for(const [id,value]of [['width',9],['height',6],['edge',1.5],['totalLayers',2]]){$(id).value=value;$(id).dispatchEvent(new Event('input',{bubbles:true}));}});
 await page.waitForFunction(()=>phaseResult?.ready&&model.width===9,null,{timeout:60000});
 assert.ok(await page.locator('.coordinate-axes').isVisible());
 await page.getByRole('button',{name:'View XY plane',exact:true}).click();
 assert.equal(await page.locator('#selectionGuides').isChecked(),false);
 assert.ok(await page.evaluate(()=>phasePreview?.phases.phaseA.indices.length>0));
 await page.evaluate(()=>{savedDesign=captureDesign();});
 await page.getByRole('button',{name:'Line Programming',exact:true}).click();
 await page.waitForFunction(()=>program==='line'&&phaseResult?.ready,null,{timeout:60000});
 assert.equal(await page.locator('#selectionGuides').isChecked(),false);
 assert.equal(await page.evaluate(()=>cellColors.line.size),0);
 await page.evaluate(()=>selectCell(model.grids[0].find(c=>c.q===0&&c.r===0)??model.grids[0][3]));
 await page.locator('#colorScope').selectOption('line-0');
 const expected=await page.evaluate(()=>Grain3D.colorTargets(model,0,getSelectedCell(),'line-0').map(c=>c.id));assert.ok(expected.length>1);
 await page.locator('[data-color="#a8bfb7"]').count().then(async count=>{if(count)await page.locator('[data-color="#a8bfb7"]').click();else await page.evaluate(()=>colorSelected('#a8bfb7'));});
 assert.deepEqual(await page.evaluate(()=>[...cellColors[program].keys()].sort()),expected.sort());
 const solved=await page.evaluate(()=>phaseResult.id);
 await page.locator('#clearGrainColor').click();assert.equal(await page.evaluate(()=>cellColors[program].size),0);
 assert.equal(await page.evaluate(()=>phaseResult.id),solved,'appearance edits reuse the solved geometry');
 await page.locator('#colorScope').selectOption('plane');await page.evaluate(()=>colorSelected('#df8b49'));
 assert.equal(await page.evaluate(()=>cellColors[program].size),await page.evaluate(()=>model.grids[0].length));
 await page.locator('#clearGrainColor').click();
 // Load examples without the unsaved-design dialog, whose behavior is covered separately.
 for(const [example,angles]of [['1',[0,0,0,0]],['4',[0,90,0,90]]]){
  await page.evaluate(()=>{savedDesign=captureDesign();});
  await page.locator('#structureExample').selectOption(example);await page.locator('#loadExample').click();
  await page.waitForFunction(()=>program==='face');
  assert.deepEqual(await page.evaluate(()=>model.grids.map(cells=>[...new Set(cells.map(c=>c.angle))])),angles.map(a=>[a]));
  assert.match(await page.locator('#examplePurpose').textContent(),/XY print plane.*Z stacking/);
 }
 await page.evaluate(()=>{savedDesign=captureDesign();});await page.locator('#structureExample').selectOption('2');await page.locator('#loadExample').click();
 assert.equal(await page.evaluate(()=>program),'point');
 assert.ok(await page.evaluate(()=>{
  const interior=model.grids.flat().filter(c=>c.x>model.edge&&c.x<model.width-model.edge&&c.y>model.edge&&c.y<model.height-model.edge);
  return interior.length>0&&interior.every(c=>c.points.length===6&&c.points.every((p,i)=>Math.abs(Math.hypot(p[0]-c.points[(i+1)%6][0],p[1]-c.points[(i+1)%6][1])-model.edge)<1e-7));
 }));
 assert.deepEqual(errors,[]);
});
