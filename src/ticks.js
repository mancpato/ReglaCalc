// ticks.js — Generador de marcas de una escala (sección 7).
//
// Papel del archivo: dada una escala, el intervalo visible en u y la
// densidad, decidir qué marcas se dibujan, su rango (que fija su
// longitud) y cuáles llevan número. Es una función pura: no usa p5 ni
// el DOM, y no guarda estado entre llamadas.
//
//   Ticks.generate(escala, u0, u1, rho, s, opciones)
//     -> { marcas: [ { n, e, u, rango, texto, numero, complemento } ],
//          bloques: [ { a, b, paso } ] }
//
// Unidades: en modo normal rho va en px por unidad de u y s en px; en
// modo clásico rho = 250 (mm por unidad de u) y s = 0.5 (mm). Todas las
// longitudes de las opciones van en esas mismas unidades.
//
// Aritmética: todo valor (bordes de bloque, pasos, marcas) es un decimal
// exacto (n, e) de Util; la posición se obtiene solo con valToUExact.
// La única cantidad no exacta son los extremos del dominio que no son
// decimales cortos (por ejemplo 5.739° en S); con ellos solo se compara.

var Ticks = (function () {
  'use strict';

  var OPCIONES = {
    beta: 50,          // parámetro de bloques (7.2, condición a)
    r: 0.1,            // cociente de pasos (7.2, condición b)
    phi: 15,           // factor de rango (7.3)
    numeros: true,     // calcular qué marcas llevan número (7.4)
    altoLetra: [12, 9],// alto de letra: rangos 0 y 1, y rangos finos
    margen: 4,         // espacio libre a cada lado de un número
    rangoMaxNumero: Infinity, // solo llevan número las marcas de rango <= este
    anchoTexto: null   // function (texto, rango) -> ancho; null: estimado
  };

  var LIMITE_ITERACIONES = 200;

  // ---------------------------------------------------------------
  // Cotas del intervalo de valores
  // ---------------------------------------------------------------
  // Una cota es { f: flotante, d: decimal exacto o null }. Los bordes de
  // bloque son exactos; un extremo del dominio es exacto si es un
  // decimal de 15 cifras o menos (1, 10, 90, 1000…).
  function cotaDeFlotante(x) {
    var t = Number(x.toPrecision(15));
    if (t === x) {
      var str = t.toString();
      if (!/e/i.test(str)) return { f: x, d: Util.decFromString(str) };
    }
    return { f: x, d: null };
  }

  function cotaDeDec(d) {
    return { f: Util.decToNumber(d.n, d.e), d: d };
  }

  // Menor k con k·v >= cota.
  function primerMultiplo(v, cota) {
    if (cota.d) {
      var t = alinear(cota.d, v);
      var q = Math.floor(t.na / t.nb);
      if (q * t.nb < t.na) q += 1;
      return q;
    }
    var vf = Util.decToNumber(v.n, v.e);
    var k = Math.ceil(cota.f / vf);
    while (valorDe(v, k) < cota.f) k++;
    while (valorDe(v, k - 1) >= cota.f) k--;
    return k;
  }

  // Mayor k con k·v <= cota.
  function ultimoMultiplo(v, cota) {
    if (cota.d) {
      var t = alinear(cota.d, v);
      var q = Math.floor(t.na / t.nb);
      if (q * t.nb > t.na) q -= 1;
      return q;
    }
    var vf = Util.decToNumber(v.n, v.e);
    var k = Math.floor(cota.f / vf);
    while (valorDe(v, k) > cota.f) k--;
    while (valorDe(v, k + 1) <= cota.f) k++;
    return k;
  }

  function alinear(a, b) {
    var e = Math.min(a.e, b.e);
    var na = a.n * Util.potencia10(a.e - e);
    var nb = b.n * Util.potencia10(b.e - e);
    if (!Number.isSafeInteger(na) || !Number.isSafeInteger(nb)) {
      throw new Error('Ticks: entero fuera de rango seguro al alinear');
    }
    return { na: na, nb: nb };
  }

  function valorDe(v, k) { var m = Util.decMulInt(v, k); return Util.decToNumber(m.n, m.e); }

  // ---------------------------------------------------------------
  // Separación exacta y paso por extremo (7.1)
  // ---------------------------------------------------------------
  function uExacta(escala, d) { return escala.valToUExact(d.n, d.e); }

  function sep(escala, rho, x1, x2) {
    return rho * Math.abs(uExacta(escala, x2) - uExacta(escala, x1));
  }

  // Candidatos de un bloque de ancho sin recortar w: los valores de la
  // escalera 1-2-5 que dividen exactamente a w, del más grueso al más
  // fino. Se generan bajo demanda a partir del índice de w.
  function siguienteCandidato(w, actual) {
    var i = Util.ladderIndex(actual) - 1;
    for (;;) {
      var v = Util.ladderFromIndex(i);
      if (Util.decDivides(v, w)) return v;
      i -= 1;
    }
  }

  // ¿Cumple v en un extremo? Los dos primeros (izq) o los dos últimos
  // (der) múltiplos de v dentro de [lo, hi] deben estar separados al
  // menos s; si caben menos de dos, se da por cumplida.
  function cumple(escala, rho, s, v, lo, hi, lado) {
    var k0 = primerMultiplo(v, lo), k1 = ultimoMultiplo(v, hi);
    if (k1 - k0 < 1) return true;
    var a = lado === 'izq' ? k0 : k1 - 1;
    return sep(escala, rho, Util.decMulInt(v, a), Util.decMulInt(v, a + 1)) >= s;
  }

  // Paso por extremo: el candidato más fino que cumple, recorriendo de
  // grueso a fino y parando en el primero que no cumple. null significa
  // paso infinito (ni w cumple).
  function pasoExtremo(escala, rho, s, w, lo, hi, lado) {
    if (!cumple(escala, rho, s, w, lo, hi, lado)) return null;
    var mejor = w;
    for (var it = 0; it < LIMITE_ITERACIONES; it++) {
      var v = siguienteCandidato(w, mejor);
      if (!cumple(escala, rho, s, v, lo, hi, lado)) return mejor;
      mejor = v;
    }
    throw new Error('Ticks.pasoExtremo: sin convergencia en ' + escala.id);
  }

  // Mayor candidato de w menor que w: 1 -> 0.5, 5 -> 1, 2 -> 1.
  function anchoHijo(w) { return siguienteCandidato(w, w); }

  // ---------------------------------------------------------------
  // Rango (7.3)
  // ---------------------------------------------------------------
  function decada(d) {
    return d.e + String(Math.abs(d.n)).length - 1;
  }

  // Valor de referencia V(d) para la década d, dentro del dominio.
  // Se recorre la sucesión de rango de fino a grueso y se toma el
  // primero cuyos múltiplos quedan separados al menos phi·s en los dos
  // extremos del tramo (uno de ellos es el de menor densidad, porque
  // |du/dx| es monótona), o del que caben menos de dos múltiplos.
  function referencia(escala, rho, umbral, dmin, dmax, d) {
    var lo = mayor(cotaDeDec({ n: 1, e: d }), dmin);
    var hi = menor(cotaDeDec({ n: 1, e: d + 1 }), dmax);
    if (!(hi.f > lo.f)) return null;
    var i = 2 * (Math.floor(Math.log10(hi.f - lo.f)) - 8);
    for (var it = 0; it < LIMITE_ITERACIONES; it++, i++) {
      var V = Util.rangeFromIndex(i);
      if (cumple(escala, rho, umbral, V, lo, hi, 'izq') &&
          cumple(escala, rho, umbral, V, lo, hi, 'der')) return V;
    }
    throw new Error('Ticks.referencia: sin convergencia en ' + escala.id);
  }

  function mayor(a, b) { return a.f >= b.f ? a : b; }
  function menor(a, b) { return a.f <= b.f ? a : b; }

  // ---------------------------------------------------------------
  // Texto (7.4): completo en los rangos 0 y 1; en los demás, el último
  // dígito significativo. Siempre desde (n, e).
  // ---------------------------------------------------------------
  function texto(d, rango) {
    if (rango <= 1) return Util.decToString(d.n, d.e);
    return String(Math.abs(d.n) % 10);
  }

  function anchoEstimado(op) {
    return function (t, rango) {
      var alto = rango <= 1 ? op.altoLetra[0] : op.altoLetra[1];
      return t.length * 0.6 * alto;
    };
  }

  // ---------------------------------------------------------------
  // Generador
  // ---------------------------------------------------------------
  function generate(escala, u0, u1, rho, s, opciones) {
    var op = Object.assign({}, OPCIONES, opciones || {});
    var dom = Scales.sortedDomain(escala);
    var dmin = cotaDeFlotante(dom[0]), dmax = cotaDeFlotante(dom[1]);
    var uMin = Math.min(u0, u1), uMax = Math.max(u0, u1);

    // Bloques iniciales: múltiplos de Δ0, el menor valor de la escalera
    // mayor o igual que el ancho del dominio.
    var d0 = Util.ladderCeil(dom[1] - dom[0]);
    var pila = [];
    for (var k = primerMultiplo(d0, dmin) - 1; k <= ultimoMultiplo(d0, dmax); k++) {
      pila.push({ a: Util.decMulInt(d0, k), w: d0 });
    }

    var bloques = [];
    var marcas = [];
    var vistas = {};

    while (pila.length) {
      var b = pila.pop();
      var aD = b.a, bD = Util.decAdd(b.a, b.w);
      var lo = mayor(cotaDeDec(aD), dmin), hi = menor(cotaDeDec(bD), dmax);
      if (!(hi.f > lo.f)) continue;                        // fuera del dominio o de ancho nulo
      var ua = escala.valToU(lo.f), ub = escala.valToU(hi.f);
      if (Math.max(ua, ub) < uMin || Math.min(ua, ub) > uMax) continue;  // no visible

      var izq = pasoExtremo(escala, rho, s, b.w, lo, hi, 'izq');
      var der = pasoExtremo(escala, rho, s, b.w, lo, hi, 'der');
      var peor, mejor;
      if (izq === null || der === null) {
        peor = null;
        mejor = izq || der;
      } else if (Util.decCmp(izq, der) >= 0) { peor = izq; mejor = der; }
      else { peor = der; mejor = izq; }

      var partir;
      if (peor === null) partir = (mejor !== null);        // (b) con un extremo infinito
      else {
        var wf = Util.decToNumber(b.w.n, b.w.e);
        var pf = Util.decToNumber(peor.n, peor.e), mf = Util.decToNumber(mejor.n, mejor.e);
        // Condición (b) con <=: la sección 7.2 escribe "mejor < r·peor"
        // pero dice "un orden de magnitud o más". Con < estricto, LL03
        // deja un bloque sin partir cerca de 1e-4 y su hueco llega a
        // 15.8·s; con <= el hueco máximo es 8.3·s, la cifra del prototipo.
        partir = wf > op.beta * pf || mf <= op.r * pf;
      }

      if (partir) {
        var c = anchoHijo(b.w);
        var partes = Math.round(Util.decToNumber(b.w.n, b.w.e) / Util.decToNumber(c.n, c.e));
        for (var j = partes - 1; j >= 0; j--) {
          pila.push({ a: Util.decAdd(aD, Util.decMulInt(c, j)), w: c });
        }
        continue;
      }

      bloques.push({ a: lo.f, b: hi.f, paso: peor });
      if (peor === null) continue;
      var k0 = primerMultiplo(peor, lo), k1 = ultimoMultiplo(peor, hi);
      for (var q = k0; q <= k1; q++) {
        var x = Util.decMulInt(peor, q);
        var clave = x.n + 'e' + x.e;
        if (vistas[clave]) continue;
        vistas[clave] = true;
        marcas.push({ n: x.n, e: x.e, u: uExacta(escala, x) });
      }
    }

    marcas.sort(function (p, q) { return p.u - q.u; });
    asignarRangos(escala, rho, s, op, dmin, dmax, marcas);
    marcas.forEach(function (m) {
      m.texto = texto(m, m.rango);
      m.numero = null;
      m.complemento = null;
    });
    if (op.numeros) asignarNumeros(escala, rho, op, marcas);
    return { marcas: marcas, bloques: bloques };
  }

  function asignarRangos(escala, rho, s, op, dmin, dmax, marcas) {
    var cache = {};
    var umbral = op.phi * s;
    marcas.forEach(function (m) {
      if (m.n === 0) { m.rango = 0; return; }
      var d = decada(m);
      if (!(d in cache)) cache[d] = referencia(escala, rho, umbral, dmin, dmax, d);
      var V = cache[d];
      if (V === null) {                                     // tramo de un punto: década anterior
        d -= 1;
        if (!(d in cache)) cache[d] = referencia(escala, rho, umbral, dmin, dmax, d);
        V = cache[d];
      }
      var v = Util.characteristic(m);
      m.rango = Math.max(0, Util.rangeIndex(V) - Util.rangeIndex(v));
    });
  }

  // Números (7.4): constantes y forcedLabels primero; luego las marcas
  // por rango, de izquierda a derecha dentro de cada rango. Una marca
  // lleva número si su rango no pasa de rangoMaxNumero y su texto, más
  // el margen a cada lado, no se encima con un número ya colocado.
  // En S y T (complementLabels) el texto es el par: el número negro
  // centrado en la marca y, a su derecha, tras el margen, el rojo
  // 90° − θ, que es como lo dibuja render.js; el intervalo reservado va
  // del borde izquierdo del negro al borde derecho del rojo.
  function asignarNumeros(escala, rho, op, marcas) {
    var ancho = op.anchoTexto || anchoEstimado(op);
    var ocupados = [];                                       // [izq, der] ordenados por izq

    function libre(iz, de) {
      // búsqueda binaria del primer intervalo con izq > iz
      var lo = 0, hi = ocupados.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (ocupados[mid][0] <= iz) lo = mid + 1; else hi = mid; }
      if (lo > 0 && ocupados[lo - 1][1] > iz) return false;
      if (lo < ocupados.length && ocupados[lo][0] < de) return false;
      return true;
    }
    function ocupar(iz, de) {
      var lo = 0, hi = ocupados.length;
      while (lo < hi) { var mid = (lo + hi) >> 1; if (ocupados[mid][0] <= iz) lo = mid + 1; else hi = mid; }
      ocupados.splice(lo, 0, [iz, de]);
    }

    escala.constants.forEach(function (c) {
      var x = rho * escala.valToU(c.at), w = ancho(c.label, 0);
      ocupar(x - w / 2, x + w / 2);
    });
    var noventa = { n: 90, e: 0 };
    (escala.forcedLabels || []).forEach(function (f) {
      var x = rho * escala.valToUExact(f.n, f.e), w = ancho(Util.decToString(f.n, f.e), 0);
      var de = x + w / 2;
      if (escala.complementLabels) de += op.margen + ancho(texto(Util.decSub(noventa, f), 0), 0);
      ocupar(x - w / 2, de);
    });

    var orden = marcas.slice().sort(function (p, q) { return p.rango - q.rango || p.u - q.u; });
    orden.forEach(function (m) {
      if (m.rango > op.rangoMaxNumero) return;
      var x = rho * m.u, w = ancho(m.texto, m.rango), comp = null;
      var iz = x - w / 2, de = x + w / 2;
      if (escala.complementLabels) {
        var cd = Util.decSub(noventa, m);
        comp = texto(cd, m.rango);
        de += op.margen + ancho(comp, m.rango);
      }
      if (libre(iz - op.margen, de + op.margen)) {
        ocupar(iz, de);
        m.numero = m.texto;
        m.complemento = comp;
      }
    });
  }

  return { generate: generate, OPCIONES: OPCIONES };
})();
