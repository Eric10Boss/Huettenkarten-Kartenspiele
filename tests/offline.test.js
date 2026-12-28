import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { line } from '../tools/build.js';
test('sw.js kennt den aktuellen Stand aller Dateien (sonst: npm run build)', () => {
  assert.ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes(line()));
});
