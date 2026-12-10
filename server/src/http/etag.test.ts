import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesEtag, weakEtag } from './etag.ts';

test('weakEtag is deterministic and changes when the payload changes', () => {
  const a = weakEtag({ id: 'ven_1', name: "Mama's" });
  const b = weakEtag({ id: 'ven_1', name: "Mama's" });
  const c = weakEtag({ id: 'ven_1', name: 'Bean There' });
  assert.equal(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^W\/"[0-9a-f]{16}"$/);
});

test('matchesEtag handles weak, strong, wildcard and comma-separated lists', () => {
  const tag = 'W/"abcdef0123456789"';
  assert.equal(matchesEtag(tag, tag), true);
  assert.equal(matchesEtag('"abcdef0123456789"', tag), true);
  assert.equal(matchesEtag('W/"other", W/"abcdef0123456789"', tag), true);
  assert.equal(matchesEtag('*', tag), true);
  assert.equal(matchesEtag('W/"other"', tag), false);
  assert.equal(matchesEtag(undefined, tag), false);
});
