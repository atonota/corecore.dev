// Photographs in the built site: markup rules over every built page, delivery rules over every
// built image file, and a look at how the photos sit in the layout. Network budgets: network.spec.ts.
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { SITE_BASE } from '../src/site.config.mjs';
import { LOCALES, pagePath } from './form-state';
import { ROUTES, open, rel } from './helpers';

const DIST = 'dist';
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
const HTML = walk(DIST).filter((f) => f.endsWith('.html'));
const attrs = (tag: string) => Object.fromEntries([...tag.matchAll(/\s([a-z-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], m[2] ?? '']));
const tags = (html: string, name: string) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((m) => attrs(m[0]));

test('every img has width, height and alt; pictures offer AVIF and WebP; nothing comes from another host', () => {
  const problems: string[] = [];
  let count = 0;
  for (const file of HTML) {
    const html = readFileSync(file, 'utf8');
    const where = relative(DIST, file);
    for (const img of tags(html, 'img')) {
      count += 1;
      for (const a of ['width', 'height', 'alt']) if (!(a in img)) problems.push(`${where}: img without ${a} (${img.src})`);
      if (img.width && !(Number(img.width) > 0)) problems.push(`${where}: img width ${img.width}`);
    }
    for (const picture of [...html.matchAll(/<picture\b[\s\S]*?<\/picture>/g)].map((m) => m[0])) {
      const sources = tags(picture, 'source');
      const types = sources.map((s) => s.type);
      if (!types.includes('image/avif') || !types.includes('image/webp')) problems.push(`${where}: picture without AVIF and WebP sources`);
      const img = tags(picture, 'img')[0] ?? {};
      // JPEG fallback, several widths with w descriptors, and sizes on every candidate list.
      if (!/\.jpe?g$/.test(img.src ?? '')) problems.push(`${where}: fallback is not a JPEG (${img.src})`);
      for (const t of [...sources, img]) {
        const widths = (t.srcset ?? '').split(',').filter((c) => /\s\d+w$/.test(c.trim()));
        if (widths.length < 2) problems.push(`${where}: fewer than two widths in ${t.type ?? 'img'} srcset`);
        if (!t.sizes) problems.push(`${where}: no sizes on ${t.type ?? 'img'}`);
      }
    }
    const urls = [...tags(html, 'img'), ...tags(html, 'source')].flatMap((t) => [t.src, ...(t.srcset ?? '').split(',').map((s) => s.trim().split(/\s+/)[0])]).filter(Boolean);
    for (const u of urls) if (!u.startsWith(`${SITE_BASE}/`) && !u.startsWith('data:')) problems.push(`${where}: image from elsewhere ${u}`);
  }
  expect(problems).toEqual([]);
  expect(count, 'photos appear on the built pages').toBeGreaterThan(300);
});

const WIDE_ONLY = new Set(ROUTES.filter((r) => r.record.image_wide_only).map((r) => `${rel(r.path)}.html`));

test('one priority hero image per page at most; every other image is lazy and decodes async', () => {
  const problems: string[] = [];
  let heroes = 0;
  for (const file of HTML) {
    const html = readFileSync(file, 'utf8');
    const where = relative(DIST, file);
    const imgs = tags(html, 'img');
    const high = imgs.filter((i) => i.fetchpriority === 'high');
    if (high.length > 1) problems.push(`${where}: ${high.length} images with fetchpriority=high`);
    // A photo for wide screens only is lazy, so a phone never downloads it. Every other head photo starts at once.
    const wideOnly = WIDE_ONLY.has(where);
    for (const i of high) if ((i.loading === 'lazy') !== wideOnly) problems.push(`${where}: the priority image is ${wideOnly ? 'not ' : ''}lazy`);
    for (const i of imgs.filter((x) => x.fetchpriority !== 'high')) {
      if (i.loading !== 'lazy' || i.decoding !== 'async') problems.push(`${where}: ${i.src} loading=${i.loading} decoding=${i.decoding}`);
    }
    // The head image (home hero or page head) is the one priority image.
    const head = html.match(/<(?:div|figure) class="(?:hero-media|page-head-media(?: page-head-media-wide)?)"[\s\S]*?<img\b[^>]*>/)?.[0];
    if (head) {
      heroes += 1;
      if (!/fetchpriority="high"/.test(head)) problems.push(`${where}: head image without fetchpriority=high`);
    }
  }
  expect(problems).toEqual([]);
  expect(heroes, 'pages with a head photo').toBeGreaterThan(100);
});

test('no built image file is larger than 250 KB', () => {
  const files = walk(join(DIST, '_astro')).filter((f) => /\.(avif|webp|jpe?g|png)$/.test(f));
  expect(files.length).toBeGreaterThan(100);
  const big = files.map((f) => ({ f, size: statSync(f).size })).filter((x) => x.size > 250 * 1024).map((x) => `${relative(DIST, x.f)} ${(x.size / 1024).toFixed(0)} KB`);
  expect(big).toEqual([]);
});

// No stock portrait stands next to a name (owner's order, 25 December 2026: no invented people).
test('no invented people: team, use cases and home show no portrait next to a name', async ({ page }) => {
  for (const path of ['de/unternehmen', 'en-gb/use-cases/own-identity-provider', 'tr']) {
    await open(page, path);
    await expect(page.locator('main .person-photo img'), path).toHaveCount(0);
  }
});

// The head photo keeps its space before it loads (no layout shift) and fits the column at 320 px.
const SAMPLE = ['de', 'de/produkte/sdk', 'en-gb/company', 'tr/haberler', 'de/anwendungsbeispiele/urlaubsantraege-mit-freigabe'];
for (const width of [320, 1366]) {
  test(`head photos at ${width}: sized boxes, inside the page, meaningful alt text`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of SAMPLE) {
      await open(page, path);
      const head = page.locator('.hero-media img, .page-head-media img').first();
      await expect(head, path).toBeVisible();
      const box = await head.evaluate((el: HTMLImageElement) => {
        // The picture is the photo's mask: with scroll parallax the image itself is scaled inside it.
        const r = (el.closest('picture') ?? el).getBoundingClientRect();
        return { left: r.left, right: r.right, w: r.width, h: r.height, alt: el.alt, complete: el.complete && el.naturalWidth > 0, vw: document.documentElement.clientWidth };
      });
      expect(box.complete, `${path}: head photo loaded`).toBe(true);
      expect(box.left, path).toBeGreaterThanOrEqual(0);
      expect(box.right, path).toBeLessThanOrEqual(box.vw + 0.5);
      expect(box.h, path).toBeGreaterThan(box.w * 0.4);
      expect(box.alt.length, `${path}: alt text`).toBeGreaterThan(10);
    }
  });
}

