/* Pitch deck navigation, slide fit, and responsive checks.
 * PLAYWRIGHT_PATH=/absolute/path/to/playwright CHROMIUM_PATH=/absolute/path/to/chrome \
 * node tests/website-pitch.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '../website');
const artifacts = path.resolve(process.env.ARTIFACTS_DIR || path.join(require('node:os').tmpdir(), 'yugo-pitch-tests'));
fs.mkdirSync(artifacts, { recursive: true });
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpeg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2'};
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

async function checkJobs(page, {animated = false} = {}) {
  const slide = page.locator('#solution');
  const choices = slide.locator('.job-picker input[type="radio"]');
  const checked = slide.locator('.job-picker input:checked');
  const canvas = slide.locator('.job-photos canvas');
  const playback = slide.locator('.job-playback');
  const jobs = ['weld', 'paint', 'assemble'];
  assert.deepEqual(await choices.evaluateAll(inputs => inputs.map(input => input.value)), jobs);

  if (animated) {
    // Let the slide demonstrate a job change before taking manual control.
    await canvas.waitFor({state:'visible'});
    const initial = await checked.inputValue();
    const next = jobs[(jobs.indexOf(initial) + 1) % jobs.length];
    await slide.locator(`.job-photos canvas[data-job="${next}"]`).waitFor({timeout:12000});
    assert.equal(await checked.inputValue(), next);
    await playback.press('Space');
    assert.equal(await playback.getAttribute('aria-label'), 'Play job animation');
    await playback.click();
    assert.equal(await playback.getAttribute('aria-label'), 'Pause job animation');
  } else {
    await canvas.waitFor({state:'hidden'});
    assert.ok(await playback.isHidden());
  }

  const first = (jobs.indexOf(await checked.inputValue()) + 1) % jobs.length;
  await choices.nth(first).check();
  for (let step = 0; step < jobs.length; step++) {
    const job = jobs[(first + step) % jobs.length];
    if (step) await checked.press('ArrowRight');
    assert.ok(await slide.isVisible(), 'Arrow keys on job controls must stay on slide 3');
    assert.equal(await checked.inputValue(), job);
    const verb = slide.locator(`.job-verb[data-job="${job}"]`);
    const photo = slide.locator(`.job-frame[data-job="${job}"] img`);
    await verb.waitFor({state:'visible'});
    await photo.waitFor({state:'visible'});
    assert.equal(await photo.getAttribute('src'), '/assets/robot-skills.webp');
    await photo.evaluate(img => img.decode());
    if (animated) {
      await slide.locator(`.job-photos canvas[data-job="${job}"]`).waitFor({state:'visible'});
      assert.match(await canvas.getAttribute('aria-label'), new RegExp(job, 'i'));
    } else {
      assert.ok(await canvas.isHidden() && await playback.isHidden());
      // The outgoing photo can remain visible during the CSS-only crossfade.
      await slide.locator(`.job-frame:not([data-job="${job}"]):visible`).first().waitFor({state:'hidden'});
    }
  }
  await page.locator('#presentation').focus();
}

async function checkFounderArt(page) {
  const founders = [
    ['Peter Nemec', '/assets/peter-nemec.jpeg'],
    ['Rok Benko', '/assets/rok-benko.png']
  ];
  assert.equal(await page.locator('#founders canvas').count(), 0);
  assert.equal(await page.locator('#founders svg #peter-outline').count(), 1);
  assert.equal(await page.locator('#founders img').count(), founders.length);
  for (const [name, src] of founders) {
    const person = page.locator('#founders article').filter({hasText:name});
    const art = person.locator('.founder-art img');
    assert.equal(await art.getAttribute('src'), src);
    assert.equal(await art.getAttribute('alt'), name);
    await art.scrollIntoViewIfNeeded();
    await art.evaluate(img => img.decode());
    assert.equal(await art.evaluate(img => img.currentSrc), new URL(src, page.url()).href);
    assert.ok(await art.isVisible() && await art.evaluate(img => Number(getComputedStyle(img).opacity) > 0), name);
  }
}

async function checkRecovery(page) {
  const slide = page.locator('article#recovery[data-render="ready"]');
  await slide.locator('canvas.factory-canvas').waitFor({state:'visible'});
  const decision = slide.locator('[data-decision]');
  for (const [name, expected] of [['blocked', /stop/i], ['unknown', /review/i], ['shifted', /retry/i]]) {
    const choice = slide.locator(`button[data-case="${name}"]`);
    await choice.click();
    assert.equal(await choice.getAttribute('aria-pressed'), 'true');
    assert.ok(await decision.isVisible());
    assert.match(await decision.innerText(), expected);
  }
  await page.waitForFunction(() => document.querySelector('#recovery').factorySnapshot().elapsed > 400);
  await slide.locator('.scene-play').click();
  const paused = await slide.evaluate(el => el.factorySnapshot());
  assert.ok(paused.paused && !paused.running);
  await slide.locator('button[data-replay-recovery]').click();
  const replay = await slide.evaluate(el => el.factorySnapshot());
  assert.ok(replay.running && replay.elapsed < paused.elapsed, 'Replay restarts the recovery simulation');
  await page.locator('#presentation').focus();
}

(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = process.env.SITE_URL || `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [], requests = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push('console: ' + message.text()); });
    page.on('request', request => requests.push(request.url()));
    await page.goto(url + 'pitch/');
    await page.waitForSelector('#vision .factory-scene[data-duet][data-precision][data-render="ready"]', {timeout:30000});
    const mainSlides = ['vision','problem','offer','revenue','market','model','advantage','milestones','founders','next'];
    const mainCount = mainSlides.length;
    assert.equal(await page.locator('.slide.appendix').count(), 8);
    assert.equal(await page.locator('#presentation > .slide').count(), mainCount + 8, 'Keep slides as siblings');
    assert.deepEqual(await page.locator('.slide:not(.appendix)').evaluateAll(slides => slides.map(s => s.id)), mainSlides);
    assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '01 / 10');
    assert.equal((await page.locator('.deck-title').textContent()).trim(), 'Investment case');
    assert.equal(await page.locator('.deck-overview a').count(), mainCount + 8);
    assert.match(await page.locator('.p-hero-copy h1').evaluate(el => getComputedStyle(el).fontFamily), /Geist/);
    assert.equal(await page.locator('.p-hero-copy h1').evaluate(el => getComputedStyle(el).fontWeight), '440');
    assert.match(await page.locator('.next-slide').evaluate(el => getComputedStyle(el).fontFamily), /Geist/);
    assert.equal(await page.locator('#vision').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(3, 4, 5)');
    const signal = page.locator('#vision .studio-slot .studio-signal');
    await signal.waitFor({state:'visible'});
    assert.ok(await signal.evaluate(el => {
      const layer = getComputedStyle(el), art = getComputedStyle(el, '::before');
      return layer.pointerEvents === 'none' && art.pointerEvents === 'none' &&
        art.content !== 'none' && art.display !== 'none' && art.visibility === 'visible' &&
        Number(layer.opacity) > 0 && Number(art.opacity) > 0 && art.backgroundImage.includes('/assets/tool-traces.svg');
    }), 'Opening tool traces are visible and let pointer input reach the robot controls');
    assert.equal(await page.locator('.p-ic').first().evaluate(el => getComputedStyle(el).strokeWidth), '1.35px');
    const studio = page.locator('.slide:not([hidden]) [data-factory-scene]');
    assert.deepEqual(await page.locator('.studio-still').evaluateAll(imgs => imgs.map(i => new URL(i.src).pathname)), ['/assets/precision-duet.webp', '/assets/arm-motion.webp']);
    assert.doesNotMatch(await page.locator('#presentation').textContent(), /assembly|scanner|housing|insert|fit check/i);
    assert.match(await page.locator('#product').textContent(), /entirely on premises/);
    assert.equal(await studio.locator('.studio-caption').count(), 0);
    assert.equal(await studio.evaluate(el => getComputedStyle(el, '::before').content), 'none');
    const outdatedTask = /\b(?:syringe|plunger|vial)s?\b/i;
    assert.doesNotMatch(await page.locator('#presentation').innerHTML(), outdatedTask);
    const checkCover = async () => {
      assert.doesNotMatch(await page.locator('#notes-content').textContent(), outdatedTask);
      const readout = page.locator('#vision .precision-readout');
      assert.ok(await readout.isVisible());
      assert.match((await readout.locator('[data-mm]').innerText()).trim(), /^\d+\.\d$/);
      const degrees = await readout.locator('[data-deg]').allInnerTexts();
      assert.equal(degrees.length, 2);
      for (const value of degrees) assert.match(value.trim(), /^[+−-]?\d+\.\d$/);
      assert.equal(await studio.locator('.factory-fallback').evaluate(i => new URL(i.src).pathname), '/assets/precision-duet.webp');
      assert.match(await studio.locator('.factory-canvas').getAttribute('aria-label'), /^Two simulated arms cross/i);
      assert.match(await studio.getAttribute('data-phase'), /^(reach|sweep|cross|roll|align|lock|orbit|tilt|level|trim|parked)$/);
    };
    await checkCover();
    assert.match(await page.locator('#vision .tech-lead').innerText(), /plain language into Python.*across brands.*entirely on premises/i);
    await page.waitForFunction(() => document.querySelector('#vision .tech-studio').factorySnapshot().elapsed > 200);
    assert.ok(await studio.evaluate(el => el.factorySnapshot().triangles > 0), 'The precision duet renders on slide 1');
    await studio.locator('.scene-play').click();
    assert.ok(await studio.evaluate(el => el.factorySnapshot().paused && !el.factorySnapshot().running));
    await studio.locator('.scene-play').click();
    const trace = page.locator('#vision .trace-lines button');
    assert.equal(await trace.count(), 10);
    await trace.nth(2).click();
    assert.equal(await studio.getAttribute('data-phase'), 'cross');
    assert.equal(await trace.nth(2).getAttribute('aria-current'), 'step');
    assert.equal(await studio.locator('.duet-tracks input').inputValue(), '5800');
    await studio.locator('.scene-play').click();
    const toggleCode = page.locator('#vision .duet-code');
    assert.equal(await toggleCode.getAttribute('aria-controls'), 'precision-program');
    await toggleCode.click();
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'true');
    const program = page.locator('#precision-program');
    const editor = program.locator('.duet-editor');
    const numbers = editor.locator('input[type="number"]');
    const ranges = editor.locator('input[type="range"]');
    const values = inputs => inputs.evaluateAll(nodes => nodes.map(input => input.valueAsNumber));
    const defaults = await ranges.evaluateAll(nodes => nodes.map(input => Number(input.defaultValue)));
    const pose = [26, -34, 160];
    const assertPose = async () => {
      for (const inputs of [numbers, ranges]) assert.deepEqual(await values(inputs), pose);
      assert.deepEqual(await studio.locator('.precision-readout').evaluate(panel => {
        const angles = [...panel.querySelectorAll('[data-deg]')];
        return [...angles, panel.querySelector('[data-mm]')].map(el => Number(el.textContent.replace('−', '-')));
      }), pose);
    };
    assert.ok(await editor.isVisible());
    await numbers.nth(0).fill('26');
    await ranges.nth(1).fill('-34');
    await numbers.nth(2).fill('160');
    await page.waitForFunction(() => {
      const host = document.querySelector('#vision .tech-studio');
      const {paused, running} = host.factorySnapshot();
      return paused && !running && Number(host.querySelector('[data-mm]').textContent) === 160;
    });
    await assertPose();
    const held = await studio.evaluate(el => el.factorySnapshot().elapsed);
    await studio.locator('.scene-play').click();
    await page.waitForFunction(t => {
      const {elapsed, running} = document.querySelector('#vision .tech-studio').factorySnapshot();
      return running && elapsed !== t;
    }, held);
    await assertPose();
    await program.locator('[data-reset-duet]').click();
    await page.waitForFunction(() => {
      const host = document.querySelector('#vision .tech-studio');
      const gap = Number(host.querySelector('[data-mm]').textContent);
      return host.factorySnapshot().running && gap > 0 && gap !== 160;
    });
    for (const inputs of [numbers, ranges]) assert.deepEqual(await values(inputs), defaults);
    await program.locator('[data-close-duet]').click();
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'false');
    assert.ok(await program.isHidden());
    await toggleCode.click();
    await numbers.first().focus();
    await page.keyboard.press('Escape');
    assert.ok(await program.isHidden());
    assert.equal(await toggleCode.getAttribute('aria-expanded'), 'false');
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'vision');
    await page.locator('#presentation').focus();
    assert.equal(await page.locator('.slide:has-text("AMP1")').count(), 1);
    assert.match(await page.locator('#foundation').innerText(), /AMP1/);
    assert.deepEqual(await page.locator('#approach .software-flow h3').allTextContents(),
      ['Saved skills','Python program','Controller adapters']);
    assert.equal(await page.locator('#approach + #performance + #fleet + #solution').count(), 1);
    assert.match(await page.locator('#foundation').textContent(), /GPT-6\.3 Astra/);
    assert.match(await page.locator('#revenue').innerText(), /Proposed business model/i);
    assert.match(await page.locator('#foundation').innerText(), /Founder-reported.*simulated task/i);
    assert.match(await page.locator('#foundation').innerText(), /4\.3×\s*Faster motion than a VLA model/i);
    assert.deepEqual(await page.locator('#offer .batch-line').evaluateAll(rows =>
      rows.map(row => [...row.querySelectorAll('i')].flatMap((el,i) => el.classList.contains('batch-inspect') ? [i+1] : []))
    ), [[10],[5,10]], 'The sales example matches the initial changeover demo');
    assert.match(await page.locator('#milestones').innerText(), /One pilot in progress/i);
    assert.match(await page.locator('#revenue').innerText(), /working hours agreed for each robot/i);
    const ids = await page.locator('.slide').evaluateAll(slides => slides.map(s => '#' + s.id));
    assert.deepEqual(await page.locator('#deck-overview a').evaluateAll(links => links.map(a => a.hash)), ids);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({path:path.join(artifacts,'vision.png')});

    assert.match(await page.locator('#next h2').textContent(), /raising a pre-seed round/i);
    assert.equal(await page.locator('#next .round-plan li').count(), 3);
    assert.match(await page.locator('#next .contact').getAttribute('href'), /^mailto:contact@yugorobotics\.com/);
    assert.match(await page.locator('#problem').textContent(), /Customer interviews[\s\S]*cost per part/i);
    assert.doesNotMatch(await page.locator('#presentation').textContent(), /CaaP/i);
    assert.match(await page.locator('#milestones').textContent(), /Engineering time[\s\S]*Lost production time[\s\S]*Quality/i);
    assert.match(await page.locator('#market').textContent(), /plant manager[\s\S]*cloud AI/i);
    assert.match(await page.locator('#revenue').textContent(), /setup fee[\s\S]*recurring license/i);
    assert.equal(await page.locator('.slide:not(.appendix) :is(.routing-demo,.job-stage,.recovery-story,.fleet-preview)').count(), 0);
    assert.deepEqual(await page.locator('#market .market-stat strong').allTextContents(), ['712,000','14,900']);
    assert.match(await page.locator('#market').textContent(), /EU automotive plants/);
    const sources = await page.locator('#market a').evaluateAll(as => as.map(a => a.href));
    assert.equal(sources.length, 1);
    assert.ok(sources.every(url => new URL(url).hostname === 'ifr.org'));
    assert.match(await page.locator('#advantage').textContent(), /RoboDK/);
    assert.doesNotMatch(await page.locator('#presentation').textContent(), /pre-revenue|[$€£]\s*\d/i);

    // Advance into the appendix only on request.
    async function advance(index) {
      if (index === mainCount) await page.getByRole('button', {name:'Appendix'}).click();
      else await page.keyboard.press('ArrowRight');
    }
    // Keyboard navigation through the main deck and appendix.
    for (let index = 1; index < ids.length; index++) {
      await advance(index);
      await page.evaluate(() => document.getAnimations().forEach(animation => {
        if (animation.effect.getTiming().iterations !== Infinity) animation.finish();
      }));
      assert.equal((await page.locator('.deck-counter').textContent()).trim(), index < mainCount ? String(index + 1).padStart(2, '0') + ' / ' + mainCount : 'A' + (index + 1 - mainCount) + ' / 08');
      assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
      const slide = page.locator('.slide:not([hidden])');
      assert.doesNotMatch(await page.locator('#notes-content').textContent(), outdatedTask);
      const fit = await slide.evaluate(el => ({scroll:el.scrollHeight, client:el.clientHeight, overflow:el.scrollHeight - el.clientHeight}));
      assert.ok(fit.overflow <= 4, `Slide ${index + 1} overflows by ${fit.overflow}px`);
      assert.ok((await page.locator('#notes-content').textContent()).length > 20);
      const jump = slide.locator('.detail-jump');
      if (await jump.count()) {
        const target = await jump.getAttribute('href');
        await jump.click();
        assert.ok(await page.locator(target).isVisible());
        await page.getByRole('button', {name:'Back to pitch'}).click();
        assert.equal(await slide.getAttribute('id'), ids[index].slice(1));
      }
      if (ids[index] === '#solution') await checkJobs(page, {animated:true});
      if (ids[index] === '#recovery') await checkRecovery(page);
      if (ids[index] === '#performance') {
        await slide.locator('button[data-rule="batch"]').click();
        assert.equal(await slide.locator('[data-expression]').textContent(), 'batch.number % 4 == 0');
        assert.equal(await slide.locator('[data-inspected]').textContent(), '84');
        const grid = slide.locator('canvas[data-grid]');
        await grid.press('End');
        assert.equal(await grid.getAttribute('aria-valuenow'), '350');
        assert.equal(await slide.getAttribute('id'), 'performance');
        const bearing = slide.locator('#skill-grid [data-part-view]');
        await bearing.locator('canvas').waitFor({state:'visible'});
        await page.waitForFunction(() => {
          const canvas = document.querySelector('#skill-grid [data-part-view] canvas');
          return canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.some(value => value > 0);
        });
        assert.equal(await bearing.locator('[data-part-id]').textContent(), 'Part 350');
        assert.equal(await bearing.locator('[data-destination]').textContent(), 'Packing');
        const apply = slide.locator('[data-approve]');
        await apply.click();
        assert.equal(await slide.locator('#skill-grid').getAttribute('data-release'), 'applied');
        assert.equal(await slide.locator('[data-download]').getAttribute('download'), 'route.py');
        await apply.click();
        assert.equal(await slide.locator('[data-inspected]').textContent(), '35');
        assert.equal(await bearing.locator('[data-destination]').textContent(), 'Inspection');
        await slide.locator('button[data-rule="sample"]').click();
      }
      if (ids[index] === '#fleet') {
        const fleet = slide.locator('.fleet-preview');
        const versions = () => fleet.locator('.fleet-cells label :is(span, strong):visible').allTextContents();
        assert.deepEqual(await versions(), ['v2', 'v1', 'v1']);
        await fleet.locator('.fleet-cells label').nth(1).click();
        assert.deepEqual(await versions(), ['v2', 'v2', 'v1']);
        await fleet.locator('[type="reset"]').click();
        assert.deepEqual(await versions(), ['v2', 'v1', 'v1']);
        await page.locator('#presentation').focus();
      }
      if (await jump.count()) {
        await page.evaluate(() => document.getAnimations().forEach(animation => {
          if (animation.effect.getTiming().iterations !== Infinity) animation.finish();
        }));
      }
      if (ids[index] === '#offer') {
        assert.ok(await slide.locator('.batch-inspect').evaluateAll(parts =>
          parts.every(part => getComputedStyle(part).opacity === '1' && getComputedStyle(part).animationName === 'none')
        ), 'Inspection highlights must stay visible');
      }
      if (ids[index] === '#founders') await checkFounderArt(page);
      await slide.screenshot({path:path.join(artifacts, `slide-${index + 1}.png`)});
    }
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), 'A8 / 08');
    assert.equal((await page.locator('.deck-title').textContent()).trim(), 'On-site pilot');
    assert.ok(await page.locator('#planner .pilot-review [data-open-brief]').isVisible());
    assert.doesNotMatch(await page.locator('#notes-content').textContent(), /130 hours|15 minutes/i);
    await page.keyboard.press('Home');
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), '01 / 10');

    // Overview, notes, and 3D controls.
    await page.locator('.overview-toggle').click();
    assert.equal(await page.locator('#deck-overview').isVisible(), true);
    await page.locator('#deck-overview a[href="#product"]').click();
    assert.equal((await page.locator('.deck-counter').textContent()).trim(), 'A6 / 08');
    assert.equal(await page.locator('#deck-overview').isVisible(), false);
    await page.locator('.notes-toggle').click();
    assert.ok((await page.locator('#notes-content').innerText()).length > 20);
    await page.locator('.notes-toggle').click();
    const play = page.locator('.slide:not([hidden]) .scene-play');
    await page.waitForFunction(() => document.querySelector('#product .tech-studio').factorySnapshot().running);
    await play.click();
    assert.ok(await studio.evaluate(el => el.factorySnapshot().paused));
    assert.ok(await page.locator('#product .cycle-readout').isVisible());
    assert.ok(await page.locator('#product .precision-readout').isHidden());
    assert.match(await studio.locator('.factory-fallback').getAttribute('src'), /arm-motion\.webp$/);
    assert.match(await studio.getAttribute('data-phase'), /^(lift|inward|return)$/);
    await page.locator('#product summary').click();
    assert.ok(await page.locator('#product .assembly-code').isVisible());
    const highlight = await page.locator('#product').evaluate(el => {
      const phase = el.querySelector('.tech-studio').dataset.phase;
      return getComputedStyle(el.querySelector('.op-' + phase)).color;
    });
    assert.equal(highlight, 'rgb(141, 255, 237)');
    await page.locator('#product summary').click();
    await play.click();
    await page.locator('#product .factory-canvas').focus();
    await page.keyboard.press('ArrowLeft');
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'product');
    await page.keyboard.press('Tab');
    // Return to the vision slide before checking the 3D control.
    await page.keyboard.press('Home');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.slide:not([hidden]) .scene-play').isDisabled(), false);

    await checkCover();
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => document.querySelector('#vision .scene-play').disabled);
    assert.equal(await studio.evaluate(el => el.factorySnapshot().running), false);
    assert.equal(await studio.getAttribute('data-phase'), 'sweep');
    for (let i=1; i<=ids.indexOf('#solution'); i++) await advance(i);
    await checkJobs(page);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('#solution .job-photos canvas').waitFor({state:'visible'});
    await page.keyboard.press('Home');
    await page.locator('#vision .pilot-link').click();
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'milestones');
    await page.keyboard.press('End');
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'next');
    assert.ok(await page.locator('#next h2').isVisible());
    const lettering = page.locator('#next canvas#halftone');
    await lettering.waitFor({state:'visible'});
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#next canvas#halftone');
      if (!canvas.width || !canvas.height) return false;
      const sample = document.createElement('canvas').getContext('2d');
      sample.drawImage(canvas, 0, 0, 96, 48);
      const pixels = sample.getImageData(0, 0, 96, 48).data;
      return pixels.some((channel, i) => Math.abs(channel - pixels[i % 4]) > 8);
    }, null, {timeout:5000});
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'next');
    await page.getByRole('button', {name:'Appendix'}).click();
    assert.equal(await page.locator('.slide:not([hidden])').getAttribute('id'), 'approach');
    await page.keyboard.press('Home');

    // Fit every slide on a standard laptop and allow vertical scrolling on phones.
    await page.setViewportSize({width:1280,height:720});
    await page.keyboard.press('Home');
    const laptopOverflows = [];
    for (let index=0; index<ids.length; index++) {
      if (index) await advance(index);
      await page.evaluate(() => document.getAnimations().forEach(animation => {
        if (animation.effect.getTiming().iterations !== Infinity) animation.finish();
      }));
      const fit = await page.locator('.slide:not([hidden])').evaluate(el => el.scrollHeight - el.clientHeight);
      if (fit > 4) laptopOverflows.push([index + 1,fit]);

    }

    assert.deepEqual(laptopOverflows, [], 'Laptop slides must fit without vertical overflow');
    // Responsive widths.
    await page.keyboard.press('Home');
    for (const width of [1440,1280,1100,900,820,390,320]) {
      await page.setViewportSize({width,height:900});
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `No horizontal overflow at ${width}px`);
    }
    await page.setViewportSize({width:390,height:844});
    for (const width of [390,320]) {
      await page.setViewportSize({width,height:844});
      await page.keyboard.press('Home');
      const preview = studio.locator('[data-hero-line]');
      assert.ok(await preview.isVisible());
      await studio.locator('.duet-tracks input').fill('16300');
      assert.equal(await studio.getAttribute('data-phase'), 'orbit');
      assert.equal(await preview.textContent(), 'arms.orbit(pivot)');
      await studio.locator('.scene-play').click();
      await page.locator('#presentation').focus();
      for (let n=0; n<ids.length; n++) {
        if (n) await advance(n);
        const fit = await page.locator('.slide:not([hidden])').evaluate(el => el.scrollWidth - el.clientWidth);
        if (ids[n] === '#next') {
          const contact = page.locator('#next .contact');
          await contact.scrollIntoViewIfNeeded();
          assert.ok(await contact.evaluate(el => {
            const link = el.getBoundingClientRect(), slide = el.closest('.slide').getBoundingClientRect();
            return link.width > 0 && link.left >= slide.left - 1 && link.right <= slide.right + 1 &&
              link.top >= slide.top - 1 && link.bottom <= slide.bottom + 1 && el.scrollWidth <= el.clientWidth + 1;
          }), `Closing contact fits at ${width}px`);
        }
        if (width === 390 && n < mainCount) {
          await page.waitForTimeout(420);
          await page.screenshot({path:path.join(artifacts, 'mobile-' + (n+1) + '.png')});
        }
        assert.ok(fit <= 1, 'Slide ' + (n+1) + ' overflows by ' + fit + 'px at ' + width);
      }
    }
    await page.setViewportSize({width:390,height:844});
    await page.goto(url + 'pitch/#problem');
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.slide:not([hidden])').count(), 1);
    await page.screenshot({path:path.join(artifacts,'mobile-problem.png')});

    await page.setViewportSize({width:1280,height:720});
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('.slide:visible').count(), mainCount);
    assert.equal(await page.locator('.deck-footer').isVisible(), false);
    const clipped = await page.locator('.slide').evaluateAll(slides =>
      slides.filter(el => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1).map(el => el.id));
    assert.deepEqual(clipped, [], 'No print clipping in the wide layout');
    assert.equal(await page.locator('#vision .studio-still:visible').count(), 1);
    assert.ok(await page.locator('#product .studio-still').isHidden());
    assert.equal(await page.locator('#approach .software-flow svg:visible').count(), 0);
    assert.equal(await page.locator('#performance .compare-cells canvas:visible').count(), 0);
    assert.ok(await page.locator('#performance .release-bar').isHidden());
    assert.ok(await page.locator('#solution .job-photos canvas').isHidden());
    assert.ok(await page.locator('#solution .job-playback').isHidden());
    assert.equal(await page.locator('.slide.appendix:visible').count(), 0);
    assert.equal(await page.locator('#offer .batch-line:visible').count(), 2);
    assert.equal(await page.locator('#revenue .deal-terms dt:visible').count(), 3);
    assert.ok(await page.locator('#next .round-plan').isVisible());
    assert.ok(await lettering.isHidden());
    assert.ok(await page.locator('.path-study svg').evaluate(svg => svg.clientHeight > 160));
    const pdf = await page.pdf({preferCSSPageSize:true, printBackground:true, path:path.join(artifacts,'pitch.pdf')});
    assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, mainCount);
    await page.emulateMedia({media:'screen'});

    const staticPage = await browser.newPage({javaScriptEnabled:false});
    await staticPage.goto(url + 'pitch/');
    assert.ok(await staticPage.locator('#next canvas#halftone').isHidden());
    assert.ok(await staticPage.locator('#vision img[src^="/assets/precision-duet.webp"]:visible').count() > 0);
    await checkJobs(staticPage);
    await checkFounderArt(staticPage);
    await staticPage.close();

    const noWebGL = await browser.newPage();
    await noWebGL.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, ...args) {
        return /webgl/.test(type) ? null : getContext.call(this, type, ...args);
      };
    });
    await noWebGL.goto(url + 'pitch/#recovery');
    const fallback = noWebGL.locator('article#recovery[data-render="fallback"]');
    await fallback.locator('.recovery-fallback').waitFor({state:'visible'});
    assert.match(await fallback.locator('.recovery-fallback').innerText(), /retry[\s\S]*stop[\s\S]*review/i);
    assert.equal(await fallback.locator('canvas:visible, button:visible').count(), 0);
    await noWebGL.close();

    assert.deepEqual(errors, [], 'No uncaught page exceptions');
    assert.ok(requests.every(request => request.startsWith(url)), 'No remote runtime dependencies');
    console.log('PASS: 10 business slides, 8 appendix slides, navigation, slide fit, overview, notes, precision duet and mirrored scenes, job controls, recovery decisions and replay, reduced motion, no-JS and no-WebGL fallback, print, responsive widths, and no remote runtime dependencies.');
    console.log('Artifacts:', artifacts);
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
