/* Landing-page content, workflow, and responsive checks.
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
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});
const activeStep = page => page.locator('[data-step][aria-selected="true"]').getAttribute('data-step');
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
    await page.waitForSelector('[data-render="ready"]', {timeout:30000});
    assert.equal(await activeStep(page), 'task');
    assert.equal(await page.locator('.hero-cell .factory-canvas').count(), 1);
    assert.equal(await page.locator('[data-hero-rotator]').count(), 1);
    assert.ok((await page.locator('.hero-composio .hero-product').innerText()).includes('on premises'));
    assert.equal(await page.locator('.hero-highlight').isVisible(), true);
    assert.ok(await page.locator('.light-sections').count() >= 2);
    assert.equal(await page.locator('[data-factory-scene]').count(), 1);
    assert.equal(await page.locator('#cell').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await page.locator('.hero-composio').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.ok((await page.locator('.cx-feature-sky').evaluate(el => getComputedStyle(el).backgroundImage)).includes('gradient'));
    assert.ok((await page.locator('.cx-final-inner').evaluate(el => getComputedStyle(el).backgroundImage)).includes('gradient'));
    await page.locator('[data-feature-tab="review"]').click();
    assert.equal(await page.locator('[data-feature-panel="review"]').isVisible(), true);
    assert.equal(await page.locator('[data-feature-panel="policy"]').isHidden(), true);
    await page.locator('[data-feature-tab="runtime"]').click();
    assert.equal(await page.locator('[data-feature-panel="runtime"]').isVisible(), true);
    await page.locator('[data-feature-tab="policy"]').click();
    assert.equal(await page.locator('[data-feature-panel="policy"]').isVisible(), true);
    await page.waitForTimeout(600);
    assert.match(await page.locator('.hero-result').innerText(), /4.3× faster motion.*one simulated task/);
    await page.locator('h1').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector('.hero-cell').factorySnapshot().elapsed > 200);
    const first = await page.locator('[data-hero-rotator]').innerText();
    await page.waitForFunction(text => document.querySelector('[data-hero-rotator]').innerText !== text, first, {timeout: 6000});

    // Choose a pattern, sketch a stroke and clear the pad.
    const sketch = page.locator('#applications');
    await sketch.scrollIntoViewIfNeeded();
    await page.waitForSelector('#applications[data-render="ready"]');
    assert.equal(requests.filter(url=>url.includes('yam-v1.bin')).length,1,'Reuse the hero meshes');
    assert.equal(await sketch.locator('canvas').count(), 1);
    assert.equal(await sketch.locator('details').count(), 0);
    const sketchPlay = sketch.locator('.scene-play');
    await sketchPlay.click();
    assert.equal(await sketch.evaluate(el => el.factorySnapshot().paused), true);
    await sketchPlay.click();
    const line = sketch.locator('path.sketch-line');
    assert.equal(await sketch.locator('button[data-pattern][aria-pressed]').count(), 3);
    const paths = new Set();
    for (const pattern of ['rosette', 'wave', 'spiral']) {
      if (pattern !== 'rosette') await sketch.locator(`button[data-pattern="${pattern}"]`).click();
      assert.equal(await sketch.getAttribute('data-pattern'), pattern);
      assert.equal(await sketch.locator('button[data-pattern][aria-pressed="true"]').getAttribute('data-pattern'), pattern);
      const d = await line.getAttribute('d');
      assert.ok(d && !paths.has(d), `Distinct path for ${pattern}`);
      paths.add(d);
    }
    const pad = sketch.locator('svg.sketch-pad');
    await pad.scrollIntoViewIfNeeded();
    const {x, y, width, height: padHeight} = await pad.boundingBox();
    await page.mouse.move(x + width * .25, y + padHeight * .35);
    await page.mouse.down();
    await page.mouse.move(x + width * .75, y + padHeight * .65, {steps: 12});
    await page.mouse.up();
    assert.equal(await sketch.getAttribute('data-pattern'), 'custom');
    const stroke = await line.getAttribute('d');
    assert.ok(stroke && !paths.has(stroke));
    await sketch.locator('button[data-clear]').click();
    assert.equal(await sketch.getAttribute('data-pattern'), 'empty');
    assert.equal(await line.getAttribute('d'), '');

    // Six-step workflow and keyboard navigation.
    const workflow = [
      ['task','TASK INSTRUCTION'],['policy','ON-PREMISES POLICY'],['review','REVIEW & VALIDATION'],
      ['execute','LOCAL EXECUTION'],['verify','COMPLETION CHECK'],['log','LOCAL RECORD']
    ];
    const workspace = page.locator('.cx-demo');
    const height = await workspace.evaluate(el => el.offsetHeight);
    for (const [step, title] of workflow) {
      await page.locator(`[data-step="${step}"]`).click();
      assert.equal(await activeStep(page), step);
      assert.equal((await page.locator('#panel-stage').textContent()).trim(), title);
      assert.equal(await page.locator('[data-stage]:visible').count(), 1);
      assert.equal(await page.locator('[data-stage]:visible').getAttribute('data-stage'), step);
      assert.equal(await workspace.evaluate(el => el.offsetHeight), height, 'Stable workflow height');
    }
    await page.getByRole('button', { name: 'Start over', exact: true }).click();
    assert.equal(await activeStep(page), 'task');
    await page.locator('#tab-task').focus();
    await page.keyboard.press('ArrowDown'); assert.equal(await activeStep(page), 'policy');
    await page.keyboard.press('End'); assert.equal(await activeStep(page), 'log');
    await page.keyboard.press('Home'); assert.equal(await activeStep(page), 'task');
    await page.keyboard.press('ArrowUp'); assert.equal(await activeStep(page), 'log');

    assert.match(await workspace.locator('pre').innerText(), /path\.reflect\(center\)/);

    // 3D pause control in the hero.
    await page.locator('.hero-cell').scrollIntoViewIfNeeded();
    const play = page.locator('.hero-cell .scene-play');
    assert.equal(await play.isDisabled(), false);
    const before = await play.getAttribute('aria-pressed');
    await play.click();
    assert.notEqual(await play.getAttribute('aria-pressed'), before);
    await play.click();

    // FAQ and deployment brief.
    await page.locator('#questions details').first().locator('summary').click();
    assert.equal(await page.locator('#questions details').first().evaluate(el => el.open), true);
    await page.locator('.header-cta').click();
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
    await page.locator('.hero-stage .hero-outline').click();
    assert.ok(await page.locator('#contact-panel').isVisible());
    assert.ok(await deployment.isHidden());
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').evaluate(el => el.open), false);
    assert.ok(!requests.some(request => request.includes('/api/contact')));

    // Content sections are present and labelled.
    for (const selector of ['#teach','#platform','#cell','#technology','#performance','#origin','#applications','#questions','#pilot']) {
      assert.equal(await page.locator(selector + ' h2').count(), 1, 'Expected one heading in ' + selector);
    }
    assert.deepEqual(await page.locator('#main-nav > a').evaluateAll(links => links.map(a => a.getAttribute('href'))),
      ['/', '/technology', '/benchmarks', '/blog', '/about']);
    assert.equal(await page.locator('.hero-result').getAttribute('href'), '/technology#benchmark');
    const lesson = page.locator('#teach');
    assert.equal(await page.locator('.hero-stage .hero-primary').getAttribute('href'), '#teach');
    assert.equal(await page.locator('.cx-logo-cloud, .capability-track, #robot-skills, .skills-gallery').count(), 0);
    const results = lesson.locator('.lesson-result:visible');
    assert.equal(await results.getAttribute('data-result'), 'color');
    await lesson.getByRole('radio').first().press('ArrowDown');
    assert.equal(await results.getAttribute('data-result'), 'shape');
    await lesson.locator('.lesson-stage.live canvas').waitFor();
    assert.doesNotMatch(await lesson.innerText(), /orange/i);
    const arrangement = async () => {
      const slots = await results.getAttribute('data-slots');
      assert.equal([...slots].sort().join(''), '01234567', 'Keep the same eight parts');
      return [...slots].map(id => (id < 4 ? 'blue' : 'graphite') + (id % 2 ? ' square' : ' circle'));
    };
    const shapes = await arrangement();
    assert.ok(shapes.slice(0,4).every(part => part.endsWith('circle')));
    assert.ok(shapes.slice(4).every(part => part.endsWith('square')));
    await lesson.locator('[value="kits"]').check();
    const kits = await arrangement();
    assert.equal(new Set(kits.slice(0,4)).size, 4);
    assert.deepEqual(kits.slice(0,4), kits.slice(4));
    const camera = lesson.locator('[data-top-view]');
    await camera.click();
    assert.equal(await camera.getAttribute('aria-pressed'), 'true');
    await camera.press('Enter');
    assert.equal(await camera.getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('.cx-demo-rail [role="tab"]').count(), 6);
    assert.equal(await page.locator('.cx-integration-icon').count(), 6);
    assert.equal(await page.locator('.step-icon').count(), 6);
    assert.equal(await page.locator('.motion-chart').count(), 1);
    assert.equal(await page.locator('.header-actions').count(), 1);

    // Responsive layout and control sizes.
    for (const width of [1440,1100,941,940,901,900,820,700,390,320]) {
      await page.setViewportSize({width,height:1000});
      await page.waitForTimeout(120);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
      const tabs = await page.locator('[data-step]').evaluateAll(items =>
        items.map(tab => ({top: tab.offsetTop, fits: tab.scrollWidth <= tab.clientWidth && tab.clientHeight >= 44}))
      );
      assert.ok(tabs.every(tab => tab.top === tabs[0].top && tab.fits), `Single row of legible tabs at ${width}px`);
      for (const selector of ['.hero-stage .hero-primary','.hero-stage .hero-outline','.hero-cell .scene-play']) {
        const box = await page.locator(selector).boundingBox();
        assert.ok(box.width >= 44 && box.height >= 40, `${selector} target at ${width}px`);
      }
    }
    await page.locator('#tab-task').click();
    for (const [step] of workflow.slice(1)) {
      await page.getByRole('button', { name: 'Next step', exact: true }).click();
      assert.equal(await activeStep(page), step, 'Mobile step navigation');
    }
    const dots = await page.locator('#halftone').evaluate(canvas => {
      const ctx = canvas.getContext('2d');
      const data = ctx.getImageData(0,0,canvas.width,canvas.height).data;
      let count = 0;
      for (let i=3; i<data.length; i+=4) if (data[i]) count++;
      return count;
    });
    assert.ok(dots > 100, 'The footer should contain a visible halftone wordmark');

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
    assert.ok(await sketchPlay.isDisabled());
    await lesson.locator('[value="color"]').check();
    const colors = await arrangement();
    assert.ok(colors.slice(0,4).every(part => part.startsWith('blue')));
    assert.ok(colors.slice(4).every(part => part.startsWith('graphite')));
    assert.equal(await results.evaluate(el => el.getAnimations({subtree:true}).length), 0);
    await page.emulateMedia({reducedMotion:'no-preference'});

    // No JavaScript: static workcell and CSS-only mobile navigation.
    const noJs = await browser.newContext({viewport:{width:390,height:900}, javaScriptEnabled:false});
    const fallback = await noJs.newPage();
    await fallback.goto(url);
    assert.equal(await fallback.locator('.hero-cell').getAttribute('data-render'), 'fallback');
    assert.equal(await fallback.locator('.hero .factory-fallback').evaluate(el => el.complete && el.naturalWidth > 0), true);
    assert.equal(await fallback.locator('#main-nav').evaluate(el => getComputedStyle(el).display), 'flex');
    assert.equal(await fallback.locator('.menu-toggle').evaluate(el => getComputedStyle(el).display), 'none');
    assert.match(await fallback.locator('#workflow-content').innerText(), /Mirror the left arm/);
    assert.ok(await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await fallback.locator('#teach [value="shape"]').check();
    assert.ok(await fallback.locator('[data-result="shape"]').isVisible());
    assert.ok(await fallback.locator('[data-result="color"]').isHidden());
    await fallback.locator('[data-result="shape"] img').evaluate(img => img.decode());
    assert.ok(await fallback.locator('[data-top-view]').isHidden());
    const staticSketch = fallback.locator('#applications');
    const preview = staticSketch.locator('img.factory-fallback');
    await preview.scrollIntoViewIfNeeded();
    assert.ok(await preview.isVisible());
    await preview.evaluate(img => img.decode());
    assert.equal(await staticSketch.locator('button:visible, .sketch-pad:visible').count(), 0);
    await noJs.close();

    assert.deepEqual(errors, [], 'No uncaught page exceptions');
    assert.ok(requests.every(request => request.startsWith(url)), 'No remote runtime dependencies');
    console.log('PASS: teaching examples, six workflow steps, keyboard navigation, interactive sketch, 3D controls, FAQ, contact and deployment dialog, site navigation, responsive widths, mobile menu, reduced motion, and no-JS fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
