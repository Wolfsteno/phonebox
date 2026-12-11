// Fork (desk-panel): "Fading dots" in Settings › Display › Page navigation. The dots show while the page changes or a
// finger is on them, then fade out; the first touch on faded dots only brings them back. Other modes are untouched.
const { test, expect } = require('@playwright/test');

const PAGES = ['Home', 'Music', 'Stats', 'Games'].map((title, i) => ({ id: 'p' + i, title, icon: '',
  widgets: [{ id: 'n' + i, type: 'note', x: 0, y: 0, w: 12, h: 6, options: { text: title } }] }));

async function show(page, display) {
  await page.setViewportSize({ width: 800, height: 400 });
  await page.clock.install();
  await page.goto('/panel/style.css');
  await page.evaluate(({ pages, display }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, rules: [], shortcuts: [], pages,
      display: { idleReturnSec: 0, minDwellSec: 0, switchCountdownSec: 0, ...display } }));
  }, { pages: PAGES, display });
  await page.goto('/panel/');
  await expect(page.locator('#dots .dot')).toHaveCount(PAGES.length);
  // the stored settings arrive a moment after the first render; a key pressed before that is lost (as in page-bar.spec.js)
  await expect.poll(() => page.evaluate(async () => (await import('/panel/main.js')).cfgVersion)).not.toBeNull();
  await expect(page.locator('body')).not.toHaveClass(/night/);
}
const activeDot = (page) => page.locator('#dots i').evaluateAll((d) => d.findIndex((x) => x.classList.contains('on')));
const dotsOpacity = (page) => page.locator('#dots').evaluate((d) => Number(getComputedStyle(d).opacity));

test('fading dots: hidden at rest, shown on a page change, faded again after a few seconds', async ({ page }) => {
  await show(page, { pageBar: 'fade' });
  await expect(page.locator('body')).toHaveClass(/\bdots-fade\b/);
  await expect(page.locator('body')).not.toHaveClass(/\bdots-peek\b/);
  await expect.poll(() => dotsOpacity(page)).toBe(0);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => activeDot(page)).toBe(1);
  await expect(page.locator('body')).toHaveClass(/\bdots-peek\b/);
  for (let i = 0; i < 4; i++) await page.clock.fastForward(1000);
  await expect(page.locator('body')).not.toHaveClass(/\bdots-peek\b/);
});

test('fading dots: the first touch only brings them back, the next one opens the page', async ({ page }) => {
  await show(page, { pageBar: 'fade' });
  await page.locator('#dots .dot').nth(2).click();
  await expect(page.locator('body')).toHaveClass(/\bdots-peek\b/);
  expect(await activeDot(page)).toBe(0);
  await page.locator('#dots .dot').nth(2).click();
  await expect.poll(() => activeDot(page)).toBe(2);
});

test('the default dots never fade', async ({ page }) => {
  await show(page, {});
  await expect(page.locator('body')).not.toHaveClass(/\bdots-fade\b/);
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => activeDot(page)).toBe(1);
  for (let i = 0; i < 4; i++) await page.clock.fastForward(1000);
  expect(await dotsOpacity(page)).toBe(1);
  await page.locator('#dots .dot').nth(3).click(); // one touch opens the page, as upstream
  await expect.poll(() => activeDot(page)).toBe(3);
});
