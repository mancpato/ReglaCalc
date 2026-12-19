# Progreso

### Hito 4 Modo avanzado — 2026-12-19
- Qué quedó: las dos caras del modo avanzado con números rojos 90° − θ en S y T y el 90 forzado en S, botón "Modo avanzado", volteo con F y botón "Voltear", nombres y fórmulas fuera de los puentes, y tabla de lectura con fórmula y operación referida a D o C (`panels.js`).
- Línea base: 13 de 13 pruebas ✓, 13 de 13 controles negativos fallan, en 6.2 s; ✗ conocidos: ninguno. Arneses: números de S y T sin encimarse a Z = 1 y 20 (control: 30 y 648 encimados); volteo con nonio en LL3 (control sin normalize: queda LL3); tabla, 0 fallas en 178 386 filas de 17 escalas (control A = D³: 18 738 fallas).
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu), arneses en Node y en Chrome sin pantalla a 1600 px.
- Abierto: revisión a ojo de Miguel (las dos caras, F y el botón, la tabla, el 90 de S).
- Decisiones: D45 a D50

### Hito 5 Paneles, estado y uso didáctico — 2026-12-19
- Qué quedó: panel de factor y recta de logaritmos (`Panels.factor`, `Panels.recta`, `Render.rectaLog`), estado en la dirección con 9 decimales y hashchange, configuraciones Exploración, Práctica y Clásica, ejercicio con análisis de error (`Panels.ejercicio`), selector de tema y página HTML vestida con el tema. Con este hito se cierra el plan.
- Línea base: 16 de 16 pruebas ✓, 16 de 16 controles negativos fallan, en 6.2 s; ✗ conocidos: ninguno. Prueba 15: peor producto contra 1 + ε_total 1.3e-15 en 2000 casos y δ_total contra el cálculo directo 5.6e-16 en 1147; prueba 16: 48 pares de contraste, el más justo 4.83.
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu), `verify.html` y capturas en Chrome sin pantalla, y arneses en Node de la recta y del panel.
- Abierto: revisiones manuales de Miguel: pellizco en un teléfono; medición del tiempo de dibujo en la PC y en Firefox (en la laptop Victus con Chrome ya midió mediana 2.90 ms, máximo 5.40 ms, en 120 cuadros); revisión a ojo de los pasos 4 a 9, de los hitos 3 y 4 y de los pasos 16 a 19; los tres temas en las tres máquinas. Después, la lista "Posterior" de la sección 14: bitácora de operaciones; gráfica de x(u) de una escala y comparación de densidades entre escalas; nonio rígido didáctico; ojo de pez o franja de detalle para el cursor con aumento; calibración a tamaño físico real.
- Decisiones: D51 a D66
