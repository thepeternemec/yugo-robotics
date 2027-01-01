/* Mobile job animations and constrained-browser fallbacks.
 * PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chrome \
 * node tests/website-constrained.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const mime = {'.webp':'image/webp','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server = http.createServer((request, response) => {
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); }
  catch { response.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (file === path.join(root, 'technology')) file += '.html';
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  const send = () => fs.createReadStream(file).pipe(response);
  if (file.endsWith('precision-duet.webp') && request.headers.referer?.includes('slow-poster')) setTimeout(send,2600);
  else send();
});

const scenarios = [
  {name:'Mobile touch', jobsOnly:true},
  {name:'Twitter on iPhone', checkControls:true, userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Twitter for iPhone'},
  {name:'Android X WebView', userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel 8; wv) AppleWebKit/537.36 Mobile Safari/537.36'},
  {name:'Save-Data', connection:{saveData:true, effectiveType:'4g'}},
  {name:'3G', connection:{effectiveType:'3g'}},
  {name:'2G', connection:{saveData:false, effectiveType:'2g'}},
  {name:'WebGL unavailable', noWebGL:true},
  {name:'Reduced motion without WebGL', noWebGL:true, reducedMotion:'reduce'}
];

// Compare the rendered frames in the browser so large image strings stay local.
async function checkMotion(pixels, expected, message) {
  const changed = await pixels.evaluate(async (canvas, expected) => {
    const first = canvas.toDataURL();
    const deadline = performance.now() + (expected ? 4000 : 450);
    do {
      await new Promise(resolve => setTimeout(resolve, 80));
      if (canvas.toDataURL() !== first) return true;
    } while (performance.now() < deadline);
    return false;
  }, expected);
  assert.equal(changed, expected, message);
}

async function checkJobs(page, {name, jobsOnly, userAgent, checkControls, reducedMotion}, pitch = false) {
  const scene = name + (pitch ? ' pitch' : ' landing');
  // Keep the original element so replacing it between shots fails the test.
  const canvas = await page.locator('canvas.job-motion').elementHandle();
  const playback = page.locator('.job-playback');
  const cycle = pitch && checkControls;
  await page.locator('.job-picker').evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  const jobs = jobsOnly || userAgent || pitch ? ['weld', 'paint', 'assemble'] : ['paint'];
  for (const job of jobs) {
    const choice = page.getByRole('radio', {name:new RegExp('^' + job, 'i')});
    // Let the first 5.3 s pitch demonstration finish before taking control.
    if (!cycle || job === 'assemble') await choice.tap();
    if (reducedMotion === 'reduce') {
      assert.ok(await choice.isChecked(), scene);
      const photo = page.locator(`.job-frame[data-job="${job}"] img`);
      await photo.waitFor({state:'visible'});
      await photo.evaluate(img => img.decode());
      assert.ok(await canvas.isHidden() && await playback.isHidden(), scene);
      continue;
    }
    await page.locator(`canvas.job-motion[data-job="${job}"]`).waitFor({state:'visible', timeout:12000});
    assert.ok(await choice.isChecked(), scene + ' ' + job);
    assert.equal(await page.locator('.job-photos canvas').count(), 1, scene);
    assert.ok(await canvas.evaluate(el => el.isConnected && !!el.getContext('2d')), scene + ' should reuse its Canvas2D element');
    await checkMotion(canvas, true, scene + ' should animate ' + job);
  }
  if (cycle) {
    // Focus itself suppresses cycling. A manual selection must outlast the next cycle.
    await page.locator('.job-picker input:checked').blur();
    await page.waitForTimeout(5700);
    assert.equal(await page.locator('.job-picker input:checked').inputValue(), 'assemble', scene);
    assert.equal(await canvas.getAttribute('data-job'), 'assemble', scene);
    await checkMotion(canvas, true, scene + ' should keep animating the chosen job');
  }
  if (checkControls) {
    const toggle = page.locator('.job-photos button.job-code');
    const editor = page.locator('.job-copy .job-editor');
    const checkSettings = async (speed, angle) => {
      assert.ok(await editor.isVisible(), scene);
      for (const type of ['number', 'range']) {
        const values = await editor.locator('input[type="' + type + '"]').evaluateAll(inputs => inputs.map(i => i.valueAsNumber));
        assert.deepEqual(values, [speed, angle], scene + ' ' + type);
      }
    };
    await toggle.tap();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true', scene);
    await checkSettings(1, 0);
    await editor.locator('input[type="number"]').first().fill('1.5');
    await editor.locator('input[type="range"]').nth(1).fill('12');
    await checkSettings(1.5, 12);
    await checkMotion(canvas, true, scene + ' should animate while editing');
    await page.getByRole('radio', {name:/^paint/i}).tap();
    await page.locator('canvas.job-motion[data-job="paint"]').waitFor({state:'visible'});
    await checkSettings(1, 0);
    await page.getByRole('radio', {name:/^assemble/i}).tap();
    await page.locator('canvas.job-motion[data-job="assemble"]').waitFor({state:'visible'});
    await checkSettings(1.5, 12);
    await editor.locator('[data-reset-job]').tap();
    await checkSettings(1, 0);
    await editor.locator('[data-close-job]').tap();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false', scene);
    assert.ok(await editor.isHidden(), scene);
    await playback.tap();
    await checkMotion(canvas, false, scene + ' should pause');
    await playback.tap();
    await checkMotion(canvas, true, scene + ' should resume');
  }
}

async function checkScenario(browser, url, scenario) {
  const {name, userAgent, connection, noWebGL, jobsOnly, reducedMotion='no-preference'} = scenario;
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, userAgent, reducedMotion});
  page.setDefaultTimeout(8000);
  const errors = [], downloads = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => {
    const file = new URL(request.url()).pathname;
    if (/\/job-(?:motion|studio|weld|field|paint|assemble)\.js$/i.test(file)) downloads.push(file);
    if (!jobsOnly && (/\/(?:three[^/]*|factory-3d|duet|recovery-3d)\.js$/i.test(file) || file.endsWith('/yam-v1.bin'))) downloads.push(file);
  });
  await page.addInitScript(({connection, noWebGL}) => {
    if (connection) Object.defineProperty(navigator, 'connection', {value:connection});
    if (noWebGL) {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return /webgl/i.test(type) ? null : original.call(this, type, ...args);
      };
    }
  }, {connection, noWebGL});
  await page.goto(url, {waitUntil:'domcontentloaded', timeout:30000});
  if (jobsOnly) await checkJobs(page, scenario);
  else await checkFallback(page, scenario);
  if (jobsOnly || userAgent || reducedMotion === 'reduce') {
    await page.goto(new URL('/pitch/#solution', url).href, {waitUntil:'domcontentloaded', timeout:30000});
    await checkJobs(page, scenario, true);
  }
  assert.deepEqual(downloads, [], name + ' should skip 3D modules' + (jobsOnly ? ' for jobs' : ''));
  assert.deepEqual(errors, [], name + ' should have no errors');
  await page.close();
}

async function checkFallback(page, scenario) {
  const {name, reducedMotion, checkControls} = scenario;
  const hero = page.locator('.hero-cell[data-render="fallback"]');
  const poster = hero.locator('.factory-fallback');
  const pixels = hero.locator('canvas.duet-pixels');
  const play = hero.locator('.scene-play');
  await poster.waitFor({state:'visible'});
  await poster.evaluate(img => img.decode());
  assert.match(await poster.getAttribute('src'), /^\/assets\/precision-duet\.webp(?:\?|$)/);
  assert.ok(await page.locator('h1').isVisible(), name);
  await page.evaluate(() => {
    for (const type of ['pagehide', 'pageshow']) window.dispatchEvent(new PageTransitionEvent(type, {persisted:true}));
  });

  const menu = page.locator('.menu-toggle');
  await menu.tap();
  assert.ok(await page.locator('#main-nav a[href="/technology"]').isVisible(), name);
  await menu.tap();
  await hero.scrollIntoViewIfNeeded();
  assert.ok(await hero.locator('.factory-canvas').isHidden(), name);
  if (reducedMotion === 'reduce') {
    assert.ok(await poster.isVisible(), name);
    assert.ok(await pixels.isHidden(), name);
    assert.ok(await play.isDisabled(), name);
  } else {
    await pixels.waitFor({state:'visible'});
    assert.ok(await play.isVisible() && await play.isEnabled(), name);
    await checkMotion(pixels, true, name + ' should animate');
    if (checkControls) {
      await play.tap();
      await checkMotion(pixels, false, name + ' should pause');
      await play.tap();
      await checkMotion(pixels, true, name + ' should resume');
      await page.evaluate(() => scrollTo({top:innerHeight*.45,behavior:'instant'}));
      await page.waitForSelector('.hero-cell.has-pixels[data-phase="parked"]');
      await checkMotion(pixels, false, name + ' should hold the settled arms');
      await page.evaluate(() => scrollTo({top:0,behavior:'instant'}));
      await checkMotion(pixels, true, name + ' should start the return pass');
    }
  }
  await checkJobs(page, scenario);

  assert.equal(await page.locator('#skill-grid').count(),0);
  const demo = page.locator('a[href="/technology#skill-grid"]');
  await demo.scrollIntoViewIfNeeded();
  if (checkControls) {
    assert.ok(await hero.evaluate(el => el.getBoundingClientRect().bottom <= 0), name);
    // Let the browser deliver the exit observation before comparing frames.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await checkMotion(pixels, false, name + ' should stop offscreen');
    await hero.scrollIntoViewIfNeeded();
    await checkMotion(pixels, true, name + ' should restart on return');
  }
  if (!checkControls && reducedMotion !== 'reduce') return;
  await demo.tap();
  const grid = page.locator('#skill-grid');
  const canvas = grid.locator('canvas[data-grid]');
  await canvas.scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.ok(await canvas.isVisible(), name);
  assert.equal(await grid.locator('button[data-rule]:visible').count(), 3, name);
  if (reducedMotion === 'reduce') {
    assert.ok(await grid.locator('button[data-grid-play]').isHidden(), name);
    await checkMotion(canvas, false, name + ' should keep the grid still');
  }
  if (checkControls) {
    const playGrid = grid.locator('button[data-grid-play]');
    const arm = grid.locator('[data-part-view] canvas');
    await arm.scrollIntoViewIfNeeded();
    await checkMotion(arm, true, name + ' should move the arm with the grid');
    await playGrid.tap();
    await checkMotion(canvas, false, name + ' should pause the grid');
    const hasTwoRoutes = await canvas.evaluate(el => {
      const pixels = el.getContext('2d').getImageData(0,0,el.width,el.height).data;
      let packing = false, inspection = false;
      for (let i=0; i<pixels.length; i+=4) {
        if (pixels[i+3] < 60) continue;
        packing ||= pixels[i+2] > pixels[i+1]+50;
        inspection ||= pixels[i+1] > pixels[i+2]+12;
        if (packing && inspection) return true;
      }
      return false;
    });
    assert.ok(hasTwoRoutes, name + ' should distinguish packing and inspection');
    await playGrid.tap();
    await arm.scrollIntoViewIfNeeded();
    await checkMotion(arm, true, name + ' should resume the arm with the grid');
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = process.env.WK ? await webkit.launch() : await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  try {
    for (const scenario of scenarios) await checkScenario(browser, url, scenario);
    if (!process.env.SITE_URL) await checkScenario(browser, url + '?slow-poster', {name:'Slow poster', connection:{}});
    console.log('PASS: mobile Weld, Paint and Assemble pixels, pitch cycling, controls, offscreen suspension, reduced motion, navigation and skill grid playback.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
