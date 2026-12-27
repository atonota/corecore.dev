// E-mail links that stand in for the forms while company.contact_channels.form_endpoint is empty
// (owner's decision, 27 December 2026). The subject carries the visitor's topic, so it also works
// without JavaScript. With an endpoint the same places show the real form (components/Form.astro).
import { company, site } from '../site.config.mjs';

/** True while a form has somewhere to send to. Without it no page may show a form. */
export const HAS_FORM = Boolean(company.contact_channels.form_endpoint);

/** The address people write to; empty until the owner gives one. */
export const MAIL = company.contact_channels.email;

/** Every subject starts with the product name, so the message is easy to find on both sides. */
export const SUBJECT_START = `${site.productName}: `;

/** Splits a text at the address, so a page can show the address as a link. */
export const linkMail = (text) => (MAIL && text ? text.split(MAIL).flatMap((part, i) => (i ? [MAIL, part] : [part])) : [text]);

/** E-mail link, optionally with a subject made of the given parts. */
export const mailHref = (...subject) => {
  const parts = subject.filter(Boolean);
  return `mailto:${MAIL}${parts.length ? `?subject=${encodeURIComponent(SUBJECT_START + parts.join(', '))}` : ''}`;
};
