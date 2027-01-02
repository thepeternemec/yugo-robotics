const assert = require('node:assert/strict');

module.exports = async function checkMotion(page) {
  const panel = page.locator('.editorial-motion .motion-workbench');
  const scene = panel.locator('[data-precision]');
  const mobile = page.viewportSize().width <= 600;
  const lines = panel.locator('.trace-lines button');
  const slider = panel.locator('.duet-tracks input');
  await scene.locator('.duet-code:enabled').waitFor();
  assert.equal(await lines.count(), 10);
  if (mobile) {
    assert.ok(await scene.locator('.duet-pixels').isVisible());
    await slider.fill('16300');
    assert.equal(await scene.locator('[data-hero-line]').textContent(), 'arms.orbit(pivot)');
    assert.equal(await scene.getAttribute('data-phase'), 'orbit');
  } else {
    await lines.nth(2).click();
    assert.equal(await lines.nth(2).getAttribute('aria-current'), 'step');
    assert.equal(await scene.getAttribute('data-phase'), 'cross');
    assert.equal(await slider.inputValue(), '5800');
  }
  await scene.locator('.duet-code').click();
  await panel.locator('#tip-spacing').fill('140');
  await page.waitForFunction(() => Number(document.querySelector('.editorial-motion [data-mm]').textContent) === 140);
  await page.keyboard.press('Escape');
  assert.ok(await panel.locator('#precision-program').isHidden());
  await scene.locator('.scene-play').click();
};
