// scales.js — Las escalas de la regla y sus catálogos por modo y cara.
//
// Papel del archivo: definir cada escala (sección 5 de la especificación)
// como un objeto ScaleDef con su conversión entre valor x y posición
// normalizada u (0 en el índice izquierdo, 1 en el derecho), y decir qué
// escalas lleva cada cara en cada modo. No usa p5 ni el DOM, para poder
// probarse en verify.html y en Node.js.
//
// Las tres conversiones de cada escala:
//   valToU(x)          valor flotante -> u;
//   valToUExact(n, e)  decimal exacto n·10^e de una marca -> u, sin la
//                      pérdida de precisión de formar n·10^e (sección 5.3);
//   uToVal(u)          u -> valor.
// En S, ST y T el valor es un ángulo en grados.
//
// Hay 19 identificadores: C y D, A y B, CF y DF comparten fórmula pero
// son escalas distintas (región y borde de anclaje distintos).

var Scales = (function () {
  'use strict';

  var LOG10_PI = Math.log10(Math.PI);
  var GRAD = Math.PI / 180;   // radianes por grado

  function log10Exacto(n, e) { return Math.log10(n) + e; }

  // Constantes de C y D (sección 5.5). ρ° se coloca en 5.72958,
  // es decir 180/π dividido entre 10.
  var CONST_CD = [
    { label: 'π', at: Math.PI, note: 'π' },
    { label: 'e', at: Math.E, note: 'e' },
    { label: 'c', at: Math.sqrt(4 / Math.PI), note: '√(4/π)' },
    { label: 'C1', at: Math.sqrt(40 / Math.PI), note: '√(40/π)' },
    { label: 'ρ°', at: 18 / Math.PI, note: '180/π = 57.2958' }
  ];
  var CONST_AB = [
    { label: 'π', at: Math.PI, note: 'π' }
  ];

  // LL1 y LL01 cerca de 1 (sección 5.3). Con e < 0, la diferencia con 1
  // se forma restando enteros: x − 1 = (n − 10^−e)·10^e. Devuelve esa
  // diferencia como flotante, o null si e >= 0 (x entero: no hace falta).
  function diferenciaConUno(n, e) {
    if (e >= 0) return null;
    var p = Util.potencia10(-e);
    var m = n - p;
    if (!Number.isSafeInteger(m)) {
      throw new Error('Scales: resta fuera de rango seguro en (' + n + ', ' + e + ')');
    }
    return Util.decToNumber(m, e);
  }

  // Construye un ScaleDef con los campos de la sección 5.2.
  // Los campos que no se dan toman el valor común.
  function escala(def) {
    var s = {
      id: def.id,
      label: def.label || def.id,
      formula: def.formula,
      region: def.region,
      anchor: def.anchor,
      ink: def.ink || 'black',
      domain: def.domain,
      extU: def.extU || [0, 1],
      valToU: def.valToU,
      valToUExact: def.valToUExact || function (n, e) { return def.valToU(Util.decToNumber(n, e)); },
      uToVal: def.uToVal,
      readout: def.readout,
      complementLabels: !!def.complementLabels,
      constants: def.constants || [],
      forcedLabels: def.forcedLabels || null
    };
    return s;
  }

  var EXT_LARGA = [-0.05, 1.05];

  // Familias que comparten fórmula: C/D, A/B, CF/DF.
  function familiaC(id, region, anchor) {
    return escala({
      id: id, formula: 'x', region: region, anchor: anchor,
      domain: [1, 10], extU: EXT_LARGA,
      valToU: function (x) { return Math.log10(x); },
      valToUExact: function (n, e) { return log10Exacto(n, e); },
      uToVal: function (u) { return Math.pow(10, u); },
      readout: 'printed', constants: CONST_CD
    });
  }

  function familiaA(id, region, anchor) {
    return escala({
      id: id, formula: 'x²', region: region, anchor: anchor,
      domain: [1, 100], extU: EXT_LARGA,
      valToU: function (x) { return Math.log10(x) / 2; },
      valToUExact: function (n, e) { return log10Exacto(n, e) / 2; },
      uToVal: function (u) { return Math.pow(10, 2 * u); },
      readout: 'printed', constants: CONST_AB
    });
  }

  function familiaCF(id, region, anchor) {
    return escala({
      id: id, formula: 'πx', region: region, anchor: anchor,
      domain: [Math.PI, 10 * Math.PI], extU: EXT_LARGA,
      valToU: function (x) { return Math.log10(x / Math.PI); },
      valToUExact: function (n, e) { return log10Exacto(n, e) - LOG10_PI; },
      uToVal: function (u) { return Math.PI * Math.pow(10, u); },
      readout: 'printed'
    });
  }

  // Escalas log-log: x = exp(signo·10^(u − k)), k = 0, 1, 2.
  function familiaLL(id, signo, k, formula, region, anchor) {
    var f = Math.pow(10, k);      // 1, 10 o 100
    var uToVal = function (u) { return Math.exp(signo * Math.pow(10, u - k)); };
    return escala({
      id: id, formula: formula, region: region, anchor: anchor,
      domain: [uToVal(0), uToVal(1)],
      valToU: function (x) { return Math.log10(signo * f * Math.log(x)); },
      uToVal: uToVal,
      readout: 'absolute'
    });
  }

  var lista = [
    escala({
      id: 'K', formula: 'x³', region: 'upperStator', anchor: 'bottom',
      domain: [1, 1000],
      valToU: function (x) { return Math.log10(x) / 3; },
      valToUExact: function (n, e) { return log10Exacto(n, e) / 3; },
      uToVal: function (u) { return Math.pow(10, 3 * u); },
      readout: 'printed'
    }),
    familiaA('A', 'upperStator', 'bottom'),
    familiaA('B', 'slide', 'top'),
    escala({
      id: 'CI', formula: '1/x', region: 'slide', anchor: 'bottom', ink: 'red',
      domain: [10, 1], extU: EXT_LARGA,
      valToU: function (x) { return 1 - Math.log10(x); },
      valToUExact: function (n, e) { return 1 - log10Exacto(n, e); },
      uToVal: function (u) { return Math.pow(10, 1 - u); },
      readout: 'printed'
    }),
    familiaC('C', 'slide', 'bottom'),
    familiaC('D', 'lowerStator', 'top'),
    escala({
      id: 'L', formula: 'lg x', region: 'lowerStator', anchor: 'top',
      domain: [0, 1],
      valToU: function (x) { return x; },
      uToVal: function (u) { return u; },
      readout: 'absolute'
    }),
    familiaCF('CF', 'slide', 'top'),
    familiaCF('DF', 'upperStator', 'bottom'),
    escala({
      id: 'CIF', formula: '1/(πx)', region: 'slide', anchor: 'top', ink: 'red',
      domain: [10 / Math.PI, 1 / Math.PI], extU: EXT_LARGA,
      valToU: function (x) { return 1 - Math.log10(Math.PI * x); },
      valToUExact: function (n, e) { return 1 - (log10Exacto(n, e) + LOG10_PI); },
      uToVal: function (u) { return Math.pow(10, 1 - u) / Math.PI; },
      readout: 'printed'
    }),
    escala({
      id: 'S', formula: 'sen', region: 'slide', anchor: 'bottom',
      domain: [Math.asin(0.1) / GRAD, 90],
      valToU: function (t) { return Math.log10(10 * Math.sin(t * GRAD)); },
      uToVal: function (u) { return Math.asin(Math.pow(10, u - 1)) / GRAD; },
      readout: 'degrees', complementLabels: true,
      forcedLabels: [{ n: 90, e: 0 }]      // el extremo siempre lleva número
    }),
    escala({
      id: 'ST', formula: 'arc', region: 'slide', anchor: 'bottom',
      domain: [0.01 / GRAD, 0.1 / GRAD],
      valToU: function (t) { return Math.log10(100 * t * GRAD); },
      uToVal: function (u) { return Math.pow(10, u - 2) / GRAD; },
      readout: 'degrees'
    }),
    escala({
      id: 'T', formula: 'tan', region: 'slide', anchor: 'top',
      domain: [Math.atan(0.1) / GRAD, 45],
      valToU: function (t) { return Math.log10(10 * Math.tan(t * GRAD)); },
      uToVal: function (u) { return Math.atan(Math.pow(10, u - 1)) / GRAD; },
      readout: 'degrees', complementLabels: true
    }),
    familiaLL('LL1', 1, 2, 'e^0.01x', 'lowerStator', 'top'),
    familiaLL('LL2', 1, 1, 'e^0.1x', 'lowerStator', 'top'),
    familiaLL('LL3', 1, 0, 'eˣ', 'lowerStator', 'top'),
    familiaLL('LL01', -1, 2, 'e^−0.01x', 'upperStator', 'bottom'),
    familiaLL('LL02', -1, 1, 'e^−0.1x', 'upperStator', 'bottom'),
    familiaLL('LL03', -1, 0, 'e^−x', 'upperStator', 'bottom')
  ];

  var porId = {};
  lista.forEach(function (s) { porId[s.id] = s; });

  // Posición exacta en LL1 y LL01 (sección 5.3): la diferencia con 1 se
  // forma en enteros y el logaritmo se toma con log1p.
  porId.LL1.valToUExact = function (n, e) {
    var d = diferenciaConUno(n, e);            // x − 1
    if (d === null) return porId.LL1.valToU(Util.decToNumber(n, e));
    return Math.log10(100 * Math.log1p(d));
  };
  porId.LL01.valToUExact = function (n, e) {
    var d = diferenciaConUno(n, e);            // x − 1, negativo
    if (d === null) return porId.LL01.valToU(Util.decToNumber(n, e));
    return Math.log10(-100 * Math.log1p(d));
  };

  // Catálogos (sección 5.4): ids por región, de arriba hacia abajo.
  var CATALOGOS = {
    basic: {
      front: {
        upperStator: ['K', 'A'],
        slide: ['B', 'CI', 'C'],
        lowerStator: ['D', 'L']
      }
    },
    advanced: {
      front: {
        upperStator: ['LL02', 'LL03', 'DF'],
        slide: ['CF', 'CIF', 'CI', 'C'],
        lowerStator: ['D', 'LL3', 'LL2']
      },
      back: {
        upperStator: ['LL01', 'K', 'A'],
        slide: ['B', 'T', 'ST', 'S'],
        lowerStator: ['D', 'L', 'LL1']
      }
    }
  };

  function get(id) {
    var s = porId[id];
    if (!s) throw new Error('Scales.get: escala desconocida: ' + id);
    return s;
  }

  // Catálogo de una cara: { upperStator, slide, lowerStator } con ids.
  function catalog(mode, side) {
    var m = CATALOGOS[mode];
    if (!m) throw new Error('Scales.catalog: modo desconocido: ' + mode);
    var c = m[side];
    if (!c) throw new Error('Scales.catalog: cara desconocida en ' + mode + ': ' + side);
    return c;
  }

  // Ids de una cara en el orden de la regla, de arriba hacia abajo.
  function idsOf(mode, side) {
    var c = catalog(mode, side);
    return c.upperStator.concat(c.slide, c.lowerStator);
  }

  // Intervalo de valores ordenado [mín, máx], sin suponer el sentido.
  function sortedDomain(s) {
    return [Math.min(s.domain[0], s.domain[1]), Math.max(s.domain[0], s.domain[1])];
  }

  return {
    list: lista,
    ids: lista.map(function (s) { return s.id; }),
    get: get,
    catalog: catalog,
    idsOf: idsOf,
    sortedDomain: sortedDomain
  };
})();
