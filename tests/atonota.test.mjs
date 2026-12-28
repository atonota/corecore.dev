import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const cases = [
  ['de-DE', 'Forschung und Entwicklung', 'Technologie-Start-ups', 'de/investmentansatz'],
  ['en-GB', 'research and development', 'technology startups', 'en-gb/investment-approach'],
  ['tr-TR', 'araştırma ve geliştirme', 'teknoloji girişimlerine', 'tr/yatirim-yaklasimi'],
];

for (const [locale, research, startups, path] of cases) {
  for (const page of ['company', 'investors']) {
    test(`${page} describes AtonotA and links to its investment approach in ${locale}`, () => {
      const record = parse(readFileSync(`src/content/pages/${page}.yaml`, 'utf8'));
      const copy = JSON.stringify(record.translations[locale]);
      assert.ok(copy.includes(research));
      assert.ok(copy.includes(startups));
      assert.ok(copy.includes(`https://atonota.com/${path}`));
    });
  }
}
