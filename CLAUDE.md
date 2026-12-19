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

- Paso 12 hecho (commit «Paso 12: nonio»): `src/nonio.js` de Claude web sin cambios, prueba 13 (C 803/803, S 802/802, LL3 797/797), carril de 4 mm, tecla N, botón y selector en #controles; pruebas 1 a 13 aprobadas.
- Lo siguiente: paso 13 (modo clásico y cierre del hito 3).
- Abierto: revisión de Miguel del nonio, del aumento, del pellizco en un teléfono y de los pasos 4 a 9; medición del hito 2 en la PC y en Firefox; puentes sin ampliar sobre el cristal en los extremos; con aumento el nonio (al menos 200 px) casi no cabe en el cristal (40 mm, unos 200 px a 1500 px de ancho) y se ve cortado; la suite tarda unos 21 s (5.8 s antes de la prueba 13).

## Conductas verificadas

(Una línea por cada conducta de una biblioteca o navegador que
contradijo lo supuesto.)
