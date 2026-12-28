// Diagrams are HTML boxes: their labels follow the root font size and wrap inside the boxes.
import { expect, test } from '@playwright/test';
import { open, pageOverflow } from './helpers';

const DIAGRAM_PAGES = ['de/plattform/architektur', 'en-gb/platform/architecture', 'tr/platform/mimari', 'de/ressourcen/architektur-in-schichten', 'en-gb/resources/oidc-sign-in', 'tr/kaynaklar/oidc-ile-giris'];

for (const path of DIAGRAM_PAGES) {
  test(`diagram on /${path} grows with a 200% root font at 320 px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page, path);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.waitForTimeout(50);
    const result = await page.evaluate(() => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
      const figures = Array.from(document.querySelectorAll<HTMLElement>('figure.diagram'));
      const small: string[] = [];
      const overflow: string[] = [];
      const overlap: string[] = [];
      for (const fig of figures) {
        const figBox = fig.getBoundingClientRect();
        const boxes = Array.from(fig.querySelectorAll<HTMLElement>('.dg-box'));
        for (const box of boxes) {
          for (const label of Array.from(box.querySelectorAll<HTMLElement>('*')).filter((e) => e.children.length === 0 && e.textContent?.trim())) {
            const size = parseFloat(getComputedStyle(label).fontSize);
            if (size < rem - 0.01) small.push(`${size}px "${label.textContent?.trim()}"`);
          }
          const r = box.getBoundingClientRect();
          if (box.scrollWidth > box.clientWidth + 1 || r.right > figBox.right + 1 || r.left < figBox.left - 1) overflow.push(box.textContent!.trim().slice(0, 30));
        }
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            if (boxes[i].contains(boxes[j]) || boxes[j].contains(boxes[i])) continue;
            const a = boxes[i].getBoundingClientRect();
            const b = boxes[j].getBoundingClientRect();
            const ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (ix > 1 && iy > 1) overlap.push(`${boxes[i].textContent?.trim().slice(0, 20)} / ${boxes[j].textContent?.trim().slice(0, 20)}`);
          }
        }
      }
      return { count: figures.length, svgText: document.querySelectorAll('figure.diagram svg text').length, small, overflow, overlap };
    });
    expect(result.count, 'diagrams on the page').toBeGreaterThan(0);
    expect(result.svgText, 'no label is SVG text').toBe(0);
    expect(result.small, 'labels below 1rem').toEqual([]);
    expect(result.overflow, 'boxes wider than the drawing').toEqual([]);
    expect(result.overlap, 'overlapping boxes').toEqual([]);
    expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
  });
}
