// util.js — Utilidades numéricas sin p5 ni DOM.
//
// Papel del archivo:
//   - Decimales exactos (n, e): el par de enteros que representa n·10^e.
//     El generador de marcas (ticks.js) trabaja solo con ellos, para que
//     las divisiones y la divisibilidad se decidan con enteros.
//   - Escalera 1-2-5 ({1, 2, 5}·10^j) y sucesión de rango ({1, 5}·10^j).
//   - Texto exacto de un decimal, armado desde (n, e) sin pasar por
//     flotante.
//
// Todas las operaciones exigen que los enteros intermedios estén por
// debajo de 2^53. Si no, lanzan un error explícito en lugar de perder
// precisión en silencio.
//
//   - Cifras de la lectura digital (readoutStep, formatAt, sección 12.1).
//   - Contraste de colores con la fórmula de WCAG 2 (prueba 16).

var Util = (function () {
  'use strict';

  // Guarda: n debe ser entero seguro (|n| < 2^53).
  function exigirEntero(n, donde) {
    if (!Number.isSafeInteger(n)) {
      throw new Error('Util.' + donde + ': entero fuera de rango seguro: ' + n);
    }
  }

  // 10^k como entero, para k >= 0. 10^15 < 2^53 < 10^16.
  function potencia10(k) {
    if (!Number.isInteger(k) || k < 0 || k > 15) {
      throw new Error('Util.potencia10: exponente fuera de rango: ' + k);
    }
    var p = 1;
    for (var i = 0; i < k; i++) p *= 10;
    return p;
  }

  // ---------------------------------------------------------------
  // Decimales exactos
  // ---------------------------------------------------------------

  // Forma normal de (n, e): n no divisible entre 10, salvo n = 0,
  // cuya forma normal es (0, 0). Dos decimales iguales tienen la misma
  // forma normal; por eso sirve de clave exacta.
  function dec(n, e) {
    exigirEntero(n, 'dec');
    if (!Number.isInteger(e)) throw new Error('Util.dec: exponente no entero: ' + e);
    if (n === 0) return { n: 0, e: 0 };
    while (n % 10 === 0) { n /= 10; e += 1; }
    return { n: n, e: e };
  }

  // Clave de texto de la forma normal, para conjuntos y mapas.
  function decKey(n, e) {
    var d = dec(n, e);
    return d.n + 'e' + d.e;
  }

  // Valor flotante de (n, e). Con e < 0 se divide entre 10^-e, que es
  // exacto como flotante hasta 10^22; así el resultado es el flotante
  // más cercano a n·10^e cuando n es seguro.
  function decToNumber(n, e) {
    if (e >= 0) return n * Math.pow(10, e);
    if (-e <= 22) return n / Math.pow(10, -e);
    return n * Math.pow(10, e);
  }

  // Lleva a y b al mismo exponente (el menor) y devuelve los enteros.
  function alinear(a, b) {
    var e = Math.min(a.e, b.e);
    var na = a.n * potencia10(a.e - e);
    var nb = b.n * potencia10(b.e - e);
    exigirEntero(na, 'alinear');
    exigirEntero(nb, 'alinear');
    return { na: na, nb: nb, e: e };
  }

  // Comparación: -1, 0 o 1.
  function decCmp(a, b) {
    var t = alinear(a, b);
    return t.na < t.nb ? -1 : (t.na > t.nb ? 1 : 0);
  }

  function decAdd(a, b) {
    var t = alinear(a, b);
    return dec(t.na + t.nb, t.e);
  }

  function decSub(a, b) {
    var t = alinear(a, b);
    return dec(t.na - t.nb, t.e);
  }

  // k·a con k entero.
  function decMulInt(a, k) {
    exigirEntero(k, 'decMulInt');
    var n = a.n * k;
    exigirEntero(n, 'decMulInt');
    return dec(n, a.e);
  }

  // ¿El paso p divide exactamente a x? (p > 0)
  function decDivides(p, x) {
    if (p.n <= 0) throw new Error('Util.decDivides: paso no positivo');
    var t = alinear(p, x);
    return t.nb % t.na === 0;
  }

  // floor(x / p) como entero, con p > 0. Sirve para hallar el primer
  // múltiplo de p dentro de un intervalo.
  function decFloorDiv(x, p) {
    if (p.n <= 0) throw new Error('Util.decFloorDiv: paso no positivo');
    var t = alinear(x, p);
    return Math.floor(t.na / t.nb);
  }

  // Texto exacto de n·10^e: "1.5", "0.0125", "2000", "-0.3".
  function decToString(n, e) {
    var d = dec(n, e);
    if (d.n === 0) return '0';
    var signo = d.n < 0 ? '-' : '';
    var digitos = String(Math.abs(d.n));
    if (d.e >= 0) return signo + digitos + '0'.repeat(d.e);
    var k = -d.e;
    if (digitos.length > k) {
      return signo + digitos.slice(0, digitos.length - k) + '.' + digitos.slice(digitos.length - k);
    }
    return signo + '0.' + '0'.repeat(k - digitos.length) + digitos;
  }

  // Lee un decimal escrito ("1.0125", "-0.5", "2000") como (n, e) exacto.
  // No acepta notación científica: el texto lo escribe el programa.
  function decFromString(s) {
    var m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(s).trim());
    if (!m) throw new Error('Util.decFromString: texto no válido: ' + s);
    var frac = m[3] || '';
    var n = parseInt(m[2] + frac, 10);
    if (m[1] === '-') n = -n;
    return dec(n, -frac.length);
  }

  // ---------------------------------------------------------------
  // Escalera 1-2-5 y sucesión de rango
  // ---------------------------------------------------------------
  // Cada valor m·10^j de una sucesión se numera con un índice entero:
  //   escalera 1-2-5:      índice = 3j + (0, 1, 2) para m = 1, 2, 5;
  //   sucesión de rango:   índice = 2j + (0, 1)    para m = 1, 5.
  // Subir o bajar un paso en la sucesión es sumar o restar 1 al índice.

  var MANT_125 = [1, 2, 5];
  var MANT_RANGO = [1, 5];

  function divEntera(a, b) { return Math.floor(a / b); }
  function modulo(a, b) { return ((a % b) + b) % b; }

  function ladderFromIndex(i) {
    return { n: MANT_125[modulo(i, 3)], e: divEntera(i, 3) };
  }

  function ladderIndex(d) {
    var x = dec(d.n, d.e);
    var k = MANT_125.indexOf(x.n);
    if (k < 0) throw new Error('Util.ladderIndex: no está en la escalera 1-2-5: ' + decToString(d.n, d.e));
    return 3 * x.e + k;
  }

  // Menor valor de la escalera mayor o igual que x (x > 0, flotante).
  // Se decide comparando decimales exactos, no logaritmos, para que un
  // x que ya está en la escalera se devuelva a sí mismo.
  function ladderCeil(x) {
    if (!(x > 0) || !isFinite(x)) throw new Error('Util.ladderCeil: x no positivo: ' + x);
    // Se empieza una década abajo, donde todo valor es menor que x,
    // y se sube hasta el primero que lo alcanza.
    var i = 3 * (Math.floor(Math.log10(x)) - 1);
    var v = ladderFromIndex(i);
    while (decToNumber(v.n, v.e) < x) { i++; v = ladderFromIndex(i); }
    return v;
  }

  function rangeFromIndex(i) {
    return { n: MANT_RANGO[modulo(i, 2)], e: divEntera(i, 2) };
  }

  function rangeIndex(d) {
    var x = dec(d.n, d.e);
    var k = MANT_RANGO.indexOf(x.n);
    if (k < 0) throw new Error('Util.rangeIndex: no está en la sucesión de rango: ' + decToString(d.n, d.e));
    return 2 * x.e + k;
  }

  // Valor característico v(x) de una marca x ≠ 0 (sección 7.3): el mayor
  // valor de {1, 5}·10^j que divide exactamente a x. En forma normal,
  // n no es divisible entre 10, así que la mayor potencia de 10 que
  // divide a x es 10^e, y 5·10^e divide a x si y solo si n es múltiplo
  // de 5.
  function characteristic(d) {
    var x = dec(d.n, d.e);
    if (x.n === 0) throw new Error('Util.characteristic: la marca 0 no tiene valor característico');
    return { n: (x.n % 5 === 0) ? 5 : 1, e: x.e };
  }

  // ---------------------------------------------------------------
  // Cifras de la lectura digital (sección 12.1)
  // ---------------------------------------------------------------

  // Exponente q de la última cifra que vale la pena mostrar al leer la
  // escala en u con densidad efectiva rhoEf (px por unidad de u): el
  // orden de magnitud de lo que cambia el valor al mover un píxel.
  // Se toma el mayor de los cambios hacia la izquierda y hacia la
  // derecha; si uno sale de la extensión de la escala, se usa el otro.
  // q se acota por arriba con el orden de magnitud del mayor valor de
  // la escala, para que siempre quede al menos el primer dígito.
  // Devuelve null si u está fuera de la extensión.
  function readoutStep(escala, u, rhoEf) {
    if (!(rhoEf > 0)) throw new Error('Util.readoutStep: densidad no positiva: ' + rhoEf);
    var e0 = escala.extU[0], e1 = escala.extU[1];
    if (u < e0 || u > e1) return null;
    var x = escala.uToVal(u), h = 1 / rhoEf;
    var dx = 0;
    if (u + h <= e1) dx = Math.max(dx, Math.abs(escala.uToVal(u + h) - x));
    if (u - h >= e0) dx = Math.max(dx, Math.abs(x - escala.uToVal(u - h)));
    if (!(dx > 0)) throw new Error('Util.readoutStep: sin diferencia disponible en u = ' + u);
    var mayorValor = Math.max(Math.abs(escala.uToVal(e0)), Math.abs(escala.uToVal(e1)),
                              Math.abs(escala.domain[0]), Math.abs(escala.domain[1]));
    var qMax = Math.floor(Math.log10(mayorValor));
    return Math.min(Math.ceil(Math.log10(dx)), qMax);
  }

  // Escribe x con su última cifra en la posición 10^q. Con q < 0 usa
  // toFixed; con q >= 0 redondea al múltiplo de 10^q y escribe un
  // entero. Nunca llama toFixed con argumento negativo, que lanza
  // una excepción.
  function formatAt(x, q) {
    if (!Number.isInteger(q)) throw new Error('Util.formatAt: q no entero: ' + q);
    if (q < 0) return x.toFixed(Math.min(-q, 20));
    var p = Math.pow(10, q);
    return (Math.round(x / p) * p).toFixed(0);
  }

  // ---------------------------------------------------------------
  // Contraste (WCAG 2): luminancia relativa de un color "#RRGGBB" o
  // [r, g, b] de 0 a 255, y cociente (L1 + 0.05)/(L2 + 0.05) con L1 la
  // mayor. mezclar da el color que resulta de pintar encima, con alfa,
  // otro color, redondeado a enteros como lo deja el canvas.
  // ---------------------------------------------------------------
  function rgbDe(c) {
    if (typeof c !== 'string') return c;
    if (!/^#[0-9A-Fa-f]{6}$/.test(c)) throw new Error('Util: color no válido: ' + c);
    return [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16); });
  }
  function luminancia(c) {
    var v = rgbDe(c).map(function (k) {
      k /= 255;
      return k <= 0.03928 ? k / 12.92 : Math.pow((k + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function contraste(a, b) {
    var la = luminancia(a), lb = luminancia(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  function mezclar(fondo, encima, alfa) {
    var f = rgbDe(fondo), e = rgbDe(encima);
    return f.map(function (k, i) { return Math.round(k * (1 - alfa) + e[i] * alfa); });
  }

  return {
    luminancia: luminancia,
    contraste: contraste,
    mezclar: mezclar,
    dec: dec,
    decKey: decKey,
    decToNumber: decToNumber,
    decCmp: decCmp,
    decAdd: decAdd,
    decSub: decSub,
    decMulInt: decMulInt,
    decDivides: decDivides,
    decFloorDiv: decFloorDiv,
    decToString: decToString,
    decFromString: decFromString,
    potencia10: potencia10,
    ladderFromIndex: ladderFromIndex,
    ladderIndex: ladderIndex,
    ladderCeil: ladderCeil,
    rangeFromIndex: rangeFromIndex,
    rangeIndex: rangeIndex,
    characteristic: characteristic,
    readoutStep: readoutStep,
    formatAt: formatAt
  };
})();
