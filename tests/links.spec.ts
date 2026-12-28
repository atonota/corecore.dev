import { MAIL } from '../src/lib/mail.mjs';
import { expect, test, type Page } from '@playwright/test';
import { BASE_URL } from '../playwright.config';
import { company, site, SITE_BASE } from '../src/site.config.mjs';
import { PAGES, label, open } from './helpers';

const base = new URL(BASE_URL);
const origin = base.origin;

// External hosts the site may link to. Anything else is a mistake.
const ALLOWED_HOSTS = new Set([
  'github.com',
  'docs.github.com',
  new URL(site.appSiteUrl).host,
  // Vendors' own public pages, the sources of the comparison page (read on 26 December 2026).
  'www.odoo.com',
  'www.odoo.sh',
  'auth0.com',
  // The investor (investor relations, company and news pages).
  'atonota.com',
  // Privacy statements of the measurement providers, linked from the privacy notice.
  'yandex.com',
  'policies.google.com',
  'support.google.com',
  'privacy.microsoft.com',
]);

// The company's own profile pages, by exact address: no other page on those hosts is allowed.
const PROFILES = new Set<string>(company.social_links.map((l: any) => l.url));

test('internal links and in-page anchors resolve on every page; addresses have no trailing slash', async ({ page, request }) => {
  // One pass over every page: the limit grows with the page count.
  test.setTimeout(Math.max(90_000, PAGES.length * 1_000));
  const status = new Map<string, number>();
  const ids = new Map<string, Set<string>>();
  const problems: string[] = [];
  const collected: { from: string; href: string }[] = [];
  for (const path of PAGES) {
    await open(page, path);
    for (const href of await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => (a as HTMLAnchorElement).href))) collected.push({ from: path, href });
  }
  for (const { from, href } of collected) {
    const target = new URL(href);
    if (target.protocol === 'mailto:') {
      // The only real address is the one in src/site.config.mjs.
      if (target.pathname !== MAIL && !/@example\.(com|org|net)$/.test(target.pathname)) problems.push(`${label(from)} mails a real-looking address: ${href}`);
      continue;
    }
    if (target.origin !== origin) {
      if (!PROFILES.has(href) && !ALLOWED_HOSTS.has(target.host)) problems.push(`${label(from)} links to an unexpected host: ${href}`);
      if (target.protocol !== 'https:') problems.push(`${label(from)} uses a non-https link: ${href}`);
      continue;
    }
    if (!target.pathname.startsWith(`${SITE_BASE}/`)) {
      problems.push(`${label(from)} links outside the base path: ${href}`);
      continue;
    }
    const key = target.pathname;
    if (key.endsWith('/') && key !== `${SITE_BASE}/`) problems.push(`${label(from)} -> ${key}: trailing slash`);
    if (!status.has(key)) status.set(key, (await request.get(`${origin}${key}`)).status());
    if (status.get(key) !== 200) problems.push(`${label(from)} -> ${key}: HTTP ${status.get(key)}`);
    if (target.hash && status.get(key) === 200) {
      if (!ids.has(key)) {
        const doc = await (await request.get(`${origin}${key}`)).text();
        ids.set(key, new Set(Array.from(doc.matchAll(/\sid="([^"]+)"/g)).map((m) => m[1])));
      }
      if (!ids.get(key)!.has(decodeURIComponent(target.hash.slice(1)))) problems.push(`${label(from)} -> ${key}${target.hash}: anchor missing`);
    }
  }
  expect([...new Set(problems)]).toEqual([]);
});

test('each page has a description and a title', async ({ page }) => {
  // One pass over every page: the limit grows with the page count.
  test.setTimeout(Math.max(90_000, PAGES.length * 1_000));
  for (const path of PAGES) {
    await open(page, path);
    const description = await page.locator('meta[name="description"]').getAttribute('content');
    expect(description?.length ?? 0, `description on ${label(path)}`).toBeGreaterThan(20);
    expect((await page.title()).length).toBeGreaterThan(3);
  }
});

// External links change outside this repository. Run on demand: EXTERNAL_LINKS=1.
async function externalLinks(page: Page) {
  const urls = new Set<string>();
  for (const path of PAGES.filter((p) => p.startsWith('de'))) {
    await open(page, path);
    for (const href of await page.evaluate(() => Array.from(document.querySelectorAll('a[href]')).map((a) => (a as HTMLAnchorElement).href))) {
      const u = new URL(href);
      if (u.protocol.startsWith('http') && u.origin !== origin) urls.add(`${u.origin}${u.pathname}`);
    }
  }
  return [...urls].sort();
}

// GitHub pages for empty repositories and the customer site before it is published may answer 404.
// This check records the answers for the report and does not fail.
test('other external links are recorded @external', async ({ page, request }, testInfo) => {
  test.skip(!process.env.EXTERNAL_LINKS, 'set EXTERNAL_LINKS=1 to check external links');
  for (const url of (await externalLinks(page))) {
    const res = await request.get(url, { maxRedirects: 5, failOnStatusCode: false });
    testInfo.annotations.push({ type: 'external', description: `${res.status()} ${url}` });
    console.log(`external ${res.status()} ${url}`);
  }
});
