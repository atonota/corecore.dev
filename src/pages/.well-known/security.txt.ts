import type { APIRoute } from 'astro';
import { site, SITE_URL, SITE_BASE } from '../../site.config.mjs';
import { DEFAULT_LOCALE, absolute, localPath, registryPath } from '../../lib/registry.mjs';

// RFC 9116 security.txt. Expires is one year after the build, so every deploy refreshes it.
const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export const GET: APIRoute = () => {
  const expires = new Date(Date.now() + YEAR_MS);
  expires.setUTCHours(0, 0, 0, 0);
  const body = [
    `Contact: ${site.securityAdvisoryUrl}`,
    `Expires: ${expires.toISOString()}`,
    'Preferred-Languages: de, en, tr',
    `Canonical: ${SITE_URL}${SITE_BASE}/.well-known/security.txt`,
    `Policy: ${absolute(localPath(DEFAULT_LOCALE, registryPath('trust', DEFAULT_LOCALE)))}`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
