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
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.goto(new URL('/blog', url).href);
      for (const route of ['/blog', article]) {
        if (route === article) await page.locator('a.journal-feature').click();
        await page.waitForURL(new URL(route, url).href);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.locator('main h1').count(), 1);
        assert.equal(await page.locator('main :is(img, picture, image, .journal-art, .journal-photo)').count(), 0, route + ' contains artwork');
        assert.doesNotMatch(await page.locator('main').innerHTML(), artwork);
        assert.equal(await page.locator('.journal-sidebar').count(), 1);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route + ' overflow at ' + width);
      }
    }
    const ids = await page.locator('.journal-toc a').evaluateAll(links =>
      links.map(link => document.getElementById(link.hash.slice(1))?.id));
    assert.equal(new Set(ids).size, 5);
    assert.ok(ids.length === 5 && ids.every(Boolean));
    const active = page.locator('button[data-trial][aria-pressed="true"]');
    const jump = page.locator('.journal-jump');
    await jump.click();
    await page.locator('.journal-toc a[href="#hammer"]').click();
    assert.equal(new URL(page.url()).hash, '#hammer');
    assert.equal(await jump.getAttribute('aria-expanded'), 'false');
    const scores = page.locator('[data-trial-score]');
    for (const key of ['simple', 'hammer', 'simple']) {
      const current = page.locator('button[data-trial="' + key + '"]');
      const before = await scores.allTextContents();
      const changed = await current.getAttribute('aria-pressed') !== 'true';
      await current.click();
      assert.equal(await active.getAttribute('data-trial'), key);
      if (changed) assert.notDeepEqual(await scores.allTextContents(), before);
    }
    await page.locator('main [data-open-brief]').first().click();
    assert.ok(await page.locator('#deployment-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#brief-dialog').isHidden());
    assert.deepEqual(errors, []);
    console.log('PASS: blog navigation, sections, trial comparison, deployment dialog and responsive layout.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
