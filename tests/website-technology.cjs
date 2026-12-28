/* Technology page: visual sections, copy control, responsive layout, and no-JS safety. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-technology-tests'));
fs.mkdirSync(artifacts, { recursive: true });
const mime = {'.webp':'image/webp','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
const server = http.createServer((request, response) => {
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); }
  catch { response.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && !path.extname(file)) file += '.html';
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const pageUrl = new URL('/technology', url).href;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl2'));
    const requests = [];
    page.on('request', request => requests.push(new URL(request.url()).pathname));
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (!webgl && message.text() === 'THREE.WebGLRenderer: Error creating WebGL context.') return;
      if (message.type() === 'error') errors.push('console: ' + message.text());
    });
    page.setDefaultTimeout(10000);
    // Keep the user's clipboard intact and inspect the actual text passed to Copy.
    await page.addInitScript(() => {
      Object.defineProperty(document, 'execCommand', {value: () => false});
      Object.defineProperty(navigator, 'clipboard', {value: {writeText: async text => { window.copiedText = text; }}});
    });
    await page.route('**/api/contact*', route => {
      errors.push('Unexpected contact request');
      return route.abort();
    });
    await page.goto(pageUrl);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('main h1').count(), 1);
    const view = page.locator('#runtime #example-view');
    const sketch = page.locator('#sketch');
    assert.equal(await page.locator('#pipeline + #sketch + #benchmark').count(), 1);
    assert.equal(await sketch.locator('#sketch-title').count(), 1);
    for (const selector of ['.factory-canvas', '.scene-play']) {
      assert.equal(await page.locator(selector).count(), 2);
      assert.equal(await view.locator('.skill-art ' + selector).count(), 1);
      assert.equal(await sketch.locator('.sketch-scene ' + selector).count(), 1);
    }
    assert.equal(await view.locator('.policy-file').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(16, 17, 23)');
    const blocks = page.locator('.software-blocks a');
    assert.deepEqual(await blocks.evaluateAll(items => items.map(a => a.hash)), ['#runtime', '#boundary', '#deploy']);
    for (const block of await blocks.all()) {
      assert.ok(await block.locator('img').evaluate(img => img.complete && img.naturalWidth > 0));
    }
    assert.match(await page.locator('#architecture').innerText(), /across brands.*entirely on premises/i);
    assert.doesNotMatch(await page.locator('main').textContent(), /assembly|scann|housing|insert|gauge|kitting/i);
    for (const id of ['runtime','architecture','training','foundation','pipeline','boundary','sketch','benchmark','deploy','faq']) {
      assert.equal(await page.locator('#' + id).count(), 1, 'Expected one #' + id);
    }
    const nav = page.locator('#main-nav a[href="/technology"]');
    assert.equal(await nav.getAttribute('aria-current'), 'page');
    // Each example must show its own program and copy the active selection.
    const active = page.locator('[data-example][aria-pressed="true"]');
    const code = page.locator('#policy-code');
    assert.equal(await active.getAttribute('data-example'), 'mirror');
    assert.equal(await page.locator('[data-example]').count(), 3);
    const programs = new Set();
    const fault = page.locator('#runtime [data-fault]');
    const outcome = page.locator('#runtime [data-outcome]');
    const renderState = webgl ? 'ready' : 'fallback';
    await view.scrollIntoViewIfNeeded();
    await page.waitForSelector('#example-view[data-render="' + renderState + '"]');
    assert.ok(!requests.includes('/sketch-3d.js'), 'Defer the sketch while using the runtime');
    if (webgl) await page.waitForFunction(() => {
      const canvas = document.querySelector('#example-view[data-render="ready"] .factory-canvas');
      return canvas && getComputedStyle(canvas).opacity === '1';
    });
    async function checkBranch(task, hold) {
      assert.equal(await view.getAttribute('data-task'), task);
      assert.equal(await fault.getAttribute('aria-pressed'), String(hold));
      const highlighted = await code.evaluate(el => ['pass', 'hold'].filter(branch => {
        const mark = el.querySelector('[data-' + branch + ']');
        return getComputedStyle(mark).backgroundColor !== 'rgba(0, 0, 0, 0)';
      }));
      assert.deepEqual(highlighted, [hold ? 'hold' : 'pass']);
      if (webgl) {
        await page.waitForSelector('#example-view[data-phase="' + (hold ? 'hold' : task) + '"] .factory-canvas');
        assert.equal(await view.locator('.scene-play').isDisabled(), hold);
        if (hold) assert.equal(await view.evaluate(el => el.factorySnapshot().running), false);
      } else {
        const image = view.locator('.skill-art img:visible');
        assert.ok(await image.evaluate(async (img, key) => {
          await img.decode();
          return img.classList.contains(key);
        }, task));
      }
    }
    for (const task of ['path', 'transfer', 'mirror']) {
      await page.locator('[data-example="' + task + '"]').click();
      assert.equal(await active.getAttribute('data-example'), task);
      assert.equal((await page.locator('#example-file').innerText()).trim(), task + '.py');
      const text = (await code.innerText()).trim();
      assert.ok(text.length > 0);
      programs.add(text);
      await checkBranch(task, false);
      const initial = await outcome.innerText();
      await fault.click();
      await checkBranch(task, true);
      assert.notEqual(await outcome.innerText(), initial);
      await fault.click();
      await checkBranch(task, false);
      assert.equal(await outcome.innerText(), initial);
      await page.locator('[data-copy-code]').click();
      assert.equal((await page.evaluate(() => window.copiedText)).trim(), text);
    }
    assert.equal(programs.size, 3);
    if (webgl) {
      const play = view.locator('.scene-play');
      await play.click();
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      await play.click();
      assert.equal(await play.getAttribute('aria-pressed'), 'true');
    }
    async function checkStaticSketch(section) {
      const preview = section.locator('img.factory-fallback');
      await preview.scrollIntoViewIfNeeded();
      assert.ok(await preview.isVisible());
      await preview.evaluate(img => img.decode());
      assert.equal(await section.locator('button:visible, .sketch-pad:visible, canvas:visible, .sketch-invite:visible').count(), 0);
    }

    // The drawing and its simulation use the same path, independent of the Python example.
    await sketch.scrollIntoViewIfNeeded();
    await page.waitForSelector('#sketch[data-render="' + renderState + '"]');
    assert.equal(requests.filter(path => path === '/assets/yam-v1.bin').length, 1, 'Share the robot model');
    if (webgl) {
      const play = sketch.locator('.scene-play');
      await play.click();
      assert.equal(await sketch.evaluate(el => el.factorySnapshot().paused), true);
      assert.equal(await view.evaluate(el => el.factorySnapshot().paused), false);
      await play.click();
      const line = sketch.locator('.sketch-line');
      const paths = new Set();
      assert.equal(await sketch.locator('button[data-pattern]').count(), 3);
      for (const pattern of ['rosette', 'wave', 'spiral']) {
        if (pattern !== 'rosette') await sketch.locator('button[data-pattern="' + pattern + '"]').click();
        assert.equal(await sketch.getAttribute('data-pattern'), pattern);
        assert.equal(await sketch.locator('button[data-pattern][aria-pressed="true"]').getAttribute('data-pattern'), pattern);
        const d = await line.getAttribute('d');
        assert.ok(d && !paths.has(d), 'Distinct path for ' + pattern);
        paths.add(d);
      }
      const pad = sketch.locator('.sketch-pad');
      await pad.scrollIntoViewIfNeeded();
      const {x, y, width, height} = await pad.boundingBox();
      await page.mouse.move(x + width * .25, y + height * .35);
      await page.mouse.down();
      await page.mouse.move(x + width * .75, y + height * .65, {steps: 12});
      await page.mouse.up();
      assert.equal(await sketch.getAttribute('data-pattern'), 'custom');
      const stroke = await line.getAttribute('d');
      assert.ok(stroke && !paths.has(stroke));
      await page.waitForSelector('#sketch[data-phase="trace"]');
      await sketch.locator('[data-clear]').click();
      assert.equal(await sketch.getAttribute('data-pattern'), 'empty');
      assert.equal(await line.getAttribute('d'), '');
      assert.ok(await pad.locator('text').isVisible());
      assert.ok(await play.isDisabled());
      await sketch.locator('button[data-pattern="rosette"]').click();
      assert.ok(await play.isEnabled());
    } else {
      await checkStaticSketch(sketch);
    }

    const benchmark = page.locator('#benchmark');
    assert.match(await benchmark.innerText(), /4\.3×/);
    assert.match(await benchmark.innerText(), /simulat/i);
    const replay = benchmark.locator('[data-replay]');
    const bars = benchmark.locator('.speed-scale i');
    const speedRatio = () => bars.evaluateAll(([baseline, policy]) =>
      policy.getBoundingClientRect().width / baseline.getBoundingClientRect().width);
    await replay.click();
    assert.equal(await bars.evaluateAll(nodes => nodes.filter(bar => bar.getAnimations().length).length), 2);
    await bars.evaluateAll(nodes => Promise.all(nodes.flatMap(bar =>
      bar.getAnimations().map(anim => anim.finished))));
    assert.ok(Math.abs((await speedRatio()) - 4.3) < .02, 'Speed bars must share a linear scale');
    const ring = await page.locator('.score svg').boundingBox();
    assert.ok(ring.width >= 90 && Math.abs(ring.width - ring.height) < 1, 'Score ring is square');

    const faq = page.locator('#faq details').first();
    const open = await faq.evaluate(el => el.open);
    await faq.locator('summary').click();
    assert.equal(await faq.evaluate(el => el.open), !open);
    await page.locator('.site-footer [data-open-brief]').click();
    assert.ok(await page.locator('#deployment-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#brief-dialog').isHidden());

    await page.evaluate(() => scrollTo({top:0, behavior:'instant'}));
    for (const width of [1440,1200,1024,941,940,820,700,390,320]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
      if (width === 1440 || width === 390) {
        await page.screenshot({path:path.join(artifacts, 'technology-' + width + '.png'), fullPage:true});
      }
    }
    await page.locator('.menu-toggle').click();
    assert.ok(await nav.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await nav.isHidden());

    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await sketch.scrollIntoViewIfNeeded();
    await page.waitForSelector('#sketch[data-render="' + renderState + '"]');
    if (webgl) {
      await sketch.locator('button[data-pattern="wave"]').click();
      assert.equal(await sketch.getAttribute('data-pattern'), 'wave');
      assert.ok(await sketch.locator('.scene-play').isDisabled());
      assert.equal(await sketch.evaluate(el => el.factorySnapshot().elapsed), 0);
    }
    await benchmark.scrollIntoViewIfNeeded();
    assert.ok(await benchmark.isVisible());
    assert.equal(await benchmark.evaluate(el => el.getAnimations({subtree:true})
      .filter(anim => anim.playState === 'running' && anim.effect.getTiming().duration > 1).length), 0);
    assert.ok(await replay.isHidden());
    assert.ok(Math.abs((await speedRatio()) - 4.3) < .02);
    await page.locator('[data-example="path"]').click();
    assert.equal(await active.getAttribute('data-example'), 'path');
    await view.scrollIntoViewIfNeeded();
    await page.waitForSelector('#example-view[data-render="' + renderState + '"]');
    assert.ok(await view.locator('.scene-play').isDisabled());

    const fallback = await browser.newPage({viewport:{width:390,height:900}, javaScriptEnabled:false});
    await fallback.goto(pageUrl);
    assert.ok(await fallback.locator('#main-nav a[href="/technology"]').isVisible());
    assert.ok(await fallback.locator('[data-replay]').isHidden());
    assert.ok(await fallback.locator('.score-arc').isVisible());
    assert.ok(await fallback.locator('.skill-art img.mirror:visible').evaluate(img => img.naturalWidth > 0));
    assert.equal((await fallback.locator('#example-file').innerText()).trim(), 'mirror.py');
    assert.ok((await fallback.locator('#policy-code').innerText()).trim().length > 0);
    assert.ok(await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await checkStaticSketch(fallback.locator('#sketch'));
    await fallback.close();
    assert.deepEqual(errors, [], 'No uncaught errors or contact submissions');
    console.log('PASS: technology sections, Python examples and copy, fault handling, interactive sketch, shared robot model, benchmark, FAQ, deployment dialog, mobile navigation, responsive widths, reduced motion and static fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
