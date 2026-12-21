import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { nextAnimation } from './behavior.js';
import { animations, parcaAnimations, cuadroEn } from './animaciones.js';

test('cuadros con pausas y duraciones irregulares', () => {
  assert.equal(cuadroEn('stretch', 12 * 160 + 649), 12);
  assert.equal(cuadroEn('stretch', 12 * 160 + 650), 13);
  assert.equal(cuadroEn('supermanDown', 959), 7);
  assert.equal(cuadroEn('walk', 1200), 0);
});

test('rutina, pausas de estiramiento, interacción y pausa desde el menú', () => {
  let now = 0;
  const intervals = [], eventos = {};
  const element = () => ({ style: {}, handlers: {}, attrs: {}, setPointerCapture() {}, addEventListener(name, handler) { this.handlers[name] = handler; }, setAttribute(name, value) { this.attrs[name] = value; } });
  const sprite = element();
  const source = readFileSync(new URL('./main.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  runInNewContext(source, {
    nextAnimation: mode => nextAnimation(mode, () => 0.99), animations, parcaAnimations, cuadroEn,
    listen: async (name, handler) => { eventos[name] = handler; }, invoke: async () => {},
    document: { querySelector: selector => ({ '#sprite': sprite })[selector] },
    Date: { now: () => now }, setInterval: fn => intervals.push(fn), requestAnimationFrame: () => {}, console,
  });
  const tick = ms => { now += ms; intervals[0](); };
  const mode = () => sprite.attrs['aria-label'];
  assert.equal(mode(), 'Perro caminando');
  tick(12000);
  assert.equal(mode(), 'Perro estirándose');
  tick(12 * 160 + 400);
  assert.equal(sprite.style.backgroundPosition, '-1152px 7px');
  const pointer = { button: 0, pointerId: 1, screenX: 0, screenY: 0, preventDefault() {} };
  sprite.handlers.pointerdown(pointer);
  sprite.handlers.pointerup(pointer);
  assert.equal(mode(), 'Perro sentado moviendo la cola');
  tick(1800);
  assert.equal(mode(), 'Perro estirándose');
  assert.equal(sprite.style.backgroundPosition, '-1152px 7px');
  eventos['pet://alternar-pausa']();
  tick(10000);
  assert.equal(mode(), 'Perro estirándose');
  eventos['pet://alternar-pausa']();
  tick(250);
  assert.equal(sprite.style.backgroundPosition, '-1248px 7px');
  tick(10000);
  assert.equal(mode(), 'Perro durmiendo');
  tick(8000);
  assert.equal(mode(), 'Perro caminando');
});

