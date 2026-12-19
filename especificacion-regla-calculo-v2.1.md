# Especificación v2.1: Simulador de regla de cálculo en p5.js

## 0. Qué cambió respecto a la v2

Esta versión incorpora dos revisiones externas de la v2 y la comprobación de un prototipo del generador de marcas, escrito en Python por Claude durante el diseño. Ese prototipo no es código del proyecto.

- **Generador de marcas (sección 7), reescrito.** La regla de la v2 dejaba sin marcas casi toda K, LL3 y parte de LL03; lo confirmó el prototipo. Cambios:
  - criterio adicional de subdivisión cuando el paso cambia en un orden de magnitud dentro del bloque;
  - separación medida con posiciones exactas, no con la derivada (resuelve S en 90°);
  - el paso siempre divide el ancho del bloque;
  - rango de marca estable en las costuras y al desplazar la vista.
- **Interfaz exacta de posición** (`valToUExact`) en la definición de escala.
- **Constantes**: se separa la posición del rótulo.
- **Nonio**: separación mínima propia, sentido inverso y comprobación de que existan las marcas que necesita.
- **Lectura digital**: incertidumbre por diferencias finitas y formato sin errores para cifras enteras.
- **Imán**: atrae los índices y la marca bajo la línea del cursor.
- **Recta de logaritmos**: el eje se extiende fuera de [0, 1].
- **Tacto y teclado**: pellizco coordinado con el arrastre, zonas táctiles mínimas, altura mínima en pantallas angostas y foco.
- **Configuraciones de uso**: Exploración, Práctica y Clásica.
- **Ejercicio con análisis de error**: pasa al hito 5.
- **Nombres**: se eliminan los choques de símbolos (`k`, `L`).
- **Pruebas**: se reorganizan; la función de cifras pasa a `util.js` para probarse en el hito 1.

---

## 1. Objetivo y alcance

Una página web interactiva en p5.js que simula una regla de cálculo de 25 cm y la amplía con herramientas que una regla física no puede tener. Tiene dos modos:

- **Modo básico** (`basic`): una cara con 7 escalas (K, A, B, CI, C, D, L).
- **Modo avanzado** (`advanced`): regla dúplex de dos caras con escalas desplazadas, trigonométricas y log-log, y volteo.

Restricciones:
- Sin servidor: se abre con doble clic (`file://`).
- Sin internet: p5.js va como copia local.
- Funciona con ratón, teclado y pantalla táctil.

---

## 2. Símbolos y unidades

| Nombre | Símbolo | Definición |
|---|---|---|
| posición normalizada | u | Posición a lo largo de la escala: 0 en el índice izquierdo, 1 en el derecho. |
| valor | x | Número impreso en la escala (o ángulo θ en grados, en S, ST y T). |
| longitud de la escala | ℓ | 250 mm. Corresponde a u de 0 a 1. |
| píxeles por milímetro horizontal | p (`pxPerMm`) | Ancho útil del canvas / 300 mm. |
| píxeles por milímetro vertical | p_y (`pxPerMmY`) | max(p, 2.5). Igual a p en monitores; más grande en pantallas angostas (sección 6). |
| ancho de la escala sin zoom | W | W = ℓ·p, en píxeles. |
| zoom general | Z | De 1 a 10 000. Solo estira el eje horizontal. |
| densidad horizontal | ρ | Píxeles por unidad de u: ρ = W·Z. |
| aumento del cursor | Z_c | 1 (apagado), 2, 4 o 10. |
| densidad efectiva | ρ_ef | Densidad con la que se lee en la línea del cursor: ρ·Z_c. |
| separación mínima de marcas | s | 4 px. En modo clásico, 0.5 mm. |
| separación mínima del nonio | s_v | 20 px. |
| paso | δ | Distancia en valor entre dos marcas vecinas. |
| escalera 1-2-5 | — | {1, 2, 5}·10ʲ para todo entero j. |
| sucesión de rango | — | {1, 5}·10ʲ para todo entero j. |
| factor de la reglilla | F (`factor`) | F = 10^`slideU`. |
| decimal exacto | (n, e) | Par de enteros que representa el valor n·10ᵉ. |

La geometría vertical se expresa en mm y se convierte con p_y. El zoom no la cambia.

---

## 3. Estado (`AppState`)

Todo lo que es posición se guarda en u.

| Nombre | Identificador | Clave en la dirección | Tipo y rango | Valor inicial |
|---|---|---|---|---|
| modo | `mode` | `m` | `'basic'` o `'advanced'` | `'basic'` |
| cara visible | `side` | `f` | `'front'` o `'back'` | `'front'` |
| desplazamiento de la reglilla | `slideU` | `s` | [−1.05, 1.05] | 0 |
| posición del cursor | `cursorU` | `c` | [−0.06, 1.06] | 0 |
| zoom general | `zoom` | `z` | [1, 10 000] | 1 |
| centro de la vista | `viewCenterU` | `v` | acotado (sección 11.5) | 0.5 |
| aumento del cursor | `cursorMag` | `cm` | 1, 2, 4 o 10 | 1 |
| nonio encendido | `vernierOn` | `n` | 0 o 1 | 0 |
| escala del nonio | `vernierScaleId` | `ns` | id de escala de la cara visible | `'D'` |
| imán | `snapOn` | `g` | 0 o 1 | 0 |
| modo clásico | `classicTicks` | `k` | 0 o 1 | 0 |
| lectura digital visible | `showReadout` | `r` | 0 o 1 | 1 |
| panel de factor visible | `panelFactor` | `pf` | 0 o 1 | 1 |
| recta de logaritmos visible | `panelLogLine` | `pl` | 0 o 1 | 1 |
| ejercicio | `exercise` | `ex` | texto `a*b` o `a/b` con a, b > 0, o vacío | vacío |
| tema | `theme` | `th` | `'ivory'`, `'yellow'` o `'dark'` | `'ivory'` |

