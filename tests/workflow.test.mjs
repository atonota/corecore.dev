// Node tests for the deploy workflow (run: npm run test:scripts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const workflow = parse(readFileSync('.github/workflows/deploy.yml', 'utf8'));
const steps = Object.values(workflow.jobs).flatMap((job) => job.steps ?? []);

test('the Pages upload keeps hidden files, so .well-known/security.txt is published', () => {
  const upload = steps.filter((s) => String(s.uses ?? '').startsWith('actions/upload-pages-artifact@'));
  assert.equal(upload.length, 1, 'exactly one Pages upload step');
  assert.equal(String(upload[0].with?.['include-hidden-files']), 'true');
});

test('the dist artifact between jobs keeps hidden files too', () => {
  const dist = steps.filter((s) => String(s.uses ?? '').startsWith('actions/upload-artifact@') && s.with?.name === 'dist');
  assert.equal(dist.length, 1);
  assert.equal(String(dist[0].with['include-hidden-files']), 'true');
});

test('the deploy job checks the built site with the public demo lock before uploading to Pages', () => {
  const deploy = workflow.jobs.deploy.steps;
  const download = deploy.findIndex((s) => String(s.uses ?? '').startsWith('actions/download-artifact@'));
  const lock = deploy.findIndex((s) => s.run === 'npm run check:publish -- --demo-public');
  const upload = deploy.findIndex((s) => String(s.uses ?? '').startsWith('actions/upload-pages-artifact@'));
  assert.ok(download >= 0 && lock > download && upload > lock);
  assert.ok(deploy.some((s) => String(s.uses ?? '').startsWith('actions/deploy-pages@')));
  assert.deepEqual(workflow.jobs.deploy.needs, ['build', 'test', 'pseudo']);
});

test('the build targets the custom domain at its root', () => {
  assert.equal(workflow.env?.SITE_URL, 'https://corecore.dev');
  assert.equal(workflow.env?.SITE_BASE, '/');
  assert.equal(workflow.on.push.branches[0], 'main');
});

test('no built file name contains ".." (some proxies and CDNs reject such URLs)', async () => {
  const { readdirSync, statSync, existsSync } = await import('node:fs');
  const { join } = await import('node:path');
  if (!existsSync('dist')) return;
  const bad = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (name.includes('..')) bad.push(full);
      if (statSync(full).isDirectory()) walk(full);
    }
  };
  walk('dist');
  assert.deepEqual(bad, []);
});

test('asset names from routes such as [...path] never contain ".."', async () => {
  const { assetFileNames } = await import('../src/lib/asset-names.mjs');
  for (const name of ['[...path].css', '_..5aP-tOmt.css', '..evil..name.woff2', 'outfit-latin-wght-normal.woff2']) {
    const pattern = assetFileNames({ names: [name], name });
    assert.ok(!pattern.includes('..'), `${name} -> ${pattern}`);
    assert.match(pattern, /^_astro\/[A-Za-z0-9][\w.-]*\.\[hash\]\[extname\]$/);
  }
  assert.match(readFileSync('astro.config.mjs', 'utf8'), /assetFileNames/);
});
