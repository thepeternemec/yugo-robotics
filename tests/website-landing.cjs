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
    await page.goto(url);
    await page.waitForSelector('[data-render="ready"]', {timeout:30000});
    assert.equal(await activeStep(page), 'task');
    assert.equal(await page.locator('#hero-signal').count(), 1);
    assert.equal(await page.locator('[data-hero-rotator]').count(), 1);
    assert.ok((await page.locator('.hero-composio h1').innerText()).includes('on premises'));
    assert.equal(await page.locator('.hero-highlight').isVisible(), true);
    assert.ok(await page.locator('.light-sections').count() >= 2);
    assert.equal(await page.locator('.platform-sky .factory-scene').count(), 1);
    assert.equal(await page.locator('#cell').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    assert.equal(await page.locator('.hero-composio').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(15, 15, 15)');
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
    const signal = await page.evaluate(() => {
      const canvas = document.querySelector('#hero-signal');
      const context = canvas.getContext('2d');
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      let painted = 0;
      for (let i = 3; i < data.length; i += 404) if (data[i] > 0) painted++;
      return { width: canvas.width, height: canvas.height, painted };
    });
    assert.ok(signal.width > 0 && signal.height > 0 && signal.painted > 10, 'hero animation should paint the canvas');

    assert.match(await page.locator('.cx-announce').innerText(), /4.3× faster motion.*one simulated task/);
    await page.locator('h1').scrollIntoViewIfNeeded();
    const first = await page.locator('[data-hero-rotator]').innerText();
    await page.waitForFunction(text => document.querySelector('[data-hero-rotator]').innerText !== text, first, {timeout: 6000});
    await page.locator('#applications').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('.art img')].every(img => img.naturalWidth > 0), null, {timeout:5000});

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

    // Copy control.
    await page.locator('[data-copy-code]').click();
    assert.equal(await page.locator('[data-copy-code]').textContent(), 'Copied');
    await page.waitForTimeout(1700);
    assert.equal(await page.locator('[data-copy-code]').textContent(), 'Copy');

    // 3D pause control in the sky-framed demo.
    await page.locator('.platform-sky').scrollIntoViewIfNeeded();
    const play = page.locator('.platform-sky .scene-play');
    assert.equal(await play.isDisabled(), false);
    const before = await play.getAttribute('aria-pressed');
    await play.click();
    assert.notEqual(await play.getAttribute('aria-pressed'), before);
    await play.click();

    // FAQ and deployment brief.
    await page.locator('#questions details').first().locator('summary').click();
    assert.equal(await page.locator('#questions details').first().evaluate(el => el.open), true);
    await page.locator('[data-open-brief]').first().click();
    assert.equal(await page.locator('dialog').evaluate(el => el.open), true);
    await page.locator('[name="organization"]').fill('Deployment form check');
    await page.locator('[name="task"]').fill('Place parts in a fixture');
    await page.locator('[name="setup"]').fill('Six-axis robot and gripper');
    await page.locator('[name="success"]').fill('Defined placement tolerance');
    await page.locator('[name="hours"]').fill('16 hours per day');
    const downloadReady = page.waitForEvent('download');
    await page.locator('[data-download-brief]').click();
    const download = await downloadReady;
    assert.equal(download.suggestedFilename(), 'yugo-deployment-brief.txt');
    assert.match(fs.readFileSync(await download.path(), 'utf8'), /WORKING HOURS PER ROBOT\n16 hours per day/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('dialog').evaluate(el => el.open), false);

    // Content sections are present and labelled.
    for (const selector of ['#platform','#cell','.cx-feature-section','.cx-shared-panel','#build','#technology','#controls','.cx-security-section','#origin','#applications','#questions','#pilot']) {
      assert.ok(await page.locator(selector).count() === 1, `Expected one ${selector}`);
    }
    assert.equal(await page.locator('.site-header .nav-item').count(), 3);
    assert.equal(await page.locator('.cx-logo-cloud-row:not([aria-hidden]) span').count(), 10);
    assert.equal(await page.locator('.cx-demo-rail [role="tab"]').count(), 6);
    assert.equal(await page.locator('.cx-integration-icon').count(), 6);
    assert.equal(await page.locator('.cx-security-section .cx-permission').count(), 2);
    assert.equal(await page.locator('.cx-stack-row').count(), 6);
    assert.equal(await page.locator('.step-icon').count(), 6);
    assert.equal(await page.locator('.motion-chart').count(), 1);
    assert.equal(await page.locator('.application-use-cases article').count(), 3);
    assert.equal(await page.locator('.cx-security-meter').count(), 1);
    assert.equal(await page.locator('.cx-search-toggle').count(), 1);
    assert.equal(await page.locator('.header-actions').count(), 1);

    // Responsive layout and control sizes.
    for (const width of [1440,1100,900,820,700,390,320]) {
      await page.setViewportSize({width,height:1000});
      await page.waitForTimeout(120);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
      const tabs = await page.locator('[data-step]').evaluateAll(items =>
        items.map(tab => ({top: tab.offsetTop, fits: tab.scrollWidth <= tab.clientWidth && tab.clientHeight >= 44}))
      );
      assert.ok(tabs.every(tab => tab.top === tabs[0].top && tab.fits), `Single row of legible tabs at ${width}px`);
      for (const selector of ['[data-copy-code]','.platform-sky .scene-play']) {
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
    // Header quick search.
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('.cx-search-toggle').click();
    assert.equal(await page.locator('#cx-search-menu').isVisible(), true);
    await page.locator('#cx-search-menu input').fill('motion');
    assert.equal(await page.locator('#cx-search-menu a:visible').count(), 1);
    await page.locator('#cx-search-menu a[href="/#performance"]').click();
    assert.equal(await page.locator('#cx-search-menu').isVisible(), false);

    await page.setViewportSize({width:390,height:900});
    await page.locator('.menu-toggle').click();
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
    assert.ok(await page.locator('#main-nav').evaluate(el => el.classList.contains('open')));
    await page.locator('.site-header .nav-item summary', {hasText:'Platform'}).click();
    await page.locator('#main-nav a[href="/#cell"]').click();
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'false');

    // Reduced motion keeps a still 3D view and disables the motion control.
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(()=>document.querySelector('.platform-sky .scene-play')?.disabled===true);
    await page.emulateMedia({reducedMotion:'no-preference'});

    // No JavaScript: static workcell and CSS-only mobile navigation.
    const noJs = await browser.newContext({viewport:{width:390,height:900}, javaScriptEnabled:false});
    const fallback = await noJs.newPage();
    await fallback.goto(url);
    assert.equal(await fallback.locator('[data-factory-scene]').getAttribute('data-render'), 'fallback');
    assert.equal(await fallback.locator('.factory-fallback').evaluate(el => el.complete && el.naturalWidth > 0), true);
    assert.equal(await fallback.locator('#main-nav').evaluate(el => getComputedStyle(el).display), 'flex');
    assert.equal(await fallback.locator('.menu-toggle').evaluate(el => getComputedStyle(el).display), 'none');
    assert.match(await fallback.locator('#workflow-content').innerText(), /Place the component in the fixture/);
    assert.ok(await fallback.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await noJs.close();

    assert.deepEqual(errors, [], 'No uncaught page exceptions');
    assert.ok(requests.every(request => request.startsWith(url)), 'No remote runtime dependencies');
    console.log('PASS: six workflow steps, keyboard navigation, copy control, 3D controls, FAQ, deployment dialog, new content sections, responsive widths, mobile menu, reduced motion, and no-JS fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