Reglas de consistencia (las aplica `State.normalize`):

- Si `mode` es `'basic'`, `side` es `'front'`.
- Si `vernierScaleId` no existe en la cara visible, pasa a `'D'`. Esto se aplica después de cada volteo y cada cambio de modo.
- Un valor fuera de rango o mal formado se reemplaza por su valor inicial.

**Volteo.** Sobre el eje largo: la orilla superior pasa abajo y los extremos no cambian. `slideU` y `cursorU` conservan su valor.

**Estado en la dirección.**
- Se escriben en el fragmento (`#...`) todos los campos que difieren de su valor inicial, con las claves de la tabla. Ejemplo: `#s=0.30103&c=0.77815&n=1`
- Al cargar: se lee el fragmento, se aplica `State.normalize` y los campos ausentes toman su valor inicial.
- Al cambiar el estado: se reescribe el fragmento a lo más cada 300 ms con `history.replaceState`, dentro de un `try`. Si lanza una excepción, se usa `location.replace` con el nuevo fragmento.
- `state.js` no usa p5, para poder probarse en `verify.html`.

---

## 4. Archivos y carga sin servidor

```text
slide-rule-p5/
├── index.html         # canvas + barra de controles + paneles de texto
├── verify.html        # pruebas numéricas; no usa p5
├── style.css
├── lib/
│   └── p5.min.js      # copia local, rama 1.11.x; versión exacta al descargar
└── src/
    ├── util.js        # escaleras, decimales exactos (n, e), formato, cifras de lectura
    ├── scales.js      # las 15 escalas y los catálogos por modo y cara
    ├── ticks.js       # generador de marcas (función pura, sin p5)
    ├── layout.js      # geometría en mm
    ├── state.js       # AppState, normalize, lectura y escritura del fragmento (sin p5)
    ├── view.js        # conversión u ↔ px, zoom, centro de la vista
    ├── render.js      # cuerpo, reglilla, escalas, franja de vista general
    ├── cursor.js      # cristal, tinte, aumento, nonio, línea del cursor
    ├── panels.js      # lectura digital, factor, recta de logaritmos, ejercicio
    ├── interaction.js # Pointer Events, arrastre, pellizco, imán, teclado, rueda
    └── sketch.js      # setup, draw, windowResized (modo global de p5)
```

Reglas de carga:

- Scripts clásicos (`<script src>`) en el orden de la lista; no se usan módulos.
- Cada archivo define un solo objeto global con su nombre (`Util`, `Scales`, `Ticks`, `Layout`, `State`, `View`, `Render`, `Cursor`, `Panels`, `Interaction`).
- No se usan `loadFont`, `loadJSON`, `loadStrings` ni `loadImage`: fallan en `file://`. Las fuentes son del sistema.
- `verify.html` carga `util.js`, `scales.js`, `ticks.js` y `state.js`.

---

## 5. Escalas

### 5.1 Fórmulas e intervalos

| Escala | Intervalo de valores | u(x) | x(u) | Extensión en u | Lectura |
|---|---|---|---|---|---|
| C, D | 1 a 10 | log₁₀ x | 10ᵘ | −0.05 a 1.05 | impreso |
| CI | 10 a 1 | 1 − log₁₀ x | 10¹⁻ᵘ | −0.05 a 1.05 | impreso |
| A, B | 1 a 100 | ½ log₁₀ x | 10²ᵘ | −0.05 a 1.05 | impreso |
| K | 1 a 1000 | ⅓ log₁₀ x | 10³ᵘ | 0 a 1 | impreso |
| L | 0 a 1 | x | u | 0 a 1 | absoluto |
| CF, DF | π a 10π | log₁₀(x/π) | π·10ᵘ | −0.05 a 1.05 | impreso |
| CIF | 10/π a 1/π | 1 − log₁₀(πx) | 10¹⁻ᵘ/π | −0.05 a 1.05 | impreso |
| S | 5.739° a 90° | log₁₀(10 sen θ) | arcsen(10ᵘ⁻¹) | 0 a 1 | grados |
| ST | 0.5730° a 5.730° | log₁₀(100·θ_rad) | θ_rad = 10ᵘ⁻² | 0 a 1 | grados |
| T | 5.711° a 45° | log₁₀(10 tan θ) | arctan(10ᵘ⁻¹) | 0 a 1 | grados |
| LL1 | 1.01005 a 1.10517 | log₁₀(100 ln x) | exp(10ᵘ⁻²) | 0 a 1 | absoluto |
| LL2 | 1.10517 a 2.71828 | log₁₀(10 ln x) | exp(10ᵘ⁻¹) | 0 a 1 | absoluto |
| LL3 | 2.71828 a 22 026.5 | log₁₀(ln x) | exp(10ᵘ) | 0 a 1 | absoluto |
| LL01 | 0.99005 a 0.90484 | log₁₀(−100 ln x) | exp(−10ᵘ⁻²) | 0 a 1 | absoluto |
| LL02 | 0.90484 a 0.36788 | log₁₀(−10 ln x) | exp(−10ᵘ⁻¹) | 0 a 1 | absoluto |
| LL03 | 0.36788 a 4.540×10⁻⁵ | log₁₀(−ln x) | exp(−10ᵘ) | 0 a 1 | absoluto |

Notas:

