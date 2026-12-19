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

- Paso 16 hecho (commit «Paso 16: panel de factor y recta de logaritmos»): panel de factor con aviso de C fuera de la escala (`Panels.factor`), recta de logaritmos calculada sin p5 (`Panels.recta`) y dibujada en la capa 8 (`Render.rectaLog`); pruebas 1 a 13 aprobadas.
- Lo siguiente: paso 17 (estado en la dirección, prueba 14 y configuraciones Exploración, Práctica y Clásica).
- Abierto: revisión a ojo de Miguel del paso 16, de los hitos 3 y 4 y de los pasos 4 a 9; pellizco en un teléfono; medición del hito 2 en la PC y en Firefox.

## Conductas verificadas

(Una línea por cada conducta de una biblioteca o navegador que
contradijo lo supuesto.)
