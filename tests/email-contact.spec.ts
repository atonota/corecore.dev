// Owner's decision, 27 December 2026: while no form endpoint is set, the site shows its e-mail address
// in place of every form. A form that sends nothing and still thanks the visitor must never come back.
import { expect, test, type Locator } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { FORM_ON, LOCALES, MAIL, MAIL_ONLY, PRODUCT, pagePath } from './form-state';
import { ALL_PAGES, ROUTES, rel } from './site';
import { open, pageOverflow } from './helpers';

const INTENTS = ['sales', 'demo', 'partnership', 'supplier', 'media', 'general'];
const msg = (locale: string, key: string) => key.split('.').reduce((n: any, k) => n[k], JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8'))) as string;
const mailOf = async (link: Locator) => {
  const url = new URL((await link.getAttribute('href'))!);
  expect(url.protocol).toBe('mailto:');
  return { to: url.pathname, subject: url.searchParams.get('subject') ?? '' };
};

test.describe('contact page without a form endpoint', () => {
  test.skip(FORM_ON, MAIL_ONLY);

  for (const size of [{ width: 320, height: 640 }, { width: 640, height: 320 }]) {
    test(`${size.width}x${size.height}: the whole address is an e-mail link in the first view, with and without a subject`, async ({ page }) => {
      await page.setViewportSize(size);
      for (const locale of LOCALES) {
        for (const query of ['', '?intent=sales', '?intent=sales&product_id=cloud']) {
          await open(page, `${pagePath('contact', locale)}${query}`);
          const link = page.locator('main a[href^="mailto:"]').first();
          await expect(link).toHaveText(MAIL);
          const box = (await link.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.y + box.height, `${locale} ${query}: bottom edge`).toBeLessThanOrEqual(size.height);
          expect((await mailOf(link)).to).toBe(MAIL);
          expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
        }
      }
    });
  }

  test('the page the visitor came from sets the subject and shows it; unknown values are ignored', async ({ page }) => {
    const path = pagePath('contact', 'en-GB');
    const link = page.locator('main a[href^="mailto:"]').first();
    const context = page.locator('[data-mail-context]');
    await open(page, `${path}?intent=sales&product_id=cloud`);
    await expect(context).toBeVisible();
    await expect(context).toContainText('Topic: Sales');
    await expect(context).toContainText('Product: ');
    const { subject } = await mailOf(link);
    expect(subject).toMatch(new RegExp(`^${PRODUCT}: Sales, .*Cloud`, 'i'));
    await open(page, `${path}?intent=%3Cb%3Ex&product_id=nope`);
    await expect(context).toBeHidden();
    expect(await link.getAttribute('href')).toBe(`mailto:${MAIL}`);
  });

  test('without JavaScript every topic is an e-mail link with its own subject', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
    const page = await context.newPage();
    for (const locale of LOCALES) {
      await open(page, pagePath('contact', locale));
      const links = page.locator('#intents a[href^="mailto:"]');
      await expect(links).toHaveCount(INTENTS.length);
      for (const [i, intent] of INTENTS.entries()) {
        expect(await mailOf(links.nth(i))).toEqual({ to: MAIL, subject: `${PRODUCT}: ${msg(locale, `contact.intent.${intent}`)}` });
        expect((await links.nth(i).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    }
    await context.close();
  });
});

test.describe('other pages without a form endpoint', () => {
  test.skip(FORM_ON, MAIL_ONLY);

  test('the support page shows the address in place of the form', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const locale of LOCALES) {
      await open(page, pagePath('support', locale));
      const link = page.locator('#form a[href^="mailto:"]');
      await expect(link).toHaveCount(1);
      await expect(link).toHaveText(MAIL);
      expect((await mailOf(link)).subject).toMatch(new RegExp(`^${PRODUCT}: `));
      expect(await pageOverflow(page)).toBeLessThanOrEqual(0);
    }
  });

  test('the support page has the address in the first view of a phone', async ({ page }) => {
    for (const size of [{ width: 320, height: 640 }, { width: 640, height: 320 }]) {
      await page.setViewportSize(size);
      for (const locale of LOCALES) {
        await open(page, pagePath('support', locale));
        const box = (await page.locator('.page-head a[href^="mailto:"]').boundingBox())!;
        expect(box.y + box.height, `${locale} ${size.width}`).toBeLessThanOrEqual(size.height);
      }
    }
  });

  test('the address in the answer on the home page is a link', async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath('home', locale));
      await expect(page.locator(`#faq a[href="mailto:${MAIL}"]`), locale).toHaveText(MAIL);
    }
  });

  test('a topic has the same name in its card and in its e-mail link', async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath('contact', locale));
      const pairs = await page.locator('#intents li').evaluateAll((els) => els.map((el) => [el.querySelector('h3')!.textContent!.trim(), new URL(el.querySelector('a')!.href).searchParams.get('subject')!]));
      expect(pairs).toHaveLength(INTENTS.length);
      for (const [title, subject] of pairs) expect(subject, locale).toBe(`${PRODUCT}: ${title}`);
    }
  });

  test('the thank-you page does not thank for a message it never got; it names the address', async ({ page }) => {
    const none: Record<string, RegExp> = { 'de-DE': /nimmt keine Nachrichten entgegen/, 'en-GB': /does not take messages/, 'tr-TR': /Bu sayfa mesaj almaz/ };
    for (const locale of LOCALES) {
      await open(page, pagePath('thank_you', locale));
      expect(await page.title()).not.toMatch(/Dank|Thank|teşekkür/i);
      await expect(page.locator('h1')).not.toHaveText(/Dank|Thank|teşekkür/i);
      await expect(page.locator('main')).toContainText(none[locale]);
      await expect(page.locator(`main a[href="mailto:${MAIL}"]`)).toHaveText(MAIL);
    }
  });

  test('the privacy notice describes contact by e-mail (approved wording)', async ({ page }) => {
    const notice: Record<string, [string, string]> = {
      'de-DE': ['Kontakt per E-Mail', 'Wenn Sie uns eine E-Mail schreiben, erhalten wir Ihre Adresse und Ihre Nachricht. Wir nutzen diese Angaben nur, um Ihre Anfrage zu beantworten. Auf dieser Website gibt es derzeit kein Formular.'],
      'en-GB': ['Contact by email', 'If you write to us by email, we receive your address and your message. We use these details only to answer your request. There is no form on this website today.'],
      'tr-TR': ['E-posta ile iletişim', 'Bize e-posta yazarsanız adresinizi ve mesajınızı alırız. Bu bilgileri yalnız talebinizi yanıtlamak için kullanırız. Bu sitede bugün form yoktur.'],
    };
    for (const locale of LOCALES) {
      await open(page, pagePath('privacy', locale));
      const section = page.locator('main section', { has: page.getByRole('heading', { level: 2, name: notice[locale][0], exact: true }) }).last();
      await expect(section).toContainText(notice[locale][1]);
      await expect(page.getByRole('heading', { level: 2, name: /^(Formulare|Forms|Formlar)$/ })).toHaveCount(0);
    }
  });

  test('the support page and the home page name the e-mail way in their short answers', async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath('support', locale));
      await expect(page.locator('.page-head .lead'), locale).toContainText(/E-Mail|email|e-posta/);
      await open(page, pagePath('home', locale));
      await expect(page.locator('main #faq'), locale).toContainText(MAIL);
    }
  });

  test('the contact page shows the address as a link only', async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath('contact', locale));
      const plain = await page.locator('main').evaluate((main, mail) => {
        const copy = main.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('a, script').forEach((el) => el.remove());
        return copy.textContent!.includes(mail);
      }, MAIL);
      expect(plain, locale).toBe(false);
    }
  });

  // The demo and the question about a plan are requests of their own and keep their own names.
  test('the action to talk to the team has one name on the home page and in the menu', async ({ page }) => {
    for (const locale of LOCALES) {
      await open(page, pagePath('home', locale));
      const names = await page.locator(`:is(header, main) a.btn[href^="/${pagePath('contact', locale)}"]`).evaluateAll((els) => els.filter((el) => !el.closest('#pricing') && !/intent=demo/.test((el as HTMLAnchorElement).href)).map((el) => el.textContent!.trim()));
      expect(names.length, locale).toBeGreaterThanOrEqual(3);
      expect([...new Set(names)], locale).toHaveLength(1);
    }
  });

  test('no page has a form, tells the visitor to fill in one or links to the thank-you page', async ({ page }, info) => {
    test.skip(info.project.name !== 'chromium', 'Content does not depend on the engine.');
    test.setTimeout(Math.max(90_000, ALL_PAGES.length * 1_500));
    const NAMED = /Kontaktformular|contact form|iletişim formu|im Formular das Thema|in the form and|through the form|Formular in der Stellenanzeige|Formda konu|bu formla|über dieses Formular|through this form|formu doldur|vollständig bei uns ankommt|reaches us complete|eksiksiz ulaşır|Formularempfänger|Formun alıcısı/i;
    const thanks = LOCALES.map((l) => `/${pagePath('thank_you', l)}`);
    const problems: string[] = [];
    for (const route of ROUTES) {
      await page.goto(rel(route.path), { waitUntil: 'domcontentloaded' });
      if (await page.locator('form[data-form]').count()) problems.push(`${route.path}: form`);
      if (route.id !== 'thank_you') for (const t of thanks) if (await page.locator(`a[href="${t}"]`).count()) problems.push(`${route.path}: link to ${t}`);
      const text = ((await page.locator('main').textContent()) ?? '').replace(/\s+/g, ' ');
      const hit = NAMED.exec(text);
      if (hit) problems.push(`${route.path}: ${hit[0]}`);
    }
    expect(problems).toEqual([]);
  });
});

test('the privacy and legal notice pages show the address as an e-mail link', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of LOCALES) {
    for (const id of ['privacy', 'impressum']) {
      await open(page, pagePath(id, locale));
      const link = page.locator(`main a[href="mailto:${MAIL}"]`).first();
      await expect(link, `${id} ${locale}`).toHaveText(MAIL);
      expect(await pageOverflow(page), `${id} ${locale}`).toBeLessThanOrEqual(0);
    }
  }
});