test('photo pages exist in all three languages', () => {
  const withPhoto = ROUTES.filter((r) => r.record.image).map((r) => rel(r.path));
  for (const prefix of ['de', 'en-gb', 'tr']) expect(withPhoto.filter((p) => p === prefix || p.startsWith(`${prefix}/`)).length, prefix).toBeGreaterThan(30);
});

// Approved finding (28 December 2026): the contact page showed a sign-in screen, which has nothing to do with writing to
// us. It shows e-mail and call records now. On a phone the table looked like a part of the page, so it stays away there.
test('contact page: e-mail and call records beside the text on wide screens, neither shown nor downloaded on a phone or an upright tablet', async ({ page }) => {
  expect([...WIDE_ONLY].sort()).toEqual(LOCALES.map((l) => `${pagePath('contact', l)}.html`).sort());
  const alts = { 'de-DE': /einer E-Mail und einem Anruf/, 'en-GB': /one email and one phone call/, 'tr-TR': /bir e-posta ve bir telefon kaydı/ };
  const asked: string[] = [];
  page.on('request', (r) => r.resourceType() === 'image' && asked.push(r.url()));
  const photo = page.locator('main .page-head-media img');
  for (const [width, height, shown] of [[320, 640, false], [640, 320, false], [768, 1024, false], [895, 800, false], [896, 800, true], [1280, 800, true]] as const) {
    await page.setViewportSize({ width, height });
    for (const locale of LOCALES) {
      asked.length = 0;
      await open(page, pagePath('contact', locale));
      await page.waitForLoadState('networkidle');
      const where = `${locale} ${width}`;
      await expect(photo, where).toHaveCount(1);
      await expect(photo, where).toHaveAttribute('alt', alts[locale]);
      await expect(photo, where).toBeVisible({ visible: shown });
      await expect.poll(() => photo.evaluate((el) => (el as HTMLImageElement).naturalWidth > 0), where).toBe(shown);
      const names = await photo.evaluate((el) => [...el.closest('picture')!.querySelectorAll('source, img')].flatMap((s) => (s.getAttribute('srcset') ?? '').split(',').map((c) => c.trim().split(/\s+/)[0])));
      if (!shown) expect(asked.filter((u) => names.includes(new URL(u).pathname)), where).toEqual([]);
    }
  }
});
