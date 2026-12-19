# Plan de desarrollo: Simulador de regla de cálculo en p5.js

Referencia: `especificacion-regla-calculo-v2.1.md`. En este plan, "sección N" se refiere a esa especificación.

## 1. Reparto del trabajo

- **Claude web**: escribe los archivos de código nuevos y los prompts.
- **Claude Code**: coloca los archivos, corre las pruebas, mide, corrige y edita lo que ya existe.
- **Miguel**: revisa en pantalla lo visual y lo táctil al cierre de cada hito, y pasa a Claude web la salida de cada corrida.

Cada paso sigue el mismo ciclo:
1. Claude web entrega los archivos nuevos del paso.
2. Claude web escribe el prompt del paso. El prompt se escribe hasta ver la salida del paso anterior.
3. Claude Code integra, corre y reporta.
4. Miguel pasa la salida a Claude web.

Antes de cada prompt va una línea con el modelo y el esfuerzo sugeridos. Los modelos de este plan son orientativos.

**Sesiones de Claude Code**: una por hito. El primer prompt de cada sesión lleva sus lecturas (la especificación y los archivos existentes).

**Decisión: las pruebas viven en `tests.js` y tienen dos cargadores.** `verify.html` las corre en el navegador y `verify-node.js` en la terminal, con el módulo `vm` de Node.js. Así Claude Code verifica sin navegador. Esto es posible porque `util.js`, `scales.js`, `ticks.js` y `state.js` no usan p5 ni el DOM.

**Datos que faltan antes del paso 1:**
- ruta de la carpeta del proyecto;
- máquina de trabajo (la PC con Ubuntu o la laptop).

## 2. Resumen

| Hito | Pasos | Qué se obtiene |
|---|---|---|
| 1. Escalas y marcas | 1–3 | Matemática y generador de marcas probados, sin dibujo. |
| 2. Regla básica dibujada | 4–7 | Regla básica en pantalla, que se puede operar con el ratón. La primera regla dibujada aparece en el paso 5. |
| 3. Precisión | 8–13 | Zoom, navegación, ajuste fino, imán, pellizco, cursor con aumento, nonio y modo clásico. |
| 4. Modo avanzado | 14–15 | Regla dúplex con volteo. |
| 5. Paneles, estado y uso didáctico | 16–19 | Factor, recta de logaritmos, enlaces con estado, configuraciones de uso, ejercicio con análisis de error y temas. |

Total base: 19 pasos. Con correcciones, se esperan entre 22 y 25 prompts. Los pasos con más riesgo de necesitar corrección son el 2 (generador), el 5 (geometría visual) y el 10 (pellizco).

## 3. Pasos

### Hito 1. Escalas y marcas

**Paso 1. Estructura, utilidades y escalas**
- Archivos nuevos: `src/util.js` (escaleras 1-2-5 y de rango, decimales exactos), `src/scales.js` (las 15 escalas, `valToUExact` y catálogos), `tests.js`, `verify-node.js`, `verify.html`.
- Claude Code: crea la estructura de carpetas de la sección 4 y coloca los archivos. Corre `node verify-node.js`.
- Criterio de aceptación: pruebas 1 a 6 de la sección 13 aprobadas (ida y vuelta, monotonía, exactitud, identidades, operaciones).
- Modelo: Sonnet. Es integración y ejecución.

**Paso 2. Generador de marcas**
- Archivos nuevos: `src/ticks.js`, a partir del prototipo en Python ya verificado en el diseño.
- Claude Code: corre las pruebas del generador y corrige lo que falle.
- Criterio: pruebas 7 a 11 aprobadas:
  - C clásica idéntica a la regla física;
  - separación mínima en las 15 escalas;
  - hueco máximo menor que 10·s (s es la separación mínima de marcas);
  - texto exacto;
  - rango estable al cambiar la vista.
- Modelo: Opus. Es el componente del que depende todo lo demás.

**Paso 3. Cifras de lectura y cierre**
- Archivos nuevos: las funciones `Util.readoutStep` y `Util.formatAt`, añadidas a `util.js`.
- Claude Code: corre la prueba 12 y la batería completa en Node.js. Miguel abre `verify.html` en el navegador para confirmar.
- Criterio: pruebas 1 a 12 aprobadas en los dos cargadores. Cierra el hito.
- Modelo: Sonnet.

### Hito 2. Regla básica dibujada

**Paso 4. Esqueleto de la página**
- Archivos nuevos: `index.html`, `style.css`, `src/state.js`, `src/view.js`, `src/layout.js`, `src/sketch.js`.
- Claude Code: coloca p5.js 1.11.x en `lib/` (Miguel lo descarga o Claude Code lo baja). Verifica que la página abre en `file://` sin errores en la consola y muestra el cuerpo vacío de la regla.
- Criterio: la página abre con doble clic en Chrome y Firefox; el cuerpo y la reglilla aparecen con la geometría de la sección 6.
- Modelo: Sonnet.

**Paso 5. Escalas dibujadas**
- Archivos nuevos: `src/render.js`.
- Claude Code: dibuja las 7 escalas básicas a zoom 1, con nombres, fórmulas y constantes.
- Criterio: Miguel revisa en pantalla legibilidad, longitudes de marca y números. Los ajustes de geometría se anotan para los valores iniciales de la sección 15.
- Modelo: Sonnet.

