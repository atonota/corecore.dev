// Measurement through Google Tag Manager (owner's decision, 26 December 2026): GA4, Yandex Metrica and
// Microsoft Clarity are tags inside one GTM container. Nothing loads and no cookie is set before
// consent or after a rejection. Analytics or marketing consent loads gtm.js once, after a Consent Mode
// default (everything denied) and an update that matches the choice. Tests never reach the network.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { BASE_URL, UNDECIDED_CONSENT } from '../playwright.config';
import { GTM_ID } from '../src/site.config.mjs';
import { blockVendors, open } from './helpers';

const origin = new URL(BASE_URL).origin;
const GTM_URL = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
const stored = (analytics: boolean, marketing: boolean) => ({
  cookies: [],
  origins: [{ origin, localStorage: [{ name: 'site-language', value: 'closed' }, { name: 'corecore-consent', value: JSON.stringify({ v: 1, necessary: true, analytics, marketing, date: '2026-12-26T00:00:00.000Z' }) }] }],
});

/** Every request that leaves this site, recorded from the start of the context. */
function offOrigin(context: BrowserContext) {
  const list: string[] = [];
  context.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith(origin) && !u.startsWith('data:')) list.push(u);
  });
  return list;
}

/** The dataLayer as plain arrays and objects (gtag pushes Arguments objects). */
const layer = (page: Page) =>
  page.evaluate(() => ((window as any).dataLayer || []).map((e: any) => (e && typeof e.length === 'number' && typeof e !== 'string' ? Array.from(e) : e)));
const consentCalls = (rows: any[]) => rows.filter((r) => Array.isArray(r) && r[0] === 'consent');
const gtmScripts = (page: Page) => page.locator('script[src*="googletagmanager.com"]').count();

test('the container id is set in one place and looks like a GTM id', () => {
  expect(GTM_ID).toMatch(/^GTM-[A-Z0-9]+$/);
});

