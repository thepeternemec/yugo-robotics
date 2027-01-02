const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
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
  const pageUrl = new URL('/benchmarks', url).href;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    page.setDefaultTimeout(10000);
    await page.goto(pageUrl);
    const signal = page.locator('.editorial-intro .studio-signal');
    await signal.waitFor({state:'visible'});
    assert.ok(await signal.evaluate(el => {
      const layer = getComputedStyle(el), art = getComputedStyle(el, '::before');
      return layer.pointerEvents === 'none' && art.pointerEvents === 'none' &&
        art.content !== 'none' && art.display !== 'none' && art.visibility === 'visible' &&
        Number(layer.opacity) > 0 && Number(art.opacity) > 0 && art.backgroundImage.includes('/assets/tool-traces.svg');
    }), 'Benchmark traces are visible and let pointer input reach the links');
    const nav = page.locator('#main-nav a[href="/benchmarks"]');
    assert.equal(await nav.getAttribute('aria-current'), 'page');
    assert.match(await page.locator('.bench-opening .stack-lead').innerText(), /existing robots.*entirely on premises/i);
    assert.equal(await page.locator('main .b-sculpture, main .stack-art, main > header :is(svg,img,canvas,video)').count(), 0);
    const stage = page.locator('.motion-workbench');
    const scene = stage.locator('[data-precision]');
    const steps = stage.locator('.trace-lines button');
    assert.equal(await steps.count(), 10);
    await steps.nth(2).click();
    assert.equal(await scene.getAttribute('data-phase'), 'cross');
    assert.equal(await steps.nth(2).getAttribute('aria-current'), 'step');
    assert.equal(await stage.locator('.duet-tracks input').inputValue(), '5800');
    await stage.locator('.duet-code').click();
    await stage.locator('#tip-spacing').fill('140');
    await page.waitForFunction(() => Number(document.querySelector('[data-mm]').textContent) === 140);
    await stage.locator('[data-close-duet]').click();
    await page.setViewportSize({width:390, height:844});
    const preview = stage.locator('[data-hero-line]');
    assert.ok(await preview.isVisible());
    await stage.locator('.duet-tracks input').fill('16300');
    assert.equal(await scene.getAttribute('data-phase'), 'orbit');
    assert.equal(await preview.textContent(), 'arms.orbit(pivot)');
    await stage.locator('.scene-play').click();
    await stage.locator('.duet-code').click();
    await page.waitForFunction(() => {
      const box = document.querySelector('.motion-workbench').getBoundingClientRect();
      return box.top >= 60 && box.bottom <= innerHeight;
    });
    await page.keyboard.press('Escape');
    assert.ok(await stage.locator('#precision-program').isHidden());
    await page.setViewportSize({width:1440, height:1000});
    await page.locator('.bench-opening a[href="#results"]').click();
    await page.waitForSelector('#results .bench-overview.in-view');
    const method = await page.locator('.bench-method:visible').innerText();
    assert.match(method, /\bApple\b/);
    assert.match(method, /task success/i);
    assert.equal(await page.locator('.b-study .b-context').count(), 5);
    assert.deepEqual(await page.locator('.b-context > span').allTextContents(), Array(5).fill('Proposed Yugo test'));
    assert.match(await page.locator('#bench-title').innerText(), /changeover/i);
    assert.deepEqual(await page.locator('#changeover-costs dt').allTextContents(),
      ['Engineering time', 'Line downtime', 'First-pass quality']);
    assert.equal(await page.locator('.bench-method a').getAttribute('href'), '#changeover-costs');
    assert.equal(await page.locator('#changeover-costs .t-link').getAttribute('href'), '/technology#skill-grid');
    assert.match(await page.locator('.tech-final').innerText(), /setup fee and subscription/i);
    assert.doesNotMatch(await page.locator('main').textContent(), /assembly|scanner|housing|insert|seated/i);
    const scores = {
      'RoboLab-120': [85.6,82.8,74.8,57.1,51,49.2,40.2,28],
      'LIBERO-PRO': [96.5,95.2,93.2,87.7,79.3,71.7,34.9,18.2,0,0],
      robosuite: [100,98.4,96.3,82.6,81,68.3],
      'BEHAVIOR-1K': [100,96,96,96,96,88,64,54],
      RoboDojo: [84.1,68.9,56.4,50.4,46.9,39.4,39,35]
    };
    const links = page.locator('.benchmark-jump a');
    assert.deepEqual(await links.evaluateAll(items => items.map(a => a.hash.slice(1))), Object.keys(scores));
    assert.deepEqual(await links.locator('strong').allTextContents(), ['85.6%','95.2%','100%','96%','84.1%']);
    await page.emulateMedia({reducedMotion:'no-preference'});
    for (const id of Object.keys(scores)) {
      await page.locator('#' + id + ' figure [data-replay]').click();
    }
    // Check an intermediate frame as well as the final label after replay.
    await page.waitForFunction(() => {
      const row = document.querySelector('#RoboDojo li');
      const fill = parseFloat(row.querySelector('i').style.getPropertyValue('--fill'));
      return fill > 0 && fill < 1;
    }, null, {timeout: 3000});
    await page.waitForFunction(() => document.querySelector('#RoboDojo li b').textContent === '84.1%');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await signal.scrollIntoViewIfNeeded();
    assert.equal(await signal.evaluate(el => el.getAnimations({subtree:true})
      .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).length), 0, 'Reduced motion keeps the traces still');
    async function check(id, expected) {
      const chart = page.locator('#' + id + ' figure');
      await chart.scrollIntoViewIfNeeded();
      const lists = chart.locator('ul:visible');
      assert.equal(await lists.count(), 1);
      const rows = await lists.locator('li').evaluateAll(items => items.map(row => [
        row.querySelector('span').textContent.trim(),
        row.querySelector('b').textContent.trim(),
        getComputedStyle(row.querySelector('i')).getPropertyValue('--score').trim()
      ]));
      assert.equal(rows.length, expected.length, id);
      rows.forEach(([label, text, bar], index) => {
        assert.ok(label);
        assert.equal(text, expected[index] + '%', id + ' ' + label);
        assert.equal(bar, text, id + ' ' + label);
      });
      assert.equal(await chart.evaluate(el => el.getAnimations({subtree:true})
        .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).length), 0);
    }
    for (const [id, values] of Object.entries(scores)) await check(id, values);
    assert.equal(await page.locator('#RoboDojo.b-study + #skill-grid + #changeover-costs').count(), 1);
    assert.ok(await page.locator('.stack-actions [href="#skill-grid"]').isVisible());
    const demo = page.locator('#skill-grid');
    const bearing = demo.locator('[data-part-view]');
    await bearing.locator('canvas').scrollIntoViewIfNeeded();
    assert.ok(await bearing.locator('canvas').isVisible());
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#skill-grid [data-part-view] canvas');
      return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(value => value > 0);
    });
    const grid = demo.locator('canvas[data-grid]');
    await grid.press('End');
    for (const [rule, count, destination] of [['sample', '70', 'Inspection'], ['batch', '84', 'Packing']]) {
      if (rule === 'batch') await demo.locator('button[data-rule="batch"]').click();
      assert.equal(await demo.getAttribute('data-rule'), rule);
      assert.equal(await demo.locator('[data-expression]').textContent(),
        rule === 'batch' ? 'batch.number % 4 == 0' : 'part.number % 5 == 0');
      assert.equal(await demo.locator('[data-inspected]').textContent(), count);
      assert.ok((await grid.getAttribute('aria-valuetext')).endsWith('Part 350 → ' + destination));
      assert.equal(await bearing.locator('[data-part-id]').textContent(), 'Part 350');
      assert.equal(await bearing.locator('[data-destination]').textContent(), destination);
    }
    for (const width of [1440,1024,940,768,390,320]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
      assert.equal(await links.locator('i:visible').count(), 5, 'All overview bars visible at ' + width);
      assert.ok(await links.evaluateAll(items => items.every(link =>
        link.style.getPropertyValue('--score') === link.querySelector('strong').textContent
      )));
    }
    for (const [style, values] of Object.entries({
      vague: [84,79.8,46.2,28.4,15.2], specific: [87.1,82.8,47.2,41.9,28.1], default: scores['RoboLab-120']
    })) {
      await page.locator('#RoboLab-120 [data-style="' + style + '"]').click();
      const active = page.locator('#RoboLab-120 [data-style][aria-pressed="true"]');
      assert.equal(await active.getAttribute('data-style'), style);
      await check('RoboLab-120', values);
    }
    await page.locator('.menu-toggle').click();
    assert.ok(await nav.isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await nav.isHidden());
    assert.deepEqual(errors, []);
    console.log('PASS: synchronized Python and dual-arm controls, bearing preview, Python rule and synchronized routing, all five benchmarks, 50 score labels and bars, replay controls, instruction styles, responsive navigation and reduced motion.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
