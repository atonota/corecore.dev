// The focus bar is an inset shadow, and the browser paints it below the children of the element. A child
// with its own background can hide it while the computed style still looks right. So this test reads pixels.
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { LOCALES, pagePath } from './form-state';
import { open } from './helpers';

const CARDS = 'main :is(.tile, a.card, .story-card, .featured, .news-card, .link-row, a.bento-tile)';
type Rgb = [number, number, number];
const luminance = (c: Rgb) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

for (const [width, height] of [[320, 640], [640, 320], [1280, 800]] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`the focus bar of every card on the home page can be seen: ${width} x ${height}, ${colorScheme}`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height });
      await open(page, pagePath('home', LOCALES[2]));
      await page.keyboard.press('Tab');
      const cards = page.locator(CARDS);
      const count = await cards.count();
      expect(count).toBeGreaterThan(6);
      const problems: string[] = [];
      let checked = 0;
      for (let i = 0; i < count; i += 1) {
        const card = cards.nth(i);
        if (!(await card.isVisible())) continue;
        const strip = async () => {
          const box = await card.evaluate((el) => {
            el.scrollIntoView({ block: 'end', behavior: 'instant' });
            scrollBy({ top: 40, behavior: 'instant' });
            const r = el.getBoundingClientRect();
            return { x: r.left + r.width / 2, y: r.bottom };
          });
          // Two pixels inside the lower edge: the middle of a bar of 3 px.
          const png = await page.screenshot({ clip: { x: Math.floor(box.x), y: Math.round(box.y) - 8, width: 1, height: 8 }, scale: 'css' });
          const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          const at = (row: number): Rgb => [data[row * info.width * 3], data[row * info.width * 3 + 1], data[row * info.width * 3 + 2]];
          return { bar: at(6), above: at(2) };
        };
        await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        const before = await strip();
        await card.focus();
        await expect(card).toBeFocused();
        await page.waitForTimeout(50);
        const after = await strip();
        checked += 1;
        const name = `${await card.getAttribute('class')} ${await card.getAttribute('href')}`;
        const change = contrast(before.bar, after.bar);
        const edge = contrast(after.above, after.bar);
        if (change < 3 || edge < 3) problems.push(`${name}: ${change.toFixed(1)}:1 against the resting state, ${edge.toFixed(1)}:1 against the card`);
      }
      expect(checked).toBeGreaterThan(6);
      expect(problems).toEqual([]);
    });
  }
}
