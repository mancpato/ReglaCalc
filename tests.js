// tests.js — Pruebas numéricas de la sección 13 de la especificación.
//
// Papel del archivo: definir las pruebas y correrlas. No dibuja ni
// imprime: devuelve resultados que muestran sus dos cargadores,
// verify.html (navegador) y verify-node.js (terminal, módulo vm de
// Node.js). Por eso no usa p5, el DOM ni require.
//
// Cada prueba recibe un catálogo de escalas (un objeto con get(id)) y
// devuelve { id, nombre, pasa, esperado, obtenido, tolerancia }.
// Recibir el catálogo como argumento permite correr la misma prueba
// sobre una copia con un defecto sembrado: ese es su control negativo,
// y debe fallar. Si no falla, la prueba no distingue nada.
//
// En este paso: pruebas 1 a 6 (matemática de escalas).

var Tests = (function () {
  'use strict';

  var GRAD = Math.PI / 180;
  var TOL = 1e-12;

  // Generador pseudoaleatorio con semilla (mulberry32), para que cada
  // corrida use los mismos valores.
  function azar(semilla) {
    var a = semilla >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function errRel(obtenido, esperado) {
    if (esperado === 0) return Math.abs(obtenido);
    return Math.abs(obtenido - esperado) / Math.abs(esperado);
  }

  function fmt(x) { return (typeof x === 'number') ? x.toPrecision(6) : String(x); }

  // Lleva el registro del peor caso de una prueba.
  function peorCaso() {
    var p = { err: -1, donde: '' };
    p.ver = function (err, donde) {
      if (isNaN(err)) err = Infinity;                 // NaN cuenta como el peor
      if (err > p.err) { p.err = err; p.donde = donde; }
    };
    return p;
  }

  function resultado(id, nombre, pasa, esperado, obtenido, tolerancia) {
    return { id: id, nombre: nombre, pasa: pasa, esperado: esperado, obtenido: obtenido, tolerancia: tolerancia };
  }

  // Malla de k valores uniformes en el intervalo de valores ordenado,
  // con los dos extremos incluidos.
  function mallaValores(s, k) {
    var d = Scales.sortedDomain(s);
    var xs = [];
    for (var i = 0; i < k; i++) xs.push(i === k - 1 ? d[1] : d[0] + (d[1] - d[0]) * i / (k - 1));
    return xs;
  }

  function mallaU(k) {
    var us = [];
    for (var i = 0; i < k; i++) us.push(i / (k - 1));
    return us;
  }

  // ---------------------------------------------------------------
  // 1. Ida y vuelta: uToVal(valToU(x)) = x, error relativo < 1e-12,
  //    1000 valores por escala con los extremos del dominio.
  // ---------------------------------------------------------------
  function prueba1(cat) {
    var p = peorCaso();
    Scales.ids.forEach(function (id) {
      var s = cat.get(id);
      mallaValores(s, 1000).forEach(function (x) {
        p.ver(errRel(s.uToVal(s.valToU(x)), x), id + ' en x = ' + fmt(x));
      });
    });
    return resultado(1, 'Ida y vuelta', p.err < TOL,
      'error relativo 0', fmt(p.err) + ' (' + p.donde + ')', '< 1e-12');
  }

  // ---------------------------------------------------------------
  // 2. Monotonía: u(x) estrictamente monótona y |du/dx| monótona,
  //    en una malla de 10 000 valores. |du/dx| se aproxima con
  //    cocientes de diferencias en la malla; se tolera un retroceso
  //    relativo de 1e-9 por el redondeo de las diferencias.
  // ---------------------------------------------------------------
  function prueba2(cat) {
    var fallas = [];
    var peorRetroceso = 0;
    Scales.ids.forEach(function (id) {
      var s = cat.get(id);
      var xs = mallaValores(s, 10000);
      var us = xs.map(function (x) { return s.valToU(x); });
      var signo = Math.sign(us[1] - us[0]);
      var derivadas = [];
      for (var i = 0; i + 1 < us.length; i++) {
        var du = us[i + 1] - us[i];
        if (Math.sign(du) !== signo || du === 0) { fallas.push(id + ': u no es estrictamente monótona en x = ' + fmt(xs[i])); return; }
        derivadas.push(Math.abs(du) / (xs[i + 1] - xs[i]));
      }
      // Sentido de |du/dx|: el de sus extremos.
      var crece = derivadas[derivadas.length - 1] >= derivadas[0];
      for (var j = 0; j + 1 < derivadas.length; j++) {
        var a = derivadas[j], b = derivadas[j + 1];
        var retroceso = crece ? (a - b) / a : (b - a) / a;
        if (retroceso > peorRetroceso) peorRetroceso = retroceso;
        if (retroceso > 1e-9) { fallas.push(id + ': |du/dx| cambia de sentido en x = ' + fmt(xs[j + 1])); return; }
      }
    });
    return resultado(2, 'Monotonía', fallas.length === 0,
      'u y |du/dx| monótonas en las 19 escalas',
      fallas.length === 0 ? 'peor retroceso relativo ' + fmt(peorRetroceso) : fallas.join('; '),
      'retroceso de |du/dx| <= 1e-9');
  }

  // ---------------------------------------------------------------
  // 3. Exactitud de valToUExact(n, e).
  //    En C, A, K, CF y CIF se compara con valToU(n·10^e) en marcas
  //    con hasta 7 dígitos. En LL1 y LL01 se compara con u calculada
  //    en Python con decimal a 50 dígitos (tabla de abajo).
  //    Error absoluto en u < 1e-12.
  // ---------------------------------------------------------------
  var REF_LL = {
    LL1: [
      ['1.0101', 0.0021373607706779628486],
      ['1.01006', 0.00042258129187250200348],
      ['1.0100502', 0.0000014152901628134498815],
      ['1.011', 0.039014941641664562960],
      ['1.0125', 0.094209704572815055579],
      ['1.02', 0.29672281372304114422],
      ['1.0375', 0.56601269090921174809],
      ['1.05', 0.68833227943135754761],
      ['1.07', 0.83032331821952312113],
      ['1.0999', 0.97872483203158140748],
      ['1.1', 0.97913928885173540246],
      ['1.105', 0.99932777832800987894]
    ],
    LL01: [
      ['0.99', 0.0021805748794206903801],
      ['0.98999', 0.0026168421003541715198],
      ['0.9899999', 0.0021849396998500830883],
      ['0.985', 0.17936901037995475545],
      ['0.975', 0.40342610175854065903],
      ['0.95', 0.71006059316573310850],
      ['0.9375', 0.80981900957809992274],
      ['0.92', 0.92107027105664876362],
      ['0.9049', 0.99969953204911744218],
      ['0.905', 0.99921902426552277507]
    ]
  };

  function prueba3(cat) {
    var p = peorCaso();
    var r = azar(12345);
    ['C', 'A', 'K', 'CF', 'CIF'].forEach(function (id) {
      var s = cat.get(id);
      var d = Scales.sortedDomain(s);
      for (var i = 0; i < 2000; i++) {
        var digitos = 1 + Math.floor(r() * 7);              // 1 a 7 dígitos
        var x = d[0] + (d[1] - d[0]) * r();
        var e = Math.floor(Math.log10(x)) - digitos + 1;
        var n = Math.round(x / Math.pow(10, e));
        var u1 = s.valToUExact(n, e);
        var u2 = s.valToU(Util.decToNumber(n, e));
        p.ver(Math.abs(u1 - u2), id + ' en (' + n + ', ' + e + ')');
      }
    });
    ['LL1', 'LL01'].forEach(function (id) {
      var s = cat.get(id);
      REF_LL[id].forEach(function (fila) {
        var d = Util.decFromString(fila[0]);
        p.ver(Math.abs(s.valToUExact(d.n, d.e) - fila[1]), id + ' en ' + fila[0]);
      });
    });
    return resultado(3, 'Exactitud de valToUExact', p.err < TOL,
      'diferencia en u 0', fmt(p.err) + ' (' + p.donde + ')', '< 1e-12');
  }

  // ---------------------------------------------------------------
  // 4. Identidades en el estator, con la misma u en [0, 1]:
  //    se toma x = D(u), se forma f(x) y se pide a la otra escala su
  //    posición; debe ser u. Error absoluto en u < 1e-12.
  // ---------------------------------------------------------------
  function prueba4(cat) {
    var D = cat.get('D');
    var identidades = [
      ['A = D²', 'A', function (x) { return x * x; }],
      ['K = D³', 'K', function (x) { return x * x * x; }],
      ['DF = π·D', 'DF', function (x) { return Math.PI * x; }],
      ['LL3 = e^D', 'LL3', function (x) { return Math.exp(x); }],
      ['LL2 = e^(D/10)', 'LL2', function (x) { return Math.exp(x / 10); }],
      ['LL1 = e^(D/100)', 'LL1', function (x) { return Math.exp(x / 100); }],
      ['LL03 = e^(−D)', 'LL03', function (x) { return Math.exp(-x); }],
      ['LL02·LL2 = 1', 'LL02', function (x, u) { return 1 / cat.get('LL2').uToVal(u); }],
      ['LL01·LL1 = 1', 'LL01', function (x, u) { return 1 / cat.get('LL1').uToVal(u); }]
    ];
    var p = peorCaso();
    mallaU(1001).forEach(function (u) {
      var x = D.uToVal(u);
      identidades.forEach(function (it) {
        p.ver(Math.abs(cat.get(it[1]).valToU(it[2](x, u)) - u), it[0] + ' en u = ' + fmt(u));
      });
    });
    return resultado(4, 'Identidades en el estator', p.err < TOL,
      'diferencia en u 0', fmt(p.err) + ' (' + p.donde + ')', '< 1e-12');
  }

  // ---------------------------------------------------------------
  // 5. Identidades en la reglilla, con la misma u en [0, 1].
  //    Error relativo < 1e-12.
  // ---------------------------------------------------------------
  function prueba5(cat) {
    var C = cat.get('C');
    var identidades = [
      ['C·CI = 10', function (u, c) { return [c * cat.get('CI').uToVal(u), 10]; }],
      ['CF·CIF = 10', function (u) { return [cat.get('CF').uToVal(u) * cat.get('CIF').uToVal(u), 10]; }],
      ['sen(S) = C/10', function (u, c) { return [Math.sin(cat.get('S').uToVal(u) * GRAD), c / 10]; }],
      ['tan(T) = C/10', function (u, c) { return [Math.tan(cat.get('T').uToVal(u) * GRAD), c / 10]; }],
      ['θ_rad(ST) = C/100', function (u, c) { return [cat.get('ST').uToVal(u) * GRAD, c / 100]; }]
    ];
    var p = peorCaso();
    mallaU(1001).forEach(function (u) {
      var c = C.uToVal(u);
      identidades.forEach(function (it) {
        var par = it[1](u, c);
        p.ver(errRel(par[0], par[1]), it[0] + ' en u = ' + fmt(u));
      });
    });
    return resultado(5, 'Identidades en la reglilla', p.err < TOL,
      'error relativo 0', fmt(p.err) + ' (' + p.donde + ')', '< 1e-12');
  }

  // ---------------------------------------------------------------
  // 6. Operaciones con las posiciones de la regla.
  //    Multiplicar a·b: se lleva un índice de C sobre a en D
  //    (slideU = u_D(a), o u_D(a) − 1 con el índice derecho), la línea
  //    del cursor sobre b en C (cursorU = slideU + u_C(b)) y se lee D.
  //    Dividir a/b: cursorU = u_D(a), se pone b de C bajo la línea
  //    (slideU = cursorU − u_C(b)) y se lee D bajo el índice que cae
  //    en [0, 1]. La lectura se compara con la mantisa del resultado
  //    (el número llevado a [1, 10)), porque D da el número impreso.
  //    Error relativo < 1e-12.
  // ---------------------------------------------------------------
  function mantisa(y) {
    var m = y / Math.pow(10, Math.floor(Math.log10(y)));
    if (m >= 10) m /= 10;
    if (m < 1) m *= 10;
    return m;
  }

  function multiplicar(cat, a, b) {
    var C = cat.get('C'), D = cat.get('D');
    var slideU = D.valToU(a);
    if (slideU + C.valToU(b) > 1) slideU -= 1;        // índice derecho
    var cursorU = slideU + C.valToU(b);
    return { slideU: slideU, lectura: D.uToVal(cursorU) };
  }

  function dividir(cat, a, b) {
    var C = cat.get('C'), D = cat.get('D');
    var cursorU = D.valToU(a);
    var slideU = cursorU - C.valToU(b);
    var uIndice = slideU >= 0 ? slideU : slideU + 1;   // índice izquierdo o derecho
    return { slideU: slideU, lectura: D.uToVal(uIndice) };
  }

  function prueba6(cat) {
    var casos = [
      ['2 × 3 = 6', multiplicar(cat, 2, 3), 6],
      ['4 × 5 = 20', multiplicar(cat, 4, 5), 20],
      ['6 ÷ 3 = 2', dividir(cat, 6, 3), 2],
      ['7.5 ÷ 2.5 = 3', dividir(cat, 7.5, 2.5), 3]
    ];
    var r = azar(777);
    for (var i = 0; i < 500; i++) {
      var a = 1 + 9 * r(), b = 1 + 9 * r();
      casos.push(['par ' + fmt(a) + ' × ' + fmt(b), multiplicar(cat, a, b), a * b]);
      casos.push(['par ' + fmt(a) + ' ÷ ' + fmt(b), dividir(cat, a, b), a / b]);
    }
    var p = peorCaso();
    var negativos = 0;
    casos.forEach(function (c) {
      if (c[1].slideU < 0) negativos++;
      p.ver(errRel(c[1].lectura, mantisa(c[2])), c[0]);
    });
    var pasa = p.err < TOL && negativos > 0;
    return resultado(6, 'Operaciones', pasa,
      'error relativo 0; casos con slideU negativo > 0',
      fmt(p.err) + ' (' + p.donde + '); ' + negativos + ' de ' + casos.length + ' con slideU negativo',
      '< 1e-12');
  }

  // ---------------------------------------------------------------
  // Controles negativos: cada prueba corre sobre un catálogo con un
  // defecto sembrado y debe fallar.
  // ---------------------------------------------------------------
  function catalogoCon(id, cambios) {
    var copia = Object.assign({}, Scales.get(id), cambios);
    return { get: function (k) { return k === id ? copia : Scales.get(k); } };
  }

  var CONTROLES = [
    { prueba: prueba1, defecto: 'C.uToVal multiplicada por (1 + 1e-11)',
      cat: function () { var C = Scales.get('C'); return catalogoCon('C', { uToVal: function (u) { return C.uToVal(u) * (1 + 1e-11); } }); } },
    { prueba: prueba2, defecto: 'C.valToU con una ondulación de amplitud 1e-4',
      cat: function () { return catalogoCon('C', { valToU: function (x) { return Math.log10(x) + 1e-4 * Math.sin(20 * x); } }); } },
    { prueba: prueba3, defecto: 'LL1.valToUExact desplazada 1e-11 en u',
      cat: function () { var L = Scales.get('LL1'); return catalogoCon('LL1', { valToUExact: function (n, e) { return L.valToUExact(n, e) + 1e-11; } }); } },
    { prueba: prueba4, defecto: 'A.valToU desplazada 1e-11 en u',
      cat: function () { var A = Scales.get('A'); return catalogoCon('A', { valToU: function (x) { return A.valToU(x) + 1e-11; } }); } },
    { prueba: prueba5, defecto: 'CI.uToVal multiplicada por (1 + 1e-11)',
      cat: function () { var CI = Scales.get('CI'); return catalogoCon('CI', { uToVal: function (u) { return CI.uToVal(u) * (1 + 1e-11); } }); } },
    { prueba: prueba6, defecto: 'D.uToVal multiplicada por (1 + 1e-11)',
      cat: function () { var D = Scales.get('D'); return catalogoCon('D', { uToVal: function (u) { return D.uToVal(u) * (1 + 1e-11); } }); } }
  ];

  // Corre todo. aprobado es verdadero si todas las pruebas pasan y
  // todos los controles negativos fallan.
  function runAll() {
    var catalogo = { get: Scales.get };
    var pruebas = [prueba1, prueba2, prueba3, prueba4, prueba5, prueba6].map(function (f) {
      try { return f(catalogo); }
      catch (err) { return resultado('?', f.name, false, 'sin excepción', 'excepción: ' + err.message, '—'); }
    });
    var controles = CONTROLES.map(function (c) {
      var r;
      try { r = c.prueba(c.cat()); }
      catch (err) { r = { id: '?', pasa: false, obtenido: 'excepción: ' + err.message }; }
      return { id: r.id, defecto: c.defecto, falla: !r.pasa, obtenido: r.obtenido };
    });
    var aprobado = pruebas.every(function (r) { return r.pasa; }) &&
                   controles.every(function (c) { return c.falla; });
    return { pruebas: pruebas, controles: controles, aprobado: aprobado };
  }

  return { runAll: runAll };
})();
