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

async function checkPlanner(page, route, base) {
  await page.setViewportSize({width:1280, height:720});
  await page.goto(new URL(route + '#planner', base).href);
  const example = page.locator('#planner');
  await example.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const pilot = ['/', '/technology', '/pitch'].includes(route);
  if (pilot) {
    const review = page.locator(route === '/pitch' ? 'article#planner > .pilot-review' : 'section#planner.pilot-review');
    assert.equal((await review.locator('#review-title').textContent()).trim(), 'Evaluate Yugo on your line.', route);
    assert.deepEqual(await review.locator('ol > li > h3').allTextContents(),
      ['Establish a baseline', 'Run an on-site pilot', 'Review the business case'], route);
    assert.equal(await page.locator('.time-screen, .time-digits').count(), 0, route);
    assert.doesNotMatch(await page.locator('main').innerText(), /130\s+hours/i);
  } else {
    assert.equal(await example.locator('a,button,input,select,textarea,[tabindex]').count(), 0, route);
    assert.match(await example.innerText(), /130 hours a year/);
    assert.equal(await example.locator('.time-digits').getAttribute('aria-label'), '2 hours and 30 minutes');
    assert.deepEqual(await example.locator('.time-digits span').allTextContents(), ['02', '30'], 'Reduced motion shows the final time');
    assert.match(await example.locator('.annual-value').innerText(), /130 hours × hourly cost/i);
  }
  if (route === '/pitch') {
    assert.ok(await example.evaluate(el => el.scrollHeight <= el.clientHeight + 4), 'Laptop slide fit');
  }
  for (const width of [1280, 320]) {
    if (width === 320) await page.setViewportSize({width, height:640});
    assert.ok(await example.evaluate(el => document.documentElement.scrollWidth <= innerWidth &&
      el.scrollWidth <= el.clientWidth + 1), route + ' at ' + width);
  }
  const dialog = page.locator('#brief-dialog');
  if (pilot) {
    await example.locator('button[data-open-brief]').click();
    assert.ok(await dialog.locator('#deployment-panel').isVisible());
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
  }
  await page.locator(route === '/pitch' ? '.pitch-contact' : '.site-footer [data-open-contact]').click();
  for (const id of ['contact', 'brief']) {
    if (id === 'brief') await dialog.locator('#deployment-tab').click();
    const form = dialog.locator('#' + id + '-form');
    assert.equal(await form.locator('[name=downtime]').inputValue(), '');
    assert.equal(await form.locator('[name=changeoverCost]').inputValue(), '');
    assert.equal(await form.locator('[name=savingsEstimate]').isDisabled(), true);
    assert.equal(await form.locator('details[open]').count(), 0, 'No preset savings');
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
}

async function checkClockMotion(page, base) {
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.setViewportSize({width:390, height:844});
  await page.goto(new URL('/partners', base).href);
  const [first, revisit] = await page.locator('.time-screen').evaluate(async screen => {
    await document.fonts.ready;
    const digits = [...screen.querySelectorAll('.time-digits span')];
    const bars = [...screen.querySelectorAll('.time-bars div')];
    async function watch(ms) {
      screen.scrollIntoView({block:'center', behavior:'instant'});
      const frames = [];
      const until = performance.now() + ms;
      while (performance.now() < until) {
        await new Promise(requestAnimationFrame);
        frames.push([digits.map(el => el.textContent).join(':'),
          ...bars.map(el => parseFloat(getComputedStyle(el, '::after').backgroundSize))]);
      }
      return frames;
    }
    const first = await watch(2200);
    window.scrollTo({top:0, behavior:'instant'});
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return [first, await watch(500)];
  });
  assert.ok(first.some(([time, current, target]) => time !== '02:30' && time !== '00:00' &&
    current > 0 && current < 100 && target > 0 && target < 66.6667), 'Clock and bars animate together');
  assert.deepEqual(first.at(-1), ['02:30', 100, 66.6667]);
  for (const frame of revisit) assert.deepEqual(frame, first.at(-1), 'Clock stays finished on re-entry');
}

async function checkSession(page, base) {
  await page.locator('.site-footer [data-open-contact]').click();
  const form = page.locator('#contact-form');
  const rate = form.locator('[data-rate]');
  const total = form.locator('summary span');
  const message = form.locator('[name=message]');
  await message.fill('Test with our existing gripper.');
  await form.locator('[name=downtime]').fill('50 min');
  await form.locator('summary').click();
  await form.locator('[data-frequency]').fill('9');
  await form.locator('[data-target]').fill('20');
  assert.match(await form.locator('.estimate-note').innerText(), /4 h 30 min/);
  assert.equal(await total.innerText(), 'Time only');
  await rate.fill('100');
  assert.equal(await total.innerText(), '€23,400');
  assert.equal(await form.locator('[name=changeoverCost]').inputValue(), '€83.33 (downtime only)');
  await rate.fill('-3');
  assert.ok(await form.locator('[name=savingsEstimate]').isDisabled());
  assert.equal(await form.locator('[name=changeoverCost]').inputValue(), '');
  await rate.fill('100,50');
  await form.locator('[data-currency]').selectOption('GBP');
  assert.equal(await total.innerText(), '£23,517');
  assert.equal(await message.inputValue(), 'Test with our existing gripper.');
  assert.ok(await page.locator('#brief-dialog').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  await page.locator('#deployment-tab').click();
  const brief = page.locator('#brief-form');
  assert.equal(await brief.locator('summary span').innerText(), '£23,517');
  assert.match(await brief.locator('[name=savingsEstimate]').inputValue(), /52 weeks/);
  await page.goto(new URL('/pitch#planner', base).href);
  await page.locator('.pitch-contact').click();
  assert.equal(await total.innerText(), '£23,517');
  await form.locator('[name=changeoverCost]').fill('Our own estimate');
  await form.locator('[data-currency]').selectOption('USD');
  assert.match(await total.innerText(), /\$23,517/);
  await rate.fill('');
  assert.equal(await form.locator('[name=changeoverCost]').inputValue(), 'Our own estimate');
  assert.doesNotMatch(await form.locator('[name=savingsEstimate]').inputValue(), /[$£€]/);
  assert.equal(new URL(page.url()).hash, '#planner');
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
    await checkClockMotion(page, base);
    console.log('PASS: Homepage, technology and pitch pilot reviews, read-only examples, mobile clock and bars, reduced motion, form estimates, session reuse and manual edits.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
