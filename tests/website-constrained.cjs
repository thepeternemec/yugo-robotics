/* Homepage fallbacks in constrained browsers.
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
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  const send = () => fs.createReadStream(file).pipe(response);
  if (file.endsWith('arm-duet.webp') && request.headers.referer?.includes('slow-poster')) setTimeout(send,2600);
  else send();
});

const scenarios = [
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

async function checkFallback(browser, url, {name, userAgent, connection, noWebGL, checkControls, reducedMotion='no-preference'}) {
  const page = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, userAgent, reducedMotion});
  page.setDefaultTimeout(8000);
  const errors = [], downloads = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => {
    const file = new URL(request.url()).pathname;
    if (/\/(?:three[^/]*|factory-3d|duet|job-motion|recovery-3d)\.js$/i.test(file) || file.endsWith('/yam-v1.bin')) downloads.push(file);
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
  const hero = page.locator('.hero-cell[data-render="fallback"]');
  const poster = hero.locator('.factory-fallback');
  const pixels = hero.locator('canvas.duet-pixels');
  const play = hero.locator('.scene-play');
  await poster.waitFor({state:'visible'});
  await poster.evaluate(img => img.decode());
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
    }
  }
  const paint = page.getByRole('radio', {name:'Paint a body panel'});
  await paint.evaluate(el => el.scrollIntoView({block:'center', behavior:'instant'}));
  await paint.tap();
  assert.ok(await paint.isChecked(), name);
  const photo = page.locator('.job-frame[data-job="paint"] img');
  await photo.waitFor({state:'visible'});
  await photo.evaluate(img => img.decode());

  // Exercise the last lazy scene, then let its intersection observer run.
  await page.locator('#recovery').scrollIntoViewIfNeeded();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('#recovery[data-render="fallback"] .recovery-fallback dd:visible').count(), 3, name);
  if (checkControls) {
    assert.ok(await hero.evaluate(el => el.getBoundingClientRect().bottom <= 0), name);
    await checkMotion(pixels, false, name + ' should stop offscreen');
    await hero.scrollIntoViewIfNeeded();
    await checkMotion(pixels, true, name + ' should restart on return');
  }
  assert.deepEqual(downloads, [], name + ' should skip 3D modules');
  assert.deepEqual(errors, [], name + ' should have no errors');
  await page.close();
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = process.env.WK ? await webkit.launch() : await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  try {
    for (const scenario of scenarios) await checkFallback(browser, url, scenario);
    if (!process.env.SITE_URL) await checkFallback(browser, url + '?slow-poster', {name:'Slow poster', connection:{}});
    console.log('PASS: pixel animation, controls, offscreen suspension, reduced-motion poster, navigation, Paint and recovery without 3D downloads.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
