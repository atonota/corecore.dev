import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { site } from '../src/site.config.mjs';
import { PAGES, ROUTES, label, open, rel } from './helpers';

const STATUS_LABELS: Record<string, string[]> = {
  'de-DE': ['Verfügbar', 'In Entwicklung', 'Geplant'],
  'en-GB': ['Available', 'In development', 'Planned'],
  'tr-TR': ['Hazır', 'Geliştiriliyor', 'Planlandı'],
};

test('home pages keep the real product facts', async ({ page }) => {
  for (const [path, words] of [
    // Real state on 25 December 2026: code merged and tested, environments not installed yet.
    ['de', ['SaaS-Plattform', 'MIT-Lizenz', 'AGPL-3.0', 'noch nicht installiert', 'DevOps-Leitung']],
    ['en-gb', ['SaaS platform', 'MIT licence', 'AGPL-3.0', 'not installed yet', 'DevOps lead']],
    ['tr', ['SaaS platformudur', 'MIT lisanslıdır', 'AGPL-3.0', 'henüz kurulmadı', 'DevOps sorumlumuz']],
  ] as const) {
    await open(page, path);
    const text = await page.locator('main').innerText();
    for (const w of words) expect(text, `${path}: ${w}`).toContain(w);
    for (const href of [site.githubOrgUrl, `${site.appSiteUrl}/${path}`]) {
      expect(await page.locator(`main a[href="${href}"]`).count(), `${path} links to ${href}`).toBeGreaterThan(0);
    }
  }
  // The drawing of the layers is on the architecture page, one tap from the home page.
  for (const [home, path] of [['de', 'de/plattform/architektur'], ['en-gb', 'en-gb/platform/architecture'], ['tr', 'tr/platform/mimari']]) {
    await open(page, home);
    await expect(page.locator(`main a[href="/${path}"]`)).toHaveCount(1);
    await open(page, path);
    await expect(page.locator('figure.diagram').first()).toBeVisible();
    await expect(page.locator('figure.diagram').first()).toHaveAttribute('aria-label', new RegExp(site.productName));
  }
});

test('every status badge uses one of the three labels of its language', async ({ page }) => {
  // The badges are in the HTML that the server sends; no script writes them. So the browser reads the HTML of
  // every page without drawing it. Drawing all pages one after another took longer than the time limit in CI.
  await open(page, 'de');
  const pages = await page.evaluate(async (urls) => {
    const read = async (url: string) => {
      const response = await fetch(url);
      const main = new DOMParser().parseFromString(await response.text(), 'text/html').querySelector('main');
      return { ok: response.ok && !!main, labels: [...(main?.querySelectorAll('.badge') ?? [])].map((e) => (e.lastChild?.textContent || '').trim()) };
    };
    const results: Awaited<ReturnType<typeof read>>[] = [];
    for (let i = 0; i < urls.length; i += 8) results.push(...(await Promise.all(urls.slice(i, i + 8).map(read))));
    return results;
  }, ROUTES.map((r) => r.path));
  expect(pages).toHaveLength(ROUTES.length);
  for (const [i, r] of ROUTES.entries()) {
    expect(pages[i].ok, `${r.path} opens and has a main part`).toBe(true);
    for (const l of pages[i].labels) expect(STATUS_LABELS[r.locale], `badge "${l}" on ${r.path}`).toContain(l);
  }
  expect(pages.flatMap((p) => p.labels).length).toBeGreaterThan(100);
});

// The owner reported the lawyer's approval of the privacy and cookie texts on 27 December 2026, of the legal notice on 28 December 2026 and of the other four legal texts on 29 December 2026.
const REVIEWED = ['privacy', 'cookies', 'impressum', 'terms', 'data_processing', 'subprocessors', 'accessibility'];
const DRAFT_WORDS = /Entwurf|rechtliche Prüfung|juristische Prüfung|\bdraft\b|legal review|lawyers?\b|taslak|hukukçu|hukuki inceleme|hukuken incelen|rechtlich geprüft|legally reviewed/i;

test('legal pages start with the draft notice, reviewed ones with the date of their text', async ({ page }) => {
  const notice: Record<string, string> = { 'de-DE': 'Entwurf: rechtliche Prüfung ausstehend', 'en-GB': 'Draft, awaiting legal review', 'tr-TR': 'Taslak: hukukçu onayı bekliyor' };
  const dated: Record<string, string> = { 'de-DE': 'Stand dieses Textes', 'en-GB': 'Date of this text', 'tr-TR': 'Metnin tarihi' };
  for (const r of ROUTES.filter((x) => ['privacy', 'cookies', 'terms', 'accessibility', 'impressum', 'data_processing', 'subprocessors'].includes(x.id))) {
    await page.goto(rel(r.path));
    const first = page.locator('main .notice').first();
    const reviewed = REVIEWED.includes(r.id);
    expect(r.record.legal_draft === false, `${r.path} is marked as reviewed`).toBe(reviewed);
    await expect(first).toContainText((reviewed ? dated : notice)[r.locale]);
    if (reviewed) expect((await page.locator('main').textContent())!.replace(/[\u00ad\u2060\u200b]/g, ''), r.path).not.toMatch(DRAFT_WORDS);
    const order = await page.evaluate(() => {
      const n = document.querySelector('main .notice');
      const h2 = document.querySelector('main h2:not(.sr-only h2)');
      return !!n && (!h2 || !!(n.compareDocumentPosition(h2) & Node.DOCUMENT_POSITION_FOLLOWING));
    });
    expect(order, `draft notice first on ${r.path}`).toBe(true);
  }
});

