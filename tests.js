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
// Pruebas 1 a 6: matemática de escalas; reciben un catálogo.
// Pruebas 7 a 16: generador de marcas, cifras de lectura, nonio, estado
// en la dirección, ejercicio con análisis de error y contraste de los
// temas; reciben una
// variante, un objeto
// que vacío significa la corrida normal y que en los controles
// negativos cambia un argumento del generador o del texto.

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

  // ===============================================================
  // Generador de marcas (pruebas 7 a 11)
  // ===============================================================

  // Las tres densidades de las pruebas 8 a 10. La clásica va en mm,
  // con las letras de la sección 6 y el margen de 4 px a 5 px/mm.
  var DENSIDADES = [
    { nombre: 'clásica', rho: 250, s: 0.5, op: { altoLetra: [2.4, 1.8], margen: 0.8 } },
    { nombre: 'ρ = 1600', rho: 1600, s: 4, op: {} },
    { nombre: 'ρ = 160 000', rho: 160000, s: 4, op: {} }
  ];

  // Corridas de las 19 escalas en las tres densidades, sobre toda la
  // extensión. sMult multiplica la s con la que se genera (no la del
  // criterio); se usa en los controles negativos, que corren solo las
  // dos densidades bajas para no triplicar el tiempo. Se guardan para
  // no repetirlas entre las pruebas 8, 9 y 10.
  var corridas = {};
  function corrida(sMult) {
    var k = String(sMult);
    if (!corridas[k]) {
      corridas[k] = [];
      DENSIDADES.slice(0, sMult === 1 ? 3 : 2).forEach(function (dn) {
        Scales.ids.forEach(function (id) {
          var sc = Scales.get(id);
          var g = Ticks.generate(sc, sc.extU[0], sc.extU[1], dn.rho, dn.s * sMult, dn.op);
          corridas[k].push({ id: id, dn: dn, marcas: g.marcas });
        });
      });
    }
    return corridas[k];
  }

  // ---------------------------------------------------------------
  // 7. Clásica: C con rho = 250 mm y s = 0.5 mm reproduce la regla
  //    física: de 1 a 2 cada 0.01, de 2 a 4 cada 0.02, de 4 a 10 cada
  //    0.05, con rangos 0 enteros, 1 medios, 2 décimos, 3 medios
  //    décimos y 4 centésimos. La lista esperada se arma aquí en
  //    centésimos enteros, sin usar el generador.
  //    Decisión: compara valores y rangos; qué marcas llevan número
  //    se revisa en pantalla (paso 5).
  // ---------------------------------------------------------------
  function listaFisica() {
    var lista = [];
    for (var h = 100; h <= 1000; h++) {
      var paso = h < 200 ? 1 : (h < 400 ? 2 : 5);
      if (h % paso !== 0) continue;
      var rango = h % 100 === 0 ? 0 : h % 50 === 0 ? 1 : h % 10 === 0 ? 2 : h % 5 === 0 ? 3 : 4;
      lista.push({ clave: Util.decKey(h, -2), rango: rango });
    }
    return lista;
  }

  function prueba7(v) {
    var s = 0.5 * (v.sMult || 1);
    var g = Ticks.generate(Scales.get('C'), -0.05, 1.05, 250, s, DENSIDADES[0].op);
    var esperada = listaFisica();
    var obtenida = g.marcas.map(function (m) { return { clave: Util.decKey(m.n, m.e), rango: m.rango }; });
    var difs = [];
    var n = Math.max(esperada.length, obtenida.length);
    for (var i = 0; i < n && difs.length < 3; i++) {
      var a = esperada[i], b = obtenida[i];
      if (!a || !b || a.clave !== b.clave || a.rango !== b.rango) {
        difs.push('posición ' + i + ': esperada ' + (a ? a.clave + '/' + a.rango : '—') +
                  ', obtenida ' + (b ? b.clave + '/' + b.rango : '—'));
      }
    }
    return resultado(7, 'C clásica igual a la regla física', difs.length === 0,
      esperada.length + ' marcas con su rango',
      difs.length === 0 ? obtenida.length + ' marcas, todas iguales' : difs.join('; '),
      'igualdad exacta');
  }

  // ---------------------------------------------------------------
  // 8. Separación: ninguna pareja de marcas vecinas a menos de s.
  // 9. Cobertura: el hueco máximo entre vecinas es menor que 10·s.
  //    Las dos miden con la s del criterio, aunque el control
  //    negativo genere con otra.
  // ---------------------------------------------------------------
  function extremosDeHuecos(v) {
    var peorMin = { r: Infinity, donde: '' }, peorMax = { r: 0, donde: '' };
    corrida(v.sMult || 1).forEach(function (c) {
      var m = c.marcas;
      for (var i = 1; i < m.length; i++) {
        var r = c.dn.rho * Math.abs(m[i].u - m[i - 1].u) / c.dn.s;
        var donde = c.id + ', ' + c.dn.nombre + ', entre ' + Util.decToString(m[i - 1].n, m[i - 1].e) +
                    ' y ' + Util.decToString(m[i].n, m[i].e);
        if (r < peorMin.r) { peorMin.r = r; peorMin.donde = donde; }
        if (r > peorMax.r) { peorMax.r = r; peorMax.donde = donde; }
      }
    });
    return { min: peorMin, max: peorMax };
  }

  function prueba8(v) {
    var h = extremosDeHuecos(v);
    return resultado(8, 'Separación mínima', h.min.r >= 1 - 1e-12,
      'separación >= s en 19 escalas y 3 densidades',
      'mínima ' + fmt(h.min.r) + '·s (' + h.min.donde + ')', '>= 1·s');
  }

  function prueba9(v) {
    var h = extremosDeHuecos(v);
    return resultado(9, 'Cobertura', h.max.r < 10,
      'hueco < 10·s (el prototipo dio 8.3·s)',
      'máximo ' + fmt(h.max.r) + '·s (' + h.max.donde + ')', '< 10·s');
  }

  // ---------------------------------------------------------------
  // 10. Texto exacto: el número de cada marca dice exactamente su
  //     (n, e). En los rangos 0 y 1, leído de vuelta da la misma clave;
  //     en los demás es un solo dígito, el último de n. El complemento
  //     rojo de S y T se comprueba igual contra 90 − x.
  // ---------------------------------------------------------------
  function textoBien(t, d, rango) {
    if (rango <= 1) return Util.decKey(Util.decFromString(t).n, Util.decFromString(t).e) === Util.decKey(d.n, d.e);
    return t === String(Math.abs(Util.dec(d.n, d.e).n) % 10);
  }

  function prueba10(v) {
    var fallas = [], revisados = 0;
    corrida(1).forEach(function (c) {
      var sc = Scales.get(c.id);
      c.marcas.forEach(function (m) {
        if (m.numero === null) return;
        revisados++;
        var t = v.textoDesdeFlotante ? String(sc.uToVal(m.u)) : m.numero;
        var ok;
        try {
          ok = textoBien(t, m, m.rango);
          if (ok && m.complemento !== null) ok = textoBien(m.complemento, Util.decSub({ n: 90, e: 0 }, m), m.rango);
        } catch (err) { ok = false; }
        if (!ok && fallas.length < 3) fallas.push(c.id + ' (' + c.dn.nombre + '): "' + t + '" para (' + m.n + ', ' + m.e + ')');
      });
    });
    return resultado(10, 'Texto exacto', fallas.length === 0 && revisados > 0,
      'cada número dice exactamente su (n, e)',
      fallas.length === 0 ? revisados + ' números revisados, todos exactos' : fallas.join('; '),
      'igualdad exacta');
  }

  // ---------------------------------------------------------------
  // 11. Rango estable: en C con rho = 160 000 y s = 4, dos vistas que
  //     se traslapan dan, en el traslape, las mismas marcas con el
  //     mismo rango. El control negativo genera la segunda vista con
  //     otra densidad.
  // ---------------------------------------------------------------
  function prueba11(v) {
    var C = Scales.get('C');
    var rho2 = v.rho2 || 160000;
    var g1 = Ticks.generate(C, 0.20, 0.30, 160000, 4, { numeros: false });
    var g2 = Ticks.generate(C, 0.25, 0.40, rho2, 4, { numeros: false });
    function enTraslape(g) {
      var mapa = {};
      g.marcas.forEach(function (m) { if (m.u >= 0.25 && m.u <= 0.30) mapa[Util.decKey(m.n, m.e)] = m.rango; });
      return mapa;
    }
    var a = enTraslape(g1), b = enTraslape(g2);
    var ka = Object.keys(a), kb = Object.keys(b);
    var difs = 0;
    ka.forEach(function (k) { if (b[k] !== a[k]) difs++; });
    kb.forEach(function (k) { if (!(k in a)) difs++; });
    return resultado(11, 'Rango estable al cambiar la vista', difs === 0 && ka.length > 0,
      'mismas marcas y mismos rangos en el traslape',
      ka.length + ' marcas en el traslape; ' + difs + ' diferencias', '0 diferencias');
  }

  // ---------------------------------------------------------------
  // 12. Lectura digital: los dos ejemplos de la sección 12.1 dan
  //     "1.50" (D, x = 1.5, rho = 1600) y "90" (S, u = 1, rho = 1600).
  //     formatAt con q >= 0 no lanza excepción y redondea al múltiplo
  //     de 10^q (casos escritos a mano). El control negativo lee con
  //     diez veces la densidad.
  // ---------------------------------------------------------------
  function prueba12(v) {
    var rho = 1600 * (v.rhoMult || 1);
    var D = Scales.get('D'), S = Scales.get('S');
    var fallas = [], obtenidos = [];
    function caso(nombre, f, esperado) {
      var t;
      try { t = f(); } catch (err) { t = 'excepción: ' + err.message; }
      obtenidos.push(nombre + ' = "' + t + '"');
      if (t !== esperado) fallas.push(nombre + ': esperado "' + esperado + '", obtenido "' + t + '"');
    }
    caso('D en 1.5', function () { var u = D.valToU(1.5); return Util.formatAt(D.uToVal(u), Util.readoutStep(D, u, rho)); }, '1.50');
    caso('S en u = 1', function () { return Util.formatAt(S.uToVal(1), Util.readoutStep(S, 1, rho)); }, '90');
    caso('formatAt(1234.5, 2)', function () { return Util.formatAt(1234.5, 2); }, '1200');
    caso('formatAt(87.6, 1)', function () { return Util.formatAt(87.6, 1); }, '90');
    caso('formatAt(7.4, 0)', function () { return Util.formatAt(7.4, 0); }, '7');
    return resultado(12, 'Lectura digital', fallas.length === 0,
      '"1.50", "90", "1200", "90", "7"',
      fallas.length === 0 ? obtenidos.join('; ') : fallas.join('; '), 'igualdad exacta');
  }

  // ---------------------------------------------------------------
  // 13. Nonio (sección 9). En C, S y LL3, 1000 u al azar (con semilla)
  //     en [0.02, 0.98] por escala; marcas de Ticks.generate con
  //     rho = 16 000 y s = 4, generadas una vez por escala en toda su
  //     extensión y reusadas en los 1000 casos (y en el control);
  //     Nonio.calcular con rhoEf = 16 000. Se excluyen los casos no disponibles y los de
  //     f·n a menos de 0.1 de un medio entero: ahí la coincidencia se
  //     decide en el último píxel y la curvatura logarítmica puede
  //     escoger la marca vecina.
  //     La marca que coincide se mide en u, por una ruta distinta de la
  //     del nonio: la k cuya marca del nonio queda más cerca de la marca
  //     de la escala x_m + k·δ (directo) o x_m − k·δ (inverso), con su u
  //     de valToUExact. Debe ser round(f·n), con f = (x_c − x_m)/δ, en
  //     todos los casos, y debe haber casos de los dos sentidos.
  //     Además, sentido inverso en C clásica (rho = 250, s = 0.5) en
  //     1.97 y 1.99 con rhoEf = 2500, y en S en 89.9° con
  //     rho = rhoEf = 160 000 (a densidad menor no hay marcas ahí). La
  //     C clásica se genera en toda su extensión, como se ve en modo
  //     clásico: su nonio abarca 10·δ = 0.5 en valor (unos 0.15 en u) y
  //     la ventana u ± 0.05 dejaría fuera las marcas del sentido inverso.
  //     El control negativo calcula el nonio con n = 9 y lo compara con
  //     round(f·10).
  // ---------------------------------------------------------------
  var N_NONIO = 10;

  // Marcas de C, S y LL3 con rho = 16 000 y s = 4 en toda la extensión,
  // generadas una sola vez.
  var marcasNonio = {};
  function marcasDe(id) {
    if (!marcasNonio[id]) {
      var sc = Scales.get(id);
      marcasNonio[id] = Ticks.generate(sc, sc.extU[0], sc.extU[1], 16000, 4, { numeros: false });
    }
    return marcasNonio[id];
  }

  // k de la marca del nonio que queda más cerca de su marca de la escala.
  function marcaQueCoincide(sc, r) {
    var mejor = null, dist = Infinity;
    r.marcas.forEach(function (m) {
      if (isNaN(m.u)) return;
      var x = Util.decAdd(r.xm, Util.decMulInt(r.paso, r.sentido === 'directo' ? m.k : -m.k));
      var d = Math.abs(m.u - sc.valToUExact(x.n, x.e));
      if (d < dist) { dist = d; mejor = m.k; }
    });
    return mejor;
  }

  function prueba13(v) {
    var opNonio = v.nNonio ? { n: v.nNonio } : {};
    var fallas = [], resumen = [], sentidos = { directo: 0, inverso: 0 };
    ['C', 'S', 'LL3'].forEach(function (id, i) {
      var sc = Scales.get(id), rnd = azar(1300 + i), gen = marcasDe(id);
      var casos = 0, bien = 0, ejemplo = '';
      for (var t = 0; t < 1000; t++) {
        var u = 0.02 + 0.96 * rnd();
        var r = Nonio.calcular(sc, gen, u, 16000, opNonio);
        if (!r.disponible) continue;
        var df = Util.decToNumber(r.paso.n, r.paso.e);
        var f = (sc.uToVal(u) - Util.decToNumber(r.xm.n, r.xm.e)) / df;
        var fn = f * N_NONIO;
        if (Math.abs(fn - Math.floor(fn) - 0.5) < 0.1) continue;
        casos++;
        sentidos[r.sentido]++;
        var k = marcaQueCoincide(sc, r);
        if (k === Math.round(fn)) bien++;
        else if (!ejemplo) ejemplo = 'u = ' + fmt(u) + ': k = ' + k + ', round(f·n) = ' + Math.round(fn);
      }
      resumen.push(id + ': ' + bien + ' de ' + casos);
      if (casos === 0 || bien !== casos) fallas.push(id + ' ' + bien + ' de ' + casos + (ejemplo ? ' (' + ejemplo + ')' : ''));
    });
    if (sentidos.directo === 0 || sentidos.inverso === 0) fallas.push('faltan casos de un sentido');

    function sentidoEn(nombre, sc, x, rho, s, opGen, rhoEf, completa) {
      var u = sc.valToU(x);
      var gen = completa ? Ticks.generate(sc, sc.extU[0], sc.extU[1], rho, s, opGen)
                         : Ticks.generate(sc, u - 0.05, u + 0.05, rho, s, opGen);
      var r = Nonio.calcular(sc, gen, u, rhoEf, opNonio);
      var obtenido = r.disponible ? r.sentido : 'no disponible';
      resumen.push(nombre + ': ' + obtenido);
      if (obtenido !== 'inverso') fallas.push(nombre + ': ' + obtenido);
    }
    var C = Scales.get('C'), S = Scales.get('S');
    sentidoEn('C clásica en 1.97', C, 1.97, 250, 0.5, DENSIDADES[0].op, 2500, true);
    sentidoEn('C clásica en 1.99', C, 1.99, 250, 0.5, DENSIDADES[0].op, 2500, true);
    sentidoEn('S en 89.9°', S, 89.9, 160000, 4, { numeros: false }, 160000, false);

    return resultado(13, 'Nonio', fallas.length === 0,
      'k = round(f·n) en todos los casos de C, S y LL3, con los dos sentidos; inverso en C clásica (1.97, 1.99) y en S (89.9°)',
      resumen.join('; ') + '; directos ' + sentidos.directo + ', inversos ' + sentidos.inverso +
        (fallas.length ? '. Fallas: ' + fallas.join('; ') : ''),
      'igualdad exacta; se excluye f·n a menos de 0.1 de un medio entero');
  }

  // ---------------------------------------------------------------
  // 14. Estado en la dirección (sección 3). Partes:
  //     - fragmento completo: las 16 claves con valores válidos que
  //       normalize no cambia, distintos del inicial salvo cm=1 (el
  //       nonio encendido excluye el aumento); el estado leído es ese;
  //     - campos ausentes: toman su valor inicial;
  //     - valores inválidos, uno por fragmento: toman su valor inicial;
  //     - ida y vuelta: leer, serializar y volver a leer da lo mismo;
  //     - precisión: slideU = 0.123456789123 vuelve con error < 1e-9 y
  //       slideU = 1e-9 no vuelve como 0;
  //     - al voltear, vernierScaleId queda en la cara visible;
  //     - el estado inicial (abrir sin fragmento) es Exploración.
  //     El control negativo serializa con 6 decimales (v.decimales).
  // ---------------------------------------------------------------
  function prueba14(v) {
    var fallas = [];
    function iguales(a, b) {
      return State.CAMPOS.every(function (c) { return a[c.nombre] === b[c.nombre]; });
    }
    function distintos(a, b) {
      return State.CAMPOS.filter(function (c) { return a[c.nombre] !== b[c.nombre]; })
        .map(function (c) { return c.clave + '=' + a[c.nombre] + ' (esperado ' + b[c.nombre] + ')'; }).join(', ');
    }
    function idaYVuelta(s) { return State.fromFragment(State.toFragment(s, v.decimales)); }
    var inicial = State.initial();

    var completo = '#m=advanced&f=back&s=-0.3&c=0.77815&z=250&v=0.4&cm=1&n=1&ns=LL1&g=1&k=1' +
                   '&r=0&pf=0&pl=0&ex=2.37*4.81&th=dark';
    var esperado = { mode: 'advanced', side: 'back', slideU: -0.3, cursorU: 0.77815, zoom: 250,
                     viewCenterU: 0.4, cursorMag: 1, vernierOn: true, vernierScaleId: 'LL1', snapOn: true,
                     classicTicks: true, showReadout: false, panelFactor: false, panelLogLine: false,
                     exercise: '2.37*4.81', theme: 'dark' };
    var leido = State.fromFragment(completo);
    if (!iguales(leido, esperado)) fallas.push('completo: ' + distintos(leido, esperado));

    var ausentes = State.fromFragment('#s=0.25&th=yellow');
    var espA = Object.assign({}, inicial, { slideU: 0.25, theme: 'yellow' });
    if (!iguales(ausentes, espA)) fallas.push('ausentes: ' + distintos(ausentes, espA));

    ['s=2', 'z=0', 'cm=3', 'm=x', 'th=azul', 'ns=ZZ', 'ex=2*-1', 's=1e-3'].forEach(function (f) {
      var r = State.fromFragment('#' + f);
      if (!iguales(r, inicial)) fallas.push('inválido ' + f + ': ' + distintos(r, inicial));
    });

    [leido, ausentes, State.normalize({ slideU: -1.05, cursorU: 1.06, zoom: 10000, viewCenterU: 0.123456789 })]
      .forEach(function (s, i) {
        var r = idaYVuelta(s);
        if (!iguales(r, s)) fallas.push('ida y vuelta ' + (i + 1) + ': ' + distintos(r, s));
      });

    var p1 = idaYVuelta(State.normalize({ slideU: 0.123456789123 })).slideU;
    var p2 = idaYVuelta(State.normalize({ slideU: 1e-9 })).slideU;
    if (!(Math.abs(p1 - 0.123456789123) < 1e-9)) fallas.push('precisión: 0.123456789123 volvió como ' + p1);
    if (p2 === 0) fallas.push('precisión: 1e-9 volvió como 0');

    var volteado = State.voltear(leido);
    if (Scales.idsOf(volteado.mode, volteado.side).indexOf(volteado.vernierScaleId) < 0) {
      fallas.push('volteo: ' + volteado.vernierScaleId + ' no está en la cara ' + volteado.side);
    }
    if (!iguales(State.configurar(inicial, 'exploracion'), inicial)) fallas.push('el estado inicial no es Exploración');

    return resultado(14, 'Estado en la dirección', fallas.length === 0,
      'completo, ausentes, 8 inválidos, 3 idas y vueltas, precisión 1e-9, volteo y Exploración correctos',
      fallas.length === 0 ? 'todo correcto; 0.123456789123 volvió como ' + p1 + ', 1e-9 como ' + p2 : fallas.join('; '),
      'igualdad exacta; precisión < 1e-9');
  }

  // ---------------------------------------------------------------
  // 15. Ejercicio con análisis de error (sección 12.4, Panels.ejercicio).
  //     - 1000 casos al azar (con semilla) de cada operación, con a, b y
  //       v en [0.01, 1000] (uniformes en log), slideU en [−1.05, 1.05]
  //       y cursorU en [−0.06, 1.06]: el producto de los factores (en
  //       la división, el de la reglilla divide) es 1 + ε_total con
  //       error relativo < 1e-12; y, para que no cuadre solo por
  //       construcción, en los casos con |δ_total| < 0.4 δ_total
  //       coincide con log10 de v/(a·b) (o v/(a/b)) llevado a
  //       (−0.5, 0.5] aquí, por otra ruta, con error < 1e-12;
  //     - 100 casos de cada operación con ajustes exactos (con el índice
  //       que deja la lectura dentro de la escala) y v exacto: los tres
  //       |ε| < 1e-12;
  //     - caso de la década: 3 × 3.33 = 9.99 con ajustes que dan 10.02
  //       en D, con cada índice, y v = 10.02: cuadra, cada |ε| < 0.005
  //       (el único error real es el del cursor, 3.34 contra 3.33) y el
  //       punto decimal es correcto;
  //     - 2.37 × 4.81 con el índice derecho leído como 114: punto
  //       incorrecto; leído como 11.4: correcto.
  //     El control negativo quita el paso a la década (v.sinReducir):
  //     con el índice derecho, ε reglilla sale −0.9 y el caso falla.
  // ---------------------------------------------------------------
  function prueba15(v) {
    var op = { sinReducir: !!v.sinReducir }, fallas = [], peor = peorCaso(), peorDir = peorCaso(), nDir = 0;
    var L = Math.log10, rnd = azar(15);
    function producto(d) {
      var e = {}; d.errores.forEach(function (r) { e[r.id] = r.eps; });
      return d.oper === '*' ? (1 + e.reglilla) * (1 + e.cursor) * (1 + e.lectura)
                            : (1 + e.cursor) * (1 + e.lectura) / (1 + e.reglilla);
    }
    function entre(lo, hi) { return lo + (hi - lo) * rnd(); }
    ['*', '/'].forEach(function (oper) {
      for (var i = 0; i < 1000; i++) {
        var a = Math.pow(10, entre(-2, 3)), b = Math.pow(10, entre(-2, 3)), x = Math.pow(10, entre(-2, 3));
        var d = Panels.ejercicio(a, b, oper, entre(-1.05, 1.05), entre(-0.06, 1.06), x, op);
        peor.ver(errRel(producto(d), 1 + d.total.eps), oper + ' a=' + fmt(a) + ' b=' + fmt(b) + ' v=' + fmt(x));
        if (Math.abs(d.total.delta) < 0.4) {
          var directo = L(x / (oper === '*' ? a * b : a / b));
          directo -= Math.round(directo);
          nDir++;
          peorDir.ver(Math.abs(d.total.delta - directo), oper + ' a=' + fmt(a) + ' b=' + fmt(b) + ' v=' + fmt(x));
        }
      }
    });
    if (!(peor.err < TOL)) fallas.push('producto contra 1 + ε_total: ' + fmt(peor.err) + ' en ' + peor.donde);
    if (!(peorDir.err < TOL)) fallas.push('δ_total contra el cálculo directo: ' + fmt(peorDir.err) + ' en ' + peorDir.donde);

    var peorExacto = peorCaso();
    ['*', '/'].forEach(function (oper) {
      for (var i = 0; i < 100; i++) {
        var a = Math.pow(10, entre(-2, 3)), b = Math.pow(10, entre(-2, 3)), s, c;
        var ma = L(a) - Math.floor(L(a)), mb = L(b) - Math.floor(L(b));
        if (oper === '*') { s = ma; c = s + mb; if (c > 1) { s -= 1; c -= 1; } }
        else { c = ma; s = c - mb; }
        var d = Panels.ejercicio(a, b, oper, s, c, oper === '*' ? a * b : a / b, op);
        d.errores.forEach(function (r) { peorExacto.ver(Math.abs(r.eps), oper + ' ' + r.id + ' a=' + fmt(a) + ' b=' + fmt(b)); });
      }
    });
    if (!(peorExacto.err < TOL)) fallas.push('ajustes exactos: |ε| = ' + fmt(peorExacto.err) + ' en ' + peorExacto.donde);

    [['izquierdo', L(3), L(10.02)], ['derecho', L(0.3), L(1.002)]].forEach(function (c) {
      var d = Panels.ejercicio(3, 3.33, '*', c[1], c[2], 10.02, op);
      var e = errRel(producto(d), 1 + d.total.eps);
      var grandes = d.errores.filter(function (r) { return !(Math.abs(r.eps) < 0.005); })
        .map(function (r) { return r.id + ' ε = ' + fmt(r.eps); });
      if (!(e < TOL)) fallas.push('década, índice ' + c[0] + ': no cuadra (' + fmt(e) + ')');
      if (grandes.length) fallas.push('década, índice ' + c[0] + ': ' + grandes.join(', '));
      if (!d.puntoCorrecto) fallas.push('década, índice ' + c[0] + ': punto decimal juzgado incorrecto');
    });

    var d114 = Panels.ejercicio(2.37, 4.81, '*', L(0.237), L(1.14), 114, op);
    var d11 = Panels.ejercicio(2.37, 4.81, '*', L(0.237), L(1.14), 11.4, op);
    if (d114.puntoCorrecto) fallas.push('114: punto decimal juzgado correcto');
    if (!d11.puntoCorrecto) fallas.push('11.4: punto decimal juzgado incorrecto');

    return resultado(15, 'Ejercicio con análisis de error', fallas.length === 0,
      'producto = 1 + ε_total (< 1e-12) en 2000 casos; δ_total = cálculo directo (< 1e-12) con |δ_total| < 0.4; ε < 1e-12 con ajustes exactos; década 9.99/10.02 cuadra con punto correcto; 114 incorrecto',
      fallas.length === 0 ? 'peor producto ' + fmt(peor.err) + '; peor δ_total contra directo ' + fmt(peorDir.err) +
                            ' en ' + nDir + ' casos; peor ε exacto ' + fmt(peorExacto.err) + '; década y 114 correctos'
                          : fallas.join('; '), '1e-12 relativo; 0.005 por error en la década');
  }

  // ---------------------------------------------------------------
  // 16. Contraste de los temas (fórmula de WCAG 2, Util.contraste). En
  //     cada tema de Layout.TEMAS (o v.temas en el control):
  //     - tinta negra y tinta roja contra cuerpo, reglilla y sus
  //       versiones bajo el cristal (mezcla con el tinte y su alfa):
  //       al menos 4.5;
  //     - línea del cursor contra cuerpo y reglilla bajo el cristal: 3;
  //     - rótulos de la recta (color del cuerpo) contra sus barras: 4.5;
  //     - página HTML: tinta contra el fondo (barra de controles),
  //       tinta y roja contra el cuerpo (paneles, botones, campos; el
  //       botón marcado invierte tinta y cuerpo): 4.5.
  //     El control negativo vuelve la roja oscura a #F87171, que da
  //     4.08 sobre la reglilla bajo el cristal.
  // ---------------------------------------------------------------
  function prueba16(v) {
    var temas = v.temas || Layout.TEMAS, fallas = [], minimo = Infinity, dondeMin = '', n = 0;
    function par(tema, nombre, a, b, umbral) {
      var c = Util.contraste(a, b);
      n++;
      if (c / umbral < minimo) { minimo = c / umbral; dondeMin = tema + ' ' + nombre + ' ' + c.toFixed(2); }
      if (!(c >= umbral)) fallas.push(tema + ' ' + nombre + ': ' + c.toFixed(2) + ' < ' + umbral);
    }
    Object.keys(temas).forEach(function (k) {
      var t = temas[k], tinte = t.tinte;
      var fondos = { cuerpo: t.cuerpo, reglilla: t.reglilla,
                     'cuerpo bajo el cristal': Util.mezclar(t.cuerpo, tinte[0], tinte[1]),
                     'reglilla bajo el cristal': Util.mezclar(t.reglilla, tinte[0], tinte[1]) };
      Object.keys(fondos).forEach(function (f) {
        par(k, 'tinta negra / ' + f, t.tintaNegra, fondos[f], 4.5);
        par(k, 'tinta roja / ' + f, t.tintaRoja, fondos[f], 4.5);
        if (/cristal/.test(f)) par(k, 'línea del cursor / ' + f, t.lineaCursor, fondos[f], 3);
      });
      ['rectaF', 'rectaC', 'rectaD'].forEach(function (b) { par(k, 'rótulo / ' + b, t.cuerpo, t[b], 4.5); });
      par(k, 'HTML tinta / fondo', t.tintaNegra, t.fondo, 4.5);
      par(k, 'HTML tinta / cuerpo', t.tintaNegra, t.cuerpo, 4.5);
      par(k, 'HTML roja / cuerpo', t.tintaRoja, t.cuerpo, 4.5);
    });
    return resultado(16, 'Contraste de los temas', fallas.length === 0,
      'tinta y texto >= 4.5, línea del cursor >= 3, también bajo el cristal',
      fallas.length === 0 ? n + ' pares; el más justo: ' + dondeMin : fallas.join('; '), 'umbral de WCAG 2');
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
      cat: function () { var D = Scales.get('D'); return catalogoCon('D', { uToVal: function (u) { return D.uToVal(u) * (1 + 1e-11); } }); } },
    { prueba: prueba7, defecto: 'C clásica generada con s = 0.4 mm',
      cat: function () { return { sMult: 0.8 }; } },
    { prueba: prueba8, defecto: 'marcas generadas con s/2, medidas contra s',
      cat: function () { return { sMult: 0.5 }; } },
    { prueba: prueba9, defecto: 'marcas generadas con 2·s, medidas contra s',
      cat: function () { return { sMult: 2 }; } },
    { prueba: prueba10, defecto: 'texto escrito desde el flotante uToVal(u)',
      cat: function () { return { textoDesdeFlotante: true }; } },
    { prueba: prueba11, defecto: 'segunda vista generada con rho = 80 000',
      cat: function () { return { rho2: 80000 }; } },
    { prueba: prueba12, defecto: 'lectura con rho = 16 000 en lugar de 1600',
      cat: function () { return { rhoMult: 10 }; } },
    { prueba: prueba13, defecto: 'nonio con n = 9, comparado con round(f·10)',
      cat: function () { return { nNonio: 9 }; } },
    { prueba: prueba14, defecto: 'toFragment con 6 decimales',
      cat: function () { return { decimales: 6 }; } },
    { prueba: prueba15, defecto: 'δ sin llevar a (−0.5, 0.5]',
      cat: function () { return { sinReducir: true }; } },
    { prueba: prueba16, defecto: 'roja del tema oscuro vuelta a #F87171',
      cat: function () {
        var t = Object.assign({}, Layout.TEMAS);
        t.dark = Object.assign({}, t.dark, { tintaRoja: '#F87171' });
        return { temas: t };
      } }
  ];

  // Corre todo. aprobado es verdadero si todas las pruebas pasan y
  // todos los controles negativos fallan.
  function runAll() {
    var catalogo = { get: Scales.get };
    var pruebas = [prueba1, prueba2, prueba3, prueba4, prueba5, prueba6,
                   prueba7, prueba8, prueba9, prueba10, prueba11, prueba12, prueba13, prueba14, prueba15, prueba16].map(function (f, i) {
      try { return f(i < 6 ? catalogo : {}); }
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
