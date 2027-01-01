/* Landing page, linked changeover demo and responsive checks.
 * PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chrome \
 * node tests/website-landing.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-landing-tests'));
fs.mkdirSync(artifacts, { recursive: true });
const mime = {'.webp':'image/webp','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server = http.createServer((request, response) => {
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); }
  catch { response.writeHead(400).end(); return; }
  if (file === path.join(root, 'technology')) file += '.html';
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

async function checkLesson(page, { reducedMotion = false, noJs = false } = {}) {
  const section = page.locator('#teach');
  const choices = section.locator('input[type="radio"][name="lesson"]');
  const checked = section.locator('input[name="lesson"]:checked');
  const jobs = ['weld', 'paint', 'assemble'];
  assert.equal(await section.locator('.lesson-plot').count(), 0);
  assert.equal(await page.locator('script[src*="fastening.js"], script[src*="lesson-3d.js"]').count(), 0);
  assert.deepEqual(await choices.evaluateAll(inputs => inputs.map(input => input.value)), jobs);
  assert.equal(await section.locator('.job-frame[data-job] img').count(), jobs.length);
  assert.equal(await section.locator('#teach-title .job-verb[data-job]').count(), jobs.length);

  await choices.nth(1).evaluate(input => input.scrollIntoView({block:'center', behavior:'instant'}));
  const first = (jobs.indexOf(await checked.inputValue()) + 1) % jobs.length;
  await choices.nth(first).check();
  for (let step = 0; step <= jobs.length; step++) {
    const index = (first + step) % jobs.length;
    const job = jobs[index];
    if (step) await checked.press('ArrowDown');
    assert.equal(await checked.inputValue(), job);

    const frame = section.locator(`.job-frame[data-job="${job}"]`);
    const verb = section.locator(`#teach-title .job-verb[data-job="${job}"]`);
    await frame.waitFor({state:'visible'});
    await verb.waitFor({state:'visible'});
    // During the crossfade the outgoing photo and verb can still be visible.
    await section.locator(`.job-frame:not([data-job="${job}"]):visible, .job-verb:not([data-job="${job}"]):visible`)
      .first().waitFor({state:'hidden'});
    assert.match((await verb.innerText()).trim(), new RegExp(job, 'i'));
    const image = frame.locator('img');
    await image.evaluate(img => img.decode());
    assert.ok(await image.evaluate(img => img.complete && img.naturalWidth > 0), 'Loaded photo for ' + job);
    const control = section.locator('.job-playback');
    if (reducedMotion || noJs) {
      await control.waitFor({state:'hidden'});
      assert.ok(await section.locator('canvas').isHidden());
    } else {
      await section.locator(`canvas[data-job="${job}"]`).waitFor({state:'visible'});
      if (!step) {
        await control.click();
        assert.equal(await control.getAttribute('aria-label'), 'Play job animation');
        await control.click();
        assert.equal(await control.getAttribute('aria-label'), 'Pause job animation');
        await checked.focus();
      }
    }
    if (reducedMotion) {
      for (const element of [frame, verb]) {
        assert.equal(await element.evaluate(el =>
          el.getAnimations({subtree:true}).filter(animation => animation.playState === 'running').length), 0);
      }
    }
  }
}

async function checkPartPreview(page, touch = false) {
  const grid = page.locator('#skill-grid canvas[data-grid]');
  const preview = page.locator('#skill-grid [data-part-view]');
  assert.ok(await preview.isVisible());
  await preview.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const canvas = document.querySelector('[data-part-view] canvas');
    return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(value => value > 0);
  });
  assert.equal(await preview.evaluate(el => el.hasAttribute('data-playing')),
    !await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
  const step = await grid.evaluate(el => el.clientWidth / (el.clientHeight > el.clientWidth * .3 ? 25 : 50));
  // The actual pose must change destinations along with the text and grid.
  const pose = () => preview.locator('canvas').evaluate(canvas => {
    const {width:w, height:h} = canvas;
    const pixels = canvas.getContext('2d').getImageData(0,0,w,h).data;
    // At release, the wrist and tool sit above the left or right station.
    let balance = 0;
    for (let y=Math.floor(h*.46); y<h*.7; y+=2) {
      for (let x=0; x<w*.28; x+=2) {
        balance += pixels[4*(y*w+x)+3] - pixels[4*(y*w+w-1-x)+3];
      }
    }
    return balance > 0 ? 'inspection' : 'packing';
  });
  // Under the every-fifth rule the first column switches route at part 5.
  for (const [part, route] of [[4, 'packing'], [5, 'inspection']]) {
    const position = {x: step / 2, y: (part - .5) * step};
    if (touch) await grid.tap({position});
    else await grid.hover({position});
    assert.equal(await grid.getAttribute('aria-valuenow'), String(part));
    assert.ok((await grid.getAttribute('aria-valuetext')).toLowerCase().endsWith(route));
    assert.equal(await preview.getAttribute('data-route'), route);
    assert.equal(await pose(), route);
  }
  await grid.press('ArrowLeft');
  assert.equal(await preview.evaluate(el => el.hasAttribute('data-playing')), false);
  assert.match(await grid.getAttribute('aria-valuetext'), /004 → Packing/);
  assert.equal(await preview.getAttribute('data-route'), 'packing');
}

async function checkSkillGrid(page, { reducedMotion = false, noJs = false } = {}) {
  const section = page.locator('#skill-grid');
  const code = section.locator('pre code');
  const sample = 'part.number % 5 == 0';
  if (!noJs) await section.scrollIntoViewIfNeeded();
  await code.waitFor({state:'visible'});
  assert.ok(await code.isVisible());
  assert.ok((await code.textContent()).includes(sample));
  if (noJs) {
    assert.equal(await section.locator('button:visible').count(), 0);
    return;
  }

  const buttons = section.locator('button[data-rule]');
  assert.equal(await buttons.count(), 3);
  assert.equal(await section.getAttribute('data-rule'), 'sample');
  for (const [rule, expression, inspected] of [['start', 'part.position <= 2', 100], ['batch', 'batch.number % 4 == 0', 84], ['sample', sample, 70]]) {
    await section.locator(`button[data-rule="${rule}"]`).click();
    assert.equal(await section.getAttribute('data-rule'), rule);
    assert.equal(await section.locator('button[data-rule][aria-pressed="true"]').getAttribute('data-rule'), rule);
    assert.equal(await section.locator('button[data-rule][aria-pressed="false"]').count(), 2);
    assert.ok((await code.textContent()).includes(expression), rule);
    assert.equal(await section.locator('[data-inspected]').textContent(), String(inspected));
    assert.equal(await section.locator('[data-packed]').textContent(), String(350-inspected));
    // Check the actual pixel routes, including both bands on phones.
    const routes = await section.locator('[data-grid]').evaluate(canvas => {
      const {width, height} = canvas;
      const pixels = canvas.getContext('2d').getImageData(0,0,width,height).data;
      const columns = height > width * .3 ? 25 : 50;
      const step = width / columns;
      return Array.from({length:350}, (_, i) => {
        const batch = Math.floor(i/7);
        const x = Math.floor((batch % columns + .5) * step);
        const y = Math.floor((Math.floor(batch / columns) * 8 + i % 7 + .5) * step);
        const offset = (y*width+x)*4;
        return pixels[offset+1] > pixels[offset+2]; // Mint for inspection, blue for packing.
      });
    });
    const expected = Array.from({length:350}, (_, i) => rule === 'batch'
      ? Math.floor(i/7) % 4 === 3 : rule === 'start' ? i % 7 < 2 : (i+1) % 5 === 0);
    assert.deepEqual(routes, expected, rule);
  }

  // A local release must never change the other simulated cell.
  const baseline = () => section.locator('[data-reference]').evaluate(canvas => canvas.toDataURL());
  const original = await baseline();
  const apply = section.locator('[data-approve]');
  const changed = section.locator('[data-check]');
  await section.locator('[data-rule="start"]').click();
  assert.match(await changed.innerText(), /^115 parts/);
  const download = section.locator('[data-download]');
  const src = decodeURIComponent((await download.getAttribute('href')).split(',')[1]);
  assert.match(src, /if part.position <= 2:/);
  assert.doesNotMatch(src, /if part.number % 10 == 0:/);
  await apply.click();
  assert.equal(await section.getAttribute('data-release'), 'applied');
  assert.ok(await section.locator('[data-previous]').isHidden());
  await section.locator('[data-rule="batch"]').click();
  assert.match(await section.locator('[data-previous]').textContent(), /part.position <= 2/);
  await apply.click();
  await apply.click();
  assert.equal(await section.getAttribute('data-release'), 'original');
  assert.equal(await section.locator('[data-inspected]').textContent(), '35');
  assert.equal(await baseline(), original);
  await apply.click();
  assert.equal(await section.getAttribute('data-rule'), 'sample');

  const play = section.locator('button[data-grid-play]');
  assert.ok(await section.locator('canvas[data-grid]').isVisible());
  if (reducedMotion) {
    assert.ok(await play.isHidden());
    return;
  }
  assert.equal(await play.getAttribute('aria-pressed'), 'true');
  await play.click();
  assert.equal(await play.getAttribute('aria-pressed'), 'false');
  await play.click();
  assert.equal(await play.getAttribute('aria-pressed'), 'true');
  await checkPartPreview(page);
  assert.equal(await play.getAttribute('aria-pressed'), 'false');
  await play.click();
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [], requests = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    page.on('request', request => requests.push(request.url()));
    page.setDefaultTimeout(16000);
    await page.goto(url, {timeout:45000});
    await page.waitForSelector('.hero-cell[data-render="ready"]', {timeout:30000});
    const signal = page.locator('.hero-stage .studio-signal');
    await signal.waitFor({state:'visible'});
    assert.ok(await signal.evaluate(el => {
      const layer = getComputedStyle(el), art = getComputedStyle(el, '::before');
      return layer.pointerEvents === 'none' && art.pointerEvents === 'none' &&
        art.content !== 'none' && art.display !== 'none' && art.visibility === 'visible' &&
        Number(layer.opacity) > 0 && Number(art.opacity) > 0 && art.backgroundImage.includes('/assets/tool-traces.svg');
    }), 'Hero tool traces are visible and let pointer input reach the robot controls');
    assert.doesNotMatch(await page.locator('main').innerHTML(), /syringe|plunger/i);
    assert.doesNotMatch(await page.locator('meta[property="og:image:alt"]').getAttribute('content'), /syringe|plunger/i);
    assert.equal(await page.locator('.hero-cell .factory-canvas').count(), 1);
    assert.equal(await page.locator('[data-factory-scene]').count(), 1);
    assert.equal(await page.locator('[data-hero-rotator], .hero-rail').count(), 0);
    assert.match(await page.locator('.hero-product').innerText(), /across brands.*entirely on premises/i);
    assert.equal((await page.locator('h1').innerText()).replace(/\s+/g,' ').trim(), 'Reprogram robots in plain language.');
    assert.equal(await page.locator('.hero-primary').getAttribute('href'), '#teach');
    assert.equal(await page.locator('.hero-outline').getAttribute('href'), '#planner');
    assert.deepEqual(await page.locator('main .light-sections > section').evaluateAll(nodes => nodes.map(el => el.id)),
      ['teach', 'business-case']);
    assert.ok(await page.locator('#business-case .case-chart').isVisible());
    assert.equal(await page.locator('#business-case #planner.pilot-review ol > li:visible').count(), 3);
    const demoLink = page.locator('#business-case a[href="/technology#skill-grid"]');
    assert.ok(await demoLink.isVisible());
    await page.waitForFunction(() => document.querySelector('.hero-cell').factorySnapshot().elapsed > 200);

    // Both halves of the simulation map the code, timeline and robot to one pose.
    await page.evaluate(() => scrollTo({top:0, behavior:'instant'}));
    const seek = page.locator('.duet-tracks input');
    const toggleCode = page.locator('.duet-code');
    const hero = page.locator('.hero-cell');
    await toggleCode.click();
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'true');
    assert.equal(await toggleCode.getAttribute('aria-controls'), 'precision-program');
    assert.equal(await page.locator('#precision-program .duet-file span').innerText(), 'precision.py');
    const distance = page.locator('.precision-readout [data-mm]');
    const angles = page.locator('.precision-readout [data-deg]');
    const steps = [
      [1700, 'reach', 'Reach out'],
      [3100, 'sweep', 'Sweep'],
      [5800, 'cross', 'Cross paths'],
      [8500, 'roll', 'Roll wrists'],
      [10700, 'align', 'Align tips'],
      [13700, 'lock', 'Lock spacing'],
      [16300, 'orbit', 'Orbit'],
      [18600, 'tilt', 'Tilt together'],
      [21400, 'level', 'Level tips'],
      [23200, 'trim', 'Fine adjust']
    ];
    for (const [time, phase, label] of steps) {
      await seek.fill(String(time));
      const current = page.locator('.duet-source button.current');
      assert.ok(await current.isVisible());
      assert.equal(await current.getAttribute('data-at'), String(time / 1000));
      assert.equal(await hero.getAttribute('data-phase'), phase);
      assert.equal(await hero.locator('[data-action]').textContent(), label);
      assert.equal(await hero.locator('[data-hero-line]').textContent(), await current.textContent());
      assert.match((await distance.textContent()).trim(), /^\d+(?:\.\d+)?$/);
      const degrees = await angles.allTextContents();
      assert.equal(degrees.length, 2);
      for (const value of degrees) assert.match(value.trim(), /^[+−-]?\d+(?:\.\d+)?$/);
      assert.equal(await hero.locator('.scene-play').getAttribute('aria-pressed'), 'false');
    }
    await page.locator('.duet-source button[data-at="13.7"]').click();
    assert.equal(await seek.inputValue(), '13700');
    assert.equal(await hero.getAttribute('data-phase'), 'lock');
    assert.equal((await distance.textContent()).trim(), '120.0');
    const spacing = page.locator('#tip-spacing');
    await spacing.press('ArrowRight');
    await page.waitForFunction(() => document.querySelector('.duet-tracks input').min === '12100' &&
      Number(document.querySelector('.precision-readout [data-mm]').textContent) === 121);
    assert.equal(await distance.textContent(), '121.0');
    assert.equal(await page.locator('[data-spacing]').textContent(), '121');
    await seek.fill('18600');
    assert.equal(await distance.textContent(), '121.0', 'The tilted pair keeps the requested spacing');
    await spacing.fill('120');
    await page.waitForFunction(() => Number(document.querySelector('.precision-readout [data-mm]').textContent) === 120);
    await page.keyboard.press('Escape');
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'false');
    assert.ok(await page.locator('#precision-program').isHidden());
    assert.ok(await page.locator('h1').isVisible());
    await hero.locator('.scene-play').click();
    assert.equal(await hero.locator('.scene-play').getAttribute('aria-pressed'), 'true');
    await toggleCode.click();
    const program = page.locator('#precision-program');
    const editor = program.locator('.duet-editor');
    const numbers = editor.locator('input[type="number"]');
    const ranges = editor.locator('input[type="range"]');
    const values = inputs => inputs.evaluateAll(nodes => nodes.map(input => input.valueAsNumber));
    const defaults = await ranges.evaluateAll(nodes => nodes.map(input => Number(input.defaultValue)));
    const pose = [26, -34, 160];
    const assertPose = async () => {
      for (const inputs of [numbers, ranges]) assert.deepEqual(await values(inputs), pose);
      assert.deepEqual(await hero.locator('.precision-readout').evaluate(panel => {
        const angles = [...panel.querySelectorAll('[data-deg]')];
        return [...angles, panel.querySelector('[data-mm]')].map(el => Number(el.textContent.replace('−', '-')));
      }), pose);
    };
    assert.ok(await editor.isVisible());
    await numbers.nth(0).fill('26');
    await ranges.nth(1).fill('-34');
    await numbers.nth(2).fill('160');
    await page.waitForFunction(() => {
      const host = document.querySelector('.hero-cell');
      const {paused, running} = host.factorySnapshot();
      return paused && !running && Number(host.querySelector('[data-mm]').textContent) === 160;
    });
    await assertPose();
    const held = await hero.evaluate(el => el.factorySnapshot().elapsed);
    await hero.locator('.scene-play').click();
    await page.waitForFunction(t => {
      const {elapsed, running} = document.querySelector('.hero-cell').factorySnapshot();
      return running && elapsed !== t;
    }, held);
    await assertPose();
    await program.locator('[data-reset-duet]').click();
    await page.waitForFunction(() => {
      const host = document.querySelector('.hero-cell');
      const gap = Number(host.querySelector('[data-mm]').textContent);
      return host.factorySnapshot().running && gap > 0 && gap !== 160;
    });
    for (const inputs of [numbers, ranges]) assert.deepEqual(await values(inputs), defaults);
    assert.equal(Number(await seek.getAttribute('min')), 0);
    await seek.fill('3100');
    assert.equal(await hero.getAttribute('data-phase'), 'sweep');
    await hero.locator('.scene-play').click();
    await program.locator('[data-close-duet]').click();
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'false');
    assert.ok(await program.isHidden());
    const originalSize = page.viewportSize();
    for (const [width, height] of [[320,568], [375,667], [390,844]]) {
      await page.setViewportSize({width,height});
      await toggleCode.click();
      await seek.scrollIntoViewIfNeeded();
      const bar = await seek.boundingBox();
      assert.ok(bar.width >= 90 && bar.y + bar.height <= height, 'Usable timeline beside Code at ' + width);
      await page.keyboard.press('Escape');
    }
    await page.setViewportSize(originalSize);
    assert.equal(requests.filter(request => new URL(request).pathname === '/assets/yam-v1.bin').length, 1, 'Only load the hero robot model once');

    // 3D pause control in the hero.
    await page.locator('.hero-cell').scrollIntoViewIfNeeded();
    const play = page.locator('.hero-cell .scene-play');
    assert.equal(await play.isDisabled(), false);
    const before = await play.getAttribute('aria-pressed');
    await play.click();
    assert.notEqual(await play.getAttribute('aria-pressed'), before);
    await play.click();

    await page.locator('.hero-outline').click();
    assert.equal(new URL(page.url()).hash, '#planner');
    await page.locator('#planner [data-open-brief]').click();
    const deployment = page.locator('#deployment-panel');
    assert.ok(await deployment.isVisible());
    for (const field of ['organization','task','setup','success','hours']) {
      const input = deployment.locator('[name="' + field + '"]');
      assert.ok(await input.evaluate(el => el.required));
      await input.fill('Test value');
    }
    await page.locator('#contact-tab').click();
    assert.ok(await page.locator('#contact-panel [name="message"]').isVisible());
    await page.locator('#deployment-tab').click();
    assert.equal(await deployment.locator('[name="hours"]').inputValue(), 'Test value');
    await page.keyboard.press('Escape');
    await page.locator('.site-footer [data-open-contact]').click();
    assert.ok(await page.locator('#contact-panel').isVisible());
    assert.ok(await deployment.isHidden());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').evaluate(el => el.open), false);
    assert.ok(!requests.some(request => request.includes('/api/contact')));

    await page.locator('.header-cta').click();
    assert.ok(await deployment.isVisible());
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.locator('#main-nav > a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
      ['/', '/technology', '/benchmarks', '/blog', '/about']);
    await page.locator('.hero-primary').click();
    assert.equal(new URL(page.url()).hash, '#teach');
    await checkLesson(page);

    // Responsive layout and control sizes.
    for (const width of [1440,1100,941,940,901,900,820,700,390,320]) {
      await page.setViewportSize({width,height:1000});
      await page.waitForTimeout(120);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
      const bars = await page.locator('.case-bar').evaluateAll(rows => rows.map(row =>
        ['::before','::after'].map(pseudo => parseFloat(getComputedStyle(row,pseudo).width))));
      assert.equal(bars[0][0], bars[1][0], 'Both orders have the same setup time');
      assert.ok(bars[1][0] > 0 && bars[0][1] > bars[1][1], 'Only production time differs');
      for (const selector of ['.job-picker', '.case-chart', '#planner']) {
        assert.ok(await page.locator(selector).evaluate(el => el.scrollWidth <= el.clientWidth + 1),
          `${selector} fits at ${width}px`);
      }
      for (const selector of ['.hero-stage .hero-primary','.hero-stage .hero-outline','.hero-cell .scene-play','#planner button[data-open-brief]']) {
        const box = await page.locator(selector).boundingBox();
        assert.ok(box.width >= 44 && box.height >= 40, `${selector} target at ${width}px was ${box.width} × ${box.height}`);
      }
    }
    // The footer is rasterized lazily, once its canvas enters the viewport.
    const wordmark = page.locator('#halftone');
    await wordmark.scrollIntoViewIfNeeded();
    await page.waitForFunction(canvas => {
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let count = 0;
      for (let i=3; i<data.length; i+=4) if (data[i] && ++count > 100) return true;
      return false;
    }, await wordmark.elementHandle(), {timeout: 4000});

    await page.setViewportSize({width:390,height:900});
    await page.locator('.menu-toggle').click();
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
    assert.ok(await page.locator('#main-nav').evaluate(el => el.classList.contains('open')));
    assert.ok(await page.locator('#main-nav a[href="/technology"]').isVisible());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');

    // Reduced motion keeps a still 3D view and disables the motion control.
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.hero-cell .scene-play')?.disabled===true);
    assert.ok(await toggleCode.isHidden());
    await checkLesson(page, {reducedMotion:true});
    await page.emulateMedia({reducedMotion:'no-preference'});

    assert.ok(!requests.some(request => /\/(?:recovery-3d|skill-grid|part-view)\.js$/.test(new URL(request).pathname)),
      'Landing page defers detailed simulations to Technology');
    const demoUrl = new URL('/technology#skill-grid', url).href;
    await page.setViewportSize({width:1440,height:1000});
    await demoLink.click();
    await page.waitForURL(demoUrl);
    await checkSkillGrid(page);
    const phone = await browser.newPage({viewport:{width:390,height:844}, isMobile:true, hasTouch:true, reducedMotion:'reduce'});
    await phone.goto(demoUrl);
    await checkSkillGrid(phone, {reducedMotion:true});
    await checkPartPreview(phone, true);
    await phone.close();

    // No JavaScript: static workcell and CSS-only mobile navigation.
    const noJs = await browser.newContext({viewport:{width:390,height:900}, javaScriptEnabled:false});
    const fallback = await noJs.newPage();
    await fallback.goto(url);
    assert.equal(await fallback.locator('.hero-cell').getAttribute('data-render'), 'fallback');
    assert.equal(await fallback.locator('.hero .factory-fallback').evaluate(el => el.complete && el.naturalWidth > 0), true);
    assert.equal(await fallback.locator('#main-nav').evaluate(el => getComputedStyle(el).display), 'flex');
    assert.equal(await fallback.locator('.menu-toggle').evaluate(el => getComputedStyle(el).display), 'none');
    assert.ok(await fallback.locator('#planner #review-title').isVisible());
    assert.ok(await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await checkLesson(fallback, {noJs:true});
    await fallback.locator('#business-case a[href="/technology#skill-grid"]').click();
    await fallback.waitForURL(demoUrl);
    await checkSkillGrid(fallback, {noJs:true});
    await noJs.close();

    assert.deepEqual(errors, [], 'No uncaught page exceptions');
    assert.ok(requests.every(request => request.startsWith(url)), 'No remote runtime dependencies');
    console.log('PASS: hero controls, job selection, pilot review, dialogs, linked changeover demo, responsive widths, mobile menu, reduced motion and no-JS fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
