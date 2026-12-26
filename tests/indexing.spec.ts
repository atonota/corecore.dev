// Publishing at the custom domain root, with search indexing behind one switch (YAYIN.md, Phase A).
import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BASE_URL } from '../playwright.config';
import { SEARCH_INDEXING, SITE_BASE, SITE_URL } from '../src/site.config.mjs';
import { robotsContent } from '../src/lib/seo.mjs';

const DIST = 'dist';
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

test('production addresses: the custom domain at its root', () => {
  expect(SITE_URL).toBe(process.env.SITE_URL ? process.env.SITE_URL.replace(/\/+$/, '') : 'https://corecore.dev');
  expect(SITE_BASE).toBe('');
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs.length).toBeGreaterThan(100);
  for (const loc of locs) expect(loc).toMatch(/^https:\/\/corecore\.dev\/(de|en-gb|tr)(\/|$)/);
  const home = readFileSync(join(DIST, 'de.html'), 'utf8');
  expect(home).toContain('<link rel="canonical" href="https://corecore.dev/de">');
  expect(home).toContain('hreflang="x-default" href="https://corecore.dev/de"');
  // No address keeps the old project path (the repository link on github.com may contain the name).
  expect(home).not.toMatch(/(href|src|srcset|content)="\/corecore\.dev\//);
  expect(readFileSync(join(DIST, 'index.html'), 'utf8')).toContain('<meta http-equiv="refresh" content="0; url=/de">');
});

test('every built page carries the robots and googlebot tags the indexing switch asks for', () => {
  const problems: string[] = [];
  const pages = walk(DIST).filter((f) => f.endsWith('.html'));
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    const where = relative(DIST, file);
    const robots = html.match(/<meta name="robots" content="([^"]+)">/)?.[1] ?? null;
    const googlebot = html.match(/<meta name="googlebot" content="([^"]+)">/)?.[1] ?? null;
    if (!SEARCH_INDEXING) {
      if (robots !== 'noindex, nofollow') problems.push(`${where}: robots ${robots}`);
      if (googlebot !== 'noindex, nofollow') problems.push(`${where}: googlebot ${googlebot}`);
    } else if (robots && ![robotsContent({ indexing: true, noindex: true }), robotsContent({ indexing: true, noindex: false })].includes(robots)) problems.push(`${where}: robots ${robots}`);
  }
  expect(pages.length).toBeGreaterThan(150);
  expect(problems).toEqual([]);
});

test('robots.txt allows crawling, so crawlers can read the noindex tags, and lists the sitemap', async ({ request }) => {
  const robots = await (await request.get(`${new URL(BASE_URL).origin}${SITE_BASE}/robots.txt`)).text();
  expect(robots).toMatch(/^User-agent: \*$/m);
  // Every crawler may read everything: search engines, AI search assistants and AI training bots
  // (owner's decision, 26 December 2026).
  const groups = robots.split('\n\n').map((g) => g.split('\n').filter((l) => !l.startsWith('#')));
  expect(groups.find((g) => g.includes('User-agent: Googlebot'))).toContain('Allow: /');
  expect(groups.find((g) => g.includes('User-agent: *'))).toContain('Allow: /');
  for (const bot of ['GPTBot', 'ClaudeBot', 'anthropic-ai', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent', 'Bytespider', 'cohere-training-data-crawler', 'Amazonbot', 'img2dataset']) {
    expect(groups.find((g) => g.includes(`User-agent: ${bot}`)), bot).toContain('Allow: /');
  }
  expect(robots).not.toMatch(/^Disallow:/m);
  expect(robots).toContain(`Sitemap: ${SITE_URL}${SITE_BASE}/sitemap.xml`);
  // Yandex: the contact page's query parameters are not separate pages.
  expect(robots).toMatch(/^Clean-param: intent&product_id&service_id&solution_id \/$/m);
});

test('no notice bar: the pages show the finished look', () => {
  const home = readFileSync(join(DIST, 'de.html'), 'utf8');
  expect(home).not.toContain('demo-bar');
});
