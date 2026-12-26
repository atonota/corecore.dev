// Node tests for the photographs (run: npm run test:scripts).
// The registry src/data/images.yaml is the single list of photos; GORSEL-KAYNAKLARI.md is generated from it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync, openSync, readSync, closeSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';
import { loadRegistry, imageReferences, photoIsDemo, IMAGE_DIR } from '../src/lib/image-registry.mjs';
import { creditsMarkdown } from '../scripts/image-credits.mjs';
import { demoItems } from '../scripts/demo-items.mjs';

const registry = loadRegistry();
const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
const imageFiles = () => walk(IMAGE_DIR).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).map((f) => relative(IMAGE_DIR, f)).sort();
const SOURCES = /^https:\/\/(unsplash\.com\/photos\/|www\.pexels\.com\/photo\/|pixabay\.com\/|openverse\.org\/image\/)/;

/** Image type and size from the file header (JPEG, PNG or WebP only). */
function probe(path) {
  const fd = openSync(path, 'r');
  const buf = Buffer.alloc(256 * 1024);
  const n = readSync(fd, buf, 0, buf.length, 0);
  closeSync(fd);
  const b = buf.subarray(0, n);
  if (b[0] === 0x89 && b.toString('ascii', 1, 4) === 'PNG') return { type: 'png', width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { type: 'webp', width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { type: 'webp', width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { type: 'webp', width: 1 + (v & 0x3fff), height: 1 + ((v >> 14) & 0x3fff) }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) { i += 1; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { type: 'jpeg', height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return { type: 'unknown', width: 0, height: 0 };
}

test('every image file has a registry entry and every entry has a file', () => {
  const files = imageFiles();
  const entries = registry.map((e) => e.file).sort();
  assert.deepEqual(files.filter((f) => !entries.includes(f)), [], 'files without an entry');
  assert.deepEqual(entries.filter((f) => !files.includes(f)), [], 'entries without a file');
  assert.equal(new Set(registry.map((e) => e.id)).size, registry.length, 'image ids are unique');
});

test('the site has a full set of photographs (40 to 70)', () => {
  assert.ok(registry.length >= 40 && registry.length <= 70, `${registry.length} images`);
});

test('every file really is a JPEG, PNG or WebP image and at most 2400 px on its long side', () => {
  for (const file of imageFiles()) {
    const info = probe(join(IMAGE_DIR, file));
    assert.notEqual(info.type, 'unknown', `${file} is not a JPEG, PNG or WebP image`);
    assert.ok(Math.max(info.width, info.height) <= 2400 && info.width > 0, `${file}: ${info.width}x${info.height}`);
    assert.ok(!file.includes('..') && /^[a-z0-9/-]+\.(jpe?g|png|webp)$/.test(file), `${file}: plain lowercase name`);
  }
});

test('every entry names its source page, author, licence, download date and alt text in three languages', () => {
  for (const e of registry) {
    for (const l of ['de-DE', 'en-GB', 'tr-TR', 'ru-RU']) assert.ok(e.alt?.[l]?.trim(), `${e.id}: alt text ${l}`);
    assert.match(String(e.downloaded), /^\d{4}-\d{2}-\d{2}$/, `${e.id}: date`);
    assert.ok(e.author && e.page && e.licence, `${e.id}: author, page and licence`);
    // Stock photos (demo content) come only from the allowed free sources, with their licence.
    if (e.licence !== 'Own photo') {
      assert.match(e.page, SOURCES, `${e.id}: source page from Unsplash, Pexels, Pixabay or Openverse`);
      assert.ok(e.author_page?.startsWith('https://'), `${e.id}: author page`);
      assert.ok(['Unsplash License', 'Pexels License', 'Pixabay Content License', 'CC0 1.0', 'Public Domain Mark 1.0'].includes(e.licence), `${e.id}: licence ${e.licence}`);
    }
  }
});

test('GORSEL-KAYNAKLARI.md lists every image file, every listed file exists, and it is up to date', () => {
  assert.ok(existsSync('GORSEL-KAYNAKLARI.md'), 'GORSEL-KAYNAKLARI.md exists');
  const text = readFileSync('GORSEL-KAYNAKLARI.md', 'utf8');
  const listed = [...text.matchAll(/`(src\/assets\/images\/[^`]+)`/g)].map((m) => m[1]);
  for (const file of imageFiles()) assert.ok(listed.includes(`src/assets/images/${file}`), `no credits entry for ${file}`);
  for (const path of listed) assert.ok(existsSync(path), `credits entry without a file: ${path}`);
  assert.equal(text, creditsMarkdown(), 'run npm run images:credits after changing src/data/images.yaml');
});

test('every image reference in the content names a registry entry, and every entry is used', () => {
  const ids = new Set(registry.map((e) => e.id));
  const refs = imageReferences();
  assert.deepEqual(refs.filter((r) => !ids.has(r.id)).map((r) => `${r.path}: ${r.id}`), []);
  const used = new Set(refs.map((r) => r.id));
  assert.deepEqual(registry.filter((e) => !used.has(e.id)).map((e) => e.id), [], 'unused images');
});

test('portraits next to a name, quote or job title come from Unsplash only', () => {
  const byId = new Map(registry.map((e) => [e.id, e]));
  // The invented team and testimonial people were removed on 25 December 2026. A real portrait is
  // either the owner's own photo or an Unsplash photo used with the person's consent.
  const people = imageReferences().filter((r) => r.role === 'person');
  for (const r of people) {
    const e = byId.get(r.id);
    assert.ok(e?.licence === 'Own photo' || /^https:\/\/unsplash\.com\/photos\//.test(e?.page ?? ''), `${r.path} ${r.where}: ${r.id}`);
  }
});

test('every demo photo is on the demo list (DEMO-ICERIK-LISTESI.md)', () => {
  const locked = registry.filter(photoIsDemo);
  const items = demoItems().filter((i) => i.collection === 'images');
  assert.equal(items.length, locked.length);
  const report = readFileSync('DEMO-ICERIK-LISTESI.md', 'utf8');
  for (const e of locked) assert.ok(report.includes(`src/assets/images/${e.file}`), `the demo list names ${e.file}`);
  // Since 26 December 2026 every image is a real screenshot of the product panel (owner's order: no stock photos).
  assert.equal(locked.length, 0);
  for (const e of registry) assert.equal(e.licence, 'Own photo', `${e.id}: own screenshot`);
  const raw = parse(readFileSync('src/data/images.yaml', 'utf8'));
  assert.ok(Array.isArray(raw.images));
});

// One rule everywhere: removing demo: true alone never unlocks a stock photo.
test('a stock photo stays on the demo list until the owner writes approved: true; the owner\'s own photo does not', () => {
  const stock = { licence: 'Unsplash License' };
  assert.equal(photoIsDemo({ ...stock, demo: true }), true);
  assert.equal(photoIsDemo({ ...stock }), true);
  assert.equal(photoIsDemo({ ...stock, approved: true }), false);
  assert.equal(photoIsDemo({ ...stock, approved: true, demo: true }), true);
  assert.equal(photoIsDemo({ licence: 'Own photo' }), false);
  assert.equal(photoIsDemo({ licence: 'Own photo', demo: true }), true);
});
