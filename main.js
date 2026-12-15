import { getCurrentWindow, currentMonitor, PhysicalPosition } from '@tauri-apps/api/window';
import { advance } from './behavior.js';

const windowHandle = getCurrentWindow();
const sprite = document.querySelector('#sprite');
const pauseButton = document.querySelector('#pausa');
const tickMs = 20;
const spriteSize = 96;
const animations = {
  walk: { file: 'caminar-alternada', frames: 12, frameMs: 100, duration: 12000, groundOffset: 7, label: 'Perro caminando' },
  sleep: { file: 'dormir-respiracion', frames: 8, frameMs: 500, duration: 8000, groundOffset: 12, label: 'Perro durmiendo' },
  stretch: { file: 'estirar', frames: 39, frameMs: 160, duration: 7220, groundOffset: 7, label: 'Perro estirándose' },
  sit: { file: 'sentado', frames: 9, frameMs: 120, groundOffset: 5, label: 'Perro sentado moviendo la cola' },
};
let paused = false, dragging = false, direction = 1, elapsed = 0, mode = 'walk';
let hovering = false, interrupted = null, lastTick = Date.now();
let targetY = null;

function drawFrame() {
  const { frames, frameMs, groundOffset } = animations[mode];
  let frame;
  if (mode === 'stretch') {
    let remaining = elapsed;
    frame = 0;
    while (frame < frames - 1 && remaining >= (frame === 12 || frame === 30 ? 650 : frameMs)) {
      remaining -= frame === 12 || frame === 30 ? 650 : frameMs;
      frame++;
    }
  } else frame = Math.floor(elapsed / frameMs) % frames;
  sprite.style.backgroundPosition = `${-frame * spriteSize}px ${groundOffset}px`;
}

function startAnimation(newMode, startElapsed = 0) {
  mode = newMode;
  elapsed = startElapsed;
  const { file, frames, label } = animations[mode];
  sprite.style.backgroundImage = `url('/assets/${file}.png')`;
  sprite.style.backgroundSize = `${frames * spriteSize}px ${spriteSize}px`;
  sprite.style.transform = mode !== 'sit' && direction < 0 ? 'scaleX(-1)' : '';
  sprite.setAttribute('aria-label', label);
  drawFrame();
}
startAnimation('walk');

function syncHover() {
  if (hovering && !dragging && mode !== 'sit') {
    interrupted = { mode, elapsed };
    startAnimation('sit');
  } else if (!hovering && mode === 'sit' && interrupted) {
    startAnimation(interrupted.mode, interrupted.elapsed);
    interrupted = null;
  }
}
const area = document.querySelector('main');
area.addEventListener('pointerenter', () => { hovering = true; syncHover(); });
area.addEventListener('pointerleave', () => { hovering = false; syncHover(); });

async function placeInitially() {
  const monitor = await currentMonitor();
  if (!monitor) return;
  const size = await windowHandle.outerSize();
  const area = monitor.workArea;
  targetY = area.position.y + Math.max(0, area.size.height - size.height);
  await windowHandle.setPosition(new PhysicalPosition(area.position.x + Math.max(0, Math.round((area.size.width - size.width) / 2)), targetY));
}
placeInitially().catch(error => console.error('No se pudo posicionar la mascota:', error));

sprite.addEventListener('pointerdown', async (event) => {
  if (event.button !== 0) return;
  dragging = true;
  try { await windowHandle.startDragging(); } catch (error) { console.error('No se pudo arrastrar la mascota:', error); }
  finally {
    setTimeout(async () => {
      try { targetY = (await windowHandle.outerPosition()).y; }
      catch (error) { console.error('No se pudo obtener la posición:', error); }
      finally { dragging = false; syncHover(); }
    }, 800);
  }
});
pauseButton.addEventListener('click', () => {
  paused = !paused;
  pauseButton.textContent = paused ? 'Continuar' : 'Pausar';
  pauseButton.setAttribute('aria-pressed', String(paused));
});
document.querySelector('#salir').addEventListener('click', () => windowHandle.close());

setInterval(() => {
  const now = Date.now();
  const delta = now - lastTick;
  lastTick = now;
  if (paused || dragging) return;
  elapsed += delta;
  if (mode !== 'sit' && elapsed >= animations[mode].duration) {
    startAnimation(mode === 'walk' ? 'stretch' : mode === 'stretch' ? 'sleep' : 'walk');
    return;
  }
  drawFrame();
}, tickMs);

let moving = false;
setInterval(async () => {
  if (paused || dragging || mode !== 'walk' || moving || targetY === null) return;
  moving = true;
  try {
    const monitor = await currentMonitor();
    if (!monitor) return;
    const position = await windowHandle.outerPosition();
    const size = await windowHandle.outerSize();
    const left = monitor.position.x;
    const right = left + monitor.size.width - size.width;
    const next = advance(position.x, direction, left, right, 3 * monitor.scaleFactor);
    direction = next.direction;
    sprite.style.transform = direction < 0 ? 'scaleX(-1)' : '';
    await windowHandle.setPosition(new PhysicalPosition(Math.round(next.x), targetY));
  } catch (error) { console.error('No se pudo mover la mascota:', error); }
  finally { moving = false; }
}, 100);
