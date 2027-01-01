// Shared inquiry dialog on a lightweight page. Never use a remote site or delivery service.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2',
  '.webp':'image/webp', '.png':'image/png', '.jpeg':'image/jpeg', '.svg':'image/svg+xml'};
const server = http.createServer((req, res) => {
  const file = path.resolve(root, '.' + new URL(req.url, 'http://localhost').pathname);
  const type = mime[path.extname(file)];
  if (req.method !== 'GET' || !file.startsWith(root + path.sep) || !type || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader('Content-Type', type);
  fs.createReadStream(file).pipe(res);
});

(async () => {
  const browser = process.env.WK ? await webkit.launch() :
    await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin = 'http://127.0.0.1:' + server.address().port;
    const api = origin + '/api/contact';
    const page = await browser.newPage({viewport:{width:1440,height:900}, serviceWorkers:'block'});
    page.setDefaultTimeout(6000);
    const validation = 'Test validation error';
    let attempts = 0;
    await page.context().route('**/*', route => {
      const request = route.request();
      if (request.url() === api) return ++attempts === 2
        ? route.fulfill({status:422, json:{ok:false, error:validation}})
        : route.fulfill({json:{ok:true}});
      return new URL(request.url()).origin === origin && request.method() === 'GET' ? route.continue() : route.abort();
    });
    await page.goto(origin + '/about.html');
    const dialog = page.locator('#brief-dialog');
    const contact = page.locator('main .tech-final [data-open-contact]');
    const deployment = page.locator('.site-footer [data-open-brief]');
    const focused = el => el === document.activeElement;
    async function switchTab(key, id) {
      await page.keyboard.press(key);
      const tab = dialog.locator('#' + id + '-tab');
      assert.ok(await tab.evaluate(focused));
      assert.equal(await tab.getAttribute('aria-selected'), 'true');
      assert.ok(await dialog.locator('#' + id + '-panel').isVisible());
      assert.equal(await dialog.locator('[role="tabpanel"]:visible').count(), 1);
    }
    async function submit(form, kind, fields, reject = false) {
      const button = form.locator('[type="submit"]');
      const [response] = await Promise.all([page.waitForResponse(api), button.click()]);
      const request = response.request();
      assert.equal(request.method(), 'POST');
      assert.match(request.headers()['content-type'], /^application\/json/);
      const {requestId, ...body} = request.postDataJSON();
      assert.ok(requestId);
      assert.deepEqual(body, {...fields, kind, website:''});
      await form.locator('[type="submit"]:enabled').waitFor();
      const status = form.locator('.form-status[role="status"]');
      await status.waitFor();
      const notice = (await status.textContent()).trim();
      if (reject) {
        assert.ok(notice.includes(validation));
        for (const [name, value] of Object.entries(fields)) assert.equal(await form.locator('[name="' + name + '"]').inputValue(), value);
      } else {
        assert.ok(notice && !notice.includes(validation));
        assert.equal(await form.locator('[name="email"]').inputValue(), '');
      }
    }
    const estimates = {changeoverCost:'Amount pending', downtime:'Half an hour'};
    for (const name of Object.keys(estimates)) {
      const inputs = dialog.locator('input[name="' + name + '"]');
      assert.equal(await inputs.count(), 2);
      assert.ok(await inputs.evaluateAll(nodes => nodes.every(node => !node.required && node.maxLength === 120)));
    }
    const person = {name:'Sam Example', email:'sam@example.test', organization:'Example'};
    await contact.press('Enter');
    assert.ok(await dialog.locator('#contact-panel').isVisible());
    assert.ok(await dialog.evaluate(el => el.contains(document.activeElement)));
    await dialog.locator('#contact-tab').focus();
    await switchTab('ArrowRight', 'deployment');
    await switchTab('ArrowLeft', 'contact');
    const message = {...person, ...estimates, message:'Please send details about local execution.'};
    const form = dialog.locator('#contact-form');
    for (const [name, value] of Object.entries(message)) await form.locator('[name="' + name + '"]').fill(value);
    await submit(form, 'contact', message);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    assert.ok(await contact.evaluate(focused));

    await page.emulateMedia({reducedMotion:'reduce'});
    await page.setViewportSize({width:320,height:640});
    assert.ok(await deployment.isVisible());
    await deployment.press('Enter');
    const brief = dialog.locator('#brief-form');
    await brief.waitFor();
    assert.ok(await dialog.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight &&
        el.scrollWidth <= el.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth &&
        !el.getAnimations({subtree:true}).some(a => a.playState === 'running' && a.effect.getTiming().duration > 1);
    }), 'The reduced-motion dialog fits a narrow phone and stays still');
    await brief.locator('[name=downtime]').fill('50 min');
    await brief.locator('summary').click();
    await brief.locator('[data-frequency]').fill('8');
    await brief.locator('[data-target]').fill('25');
    await brief.locator('[data-rate]').fill('120');
    const task = {...person, robots:'2', setup:'Bench and grippers', location:'Berlin', hours:'Day shift',
      task:'Sort fittings by size'};
    for (const [name, value] of Object.entries(task)) await brief.locator('[name="' + name + '"]').fill(value);
    [task.timeline] = await brief.locator('[name="timeline"]').selectOption({index:1});
    task.changeoverCost = '€100 (downtime only)';
    task.downtime = '50 min';
    task.success = 'We want to reduce downtime from 50 to 25 minutes per changeover.';
    task.savingsEstimate = '8 changeovers per week, from 50 to 25 minutes each. Estimated time saved per week is 3 h 20 min. At €120 per hour, estimated annual savings are €20,800 over 52 weeks, before fees.';
    await submit(brief, 'deployment', task, true);
    await submit(brief, 'deployment', task);
    // A successful submission clears the previous draft but leaves the planner usable.
    await dialog.locator('#contact-tab').click();
    for (const [name, value] of Object.entries(person)) await form.locator('[name="' + name + '"]').fill(value);
    await submit(form, 'contact', {...person, changeoverCost:task.changeoverCost, downtime:task.downtime,
      message:task.success, savingsEstimate:task.savingsEstimate});
    assert.equal(attempts, 4);
    await dialog.locator('.close-dialog').click();
    await dialog.waitFor({state:'hidden'});
    assert.ok(await deployment.evaluate(focused));
    console.log('PASS: local inquiry payloads, validation retry, tab navigation, phone layout, reduced motion and focus.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
