# CLAUDE.md — Regla de cálculo digital (p5.js)

Reglas técnicas de este proyecto. La forma de trabajar está en
~/.claude/CLAUDE.md y manda; aquí no se repite. Tope de este archivo:
120 líneas.

## Documentos

- `especificacion-regla-calculo-v2.1.md`: qué se construye. Manda,
  salvo lo que `DECISIONES.md` cambie. En el código y en los prompts,
  "sección N" es una sección de este archivo.
- `plan-desarrollo-regla-calculo.md`: hitos y pasos, con su criterio
  de aceptación.
- `DECISIONES.md`: una línea por decisión, numeradas D01, D02, …
- `PROGRESO.md`: una entrada por hito cerrado.

## Restricciones del producto

- Se abre con doble clic (`file://`), sin servidor y sin internet.
- p5.js 1.11.x como copia local en `lib/` (a partir del paso 4).
- Scripts clásicos (`<script src>`), sin módulos. Cada archivo de
  `src/` define un solo objeto global con su nombre (`Util`, `Scales`,
  `Ticks`, `State`, …), declarado con `var` para que el cargador de
  Node.js lo vea.
- Prohibidos `loadFont`, `loadJSON`, `loadStrings` y `loadImage`:
  fallan en `file://`.
- `util.js`, `scales.js`, `ticks.js`, `nonio.js` y `state.js` no usan p5
  ni el DOM.

## Pruebas

- Las pruebas viven en `tests.js` (sección 13). Tienen dos cargadores:
  - `node verify-node.js` en la terminal (módulo `vm`); código de
    salida 0 solo si todo pasa;
  - `verify.html` en el navegador, con doble clic.
- La lista de scripts está una sola vez, en las etiquetas `<script src>`
  de `verify.html`; `verify-node.js` la lee de ahí. Un script nuevo que
  necesiten las pruebas se agrega en `verify.html`.
- Cada prueba recibe el catálogo de escalas como argumento y tiene un
  control negativo: la misma prueba sobre una copia con un defecto
  sembrado, que debe fallar. "APROBADO" exige pruebas que pasan y
  controles que fallan.
- Los valores de referencia de alta precisión (prueba 3) se calcularon
  fuera del proyecto con `decimal` de Python a 50 dígitos y están
  tabulados en `tests.js`.

## Decimales exactos

- Las marcas se representan como (n, e) = n·10^e con n entero
  (`Util.dec`). Toda operación entre ellos se hace con enteros por
  debajo de 2^53 y lanza un error explícito si se sale de ese rango.
- La posición de una marca se obtiene solo con `valToUExact(n, e)`.

## Dónde estamos

- Paso 23, fuera del plan, hecho; paso 24 (README y licencia MIT) hecho (commit «Paso 24: README y licencia»); paso 23 (commit «Paso 23: versión mínima en pantalla chica»): con ancho ≤ 700 o alto ≤ 500 px la página muestra la regla, la tabla y el tema, en básico y sin nonio, lupa, factor ni recta; `node build-standalone.js` regenera `dist/regla-calculo.html`; pruebas 1 a 16 aprobadas.
- Lo siguiente: las revisiones manuales de Miguel; luego, si se decide, la lista "Posterior" de la sección 14.
- Abierto: medición en la PC y en Firefox; revisión a ojo de los pasos 4 a 9 y 16 a 23 (en el 22, abrir la página única con doble clic y subirla al sitio; en el 23, la versión mínima en el teléfono de Miguel, que cierra también la prueba del pellizco), de los hitos 3 y 4 y de los tres temas en las tres máquinas; en avanzado, con los resultados del ejercicio, la página pasa 58 px de 800; a 390 px de ancho, las fórmulas del borde derecho del canvas ("x²", "1/x") salen cortadas.

## Conductas verificadas

(Una línea por cada conducta de una biblioteca o navegador que
contradijo lo supuesto.)

- Chrome con emulación de teléfono (`mobile: true`): si el contenido es más ancho que la pantalla, `innerWidth` crece hasta él; el desbordamiento horizontal se mide contra el ancho del dispositivo, no contra `innerWidth`.
