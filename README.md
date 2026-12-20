# ReglaCalc

Regla de cálculo digital e interactiva, hecha con **p5.js**. Funciona en el
navegador, sin servidor y sin conexión a internet.

## Por qué una regla de cálculo

<!-- Miguel: aquí va tu nota personal sobre las reglas de cálculo. -->

Cuando estudié matemáticas, había un amigo, le decíamos Vernier, porque siempre 
traía en la bolsa de su camisa un Vernier, entre otras cosas: papeles, pluma,
un gran clavo y una regla de cálculo. En ese momento no me llamó la atención.
Conforme aprendí más matemáticas, especialmente al usarlas luego de salir de la 
carrera, me comenzaron a interesar.

Recientemente quise conseguir una y ya no encontré en las tiendas en La Paz. 
Mi amigo Sergio Troyo, con quie compartía el gusto por la guitarra y las
matemáticas, dijo que me conseguiría una. Desgraciadamente murio y ya no he
podio platicar con él de nuestros temas de interés común.

Descargué una para mi celular, de google play, pero casi no la uso. Al final de
2026 tomé la iniciativa de hacer una con la receta que sigo para el software
didáctico que desarrollo cotidianamente: página web autocontenida con **p5.js**,
diseñada por mí y desarrollada con Claude Code. Fue un proyecto corto, 
sencillo y muy instructivo para mí. 

Una regla de cálculo multiplica sumando longitudes: cada número está
dibujado a una distancia proporcional a su logaritmo, y deslizar una
escala sobre otra suma esas distancias. Usarla obliga a estimar el orden
de magnitud del resultado, a decidir cuántas cifras se pueden leer y a
entender de dónde sale el error. Esta versión digital conserva eso y
agrega lo que una regla física no puede mostrar: la lectura con las
cifras que permite la pantalla, la operación que hace cada escala y la
descomposición del error de un ejercicio.

## Qué tiene

- Modo básico (K, A, B, CI, C, D, L) y modo avanzado de dos caras, con
  escalas trigonométricas y log-log.
- Zoom continuo con marcas que se adaptan a la escala de la vista, y un
  modo de marcas clásicas como las de una regla física.
- Cursor con lupa, nonio y ajuste fino por teclado o con las perillas.
- Tabla de lectura con la fórmula y la operación de cada escala.
- Panel de factor, recta de logaritmos y ejercicio con análisis de error.
- Temas marfil, amarillo y oscuro.
- El estado queda en la dirección de la página: un enlace reabre la regla
  donde quedó.
- En pantallas chicas (teléfono) se muestra una versión mínima.

## Uso

Abre `index.html` en el navegador, o la página de un solo archivo
`dist/regla-calculo.html`. La tecla H, o el botón "?", muestra los
controles de teclado y ratón.

Para generar la página de un solo archivo:

```
node build-standalone.js
```

## Verificación

Las pruebas numéricas están en `tests.js`. Se corren en Node:

```
node verify-node.js
```

o abriendo `verify.html` en el navegador. Cada prueba tiene un control
negativo que debe fallar.

## Licencia

MIT; ver `LICENSE`. La biblioteca p5.js (`lib/p5.min.js`) se distribuye
con su propia licencia, LGPL 2.1.
