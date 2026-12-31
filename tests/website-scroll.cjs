/* Landing-page scroll motion and reachability.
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
  const hero = page.locator('.hero-cell');
  await scroll(page, 0);
  const animatedVial = !reduced && await page.evaluate(async () => {
    await window.yugoScenes.cover;
    return !window.yugoScenes.lite;
  });
  const start = await hero.boundingBox();
  await scroll(page, 300);
  const moved = await hero.boundingBox();
  if (reduced) {
    assert.ok(Math.abs(moved.width - start.width) < 1 && Math.abs(moved.x - start.x) < 1, 'Reduced motion keeps the hero still');
  } else {
    assert.ok(moved.width > start.width + 1, 'Hero zooms in at ' + width + 'px');
    if (width > 900) {
      assert.ok(moved.x + moved.width / 2 < start.x + start.width / 2 - 1, 'Hero moves left');
    }
    if (animatedVial) {
      await scroll(page, height * .66);
      await page.locator('.hero-cell[data-phase="parked"]').waitFor({timeout:5000});
    }
    await scroll(page, height * 1.2);
    assert.ok((await hero.boundingBox()).width < moved.width - 1, 'Hero pulls back on exit');
  }
  await scroll(page, 0);
  const returned = await hero.boundingBox();
  assert.ok(Math.abs(returned.width - start.width) < 1, 'Hero returns to its original size');
  if (animatedVial) {
    const atTop = await hero.evaluate(el => el.factorySnapshot().elapsed);
    await page.waitForFunction(before => {
      const {running, phase, elapsed} = document.querySelector('.hero-cell').factorySnapshot();
      return running && phase !== 'parked' && elapsed > before;
    }, atTop, {timeout:5000});
  }

  const scene = page.locator('#teach');
  assert.equal(await scene.evaluate(el => el.hasAttribute('data-scroll')), !reduced);
  await scroll(page, (await scene.boundingBox()).y - 80);
  const style = (selector, key) => page.locator(selector).evaluate((el, k) => getComputedStyle(el)[k], key);
  assert.equal(await style('#teach', 'backgroundColor'), await style('#platform', 'backgroundColor'));
  assert.equal(await style('#teach .job-verb:visible', 'color'), await style('#platform h2 em', 'color'));
  const labels = await scene.locator('.job-picker label:visible').allInnerTexts();
  assert.equal(labels.length, 3);
  for (const label of labels) assert.match(label, /[a-z]{3}/i, 'Readable tool selector');
  for (const selector of ['.job-photos', '.job-picker']) {
    const box = await scene.locator(selector).boundingBox();
    assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `${selector} fits at ${width}px`);
  }

  // The selected third of the shared photo must actually cover the stage.
  // A page-wide image transform can shift the tool off screen even when the
  // correct radio and heading are visible.
  if (!reduced) {
    const {start, length} = await scene.evaluate(el => {
      const stage = el.querySelector('.job-stage');
      return {
        start: scrollY + el.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top),
        length: el.offsetHeight - stage.offsetHeight
      };
    });
    const jobs = ['weld', 'paint', 'assemble'];
    for (const index of [0, 1, 2, 0]) {
      await scroll(page, start + length * index / 2);
      assert.equal(await scene.locator('input:checked').inputValue(), jobs[index]);
      const frame = scene.locator('.job-frame[data-job="' + jobs[index] + '"]');
      const photo = frame.locator('img');
      await photo.evaluate(img => img.decode());
      const box = await frame.boundingBox(), image = await photo.boundingBox();
      const left = image.x + image.width * index / 3;
      assert.ok(left <= box.x + 1 && left + image.width / 3 >= box.x + box.width - 1);
      assert.ok(image.y <= box.y + 1 && image.y + image.height >= box.y + box.height - 1);
    }
  }

  const study = page.locator('#applications .skill-study');
  async function studyWidth(anchor, viewportY) {
    const box = await study.boundingBox();
    const top = await page.evaluate(() => scrollY) + box.y + anchor * box.height - viewportY * height;
    await scroll(page, top);
    return (await study.boundingBox()).width;
  }
  const entering = await studyWidth(0, .86);
  const centered = await studyWidth(.5, .5);
  const leaving = await studyWidth(1, .14);
  if (reduced) {
    assert.ok(Math.abs(centered - entering) < 1 && Math.abs(centered - leaving) < 1, 'Reduced motion disables study zoom');
  } else {
    assert.ok(centered > entering + 1, 'Study zooms in on entry');
    assert.ok(centered > leaving + 1, 'Study zooms out on exit');
  }

  await scroll(page, await page.evaluate(() => document.documentElement.scrollHeight));
  const footer = await page.locator('footer').boundingBox();
  assert.ok(footer.y < height && footer.y + footer.height > 0, 'Footer reachable by scrolling');
  await scroll(page, 0);
  for (const selector of ['.hero-stage .hero-primary', '.hero-stage .hero-outline']) {
    await page.locator(selector).click({trial:true});
  }
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1000}, reducedMotion:'no-preference'});
    await page.goto(url, {timeout:45000});
    await page.evaluate(() => document.fonts.ready);
    await checkScroll(page);
    await page.emulateMedia({reducedMotion:'reduce'});
    await checkScroll(page, true);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.setViewportSize({width:390,height:900});
    await checkScroll(page);
    console.log('PASS: reversible hero and study zoom, vial parking and resumption, job changes and photo alignment, reduced motion, mobile overflow, footer and hero actions.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
