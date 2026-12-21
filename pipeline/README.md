# Pipeline de animación: prueba con el perro actual

Esta primera versión prepara, revisa y vuelve a empaquetar **caminar → Superman → cola** usando los sprites aprobados en `public/assets/`. No genera imágenes ni transfiere movimientos automáticamente. No modifica la aplicación ni los sprites de origen.

## Requisitos

- Python 3 y Pillow. Si Pillow no está instalado: `python3 -m pip install -r pipeline/requirements.txt`.
- Ejecutar los comandos desde la raíz del proyecto. Los directorios de salida deben ser nuevos y su carpeta contenedora debe existir. El programa no sobrescribe una salida existente.

## Preparar la referencia

```sh
python3 pipeline/pipeline.py preparar trabajo-referencia
```

El directorio creado contiene:

- `paquete.json`: dimensiones nativas, cantidad de cuadros, duración individual, línea de suelo (`suelo_y`, coordenada desde arriba) y si la animación es un bucle.
- `caminar.png`, `superman.png`, `cola.png`: láminas horizontales sin reescalar.
- `poses/`: primer y último cuadro de cada animación, incluidos el final de Superman y el inicio de cola.
- `*-revision.png` y `*-vista.gif`: cuadros numerados y reproducción para revisión. Los GIF tienen un fondo gris de vista previa; las láminas y poses mantienen transparencia.
- `uniones.txt`: diferencias de píxeles entre el último cuadro de caminar y el primero de Superman, entre Superman y cola, y en el cierre del bucle de cola. Se alinean los cuadros por su centro y línea de suelo sin escalarlos. Una diferencia no significa necesariamente un error: puede representar movimiento o diferencias de color. Revísala visualmente; la herramienta no determina si el movimiento es natural ni si el perro es reconocible.

El perro actual tiene diferencias en la unión caminar → Superman y en el cierre de cola; la unión Superman → cola coincide. Se muestran los valores reales para no ocultar esos cambios. El pipeline también avisa si una silueta toca el borde o si el píxel inferior de un cuadro no coincide con el suelo indicado.

## Volver a empaquetar

```sh
python3 pipeline/pipeline.py empaquetar trabajo-reempaquetado --paquete trabajo-referencia/paquete.json
```

El resultado tiene la misma estructura y nuevas vistas de revisión. Reempaquetar la referencia sin editarla conserva los píxeles RGBA de las láminas. Las rutas de `archivo` en `paquete.json` se resuelven con respecto al directorio del propio archivo JSON. Cada lámina debe tener exactamente `ancho × cuadros` de ancho por `alto` de alto; cada duración debe ser positiva y múltiplo de 10 ms. Se admite `dormir` como clip adicional. Un paquete inválido se rechaza antes de crear la salida.

## Generar las animaciones de Pancito con parca

```sh
python3 pipeline/pipeline.py generar-parca trabajo-pancito-parca
```

El pipeline toma la parca de `assets Pancito/sprite-maestro-parca.png`, usa `sprite maestro.png` para aislar la prenda y la adapta al movimiento de `assets Pancito/referencia-pipeline/`. Para **Dormir**, anima la respiración de la pose acurrucada del maestro con parca. También adapta **Sentado** y **Estirar** a partir de las láminas originales de `public/assets/`; en la app se usan como `sentado-parca.png` y `estirar-parca.png`. La salida incluye una lámina PNG transparente, un GIF y una revisión numerada por clip. Superman y Estirar se reproducen una sola vez.

## Adaptar a otro perro

1. Con fotos disponibles, generar y aprobar en PixelLab un nuevo sprite maestro en vista lateral. Usar el perro actual como referencia de estilo, no como identidad del nuevo perro.
2. Preparar una carpeta con el comando anterior y usar las imágenes de `poses/` y las vistas numeradas como referencia para crear la caminata y la postura Superman del nuevo perro. Las poses de referencia son del perro actual: no basta con sustituir el maestro para transferir el movimiento.
3. En PixelLab generar las transiciones y el movimiento de cola a partir de las poses aprobadas del nuevo perro. Procurar que el cuadro final de Superman y el inicial de cola sean el mismo; si la generación solo aproxima el cuadro objetivo, sustituirlo por la pose aprobada tras revisar la unión.
4. Sustituir las tres láminas en la carpeta de trabajo y actualizar `paquete.json` si cambian las dimensiones, número de cuadros, tiempos o línea de suelo. No escalar el pixel art para que encaje en un número fijo: conservar sus píxeles y dar margen en el lienzo.
5. Ejecutar `empaquetar` en otra carpeta y revisar las vistas, los bordes y `uniones.txt`. Comparar también las pausas y transiciones en la app antes de darlo por aprobado.

La generación entrega un paquete de arte separado de la app. La integración del nuevo perro y la adaptación de sus proporciones requieren una prueba real con su maestro.

## Comprobación automática

```sh
npm run pipeline:prueba
```

La prueba prepara y reempaqueta en un directorio temporal, compara los píxeles de las tres láminas y las poses compartidas, y verifica el rechazo de datos inválidos y de salidas existentes.
