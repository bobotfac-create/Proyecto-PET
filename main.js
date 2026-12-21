import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { nextAnimation } from './behavior.js';
import { animations, parcaAnimations, cuadroEn } from './animaciones.js';

const sprite = document.querySelector('#sprite');
const tickMs = 20;
const spriteSize = 96;
let paused = false, dragging = false, direction = 1, elapsed = 0, mode = 'walk';
let interrupted = null, lastTick = Date.now(), cursorSobreMascota = false;
let versionMascara = 0;
let actividad = 'normal';
let animaciones = animations;
const mascaras = new Map();
const fuente = animacion => animacion.src ?? `/assets/${animacion.file}.png`;
const invertirSprite = () => animaciones[mode].mirror !== false && direction < 0;

async function actualizarMascara() {
  const version = ++versionMascara;
  const animacion = animaciones[mode], src = fuente(animacion), invertir = invertirSprite();
  try {
    if (!mascaras.has(src)) {
      const imagen = new Image();
      imagen.src = src;
      await imagen.decode();
      const lienzo = document.createElement('canvas');
      lienzo.width = 144; lienzo.height = 96;
      const contexto = lienzo.getContext('2d', { willReadFrequently: true });
      contexto.imageSmoothingEnabled = false;
      const ancho = animacion.wide ? 144 : 96;
      const anchoOriginal = imagen.naturalWidth / animacion.frames;
      for (let i = 0; i < animacion.frames; i++) {
        contexto.drawImage(imagen, i * anchoOriginal, 0, anchoOriginal, imagen.naturalHeight, (144 - ancho) / 2, animacion.groundOffset, ancho, 96);
      }
      mascaras.set(src, contexto.getImageData(0, 0, 144, 96).data);
    }
    if (version !== versionMascara) return;
    const pixeles = mascaras.get(src), bits = new Array(144 * 96 / 8).fill(0), hover = bits.slice();
    // La pose anterior sigue contando para hover: sentarse no debe expulsar al cursor.
    const poseAnterior = mode === 'sit' && interrupted?.porHover ? animaciones[interrupted.mode] : null;
    const pixelesAnteriores = poseAnterior && mascaras.get(fuente(poseAnterior));
    const invertirAnterior = poseAnterior?.mirror !== false && direction < 0;
    for (let y = 0; y < 96; y++) for (let x = 0; x < 144; x++) {
      const origenX = invertir ? 143 - x : x;
      const opaco = pixeles[(y * 144 + origenX) * 4 + 3];
      const indice = y * 144 + x, bit = 1 << (indice & 7);
      const opacoAntes = pixelesAnteriores?.[(y * 144 + (invertirAnterior ? 143 - x : x)) * 4 + 3];
      if (opaco) bits[indice >> 3] |= bit;
      if (opaco || opacoAntes) hover[indice >> 3] |= bit;
    }
    await invoke('registrar_mascara', { bits, hover });
  } catch (error) {
    console.error('No se pudo preparar la máscara de la mascota:', error);
    if (version === versionMascara) invoke('limpiar_mascara').catch(error => console.error('No se pudo restaurar la interacción:', error));
  }
}

function drawFrame() {
  const { groundOffset, wide } = animaciones[mode];
  const frame = cuadroEn(mode, elapsed, animaciones[mode]);
  sprite.style.backgroundPosition = `${-frame * (wide ? 144 : spriteSize)}px ${groundOffset}px`;
}

function startAnimation(newMode, startElapsed = 0) {
  mode = newMode;
  elapsed = startElapsed;
  const animacion = animaciones[mode];
  const { frames, label, wide } = animacion;
  sprite.style.backgroundImage = `url('${fuente(animacion)}')`;
  sprite.style.width = `${wide ? 144 : spriteSize}px`;
  sprite.style.backgroundSize = `${frames * (wide ? 144 : spriteSize)}px ${spriteSize}px`;
  sprite.style.transform = invertirSprite() ? 'translateX(-50%) scaleX(-1)' : 'translateX(-50%)';
  sprite.setAttribute('aria-label', label);
  drawFrame();
  if (typeof Image !== 'undefined') actualizarMascara();
}
startAnimation('walk');