- **θ_rad** = θ·π/180. S, ST y T se rotulan en grados decimales.
- **Lectura "impreso"**: el número tal como está impreso (C de 1 a 10, A de 1 a 100, K de 1 a 1000, CF de π a 10π). Ubicar el punto decimal es trabajo del usuario. **"Absoluto"**: sin ambigüedad de punto decimal. **"Grados"**: ángulo en grados.
- **Dominios decrecientes** (CI, CIF, LL01–LL03): el generador y el nonio trabajan con el intervalo de valores ordenado [mín, máx]. El sentido de la escala lo da u(x); nunca se supone que `domain[0] < domain[1]`.
- **Monotonía de la derivada**: en cada escala del catálogo, |du/dx| es monótona en todo el dominio. El generador lo usa para medir la separación solo en los extremos de cada bloque. Lo comprueba la prueba 2 de la sección 13.
- **Numeración roja complementaria (provisional)**: S y T llevan, junto a cada número negro θ, un número rojo 90° − θ. En S se lee como coseno. En T sirve para ángulos de 45° a 84.29°: su tangente se lee en CI. Al decidir qué marcas llevan número, se cuenta el ancho del par negro y rojo.

### 5.2 Definición de escala (`ScaleDef`)

```javascript
{
  id: 'C',
  label: 'C',
  formula: 'x',
  region: 'slide',            // 'upperStator' | 'slide' | 'lowerStator'
  anchor: 'bottom',           // borde desde el que crecen las marcas
  ink: 'black',               // 'black' | 'red'
  domain: [1, 10],            // intervalo impreso (puede ser decreciente)
  extU: [-0.05, 1.05],
  valToU: x => Math.log10(x),             // para valores flotantes
  valToUExact: (n, e) => Math.log10(n) + e, // para marcas (n, e); ver 5.3
  uToVal: u => Math.pow(10, u),
  readout: 'printed',         // 'printed' | 'absolute' | 'degrees'
  complementLabels: false,
  constants: [ { label: 'π', at: Math.PI, note: 'π' }, ... ],
  forcedLabels: null
}
```

### 5.3 Posición exacta (`valToUExact`)

Recibe el decimal exacto (n, e) de una marca y evita las pérdidas de precisión al formar n·10ᵉ:

| Escalas | `valToUExact(n, e)` |
|---|---|
| C, D | log₁₀ n + e |
| CI | 1 − (log₁₀ n + e) |
| A, B | (log₁₀ n + e)/2 |
| K | (log₁₀ n + e)/3 |
| CF, DF | log₁₀ n + e − log₁₀ π |
| CIF | 1 − (log₁₀ n + e + log₁₀ π) |
| LL1 | Si e < 0, x − 1 = (n − 10⁻ᵉ)·10ᵉ, con la resta n − 10⁻ᵉ hecha en enteros. Luego u = log₁₀(100·log1p(x − 1)). |
| LL01 | Si e < 0, 1 − x = (10⁻ᵉ − n)·10ᵉ, con la resta en enteros. Luego u = log₁₀(−100·log1p(−(1 − x))). |
| L, S, ST, T, LL2, LL3, LL02, LL03 | `valToU(n * 10**e)`: aquí la conversión a flotante no pierde nada relevante. |

Las restas enteras son exactas mientras los enteros estén por debajo de 2⁵³.

### 5.4 Catálogo por modo y cara

En cada región, las escalas van de arriba hacia abajo; entre paréntesis, el borde de anclaje.

**Básico**
- Estator superior: K (abajo), A (abajo)
- Reglilla: B (arriba), CI (abajo), C (abajo)
- Estator inferior: D (arriba), L (arriba)

**Avanzado, cara A**
- Estator superior: LL02 (abajo), LL03 (abajo), DF (abajo)
- Reglilla: CF (arriba), CIF (arriba), CI (abajo), C (abajo)
- Estator inferior: D (arriba), LL3 (arriba), LL2 (arriba)

**Avanzado, cara B**
- Estator superior: LL01 (abajo), K (abajo), A (abajo)
- Reglilla: B (arriba), T (arriba), ST (abajo), S (abajo)
- Estator inferior: D (arriba), L (arriba), LL1 (arriba)

### 5.5 Constantes

Cada constante es `{ label, at, note }`:
- `label`: texto impreso;
- `at`: valor de la escala donde se coloca la marca;
- `note`: lo que significa, para la ayuda emergente.

| Escalas | Constantes |
|---|---|
| C, D | `{π, 3.14159…, 'π'}`, `{e, 2.71828…, 'e'}`, `{c, 1.12838…, '√(4/π)'}`, `{C1, 3.56825…, '√(40/π)'}`, `{ρ°, 5.72958…, '180/π = 57.2958'}` |
| A, B | `{π, 3.14159…, 'π'}` |
| CF, DF | π coincide con los índices; no lleva marca aparte |

Las constantes no pasan por el generador de marcas y no cuentan en la prueba de separación mínima.

---

## 6. Geometría (`layout.js`)

Todos los valores son iniciales; se ajustarán viendo la regla.

**Horizontal (en u, sobre ℓ = 250 mm)**
- Cuerpo: de u = −0.10 a 1.10 (300 mm).
- Puentes laterales: [−0.10, −0.08] y [1.08, 1.10]; cubren solo los estatores.
- Reglilla: mide lo mismo que el cuerpo, desplazada `slideU`.
- Nombre de escala en u = −0.075; fórmula en u = 1.075.
- Recorrido del centro del cursor: [−0.06, 1.06].

