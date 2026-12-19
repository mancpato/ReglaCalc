// nonio.js — Cálculo del nonio (sección 9), sin p5 ni DOM.
//
// Papel del archivo: dada una escala, las marcas que dio Ticks.generate
// y la posición de la línea del cursor, decidir el paso del nonio, su
// sentido (directo o inverso) y dónde va cada una de sus n + 1 marcas.
// El dibujo lo hace cursor.js; este archivo solo calcula, para poder
// probarse en verify.html y en Node.js (prueba 13).
//
// Construcción en el espacio de valores. Sea x_c la lectura en la
// línea, x_m la marca de paso δ inmediata inferior y f la fracción, de
// modo que x_c = x_m + f·δ con 0 <= f < 1.
//   Directo: la marca k (k = 0 … n) va en x_c + k·δ·(n − 1)/n y
//     coincide con x_m + k·δ exactamente cuando f = k/n.
//   Inverso: la marca k va en x_c − k·δ·(n + 1)/n y coincide con
//     x_m − k·δ cuando f = k/n.
// "Directo" significa hacia valores crecientes, también en las escalas
// decrecientes (CI, CIF, LL01–LL03).

var Nonio = (function () {
  'use strict';

  var N = 10;          // divisiones del nonio
  var SV = 20;         // separación mínima del nonio, en px (s_v)
  var LIMITE = 40;     // pasos de la escalera que se prueban como máximo
  var MENSAJE = 'Nonio no disponible aquí: cambia el paso de la escala';

  // Paso de las marcas en el valor x: el del bloque terminal que lo
  // contiene. null si ningún bloque generado lo contiene o si ese bloque
  // no tiene marcas interiores (cerca de 90° en S a densidad baja).
  function pasoEn(bloques, x) {
    for (var i = 0; i < bloques.length; i++) {
      var b = bloques[i];
      if (b.paso !== null && x >= b.a && x <= b.b) return b.paso;
    }
    return null;
  }

  // ¿Están en la lista todas las marcas x_m + j·δ, j = j0 … j1?
  function existen(claves, xm, delta, j0, j1) {
    for (var j = j0; j <= j1; j++) {
      var m = Util.decAdd(xm, Util.decMulInt(delta, j));
      if (!claves[Util.decKey(m.n, m.e)]) return false;
    }
    return true;
  }

  // Conjunto de las claves (n, e) de las marcas de gen. Se guarda en gen
  // la primera vez: armarlo con miles de marcas cuesta más de 1 ms, y la
  // prueba 13 usa la misma lista en miles de casos. Las listas de marcas
  // no cambian después de generarse.
  function clavesDe(gen) {
    if (!gen.claves) {
      var claves = {};
      gen.marcas.forEach(function (m) { claves[Util.decKey(m.n, m.e)] = true; });
      gen.claves = claves;
    }
    return gen.claves;
  }

  // Calcula el nonio. uLinea es la u propia de la escala en la línea
  // del cursor (en la reglilla ya va restado slideU); rhoEf es la
  // densidad efectiva en px por unidad de u.
  // Devuelve { disponible: true, sentido, paso, xm, f, marcas: [ { k, u } ] }
  // o { disponible: false, motivo }.
  function calcular(escala, gen, uLinea, rhoEf, opciones) {
    var op = Object.assign({ n: N, sv: SV }, opciones || {});
    var n = op.n;
    var dom = Scales.sortedDomain(escala);
    var xc = escala.uToVal(uLinea);
    if (!(xc >= dom[0] && xc <= dom[1])) return { disponible: false, motivo: 'fuera del dominio' };

    var paso = pasoEn(gen.bloques, xc);
    if (paso === null) return { disponible: false, motivo: MENSAJE };

    var claves = clavesDe(gen);

    var i = Util.ladderIndex(paso);
    for (var it = 0; it < LIMITE; it++, i++) {
      var delta = Util.ladderFromIndex(i);
      if (!Util.decDivides(paso, delta)) continue;                 // condición 1
      var df = Util.decToNumber(delta.n, delta.e);
      if (df > dom[1] - dom[0]) break;
      var xm = Util.decMulInt(delta, Math.floor(xc / df));
      // Corrige el redondeo de floor(xc/δ) con comparaciones exactas.
      if (Util.decToNumber(xm.n, xm.e) > xc) xm = Util.decSub(xm, delta);
      if (Util.decToNumber(xm.n, xm.e) + df <= xc) xm = Util.decAdd(xm, delta);
      var xmf = Util.decToNumber(xm.n, xm.e);
      // Condición 2: separación de dos múltiplos vecinos en la línea,
      // tomando el vecino que cae dentro del dominio.
      var vecino = Util.decAdd(xm, delta);
      if (Util.decToNumber(vecino.n, vecino.e) > dom[1]) vecino = Util.decSub(xm, delta);
      var sepPx = rhoEf * Math.abs(escala.valToUExact(vecino.n, vecino.e) - escala.valToUExact(xm.n, xm.e));
      if (!(sepPx >= op.sv)) continue;
      var f = (xc - xmf) / df;
      var sentido = null;
      if (existen(claves, xm, delta, 0, n)) sentido = 'directo';          // condición 3
      else if (existen(claves, xm, delta, -n, 0)) sentido = 'inverso';
      if (sentido === null) continue;
      var marcas = [];
      for (var k = 0; k <= n; k++) {
        var x = sentido === 'directo' ? xc + k * df * (n - 1) / n : xc - k * df * (n + 1) / n;
        // Con el sentido inverso, la última marca puede caer hasta un
        // paso fuera del dominio; entonces su u es NaN y no se dibuja.
        marcas.push({ k: k, u: escala.valToU(x) });
      }
      return { disponible: true, sentido: sentido, paso: delta, xm: xm, f: f, marcas: marcas };
    }
    return { disponible: false, motivo: MENSAJE };
  }

  return { calcular: calcular, N: N, SV: SV };
})();
