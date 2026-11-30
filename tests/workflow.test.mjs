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

test('the deploy job runs the publish lock before uploading to Pages', () => {
  const deploy = workflow.jobs.deploy.steps;
  const lock = deploy.findIndex((s) => s.run === 'npm run check:publish');
  const upload = deploy.findIndex((s) => String(s.uses ?? '').startsWith('actions/upload-pages-artifact@'));
  assert.ok(lock >= 0 && upload > lock);
});
