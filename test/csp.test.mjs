import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { withCsp } from '../scripts/csp.mjs';

const policyOf = (html) => html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];

test('hashes inline scripts and skips external ones', () => {
  const inline = 'self.__next_f.push([1])';
  const html = `<html><head><script src="/_next/app.js"></script></head><body><script>${inline}</script></body></html>`;
  const hash = createHash('sha256').update(inline).digest('base64');
  const policy = policyOf(withCsp(html));
  assert.match(policy, new RegExp(`script-src 'self' 'sha256-${hash.replace(/[+/]/g, '\\$&')}';`));
  assert.equal(policy.match(/sha256-/g).length, 1);
});

test('puts the policy first in the head and blocks plugins', () => {
  const html = withCsp('<html><head><meta charset="utf-8"></head><body></body></html>');
  assert.match(html, /^<html><head><meta http-equiv="Content-Security-Policy"/);
  assert.match(policyOf(html), /object-src 'none'/);
});
