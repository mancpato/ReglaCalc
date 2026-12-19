# Progreso

### Hito 3 Precisión — 2026-12-19
- Qué quedó: zoom con rueda y teclado, franja de vista general, perillas de micro e imán, pellizco con varios dedos (`interaction.js`), cursor con aumento, nonio (`src/nonio.js`, prueba 13) y marcas clásicas guardadas (`Render.marcas`); nonio y aumento se excluyen.
- Línea base: 13 de 13 pruebas ✓, 13 de 13 controles negativos fallan, en 6.2 s; prueba 13: C 803 de 803, S 802 de 802, LL3 800 de 800, con los dos sentidos; ✗ conocidos: ninguno.
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu), y arneses en Node del pellizco, de las cifras con aumento y de las marcas clásicas (mismas claves de C a Z = 1 y Z = 100; en modo normal 1 contra 347).
- Abierto: revisión manual de Miguel del hito (pellizco en un teléfono, aumento, nonio, marcas clásicas, ratón y teclado en la laptop) y a ojo de los pasos 4 a 9; medición del hito 2 en la PC y en Firefox (Miguel ya midió la laptop Victus con Chrome: mediana 2.90 ms, máximo 5.40 ms, en 120 cuadros de arrastre).
- Decisiones: D22 a D44

### Hito 4 Modo avanzado — 2026-12-19
- Qué quedó: las dos caras del modo avanzado con números rojos 90° − θ en S y T y el 90 forzado en S, botón "Modo avanzado", volteo con F y botón "Voltear", nombres y fórmulas fuera de los puentes, y tabla de lectura con fórmula y operación referida a D o C (`panels.js`).
- Línea base: 13 de 13 pruebas ✓, 13 de 13 controles negativos fallan, en 6.2 s; ✗ conocidos: ninguno. Arneses: números de S y T sin encimarse a Z = 1 y 20 (control: 30 y 648 encimados); volteo con nonio en LL3 (control sin normalize: queda LL3); tabla, 0 fallas en 178 386 filas de 17 escalas (control A = D³: 18 738 fallas).
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu), arneses en Node y en Chrome sin pantalla a 1600 px.
- Abierto: revisión a ojo de Miguel (las dos caras, F y el botón, la tabla, el 90 de S).
- Decisiones: D45 a D50