**Paso 6. Cursor y arrastre**
- Archivos nuevos: `src/cursor.js` (tinte, bordes, línea alineada a píxeles físicos) e `src/interaction.js` (Pointer Events, prioridad al presionar, arrastre macro).
- Claude Code: integra y prueba el arrastre de la reglilla y del cursor con ratón y con dedo.
- Criterio: el punto tomado se queda bajo el puntero; la página no se desplaza al arrastrar en pantalla táctil.
- Modelo: Opus. Los Pointer Events y la captura del puntero son delicados.

**Paso 7. Lectura digital y medición**
- Archivos nuevos: `src/panels.js` (solo la lectura digital).
- Claude Code: integra la lectura y mide el tiempo de dibujo por cuadro durante un arrastre.
- Criterio: 2 × 3 con el ratón da 6.00 en D; tiempo medido menor que 8 ms en la PC y en la laptop. Cierra el hito.
- Modelo: Sonnet.

### Hito 3. Precisión

**Paso 8. Zoom y navegación**
- Contenido: zoom horizontal con la rueda, centrado en el puntero; franja de vista general; acotado del centro de la vista (11.5); teclas J e I; teclado completo (11.7).
- Criterio: el valor bajo el puntero no se mueve al hacer zoom; a Z = 100 aparecen subdivisiones que no existen a Z = 1.
- Modelo: Sonnet.

**Paso 9. Ajuste fino e imán**
- Contenido: perillas de micro con zonas táctiles de 44 px; tecla Shift; imán de índices y de línea del cursor (11.6).
- Criterio: la ganancia micro es 1/10; el imán alinea el índice de C con 2 en D cuando queda a menos de 3 px.
- Modelo: Sonnet.

**Paso 10. Pellizco y varios dedos**
- Contenido: las reglas de 11.4: segundo dedo durante un arrastre, punto medio fijo, levantar un dedo, cancelación.
- Criterio: revisión manual en un teléfono, sin saltos ni desplazamiento de la página.
- Modelo: Opus. Es la parte con más errores típicos.

**Paso 11. Cursor con aumento**
- Contenido: aumento de 2, 4 y 10; cristal de 40 mm; recorte; ganancia micro 1/Z_c (Z_c es el aumento del cursor).
- Criterio: dentro del cristal aparecen subdivisiones finas; la lectura digital gana cifras al subir el aumento.
- Modelo: Sonnet.

**Paso 12. Nonio**
- Contenido: sección 9: separación de 20 px, sentidos directo e inverso, comprobación de marcas existentes, mensaje de no disponible.
- Criterio: prueba 13 aprobada; revisión visual de la coincidencia en pantalla.
- Modelo: Opus.

**Paso 13. Modo clásico y cierre**
- Contenido: marcas clásicas fijas (7.5); revisión manual completa del hito.
- Criterio: en modo clásico el zoom solo separa las marcas. Cierra el hito.
- Modelo: Sonnet.

### Hito 4. Modo avanzado

**Paso 14. Escalas avanzadas**
- Contenido: dibujo de CF, DF, CIF, S, ST, T, LL1–LL3 y LL01–LL03; numeración roja complementaria en S y T.
- Criterio: revisión en pantalla de las dos caras; los números negro y rojo no se enciman.
- Modelo: Sonnet.

**Paso 15. Volteo**
- Contenido: tecla F y botón; reglas de consistencia del estado (`State.normalize`).
- Criterio: al voltear, `slideU` y `cursorU` no cambian y la escala del nonio sigue siendo válida. Cierra el hito.
- Modelo: Sonnet.

### Hito 5. Paneles, estado y uso didáctico

**Paso 16. Factor y recta de logaritmos**
- Contenido: panel de factor (12.2) y recta de logaritmos extendida (12.3).
- Criterio: con el índice derecho, la barra del factor es negativa y queda dentro del eje.
- Modelo: Sonnet.

**Paso 17. Estado en la dirección y configuraciones**
- Contenido: fragmento de la dirección con todas las claves; prueba 14; botones Exploración, Práctica y Clásica.
- Criterio: prueba 14 aprobada; un enlace abre la regla en la configuración guardada, en `file://`.
- Modelo: Sonnet.

**Paso 18. Ejercicio con análisis de error**
- Contenido: sección 12.4.
- Criterio: un enlace con `ex=2.37*4.81` abre el ejercicio; el producto de los tres factores es 1 + ε_total con error menor que 10⁻¹² (ε_total es el error relativo total).
- Modelo: Opus. La descomposición debe cuadrar exactamente.

**Paso 19. Temas y cierre**
- Contenido: temas amarillo y oscuro; revisión final en las tres máquinas.
- Criterio: tinte, línea del cursor y tinta roja legibles en los tres temas. Cierra el hito.
- Modelo: Sonnet.

## 4. Después de los hitos

Sin orden fijo, según la sección 14:
- bitácora de operaciones;
- gráfica de x(u);
- nonio rígido didáctico;
- ojo de pez o franja de detalle para el cursor;
- calibración a tamaño físico real.
