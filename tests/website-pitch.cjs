/* Pitch deck navigation, slide fit, and responsive checks.
 * PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chrome \
 * node tests/website-pitch.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-pitch-tests'));
fs.mkdirSync(artifacts, { recursive: true });
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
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
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [], requests = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    page.on('request', request => requests.push(request.url()));
    await page.goto(url + 'pitch/');
    await page.waitForSelector('[data-render="ready"]', {timeout:30000});
    assert.equal(await page.locator('.slide').count(), 11);
    assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '01 / 11');
    assert.equal((await page.locator('.deck-title').textContent()).trim(), 'The vision');
    assert.equal(await page.locator('.deck-overview a').count(), 11);
    await page.screenshot({path:path.join(artifacts,'vision.png')});

    // Keyboard navigation through all 11 slides.
    for (let index = 1; index < 11; index++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(80);
      assert.equal((await page.locator('.deck-counter').textContent()).trim(), String(index + 1).padStart(2, '0') + ' / 11');
      assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
      const slide = page.locator('.slide:not([hidden])');
      const fit = await slide.evaluate(el => ({scroll:el.scrollHeight, client:el.clientHeight, overflow:el.scrollHeight - el.clientHeight}));
      assert.ok(fit.overflow <= 4, `Slide ${index + 1} overflows by ${fit.overflow}px`);
      await slide.screenshot({path:path.join(artifacts, `slide-${index + 1}.png`)});
    }
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '11 / 11');
    assert.equal((await page.locator('.deck-title').textContent()).trim(), 'Build with us');
    await page.keyboard.press('Home');
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '01 / 11');

    // Overview, notes, and 3D controls.
    await page.locator('.overview-toggle').click();
    assert.equal(await page.locator('#deck-overview').isVisible(), true);
    await page.locator('#deck-overview a[data-go="5"]').click();
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '06 / 11');
    assert.equal(await page.locator('#deck-overview').isVisible(), false);
    await page.locator('.notes-toggle').click();
    assert.ok((await page.locator('#notes-content').innerText()).length > 20);
    await page.locator('.notes-toggle').click();
    const play = page.locator('.slide:not([hidden]) .scene-play');
    // Return to the vision slide before checking the 3D control.
    await page.keyboard.press('Home');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.slide:not([hidden]) .scene-play').isDisabled(), false);

    // Responsive widths.
    for (const width of [1440,1280,1100,900,820,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(url + 'pitch/#problem');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
    await page.screenshot({path:path.join(artifacts,'mobile-problem.png')});

    assert.deepEqual(errors, [], 'No uncaught page exceptions');
    assert.ok(requests.every(request => request.startsWith(url)), 'No remote runtime dependencies');
    console.log('PASS: 11-slide navigation, slide fit at 1440×900, overview, notes, 3D control, responsive widths, mobile slide, and no remote runtime dependencies.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
