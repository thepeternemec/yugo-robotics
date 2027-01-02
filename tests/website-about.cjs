const assert = require('node:assert/strict');
const checkMotion = require('./website-editorial-motion.cjs');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const mime = {'.jpeg':'image/jpeg','.webp':'image/webp','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.ttf':'font/ttf'};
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

async function checkFounders(page) {
  const founders = [
    ['Peter Nemec','/assets/peter-nemec.jpeg','https://peternemec.me','https://newsapi.ai'],
    ['Rok Benko','/assets/rok-benko.png','https://www.rokbenko.com','https://github.com/rokbenko/quackd']
  ];
  const people = page.locator('#founders article');
  assert.equal(await people.count(), founders.length);
  assert.equal(await page.locator('#founders canvas').count(), 0);
  assert.equal(await page.locator('#founders img').count(), founders.length);
  for (const [name, src, profile, work] of founders) {
    const person = people.filter({hasText:name});
    assert.equal(await person.count(), 1);
    const art = person.locator('.founder-art img');
    assert.equal(await art.getAttribute('src'), src);
    assert.equal(await art.getAttribute('alt'), name);
    await art.scrollIntoViewIfNeeded();
    await art.evaluate(img => img.decode());
    assert.equal(await art.evaluate(img => img.currentSrc), new URL(src, page.url()).href);
    assert.ok(await art.evaluate(img => img.naturalWidth >= 256 && img.naturalHeight >= 256), name);
    assert.ok(await art.isVisible() && await art.evaluate(img => img.checkVisibility({opacityProperty:true})), name);
    for (const href of [profile, work]) assert.ok(await person.locator('a[href^="' + href + '"]').isVisible());
  }
}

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
    const about = new URL('/about', url).href;
    await page.goto(about);
    await checkMotion(page);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#main-nav a[href="/about"]').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('#main > header :is(img, svg, canvas, video)').count(), 0, 'About introduction uses CSS artwork');
    for (const id of ['mission','founders']) {
      await page.locator('main a[href="#' + id + '"]').first().click();
      assert.equal(new URL(page.url()).hash, '#' + id);
      await page.waitForFunction(id => document.getElementById(id).getBoundingClientRect().top < innerHeight, id);
    }
    const mission = page.locator('#mission');
    assert.match(await page.locator('.stack-lead').innerText(), /multiple tasks.*entirely on premises/i);
    assert.ok(await mission.locator('a[href="https://github.com/rokbenko/caap"]').isVisible());
    assert.match(await mission.innerText(), /Rok Benko[’']s CaaP/);
    assert.match(await mission.innerText(), /customer interviews/i);
    assert.match(await page.locator('.stack-lead').innerText(), /changeover costs/i);
    assert.match(await mission.innerText(), /small order/i);
    await checkFounders(page);
    assert.equal(await page.locator('#skill-grid + #planner').count(), 1);
    const demo = page.locator('#skill-grid');
    assert.ok(await demo.locator('[data-part-view] canvas').isVisible());
    await demo.locator('canvas[data-grid]').press('End');
    assert.equal(await demo.locator('[data-part-id]').textContent(), 'Part 350');
    assert.equal(await demo.locator('[data-destination]').textContent(), 'Inspection');
    const signal = page.locator('#main .studio-signal');
    assert.ok(await signal.isVisible());
    assert.ok(await signal.evaluate(el => el.matches('.editorial-motion .studio-signal[aria-hidden="true"]:empty')
      && getComputedStyle(el, '::before').backgroundImage.includes('/assets/tool-traces.svg')));
    const final = page.locator('#main .tech-final');
    assert.ok(await final.locator('[data-open-contact]').isVisible());
    const trace = async () => {
      await final.scrollIntoViewIfNeeded();
      return page.locator('#main .tech-final.in-frame').evaluate(el => getComputedStyle(el, '::before').animationName);
    };
    assert.equal(await trace(), 'trace-flow');
    for (const path of ['/technology','/partners']) {
      assert.ok(await page.locator('main a[href="' + path + '"]').first().isVisible(), path);
    }
    for (const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
      const [a,b] = await page.locator('#founders .founder-art').evaluateAll(frames =>
        frames.map(frame => frame.getBoundingClientRect().toJSON()));
      assert.ok([a,b].every(box => box.width > 0 && box.height > 0 && box.left >= 0 && box.right <= width), 'Portrait bounds at ' + width);
      assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, 'Portraits overlap at ' + width);
    }
    await final.locator('[data-open-contact]').click();
    assert.ok(await page.locator('#contact-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#brief-dialog').isHidden());
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await trace(), 'none');
    assert.equal(await page.locator('main').evaluate(el => el.getAnimations({subtree:true})
      .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).length), 0);
    const fallback = await browser.newPage({javaScriptEnabled:false, viewport:{width:390,height:900}});
    await fallback.goto(about);
    await checkFounders(fallback);
    assert.equal(await fallback.locator('#skill-grid code [data-expression]').innerText(), 'part.number % 5 == 0');
    assert.equal(await fallback.locator('#skill-grid button:visible').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: About navigation, mission, founder portraits with and without JS, links, contact dialog, responsive layout and reduced motion.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
