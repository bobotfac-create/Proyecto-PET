# Guía del proyecto: mascota de escritorio

## Propósito

Crear como regalo una aplicación de escritorio para macOS: un perro pixel art inspirado en la mascota real de la persona que recibirá el regalo. Su función principal es hacer compañía de forma discreta, con movimiento, descanso y pequeñas reacciones. Las herramientas de asistencia son opcionales y pueden añadirse después.

El regalo está pensado para una sola persona. No es necesario publicarlo en una tienda. Mantener el proyecto y las pruebas discretos para conservar la sorpresa.

## Contexto y estado

- **Sistema objetivo:** macOS.
- **Entorno disponible para desarrollo:** Linux.
- **Pruebas en el equipo destinatario:** evitarlas antes de la entrega para mantener la sorpresa. Se intentará conseguir otro Mac para probar.
- **Referencias fotográficas:** disponibles en `Referencias/mascota referencia/`.
- **Estado actual:** primer prototipo Tauri para Linux/X11; macOS todavía no se ha probado.
- **Prioridad:** que el perro sea reconocible, agradable y no interrumpa el trabajo.

## Experiencia propuesta

El perro camina cerca del borde inferior del escritorio, descansa y reacciona a la persona. La mayor parte del tiempo debe comportarse con tranquilidad.

### Primera versión

- Aparecer en una ventana transparente pequeña, sin bordes visibles.
- Caminar algunos pasos, detenerse, girar y volver.
- Permanecer quieto, respirar, parpadear, sentarse y dormir.
- Reaccionar a un clic o una caricia, por ejemplo moviendo la cola.
- Poder arrastrarlo a otra posición.
- Ofrecer un menú para pausar el movimiento, ajustar tamaño y actividad, ocultar y salir.
- Permitir volver a mostrarlo desde la barra de menús de macOS y recuperar una posición visible si queda fuera de pantalla.
- Funcionar sin cuenta, API ni conexión a internet.

La frecuencia de movimiento podría ajustarse entre tranquilo, normal y juguetón. La interacción concreta —clic, caricia o menú contextual— debe probarse para que sea cómoda y no interfiera con otras aplicaciones.

### Funciones posteriores

Un temporizador o recordatorio local sería una primera herramienta útil. Luego podrían explorarse notas o chat con IA, solo si aportan valor. El modelo podría solicitar herramientas definidas por la aplicación, pero sería la aplicación quien valide y ejecute cada acción. Las claves de servicios, si llegan a utilizarse, deben guardarse de forma segura y no incluirse en el código distribuido.

## Ubicación y Dock de macOS

El Dock suele estar abajo, pero puede estar a la izquierda o derecha, cambiar de tamaño y ocultarse automáticamente. También hay que considerar múltiples pantallas, espacios y aplicaciones a pantalla completa.

### Propuesta inicial

Usar una **línea de suelo virtual** cercana al borde inferior:

1. Si el Dock está visible abajo, intentar ubicar el suelo cerca de su borde superior.
2. Si está oculto o en otro borde, mantener al perro cerca del borde inferior de la pantalla.
3. Mantener al personaje estable y ofrecer un ajuste manual de altura.
4. Al llegar a un extremo, detenerse, girar y caminar en dirección contraria.
5. Al arrastrarlo, recolocarlo suavemente sobre el suelo.

No se ha decidido hacer que camine sobre iconos individuales ni seguir la ampliación del Dock. Tampoco está decidido si debe moverse cuando el Dock aparece o desaparece.

