/* Technology page: visual sections, copy control, responsive layout, and no-JS safety. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-technology-tests'));
fs.mkdirSync(artifacts, { recursive: true });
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
  const pageUrl = process.env.SITE_URL ? url.replace(/\/$/, '') + '/technology' : url + 'technology.html';
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    // Sample the renderer and the visible line in the same frame, including after a pause.
    async function checkAssembly(target, name) {
      const demo = target.locator('.python-demo');
      await demo.scrollIntoViewIfNeeded();
      await target.waitForSelector('.python-demo [data-render="ready"]');
      const code = demo.locator('.assembly-code');
      assert.ok(await code.isVisible());
      const phases = await demo.evaluate(async (el) => {
        const studio = el.querySelector('[data-factory-scene]');
        const ink = el.classList.contains('cx-demo') ? 'rgb(20, 55, 197)' : 'rgb(141, 255, 237)';
        const seen = new Set();
        const until = performance.now() + 15000;
        while (seen.size < 6 && performance.now() < until) {
          await new Promise(requestAnimationFrame);
          const phase = studio.dataset.phase;
          const line = { engage: 'tighten', return: 'check' }[phase] || phase;
          const active = [...el.querySelectorAll('.assembly-code [class^="op-"]')].filter(op =>
            getComputedStyle(op).color === ink);
          if (active.length !== 1 || active[0].className !== 'op-' + line) throw Error('Wrong highlight at ' + phase);
          seen.add(phase);
        }
        return seen.size;
      });
      assert.equal(phases, 6);
      const play = demo.locator('.scene-play');
      await play.click();
      const elapsed = () => demo.locator('[data-factory-scene]').evaluate(e => e.factorySnapshot().elapsed);
      const paused = await elapsed();
      await target.waitForTimeout(300);
      assert.equal(await elapsed(), paused);
      await demo.screenshot({path:path.join(artifacts, name + '-assembly.png')});
      for (const width of [1100, 820, 320, 390]) {
        await target.setViewportSize({width,height:844});
        const fits = await demo.evaluate(el => {
          const outer = el.getBoundingClientRect();
          return ['.scene-play','.studio-caption','.assembly-code pre'].every(sel => {
            const node = el.querySelector(sel);
            const box = node.getBoundingClientRect();
            return box.left >= outer.left - 1 && box.right <= outer.right + 1 && node.scrollWidth <= node.clientWidth + 1;
          });
        });
        assert.ok(fits, name + ' demo fits at ' + width + 'px');
      }
      await demo.screenshot({path:path.join(artifacts, name + '-mobile.png')});
      await target.setViewportSize({width:1440,height:1000});
      await play.click();
      await target.waitForFunction(() => document.querySelector('.python-demo [data-factory-scene]').factorySnapshot().running);
      await target.evaluate(() => scrollTo(0,0));
    }
    await page.goto(pageUrl);
    await checkAssembly(page, 'technology');
    await page.waitForTimeout(500);
    assert.equal(await page.title(), 'Technology — Yugo Robotics');
    assert.match(await page.locator('.tech-hero h1').innerText(), /Python for\s+industrial robots/);
    await page.waitForSelector('.tech-studio[data-render="ready"]');
    assert.match(await page.locator('#training').innerText(), /AMP1/);
    assert.match(await page.locator('#training').innerText(), /GPT-6.3 Astra/);
    assert.equal(await page.locator('#main-nav > a[href="/technology"]').count(), 0);
    const platform = page.locator('#main-nav details').filter({ hasText: 'Platform' });
    await platform.locator('summary').click();
    assert.equal(await platform.locator('a[href="/technology"]').getAttribute('aria-current'), 'page');
    await page.keyboard.press('Escape');
    for (const [task, snippet] of [['kitting', 'verify_kit'], ['tending', 'ready_to_load'], ['assembly', 'tighten']]) {
      await page.locator('[data-example="' + task + '"]').click();
      assert.ok((await page.locator('#policy-code').innerText()).includes(snippet));
      assert.equal(await page.locator('#example-file').innerText(), task + '.py');
    }
    assert.equal(await page.locator('.tech-map-node').count(), 4);
    assert.equal(await page.locator('.tech-step').count(), 4);
    assert.equal(await page.locator('.tech-steps article').count(), 3);
    assert.equal(await page.locator('.tech-faq details').count(), 4);
    assert.equal(await page.locator('.tech-code-card').count(), 1);
    assert.equal(await page.locator('.site-footer').count(), 1);
    assert.equal(await page.locator('.tech-line.yugo').evaluate(el => getComputedStyle(el).animationName), 'tech-draw');
    await page.locator('[data-copy-code]').click();
    assert.equal(await page.locator('[data-copy-code]').textContent(), 'Copied');
    await page.screenshot({path:path.join(artifacts, 'technology-1440.png'), fullPage:true});

    for (const width of [1440, 1200, 1100, 900, 700, 390, 320]) {
      await page.setViewportSize({width, height:900});
      await page.waitForTimeout(120);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
    }

    await page.setViewportSize({width:390,height:900});
    await page.locator('.menu-toggle').click();
    assert.equal(await page.locator('#main-nav').evaluate(el => el.classList.contains('open')), true);
    assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'), 'true');
    await platform.locator('summary').click();
    assert.ok(await platform.locator('a[href="/technology"]').isVisible());
    await page.locator('.menu-toggle').click();
    await page.evaluate(() => scrollTo(0, 600));
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.site-header').evaluate(el => el.classList.contains('pinned')), true);

    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await page.waitForTimeout(300);
    assert.equal(await page.locator('.tech-line.yugo').evaluate(el => getComputedStyle(el).animationName), 'none');
    await page.emulateMedia({reducedMotion:'no-preference'});

    // Both routes expose the same navigation, footer and deployment controls.
    const chromeLinks = async target => target.locator('.site-header a, .site-footer a').evaluateAll(links =>
      links.map(link => [link.textContent.replace(/\s+/g,' ').trim(), link.getAttribute('href')])
    );
    await page.goto(pageUrl);
    const technologyLinks = await chromeLinks(page);
    const homepage = await browser.newPage({viewport:{width:1440,height:1000}});
    await homepage.goto(url);
    assert.equal(await homepage.locator('.cx-demo').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    await checkAssembly(homepage, 'landing');
    assert.deepEqual(await chromeLinks(homepage), technologyLinks, 'Shared site navigation and footer');
    await homepage.locator('#main-nav summary', {hasText:'Platform'}).click();
    await homepage.locator('#main-nav a[href="/technology"]').click();
    await homepage.waitForURL(/\/technology$/);
    assert.equal(await homepage.title(), 'Technology — Yugo Robotics');
    await homepage.close();
    await page.setViewportSize({width:1440,height:1000});
    await page.locator('.cx-search-toggle').click();
    await page.locator('#cx-search-menu input').fill('pricing');
    await page.locator('#cx-search-menu a[href="/#pricing"]').click();
    await page.waitForURL(/#pricing$/);
    assert.equal(await page.locator('#pricing h2').isVisible(), true);
    await page.goto(pageUrl);
    await page.locator('.site-footer [data-open-brief]').click();
    assert.equal(await page.locator('#brief-dialog').evaluate(el => el.open), true);
    await page.keyboard.press('Escape');

    // No-JavaScript fallback keeps the content and CSS layout.
    const noJs = await browser.newContext({viewport:{width:390,height:900}, javaScriptEnabled:false});
    const fallback = await noJs.newPage();
    await fallback.goto(pageUrl);
    assert.equal(await fallback.locator('.tech-hero').count(), 1);
    assert.equal(await fallback.locator('.factory-fallback').isVisible(), true);
    assert.match(await fallback.locator('.assembly-code').innerText(), /tighten/);
    assert.match(await fallback.locator('#policy-code').innerText(), /verify_kit/);
    assert.equal(await fallback.locator('.tech-step').count(), 4);
    assert.equal(await fallback.locator('.tech-faq details').count(), 4);
    await noJs.close();

    assert.deepEqual(errors, [], 'No uncaught page errors');
    console.log('PASS: synchronized Python and workcells on both pages, technology hero, system map, pipeline, runtime code, boundary, benchmark, deployment path, FAQ, footer, copy control, responsive widths, mobile menu, sticky header, reduced motion, and no-JS fallback.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
