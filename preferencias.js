import { invoke } from '@tauri-apps/api/core';

const form = document.querySelector('#ajustes');
const mensaje = document.querySelector('#mensaje');
invoke('obtener_ajustes').then(ajustes => {
  form.elements.escala.value = ajustes.escala;
  form.elements.actividad.value = ajustes.actividad;
  form.elements.altura.value = ajustes.altura;
  form.elements.parca.checked = ajustes.parca;
}).catch(error => { mensaje.textContent = `No se pudieron cargar las preferencias: ${error}`; });

form.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    await invoke('guardar_ajustes', { ajustes: {
      escala: Number(form.elements.escala.value),
      actividad: form.elements.actividad.value,
      altura: Number(form.elements.altura.value),
      parca: form.elements.parca.checked,
    } });
    mensaje.textContent = 'Preferencias guardadas.';
  } catch (error) { mensaje.textContent = `No se pudieron guardar las preferencias: ${error}`; }
});
