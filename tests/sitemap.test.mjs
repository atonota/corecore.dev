// Node tests for the build-verified sitemap (src/integrations/sitemap.ts) and the crawler policy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readPage, sitemapXml, expectedPaths, writeSitemaps } from '../src/integrations/sitemap.ts';
import { robotsTxt, SEARCH_BOTS, TRAINING_BOTS } from '../src/lib/crawlers.mjs';

const doc = (head) => `<!doctype html><html lang="de-DE"><head>${head}</head><body><main>x</main></body></html>`;
const U = 'https://example.org/de/x';

test('only full documents with a self-referencing canonical are listed', () => {
  const ok = readPage(doc(`<link rel="canonical" href="${U}"><meta name="DCTERMS.modified" content="2026-12-01"><link rel="alternate" hreflang="en-GB" href="https://example.org/en-gb/x"><meta property="og:image" content="https://example.org/_astro/a.jpg">`), U);
  assert.deepEqual(ok, { url: U, lastmod: '2026-12-01', alternates: [{ hreflang: 'en-GB', href: 'https://example.org/en-gb/x' }], image: 'https://example.org/_astro/a.jpg' });
  assert.equal(readPage(doc('<link rel="canonical" href="https://example.org/de/other">'), U), null, 'canonical elsewhere');
  assert.equal(readPage(doc(''), U), null, 'no canonical (thank-you, 404)');
  assert.equal(readPage(doc(`<link rel="canonical" href="${U}"><meta http-equiv="refresh" content="0; url=/de">`), U), null, 'redirect');
  assert.equal(readPage('<html><body>fragment', U), null, 'not a full document');
  assert.equal(readPage(doc(`<link rel="canonical" href="${U}"><meta property="og:image" content="https://example.org/og/default.png">`), U).image, undefined, 'the branded default is not a page photo');
});

test('the XML has lastmod, alternates and images', () => {
  const xml = sitemapXml([{ url: U, lastmod: '2026-12-01', alternates: [{ hreflang: 'x-default', href: U }], image: 'https://example.org/a.jpg' }]);
  assert.match(xml, /<lastmod>2026-12-01<\/lastmod>/);
  assert.match(xml, /hreflang="x-default"/);
  assert.match(xml, /<image:image><image:loc>https:\/\/example\.org\/a\.jpg<\/image:loc><\/image:image>/);
});

test('a registry page missing from the build stops the build with a clear message', () => {
  const dist = mkdtempSync(join(tmpdir(), 'sitemap-'));
  mkdirSync(join(dist, 'de'));
  writeFileSync(join(dist, 'de.html'), doc('<link rel="canonical" href="https://corecore.dev/de"><meta name="DCTERMS.modified" content="2026-12-01">'));
  assert.ok(expectedPaths('.').length > 100);
  assert.throws(() => writeSitemaps(dist, '.', 'https://corecore.dev', ''), /missing from the build/);
});

test('robots.txt: search bots read, training bots do not, everything parses as groups', () => {
  const txt = robotsTxt({ siteUrl: 'https://corecore.dev', base: '' });
  for (const line of txt.split('\n')) assert.match(line, /^(|#.*|User-agent: \S+|Allow: \/|Disallow: \/|Clean-param: \S+ \/|Sitemap: https:\/\/\S+)$/, line);
  const groups = txt.split('\n\n').map((g) => g.split('\n').filter((l) => !l.startsWith('#')));
  const groupOf = (bot) => groups.find((g) => g.includes(`User-agent: ${bot}`));
  for (const b of SEARCH_BOTS) assert.ok(groupOf(b).includes('Allow: /'), b);
  for (const b of TRAINING_BOTS) assert.ok(groupOf(b).includes('Disallow: /'), b);
  assert.ok(groupOf('*').includes('Allow: /'));
  assert.match(txt, /^Sitemap: https:\/\/corecore\.dev\/sitemap\.xml$/m);
  // Search console verification: Google and Bing are verified outside the page; the Yandex tag is written
  // only once the owner pastes the code into YANDEX_VERIFICATION (Russian version, 26 December 2026).
  const head = readFileSync('src/components/SeoHead.astro', 'utf8');
  assert.ok(!/msvalidate|google-site-verification/.test(head), 'no Google or Bing verification tags');
  assert.match(head, /\{YANDEX_VERIFICATION && <meta name="yandex-verification" content=\{YANDEX_VERIFICATION\} \/>\}/, 'the Yandex tag depends on the setting');
});