**Vertical (en mm, convertidos con p_y)**
- Franja de escala: 6 mm. Margen de cada estator: 2 mm. Rendija entre reglilla y estator: 1 mm.
- Alto total: 48 mm en modo básico; 66 mm en modo avanzado.
- Longitud de marca por rango 0 a 4: 50 %, 38 %, 30 %, 22 % y 16 % de la franja. Rangos mayores que 4 usan 16 %.
- Letra: 2.4 mm en el rango 0 y 1.8 mm en los rangos finos; nunca menos de 9 px.
- Carril del nonio: 4 mm, junto al borde de anclaje de la escala elegida, solo con el nonio encendido.
- **Pantallas angostas**: p_y = max(p, 2.5 px/mm). En un teléfono de 390 px, p ≈ 1.3 y p_y = 2.5: la franja mide 15 px y el cuerpo básico 120 px. Las proporciones cambian, pero todo es legible.

**Cursor**
- Cristal: 18 mm de ancho sin aumento; 40 mm con aumento.
- Marco: barras de 3 mm arriba y abajo.
- Perilla de micro: pestaña de 10 × 4 mm sobre la barra superior.

**Perillas de micro de la reglilla**: los 12 mm de cada extremo de la reglilla, con estrías de agarre.

**Zonas táctiles**: la zona que responde al toque de cada perilla mide al menos 44 × 44 px CSS, aunque el dibujo sea más chico. El dibujo no cambia.

**Canvas, de arriba abajo**
1. Franja de vista general: 30 px.
2. Regla.
3. Recta de logaritmos: 60 px, si está encendida.

Los paneles de texto van en HTML.

---

## 7. Generador de marcas (`ticks.js`)

```text
Ticks.generate(escala, u0, u1, rho, s, opciones)
  → { marcas: [ { n, e, u, rango, numero } ], bloques: [ { a, b, paso } ] }
```

- **Unidades**: en modo normal, `rho` en px por unidad de u y `s` en px. En modo clásico, `rho` = 250 (mm por unidad de u) y `s` = 0.5 (mm); el resultado no depende del zoom.
- **`u0`, `u1`**: intervalo visible en u de la escala. En la reglilla ya va restado `slideU`.
- **Opciones**: β = 50 (parámetro de bloques), r = 0.1 (cociente de pasos) y φ = 15 (factor de rango).
- **Aritmética exacta**: todo valor dentro del generador (bordes de bloque, pasos, marcas) es un decimal exacto (n, e) con n entero. La posición se obtiene solo con `valToUExact`. Las divisiones y la divisibilidad se deciden con enteros.

### 7.1 Separación exacta y paso por extremo

- **Separación en pantalla entre dos valores**: sep(x₁, x₂) = rho·|u(x₂) − u(x₁)|, con posiciones exactas. No se usa la derivada: así no hay problema donde se anula (S en 90°).
- **Candidatos de un bloque** de ancho sin recortar w: los valores de la escalera 1-2-5 que dividen exactamente a w.
  - Ejemplo: para w = 5·10ʲ los candidatos incluyen 10ʲ y 2·10ʲ⁻¹, pero no 2·10ʲ.
  - Así todo borde de bloque es múltiplo del paso y no quedan huecos de medio paso.
- **Paso por extremo** de un bloque recortado al dominio [a', b']:
  - **δ_izq**: el candidato más fino v tal que los dos primeros múltiplos de v dentro de [a', b'] están separados al menos s.
  - **δ_der**: lo mismo con los dos últimos múltiplos.
  - Si caben menos de dos múltiplos de v, la condición se da por cumplida.
  - Si ningún candidato cumple, el paso es infinito y el bloque no tiene marcas interiores.
- Como |du/dx| es monótona en cada escala (5.1), los extremos bastan para todo el bloque.

### 7.2 Bloques

1. **Bloques iniciales**: múltiplos consecutivos de Δ₀, el menor valor de la escalera mayor o igual que el ancho del dominio. Se recortan al dominio.
2. **Subdivisión**: sean `peor` = max(δ_izq, δ_der) y `mejor` = min(δ_izq, δ_der). Un bloque de ancho sin recortar w se parte si se cumple cualquiera de las dos condiciones:
   - (a) w > β·peor, o
   - (b) mejor < r·peor; es decir, dentro del bloque el paso admisible cambia en un orden de magnitud o más.

   Se parte en los múltiplos del mayor candidato de w menor que w: 1 → 0.5 → 0.1 → 0.05 → …, y 5 → 1, 2 → 1. El ancho sin recortar de los hijos es ese candidato.
3. **Bloque terminal**: emite los múltiplos de `peor` dentro de [a', b'], bordes incluidos.
4. **Duplicados**: se eliminan por clave exacta (n, e) normalizada, con n no divisible entre 10.
5. **Visibilidad**: solo se procesan los bloques que cruzan [u0, u1].

**Comprobación con el prototipo**, para las 15 escalas, con β = 50 y r = 0.1, en tres densidades (clásica; ρ = 1600 px con s = 4 px; ρ = 160 000 px con s = 4 px):
- separación mínima entre marcas vecinas: exactamente s o más;
- hueco máximo: 8.3·s;
- C en modo clásico reproduce la regla física: paso 0.01 en [1, 2], 0.02 en [2, 4] y 0.05 en [4, 10].

Con solo la condición (a), que era la regla de la v2, el prototipo dejó K con paso 20 en toda la escala y LL3 con paso 2000.

### 7.3 Rango de una marca

- **Valor característico v(x)** de una marca x ≠ 0: el mayor valor de la sucesión de rango {1, 5}·10ʲ que divide exactamente a x. La marca x = 0 (escala L) tiene rango 0.
- **Valor de referencia V(d)**, para cada década d (valores en [10ᵈ, 10ᵈ⁺¹]): el menor valor de la sucesión de rango cuyos múltiplos quedan separados al menos φ·s en el punto de la década con menor densidad (dentro del dominio). V depende de la escala, de rho y de la década. No depende de la parte visible, así que no cambia al desplazar la vista.
- **Rango**: cuántos pasos de la sucesión de rango hay de V(d) hasta v(x), hacia abajo.
  - v(x) ≥ V(d) da rango 0.
  - Para V = 1, las marcas con v = 0.5 tienen rango 1; con 0.1, rango 2; con 0.05, rango 3; con 0.01, rango 4.
