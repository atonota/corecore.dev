// Publish lock. Usage: npm run check:publish [-- --demo-public [--dist <folder>]]
//
// Strict (default): fails while demo content remains (company settings and photos included), while
// the form endpoint is empty or while the legal company information is empty.
//
// --demo-public: the owner decided to publish the front pages while demo content remains. This mode
// passes with demo items only when the built site (default ./dist) shows the notice bar and noindex
// on every page and robots.txt disallows crawling. Forms stay inert while the endpoint is empty, so an
// empty endpoint is allowed here. With no demo content left it behaves exactly like the strict lock.
// The deploy workflow runs this mode after downloading the built site, before the Pages upload.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { publishProblems } from './demo-items.mjs';

const args = process.argv.slice(2);
const demoPublic = args.includes('--demo-public');
const distArg = args.indexOf('--dist');
const dist = distArg >= 0 ? args[distArg + 1] : 'dist';

const problems = publishProblems();
const demo = problems.filter((p) => p.kind === 'demo').length;
const photos = problems.filter((p) => p.kind === 'demo' && p.text.startsWith('demo photo')).length;

function strict() {
  if (problems.length) {
    console.error('Not ready to publish:');
    if (demo) console.error(`- ${demo} demo items remain, ${photos} of them photos (run npm run demo:report for the list)`);
    for (const p of problems.filter((x) => x.kind !== 'demo')) console.error(`- ${p.text}`);
    process.exit(1);
  }
  console.log('Ready to publish: no demo content, form endpoint and company information are set.');
}

/** Problems of the built site in public demo mode: every page needs the bar and noindex. */
function demoBuildProblems() {
  if (!existsSync(dist)) return [`no built site at ${dist} (run npm run build first)`];
  const out = [];
  const walk = (dir) => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
  const pages = walk(dist).filter((f) => f.endsWith('.html'));
  if (!pages.length) out.push(`no HTML pages in ${dist}`);
  for (const file of pages) {
    const html = readFileSync(file, 'utf8');
    if (!html.includes('class="demo-bar"')) out.push(`${relative(dist, file)}: no notice bar`);
    if (!html.includes('<meta name="robots" content="noindex">')) out.push(`${relative(dist, file)}: no noindex`);
  }
  const robots = existsSync(join(dist, 'robots.txt')) ? readFileSync(join(dist, 'robots.txt'), 'utf8') : '';
  if (!/^Disallow: \/$/m.test(robots)) out.push('robots.txt does not disallow crawling');
  return out;
}

if (!demoPublic || demo === 0) strict();
else {
  const other = problems.filter((p) => p.kind !== 'demo' && !p.text.startsWith('contact_channels.form_endpoint'));
  const build = demoBuildProblems();
  if (other.length || build.length) {
    console.error('Not ready to publish as a public demo:');
    for (const p of other) console.error(`- ${p.text}`);
    for (const p of build.slice(0, 20)) console.error(`- ${p}`);
    if (build.length > 20) console.error(`- and ${build.length - 20} more`);
    process.exit(1);
  }
  console.log(`Ready to publish as a public demo: ${demo} demo items (${photos} photos) remain, every page shows the notice bar and noindex, robots.txt disallows crawling, forms send nothing.`);
}
