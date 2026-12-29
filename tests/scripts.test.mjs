// Node tests for the publish lock and the demo report (run: npm run test:scripts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { demoItems } from '../scripts/demo-items.mjs';
import { stripInlineComments } from '../src/integrations/inline-script-comments.mjs';
import { robotsContent } from '../src/lib/seo.mjs';
import { applyContactState, assertPrivacyFitsForm } from '../src/loaders/yaml-records.mjs';
import { SEARCH_INDEXING, company } from '../src/site.config.mjs';

test('demo items are found in records and sections', () => {
  const items = demoItems();
  // The application process on the careers page is still sample content.
  assert.ok(items.some((i) => i.collection === 'pages' && i.id === 'careers' && i.section === 'process'));
  // The company details are real since 26 December 2026 (owner's data): the contact page and the
  // legal pages carry no demo flag for them any more.
  assert.ok(!items.some((i) => i.collection === 'pages' && i.id === 'contact' && i.section === 'details'), 'the company details are real');
  for (const id of ['impressum', 'privacy', 'cookies', 'terms']) assert.ok(!items.some((i) => i.collection === 'pages' && i.id === id), `${id} carries no demo flag`);
  // Real content carries no demo flag (owner's order, 25 December 2026): products, platform pages,
  // use cases and the home page were rewritten from the product repository.
  for (const collection of ['customer_stories', 'features']) assert.ok(!items.some((i) => i.collection === collection), `${collection} carry no demo flag`);
  assert.ok(!items.some((i) => i.collection === 'pages' && i.id === 'home'), 'the home page carries no demo flag');
  assert.ok(!items.some((i) => i.collection === 'products' && i.id === 'sdk'), 'real product facts carry no demo flag');
});

test('demo:report writes a Turkish list with file paths', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  assert.match(text, /# Örnek içerik listesi/);
  assert.match(text, /src\/content\/pages\/careers\.yaml/);
  assert.match(text, /## Almanca \(de-DE\)/);
});

test('the report lists every demo item with the right count; the former draft news item is real now', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  const items = demoItems();
  // The 25 December 2026 release note replaced the sample draft (owner's order: no demo content).
  assert.ok(!items.some((i) => i.id === 'news-draft-release'), 'the release note is real content');
  assert.doesNotMatch(text, /news-draft-release\.yaml/);
  const reported = Number(text.match(/Listede (\d+) örnek içerik var/)[1]);
  assert.equal(reported, items.length);
});

// The owner supplied the real company data on 26 December 2026: the settings are no demo item.
test('the company settings hold the real company data and are no demo item', () => {
  const items = demoItems();
  assert.ok(!items.some((i) => i.collection === 'settings' && i.id === 'company'));
  assert.equal(company.demo, undefined);
  assert.equal(company.legal_company_name, 'AtonotA Arge Teknolojileri A.Ş.');
  assert.match(company.registered_address, /34490 Başakşehir, İstanbul, Türkiye$/);
  assert.equal(company.tax_office, 'Halkalı Vergi Dairesi');
  assert.equal(company.tax_number, '5050332467');
  // Data the owner has not given stays out; nothing is invented.
  for (const key of ['registration_number', 'mersis_number', 'representatives']) assert.equal(company[key], undefined, key);
  // The owner's address (27 December 2026) stands in for the forms while no endpoint is set.
  assert.equal(company.contact_channels.email, 'support@corecore.dev');
  if (!process.env.FORM_ENDPOINT) assert.equal(company.contact_channels.form_endpoint, '');
  assert.equal(company.contact_channels.phone, '');
  assert.doesNotMatch(JSON.stringify(company), /Muster|example\.com/);
});

// The publish lock was removed on the owner's decision (YAYIN.md, 1 December 2026).
test('there is no publish lock any more; the demo list stays as the owner\'s checklist', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(pkg.scripts['check:publish'], undefined);
  assert.ok(pkg.scripts['demo:report']);
  assert.throws(() => readFileSync('scripts/check-publish.mjs'));
});

