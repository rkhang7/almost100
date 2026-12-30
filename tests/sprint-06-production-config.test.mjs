import test from 'node:test';
import assert from 'node:assert/strict';
import { validateProductionOrigin } from '../src/lib/siteConfig.ts';

test('validateProductionOrigin accepts valid HTTPS public origins', () => {
  const res = validateProductionOrigin('https://almost100.app');
  assert.equal(res.valid, true);
  assert.equal(res.origin, 'https://almost100.app');
  assert.equal(res.reason, null);

  const trailing = validateProductionOrigin('https://almost100.app/');
  assert.equal(trailing.valid, true);
  assert.equal(trailing.origin, 'https://almost100.app');
});

test('validateProductionOrigin rejects empty, HTTP, localhost, private IP, placeholder, and path', () => {
  assert.equal(validateProductionOrigin('').valid, false);
  assert.equal(validateProductionOrigin('http://almost100.app').valid, false);
  assert.equal(validateProductionOrigin('https://localhost:3000').valid, false);
  assert.equal(validateProductionOrigin('https://127.0.0.1').valid, false);
  assert.equal(validateProductionOrigin('https://your-domain.example').valid, false);
  assert.equal(validateProductionOrigin('https://example.com').valid, false);
  assert.equal(validateProductionOrigin('https://almost100.app/subpath').valid, false);
  assert.equal(validateProductionOrigin('https://almost100.app?a=1').valid, false);
});