// Both sites make the same promise about a personal data breach (lawyer's request, 29 December 2026).
test('the agreement explains a personal data breach in detail', async ({ request }) => {
  const claims: Record<string, string[]> = {
    'de-DE': ['unverzüglich', 'ungefähre Zahl', 'wahrscheinlichen Folgen', 'Ursache', '72 Stunden', 'schriftlichen Ablauf'],
    'en-GB': ['without undue delay', 'approximate number', 'likely consequences', 'the cause', '72 hours', 'written process'],
    'tr-TR': ['gecikmeden haber veririz', 'yaklaşık sayısını', 'olası sonuçlarını', 'nedenini araştırırız', '72 saattir', 'yazılı sürecini'],
  };
  const pages = ROUTES.filter((r) => r.id === 'data_processing');
  expect(pages).toHaveLength(3);
  for (const p of pages) {
    const html = await (await request.get(rel(p.path))).text();
    const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, ' ').replace(/&shy;|[\u00ad\u2060\u200b]/g, '');
    for (const c of claims[p.locale]) expect(text, `${p.locale}: ${c}`).toContain(c);
  }
});

test('the agreement gives the approved deletion periods and no page gives the old one', async ({ request }) => {
  const claims: Record<string, string[]> = {
    'de-DE': ['32 Tagen', 'weiteren 180 Tagen', 'E-Mail', 'gesetzlich aufbewahren'],
    'en-GB': ['32 days', 'a further 180 days', 'email', 'the law requires us to keep'],
    'tr-TR': ['32 gün içinde vazgeç', 'bundan sonraki en geç 180 gün içinde sileriz', 'e-posta göndeririz', 'Yasanın saklamamızı istediği'],
  };
  const old = /mindestens 6 Monate|at least 6 months|en az 6 ay/;
  for (const r of ROUTES) {
    const html = await (await request.get(rel(r.path))).text();
    const text = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, ' ').replace(/&shy;|[\u00ad\u2060\u200b]/g, '');
    expect(text, r.path).not.toMatch(old);
    if (r.id === 'data_processing') for (const c of claims[r.locale]) expect(text, `${r.locale}: ${c}`).toContain(c);
  }
});

test('no page says that a legal text is a draft or still waits for a lawyer', async ({ request }) => {
  const waiting = /Entwurf des Vertrags|Der Text ist ein Entwurf|rechtliche Prüfung|Anwalt hat ihn noch nicht geprüft|draft agreement|text is a draft|legal review|lawyer has (not )?reviewed|sözleşmenin taslağı|Metin bir taslak|hukukçu onayı|avukat incelemedi/i;
  for (const r of ROUTES) {
    const html = await (await request.get(rel(r.path))).text();
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>')).replace(/<[^>]+>/g, ' ').replace(/&shy;|[\u00ad\u2060\u200b]/g, '');
    expect(main, r.path).not.toMatch(waiting);
  }
});

test('the privacy notice tells the truth about this site', async ({ page }) => {
  for (const [path, claims] of [
    // Measurement with consent (owner's decision, 26 December 2026): the three tools, the tag manager,
    // consent as the legal basis and a possible transfer outside the EU and Türkiye are named.
    ['de/rechtliches/datenschutz', ['Google Analytics', 'Yandex Metrica', 'Microsoft Clarity', 'Google Tag Manager', 'Einwilligung', 'außerhalb der EU', 'GitHub Pages']],
    ['en-gb/legal/privacy', ['Google Analytics', 'Yandex Metrica', 'Microsoft Clarity', 'Google Tag Manager', 'consent', 'outside the EU', 'GitHub Pages']],
    ['tr/yasal/gizlilik', ['Google Analytics', 'Yandex Metrica', 'Microsoft Clarity', 'Google Tag Manager', 'açık rıza', 'yurt dışına', 'GitHub Pages']],
  ] as const) {
    await open(page, path);
    const text = await page.locator('main').innerText();
    for (const c of claims) expect(text, `${path}: ${c}`).toContain(c);
  }
});

// The default test visitor rejected analytics and marketing: then no cookie and no third-party script.
test('with analytics and marketing rejected the site sets no cookies and loads no third-party script', async ({ page, context }) => {
  for (const path of PAGES.filter((_, i) => i % 5 === 0)) await open(page, path);
  expect(await context.cookies()).toEqual([]);
  const external = await page.evaluate(() => Array.from(document.scripts).filter((s) => s.src).map((s) => s.src));
  expect(external).toEqual([]);
});

