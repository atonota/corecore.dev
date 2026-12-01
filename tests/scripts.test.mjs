// Node tests for the publish lock and the demo report (run: npm run test:scripts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { demoItems } from '../scripts/demo-items.mjs';
import { robotsContent } from '../src/lib/seo.mjs';
import { SEARCH_INDEXING } from '../src/site.config.mjs';

test('demo items are found in records and sections', () => {
  const items = demoItems();
  assert.ok(items.some((i) => i.collection === 'customer_stories' && !i.section));
  assert.ok(items.some((i) => i.collection === 'pages' && i.id === 'home' && i.section === 'quotes'));
  assert.ok(!items.some((i) => i.collection === 'products' && i.id === 'sdk'), 'real product facts carry no demo flag');
});

test('demo:report writes a Turkish list with file paths', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  assert.match(text, /# Örnek içerik listesi/);
  assert.match(text, /src\/content\/customer_stories\/nordlicht\.yaml/);
  assert.match(text, /## Almanca \(de-DE\)/);
});

test('the report lists every demo item, drafts included, with the right count', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  const items = demoItems();
  const draft = items.find((i) => i.id === 'news-draft-release');
  assert.ok(draft, 'the draft news item is a demo item');
  assert.match(text, /news-draft-release\.yaml/);
  assert.match(text, /taslak/i);
  const reported = Number(text.match(/Listede (\d+) örnek içerik var/)[1]);
  assert.equal(reported, items.length);
});

test('invented company settings are demo items and appear in the report', () => {
  const items = demoItems();
  assert.ok(items.some((i) => i.collection === 'settings' && i.id === 'company'));
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  assert.match(text, /src\/site\.config\.mjs/);
});

// The publish lock was removed on the owner's decision (YAYIN.md, 1 December 2026).
test('there is no publish lock any more; the demo list stays as the owner\'s checklist', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.equal(pkg.scripts['check:publish'], undefined);
  assert.ok(pkg.scripts['demo:report']);
  assert.throws(() => readFileSync('scripts/check-publish.mjs'));
});

// One switch decides indexing: both states are checked here, the built pages in indexing.spec.ts.
test('robots meta: noindex, nofollow everywhere while indexing is off; once on, system pages noindex and large image previews elsewhere', () => {
  assert.equal(SEARCH_INDEXING, false, 'the owner has not switched indexing on yet');
  assert.equal(robotsContent({ indexing: false, noindex: false }), 'noindex, nofollow');
  assert.equal(robotsContent({ indexing: false, noindex: true }), 'noindex, nofollow');
  assert.equal(robotsContent({ indexing: true, noindex: false }), 'max-image-preview:large');
  assert.equal(robotsContent({ indexing: true, noindex: true }), 'noindex');
});

test('the IndexNow key file matches the key, and the ping does nothing while indexing is off', () => {
  const { INDEXNOW_KEY } = { INDEXNOW_KEY: readFileSync('src/site.config.mjs', 'utf8').match(/INDEXNOW_KEY = '([0-9a-f]{32})'/)[1] };
  assert.equal(readFileSync(`public/${INDEXNOW_KEY}.txt`, 'utf8'), INDEXNOW_KEY);
  const run = spawnSync(process.execPath, ['scripts/indexnow.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /skipped/);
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