// One switch decides indexing: both states are checked here, the built pages in indexing.spec.ts.
// The owner opened the site to search engines on 25 December 2026 (the sister site did the same).
test('robots meta: indexing is on; system pages noindex, every other page index with full snippets and large images', () => {
  assert.equal(SEARCH_INDEXING, true, 'the owner switched indexing on');
  assert.equal(robotsContent({ indexing: false, noindex: false }), 'noindex, nofollow');
  assert.equal(robotsContent({ indexing: false, noindex: true }), 'noindex, nofollow');
  assert.equal(robotsContent({ indexing: true, noindex: false }), 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1');
  assert.equal(robotsContent({ indexing: true, noindex: true }), 'noindex, follow');
});

test('the IndexNow key file comes from the bulunabilirlik package, not from public/', async () => {
  const { existsSync } = await import('node:fs');
  const { default: findability } = await import('../bulunabilirlik.config.mjs');
  const INDEXNOW_KEY = readFileSync('src/site.config.mjs', 'utf8').match(/INDEXNOW_KEY = '([0-9a-f]{32})'/)[1];
  assert.equal(findability.indexnow.key, INDEXNOW_KEY);
  assert.ok(!existsSync(`public/${INDEXNOW_KEY}.txt`), 'the package writes dist/<key>.txt; a copy in public/ would stop the build');
});

// White label (owner's order, 1 December 2026): the hashed deny list catches a planted name in the
// sources, and the real sources are clean. The names themselves are never written in this repository.
test('white-label guard: the sources are clean and a hashed name is caught', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const clean = spawnSync(process.execPath, ['scripts/white-label.mjs'], { encoding: 'utf8', env: { ...process.env, OUT_DIR: 'no-build-here' } });
  assert.equal(clean.status, 0, clean.stderr);
  const list = JSON.parse(readFileSync('scripts/white-label-hashes.json', 'utf8'));
  assert.ok(Object.keys(list.families).length >= 6);
  for (const f of Object.values(list.families)) for (const h of f.hashes) assert.match(h, /^[0-9a-f]{64}$/);
  // A planted word whose hash is added to a copy of the list is found.
  const dir = mkdtempSync(join(tmpdir(), 'wl-'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'page.md'), 'Runs on Zzplantedname servers.');
  const hash = spawnSync(process.execPath, [join(process.cwd(), 'scripts/white-label.mjs'), 'hash', 'zzplantedname'], { encoding: 'utf8' }).stdout.split(' ')[0];
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, 'scripts', 'white-label-hashes.json'), JSON.stringify({ families: { test: { hashes: [hash] } } }));
  writeFileSync(join(dir, 'scripts', 'white-label.mjs'), readFileSync('scripts/white-label.mjs'));
  const dirty = spawnSync(process.execPath, ['scripts/white-label.mjs'], { cwd: dir, encoding: 'utf8' });
  assert.equal(dirty.status, 1);
  assert.match(dirty.stderr, /src\/page\.md: test/);
  assert.doesNotMatch(dirty.stderr, /zzplantedname/i);
});

test('inline scripts lose comment lines and indentation only; code, addresses, multi-line text and data blocks stay', () => {
  const html = '<script>\n  // note\n  var a = "https://x.test"; // kept\n</script><script type="application/ld+json">\n// data\n</script>';
  assert.equal(stripInlineComments(html), '<script>\nvar a = "https://x.test"; // kept\n</script><script type="application/ld+json">\n// data\n</script>');
  for (const text of ['<script>\n  var a = `x\n    y`;\n</script>', '<script>\n  var a = "x\\\n    y";\n</script>']) assert.equal(stripInlineComments(text), text);
});

const pageRecord = async (id) => {
  const { parse } = await import('yaml');
  return parse(readFileSync(new URL(`../src/content/pages/${id}.yaml`, import.meta.url), 'utf8'));
};

test('privacy notice: the approved e-mail text without a form, the original forms text with one', async () => {
  const mail = applyContactState(await pageRecord('privacy'), false);
  const form = applyContactState(await pageRecord('privacy'), true);
  assert.deepEqual(['de-DE', 'en-GB', 'tr-TR'].map((l) => mail.translations[l].texts.forms.title), ['Kontakt per E-Mail', 'Contact by email', 'E-posta ile iletişim']);
  assert.deepEqual(['de-DE', 'en-GB', 'tr-TR'].map((l) => form.translations[l].texts.forms.title), ['Formulare', 'Forms', 'Formlar']);
});

test('a real form endpoint stops the build until the owner has approved a new privacy text', async () => {
  const form = applyContactState(await pageRecord('privacy'), true);
  const mail = applyContactState(await pageRecord('privacy'), false);
  const live = 'https://forms.corecore.dev/messages';
  for (const record of [form, mail]) {
    for (const locale of ['de-DE', 'en-GB', 'tr-TR']) {
      const one = { ...record, translations: { [locale]: record.translations[locale] } };
      assert.throws(() => assertPrivacyFitsForm(one, live), /privacy\.yaml.*owner/s, locale);
    }
  }
  // No form, or the reserved test address of "npm run test:form": nothing goes live.
  assertPrivacyFitsForm(mail, '');
  assertPrivacyFitsForm(form, 'https://form.example/messages');
  const approved = structuredClone(form);
  for (const tr of Object.values(approved.translations)) tr.texts.forms.md = 'Text approved by the owner.';
  assertPrivacyFitsForm(approved, live);
});

test('speak-up page: the summary without a form promises no anonymity', async () => {
  const record = applyContactState(await pageRecord('speak_up'), false);
  assert.match(record.translations['de-DE'].summary, /E-Mail an uns ist nicht anonym/);
  assert.match(record.translations['en-GB'].summary, /email to us is not anonymous/);
  assert.match(record.translations['tr-TR'].summary, /e-posta isimsiz olmaz/);
  for (const tr of Object.values(record.translations)) assert.doesNotMatch(tr.summary, /auf Wunsch anonym|anonymously if you wish|Adınızı yazmak zorunda değilsiniz/);
});

test('undated summaries carry no contract count', async () => {
  const { parse } = await import('yaml');
  const feature = parse(readFileSync(new URL('../src/content/features/api-sdk.yaml', import.meta.url), 'utf8'));
  for (const record of [await pageRecord('home'), feature]) for (const tr of Object.values(record.translations)) assert.doesNotMatch(tr.summary, /\d+ OpenAPI/);
});
