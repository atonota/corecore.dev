// Publish lock: fails while demo content remains, while the form endpoint is empty
// or while the legal company information is empty. The deploy workflow runs it before Pages.
// Usage: npm run check:publish
import { demoItems } from './demo-items.mjs';
import { company } from '../src/site.config.mjs';

const problems = [];
const items = demoItems();
if (items.length) problems.push(`${items.length} demo items remain (run npm run demo:report for the list)`);
if (!company.contact_channels.form_endpoint) problems.push('contact_channels.form_endpoint is empty in src/site.config.mjs');
for (const field of ['legal_company_name', 'registered_address', 'registration_number']) {
  if (!company[field]) problems.push(`company.${field} is empty in src/site.config.mjs`);
}
if (problems.length) {
  console.error('Not ready to publish:');
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log('Ready to publish: no demo content, form endpoint and company information are set.');