test.describe('undecided visitor', () => {
  test.use({ storageState: UNDECIDED_CONSENT });

  test('nothing loads, no cookie, no tag manager and no dataLayer', async ({ page, context }) => {
    const hits = await blockVendors(context);
    const out = offOrigin(context);
    for (const path of ['de', 'en-gb/products', 'tr/yasal/cerezler']) {
      await open(page, path);
      await expect(page.locator('#consent-banner')).toBeVisible();
      expect(await gtmScripts(page), path).toBe(0);
      expect(await page.evaluate(() => 'dataLayer' in window), path).toBe(false);
    }
    expect(out).toEqual([]);
    expect(hits).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('rejected analytics and marketing', () => {
  test.use({ storageState: stored(false, false) });

  test('nothing loads and no cookie is set on several pages', async ({ page, context }) => {
    const hits = await blockVendors(context);
    const out = offOrigin(context);
    for (const path of ['de', 'de/produkte/sdk', 'en-gb/contact', 'tr/kaynaklar/katmanli-mimari']) {
      await open(page, path);
      expect(await gtmScripts(page), path).toBe(0);
      expect(await page.evaluate(() => 'dataLayer' in window), path).toBe(false);
    }
    expect(out).toEqual([]);
    expect(hits).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe('first choice in the banner', () => {
  test.use({ storageState: UNDECIDED_CONSENT });

  test('analytics only: gtm.js loads once after a denied default and an analytics-only update', async ({ page, context }) => {
    const hits = await blockVendors(context);
    const out = offOrigin(context);
    await open(page, 'en-gb');
    expect(out).toEqual([]);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.locator('#consent-banner input[data-category="analytics"]').check();
    await page.getByRole('button', { name: 'Save my choice' }).click();
    await expect.poll(() => hits.length).toBe(1);
    expect(hits).toEqual([GTM_URL]);
    expect(out).toEqual([GTM_URL]);
    expect(await gtmScripts(page)).toBe(1);
    await expect(page.locator(`script[src="${GTM_URL}"]`)).toHaveAttribute('async', '');

    const rows = await layer(page);
    const calls = consentCalls(rows);
    expect(calls.map((c) => c[1])).toEqual(['default', 'update']);
    expect(calls[0][2]).toEqual({
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
      functionality_storage: 'granted',
      security_storage: 'granted',
      wait_for_update: 500,
    });
    expect(calls[1][2]).toEqual({ analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
    const updateAt = rows.findIndex((r: any) => Array.isArray(r) && r[1] === 'update');
    const eventAt = rows.findIndex((r: any) => r && r.event === 'consent_update');
    const startAt = rows.findIndex((r: any) => r && r.event === 'gtm.js');
    // Order: consent default, consent update, the container start event, then the consent_update event.
    expect(startAt).toBeGreaterThan(updateAt);
    expect(eventAt).toBeGreaterThan(startAt);
    expect(rows[eventAt]).toEqual({ event: 'consent_update', consent_analytics: true, consent_marketing: false });
  });

  test('accept all, then reject: a denied update follows, gtm.js is not loaded again and measurement cookies go', async ({ page, context }) => {
    const hits = await blockVendors(context);
    await open(page, 'de');
    await page.getByRole('button', { name: 'Alle akzeptieren' }).click();
    await expect.poll(() => hits.length).toBe(1);
    let calls = consentCalls(await layer(page));
    expect(calls[calls.length - 1][2]).toEqual({ analytics_storage: 'granted', ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' });

    // Stand-ins for the cookies the real tags would set on this host.
    await page.evaluate(() => {
      for (const n of ['_ga', '_ga_ABC123', '_gid', '_ym_uid', '_ym_d', '_clck', '_clsk', '_gcl_au']) document.cookie = `${n}=1; path=/`;
      document.cookie = 'keep=1; path=/';
    });
    await page.getByRole('link', { name: 'Cookie-Einstellungen' }).click();
    await page.getByRole('button', { name: 'Alle ablehnen' }).click();
    await expect(page.locator('#consent-banner')).toBeHidden();

    const rows = await layer(page);
    calls = consentCalls(rows);
    expect(calls.filter((c) => c[1] === 'default')).toHaveLength(1);
    expect(calls[calls.length - 1]).toEqual(['consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' }]);
    expect(rows[rows.length - 1]).toEqual({ event: 'consent_update', consent_analytics: false, consent_marketing: false });
    expect(hits).toEqual([GTM_URL]);
    expect(await gtmScripts(page)).toBe(1);
    expect((await context.cookies()).map((c) => c.name)).toEqual(['keep']);
  });

  test('withdraw through window.consent pushes a denied update without a reload', async ({ page, context }) => {
    const hits = await blockVendors(context);
    await open(page, 'tr');
    await page.getByRole('button', { name: 'Tümünü kabul et' }).click();
    await expect.poll(() => hits.length).toBe(1);
    await page.evaluate(() => ((window as any).marker = 1));
    await page.evaluate(() => (window as any).consent.withdraw());
    expect(await page.evaluate(() => (window as any).marker)).toBe(1);
    const calls = consentCalls(await layer(page));
    expect(calls[calls.length - 1][2]).toMatchObject({ analytics_storage: 'denied', ad_storage: 'denied' });
    expect(hits).toEqual([GTM_URL]);
  });
});

test.describe('stored consent', () => {
  test.use({ storageState: stored(true, false) });

  test('stored analytics consent loads gtm.js once on every page load, marketing stays denied', async ({ page, context }) => {
    const hits = await blockVendors(context);
    await open(page, 'de');
    await expect.poll(() => hits.length).toBe(1);
    const calls = consentCalls(await layer(page));
    expect(calls.map((c) => c[1])).toEqual(['default', 'update']);
    expect(calls[1][2]).toMatchObject({ analytics_storage: 'granted', ad_storage: 'denied' });
    expect(await gtmScripts(page)).toBe(1);
    await open(page, 'de/produkte/sdk');
    await expect.poll(() => hits.length).toBe(2);
    expect(new Set(hits)).toEqual(new Set([GTM_URL]));
  });
});
