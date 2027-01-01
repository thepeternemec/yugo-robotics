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
  if (req.method !== 'GET' || !file.startsWith(root + path.sep) || !fs.statSync(file, {throwIfNoEntry:false})?.isFile()) {
    return res.writeHead(404).end();
  }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});

const sample = {changes:8, current:45, target:25, saved:'2 h 40 min'};
const estimate = {changes:9, current:50, target:20, saved:'4 h 30 min'};

async function checkDrafts(page, source, expected) {
  const url = page.url();
  const dialog = page.locator('#brief-dialog');
  for (const [kind, field] of [['contact', 'message'], ['brief', 'success']]) {
    const button = source === '#planner' && kind === 'contact' ? '[data-estimate]' : '[data-open-' + kind + ']';
    await page.locator(source + ' ' + button).click();
    const form = dialog.locator('#' + kind + '-form');
    await form.waitFor({state:'visible'});
    const label = `${url} ${source} ${kind}`;
    assert.equal(page.url(), url, label);
    assert.equal(await form.locator('[name=changeoverCost]').inputValue(), '', label);
    const downtime = await form.locator('[name=downtime]').inputValue();
    const text = await form.locator('[name=' + field + ']').inputValue();
    if (expected) {
      assert.equal(downtime, expected.current + ' min', label);
      assert.match(text, new RegExp(`\\b${expected.changes} (weekly changeovers|changeovers.{0,8}week)`, 'i'), label);
      assert.match(text, new RegExp(`\\b${expected.target} min`), label);
      assert.ok(text.includes(expected.saved), label + ': ' + text);
      assert.doesNotMatch(text, /[$€£]|\b(USD|EUR|GBP)\b/i, label);
    } else {
      assert.equal(downtime, '', label);
      assert.equal(text, '', label);
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
  }
}

async function checkPlanner(page, route, base) {
  await page.setViewportSize({width:1280, height:720});
  await page.goto(new URL(route + '#planner', base).href);
  const planner = page.locator('#planner');
  const result = planner.locator('#time-back');
  await planner.locator('#changes').waitFor({state:'visible'});
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await result.textContent(), '2 h 40 min back per week', route);
  if (route === '/') {
    await checkDrafts(page, '.site-footer', null);
    await checkDrafts(page, '#planner', sample);
  }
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
  } else {
    await checkDrafts(page, '.site-footer', estimate);
  }
  await checkDrafts(page, '#planner', estimate);
}

async function checkSession(page, base) {
  // Carry the last site's estimate into the deck and a revised estimate back out.
  await page.goto(new URL('/pitch#planner', base).href);
  assert.equal(await page.locator('#time-back').textContent(), estimate.saved + ' back per week');
  await checkDrafts(page, '#planner', estimate);
  await page.locator('#current').press('ArrowRight');
  await page.goto(new URL('/about', base).href);
  const revised = {...estimate, current:55, saved:'5 h 15 min'};
  assert.equal(await page.locator('#time-back').textContent(), revised.saved + ' back per week');
  await checkDrafts(page, '.site-footer', revised);

  // User edits survive another adjustment, while untouched fields keep updating.
  const dialog = page.locator('#brief-dialog');
  const message = dialog.locator('[name=message]');
  const downtime = dialog.locator('#brief-form [name=downtime]');
  await page.locator('#planner [data-estimate]').click();
  await message.fill('Test with our existing gripper.');
  await dialog.locator('#deployment-tab').click();
  await downtime.fill('One hour on line A');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  await page.locator('#current').press('ArrowLeft');
  await page.locator('#planner [data-open-brief]').click();
  assert.equal(await downtime.inputValue(), 'One hour on line A');
  assert.ok((await dialog.locator('[name=success]').inputValue()).includes(estimate.saved));
  await dialog.locator('#contact-tab').click();
  assert.equal(await message.inputValue(), 'Test with our existing gripper.');
  assert.equal(await dialog.locator('#contact-form [name=downtime]').inputValue(), '50 min');
}

(async () => {
  if (!process.env.SITE_URL) await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    const page = await browser.newPage({reducedMotion:'reduce', serviceWorkers:'block'});
    page.setDefaultTimeout(10000);
    await page.route('**/*', route => route.request().method() === 'GET' ? route.continue() : route.abort());
    for (const route of Object.keys(pages)) {
      if (route !== '/') await page.evaluate(() => sessionStorage.clear());
      await checkPlanner(page, route, base);
    }
    await checkSession(page, base);
    console.log('PASS: Planner calculations, layout, both inquiry drafts, session reuse, manual edits and pitch controls.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
