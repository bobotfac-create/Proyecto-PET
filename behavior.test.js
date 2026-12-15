import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { advance } from './behavior.js';

test('camina y gira en ambos extremos', () => {
  deepStrictEqual(advance(20, 1, 0, 100, 3), { x: 23, direction: 1 });
  deepStrictEqual(advance(99, 1, 0, 100, 3), { x: 100, direction: -1 });
  deepStrictEqual(advance(1, -1, 0, 100, 3), { x: 0, direction: 1 });
  deepStrictEqual(advance(10, 1, 0, 0, 3), { x: 0, direction: 1 });
});
