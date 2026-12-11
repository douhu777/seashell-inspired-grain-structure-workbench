const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');

test('live hexagonal one/two-layer specimens export the current watertight A and complementary B',async t=>{
  const browser=await chromium.launch({executablePath:process.env.GRAIN_TEST_CHROMIUM||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.evaluate(()=>{
    for(const [id,value] of [['width','9'],['height','6'],['edge','1.5'],['totalLayers','1']]){
      const el=document.getElementById(id);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  const resolved=()=>page.waitForFunction(()=>phaseResult?.ready&&model.width===9,null,{timeout:60000});
  await resolved();
  assert.equal(await page.locator('#connectBoundaries').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>phaseResult.components[0]),1);
  await page.locator('#totalLayers').fill('2');
  await page.waitForFunction(()=>model.grids.length===2&&phaseResult?.ready&&model.grids.length===2,null,{timeout:60000});
  assert.equal(await page.evaluate(()=>phaseResult.components[0]),1);
  await page.locator('#enablePhase').check();
  await page.waitForFunction(()=>phaseResult?.phaseB,null,{timeout:60000});
  const metrics=await page.evaluate(()=>({a:phaseResult.a,b:phaseResult.b,envelope:phaseResult.envelope}));
  assert.ok(metrics.b>0);
  assert.ok(Math.abs(metrics.a+metrics.b-metrics.envelope)<1e-5);
  for(const phase of ['A','B']){
    const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#exportPhase'+phase).click()]);
    const bytes=await fs.readFile(await file.path());
    const facets=bytes.readUInt32LE(80);assert.ok(facets>0);assert.equal(bytes.length,84+50*facets);
    for(let face=84;face<bytes.length;face+=50) for(const offset of [12,24,36]) {
      const x=bytes.readFloatLE(face+offset),y=bytes.readFloatLE(face+offset+4),z=bytes.readFloatLE(face+offset+8);
      assert.ok(x>=-1e-5&&x<=9+1e-5&&y>=-1e-5&&y<=6+1e-5&&z>=-1e-5&&z<=0.6+1e-5);
    }
  }
  await page.locator('#phaseDisplay').selectOption('b');
  await page.locator('#renderStyle').selectOption('layer');
  await page.locator('#layer').selectOption('1');
  assert.equal(await page.locator('#interactive').getAttribute('data-status'),'ready');
  assert.deepEqual(errors,[]);
});
