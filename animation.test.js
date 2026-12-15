import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('rutina, pausas de estiramiento, interacción y pausa', () => {
  let now = 0;
  const intervals = [];
  const element = () => ({ style: {}, handlers: {}, attrs: {}, addEventListener(name, handler) { this.handlers[name] = handler; }, setAttribute(name, value) { this.attrs[name] = value; } });
  const sprite = element(), area = element(), pause = element(), exit = element();
  const windowHandle = { outerSize: async () => ({ width: 96, height: 96 }), setPosition: async () => {}, close: () => {} };
  const source = readFileSync(new URL('./main.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  runInNewContext(source, {
    getCurrentWindow: () => windowHandle, currentMonitor: async () => null,
    PhysicalPosition: class {}, advance: () => {},
    document: { querySelector: selector => ({ '#sprite': sprite, main: area, '#pausa': pause, '#salir': exit })[selector] },
    Date: { now: () => now }, setInterval: fn => intervals.push(fn), setTimeout: () => {}, console,
  });
  const tick = ms => { now += ms; intervals[0](); };
  const mode = () => sprite.attrs['aria-label'];
  assert.equal(mode(), 'Perro caminando');
  tick(12000);
  assert.equal(mode(), 'Perro estirándose');
  tick(12 * 160 + 400);
  assert.equal(sprite.style.backgroundPosition, '-1152px 7px');
  area.handlers.pointerenter();
  assert.equal(mode(), 'Perro sentado moviendo la cola');
  tick(5000);
  area.handlers.pointerleave();
  assert.equal(mode(), 'Perro estirándose');
  assert.equal(sprite.style.backgroundPosition, '-1152px 7px');
  pause.handlers.click();
  tick(10000);
  assert.equal(mode(), 'Perro estirándose');
  pause.handlers.click();
  tick(250);
  assert.equal(sprite.style.backgroundPosition, '-1248px 7px');
  tick(10000);
  assert.equal(mode(), 'Perro durmiendo');
  tick(8000);
  assert.equal(mode(), 'Perro caminando');
});
