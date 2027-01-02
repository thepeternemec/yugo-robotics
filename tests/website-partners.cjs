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
    const partners = new URL('/partners', url).href;
    await page.goto(partners);
    await checkMotion(page);
    await page.evaluate(() => document.fonts.ready);
    const main = page.locator('main');
    assert.match(await main.locator('h1').innerText(), /partner/i);
    assert.match(await main.locator('.stack-lead').innerText(), /changeover costs/i);
    assert.match(await main.locator('.partner-options').innerText(), /last good part.*first good part/i);
    assert.match(await main.locator('.tech-final').innerText(), /setup fee.*subscription/i);
    assert.equal(await main.locator('img:not(.motion-workbench .factory-fallback), picture, :is(svg, canvas):not(#skill-grid *, .motion-workbench *), video, iframe, object, model-viewer').count(), 0, 'Partners uses CSS artwork outside the simulations');
    assert.ok(await main.evaluate(el => [el, ...el.querySelectorAll('*')].every(node =>
      !getComputedStyle(node).backgroundImage.includes('url('))), 'Keep background artwork on pseudo-elements');
    assert.ok(await main.evaluate(el => {
      const background = [el, document.body, document.documentElement]
        .map(node => getComputedStyle(node).backgroundColor)
        .find(color => color !== 'rgba(0, 0, 0, 0)');
      return background && background.match(/\d+/g).slice(0, 3).every(value => Number(value) < 90);
    }), 'Partners has a dark background');

    assert.equal(await main.locator('#skill-grid + #planner').count(), 1);
    const demo = main.locator('#skill-grid');
    assert.ok(await demo.locator('[data-part-view] canvas').isVisible());
    assert.equal(await demo.locator('canvas[data-grid]:visible, canvas[data-reference]:visible').count(), 2);
    await demo.locator('button[data-rule="batch"]').click();
    assert.equal(await demo.locator('code [data-expression]').textContent(), 'batch.number % 4 == 0');
    assert.equal(await demo.locator('[data-inspected]').textContent(), '84');

    const example = main.locator('#planner');
    assert.match(await example.innerText(), /130 hours a year/);
    assert.equal(await example.locator('input,button,select,a').count(), 0);

    for (const [role, prompt] of [['manufacturer', /products share a line/i], ['integrator', /robot brands/i]]) {
      const choice = main.getByRole('button', {name:new RegExp('^' + role + 's$', 'i')});
      await choice.click();
      assert.equal(await choice.getAttribute('aria-pressed'), 'true');
      assert.equal(await main.locator('.partner-options article:visible').count(), 1);
      await main.locator('button[data-partner="' + role + '"]').click();
      const hint = page.locator('#contact-panel #brief-title + p');
      assert.ok(await hint.isVisible());
      assert.match(await hint.innerText(), prompt);
      await page.keyboard.press('Escape');
      await page.locator('#brief-dialog').waitFor({state:'hidden'});
    }
    const contact = main.locator('[data-partner=integrator]');
    await contact.click();
    const message = page.locator('#contact-form [name=message]');
    await message.fill('Please keep my notes.');
    await page.keyboard.press('Escape');
    await contact.click();
    assert.equal(await message.inputValue(), 'Please keep my notes.');
    await page.keyboard.press('Escape');

    const signal = page.locator('#main .studio-signal');
    assert.ok(await signal.isVisible());
    assert.ok(await signal.evaluate(el => el.matches('.editorial-motion .studio-signal[aria-hidden="true"]:empty')
      && getComputedStyle(el, '::before').backgroundImage.includes('/assets/tool-traces.svg')));
    const final = page.locator('#main .tech-final');
    assert.ok(await final.locator('[data-open-brief]').isVisible());
    const trace = async () => {
      await final.scrollIntoViewIfNeeded();
      return page.locator('#main .tech-final.in-frame').evaluate(el => getComputedStyle(el, '::before').animationName);
    };
    assert.equal(await trace(), 'trace-flow');
    assert.equal(await final.evaluate(el => getComputedStyle(el, '::before').animationIterationCount), 'infinite');
    await page.locator('#planner').scrollIntoViewIfNeeded();
    await page.locator('#main .tech-final:not(.in-frame)').waitFor({state:'attached'});
    for (const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Overflow at ' + width);
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload();
    await main.locator('.trial-pick button[aria-controls="integration-trial"]').click();
    await main.locator('#integration-trial').scrollIntoViewIfNeeded();
    assert.equal(await trace(), 'none');
    assert.equal(await main.evaluate(el => el.getAnimations({subtree:true})
      .filter(a => a.playState === 'running' && a.effect.getTiming().duration > 1).length), 0);
    const fallback = await browser.newPage({javaScriptEnabled:false, viewport:{width:390,height:900}});
    await fallback.goto(partners);
    assert.ok(await fallback.locator('main a[href="mailto:contact@yugorobotics.com"]').isVisible());
    assert.equal(await fallback.locator('main [data-partner]:visible').count(), 0);
    assert.equal(await fallback.locator('.partner-options article:visible').count(), 2);
    assert.equal(await fallback.locator('#planner input:visible').count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS: Partner example, trial switch, draft preservation, trace artwork, responsive layout, reduced motion and no-JS email fallback.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
