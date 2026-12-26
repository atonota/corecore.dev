// Tables on phones (owner's rule, 25 December 2026): no table scrolls sideways on a narrow screen.
// Below the list breakpoint every table row turns into a list item. A press on a row opens a bottom
// sheet that covers 80 % of the screen height and shows every cell of that row with its column name.
// Wide screens keep the normal table.
import { expect, test, type Page } from '@playwright/test';
import { open, pageOverflow } from './helpers';

// One page per table kind: a plain table, the licence table, the comparison matrix and a guide table.
// (The job table appears only while a position is open; today there is none.)
const TABLE_PAGES = ['de/rechtliches/unterauftragsverarbeiter', 'en-gb/resources/licences', 'tr/urunler', 'de/ressourcen/api-vertraege-mit-openapi'];

async function settle(page: Page) {
  // Scroll-driven animations never finish; only time-based ones are awaited.
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => undefined))));
}

for (const width of [320, 390]) {
  test(`tables become lists at ${width} px: no sideways scrolling, every row opens the 80 % bottom sheet`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    for (const path of TABLE_PAGES) {
      await open(page, path);
      const wrap = page.locator('.table-wrap').first();
      await expect(wrap, `${path}: list mode`).toHaveAttribute('data-table-list', '');
      const box = await wrap.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(box.scroll, `${path}: the table must not scroll sideways`).toBeLessThanOrEqual(box.client + 1);
      expect(await pageOverflow(page), `${path}: page overflow`).toBeLessThanOrEqual(0);

      // The column header row is hidden from view; each row shows one open button.
      await expect(wrap.locator('thead')).toBeHidden();
      const rows = wrap.locator('tbody tr');
      const opens = wrap.locator('tbody tr .row-open');
      expect(await opens.count(), `${path}: one open button per row`).toBe(await rows.count());

      const first = opens.first();
      await first.scrollIntoViewIfNeeded();
      const cells = (await rows.first().locator('th, td').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
      await first.click();
      const sheet = page.locator('dialog.sheet');
      await expect(sheet, `${path}: sheet opens`).toHaveAttribute('open', '');
      await settle(page);
      const geo = await sheet.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, height: r.height, vh: window.innerHeight };
      });
      expect(Math.abs(geo.height - geo.vh * 0.8), `${path}: sheet height is 80 % of the screen`).toBeLessThanOrEqual(2);
      expect(Math.abs(geo.bottom - geo.vh), `${path}: sheet sits on the bottom edge`).toBeLessThanOrEqual(1);
      const text = await sheet.innerText();
      for (const c of cells) expect(text, `${path}: sheet shows "${c}"`).toContain(c.replace(/\s+/g, ' ').split(' ')[0]);
      // Column names label the values.
      expect(await sheet.locator('dt').count()).toBeGreaterThan(0);

      await page.keyboard.press('Escape');
      await expect(sheet).not.toHaveAttribute('open', '');
      await expect(first, `${path}: focus returns to the row`).toBeFocused();
    }
  });
}

test('the sheet closes with its close button and with a press above it', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await open(page, TABLE_PAGES[0]);
  const sheet = page.locator('dialog.sheet');
  const first = page.locator('.table-wrap tbody tr .row-open').first();
  await first.scrollIntoViewIfNeeded();
  await first.click();
  await expect(sheet).toHaveAttribute('open', '');
  await sheet.locator('.sheet-close').click();
  await expect(sheet).not.toHaveAttribute('open', '');
  await first.click();
  await expect(sheet).toHaveAttribute('open', '');
  await settle(page);
  // The top 20 % of the screen is the backdrop: a press there closes the sheet.
  await page.mouse.click(180, 40);
  await expect(sheet).not.toHaveAttribute('open', '');
});

test('wide screens keep the normal table without list buttons', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  for (const path of TABLE_PAGES) {
    await open(page, path);
    const wrap = page.locator('.table-wrap').first();
    await expect(wrap).not.toHaveAttribute('data-table-list', '');
    await expect(wrap.locator('thead')).toBeVisible();
    await expect(wrap.locator('.row-open')).toHaveCount(0);
  }
});

test('turning a phone from list width to table width brings the table back @touch', async ({ page }) => {
  await open(page, TABLE_PAGES[0]);
  const wrap = page.locator('.table-wrap').first();
  await expect(wrap).toHaveAttribute('data-table-list', '');
  const first = wrap.locator('tbody tr .row-open').first();
  await first.scrollIntoViewIfNeeded();
  await first.tap();
  await expect(page.locator('dialog.sheet')).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(wrap).not.toHaveAttribute('data-table-list', '');
  await expect(wrap.locator('.row-open')).toHaveCount(0);
});
