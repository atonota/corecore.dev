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
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(data.checkedAt));
    const sentence = {
      'de-DE': `Wir haben den Produktstatus am ${date} geprüft.`,
      'en-GB': `We checked the status of both products on ${date}.`,
      'tr-TR': `Ürün durumlarını ${date} günü kontrol ettik.`,
    }[locale];
    const block = html.match(/data-product-status[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? '';
    assert.ok(block.includes(`datetime="${data.checkedAt}"`));
    assert.ok(block.replace(/<[^>]*>/g, '').includes(sentence), sentence);
    for (const id of ['corecore', 'idp-pass']) {
      assert.ok(html.includes(data.products[id].labels[locale]), id);
      // The page writes "name (status)".
      assert.match(block.replace(/<[^>]*>/g, ''), new RegExp(`\\S \\(${data.products[id].labels[locale]}\\)`), id);
    }
  });
}
