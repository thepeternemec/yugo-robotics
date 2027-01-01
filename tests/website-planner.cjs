const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const root = path.resolve(__dirname, '../website');
const pages = {
  '/':'index.html', '/partners':'partners.html', '/pitch':'pitch/index.html',
  '/technology':'technology.html', '/benchmarks':'benchmarks.html',
  '/about':'about.html', '/blog':'blog.html', '/blog/adaptive-arms':'blog/adaptive-arms.html'
};
const mime = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png', '.jpeg':'image/jpeg' };
const server = http.createServer((req, res) => {
  const route = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, pages[route] || '.' + route);
  if (!file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) {
    return res.writeHead(404).end();
  }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

async function checkPlanner(page, route, base) {
  await page.setViewportSize({width:1280, height:720});
  await page.goto(new URL(route + '#planner', base).href);
  const planner = page.locator('#planner');
  const result = planner.locator('#time-back');
  await planner.locator('#changes').waitFor({state:'visible'});
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await result.textContent(), '2 h 40 min back per week', route);
  if (route === '/pitch') {
    assert.ok(await planner.evaluate(el => el.matches('.slide.appendix') && el.scrollHeight <= el.clientHeight + 4),
      'Planner appendix fits a laptop screen');
  }

  for (const width of [1280, 320]) {
    if (width === 320) await page.setViewportSize({width, height:640});
    assert.ok(await planner.evaluate(el => document.documentElement.scrollWidth <= innerWidth &&
      el.scrollWidth <= el.clientWidth + 1), `${route} planner overflows at ${width}px`);
    for (const field of ['changes', 'current', 'target']) {
      const box = await planner.locator('#' + field).boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1, `${route} #${field} at ${width}px`);
    }
  }

  await planner.locator('#changes').press('ArrowRight');
  await planner.locator('#current').press('ArrowRight');
  await planner.locator('#target').press('ArrowLeft');
  assert.equal(await result.textContent(), '4 h 30 min back per week', route);
  if (route === '/pitch') {
    assert.equal(new URL(page.url()).hash, '#planner');
    assert.ok(await planner.isVisible(), 'Slider keys must stay on the planner slide');
    return;
  }
  await planner.locator('[data-estimate]').click();
  const form = page.locator('#contact-form');
  await form.waitFor({state:'visible'});
  assert.equal(await form.locator('[name=downtime]').inputValue(), '50 min');
  assert.match(await form.locator('[name=message]').inputValue(), /50 to 20 minutes.*9 changeovers/);
}

(async () => {
  if (!process.env.SITE_URL) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:'reduce'});
    page.setDefaultTimeout(10000);
    await page.route('**/*', route => route.request().method() === 'GET' ? route.continue() : route.abort());
    for (const route of Object.keys(pages)) await checkPlanner(page, route, base);
    console.log('PASS: Planner calculations, responsive layout, contact drafts and pitch keyboard controls.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
