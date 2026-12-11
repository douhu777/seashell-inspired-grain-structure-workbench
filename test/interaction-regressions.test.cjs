const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');

test('display selection persists, 0.1 mm steppers work, and edits draw before Boolean analysis finishes',async t=>{
  const browser=await chromium.launch({executablePath:process.env.GRAIN_TEST_CHROMIUM||undefined,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.evaluate(()=>{
    for(const [id,value]of [['width','9'],['height','6'],['edge','1.5'],['totalLayers','2']]){
      const input=document.getElementById(id);input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));
    }
  });
  await page.waitForFunction(()=>phaseResult?.ready&&model.width===9,null,{timeout:60000});
  const style=page.locator('#renderStyle');
  await style.selectOption('solid');
  await page.locator('#enablePhase').check();
  await page.waitForFunction(()=>phaseResult?.phaseB,null,{timeout:60000});
  assert.equal(await style.inputValue(),'solid');
  assert.match(await page.locator('#stats').textContent(),/Cell coverage 100\.00%/);
  assert.deepEqual(await page.evaluate(()=>phaseResult.manufacturing.counts),[1,1]);
  await style.selectOption('layer');
  await page.locator('#phaseFirst').fill('2');
  await page.waitForFunction(()=>phaseResult?.phaseB,null,{timeout:60000});
  assert.equal(await style.inputValue(),'layer');
  const diameter=page.locator('#strandWidth'),spacing=page.locator('#rodSpacing');
  assert.equal(await diameter.getAttribute('step'),'0.1');
  assert.equal(await spacing.getAttribute('step'),'0.1');
  await diameter.press('ArrowUp');assert.equal(await diameter.inputValue(),'0.7');
  await diameter.press('ArrowDown');assert.equal(await diameter.inputValue(),'0.6');
  await spacing.fill('1.2');await spacing.press('ArrowUp');assert.equal(await spacing.inputValue(),'1.3');
  await spacing.press('ArrowDown');assert.equal(await spacing.inputValue(),'1.2');
  assert.equal(await style.inputValue(),'layer');
  await page.locator('#connectBoundaries').click();assert.equal(await style.inputValue(),'layer');
  await style.selectOption('solid');
  await page.locator('#mergeGrains').click();assert.equal(await style.inputValue(),'solid');
  await page.locator('#enablePhase').uncheck();
  await style.selectOption('layer');
  const timing=await page.evaluate(async()=>{
    const start=performance.now();
    const input=document.getElementById('width');input.value='9.1';input.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    return {milliseconds:performance.now()-start,status:document.querySelector('#interactive').dataset.status,
      waiting:!phaseResult?.ready,style:document.querySelector('#renderStyle').value};
  });
  assert.ok(timing.milliseconds<2000,`live preview took ${timing.milliseconds} ms`);
  assert.equal(timing.status,'ready');assert.equal(timing.style,'layer');assert.equal(timing.waiting,true);
  assert.deepEqual(errors,[]);
});
