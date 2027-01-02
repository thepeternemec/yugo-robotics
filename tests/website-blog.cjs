const assert = require('node:assert/strict');
const checkMotion = require('./website-editorial-motion.cjs');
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
  if (fs.existsSync(file + '.html')) file += '.html';
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    page.setDefaultTimeout(10000);
    const article = '/blog/adaptive-arms';
    const artwork = /\b(?:skill-selection\.svg|flexible-cell\.webp)\b/i;
    page.on('request', request => {
      if (artwork.test(request.url())) errors.push('Unexpected blog artwork request: ' + request.url());
    });
    const trials = {
      simple: {scores:['9 / 9','9 / 9'], times:['26 s','182 s']},
      hammer: {scores:['3 / 9','9 / 9'], times:['143 s','403 s']}
    };
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.emulateMedia({reducedMotion:width === 320 ? 'reduce' : 'no-preference'});
      await page.goto(new URL('/blog', url).href);
      if (width !== 320) await checkMotion(page);
      for (const route of ['/blog', article]) {
        if (route === article) {
          assert.match(await page.locator('.stack-lead').innerText(), /changeover costs/i);
          const feature = page.locator('a.journal-feature');
          assert.equal(await feature.getAttribute('href'), article);
          await feature.click();
        }
        await page.waitForURL(new URL(route, url).href);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('main h1').count(), 1);
        assert.equal(await page.locator('main :is(img, picture, image, .journal-art, .journal-photo):not(.motion-workbench .factory-fallback)').count(), 0, route + ' contains artwork');
        assert.doesNotMatch(await page.locator('main').innerHTML(), artwork);
        assert.equal(await page.locator('.journal-sidebar, .journal-toc, .journal-jump').count(), 0);
        const signal = page.locator('#main .studio-signal');
        assert.ok(await signal.isVisible());
        assert.ok(await signal.evaluate(el => el.matches(':is(.company-intro,.editorial-motion) .studio-signal[aria-hidden="true"]:empty')
          && getComputedStyle(el, '::before').backgroundImage.includes('/assets/tool-traces.svg')));
        const final = page.locator('#main .tech-final');
        assert.ok(await final.locator('[data-open-brief]').isVisible());
        await final.scrollIntoViewIfNeeded();
        const trace = await page.locator('#main .tech-final.in-frame').evaluate(el => getComputedStyle(el, '::before').animationName);
        assert.equal(trace, width === 320 ? 'none' : 'trace-flow');
        assert.equal(await page.locator('#skill-grid + #planner').count(), 1);
        const linkScope = route === article ? page.locator('#code') : final;
        await linkScope.locator('a[href="#skill-grid"]').click();
        await page.waitForURL(new URL(route + '#skill-grid', url).href);
        const demo = page.locator('#skill-grid');
        const bearing = demo.locator('[data-part-view]');
        await bearing.locator('canvas').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => {
          const canvas = document.querySelector('#skill-grid [data-part-view] canvas');
          return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(value => value > 0);
        });
        if (route === article) {
          const grid = demo.locator('canvas[data-grid]');
          await grid.press('End');
          async function checkRoute(expression, destination) {
            assert.equal(await demo.locator('code [data-expression]').textContent(), expression);
            assert.equal(await bearing.locator('[data-part-id]').textContent(), 'Part 350');
            assert.equal(await bearing.locator('[data-destination]').textContent(), destination);
            assert.ok((await grid.getAttribute('aria-valuetext')).endsWith('Part 350 → ' + destination));
          }
          await checkRoute('part.number % 5 == 0', 'Inspection');
          await demo.locator('button[data-rule="batch"]').click();
          await checkRoute('batch.number % 4 == 0', 'Packing');
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' overflow at ' + width);
      }
      const active = page.locator('button[data-trial][aria-pressed="true"]');
      for (const key of ['simple', 'hammer', 'simple']) {
        await page.locator('button[data-trial="' + key + '"]').click();
        assert.equal(await active.getAttribute('data-trial'), key);
        assert.deepEqual(await page.locator('[data-trial-score]').allTextContents(), trials[key].scores);
        assert.deepEqual(await page.locator('[data-trial-time]').allTextContents(), trials[key].times);
      }
    }
    const prose = page.locator('article .journal-prose');
    assert.match(await prose.innerText(), /two changeovers/i);
    assert.ok(await prose.locator('a[href="/benchmarks#changeover-costs"]').isVisible());
    assert.ok(await prose.isVisible());
    for (const source of ['arxiv.org/html/2611.09892v1', 'code-as-policies.github.io', 'artificialanalysis.ai']) {
      assert.ok(await prose.locator('p a[href^="https://' + source + '"]').first().isVisible(), 'Missing inline reference to ' + source);
    }
    await page.locator('main [data-open-brief]').first().click();
    assert.ok(await page.locator('#deployment-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#brief-dialog').isHidden());
    await page.locator('main a[href="/blog"]').first().click();
    await page.waitForURL(new URL('/blog', url).href);
    assert.deepEqual(errors, []);
    console.log('PASS: blog navigation, changeover routing, inline references, trial comparison, deployment dialog and responsive layout.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
