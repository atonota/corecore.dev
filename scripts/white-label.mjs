// White-label guard (owner's order, 1 December 2026): the names of the software, vendors and hosting
// providers the products run on must never reach a visitor or a crawler. The repository is public, so
// the names are not listed here: scripts/white-label-hashes.json holds only SHA-256 hashes of the
// lowercase words (and a few two-word phrases). This script hashes every word of the sources and of
// the built site, every path segment and every file name, and fails when a hash matches.
//
//   node scripts/white-label.mjs            scan src and the build (OUT_DIR or dist)
//   node scripts/white-label.mjs hash WORD  print the hash for a new entry
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

if (process.argv[2] === 'hash') {
  for (const w of process.argv.slice(3)) console.log(`${sha(w.toLowerCase())}  ${w.toLowerCase()}`);
  process.exit(0);
}

const LIST = JSON.parse(readFileSync(new URL('./white-label-hashes.json', import.meta.url), 'utf8'));
// family -> Set of hashes; one entry per word, or per two words joined by one space.
const families = Object.entries(LIST.families).map(([name, f]) => ({ name, words: new Set(f.hashes), allowIn: f.allowIn ?? [] }));

const TEXT = /\.(astro|ts|mjs|js|json|yaml|yml|md|css|html|xml|txt|svg|webmanifest)$/i;
const SKIP_DIRS = new Set(['node_modules', '.git', 'test-results', 'playwright-report']);

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

// Words: letters, digits and underscore, lowercased. Hyphens, dots, slashes and apostrophes split words,
// so a slug part, a CSS class part and a Turkish suffix ("…'de") are checked on their own.
const words = (text) => text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) ?? [];

function findings(text, where, rel) {
  const found = [];
  const list = words(text);
  for (let i = 0; i < list.length; i++) {
    const one = sha(list[i]);
    const two = i + 1 < list.length ? sha(`${list[i]} ${list[i + 1]}`) : null;
    for (const f of families) {
      if (f.allowIn.some((a) => rel.endsWith(a))) continue;
      if (f.words.has(one) || (two && f.words.has(two))) found.push(`${where}: ${f.name} (word ${i + 1})`);
    }
  }
  return found;
}

const root = process.cwd();
const targets = [join(root, 'src'), join(root, 'public'), join(root, process.env.OUT_DIR || 'dist')].filter(existsSync);
const problems = [];
let files = 0;
for (const dir of targets) {
  for (const file of walk(dir)) {
    const rel = relative(root, file).split(sep).join('/');
    files += 1;
    problems.push(...findings(rel, `${rel} (path)`, rel));
    if (TEXT.test(file)) problems.push(...findings(readFileSync(file, 'utf8'), rel, rel));
  }
}

if (problems.length) {
  console.error(`White-label check failed: ${problems.length} finding(s). The names are not printed; see the families in scripts/white-label-hashes.json.`);
  for (const p of problems.slice(0, 200)) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`White-label check: ${files} files in ${targets.map((t) => relative(root, t)).join(', ')}, no listed name found.`);
