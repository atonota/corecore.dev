// Publish lock: fails while demo content remains (company settings and photos included), while the form
// endpoint is empty or while the legal company information is empty.
// The deploy workflow runs it before the Pages upload. Usage: npm run check:publish
import { publishProblems } from './demo-items.mjs';

const problems = publishProblems();
const demo = problems.filter((p) => p.kind === 'demo').length;
const photos = problems.filter((p) => p.kind === 'demo' && p.text.startsWith('demo photo')).length;
if (problems.length) {
  console.error('Not ready to publish:');
  if (demo) console.error(`- ${demo} demo items remain, ${photos} of them photos (run npm run demo:report for the list)`);
  for (const p of problems.filter((x) => x.kind !== 'demo')) console.error(`- ${p.text}`);
  process.exit(1);
}
console.log('Ready to publish: no demo content, form endpoint and company information are set.');