Apple documenta que [`NSScreen.visibleFrame`](https://developer.apple.com/documentation/appkit/nsscreen/visibleframe) entrega el área disponible excluyendo las zonas ocupadas por el Dock y la barra de menús. Puede servir para calcular una posición inicial, pero **no representa necesariamente el borde visible exacto del Dock**. Cuando el Dock se oculta, puede conservar una pequeña reserva. Hay que consultar el valor actualizado y probar el resultado en macOS; no tratar esta propuesta como comportamiento ya verificado.

También deben validarse el orden de la ventana, los clics en las zonas transparentes, el movimiento entre pantallas y el comportamiento en pantalla completa. No asumir que Linux reproduce las reglas de macOS.

## Dirección técnica provisional

### Prototipo Linux/X11

Ejecutar `npm install` y después `npm run dev`. Para compilar, usar `npm run build`; el ejecutable queda en `src-tauri/target/release/mascota-escritorio`. Las pruebas básicas se ejecutan con `npm test`. Requiere las dependencias de desarrollo de Tauri 2 para Linux, incluyendo GTK 3 y WebKitGTK 4.1.

El prototipo incluye sprites locales de caminar y dormir, desplazamiento horizontal con giro, posición inicial al pie del área disponible, arrastre y botones visibles al pasar el cursor para pausar o salir. Usa una ventana de 96 × 96 píxeles lógicos, transparente, sin bordes y siempre visible. Se comprobó la compilación Linux y la estabilidad de la coordenada vertical durante el movimiento en X11; transparencia y arrastre deben verificarse visualmente. No hay todavía menú en la barra, preferencias persistentes ni empaquetado para macOS.

La caminata actual es una prueba editada manualmente desde la pose original completa: tiene ocho cuadros de 96 × 96 con patas delanteras alternadas. La versión previa se conserva en `public/assets/caminar-anterior.png`; falta revisar la naturalidad del movimiento en ejecución.

La animación de dormir usa la pose recuperada sin recorte y cinco cuadros de respiración aproximada por estiramiento vertical. La versión previa se conserva en `public/assets/dormir-anterior.png`.

Explorar **Tauri con una interfaz web pequeña** para dibujar y animar sprites. Si hace falta, investigar una integración nativa con AppKit para obtener información de pantalla o configurar la ventana en macOS. La elección es provisional: primero comprobar que la solución permite transparencia, interacción y posicionamiento adecuados.

Separar conceptualmente:

- **Animación:** secuencias de cuadros, duración, escala sin suavizado y dirección.
- **Comportamiento:** estados como quieto, caminar, feliz y dormir.
- **Ventana y plataforma:** posición, pantallas, transparencia, interacción y barra de menús.
- **Preferencias:** tamaño, actividad y ajustes de posición guardados localmente.

Un ejemplo de transición posible es `quieto → caminar → quieto`; un clic puede activar `feliz`, y la inactividad, `dormir`. Esto es una propuesta de diseño, no una arquitectura ya implementada.

### Desarrollo desde Linux

En Linux se pueden trabajar sprites, animaciones, comportamiento y una simulación del escritorio. Una ventana transparente de prueba ayuda, pero no sustituye la validación en macOS: los gestores de ventanas y Wayland/X11 pueden comportarse de otra manera.

El workflow manual `Distribuciones` prepara un instalador de Windows x64 y archivos DMG para Mac Intel y Apple Silicon. Los paquetes se descargan como artifacts de la ejecución de GitHub Actions. No están firmados ni notarizados; deben probarse en los sistemas correspondientes.

Para generar una build de macOS, evaluar un runner de macOS en integración continua, por ejemplo GitHub Actions con repositorio privado. [Tauri documenta el empaquetado de `.app` en un Mac](https://v2.tauri.app/distribute/macos-application-bundle/). Compilar remotamente no valida por sí solo la experiencia gráfica.

## Referencias existentes

Los archivos están en `examples/`. Conservarlos como referencias; no asumir que sus assets o código pueden redistribuirse sin revisar sus licencias.

- **Pocket-Bird-main.zip:** incluye código fuente. Su README describe una mascota para navegador, Obsidian y web, con caricias, accesorios, notas y ajustes. En el código inspeccionado usa sprites de 32 × 32, un canvas, capas, animaciones con duración por cuadro y orientación invertida. Es una referencia útil para animación y personalidad, pero vive dentro de una página o aplicación anfitriona, no demuestra cómo implementar una mascota flotante independiente en macOS.
- **Yume Nikki Desktop Pet.zip:** contiene un ejecutable de Windows, imágenes PNG individuales y sonidos. Los nombres de imágenes indican secuencias de distintas acciones y direcciones. Sirve como referencia de organización de assets; no se ha comprobado el comportamiento interno del ejecutable.
- **DesktopPet_Windows_V1.4.exe:** ejecutable de Windows; funcionamiento interno aún no investigado.
- **OpenPets-4.1.0-linux-x86_64.AppImage:** aplicación de Linux; funcionamiento interno aún no investigado.

## Assets: perro pixel art

### PixelLab MCP

El proyecto configura el MCP remoto de PixelLab en `opencode.json`. Obtener un token en <https://api.pixellab.ai/mcp> y definir `PIXELLAB_API_TOKEN` en el entorno desde el que se inicia OpenCode; no escribir el token en el proyecto ni compartirlo en el chat. Reiniciar OpenCode después de configurar el token o modificar el MCP. La conexión y las herramientas deben verificarse en la nueva sesión.

PixelLab ofrece herramientas para generar personajes y animaciones; las generaciones pueden consumir créditos. Revisar el costo antes de crear assets. Una vez disponibles las fotos, evaluar el flujo de referencia fotográfica adecuado para un perro cuadrúpedo y comprobar la consistencia antes de generar todas las animaciones. Documentación: <https://api.pixellab.ai/mcp/docs>.

### Fotografías pendientes

Reunir imágenes con buena luz y el cuerpo completo cuando sea posible:

- Ambos perfiles y vista frontal.
- De pie, sentado y acostado.
- Colores, manchas, orejas y cola claramente visibles.
- Primeros planos de detalles distintivos y accesorios habituales.
- Si es posible, referencias de sus gestos y posturas características.

### Flujo recomendado

1. Identificar los rasgos que hacen reconocible al perro.
2. Usar las fotografías como referencia para generar varias propuestas pixel art con IA.
3. Elegir una silueta, paleta y pose base coherentes.
4. Corregir y animar los sprites en un editor como Aseprite, LibreSprite o Pixelorama; la IA puede producir inconsistencias entre cuadros.
5. Probar inicialmente cuadros de **64 × 64 píxeles**, ajustando la resolución antes de producir todo el paquete si la silueta lo requiere.
6. Exportar PNG transparente, como sprite sheet o cuadros separados de tamaño uniforme. Mantener un punto de apoyo consistente y conservar el pixelado al escalar.

Primeras animaciones orientativas: quieto o respirando (2–4 cuadros), parpadeo (2–3), caminar (4–6), sentarse (3–4), dormir (2–4) y feliz o mover la cola (3–5). Son estimaciones, no requisitos rígidos.

**Prompt inicial adaptable:**

> Crea un personaje de videojuego pixel art basado en las fotografías de referencia de mi perro. Conserva sus rasgos distintivos: [describir colores, manchas, orejas, cola y proporciones]. Vista lateral, cuerpo completo, pose neutral, silueta clara, paleta limitada, estética cálida y expresiva. Sin texto ni accesorios adicionales. Fondo liso. Diseñado como referencia para un sprite pequeño.

## Fases y comprobaciones

### 1. Concepto y prueba técnica

- Reunir fotos y definir rasgos y personalidad del perro.
- Crear un sprite provisional y una animación básica de caminar.
- Probar en Linux una ventana pequeña, transparente e interactiva y un entorno simulado con Dock.
- Preparar una primera compilación para macOS en un entorno adecuado.

### 2. Prueba discreta en macOS

Si se consigue otro Mac, comprobar:

- Que la aplicación abre y se puede cerrar y recuperar.
- Transparencia, clics, arrastre, nivel de ventana y movimiento.
- Dock visible y oculto; Dock inferior y lateral; diferentes tamaños.
- Cambio de pantalla, resolución y configuración de monitores cuando sea posible.
- Aplicaciones maximizadas, espacios y pantalla completa.
- Que el ajuste manual de altura y la recuperación de posición funcionan.

Registrar resultados y limitaciones reales. Si no se consigue un Mac, la primera ejecución en el equipo destinatario será también la primera prueba visual real.

### 3. Compañero completo

- Completar las animaciones esenciales y sus transiciones.
- Añadir movimiento tranquilo configurable, interacción y menú.
- Guardar preferencias y asegurar que siempre se pueda salir y recuperar la mascota.
- Revisar consumo de recursos y legibilidad al tamaño real.

### 4. Entrega y posibles mejoras

- Averiguar, si es posible sin revelar la sorpresa, modelo o arquitectura del Mac, versión de macOS y uso de pantalla externa.
- Generar un paquete apropiado para la arquitectura y versión soportadas; considerar ambas arquitecturas si no se conocen.
- Decidir cómo entregar la aplicación directamente, acompañada de instrucciones sencillas.
- Verificar los avisos y pasos concretos de macOS al abrir la aplicación distribuida. La firma y notarización pueden facilitar la entrega, pero sus requisitos y necesidad deben evaluarse según el caso.
- Solo después de que el compañero funcione bien, considerar temporizador, recordatorios y otras herramientas.

## Decisiones y preguntas pendientes

- ¿Habrá acceso discreto a otro Mac para pruebas?
- ¿Qué arquitectura y versión de macOS tiene el equipo destinatario?
- ¿Cómo es el perro, cuáles son sus rasgos y qué gestos lo caracterizan?
- ¿Cómo se comportará exactamente cuando el Dock aparezca o desaparezca?
- ¿Tauri y las APIs elegidas ofrecen el comportamiento necesario en macOS?
- ¿Qué versión mínima de macOS se podrá soportar?
- ¿Cómo se distribuirá finalmente la app y qué instrucciones de apertura serán necesarias?

## Para próximas sesiones con IA

1. Leer esta guía y revisar el estado real del proyecto antes de proponer o implementar cambios.
2. Distinguir hechos comprobados, decisiones propuestas y aspectos que requieren prueba en macOS. No presentar como implementado lo que aquí figura solo como diseño.
3. Preservar la sorpresa y evitar depender del notebook destinatario para pruebas previas.
4. Priorizar una mascota agradable y reconocible; mantener las funciones de asistencia opcionales.
5. Reutilizar las referencias existentes respetando sus licencias y verificar cualquier comportamiento atribuido a una referencia.
6. Actualizar esta guía cuando cambien las decisiones, se completen fases o se obtengan resultados de pruebas. Mantenerla concisa y fiel al estado real.
