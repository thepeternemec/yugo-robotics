/* Run with Playwright installed externally; the static website has no build dependency.
 * PLAYWRIGHT_PATH=/path/to/playwright CHROMIUM_PATH=/path/to/chrome node tests/website-factory.cjs
 * Optional: ARTIFACTS_DIR=/path UPDATE_FACTORY_POSTER=1 (regenerates the original 3D fallback).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-factory-tests'));
fs.mkdirSync(artifacts, { recursive: true });
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
const server = http.createServer((request, response) => {
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); }
  catch { response.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});
const snapshot = page => page.locator('.hero [data-factory-scene]').evaluate(el => el.factorySnapshot());
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [], requests = [];
  try {
    const context = await browser.newContext({viewport:{width:1440,height:1100},deviceScaleFactor:2,reducedMotion:'reduce'});
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    await page.goto(url);
    await page.waitForSelector('.hero-cell[data-render="ready"]');
    assert.equal(await page.locator('[data-factory-scene]').count(), 1);
    assert.equal(await page.locator('#platform canvas, #platform .trial').count(), 0);
    assert.equal((await snapshot(page)).elapsed, 0);
    assert.equal((await snapshot(page)).phase, 'sweep');
    assert.match(await page.locator('.hero .factory-canvas').getAttribute('aria-label'), /^Two simulated arms/i);
    assert.match(await page.locator('.hero .factory-fallback').getAttribute('src'), /^\/assets\/precision-duet\.webp(?:\?|$)/);
    assert.ok(!requests.some(u=>u.includes('pitch/coupling.js')), 'Only the pitch loads the pump assembly');
    assert.equal(requests.filter(u=>u.includes('yam-v1.bin')).length, 1, 'Download one model for the landing page');
    assert.equal(await page.locator('.hero .factory-scene .scene-play').isDisabled(), true);
    assert.ok((await snapshot(page)).calls < 200, 'Static hardware should be instanced');
    await page.screenshot({path:path.join(artifacts,'factory-desktop.png')});
    await page.locator('.hero .factory-viewport').screenshot({path:path.join(artifacts,'factory-detail.png')});
    if (process.env.UPDATE_FACTORY_POSTER === '1') {
      await page.addStyleTag({content:'.hero .factory-overlay,.factory-view-controls{visibility:hidden!important}'});
      await page.locator('.hero .factory-canvas').screenshot({path:path.join(root,'assets/factory-workcell.png')});
      await page.reload();await page.locator('.hero .factory-scene').scrollIntoViewIfNeeded();await page.waitForSelector('.hero [data-render="ready"]');
    }
    for (const width of [1440,1024,901,820,390,320]) {
      await page.setViewportSize({width,height:1100});
      await page.locator('.hero .factory-scene').scrollIntoViewIfNeeded();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
      const size=await page.locator('.hero .factory-canvas').boundingBox();
      const panel=await page.locator('.motion-workbench').boundingBox();
      const scene=await page.locator('.hero-cell').boundingBox();
      const expected=width<=900 ? scene.width : Math.min(scene.width*.96, 1100*.63);
      assert.ok(Math.abs(size.width-expected)<1 && size.height>=196, 'Canvas fills the simulation column at '+width);
      assert.ok(size.x>=panel.x && size.x+size.width<=panel.x+panel.width+1, 'Canvas contained at '+width);
      if (width>900) {
        const code=await page.locator('.trace-lines').boundingBox();
        assert.ok(code.width>=300 && code.x+code.width<=size.x+1, 'Python stays beside the simulation');
      }
      for (const button of ['.hero .factory-scene .scene-play']) {
        const control=page.locator(button);
        // Reduced motion intentionally hides the pause control; the landing suite
        // checks its 44px target in the default motion mode.
        if (await control.isVisible()) {
          const box=await control.boundingBox();assert.ok(box.width>=44&&box.height>=44,'44px touch target');
        }
      }
      assert.ok(await page.locator('#platform .cx-demo').evaluate(el=>el.scrollWidth <= el.clientWidth + 1));
      if(width===390) {
        await page.screenshot({path:path.join(artifacts,'factory-mobile.png')});
        await page.locator('#platform .cx-demo').screenshot({path:path.join(artifacts,'steps-mobile.png')});
      }
      if(width===901)await page.screenshot({path:path.join(artifacts,'factory-tablet.png')});
    }
    await page.setViewportSize({width:1440,height:900});
    await page.locator('.hero-primary').click();
    const workflow = page.locator('#platform .cx-demo');
    const height = await workflow.evaluate(el=>el.offsetHeight);
    for (const step of ['task','policy','review','execute','verify','log']) {
      await page.locator('#tab-' + step).click();
      assert.equal(await workflow.locator('[data-stage]:visible').getAttribute('data-stage'),step);
      assert.ok(await workflow.locator('.assembly-code').isVisible());
      assert.equal(await workflow.evaluate(el=>el.offsetHeight),height);
    }
    await workflow.screenshot({path:path.join(artifacts,'workflow.png')});
    // Isolate behavior checks from Playwright's screenshot/viewport emulation state.
    await page.reload();
    await page.locator('.hero .factory-scene').scrollIntoViewIfNeeded();
    await page.waitForSelector('.hero [data-render="ready"]');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForFunction(()=>document.querySelector('.hero [data-factory-scene]').factorySnapshot().elapsed>200);
    await page.locator('.hero .factory-scene .scene-play').click();
    const paused=await snapshot(page);await delay(180);
    assert.equal((await snapshot(page)).elapsed,paused.elapsed);assert.equal(paused.running,false);
    assert.equal(await page.locator('.hero .factory-scene .scene-play').getAttribute('aria-label'),'Play workcell animation');
    await page.locator('.hero .factory-canvas').focus();await page.keyboard.press('ArrowLeft');
    assert.notEqual((await snapshot(page)).azimuth,paused.azimuth);
    await page.keyboard.press('Home');assert.equal((await snapshot(page)).azimuth,paused.azimuth);
    const box=await page.locator('.hero .factory-canvas').boundingBox();
    await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
    await page.mouse.move(box.x+box.width/2+45,box.y+box.height/2+20,{steps:5});await page.mouse.up();
    assert.notEqual((await snapshot(page)).azimuth,paused.azimuth);
    await page.locator('.hero .factory-canvas').focus();await page.keyboard.press('Home');assert.equal((await snapshot(page)).azimuth,paused.azimuth);
    await page.locator('.hero .factory-scene .scene-play').click();
    await page.waitForFunction(()=>document.querySelector('.hero [data-factory-scene]').factorySnapshot().running);
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>!document.querySelector('.hero [data-factory-scene]').factorySnapshot().running);
    const offscreen=await snapshot(page);await delay(180);assert.equal((await snapshot(page)).elapsed,offscreen.elapsed);
    await page.locator('.hero .factory-scene').scrollIntoViewIfNeeded();
    await page.waitForFunction(()=>document.querySelector('.hero [data-factory-scene]').factorySnapshot().running);
    await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});
    assert.equal((await snapshot(page)).running,false);
    await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});
    await page.emulateMedia({media:'print'});
    await page.waitForFunction(()=>!document.querySelector('.hero [data-factory-scene]').factorySnapshot().running);
    assert.equal((await snapshot(page)).running,false);
    assert.equal(await page.locator('.hero .factory-fallback').evaluate(el=>getComputedStyle(el).visibility),'visible');
    await page.emulateMedia({media:'screen',reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.hero .factory-scene .scene-play').disabled);
    assert.equal((await snapshot(page)).elapsed,0);
    assert.equal((await snapshot(page)).phase,'sweep');
    // A real GPU context-loss/restoration cycle, not just a synthetic DOM event.
    await page.evaluate(()=>{window.__loseContext=document.querySelector('.hero .factory-canvas').getContext('webgl2').getExtension('WEBGL_lose_context');window.__loseContext.loseContext();});
    await page.waitForSelector('.hero [data-render="fallback"]');
    assert.equal(await page.locator('.hero .factory-fallback').evaluate(el=>getComputedStyle(el).visibility),'visible');
    assert.equal(await page.locator('.hero .factory-scene .scene-play').isDisabled(),true);
    await delay(250);await page.evaluate(()=>window.__loseContext.restoreContext());
    await page.waitForSelector('.hero [data-render="ready"]');
    await page.locator('.hero .factory-viewport').screenshot({path:path.join(artifacts,'factory-restored.png')});
    assert.ok((await snapshot(page)).triangles>20000);
    // Menu, motion study, brief dialog, and pitch remain independent of the new renderer.
    assert.ok(await page.locator('#applications figure.skill-study svg[aria-hidden="true"]').isVisible());
    assert.ok(await page.locator('#applications figure.skill-study figcaption').isVisible());
    assert.equal(await page.locator('#applications canvas, #applications details').count(),0);
    await page.locator('[data-open-brief]').first().click();assert.equal(await page.locator('dialog').evaluate(el=>el.open),true);
    await page.keyboard.press('Escape');assert.equal(await page.locator('dialog').evaluate(el=>el.open),false);
    await page.goto(url+'/pitch/');assert.equal(await page.locator('.pitch-page .factory-scene').count()>0,true);
    await page.keyboard.press('ArrowRight');assert.ok((await page.locator('.slide:not([hidden])').count())>=1);
    await context.close();

    for (const mode of ['no-js','no-webgl','module-failure']) {
      const fallbackContext=await browser.newContext({viewport:{width:390,height:1000},javaScriptEnabled:mode!=='no-js'});
      if(mode==='no-webgl')await fallbackContext.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:original.call(this,type,...args);};});
      if(mode==='module-failure')await fallbackContext.route('**/factory-3d.js*',route=>route.abort());
      const fallback=await fallbackContext.newPage();await fallback.goto(url);
      await fallback.locator('.hero .factory-scene').scrollIntoViewIfNeeded();
      assert.equal(await fallback.locator('.hero-cell').getAttribute('data-render'),'fallback');
      assert.equal(await fallback.locator('.hero .factory-fallback').evaluate(el=>el.complete&&el.naturalWidth>0),true);
      assert.equal(await fallback.locator('.hero .factory-canvas').evaluate(el=>getComputedStyle(el).visibility),'hidden');
      const play=fallback.locator('.hero .factory-scene .scene-play');
      const pixels=fallback.locator('.hero-cell[data-render="fallback"] canvas.duet-pixels');
      if(mode==='no-js') {
        assert.equal(await play.isDisabled(),true);
      } else {
        await pixels.waitFor({state:'visible', timeout:8000});
        assert.ok(await play.isVisible() && await play.isEnabled(),mode);
        const first=await pixels.evaluate(canvas=>canvas.toDataURL());
        await fallback.waitForFunction(frame=>document.querySelector('.hero canvas.duet-pixels').toDataURL()!==frame,
          first,{polling:100,timeout:4000});
      }
      await fallback.screenshot({path:path.join(artifacts,`factory-${mode}.png`)});
      if(mode!=='no-js') {
        await fallback.emulateMedia({reducedMotion:'reduce'});
        await fallback.locator('.hero .factory-scene .scene-play:disabled').waitFor({state:'attached',timeout:4000});
        await pixels.waitFor({state:'hidden',timeout:4000});
        assert.ok(await fallback.locator('.hero .factory-fallback').isVisible(),mode);
      }
      await fallbackContext.close();
    }
    const mobileContext=await browser.newContext({viewport:{width:390,height:1000},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'no-preference'});
    const mobile=await mobileContext.newPage();mobile.on('pageerror',error=>errors.push(error.message));
    await mobile.goto(url);await mobile.waitForSelector('.hero-cell[data-render="ready"]');
    // Both arms should sweep into crossed paths without scrolling.
    await mobile.waitForFunction(()=>{
      const {phase,elapsed}=document.querySelector('.hero-cell').factorySnapshot();
      return phase==='cross' && elapsed>1000;
    },null,{timeout:15000});
    console.log('Mobile rendering:',await mobile.locator('.hero-cell').evaluate(el=>el.factorySnapshot()));await mobileContext.close();
    assert.deepEqual(errors,[],'No uncaught page exceptions');
    assert.ok(requests.every(request=>request.startsWith(url)),'No remote runtime dependencies');
    console.log('PASS: responsive rendering, controls, pause/resume, reduced motion, offscreen/visibility/print suspension, GPU restoration, no-JS/no-WebGL/module-failure fallback, motion study, pitch, and mobile animation.');
    console.log('Artifacts:',artifacts);
  } catch(error) {
    console.error('Page exceptions:',errors);
    for(const context of browser.contexts())for(const page of context.pages()) {
      console.error('Failure state:',await page.evaluate(()=>({url:location.href,hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,scene:document.querySelector('[data-factory-scene]')?.factorySnapshot?.()})).catch(()=>null));
      await page.screenshot({path:path.join(artifacts,'failure.png')}).catch(()=>{});
    }
    throw error;
  } finally {await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
