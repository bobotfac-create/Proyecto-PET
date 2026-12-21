export const animations = {
  walk: { file: 'caminar-alternada', frames: 12, frameMs: 100, duration: 12000, groundOffset: 7, label: 'Perro caminando' },
  sleep: { file: 'dormir-respiracion', frames: 8, frameMs: 500, duration: 8000, groundOffset: 12, label: 'Perro durmiendo' },
  stretch: { file: 'estirar', frames: 39, frameMs: 160, duration: 7220, groundOffset: 7, label: 'Perro estirándose' },
  supermanDown: { file: 'superman-bajar', frames: 8, frameMs: 100, frameDurations: [100, 100, 100, 110, 120, 130, 150, 150], groundOffset: 7, wide: true, label: 'Perro acostándose' },
  supermanUpWalk: { file: 'superman-levantar', frames: 8, frameMs: 100, frameDurations: [150, 150, 130, 120, 110, 100, 100, 100], groundOffset: 7, wide: true, label: 'Perro levantándose' },
  supermanUpSleep: { file: 'superman-levantar', frames: 8, frameMs: 100, frameDurations: [150, 150, 130, 120, 110, 100, 100, 100], groundOffset: 7, wide: true, label: 'Perro levantándose' },
  supermanTail: { file: 'superman-cola', frames: 12, frameMs: 110, duration: 7920, groundOffset: 7, wide: true, label: 'Perro acostado moviendo la cola' },
  supermanPant: { file: 'superman-jadeo', frames: 23, frameMs: 120, duration: 2840, groundOffset: 7, wide: true, label: 'Perro acostado jadeando' },
  sit: { file: 'sentado', frames: 9, frameMs: 120, groundOffset: 5, mirror: false, label: 'Perro sentado moviendo la cola' },
};

const supermanParca = new URL('./assets Pancito/animaciones-parca-v2/superman.png?no-inline', import.meta.url).href;
const colaParca = { ...animations.supermanTail, src: new URL('./assets Pancito/animaciones-parca-v2/cola.png?no-inline', import.meta.url).href };

export const parcaAnimations = {
  walk: { ...animations.walk, src: new URL('./assets Pancito/animaciones-parca-v2/caminar.png?no-inline', import.meta.url).href },
  sleep: { ...animations.sleep, src: new URL('./assets Pancito/animaciones-parca-v2/dormir.png?no-inline', import.meta.url).href, frames: 4, frameDurations: [940, 480, 660, 720], groundOffset: 7 },
  supermanDown: { ...animations.supermanDown, src: supermanParca },
  supermanUpWalk: { ...animations.supermanUpWalk, src: supermanParca, reverse: true },
  supermanUpSleep: { ...animations.supermanUpSleep, src: supermanParca, reverse: true },
  supermanTail: colaParca,
  sit: { ...animations.sit, file: 'sentado-parca' },
  stretch: { ...animations.stretch, file: 'estirar-parca' },
};

export function cuadroEn(mode, elapsed, animation = animations[mode]) {
  const { frames, frameMs, frameDurations, duration, reverse } = animation;
  if (mode !== 'stretch' && !frameDurations) return Math.floor(elapsed / frameMs) % frames;
  if (duration != null && frameDurations) elapsed %= frameDurations.reduce((sum, ms) => sum + ms, 0);
  let frame = 0;
  const durationFor = index => frameDurations?.[index] ?? (mode === 'stretch' && (index === 12 || index === 30) ? 650 : frameMs);
  while (frame < frames - 1 && elapsed >= durationFor(frame)) elapsed -= durationFor(frame++);
  return reverse ? frames - 1 - frame : frame;
}
