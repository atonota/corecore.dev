// Writes DEMO-ICERIK-LISTESI.md: every demo item per language with its file path (Turkish).
// Drafts are listed too and marked as drafts. Usage: npm run demo:report
import { writeFileSync } from 'node:fs';
import { demoItems, LOCALES } from './demo-items.mjs';

const items = demoItems();
const names = { 'de-DE': 'Almanca', 'en-GB': 'İngilizce', 'tr-TR': 'Türkçe' };
const where = (item) => (item.section ? `bölüm \`${item.section}\`` : item.collection === 'settings' ? 'site ayarı' : 'kaydın tamamı');
const lines = [
  '# Örnek içerik listesi',
  '',
  'Bu liste `npm run demo:report` komutuyla üretilir. Listeyi elle düzenlemeyin.',
  '',
  `Listede ${items.length} örnek içerik var. Her içerik \`demo: true\` işaretini taşır.`,
  '',
  'Her içeriği gerçek bilgiyle değiştirin. Sonra `demo: true` satırını silin.',
  '',
  'Taslak olarak işaretli maddeler sitede görünmez. Yayın kilidi bu maddeleri de sayar.',
  '',
];
for (const locale of LOCALES) {
  lines.push(`## ${names[locale]} (${locale})`, '');
  for (const item of items) {
    const draft = item.drafts.includes(locale) ? ' (taslak, sitede görünmez)' : '';
    lines.push(`- ${item.titles[locale] || item.id}${draft}: ${where(item)}. Dosya: \`${item.path}\``);
  }
  lines.push('');
}
writeFileSync('DEMO-ICERIK-LISTESI.md', lines.join('\n'));
console.log(`DEMO-ICERIK-LISTESI.md: ${items.length} items`);