test('Superman, descanso, estiramiento y pose frontal con o sin parca', () => {
  let now = 0;
  const intervals = [], choices = [0, 0, 0.99, 0, 0.99, 0.99];
  const eventos = {};
  const element = () => ({ style: {}, handlers: {}, attrs: {}, addEventListener(name, handler) { this.handlers[name] = handler; }, setAttribute(name, value) { this.attrs[name] = value; } });
  const sprite = element(), area = element();
  const source = readFileSync(new URL('./main.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  runInNewContext(source, {
    nextAnimation: (mode, _, parca) => nextAnimation(mode, () => ['walk', 'supermanTail'].includes(mode) ? choices.shift() : 0, parca), animations, parcaAnimations, cuadroEn,
    listen: async (name, handler) => { eventos[name] = handler; }, invoke: async () => {},
    document: { querySelector: selector => ({ '#sprite': sprite, main: area })[selector] },
    Date: { now: () => now }, setInterval: fn => intervals.push(fn), requestAnimationFrame: () => {}, console,
  });
  const tick = ms => { now += ms; intervals[0](); };
  const image = () => sprite.style.backgroundImage;
  tick(12000);
  assert.match(image(), /superman-bajar/);
  assert.equal(sprite.style.width, '144px');
  tick(959);
  assert.equal(sprite.style.backgroundPosition, '-1008px 7px');
  tick(1);
  assert.match(image(), /superman-cola/);
  tick(7920);
  assert.match(image(), /superman-jadeo/);
  tick(2840);
  assert.match(image(), /superman-cola/);
  tick(7920);
  assert.match(image(), /superman-levantar/);
  tick(960);
  assert.match(image(), /dormir-respiracion/);
  assert.equal(sprite.style.width, '96px');

  const usarParca = parca => eventos['pet://ajustes']({ payload: { parca, escala: 1, actividad: 'normal' } });
  const hover = sobre => eventos['pet://hover']({ payload: sobre });
  usarParca(true);
  assert.match(image(), /animaciones-parca-v2\/caminar\.png/);
  tick(12000);
  assert.match(image(), /animaciones-parca-v2\/superman\.png/);
  tick(960);
  assert.match(image(), /animaciones-parca-v2\/cola\.png/);
  tick(7920);
  assert.equal(sprite.style.backgroundPosition, '-1008px 7px');
  tick(959);
  assert.equal(sprite.style.backgroundPosition, '0px 7px');
  tick(1);
  assert.match(image(), /animaciones-parca-v2\/dormir\.png/);
  tick(940);
  assert.equal(sprite.style.backgroundPosition, '-96px 7px');
  tick(1860);
  assert.equal(sprite.style.backgroundPosition, '0px 7px');
  tick(5200);
  tick(12000);
  assert.match(image(), /estirar-parca\.png/);
  tick(480);
  eventos['pet://direccion']({ payload: -1 });
  hover(true);
  tick(20);
  assert.match(image(), /sentado-parca\.png/);
  assert.equal(sprite.style.transform, 'translateX(-50%)');
  tick(2400);
  assert.match(image(), /sentado-parca\.png/);
  assert.equal(sprite.style.backgroundPosition, '-192px 5px');
  hover(false);
  tick(20);
  assert.match(image(), /estirar-parca\.png/);
  assert.equal(sprite.style.backgroundPosition, '-288px 7px');
  assert.match(sprite.style.transform, /scaleX\(-1\)/);
  usarParca(false);
  hover(true);
  tick(20);
  assert.match(image(), /assets\/sentado\.png/);
  assert.equal(sprite.style.transform, 'translateX(-50%)');
  tick(2400);
  assert.match(image(), /assets\/sentado\.png/);
  hover(false);
  tick(20);
  assert.match(image(), /caminar-alternada\.png/);
});

test('el arrastre espera a soltar y no activa la caricia', async () => {
  const llamadas = [];
  const element = () => ({ style: {}, handlers: {}, attrs: {}, setPointerCapture() {}, addEventListener(name, handler) { this.handlers[name] = handler; }, setAttribute(name, value) { this.attrs[name] = value; } });
  const sprite = element();
  const source = readFileSync(new URL('./main.js', import.meta.url), 'utf8').replace(/^import .*;\r?\n/gm, '');
  runInNewContext(source, {
    nextAnimation, animations, cuadroEn,
    listen: async () => {}, invoke: async name => { llamadas.push(name); },
    document: { querySelector: selector => ({ '#sprite': sprite })[selector] },
    Date, setInterval: () => {}, requestAnimationFrame: () => {}, console,
  });
  const puntero = { button: 0, pointerId: 1, screenX: 0, screenY: 0, preventDefault() {} };
  sprite.handlers.pointerdown(puntero);
  sprite.handlers.pointermove({ ...puntero, screenX: 10 });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(llamadas, ['obtener_ajustes', 'confirmar_dibujo', 'iniciar_arrastre', 'mover_arrastre']);
  assert.equal(sprite.attrs['aria-label'], 'Perro caminando');
  sprite.handlers.pointerup({ ...puntero, screenX: 10 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(llamadas.at(-1), 'terminar_arrastre');
  assert.equal(sprite.attrs['aria-label'], 'Perro caminando');
});