let puntero = null;
let colaArrastre = Promise.resolve();
function enviarArrastre(comando) {
  colaArrastre = colaArrastre.then(() => invoke(comando)).catch(error => console.error('No se pudo arrastrar la mascota:', error));
}
sprite.addEventListener('pointerdown', event => {
  if (event.button !== 0 || dragging) return;
  event.preventDefault();
  sprite.setPointerCapture(event.pointerId);
  puntero = { id: event.pointerId, x: event.screenX, y: event.screenY, movido: false };
  dragging = true;
  invoke('confirmar_dibujo', { caminando: false }).catch(error => console.error('No se pudo detener la mascota:', error));
});
sprite.addEventListener('pointermove', event => {
  if (!puntero || puntero.id !== event.pointerId) return;
  if (!puntero.movido && Math.hypot(event.screenX - puntero.x, event.screenY - puntero.y) > 4) {
    puntero.movido = true;
    enviarArrastre('iniciar_arrastre');
  }
  if (puntero.movido) enviarArrastre('mover_arrastre');
});
function terminarPuntero(event, cancelado = false) {
  if (!puntero || puntero.id !== event.pointerId) return;
  const movido = puntero.movido;
  puntero = null;
  if (movido) {
    enviarArrastre('terminar_arrastre');
    colaArrastre.finally(() => { dragging = false; });
  } else {
    dragging = false;
    if (!cancelado && !paused && mode !== 'sit') {
      interrupted = { mode, elapsed };
      startAnimation('sit');
    }
  }
}
sprite.addEventListener('pointerup', terminarPuntero);
sprite.addEventListener('pointercancel', event => terminarPuntero(event, true));
sprite.addEventListener('lostpointercapture', event => terminarPuntero(event, true));
function alternarPausa() {
  paused = !paused;
  if (paused) invoke('confirmar_dibujo', { caminando: false }).catch(error => console.error('No se pudo pausar la mascota:', error));
}
listen('pet://alternar-pausa', alternarPausa).catch(error => console.error('No se pudo escuchar la pausa:', error));
sprite.addEventListener('contextmenu', event => {
  event.preventDefault();
  invoke('mostrar_contextual').catch(error => console.error('No se pudo abrir el menú:', error));
});
listen('pet://hover', event => { cursorSobreMascota = event.payload; }).catch(error => console.error('No se pudo escuchar el cursor:', error));

setInterval(() => {
  const now = Date.now();
  const delta = now - lastTick;
  lastTick = now;
  if (paused || dragging) return;
  if (cursorSobreMascota && mode !== 'sit') {
    if (mode === 'walk') invoke('confirmar_dibujo', { caminando: false }).catch(error => console.error('No se pudo detener la mascota:', error));
    interrupted = { mode, elapsed, porHover: true };
    startAnimation('sit');
    return;
  }
  elapsed += delta;
  if (mode === 'sit' && !cursorSobreMascota && interrupted && (interrupted.porHover || elapsed >= 1800)) {
    const anterior = interrupted;
    interrupted = null;
    startAnimation(anterior.mode, anterior.elapsed);
    return;
  }
  const animation = animaciones[mode];
  const duracion = animation.duration == null ? animation.frameDurations?.reduce((sum, ms) => sum + ms, 0) : animation.duration * ({ tranquilo: 1.5, normal: 1, jugueton: 0.6 }[actividad]);
  if (mode !== 'sit' && elapsed >= duracion) {
    startAnimation(nextAnimation(mode, undefined, animaciones === parcaAnimations));
    return;
  }
  drawFrame();
}, tickMs);

listen('pet://direccion', event => {
  direction = event.payload;
  sprite.style.transform = invertirSprite() ? 'translateX(-50%) scaleX(-1)' : 'translateX(-50%)';
  if (typeof Image !== 'undefined') actualizarMascara();
}).catch(error => console.error('No se pudo escuchar la dirección:', error));

function aplicarAjustes(ajustes) {
  if (!ajustes) return;
  actividad = ajustes.actividad;
  document.querySelector('main').style.zoom = ajustes.escala;
  const nuevasAnimaciones = ajustes.parca ? parcaAnimations : animations;
  if (animaciones !== nuevasAnimaciones) {
    animaciones = nuevasAnimaciones;
    interrupted = null;
    startAnimation('walk');
    return;
  }
  if (typeof Image !== 'undefined') actualizarMascara();
}
listen('pet://ajustes', event => aplicarAjustes(event.payload)).catch(error => console.error('No se pudieron escuchar las preferencias:', error));
invoke('obtener_ajustes').then(aplicarAjustes).catch(error => console.error('No se pudieron cargar las preferencias:', error));

// ponytail: latido cada 250 ms; reducirlo solo si se mide un retraso perceptible al detenerse.
let ultimoLatido = 0;
function confirmarCuadro(tiempo) {
  if (tiempo - ultimoLatido >= 250) {
    ultimoLatido = tiempo;
    invoke('confirmar_dibujo', { caminando: !paused && !dragging && mode === 'walk' && Date.now() - lastTick < 150 }).catch(error => console.error('No se pudo sincronizar el movimiento:', error));
  }
  requestAnimationFrame(confirmarCuadro);
}
requestAnimationFrame(confirmarCuadro);