- **Resultado**: dentro de una década, marcas con el mismo valor característico miden lo mismo, aunque estén en bloques de paso distinto. En C clásica, V = 1 y los rangos coinciden con la regla física: enteros, medios, décimos, medios décimos y centésimos.

### 7.4 Números

- **Qué marcas llevan número**: se recorren las marcas por rango, del 0 en adelante; dentro de un rango, de izquierda a derecha. Una marca lleva número si su texto, más 4 px de cada lado, no se encima con un número ya colocado. Las constantes y `forcedLabels` se colocan primero.
- **Texto**: el valor completo en los rangos 0 y 1. En rangos mayores, abreviado al último dígito significativo, en letra pequeña. Se arma desde (n, e), sin pasar por flotante.
- **Numeración roja complementaria** (S y T): ver 5.1.

### 7.5 Modo clásico

Con `classicTicks`, las marcas se generan con `rho` = 250 y `s` = 0.5 (en mm) y se guardan. El zoom solo las separa. Se regeneran solo al cambiar de modo, cara o escala.

---

## 8. Dibujo

### 8.1 Ciclo
`noLoop()` en `setup()`. `redraw()` al cambiar el estado, durante un arrastre o un gesto, y al cambiar el tamaño de la ventana.

### 8.2 Conversión
x_px = centro_canvas + (u − `viewCenterU`)·ρ, y_px = y_mm·p_y. Para la reglilla, u incluye `slideU`.

### 8.3 Orden de capas
1. Fondo del cuerpo y de la reglilla.
2. Fondo tintado bajo el cristal.
3. Marcas, números, constantes, nombres y fórmulas.
4. Contenido ampliado del cristal (sección 10).
5. Nonio (sección 9).
6. Puentes laterales.
7. Marco, bordes del cristal, línea del cursor, perilla y rótulo de aumento.
8. Franja de vista general y recta de logaritmos.

### 8.4 Cristal y línea del cursor
- **Tinte**: un rectángulo del color de tinte del tema, entre el fondo y las marcas. Las marcas conservan su contraste.
- **Bordes**: línea de 1 px clara junto a una de 1 px oscura.
- **Sombra del marco**: 3 px.
- **Línea del cursor alineada a la malla de píxeles físicos**: sea d = `pixelDensity()` y g = max(1, round(d)) el grosor en píxeles físicos.
  - Si g es impar, la línea se centra en (round(x·d) + 0.5)/d.
  - Si g es par, en round(x·d)/d.
  - El grosor en p5 es g/d.

### 8.5 Temas (valores iniciales)

| Elemento | Marfil | Amarillo | Oscuro |
|---|---|---|---|
| cuerpo | #F4EFE1 | #F2D648 | #1E2228 |
| reglilla | #F8F4EA | #F5DC5C | #252A31 |
| tinta negra | #111111 | #111111 | #E8E6DF |
| tinta roja | #B91C1C | #A31515 | #F87171 |
| tinte del cristal | #9FC3D6 al 20 % | #7FA8C0 al 20 % | #FFFFFF al 8 % |
| línea del cursor | #000000 | #000000 | #F5F5F5 |
| marco del cursor | #6B7280 | #4B5563 | #9CA3AF |

### 8.6 Franja de vista general
- Muestra el cuerpo a zoom 1, simplificado: contorno, reglilla, enteros de D y línea del cursor.
- Muestra un rectángulo con la parte visible.
- Clic o arrastre mueve `viewCenterU`.

---

## 9. Nonio

- **Encendido**: tecla `N` y botón. **Escala**: selector; por omisión D.
- **Divisiones**: n = 10.
- **Paso del nonio δ_v**: el valor más pequeño de la escalera 1-2-5 que cumple las tres condiciones siguientes:
  1. es múltiplo del paso de las marcas en la línea del cursor;
  2. sus múltiplos están separados al menos s_v = 20 px en la línea del cursor, con la densidad efectiva;
  3. las marcas que el nonio necesita existen en la lista generada (por clave exacta).

  **Por qué 20 px**: el nonio distingue diferencias de δ_v/n. Con marcas a 4 px, esa diferencia sería 0.4 px y no se vería en pantalla. Esta es una inferencia de diseño que hay que confirmar viendo el nonio. Su consecuencia: en pantalla el nonio gana poca resolución sobre las marcas finas; su valor es sobre todo didáctico.
- **Construcción en el espacio de valores**. Sea x_c la lectura en la línea del cursor, x_m la marca de paso δ_v inmediata inferior y f la fracción, de modo que x_c = x_m + f·δ_v con 0 ≤ f < 1.
  - **Directo**: la marca k (k = 0 … n) va en u(x_c + k·δ_v·(n − 1)/n). Coincide con x_m + k·δ_v exactamente cuando f = k/n. Necesita las marcas x_m, x_m + δ_v, …, x_m + n·δ_v.
  - **Inverso**: la marca k va en u(x_c − k·δ_v·(n + 1)/n). Coincide con x_m − k·δ_v exactamente cuando f = k/n. Necesita las marcas x_m − n·δ_v, …, x_m.
  - **Elección**: se usa el directo si sus marcas existen y están dentro del dominio. Si no, el inverso. Si ninguno, el nonio no se dibuja y el carril muestra "Nonio no disponible aquí: cambia el paso de la escala".
  - **Sentido**: en las escalas decrecientes, "directo" significa hacia valores crecientes.
