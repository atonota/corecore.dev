// Behaviour of the forms, in the build with an endpoint (npm run test:form). Without an endpoint no page
// shows a form (tests/email-contact.spec.ts). Sending is covered in tests/form-on.spec.ts.
import { expect, test } from '@playwright/test';
import { FORM_ENDPOINT, FORM_ON, NEEDS_FORM } from './form-state';
import { focusIndicatorProblem, open, tabKeys } from './helpers';

let KEYS = tabKeys('chromium');
test.beforeEach(({ browserName }) => {
  KEYS = tabKeys(browserName);
});

const THANKS = { de: 'de/danke', 'en-gb': 'en-gb/thank-you', tr: 'tr/tesekkurler' } as const;

test.describe('contact form', { tag: '@form' }, () => {
  test.skip(!FORM_ON, NEEDS_FORM);

  test('the form posts to the endpoint and knows the thank-you page of its language', async ({ page }) => {
    for (const [prefix, path] of [['de', 'de/kontakt'], ['en-gb', 'en-gb/contact'], ['tr', 'tr/iletisim']] as const) {
      await open(page, path);
      const form = page.locator('form#form-contact');
      await expect(form).toHaveAttribute('method', 'post');
      await expect(form).toHaveAttribute('action', FORM_ENDPOINT);
      expect(await form.getAttribute('data-thanks')).toMatch(new RegExp(`/${THANKS[prefix]}$`));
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

  test('errors are announced, linked and focusable; nothing is sent before every entry is valid', async ({ page }) => {
    const requests: string[] = [];
    await page.route(`${FORM_ENDPOINT}**`, (route) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{}' }));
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
    await expect(page.locator('#form-contact-name-error')).toHaveText('Please enter your name.');
    await summary.locator('a').first().click();
    await expect(page.locator('#form-contact-name')).toBeFocused();

    await page.fill('#form-contact-name', 'Erika Mustermann');
    await page.fill('#form-contact-email', 'not-an-address');
    await page.fill('#form-contact-message', 'Hello');
    await page.check('#form-contact-privacy');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page.locator('#form-contact-email-error')).toContainText('valid email address');

    expect(requests.filter((r) => r.startsWith('POST'))).toEqual([]);

    await page.fill('#form-contact-email', 'erika@example.com');
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page).toHaveURL(/\/en-gb\/thank-you$/);
    // One POST to the endpoint; no entry ever stands in an address.
    expect(requests.filter((r) => r.startsWith('POST'))).toEqual([`POST ${FORM_ENDPOINT}`]);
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

// The speak-up page is a sample record and is not built (owner's decision, 26 December 2026). The
// application form appears on job ads; with no open position there is none to test today.
test('the support form follows the same rule', { tag: '@form' }, async ({ page }) => {
  test.skip(!FORM_ON, NEEDS_FORM);
  await open(page, 'de/support');
  const form = page.locator('form#form-support');
  await expect(form).toHaveCount(1);
  await expect(form).toHaveAttribute('action', FORM_ENDPOINT);
  expect(await form.getAttribute('data-thanks')).toMatch(new RegExp(`/${THANKS.de}$`));
});
