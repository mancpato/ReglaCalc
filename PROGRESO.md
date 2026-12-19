# Progreso

### Hito 1 Escalas y marcas — 2026-12-18
- Qué quedó: `src/util.js` (decimales exactos, escaleras, cifras de lectura), `src/scales.js` (escalas y catálogos) y `src/ticks.js` (generador de marcas), con las pruebas 1 a 12 de la sección 13 en `tests.js`.
- Línea base: 12 de 12 pruebas ✓, 12 de 12 controles negativos fallan; separación mínima 1.00·s, hueco máximo 8.28·s (A, ρ = 1600, entre 1 y 1.1); ✗ conocidos: ninguno.
- Medido por: Claude Code, con `node verify-node.js` en Node 20.20.2 (Ubuntu); `verify.html` en el navegador lo confirma Miguel.
- Abierto: confirmar APROBADO en `verify.html` en el navegador.
- Decisiones: D01 a D09