- **Ubicación y color**: en el carril de 4 mm junto al borde de anclaje. Sus marcas parten del lado opuesto y llegan a ese borde. Color de la línea del cursor.
- **Opción didáctica**: nonio rígido, con marcas uniformes en u; muestra el error de un nonio uniforme en escala logarítmica.

---

## 10. Cursor con aumento

- **Aumento** Z_c ∈ {1, 2, 4, 10}. La tecla `M` recorre 1 → 2 → 4 → 10 → 1.
- **Qué amplía**: solo el eje horizontal, en toda la altura del cuerpo.
- **Ancho**: con Z_c > 1 el cristal pasa de 18 a 40 mm.
- **Contenido**: dentro del cristal, recortado a su rectángulo, todas las escalas con densidad ρ·Z_c y la conversión u = u_c + (x_px − x_c)/(ρ·Z_c). Aquí u_c es `cursorU` (en la reglilla, menos `slideU`) y x_c la posición de la línea en pantalla.
- **Borde duro**: no hay continuidad con el exterior; el tramo que no cabe en la vista ampliada no se ve.
- **Densidad efectiva**: la lectura digital y el nonio usan ρ_ef = ρ·Z_c.

---

## 11. Interacción (`interaction.js`)

### 11.1 Eventos
- Pointer Events registrados en el canvas; `setPointerCapture` al iniciar un arrastre.
- El canvas lleva `touch-action: none` y `tabindex="0"`.
- Rueda con `{ passive: false }`.

### 11.2 Prioridad al presionar con un solo puntero
1. Perilla de micro del cursor → micro del cursor.
2. Cristal → macro del cursor.
3. Perillas de micro de la reglilla → micro de la reglilla.
4. Cuerpo de la reglilla → macro de la reglilla.
5. Franja de vista general → mover la vista.
6. Otra zona, con Z > 1 → desplazar la vista.

La prueba de pertenencia usa las zonas táctiles de la sección 6, no solo el dibujo.

### 11.3 Ganancia
- **Macro**: el punto tomado se queda bajo el puntero. Al presionar se guarda la diferencia (punto tomado en u − posición del objeto) y se mantiene.
- **Micro**: Δu = g·Δx_px/ρ, con Δx_px lo que se movió el puntero en píxeles y g la ganancia:
  - g = 1/10 para la reglilla;
  - g = 1/10 para el cursor sin aumento; g = 1/Z_c con aumento.
  - Mientras dura, se marca el punto tomado.
- **Shift**: divide entre 10 la ganancia vigente.

### 11.4 Pellizco y varios dedos
- **Aparece un segundo puntero durante un arrastre**: el arrastre termina donde está (no se revierte) y empieza el pellizco.
- **Pellizco**: se guardan al inicio la distancia horizontal entre los dedos D₀ (con mínimo de 40 px), el zoom Z₀ y el valor u_m bajo el punto medio. Durante el gesto, Z = Z₀·D/D₀ (acotado), y `viewCenterU` se ajusta para que u_m quede bajo el punto medio actual. Mover el punto medio desplaza la vista.
- **Se levanta uno de los dos dedos**: el pellizco termina. El dedo que queda no hace nada hasta levantarse; así se evitan saltos.
- **`pointercancel` o pérdida de captura**: el gesto termina y se conserva el estado actual.

### 11.5 Zoom y vista
- **Rueda**: zoom horizontal centrado en la x del puntero (el u bajo el puntero no cambia), factor 1.15 por paso.
- **Límites**: Z en [1, 10 000]. `viewCenterU` se acota a [u_izq + m, u_der − m], donde:
  - m es la mitad del ancho visible en u;
  - u_izq = −0.10 + min(0, `slideU`) y u_der = 1.10 + max(0, `slideU`), para incluir la reglilla si sobresale.
  - Si el intervalo queda vacío (vista más ancha que el cuerpo), el centro es el punto medio de [u_izq, u_der].

### 11.6 Imán (apagado por omisión, tecla `G`)
- **Reglilla**: al soltar, se consideran dos ajustes y se aplica el que requiera el menor desplazamiento, si es menor que 3 px:
  - (a) un índice de la reglilla (u local 0 o 1 de C, CI, B, CF, CIF, S, ST, T) con la marca más cercana de su escala compañera del estator;
  - (b) la marca de la escala de la reglilla más cercana a la línea del cursor, con la línea del cursor.
  - Parejas: C↔D, CI↔D, CF↔DF, CIF↔DF, B↔A, y S, ST y T↔D.
- **Cursor**: al soltar, la línea se ajusta a la marca más cercana, a menos de 3 px, de la escala bajo el puntero.

### 11.7 Teclado
- p5 en modo global escucha el teclado en la ventana; esto es mi entendimiento y hay que comprobarlo con la versión elegida.
- Se ignoran las teclas cuando el foco está en `input`, `select` o `textarea`.
- Se llama `preventDefault` en cada tecla atendida. No se usan combinaciones con Alt.

| Tecla | Acción |
|---|---|
| ← / → | Cursor 1 px de pantalla con la densidad efectiva; con Shift, 0.1 px. |
| A / D | Reglilla 1 px; con Shift, 0.1 px. |
| + / − | Zoom centrado en la línea del cursor. |
| 0 | Zoom 1. |
| J | Centra la vista en el cursor. |
| I | Primera pulsación: centra en el índice de la reglilla que cae en [0, 1] (el izquierdo si caen los dos). Siguiente pulsación: el otro índice, aunque esté fuera del cuerpo; la vista llega hasta su límite (11.5). |
| M | Recorre el aumento del cursor. |
| N | Nonio. |
| G | Imán. |
| F | Voltea (solo en modo avanzado). |
| R | Reinicia: `slideU` = 0, `cursorU` = 0, Z = 1, `viewCenterU` = 0.5. |

