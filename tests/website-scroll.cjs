/* Landing, Technology and pitch scroll motion and reachability.
 * PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chrome \
 * node tests/website-scroll.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const mime = {'.webp':'image/webp','.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server = http.createServer((request, response) => {
  let file;
  try { file = path.resolve(root, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname)); }
  catch { response.writeHead(400).end(); return; }
  if (file !== root && !file.startsWith(root + path.sep)) { response.writeHead(403).end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { response.writeHead(404).end(); return; }
  response.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(response);
});

async function scroll(page, top) {
  const fits = await page.evaluate(async top => {
    window.scrollTo({top, behavior:'instant'});
    for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
    return document.documentElement.scrollWidth <= innerWidth;
  }, top);
  assert.ok(fits, `No horizontal overflow at ${page.viewportSize().width}px, scroll position ${top}`);
}

async function checkScroll(page, reduced = false) {
  const {width, height} = page.viewportSize();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),
    reduced ? 'auto' : 'smooth', 'Native anchor scrolling respects reduced motion');
  assert.deepEqual(await page.locator('#main section[id]:visible').evaluateAll(sections => sections.map(el => el.id)),
    ['skill-grid', 'cell', 'platform', 'teach', 'applications', 'origin', 'technology', 'performance',
      'business-case', 'planner', 'questions', 'pilot'], 'Full homepage in reading order');
  assert.deepEqual(await page.locator('.hero-rail a:visible').evaluateAll(links => links.map(link => link.hash)),
    ['#skill-grid', '#cell', '#business-case']);
  assert.deepEqual(await page.locator('#platform .cx-demo-rail [role=tab]:visible').evaluateAll(tabs => tabs.map(tab => tab.dataset.step)),
    ['task', 'policy', 'review', 'execute', 'verify', 'log']);
  assert.deepEqual(await page.locator('#technology .cx-feature-tabs [role=tab]:visible').evaluateAll(tabs => tabs.map(tab => tab.dataset.featureTab)),
    ['policy', 'review', 'runtime']);

  const hero = page.locator('.hero-cell');
  await scroll(page, 0);
  const start = await hero.boundingBox();
  const startY = await page.evaluate(() => scrollY);
  await scroll(page, 300);
  const moved = await hero.boundingBox();
  const movedY = await page.evaluate(() => scrollY);
  assert.ok(Math.abs(movedY - startY) >= 290 && Math.abs(start.y - moved.y - (movedY-startY)) < 2,
    'The hero scrolls with the document ' + JSON.stringify({width, reduced, start, moved, startY, movedY}));
  assert.ok(Math.abs(moved.width - start.width) < 1 && Math.abs(moved.x - start.x) < 1,
    'Scrolling leaves the hero scale and horizontal position unchanged');

  const scene = page.locator('#teach');
  assert.ok(await scene.evaluate(el => !el.matches('[data-scroll], [data-scroll-jobs]') &&
    getComputedStyle(el.querySelector('.job-stage')).position !== 'sticky'), 'The tool picker stays in document flow');
  await scroll(page, await scene.evaluate(el => scrollY + el.getBoundingClientRect().top - 80));
  const labels = await scene.locator('.job-picker label:visible').allInnerTexts();
  assert.equal(labels.length, 3);
  for (const label of labels) assert.match(label, /[a-z]{3}/i, 'Readable tool selector');
  for (const selector of ['.job-photos', '.job-picker']) {
    const box = await scene.locator(selector).boundingBox();
    assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `${selector} fits at ${width}px`);
  }

  // Each selected third of the shared photo must fill its frame.
  const jobs = ['weld', 'paint', 'assemble'];
  for (const [index, job] of jobs.entries()) {
    await scene.locator(`input[value="${job}"]`).check();
    const frame = scene.locator(`.job-frame[data-job="${job}"]`);
    await frame.waitFor({state:'visible'});
    assert.ok(await frame.evaluate(async (el, index) => {
      const photo = el.querySelector('img');
      await photo.decode();
      const box = el.getBoundingClientRect(), image = photo.getBoundingClientRect();
      const left = image.x + image.width * index / 3;
      return left <= box.x + 1 && left + image.width / 3 >= box.right - 1 &&
        image.y <= box.y + 1 && image.bottom >= box.bottom - 1;
    }, index), job + ' photo fills its frame');
  }
  await scene.locator('input:checked').blur();
  const top = await scene.evaluate(el => scrollY + el.getBoundingClientRect().top);
  await scroll(page, top + 150);
  assert.equal(await scene.locator('input:checked').inputValue(), 'assemble');
  if (reduced) assert.ok(await scene.locator('.job-playback').isHidden());

  const study = page.locator('#applications .skill-study');
  await scroll(page, await study.evaluate(el => scrollY + el.getBoundingClientRect().top - innerHeight * .85));
  const entering = await study.boundingBox();
  await scroll(page, await study.evaluate(el => scrollY + el.getBoundingClientRect().top - (innerHeight - el.offsetHeight) / 2));
  assert.ok(Math.abs((await study.boundingBox()).width - entering.width) < 1, 'The study stays at a consistent scale');

  const planner = page.locator('#business-case #planner.pilot-review');
  assert.equal(await planner.locator('ol > li:visible').count(), 3);
  await scroll(page, await planner.evaluate(el => scrollY + el.getBoundingClientRect().top - 100));
  const heading = await planner.locator('h2').boundingBox();
  assert.ok(heading.y >= 0 && heading.y + heading.height <= height, 'Pilot review reachable by scrolling');

  await scroll(page, await page.evaluate(() => document.documentElement.scrollHeight));
  const footer = await page.locator('footer').boundingBox();
  assert.ok(footer.y < height && footer.y + footer.height > 0, 'Footer reachable by scrolling');
  await scroll(page, top - 80);
  assert.equal(await scene.locator('input:checked').inputValue(), 'assemble', 'Revisiting does not reset a chosen job');
  await scroll(page, 0);
  await page.locator('button.hero-outline').click();
  const dialog = page.locator('#brief-dialog');
  await dialog.locator('#contact-panel').waitFor({state:'visible'});
  assert.equal(await dialog.locator('#contact-tab').getAttribute('aria-selected'), 'true');
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});

  await page.locator('.hero-primary[href="#skill-grid"]').click();
  await page.waitForFunction(() => {
    const box = document.querySelector('#skill-grid').getBoundingClientRect();
    return location.hash === '#skill-grid' && box.top < innerHeight / 2 && box.bottom > 0;
  });
}

async function checkTechnologyAndPitch(browser, url) {
  const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, isMobile:true});
  page.setDefaultTimeout(7500);
  await page.goto(new URL('/technology.html', url).href);
  await page.locator('#architecture a[href="#skill-grid"]').click();
  await page.waitForFunction(() => {
    const top = document.querySelector('#skill-grid').getBoundingClientRect().top;
    return top >= document.querySelector('.site-header').getBoundingClientRect().bottom && top < 105;
  });
  assert.equal(await page.locator('#skill-grid .t-intro').evaluate(el => getComputedStyle(el).animationName), 'enter-section');
  for (const demo of ['.routing-demo', '.policy-demo', '.recovery-lab']) {
    assert.equal(await page.locator(demo).evaluate(el => getComputedStyle(el).scale), 'none');
  }
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('#skill-grid .t-intro').evaluate(el => getComputedStyle(el).animationName), 'none');

  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.goto(new URL('/pitch/#performance', url).href);
  const slide = page.locator('#presentation > .slide:not([hidden])');
  assert.equal(await slide.getAttribute('id'), 'performance');
  assert.equal(await slide.evaluate(el => getComputedStyle(el).scrollBehavior), 'smooth');
  assert.ok(await slide.evaluate(el => el.scrollHeight > el.clientHeight), 'Tall demo can scroll');
  await slide.evaluate(el => el.scrollTo({top:el.scrollHeight}));
  await page.waitForFunction(() => {
    const el = document.getElementById('performance');
    return el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 1;
  });
  assert.equal(await slide.getAttribute('id'), 'performance');
  await page.locator('.next-slide').click();
  await page.locator('.prev-slide').click();
  assert.equal(await slide.evaluate(el => el.scrollTop), 0);
  assert.equal(await slide.evaluate(el => el.scrollWidth <= el.clientWidth), true);

  await page.setViewportSize({width:1440,height:900});
  await page.keyboard.press('Home');
  await page.locator('#vision .studio-slot').dispatchEvent('wheel', {deltaY:125});
  assert.equal(await slide.getAttribute('id'), 'vision');
  await page.waitForTimeout(250);
  await page.evaluate(() => {
    for (const deltaY of [40,50,90,120]) {
      document.querySelector('.slide:not([hidden])').dispatchEvent(new WheelEvent('wheel', {deltaY, bubbles:true}));
    }
  });
  assert.equal(await slide.getAttribute('id'), 'problem', 'Momentum never skips slides');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await slide.evaluate(el => getComputedStyle(el).scrollBehavior), 'auto');
  await page.close();
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  try {
    // Each run starts at the top, independent of the preceding anchor's smooth scroll.
    for (const [width, height, reduced] of [[1440,1000,false], [1440,1000,true], [390,900,false]]) {
      const page = await browser.newPage({viewport:{width,height}, reducedMotion:reduced?'reduce':'no-preference'});
      await page.goto(url, {timeout:45000});
      await page.evaluate(() => document.fonts.ready);
      await checkScroll(page, reduced);
      await page.close();
    }
    await checkTechnologyAndPitch(browser, url);
    console.log('PASS: Technology introductions, deck scrolling and momentum, natural scrolling, stable job selection and photo alignment, reduced motion, mobile overflow, footer and hero actions.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
