import { test } from 'node:test';
import { deepStrictEqual } from 'node:assert';
import { advance, nextAnimation } from './behavior.js';

test('camina y gira en ambos extremos', () => {
  deepStrictEqual(advance(20, 1, 0, 100, 3), { x: 23, direction: 1 });
  deepStrictEqual(advance(99, 1, 0, 100, 3), { x: 100, direction: -1 });
  deepStrictEqual(advance(1, -1, 0, 100, 3), { x: 0, direction: 1 });
  deepStrictEqual(advance(10, 1, 0, 0, 3), { x: 0, direction: 1 });
});

test('rutas de Superman, estiramiento y descanso', () => {
  const next = (mode, value = 0) => nextAnimation(mode, () => value);
  deepStrictEqual([next('walk'), next('walk', 0.99)], ['supermanDown', 'stretch']);
  deepStrictEqual(next('supermanDown'), 'supermanTail');
  deepStrictEqual([next('supermanTail'), next('supermanTail', 0.5), next('supermanTail', 0.99)], ['supermanPant', 'supermanUpWalk', 'supermanUpSleep']);
  deepStrictEqual(next('supermanPant'), 'supermanTail');
  deepStrictEqual(next('supermanUpWalk'), 'walk');
  deepStrictEqual(next('supermanUpSleep'), 'sleep');
  deepStrictEqual([next('stretch'), next('stretch', 0.99)], ['walk', 'sleep']);
  deepStrictEqual(next('sleep'), 'walk');
});
