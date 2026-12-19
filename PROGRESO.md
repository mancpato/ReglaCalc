# Progreso

### Hito 1 Escalas y marcas — 2026-12-18
- Qué quedó: `src/util.js` (decimales exactos, escaleras, cifras de lectura), `src/scales.js` (escalas y catálogos) y `src/ticks.js` (generador de marcas), con las pruebas 1 a 12 de la sección 13 en `tests.js`.
- Línea base: 12 de 12 pruebas ✓, 12 de 12 controles negativos fallan; separación mínima 1.00·s, hueco máximo 8.28·s (A, ρ = 1600, entre 1 y 1.1); ✗ conocidos: ninguno.
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu); Miguel, con `verify.html` en Chrome: APROBADO, 12 de 12 pruebas y 12 de 12 controles.
- Abierto: nada.
- Decisiones: D01 a D09

### Hito 2 Regla básica dibujada — 2026-12-19
- Qué quedó: página con las 7 escalas básicas (`render.js`), cursor con tinte, marco y línea alineada (`cursor.js`), arrastre macro de reglilla y cursor (`interaction.js`), lectura digital (`panels.js`) y medición del tiempo de dibujo con `?medir`.
- Línea base: 12 de 12 pruebas ✓, 12 de 12 controles negativos fallan; ✗ conocidos: ninguno. Referencia de Claude web en Chrome sin pantalla a 1600 px: D = 6.0 con 2 × 3, mediana 3.5 ms (máximo 12.4 ms) en 120 cuadros.
- Medido por: Miguel, con `index.html?medir`, en la laptop Victus con Chrome: mediana 2.90 ms, máximo 5.40 ms, en 120 cuadros de arrastre (criterio: mediana menor que 8 ms).
- Abierto: medición en la PC y en Firefox; revisión a ojo de los pasos 4 a 7 en Chrome y Firefox.
- Decisiones: D10 a D21
