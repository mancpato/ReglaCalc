# Decisiones

- D01. La raíz del proyecto es la carpeta del repositorio; hace el papel de `slide-rule-p5/` de la sección 4.
- D02. `tests.js` y `verify-node.js` van en la raíz, junto a `verify.html` (la sección 4 no los lista); `verify-node.js` toma la lista de scripts de las etiquetas `<script src>` de `verify.html`, para que la lista exista una sola vez.
- D03. Cada prueba tiene un control negativo con un defecto sembrado; el resultado aprobado exige que las pruebas pasen y que los controles fallen.
- D04. La referencia de la prueba 3 para LL1 y LL01 (la sección 13 permite doble-doble o tabla) son valores tabulados en `tests.js`, calculados con el módulo `decimal` de Python a 50 dígitos.
- D05. Las escalas de tinta roja son CI y CIF (la especificación no dice cuáles son rojas).
