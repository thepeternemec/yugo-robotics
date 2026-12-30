const assert = require('node:assert/strict');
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
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('#main-nav a[href="/about"]').getAttribute('aria-current'), 'page');
    assert.equal(await page.locator('#main > header :is(img, svg, canvas, video)').count(), 0, 'About introduction stays text only');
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
    const people = page.locator('#founders article');
    assert.equal(await people.count(), 2);
    const founders = [
      ['Peter Nemec','https://peternemec.me','https://newsapi.ai'],
      ['Rok Benko','https://www.rokbenko.com','https://github.com/rokbenko/quackd']
    ];
    const artwork = new Set();
    for (const [name, profile, work] of founders) {
      const person = people.filter({hasText:name});
      assert.equal(await person.count(), 1);
      const portrait = person.locator('.portrait');
      await portrait.scrollIntoViewIfNeeded();
      const photo = portrait.locator('img');
      await photo.evaluate(img => img.decode());
      assert.equal(await photo.getAttribute('alt'), name);
      const canvas = portrait.locator('canvas');
      await canvas.waitFor({state:'visible'});
      assert.equal(await canvas.getAttribute('aria-hidden'), 'true');
      const pixels = await canvas.evaluate(el => {
        const style = getComputedStyle(el);
        const {data} = el.getContext('2d').getImageData(0, 0, el.width, el.height);
        return {
          pixelated: style.imageRendering === 'pixelated' && el.clientWidth > el.width && Number(style.opacity) > 0,
          colors: new Set(new Uint32Array(data.buffer)).size,
          image: el.toDataURL()
        };
      });
      assert.ok(pixels.pixelated && pixels.colors > 1, name + ' has visible pixel artwork');
      artwork.add(pixels.image);
      for (const href of [profile, work]) assert.ok(await person.locator('a[href^="' + href + '"]').isVisible());
    }
    assert.equal(artwork.size, 2, 'Founder portraits are distinct');
    for (const path of ['/technology','/partners']) {
      assert.ok(await page.locator('main a[href="' + path + '"]').first().isVisible(), path);
    }
    for (const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
    }
    await page.locator('main [data-open-contact]').first().click();
    assert.ok(await page.locator('#contact-panel').isVisible());
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#brief-dialog').isHidden());
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.locator('main').evaluate(el => el.getAnimations({subtree:true})
      .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).length), 0);
    const fallback = await browser.newPage({javaScriptEnabled:false, viewport:{width:390,height:900}});
    await fallback.goto(about);
    for (const [name] of founders) {
      const photo = fallback.locator('#founders .portrait img[alt="' + name + '"]');
      await photo.scrollIntoViewIfNeeded();
      await photo.evaluate(img => img.decode());
      assert.ok(await photo.isVisible() && await photo.evaluate(img => Number(getComputedStyle(img).opacity) > 0), name);
    }
    assert.deepEqual(errors, []);
    console.log('PASS: About navigation, mission, founders, pixel portraits, no-JS photos, links, contact dialog, responsive layout and reduced motion.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