### 11.8 Configuraciones de uso
Tres botones que fijan interruptores existentes; no agregan estado nuevo:

| Configuración | Lectura digital | Factor | Recta de logaritmos | Marcas | Aumento y nonio |
|---|---|---|---|---|---|
| Exploración | visible | visible | visible | adaptativas | sin cambio |
| Práctica | oculta | oculto | visible | adaptativas | sin cambio |
| Clásica | oculta | oculto | oculta | clásicas | Z_c = 1, nonio apagado |

Al abrir sin fragmento en la dirección, se aplica Exploración.

---

## 12. Lectura digital y paneles (`panels.js`)

### 12.1 Lectura digital
- **Contenido**: tabla HTML con las escalas de la cara visible, en el orden de la regla. Las escalas rojas, en rojo.
- **Posición leída**: estator, u = `cursorU`; reglilla, u = `cursorU` − `slideU`. Fuera de la extensión de la escala, se muestra "—".
- **Valor**: según el tipo de lectura. En S y T, más el complemento rojo.
- **Cifras** (función `Util.readoutStep(escala, u, rho_ef)` en `util.js`):
  1. Δ₊ = |x(u + 1/ρ_ef) − x(u)| y Δ₋ = |x(u) − x(u − 1/ρ_ef)|. Si u ± 1/ρ_ef sale de la extensión, se usa solo la diferencia disponible.
  2. Δx = max(Δ₊, Δ₋).
  3. q = ⌈log₁₀ Δx⌉, acotado por arriba a q_max = ⌊log₁₀ max|x|⌋ (el orden de magnitud del mayor valor de la escala), para que siempre quede al menos el primer dígito.
- **Formato** (función `Util.formatAt(x, q)`):
  - si q < 0: `x.toFixed(min(−q, 20))`;
  - si q ≥ 0: x redondeado al múltiplo de 10^q, escrito como entero. Nunca se llama `toFixed` con argumento negativo.
- **Ejemplos**:
  - D con ρ = 1600 px y x = 1.5: Δx ≈ 0.0022, q = −2, se muestra 1.50.
  - S con u = 1 (90°) y ρ = 1600 px: Δ₋ ≈ 3.1°, q = 1, se muestra 90.

### 12.2 Panel de factor
- Muestra F = 10^`slideU` y la ecuación "D = F · C".
- Si F < 1: muestra también que el índice derecho queda sobre 10F.
- Para A y B: "A = F² · B".
- Cifras: con `Util.readoutStep` aplicado a D en u = `slideU`.

### 12.3 Recta de logaritmos
Franja del canvas bajo la regla, con la misma conversión u ↔ px.
- **Eje**: lineal en u sobre todo el intervalo visible, incluidos valores negativos y mayores que 1. Marcas cada 0.1, rotuladas como logaritmos. El tramo [0, 1] (la década activa) va resaltado.
- **Barra 1**: de 0 a `slideU`, rotulada log₁₀ F (negativa si se usa el índice derecho).
- **Barra 2**: de `slideU` a `cursorU`, rotulada log₁₀ de la lectura en C.
- **Barra 3**: de 0 a `cursorU`, rotulada log₁₀ de la lectura en D.
- **Aviso**: si `cursorU` − `slideU` sale de [0, 1], dice que la lectura en C salió de la escala, y que pasar al otro índice equivale a sumar o restar 1 en u (multiplicar o dividir entre 10).

### 12.4 Ejercicio con análisis de error
- **Planteamiento**: el usuario escribe a × b o a ÷ b, con a, b > 0, o llega en el fragmento (`ex=2.37*4.81`).
- **Respuesta**: el usuario opera la regla, escribe lo que leyó (v) y presiona "Comparar".
- **Mantisa** m(y): el número y llevado a [1, 10).
- **Lecturas reales de la regla**:
  - para a × b: m(F) en la reglilla y c' = m(10^(`cursorU` − `slideU`)), la lectura en C bajo la línea;
  - para a ÷ b: d' = m(10^`cursorU`), la lectura en D bajo la línea, y c' como antes.
- **Descomposición exacta en errores relativos**. Los factores se multiplican exactamente, así que sus logaritmos se suman:

  | Operación | Factores |
  |---|---|
  | a × b | 1 + ε_total = (1 + ε_reglilla)·(1 + ε_cursor)·(1 + ε_lectura) |
  | a ÷ b | 1 + ε_total = (1 + ε_cursor)·(1 + ε_lectura)/(1 + ε_reglilla) |

  - **a × b**: ε_reglilla = m(F)/m(a) − 1; ε_cursor = c'/m(b) − 1; ε_lectura = m(v)/m(resultado de los ajustes reales) − 1.
  - **a ÷ b**: ε_cursor = d'/m(a) − 1; ε_reglilla = c'/m(b) − 1; ε_lectura igual que en la multiplicación.
- **Qué muestra**: cada ε con su signo y las cifras correctas, −log₁₀|ε|. Aparte, si el punto decimal de v es correcto comparando el orden de magnitud de v con el de a·b o a/b.

---

## 13. Verificación (`verify.html`)

Cada prueba muestra el valor esperado, el obtenido y la tolerancia.

