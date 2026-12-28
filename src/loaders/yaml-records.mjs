// Content loader: one YAML file per record, with translations per locale.
// Brand values are written as tokens ({{product}}, {{idp}}, ...) and filled from site.config.mjs,
// so content files never hard-code the product name or an address.
// Markdown fields are rendered at build time: `body`, `blocks.<key>.md`, `texts.<id>.md` and `faq[].a`.
import { readFile, readdir } from 'node:fs/promises';
import { parse } from 'yaml';
import { site, company, SITE_BASE, repositories, INVESTOR_URL } from '../site.config.mjs';
import { HAS_FORM } from '../lib/mail.mjs';

export const TOKENS = {
  product: site.productName,
  idp: site.identityProductName,
  app: site.firstAppName,
  github: site.githubOrgUrl,
  appsite: site.appSiteUrl,
  backend_repo: site.backendRepoUrl,
  site_repo: site.siteRepoUrl,
  issues: site.siteIssuesUrl,
  advisory: site.securityAdvisoryUrl,
  github_privacy: site.githubPrivacyUrl,
  security_txt: `${SITE_BASE}/.well-known/security.txt`,
  backend_repo_name: repositories.find((r) => r.id === 'backend').name,
  panel_repo_name: repositories.find((r) => r.id === 'panel').name,
  // Company data for the legal pages (site.config.mjs), so no content file repeats it.
  company_name: company.legal_company_name,
  support_email: company.contact_channels.email,
  company_address: company.registered_address,
  company_tax_office: company.tax_office,
  company_tax_number: company.tax_number,
  investor_url: INVESTOR_URL,
};

/**
 * Texts for the state without a form. A translation may hold a `mail` block with its own title, summary
 * and texts. While no form endpoint is set, they replace the texts written for the form; with an
 * endpoint the block is dropped. Pages, metadata, llms.txt and the tests all read records from here.
 */
export function applyContactState(record, hasForm = HAS_FORM) {
  for (const tr of Object.values(record?.translations ?? {})) {
    const { mail } = tr;
    if (!mail) continue;
    delete tr.mail;
    if (hasForm) continue;
    const { texts = {}, ...fields } = mail;
    Object.assign(tr, fields);
    for (const [id, value] of Object.entries(texts)) tr.texts[id] = { ...tr.texts[id], ...value };
  }
  return record;
}

// Statements about the forms that are wrong as soon as a form really sends data.
const NO_SENDING = /Formulare dieser Website senden derzeit keine Daten|nur eine Dankeseite|derzeit kein Formular|do not currently send any data|only see a thank-you page|no form on this website|hiçbir veri göndermez|yalnız bir teşekkür sayfası|bugün form yoktur/;

/**
 * The privacy notice is a legal text, so no wording is made up here for a form that sends data. A build
 * with a real endpoint stops until the owner has approved one. The reserved host form.example belongs to
 * the test build (npm run build:form), which is never published.
 */
export function assertPrivacyFitsForm(record, endpoint = company.contact_channels.form_endpoint) {
  if (record?.id !== 'privacy' || !endpoint || new URL(endpoint).hostname === 'form.example') return;
  const wrong = Object.entries(record.translations).filter(([, tr]) => NO_SENDING.test(tr.texts.forms.md)).map(([locale]) => locale);
  if (!wrong.length) return;
  throw new Error(
    `src/content/pages/privacy.yaml: a form endpoint is set, but the section "forms" (${wrong.join(', ')}) still says that forms send nothing. ` +
      'This is a legal text: the owner decides on the new wording. Put the approved text into texts.forms, then build again.',
  );
}

/** Replaces {{token}} in every string of a parsed record. Unknown tokens stop the build. */
export function fillTokens(value, where) {
  if (typeof value === 'string') {
    return value.replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, name) => {
      if (!(name in TOKENS)) throw new Error(`${where}: unknown token {{${name}}}`);
      return TOKENS[name];
    });
  }
  if (Array.isArray(value)) return value.map((v) => fillTokens(v, where));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fillTokens(v, where)]));
  }
  return value;
}

export function yamlRecords(folder) {
  return {
    name: 'yaml-records',
    async load({ store, parseData, renderMarkdown, generateDigest, config }) {
      const dir = new URL(`src/content/${folder}/`, config.root);
      const files = (await readdir(dir)).filter((f) => f.endsWith('.yaml')).sort();
      store.clear();
      const html = async (md) => (md ? (await renderMarkdown(String(md))).html : '');
      for (const file of files) {
        const url = new URL(file, dir);
        const text = await readFile(url, 'utf8');
        const where = `src/content/${folder}/${file}`;
        const raw = applyContactState(fillTokens(parse(text), where));
        if (!raw || !raw.id) throw new Error(`${where}: the record has no id`);
        assertPrivacyFitsForm(raw);
        if (`${raw.id}.yaml` !== file) throw new Error(`${where}: the file name must be "${raw.id}.yaml"`);
        for (const tr of Object.values(raw.translations ?? {})) {
          tr.body_html = await html(tr.body);
          for (const block of Object.values(tr.blocks ?? {})) block.html = await html(block.md);
          for (const text of Object.values(tr.texts ?? {})) if (text && typeof text === 'object' && text.md) text.html = await html(text.md);
          for (const item of tr.faq ?? []) item.a_html = await html(item.a);
        }
        const data = await parseData({ id: raw.id, data: raw, filePath: where });
        store.set({ id: raw.id, data, digest: generateDigest(text), filePath: where });
      }
    },
  };
}
