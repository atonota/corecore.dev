// Node tests for the findability settings (bulunabilirlik.config.mjs). The shared bulunabilirlik
// package writes the sitemap, robots.txt, ai.txt, llms.txt and the Markdown twins; its own tests
// cover those files. These tests cover what this site feeds into it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findReservations, normalizeConfig } from 'bulunabilirlik';
import config from '../bulunabilirlik.config.mjs';
import { LOCALES } from '../src/lib/registry.mjs';
import { INDEXNOW_KEY } from '../src/site.config.mjs';

test('the settings are valid and follow the site config', () => {
  const c = normalizeConfig(config);
  assert.equal(c.siteRoot, 'https://corecore.dev/');
  assert.deepEqual(c.locales.map((l) => l.code), LOCALES.map((l) => l.code));
  assert.equal(c.indexnow.key, INDEXNOW_KEY);
  assert.equal(c.consent.selector, '[data-consent]');
});

test('every indexable registry page is expected in the build', () => {
  const paths = config.expectedPages();
  assert.ok(paths.length > 100, `${paths.length} pages`);
  assert.ok(paths.includes('/de/plattform'));
  assert.ok(!paths.some((p) => /danke|thank|tesekkur/.test(p)), 'the thank-you page is never expected');
});

test('llms.txt lists the home page first, then the platform pages, then the rest', () => {
  const rank = (path) => config.llms.rank({ url: `https://corecore.dev${path}` });
  assert.equal(rank('/de'), -1);
  assert.equal(rank('/de/plattform'), 0);
  assert.equal(rank('/en-gb/platform/tenancy'), 0);
  assert.equal(rank('/de/produkte'), 1);
});

test('llms.txt and ai.txt make no training reservation; stock photos keep their licence; no verification tag', () => {
  assert.deepEqual(config.llms.details.flatMap((d) => findReservations(d)), []);
  assert.ok(config.ai.notes.some((n) => /Third-party photos .* keep their own licence/.test(n)));
  assert.ok(!/msvalidate|google-site-verification|yandex-verification/.test(readFileSync('src/components/SeoHead.astro', 'utf8')), 'no verification tags');
});
