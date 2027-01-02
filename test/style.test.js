import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The build drops translate, rotate and scale when transform comes after them in the same rule: the page is right in dev and wrong online.
test('no rule sets transform after translate, rotate or scale', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const lost = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => /(^|;)\s*(translate|rotate|scale)\s*:.*;\s*transform\s*:/s.test(m[2])).map(m => m[1].trim());
  assert.deepEqual(lost, []);
});
