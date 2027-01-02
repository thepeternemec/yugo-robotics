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
    const architecture = page.locator('#architecture');
    const duet = architecture.locator('[data-precision][data-factory-scene]');
    const renderState = webgl ? 'ready' : 'fallback';
    await page.waitForSelector('#architecture [data-precision][data-render="' + renderState + '"]', {timeout:30000});
    const signal = architecture.locator('.studio-signal');
    await signal.waitFor({state:'visible'});
    assert.ok(await signal.evaluate(el => {
      const layer = getComputedStyle(el), art = getComputedStyle(el, '::before');
      return layer.pointerEvents === 'none' && art.pointerEvents === 'none' &&
        art.content !== 'none' && art.display !== 'none' && art.visibility === 'visible' &&
        Number(layer.opacity) > 0 && Number(art.opacity) > 0 && art.backgroundImage.includes('/assets/tool-traces.svg');
    }), 'Technology hero traces are visible and let pointer input reach the robot controls');
    assert.equal(await page.locator('#pipeline .motion-field path').count(), 0, 'Keep generated hero paths out of the pipeline');
    if (webgl) {
      const numbers = architecture.locator('input[type="number"]');
      const ranges = architecture.locator('input[type="range"]');
      const values = inputs => inputs.evaluateAll(nodes => nodes.map(input => input.valueAsNumber));
      const pose = [26, -34, 160];
      const readout = architecture.locator('.precision-readout');
      assert.ok(await readout.isVisible());
      assert.equal(await readout.locator('[data-deg]').count(), 2);
      assert.equal(await readout.locator('[data-mm]').count(), 1);
      const waitForPose = (elapsed, expectedPose = pose) => page.waitForFunction(({pose, elapsed}) => {
        const {running, paused, elapsed: now} = document.querySelector('#architecture [data-precision]').factorySnapshot();
        const read = node => Number(node.textContent.trim().replace('−', '-'));
        const panel = document.querySelector('#architecture .precision-readout');
        const angles = [...panel.querySelectorAll('[data-deg]')].map(read);
        const gap = read(panel.querySelector('[data-mm]'));
        const expected = elapsed === null ? paused && !running : !paused && running && now !== elapsed;
        return expected && [...angles, gap].every((value, i) => value === pose[i]);
      }, {pose:expectedPose, elapsed});
      for (const [index, target] of [[0,[-60,60,100]], [1,[0,0,160]]]) {
        const preset = architecture.locator('[data-pose]').nth(index);
        await preset.click();
        await waitForPose(null, target);
        assert.deepEqual(await values(numbers),target);
        assert.deepEqual(await values(ranges),target);
        assert.equal(await preset.getAttribute('aria-pressed'), 'true');
      }
      await architecture.locator('[data-reset-duet]').click();
      // Exercise both directions of the linked number and slider controls.
      await numbers.nth(0).fill('26');
      await numbers.nth(1).fill('-34');
      await ranges.nth(2).fill('160');
      await waitForPose(null);
      for (const inputs of [numbers, ranges]) assert.deepEqual(await values(inputs), pose);
      const held = await duet.evaluate(host => host.factorySnapshot().elapsed);
      await duet.locator('.scene-play').click();
      await waitForPose(held);
      await architecture.locator('[data-reset-duet]').click();
      await page.waitForFunction(() => {
        const host = document.querySelector('#architecture [data-precision]');
        const gap = Number(document.querySelector('#architecture .precision-readout [data-mm]').textContent);
        return host.factorySnapshot().running && gap > 0 && gap !== 160;
      });
    }
    const view = page.locator('#runtime #example-view');
    const recovery = page.locator('#recovery');
    assert.equal(await page.locator('#pipeline + #recovery + #benchmark').count(), 1);
    assert.equal(await recovery.locator('#recovery-title').count(), 1);
    for (const selector of ['.factory-canvas', '.scene-play']) {
      assert.equal(await page.locator(selector).count(), 3);
      assert.equal(await duet.locator(selector).count(), 1);
      assert.equal(await view.locator('.skill-art ' + selector).count(), 1);
      assert.equal(await recovery.locator('.recovery-scene ' + selector).count(), 1);
    }
    assert.equal(await view.locator('.policy-file').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(16, 17, 23)');
    assert.equal(await page.locator('#architecture + #skill-grid + #planner + #software + #runtime').count(), 1);
    assert.deepEqual(await page.locator('#software .software-flow h3').allTextContents(),
      ['Saved skills','Python program','Controller adapters']);
    assert.equal(await page.locator('#software .flow-pulse').count(), 3);
    assert.match(await architecture.locator('h1').innerText(), /From instruction\s+to Python/i);
    const costs = page.locator('#skill-grid .routing-demo + #changeover-costs');
    assert.match(await costs.innerText(), /reuse the pick and place motions[\s\S]*downtime[\s\S]*subscription per robot/i);
    assert.equal(await costs.locator('.case-bar').count(), 2);
    assert.equal(await architecture.locator('.hero-primary').getAttribute('href'), '#skill-grid');
    assert.match(await architecture.innerText(), /across brands.*entirely on premises/i);
    assert.doesNotMatch(await page.locator('main').textContent(), /assembly|scann|housing|insert|gauge|kitting/i);
    for (const id of ['runtime','architecture','training','foundation','pipeline','boundary','recovery','benchmark','deploy','faq']) {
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
    await view.scrollIntoViewIfNeeded();
    await page.waitForSelector('#example-view[data-render="' + renderState + '"]');
    assert.ok(!requests.includes('/recovery-3d.js'), 'Defer the recovery simulation while using the runtime');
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
      assert.equal(text, (await code.textContent()).trim(), 'Keep Python indentation intact for copy');
      programs.add(text);
      await checkBranch(task, false);
      const initial = await outcome.innerText();
      await fault.click();
      await checkBranch(task, true);
      assert.notEqual(await outcome.innerText(), initial);
      await fault.click();
      await checkBranch(task, false);
      assert.equal(await outcome.innerText(), initial);
      await code.locator('[data-hold]').click();
      await checkBranch(task, true);
      assert.equal(await code.locator('[data-hold]').getAttribute('aria-pressed'),'true');
      await code.locator('[data-pass]').press('Enter');
      await checkBranch(task, false);
      await page.locator('[data-copy-code]').click();
      assert.equal((await page.evaluate(() => window.copiedText)).trim(), text);
    }
    assert.equal(programs.size, 3);
    if (webgl) {
      const play = view.locator('.scene-play');
      const scrub = view.locator('.policy-time input');
      await scrub.fill('500');
      assert.equal(await view.locator('[data-clock]').innerText(), '2.2 s');
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      const frozen = await view.evaluate(el => el.factorySnapshot().elapsed);
      await view.locator('[data-fault]').click();
      assert.ok(await scrub.isDisabled());
      await view.locator('[data-fault]').click();
      assert.equal(await view.evaluate(el => el.factorySnapshot().elapsed), frozen);
      await play.click();
      await page.waitForFunction(t => document.querySelector('#example-view').factorySnapshot().elapsed > t, frozen);
      await play.click();
      assert.equal(await play.getAttribute('aria-pressed'), 'false');
      await play.click();
      assert.equal(await play.getAttribute('aria-pressed'), 'true');
    }
    async function checkStaticRecovery(section) {
      const preview = section.locator('.recovery-fallback');
      await preview.scrollIntoViewIfNeeded();
      assert.ok(await preview.isVisible());
      assert.ok(await preview.evaluate(el => el.matches('svg, img') || el.innerText.trim().length > 0) ||
        await preview.locator('svg:visible, img:visible').count(),
        'Show a recovery explanation or diagram without 3D');
      assert.equal(await section.locator('button:visible, canvas:visible').count(), 0);
    }

    const decisions = {shifted: /retry/i, blocked: /stop/i, unknown: /review/i};
    async function checkCase(selected) {
      assert.equal(await recovery.getAttribute('data-case'), selected);
      for (const name of Object.keys(decisions)) {
        const button = recovery.locator('button[data-case="' + name + '"]');
        assert.equal(await button.getAttribute('aria-pressed'), String(name === selected));
      }
      const decision = recovery.locator('[data-decision]');
      assert.ok(await decision.isVisible());
      assert.match(await decision.innerText(), decisions[selected]);
    }

    // All three simulations share the robot model, with independent playback and camera controls.
    await recovery.scrollIntoViewIfNeeded();
    await page.waitForSelector('#recovery[data-render="' + renderState + '"]');
    assert.equal(requests.filter(path => path === '/recovery-3d.js').length, 1);
    assert.equal(requests.filter(path => path === '/assets/yam-v1.bin').length, 1, 'Share the robot model');
    if (webgl) {
      const play = recovery.locator('.scene-play');
      const canvas = recovery.locator('.factory-canvas');
      const snapshot = () => recovery.evaluate(el => el.factorySnapshot());
      assert.equal(await recovery.locator('button[data-case]').count(), 3);
      await checkCase('shifted');
      await canvas.scrollIntoViewIfNeeded();
      await page.waitForFunction(() => document.querySelector('#recovery').factorySnapshot().elapsed > 0);
      await play.click();
      const paused = await snapshot();
      assert.ok(paused.paused && !paused.running && paused.triangles > 0);
      assert.equal(await view.evaluate(el => el.factorySnapshot().paused), false);
      await canvas.press('ArrowLeft');
      assert.notEqual((await snapshot()).azimuth, paused.azimuth);
      await canvas.press('Home');
      assert.equal((await snapshot()).azimuth, paused.azimuth);
      const {x, y, width, height} = await canvas.boundingBox();
      await page.mouse.move(x + width / 2, y + height / 2);
      await page.mouse.down();
      await page.mouse.move(x + width / 2 + 40, y + height / 2 + 15, {steps: 5});
      await page.mouse.up();
      assert.notEqual((await snapshot()).azimuth, paused.azimuth);
      await canvas.press('Home');
      assert.equal((await snapshot()).elapsed, paused.elapsed);
      await play.click();
      await page.waitForFunction(before => document.querySelector('#recovery').factorySnapshot().elapsed > before, paused.elapsed);
      for (const name of ['blocked', 'unknown', 'shifted']) {
        await recovery.locator('button[data-case="' + name + '"]').click();
        await checkCase(name);
      }
      await page.waitForFunction(() => document.querySelector('#recovery').factorySnapshot().elapsed > 400);
      const beforeReplay = await snapshot();
      await recovery.locator('[data-replay-recovery]').click();
      assert.ok((await snapshot()).elapsed < beforeReplay.elapsed, 'Replay restarts the simulation');
      await checkCase('shifted');
    } else {
      await checkStaticRecovery(recovery);
    }

    const grid = page.locator('#skill-grid');
    assert.equal(await architecture.locator('#skill-grid').count(), 0);
    const pixels = grid.locator('[data-grid]');
    const increase = grid.locator('[data-adjust="1"]');
    const decrease = grid.locator('[data-adjust="-1"]');
    await increase.click();
    assert.equal(await grid.locator('[data-ordinal]').innerText(), '6th');
    assert.equal(await grid.locator('[data-expression]').innerText(), 'part.number % 6 == 0');
    assert.equal(await grid.locator('[data-inspected]').innerText(), '58');
    assert.equal(await grid.locator('[data-packed]').innerText(), '292');
    await pixels.press('End');
    assert.match(await pixels.getAttribute('aria-valuetext'), /350 → Packing/);
    const bearing = grid.locator('[data-part-view]');
    await bearing.locator('canvas').scrollIntoViewIfNeeded();
    assert.ok(await bearing.locator('canvas').isVisible());
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#skill-grid [data-part-view] canvas');
      return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(value => value > 0);
    });
    assert.equal(await bearing.locator('[data-part-id]').textContent(), 'Part 350');
    assert.equal(await bearing.locator('[data-destination]').textContent(), 'Packing');
    await decrease.click();
    assert.match(await pixels.getAttribute('aria-valuetext'), /350 → Inspection/);
    assert.equal(await bearing.locator('[data-part-id]').textContent(), 'Part 350');
    assert.equal(await bearing.locator('[data-destination]').textContent(), 'Inspection');
    await grid.locator('[data-grid-play]').click();
    const apply = grid.locator('[data-approve]');
    await apply.click();
    await increase.click();
    assert.match(await grid.locator('[data-previous]').innerText(), /% 5 == 0/);
    await grid.locator('button[data-rule="batch"]').click();
    assert.equal(await grid.locator('[data-inspected]').textContent(), '84');
    await apply.click();
    await apply.click();
    assert.equal(await grid.locator('[data-inspected]').textContent(), '35');
    assert.equal(await grid.getAttribute('data-release'), 'original');

    const jobs = page.locator('#teach');
    const toggle = jobs.locator('button.job-code');
    const editor = jobs.locator('.job-editor');
    const checkSettings = async expected => {
      for (const type of ['number', 'range']) {
        const inputs = editor.locator('input[type="' + type + '"]');
        assert.deepEqual(await inputs.evaluateAll(nodes => nodes.map(input => input.valueAsNumber)), expected);
      }
    };
    const selectJob = async job => {
      await jobs.locator('.job-picker input[value="' + job + '"]').check();
      await jobs.locator('canvas.job-motion[data-job="' + job + '"]').waitFor({state:'visible'});
      assert.equal(await editor.locator('.duet-file span').innerText(), job + '.py');
    };
    await jobs.locator('.job-picker').scrollIntoViewIfNeeded();
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
    const settings = {weld:[1.5, 12], paint:[0.75, -8], assemble:[1.25, 4]};
    for (const [job, [speed, angle]] of Object.entries(settings)) {
      await selectJob(job);
      await checkSettings([1, 0]);
      await editor.locator('input[type="number"]').first().fill(String(speed));
      await editor.locator('input[type="range"]').nth(1).fill(String(angle));
    }
    for (const [job, expected] of Object.entries(settings)) {
      await selectJob(job);
      await checkSettings(expected);
      await editor.locator('[data-reset-job]').click();
      await checkSettings([1, 0]);
    }
    await editor.locator('[data-close-job]').click();
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.ok(await editor.isHidden());
    const playback = jobs.locator('.job-playback');
    await playback.click();
    assert.equal(await playback.getAttribute('aria-label'), 'Play job animation');
    await playback.click();
    assert.equal(await playback.getAttribute('aria-label'), 'Pause job animation');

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

    const fleet = page.locator('#rollout .fleet-preview');
    const versions = () => fleet.locator('.fleet-cells label :is(span, strong):visible').allTextContents();
    await fleet.scrollIntoViewIfNeeded();
    assert.deepEqual(await versions(), ['v2', 'v1', 'v1']);
    await fleet.locator('.fleet-cells label').nth(1).click();
    assert.deepEqual(await versions(), ['v2', 'v2', 'v1']);
    await fleet.locator('[type="reset"]').click();
    assert.deepEqual(await versions(), ['v2', 'v1', 'v1']);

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
    await page.reload({waitUntil:'domcontentloaded', timeout:30000});
    assert.ok(await grid.locator('[data-grid-play]').isHidden());
    await decrease.click();
    assert.equal(await grid.locator('[data-inspected]').innerText(), '87');
    await recovery.scrollIntoViewIfNeeded();
    await page.waitForSelector('#recovery[data-render="' + renderState + '"]');
    if (webgl) {
      await recovery.locator('button[data-case="blocked"]').click();
      await checkCase('blocked');
      assert.ok(await recovery.locator('.scene-play').isDisabled());
      assert.equal(await recovery.evaluate(el => el.factorySnapshot().elapsed), 0);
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
    assert.ok(await view.locator('.policy-time').isHidden());

    const fallback = await browser.newPage({viewport:{width:390,height:900}, javaScriptEnabled:false});
    await fallback.goto(pageUrl);
    assert.ok(await fallback.locator('#main-nav a[href="/technology"]').isVisible());
    assert.ok(await fallback.locator('[data-replay]').isHidden());
    assert.ok(await fallback.locator('.score-arc').isVisible());
    assert.ok(await fallback.locator('.skill-art img.mirror:visible').evaluate(img => img.naturalWidth > 0));
    assert.equal((await fallback.locator('#example-file').innerText()).trim(), 'mirror.py');
    assert.ok((await fallback.locator('#policy-code').innerText()).trim().length > 0);
    assert.ok(await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.ok(await fallback.locator('#architecture .factory-fallback').evaluate(img => img.naturalWidth > 0));
    assert.ok(await fallback.locator('#architecture .duet-editor input').first().isDisabled());
    await checkStaticRecovery(fallback.locator('#recovery'));
    await fallback.close();
    if (webgl) {
      const noWebGL = await browser.newPage({viewport:{width:390,height:900}});
      await noWebGL.addInitScript(() => {
        const getContext = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type, ...args) {
          return /webgl/.test(type) ? null : getContext.call(this, type, ...args);
        };
      });
      await noWebGL.goto(pageUrl);
      const phone = noWebGL.locator('#architecture');
      await phone.locator('.duet-pixels').waitFor();
      const gap = phone.locator('input[type="number"]').last();
      await gap.fill('175');
      await gap.press('Enter');
      await noWebGL.waitForFunction(() => document.querySelector('#architecture [data-mm]').textContent === '160.0');
      assert.equal(await gap.inputValue(), '160');
      await phone.locator('.scene-play').click();
      await noWebGL.waitForFunction(() => document.querySelector('#architecture .scene-play').getAttribute('aria-pressed') === 'true');
      await noWebGL.emulateMedia({reducedMotion:'reduce'});
      await phone.locator('input[type="range"]').first().fill('-52');
      await noWebGL.waitForFunction(() => document.querySelector('#architecture [data-deg]').textContent === '-52.0');
      assert.ok(await phone.locator('.scene-play').isDisabled());
      await noWebGL.locator('#recovery').scrollIntoViewIfNeeded();
      await noWebGL.waitForSelector('#recovery[data-render="fallback"]');
      await checkStaticRecovery(noWebGL.locator('#recovery'));
      await noWebGL.close();
    }
    assert.deepEqual(errors, [], 'No uncaught errors or contact submissions');
    console.log('PASS: technology sections, dual-arm pose controls and reset, Python examples and copy, fault handling, recovery decisions and replay, camera controls, shared robot model, benchmark, FAQ, deployment dialog, mobile navigation, responsive widths, reduced motion and static fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
