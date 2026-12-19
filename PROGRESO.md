# Progreso

### Hito 2 Regla básica dibujada — 2026-12-19
- Qué quedó: página con las 7 escalas básicas (`render.js`), cursor con tinte, marco y línea alineada (`cursor.js`), arrastre macro de reglilla y cursor (`interaction.js`), lectura digital (`panels.js`) y medición del tiempo de dibujo con `?medir`.
- Línea base: 12 de 12 pruebas ✓, 12 de 12 controles negativos fallan; ✗ conocidos: ninguno. Referencia de Claude web en Chrome sin pantalla a 1600 px: D = 6.0 con 2 × 3, mediana 3.5 ms (máximo 12.4 ms) en 120 cuadros.
- Medido por: Miguel, con `index.html?medir`, en la laptop Victus con Chrome: mediana 2.90 ms, máximo 5.40 ms, en 120 cuadros de arrastre (criterio: mediana menor que 8 ms).
- Abierto: medición en la PC y en Firefox; revisión a ojo de los pasos 4 a 7 en Chrome y Firefox.
- Decisiones: D10 a D21

### Hito 3 Precisión — 2026-12-19
- Qué quedó: zoom con rueda y teclado, franja de vista general, perillas de micro e imán, pellizco con varios dedos (`interaction.js`), cursor con aumento, nonio (`src/nonio.js`, prueba 13) y marcas clásicas guardadas (`Render.marcas`); nonio y aumento se excluyen.
- Línea base: 13 de 13 pruebas ✓, 13 de 13 controles negativos fallan, en 6.2 s; prueba 13: C 803 de 803, S 802 de 802, LL3 800 de 800, con los dos sentidos; ✗ conocidos: ninguno.
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu), y arneses en Node del pellizco, de las cifras con aumento y de las marcas clásicas (mismas claves de C a Z = 1 y Z = 100; en modo normal 1 contra 347).
- Abierto: revisión manual de Miguel del hito (pellizco en un teléfono, aumento, nonio, marcas clásicas, ratón y teclado en la laptop) y a ojo de los pasos 4 a 9; medición del hito 2 en la PC y en Firefox; a zoom bajo, con el cristal en un extremo, los puentes se dibujan sin ampliar encima del contenido ampliado.
- Decisiones: D22 a D44
