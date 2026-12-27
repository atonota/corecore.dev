// The real form (npm run test:form). The endpoint is answered inside the test; nothing leaves the machine.
import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { FORM_ENDPOINT, FORM_ON, LOCALES, MAIL, NEEDS_FORM, pagePath } from './form-state';
import { focusIndicatorProblem, open, pageOverflow } from './helpers';

const MESSAGES: Record<string, Record<string, string>> = {
  'de-DE': { name: 'Bitte geben Sie Ihren Namen ein.', email: 'Bitte geben Sie Ihre E-Mail-Adresse ein.', message: 'Bitte schreiben Sie Ihre Nachricht.' },
  'en-GB': { name: 'Please enter your name.', email: 'Please enter your email address.', message: 'Please write your message.' },
  'tr-TR': { name: 'Lütfen adınızı yazın.', email: 'Lütfen e-posta adresinizi yazın.', message: 'Lütfen mesajınızı yazın.' },
};
const GENERIC = /Bitte füllen Sie dieses Feld aus|Please fill in this field|Lütfen bu alanı doldurun|Bitte wählen Sie eine Option|Please choose an option|Lütfen bir seçenek seçin/;
const submit = (page: Page) => page.locator('#form-contact button[type="submit"]').click();
const fill = async (page: Page) => {
  await page.fill('#form-contact-name', 'Erika Mustermann');
  await page.fill('#form-contact-email', 'erika@example.com');
  await page.fill('#form-contact-message', 'Hello');
  await page.check('#form-contact-privacy');
};
const colour = (page: Page, value: string) =>
  page.evaluate((v) => {
    const p = document.createElement('p');
    p.style.color = v;
    document.body.append(p);
    const c = getComputedStyle(p).color;
    p.remove();
    return c;
  }, value);

test.describe('form with an endpoint', { tag: '@form' }, () => {
  test.skip(!FORM_ON, NEEDS_FORM);

  test('every error names its field, in the summary too, in three languages', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const locale of LOCALES) {
      for (const [id, form] of [['contact', 'contact'], ['support', 'support']]) {
        await open(page, `${pagePath(id, locale)}${id === 'contact' ? '?intent=partnership' : ''}`);
        await page.locator(`#form-${form} button[type="submit"]`).click();
        const summary = page.locator('.form-errors');
        await expect(summary).toBeFocused();
        for (const [field, text] of Object.entries(MESSAGES[locale])) {
          await expect(page.locator(`#form-${form}-${field}-error`)).toHaveText(text);
          await expect(summary.getByRole('link', { name: text })).toHaveCount(1);
        }
        await expect(summary).not.toContainText(GENERIC);
        const links = await summary.locator('a').allTextContents();
        expect(new Set(links).size, 'no two entries read the same').toBe(links.length);
        expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
      }
    }
  });

  test('errors use the error colour of the site, in light and dark, and pass axe', async ({ page }) => {
    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await open(page, pagePath('contact', 'de-DE'));
      await submit(page);
      const summary = page.locator('.form-errors');
      const style = await summary.evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, title: getComputedStyle(el.querySelector('.form-errors-title')!).color, link: getComputedStyle(el.querySelector('a')!).color }));
      expect(style.background).toBe(await colour(page, 'var(--c-field-invalid)'));
      expect(style.title).toBe(await colour(page, 'var(--c-danger)'));
      expect(style.link).toBe(await colour(page, 'var(--c-danger)'));
      expect(await page.locator('#form-contact-name-error').evaluate((el) => getComputedStyle(el).color)).toBe(await colour(page, 'var(--c-danger)'));
      const result = await new AxeBuilder({ page }).include('#form-contact').withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(result.violations.map((v) => v.id), scheme).toEqual([]);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await summary.focus();
      expect(await focusIndicatorProblem(page)).toBe('');
    }
  });

  test('the thank-you page opens only after the endpoint accepted the message, once', async ({ page }) => {
    const posts: string[] = [];
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await page.route(`${FORM_ENDPOINT}**`, async (route) => {
      posts.push(route.request().postData() ?? '');
      await gate;
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"ok":true}' });
    });
    await open(page, `${pagePath('contact', 'en-GB')}?intent=sales&product_id=cloud`);
    await fill(page);
    const button = page.locator('#form-contact button[type="submit"]');
    await button.click();
    await expect(button).toHaveAttribute('aria-disabled', 'true');
    // A second press while the message is on its way sends nothing (Playwright would wait for the button).
    await button.click({ force: true });
    await expect(page).toHaveURL(/\/en-gb\/contact/);
    release();
    await expect(page).toHaveURL(new RegExp(`/${pagePath('thank_you', 'en-GB')}$`));
    await expect(page.locator('h1')).toHaveText(/Thank you/);
    expect(posts).toHaveLength(1);
    for (const part of ['Erika Mustermann', 'erika@example.com', 'sales', 'cloud']) expect(posts[0]).toContain(part);
  });

  test('the contact page still leads with the address', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const locale of ['de-DE', 'en-GB', 'tr-TR']) {
      await open(page, pagePath('contact', locale));
      const link = page.locator('.page-head a[href^="mailto:"]');
      await expect(link).toHaveText(MAIL);
      const box = (await link.boundingBox())!;
      expect(box.y + box.height, locale).toBeLessThanOrEqual(640);
    }
  });

  test('a failed sending keeps the entries, says so and offers the e-mail address', async ({ page }) => {
    let mode: 'status' | 'network' = 'status';
    await page.route(`${FORM_ENDPOINT}**`, (route) => (mode === 'status' ? route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: '' }) : route.abort()));
    for (const m of ['status', 'network'] as const) {
      mode = m;
      await open(page, pagePath('contact', 'tr-TR'));
      await fill(page);
      await submit(page);
      const summary = page.locator('.form-errors');
      await expect(summary).toBeFocused();
      await expect(summary.locator('.form-errors-title')).toHaveText('Mesajınız gönderilemedi.');
      await expect(summary.locator(`a[href^="mailto:${MAIL}"]`)).toHaveText(MAIL);
      await expect(page).toHaveURL(/\/tr\/iletisim$/);
      await expect(page.locator('#form-contact-message')).toHaveValue('Hello');
      await expect(page.locator('#form-contact button[type="submit"]')).not.toHaveAttribute('aria-disabled', 'true');
    }
  });

  test('without JavaScript the form posts to the endpoint and keeps its names', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await open(page, pagePath('contact', 'de-DE'));
    const form = page.locator('#form-contact');
    await expect(form).toHaveAttribute('method', 'post');
    await expect(form).toHaveAttribute('action', FORM_ENDPOINT);
    for (const name of ['name', 'email', 'message', 'privacy']) await expect(form.locator(`[name="${name}"]`)).toHaveCount(1);
    await context.close();
  });
});
