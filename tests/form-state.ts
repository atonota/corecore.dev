// The site has two contact states (src/site.config.mjs, contact_channels.form_endpoint). Without an
// endpoint every page shows the e-mail address in place of a form; with one it shows the real form.
// The normal run (npm run build, npx playwright test) checks the e-mail state. "npm run test:form"
// builds the site with an endpoint into dist-form and runs the tests marked @form there.
import { company, site } from '../src/site.config.mjs';
import { ROUTES, rel } from './site';

export const FORM_ON = Boolean(company.contact_channels.form_endpoint);
export const FORM_ENDPOINT: string = company.contact_channels.form_endpoint;
export const NEEDS_FORM = 'Needs the form: run "npm run test:form".';
export const MAIL_ONLY = 'Only while no form endpoint is set.';
export const MAIL = 'support@corecore.dev';
export const PRODUCT: string = site.productName;
export const LOCALES = ['de-DE', 'en-GB', 'tr-TR'] as const;

/** Address of a registry page in one language, as Playwright expects it. */
export const pagePath = (id: string, locale: string) => {
  const route = ROUTES.find((r) => r.kind === 'page' && r.id === id && r.locale === locale);
  if (!route) throw new Error(`No published route for ${id} in ${locale}`);
  return rel(route.path);
};
