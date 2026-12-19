# Decisiones

- D01. La raíz del proyecto es la carpeta del repositorio; hace el papel de `slide-rule-p5/` de la sección 4.
- D02. `tests.js` y `verify-node.js` van en la raíz, junto a `verify.html` (la sección 4 no los lista); `verify-node.js` toma la lista de scripts de las etiquetas `<script src>` de `verify.html`, para que la lista exista una sola vez.
- D03. Cada prueba tiene un control negativo con un defecto sembrado; el resultado aprobado exige que las pruebas pasen y que los controles fallen.
- D04. La referencia de la prueba 3 para LL1 y LL01 (la sección 13 permite doble-doble o tabla) son valores tabulados en `tests.js`, calculados con el módulo `decimal` de Python a 50 dígitos.
- D05. Las escalas de tinta roja son CI y CIF (la especificación no dice cuáles son rojas).
- D06. La condición (b) de subdivisión de la sección 7.2 se aplica con "mejor <= r·peor", como dice su texto ("un orden de magnitud o más"), no con "<": con "<" LL03 deja un hueco de 15.8·s; con "<=" el hueco máximo es 8.28·s, la cifra del prototipo.
- D07. La prueba 7 compara valores y rangos de C clásica; qué marcas llevan número se revisa en pantalla en el paso 5, porque la regla de números de la sección 7.4 numera medias y marcas finas que la regla física no numera.
- D08. `ticks.js` recibe el ancho de los textos como opción (`anchoTexto`); si no se da, lo estima como 0.6 × alto de letra por carácter. En modo clásico las pruebas usan letras de 2.4 y 1.8 mm y un margen de 0.8 mm (4 px a 5 px/mm); el dibujo pasará el ancho medido.
- D09. Un bloque de ancho nulo (un borde que coincide con un extremo del dominio) se descarta; su marca la emite el bloque vecino.
- D10. La versión de p5.js es 1.11.13 (la sección 15 la dejaba abierta hasta la descarga).
- D11. Las constantes de geometría y los colores de los temas viven en `layout.js`; los parámetros del generador (β, r, φ) siguen en `Ticks.OPCIONES`.
- D12. En memoria, los interruptores del estado son booleanos; en la dirección se escriben como 0 o 1, y los números con hasta 6 decimales.
- D13. `State.normalize` solo rechaza un `viewCenterU` fuera de [−1.2, 2.2]; el acotado de la sección 11.5 lo hace `View.clampCenter`, que conoce el ancho visible.
- D14. Mientras no existe `render.js` (paso 5), `sketch.js` dibuja el cuerpo vacío.
- D15. En la regla dibujada solo llevan número las marcas de rango 0 y 1 (opción `rangoMaxNumero` de `Ticks.generate`, que `render.js` pone en 1); la regla de la sección 7.4 sola numeraba casi todas las marcas finas con un dígito suelto. Al hacer zoom los rangos se recalculan con la nueva densidad y aparecen más números.
- D16. Las constantes se dibujan con una marca de rango 1 y su rótulo en letra grande.
- D17. Las barras de 3 mm del marco del cursor van por fuera del cuerpo, arriba y abajo, y la pestaña de la perilla de micro (10 × 4 mm) encima de la barra superior; el canvas reserva ese espacio.
- D18. Al tomar la reglilla o el cursor, el canvas recibe el foco sin mostrar el contorno de foco; el contorno aparece solo al llegar con el teclado.