**Matemática de escalas (hito 1)**
1. **Ida y vuelta**: uToVal(valToU(x)) = x, con error relativo < 10⁻¹², en 1000 valores por escala, incluidos los dos extremos del dominio.
2. **Monotonía**: u(x) es estrictamente monótona y |du/dx| es monótona en cada escala, sobre una malla de 10 000 puntos.
3. **Exactitud**: `valToUExact(n, e)` coincide con `valToU(n·10ᵉ)` con error < 10⁻¹² en C, A, K, CF, CIF. En LL1 y LL01 coincide con una referencia calculada en doble-doble o con valores tabulados.
4. **Identidades en el estator** (misma u, malla en [0, 1]): A = D², K = D³, DF = π·D, LL3 = e^D, LL2 = e^(D/10), LL1 = e^(D/100), LL03 = e^(−D), LL02·LL2 = 1, LL01·LL1 = 1.
5. **Identidades en la reglilla**: C·CI = 10; CF·CIF = 10; sen(S) = C/10; tan(T) = C/10; θ_rad de ST = C/100.
6. **Operaciones**: para pares de valores, incluido `slideU` negativo:
   - 2 × 3 = 6;
   - 4 × 5 = 20 (índice derecho);
   - 6 ÷ 3 = 2;
   - 7.5 ÷ 2.5 = 3;

   todas con error relativo < 10⁻¹².

**Generador de marcas (hito 1)**

7. **Clásica**: C en modo clásico reproduce la lista completa de la regla física (valores, rango y número): de 1 a 2 cada 0.01, de 2 a 4 cada 0.02, de 4 a 10 cada 0.05. Rangos: enteros 0, medios 1, décimos 2, medios décimos 3, centésimos 4.
8. **Separación**: para las 15 escalas en tres densidades (clásica; ρ = 1600, s = 4; ρ = 160 000, s = 4), ninguna pareja de marcas vecinas del generador queda a menos de s. Las constantes quedan excluidas.
9. **Cobertura**: en las mismas corridas, el hueco máximo entre marcas vecinas es menor que 10·s. El prototipo dio 8.3·s.
10. **Texto exacto**: ningún número de marca tiene más dígitos de los que implica su (n, e).
11. **Rango estable**: en C con ρ = 160 000, el rango de cada marca no cambia entre dos intervalos visibles distintos que la contengan.
12. **Lectura digital**: los dos ejemplos de 12.1 dan 1.50 y 90. `Util.formatAt` con q ≥ 0 no lanza excepción.

**Nonio (hito 3)**

13. Para 1000 valores aleatorios de f, en C, S y LL3, la marca que coincide es round(f·n), en sentido directo e inverso. Además: cerca de 2 en C clásica se elige el sentido inverso, y cerca de 90° en S también.

**Estado (hito 5)**

14. Cargar un fragmento completo, uno con campos ausentes y uno con valores inválidos. Serializar y volver a leer da el mismo estado. Después de voltear, `vernierScaleId` es válido.

**Revisión manual**, en la PC, la laptop y un teléfono: arrastre, captura del puntero, pellizco con las reglas de 11.4, rueda, teclado e imán.

---

## 14. Hitos

**Hito 1. Escalas y marcas**
- Contenido: `util.js`, `scales.js` completo (las 15 escalas: la matemática no depende del dibujo), `ticks.js`, `verify.html`.
- Criterio: pruebas 1 a 12 aprobadas.

**Hito 2. Regla básica dibujada**
- Contenido: `layout.js`, `state.js`, `view.js`, `render.js`, `cursor.js` (tinte, bordes, línea), `sketch.js`; arrastre macro; lectura digital; tema marfil.
- Criterio:
  - 2 × 3 con el ratón da 6.00 en la lectura de D;
  - tiempo medido de dibujo por cuadro menor que 8 ms en la PC y en la laptop.

**Hito 3. Precisión**
- Contenido: zoom horizontal y pellizco; franja de vista general; teclas de salto; perillas, Shift e imán; cursor con aumento; nonio; modo clásico; teclado completo.
- Criterio:
  - prueba 13 aprobada;
  - revisión manual de 11.4 sin saltos;
  - en un teléfono, el pellizco no desplaza la página.

**Hito 4. Modo avanzado**
- Contenido: dibujo de las 8 escalas restantes y de la numeración roja complementaria; volteo.
- Criterio: al voltear, `slideU` y `cursorU` no cambian y la escala del nonio sigue siendo válida.

**Hito 5. Paneles, estado y uso didáctico**
- Contenido: panel de factor, recta de logaritmos extendida, configuraciones de uso, ejercicio con análisis de error, estado en la dirección, temas amarillo y oscuro.
- Criterio:
  - prueba 14 aprobada;
  - un enlace con `ex=2.37*4.81` abre el ejercicio planteado, sin servidor;
  - en el ejercicio, el producto de los tres factores es igual a 1 + ε_total con error < 10⁻¹².

**Posterior**
- Bitácora de operaciones.
- Gráfica de x(u) de una escala y comparación de densidades entre escalas.
- Nonio rígido didáctico.
- Ojo de pez o franja de detalle para el cursor con aumento.
- Calibración a tamaño físico real.

---

## 15. Puntos abiertos

- **Numeración roja complementaria en S y T** (5.1): provisional; la alternativa es una escala T2 aparte.
- **Valores iniciales** de geometría, colores, β = 50, r = 0.1, φ = 15, s = 4 px y s_v = 20 px: a ajustar viendo la regla.
- **φ = 15 en K**: los enteros 2, 3 y 4 de la primera década quedan con rango 1, no 0. Es un cálculo a mano; se verá en pantalla.
- **Versión exacta de p5.js 1.11.x**: se fija al descargar.
- **`history.replaceState` en `file://`**: se comprueba en Chrome y Firefox. El respaldo con `location.replace` ya está especificado.
