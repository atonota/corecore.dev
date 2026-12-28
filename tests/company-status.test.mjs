import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const data = JSON.parse(readFileSync('src/product-status.json', 'utf8'));
const routes = [
  ['de-DE', 'de/unternehmen', 'de/investmentansatz'],
  ['en-GB', 'en-gb/company', 'en-gb/investment-approach'],
  ['tr-TR', 'tr/sirket', 'tr/yatirim-yaklasimi'],
];

for (const [locale, route, approach] of routes) {
  test(`published company page includes current product status in ${locale}`, () => {
    const html = readFileSync(join(process.env.OUT_DIR || 'dist', route + '.html'), 'utf8');
    assert.ok(html.includes(`href="https://atonota.com/${approach}"`));
    assert.ok(html.includes(`datetime="${data.checkedAt}"`));
    for (const id of ['corecore', 'idp-pass']) {
      assert.ok(html.includes(data.products[id].labels[locale]), id);
    }
  });
}
