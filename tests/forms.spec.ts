// Forms are complete but, while no endpoint is configured (demo mode), they never send data:
// fields have no name, and a valid submit only opens the thank-you page of the same language.
import { expect, test } from '@playwright/test';
import { company } from '../src/site.config.mjs';
import { focusIndicatorProblem, open, tabKeys } from './helpers';

let KEYS = tabKeys('chromium');
test.beforeEach(({ browserName }) => {
  KEYS = tabKeys(browserName);
});

const DEMO = !company.contact_channels.form_endpoint;
const THANKS = { de: 'de/danke', 'en-gb': 'en-gb/thank-you', tr: 'tr/tesekkurler' } as const;

test.describe('contact form', () => {
  test.skip(!DEMO, 'these checks describe demo mode');

  test('fields have no name and the form leads to the thank-you page', async ({ page }) => {
    for (const [prefix, path] of [['de', 'de/kontakt'], ['en-gb', 'en-gb/contact'], ['tr', 'tr/iletisim']] as const) {
      await open(page, path);
      const form = page.locator('form#form-contact');
      await expect(form).toHaveAttribute('method', 'get');
      expect(await form.getAttribute('action')).toMatch(new RegExp(`/${THANKS[prefix]}$`));
      const named = await form.evaluate((f: HTMLFormElement) => Array.from(f.elements).filter((e: any) => e.name).map((e: any) => e.name));
      expect(named, `submittable names in ${path}`).toEqual([]);
    }
  });

  test('intent and context come from the query; fields follow the intent', async ({ page }) => {
    await open(page, 'de/kontakt?intent=partnership&product_id=sdk&solution_id=nicht-vorhanden');
    await expect(page.locator('input[data-field="intent"][value="partnership"]')).toBeChecked();
    await expect(page.locator('#form-contact-intent-combo')).toContainText('Partnerschaft');
    const context = page.locator('[data-context]');
    await expect(context).toBeVisible();
    await expect(context).toContainText('Partnerschaft');
    await expect(context).toContainText('SDK');
    // Unknown ids are ignored, never echoed.
    await expect(context).not.toContainText('nicht-vorhanden');
    await expect(page.locator('[data-field-box="partner_type"]')).toBeVisible();
    await expect(page.locator('[data-field-box="publication"]')).toBeHidden();
    await page.locator('#form-contact-intent-combo').click();
    await page.getByRole('option', { name: 'Presse und Medien' }).click();
    await expect(page.locator('[data-field-box="publication"]')).toBeVisible();
    await expect(page.locator('[data-field-box="partner_type"]')).toBeHidden();
  });

  test('errors are announced, linked and focusable; a valid form sends nothing', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(`${r.method()} ${r.url()}`));
    await open(page, 'en-gb/contact?intent=sales');
    requests.length = 0;
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    const summary = page.locator('.form-errors');
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(summary.locator('.form-errors-title')).toHaveText(/Please check \d entries\./);
    const name = page.locator('#form-contact-name');
    await expect(name).toHaveAttribute('aria-invalid', 'true');
    const describedBy = (await name.getAttribute('aria-describedby')) ?? '';
    expect(describedBy).toContain('form-contact-name-error');
    await expect(page.locator('#form-contact-name-error')).toHaveText('Please fill in this field.');
    await summary.locator('a').first().click();
    await expect(page.locator('#form-contact-name')).toBeFocused();

    await page.fill('#form-contact-name', 'Erika Mustermann');
    await page.fill('#form-contact-email', 'not-an-address');
    await page.fill('#form-contact-message', 'Hello');
    await page.check('#form-contact-privacy');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page.locator('#form-contact-email-error')).toContainText('valid email address');

    await page.fill('#form-contact-email', 'erika@example.com');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page).toHaveURL(/\/en-gb\/thank-you$/);
    // Only the thank-you page itself was requested: no POST, nothing in the query.
    expect(requests.filter((r) => r.startsWith('POST'))).toEqual([]);
    expect(requests.some((r) => r.includes('erika') || r.includes('Mustermann'))).toBe(false);
  });

  test('keyboard: the topic combobox and the submit button show the focus bar', async ({ page }) => {
    await open(page, 'tr/iletisim');
    const combo = page.locator('#form-contact-intent-combo');
    await combo.focus();
    await page.keyboard.press(KEYS.next);
    await page.keyboard.press(KEYS.prev);
    await expect(combo).toBeFocused();
    expect(await focusIndicatorProblem(page)).toBe('');
    await page.keyboard.press('ArrowDown');
    await expect(combo).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(combo).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('input[data-field="intent"]:checked')).toHaveCount(1);
    await expect(combo).toBeFocused();
    await page.locator('#form-contact button[type="submit"]').focus();
    expect(await focusIndicatorProblem(page)).toBe('');
  });
});

// The speak-up page is a sample record and is not built (owner's decision, 26 December 2026).
test('support and application forms follow the same demo rule', async ({ page }) => {
  test.skip(!DEMO, 'demo mode only');
  for (const [path, id, thanks] of [
    ['de/support', 'form-support', THANKS.de],
    // The application form appears on job ads; with no open position there is none to test today.
  ] as const) {
    await open(page, path);
    const form = page.locator(`form#${id}`);
    await expect(form).toHaveCount(1);
    expect(await form.getAttribute('action')).toMatch(new RegExp(`/${thanks}$`));
    const named = await form.evaluate((f: HTMLFormElement) => Array.from(f.elements).filter((e: any) => e.name).map((e: any) => e.name));
    expect(named, path).toEqual([]);
  }
});