test('demo contact data uses only example domains and placeholder names', async () => {
  const offenders: string[] = [];
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  for (const file of walk('src/content')) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi)) {
      if (!/@example\.(com|org|net)$/i.test(m[0]) && !/@users\.noreply\.github\.com$/.test(m[0])) offenders.push(`${file}: ${m[0]}`);
    }
  }
  expect(offenders).toEqual([]);
});

test('plain-language rules: no semicolons, long dashes or "-mektedir" forms in visible text', async ({ page }) => {
  const problems: string[] = [];
  for (const path of PAGES) {
    await open(page, path);
    const text = await page.evaluate(() => {
      const clone = document.body.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('script, style, pre, code, svg').forEach((n) => n.remove());
      return clone.textContent || '';
    });
    if (text.includes(';')) problems.push(`${label(path)}: semicolon`);
    if (/[—–]/.test(text)) problems.push(`${label(path)}: long dash`);
    if (/(mekte|makta)d[ıi]r/i.test(text)) problems.push(`${label(path)}: -mektedir form`);
    if (/\s(→|->)\s/.test(text)) problems.push(`${label(path)}: arrow joining ideas`);
  }
  expect(problems).toEqual([]);
});

test('product name, domains and repository links live only in the config file', async () => {
  const offenders: string[] = [];
  const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  for (const file of walk('src')) {
    if (file.endsWith('site.config.mjs')) continue;
    const body = readFileSync(file, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/(^|\s)\/\/.*$/gm, '$1')
      .replace(/^\s*#.*$/gm, '')
      // The shared status file names its products by id; its texts hold no name.
      .replace(file.endsWith('product-status.json') ? /"(corecore|idp-pass)": \{/g : /$^/, '');
    for (const needle of ['github.com/atonota', 'atonota.github.io', 'karacaismail.github.io', 'corecore.app', 'corecore.dev', 'atonota.com']) {
      if (body.includes(needle)) offenders.push(`${file}: ${needle}`);
    }
    if (/\bcorecore\b/i.test(body.replace(/corecore-(theme|consent)/g, ''))) offenders.push(`${file}: product name`);
    if (/\bidp pass\b/i.test(body)) offenders.push(`${file}: identity product name`);
  }
  expect(offenders).toEqual([]);
});

// Turkish addresses the reader with "siz". The three corecore sites use these exact strings.
// Orchestrator's decision (voice cycle 1, DUG-2): a button that names the reader's own action uses the
// bare form in the reader's voice; body text keeps "siz".
test('the Turkish theme button speaks in the reader\'s voice', async ({ page }) => {
  const messages = JSON.parse(readFileSync('src/i18n/tr-TR.json', 'utf8'));
  expect([messages.meta.themeToLight, messages.meta.themeToDark, messages.meta.themeToAuto]).toEqual([
    'Açık temayı kullan',
    'Koyu temayı kullan',
    'Sistem temasını kullan',
  ]);
  await page.emulateMedia({ colorScheme: 'light' });
  await open(page, 'tr');
  const button = page.locator('.theme-toggle');
  await expect(button).toHaveAccessibleName('Koyu temayı kullan');
  await button.click();
  await expect(button).toHaveAccessibleName('Açık temayı kullan');
  await button.click();
  await expect(button).toHaveAccessibleName('Sistem temasını kullan');
});

// Plain Turkish never joins ideas with "·", "/" or "→". Code, links and standard names such as
// "ISO/IEC" are exempt.
test('Turkish main text joins no ideas with a middle dot, slash or arrow', async ({ page }) => {
  const problems: string[] = [];
  for (const path of PAGES.filter((p) => p === 'tr' || p.startsWith('tr/'))) {
    await open(page, path);
    const text = await page.evaluate(() => {
      const main = document.querySelector('main')!.cloneNode(true) as HTMLElement;
      main.querySelectorAll('code, pre, a, script, style, [lang]:not([lang="tr-TR"])').forEach((n) => n.remove());
      // textContent glues neighbouring blocks together ("GeçerliISO/IEC"); a space keeps words apart.
      main.querySelectorAll('*').forEach((n) => n.append(' '));
      return main.textContent || '';
    });
    const cleaned = text.replace(/\b[A-Z]{2,}\/[A-Z]{2,}\b/g, '');
    if (cleaned.includes('·')) problems.push(`/${path}: middle dot`);
    if (cleaned.includes('→')) problems.push(`/${path}: arrow`);
    const slash = cleaned.match(/\p{L}\s*\/\s*\p{L}/u);
    if (slash) problems.push(`/${path}: slash "${slash[0]}"`);
  }
  expect(problems).toEqual([]);
});

// The invented telephone and e-mail lines were removed (25 December 2026); name and address stay.
test('contact details put each part on its own line in every language', async ({ page }) => {
  for (const path of ['de/kontakt', 'en-gb/contact', 'tr/iletisim']) {
    await open(page, path);
    const address = page.locator('#details address').first();
    await expect(address).toBeVisible();
    expect(await address.innerText()).not.toContain('·');
    const lines = await address.locator('.address-line').allInnerTexts();
    expect(lines.length, path).toBeGreaterThanOrEqual(2);
    const tops = await address.locator('.address-line').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(new Set(tops).size, `${path}: one line each`).toBe(tops.length);
  }
});
