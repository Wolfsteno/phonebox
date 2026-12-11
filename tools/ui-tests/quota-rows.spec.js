// Fork (desk-panel): the AI quotas widget's Layout option. "rows" puts each ring at the start of its own row with the
// text beside it; the default (and any other value) keeps the upstream rings side by side.
const { test, expect } = require('@playwright/test');

const NOW = Date.now();
const quotas = {
  providers: [{
    id: 'claude', name: 'Claude', plan: 'Max', updatedAt: NOW,
    limits: [
      { label: '5-hour session', percent: 19, resetsAt: NOW + 4 * 3600_000, windowMs: 5 * 3600_000 },
      { label: 'Weekly', percent: 20, resetsAt: NOW + 6 * 86400_000, windowMs: 7 * 86400_000 },
      { label: 'Weekly · Fable', percent: 26, resetsAt: NOW + 6 * 86400_000, windowMs: 7 * 86400_000 },
    ],
  }],
};

async function load(page, options, display = {}, widget = {}) {
  await page.setViewportSize({ width: 780, height: 360 });
  await page.goto('/panel/style.css');
  await page.evaluate(({ options, display, widget }) => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0, ...display },
      pages: [{ id: 'q', title: 'Quotas', widgets: [{ id: 'q1', type: 'quotas', x: 0, y: 0, w: 6, h: 6, ...widget, options: { providers: ['claude'], ...options } }] }] }));
  }, { options, display, widget });
  await page.goto('/panel/');
  await expect(page.locator('.w-quotas')).toHaveCount(1);
  await page.evaluate(async (q) => {
    const { D, emit } = await import('/panel/main.js');
    D.quotas = q;
    emit('quotas');
  }, quotas);
  await expect(page.locator('.q-dial')).toHaveCount(3);
}
const boxes = (page, sel) => page.locator(sel).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }));

for (const options of [{}, { layout: 'default' }, { layout: 'something-else' }]) {
  test(`without "rows" the card is the upstream one (${JSON.stringify(options)})`, async ({ page }) => {
    await load(page, options);
    await expect(page.locator('.q-card')).not.toHaveClass(/q-layout-rows/);
    const d = await boxes(page, '.q-dial');
    expect(Math.abs(d[1].t - d[0].t)).toBeLessThanOrEqual(1); // side by side
    expect(d[1].l).toBeGreaterThan(d[0].r);
  });
}

test('rows: one ring per row, the text beside it on one line, the rows filling the card', async ({ page }) => {
  await load(page, { layout: 'rows' });
  await expect(page.locator('.q-card')).toHaveClass(/q-layout-rows/);
  const d = await boxes(page, '.q-dial'), c = await boxes(page, '.q-dial .bg');
  for (const [i, x] of d.entries()) {
    expect(Math.abs(x.l - d[0].l)).toBeLessThanOrEqual(1);     // one column of rings
    expect(Math.abs(c[i].w - c[0].w)).toBeLessThanOrEqual(1);  // same size
    expect(Math.abs(c[i].w - c[i].h)).toBeLessThanOrEqual(1);  // still round
    expect(c[i].w).toBeGreaterThan(70);                        // and bigger than the side-by-side ones' text allows
  }
  expect(d[1].t).toBeGreaterThanOrEqual(d[0].b);
  expect(d[2].t).toBeGreaterThanOrEqual(d[1].b);
  const lines = await page.locator('.q-ring').evaluateAll((rows) => rows.map((row) => {
    const dial = row.querySelector('.q-dial').getBoundingClientRect(), box = row.getBoundingClientRect();
    return [...row.querySelectorAll('.q-label, .q-reset, .q-pace')].map((e) => {
      const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight);
      return { beside: r.left >= dial.right, inside: r.right <= box.right + 1 && r.top >= box.top - 1 && r.bottom <= box.bottom + 1, oneLine: r.height < lh * 1.5 };
    });
  }));
  for (const row of lines) for (const t of row) expect(t).toEqual({ beside: true, inside: true, oneLine: true });
  const card = (await boxes(page, '.q-card'))[0], rings = (await boxes(page, '.q-rings'))[0];
  expect(rings.h).toBeGreaterThan(card.h * 0.7); // the rows take the free height instead of leaving it empty
});

test('rows: the ring goes on the right in a right-to-left language', async ({ page }) => {
  await load(page, { layout: 'rows' }, { language: 'ar' });
  const rows = await page.locator('.q-ring').evaluateAll((rows) => rows.map((row) => {
    const dial = row.querySelector('.q-dial').getBoundingClientRect(), box = row.getBoundingClientRect(), label = row.querySelector('.q-label').getBoundingClientRect();
    return { atEnd: Math.abs(dial.right - box.right) <= 1, textBefore: label.right <= dial.left };
  }));
  for (const r of rows) expect(r).toEqual({ atEnd: true, textBefore: true });
});

test('rows: a short widget with big text keeps every line inside its own row, no overlap', async ({ page }) => {
  await load(page, { layout: 'rows' }, { language: 'de' }, { h: 4, appearance: { fontScale: 140 } });
  const rows = await page.locator('.q-ring').evaluateAll((rows) => rows.map((row) => {
    const box = row.getBoundingClientRect();
    const inside = [...row.querySelectorAll('.q-label, .q-reset, .q-pace')].filter((e) => e.offsetParent)
      .every((e) => { const r = e.getBoundingClientRect(); return r.top >= box.top - 1 && r.bottom <= box.bottom + 1; });
    return { top: box.top, bottom: box.bottom, inside };
  }));
  for (const [i, r] of rows.entries()) {
    expect(r.inside).toBe(true);
    if (i) expect(r.top).toBeGreaterThanOrEqual(rows[i - 1].bottom - 0.5);
  }
});

test('Settings › Pages: the Layout choice turns Rows on and takes the card back to the default', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { language: 'en', idleReturnSec: 0 },
      pages: [{ id: 'q', title: 'Quotas', widgets: [{ id: 'q1', type: 'quotas', x: 0, y: 0, w: 6, h: 6, options: { providers: ['claude'] } }] }] }));
  });
  const pick = async (label) => {
    await page.goto('/settings/#pages');
    await page.locator('.wb').first().click();
    // the inspector's option rows are <div class="field"><label>Layout</label><select>, a label not tied to its select
    const layout = page.locator('#inspector .field').filter({ has: page.locator('label', { hasText: /^Layout$/ }) }).locator('select');
    await expect(layout.locator('option')).toHaveText(['Rings side by side (default)', 'Rows: each ring beside its text']);
    await layout.selectOption({ label });
    await page.locator('#save').click();
    await expect(page.locator('#save')).toBeDisabled();
    await page.goto('/panel/');
    await expect(page.locator('.w-quotas')).toHaveCount(1);
    await page.evaluate(async (q) => { const { D, emit } = await import('/panel/main.js'); D.quotas = q; emit('quotas'); }, quotas);
    await expect(page.locator('.q-card')).toHaveCount(1);
  };
  await pick('Rows: each ring beside its text');
  await expect(page.locator('.q-card')).toHaveClass(/q-layout-rows/);
  await pick('Rings side by side (default)');
  await expect(page.locator('.q-card')).not.toHaveClass(/q-layout-rows/);
});
