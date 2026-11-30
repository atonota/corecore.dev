// Node tests for the publish lock and the demo report (run: npm run test:scripts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { demoItems, publishProblems } from '../scripts/demo-items.mjs';

test('demo items are found in records and sections', () => {
  const items = demoItems();
  assert.ok(items.some((i) => i.collection === 'customer_stories' && !i.section));
  assert.ok(items.some((i) => i.collection === 'pages' && i.id === 'home' && i.section === 'quotes'));
  assert.ok(!items.some((i) => i.collection === 'products' && i.id === 'sdk'), 'real product facts carry no demo flag');
});

test('check:publish fails while demo content and empty settings remain', () => {
  const run = spawnSync(process.execPath, ['scripts/check-publish.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /demo items remain/);
  assert.match(run.stderr, /form_endpoint is empty/);
});

test('demo:report writes a Turkish list with file paths', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  assert.match(text, /# Örnek içerik listesi/);
  assert.match(text, /src\/content\/customer_stories\/nordlicht\.yaml/);
  assert.match(text, /## Almanca \(de-DE\)/);
});

test('the report lists every demo item, drafts included, and its count equals the publish lock count', () => {
  const run = spawnSync(process.execPath, ['scripts/demo-report.mjs'], { encoding: 'utf8' });
  assert.equal(run.status, 0);
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  const items = demoItems();
  const draft = items.find((i) => i.id === 'news-draft-release');
  assert.ok(draft, 'the draft news item is a demo item');
  assert.match(text, /news-draft-release\.yaml/);
  assert.match(text, /taslak/i);
  const reported = Number(text.match(/Listede (\d+) örnek içerik var/)[1]);
  const lock = publishProblems().filter((p) => p.kind === 'demo').length;
  assert.equal(reported, items.length);
  assert.equal(reported, lock);
});

test('invented company settings are demo items and appear in the report', () => {
  const items = demoItems();
  assert.ok(items.some((i) => i.collection === 'settings' && i.id === 'company'));
  const text = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  assert.match(text, /src\/site\.config\.mjs/);
});
