// panels.js — Paneles de texto en HTML.
//
// Papel del archivo: escribir en el div #paneles lo que no se dibuja en
// el canvas. En este paso: la lectura digital (sección 12.1) y, si la
// página se abrió con ?medir, el tiempo de dibujo por cuadro. El panel
// de factor y el ejercicio llegan en el hito 5.
//
// La lectura de cada escala se toma en la línea del cursor: en un
// estator u = cursorU; en la reglilla u = cursorU − slideU. Las cifras
// las decide Util.readoutStep con la densidad efectiva de la vista
// (vista.rhoEf = rho · Z_c, sección 10).
//
// Cada fila de la tabla lleva el nombre, la lectura, la fórmula de la
// escala y la operación que hace la escala con la lectura de D (en el
// cuerpo) o de C (en la reglilla), escrita con los números leídos:
//   A    4.49    x²    A = D² = 2.12² = 4.49
// D y C muestran solo su lectura. En la cara B no hay fila de C; se
// usa la lectura que tendría su fila. La operación termina siempre en
// el número de la columna de lectura. Como D o C van redondeados a sus
// propias cifras, la cuenta hecha con ellos puede no dar exactamente
// ese número: entonces se escribe "≈" en lugar de "=". La flecha "→"
// marca que la columna es el número impreso y no el valor exacto
// (CI, CIF) o que de la cuenta se despeja el ángulo (S, T, ST).

var Panels = (function () {
  'use strict';

  var tabla = null;      // <table> de la lectura digital
  var filas = {};        // id de escala -> { tr, valor, operacion }
  var idsActuales = '';  // ids de la cara dibujada, para rehacer la tabla
  var medicion = null;   // <p> del tiempo de dibujo

  var GRAD = Math.PI / 180;

  function contenedor() { return document.getElementById('paneles'); }

  // Divide entre 10^k un decimal escrito, corriendo el punto, sin pasar
  // por flotante y sin perder los ceros del final: "2.10", 1 -> "0.210".
  function correr(t, k) {
    var signo = t.charAt(0) === '-' ? '-' : '';
    var s = signo ? t.slice(1) : t;
    var i = s.indexOf('.');
    var ent = i < 0 ? s : s.slice(0, i), frac = i < 0 ? '' : s.slice(i + 1);
    while (ent.length <= k) ent = '0' + ent;
    var nuevoEnt = ent.slice(0, ent.length - k).replace(/^0+(?=\d)/, '');
    return signo + nuevoEnt + '.' + ent.slice(ent.length - k) + frac;
  }

  // Operación de cada escala. R es el nombre de la referencia (D o C) y
  // r el texto de su lectura. rel(R) y sus(r) dan segmentos: textos o
  // { sup: texto } para un exponente. valor(x) da, a partir del número
  // x de la referencia, lo que debe marcar la columna (el número impreso
  // en CI y CIF; grados en S, T y ST). tipo: 'igual', 'impreso' o
  // 'angulo', que decide cómo se une la cuenta con la lectura.
  function op(rel, sus, valor, tipo) { return { rel: rel, sus: sus, valor: valor, tipo: tipo || 'igual' }; }
  function cuadrado(id) {
    return op(function (R) { return [id + ' = ' + R + '²']; }, function (r) { return [r + '²']; },
              function (x) { return x * x; });
  }
  function pi(id) {
    return op(function (R) { return [id + ' = π·' + R]; }, function (r) { return ['π·' + r]; },
              function (x) { return Math.PI * x; });
  }
  // LL: x = e^(signo·R/10^k).
  function ll(id, signo, k) {
    var s = signo < 0 ? '−' : '', div = k === 0 ? '' : '/' + Math.pow(10, k);
    return op(function (R) { return [id + ' = e', { sup: s + R + div }]; },
              function (r) { return ['e', { sup: s + correr(r, k) }]; },
              function (x) { return Math.exp(signo * x / Math.pow(10, k)); });
  }
  var OPERACIONES = {
    A: cuadrado('A'),
    B: cuadrado('B'),
    K: op(function (R) { return ['K = ' + R + '³']; }, function (r) { return [r + '³']; },
          function (x) { return x * x * x; }),
    L: op(function (R) { return ['L = lg ' + R]; }, function (r) { return ['lg ' + r]; },
          function (x) { return Math.log10(x); }),
    DF: pi('DF'),
    CF: pi('CF'),
    CI: op(function (R) { return ['CI = 1/' + R]; }, function (r) { return ['1/' + r]; },
           function (x) { return 10 / x; }, 'impreso'),
    CIF: op(function (R) { return ['CIF = 1/(π·' + R + ')']; }, function (r) { return ['1/(π·' + r + ')']; },
            function (x) { return 10 / (Math.PI * x); }, 'impreso'),
    S: op(function (R) { return ['sen θ = ' + R + '/10']; }, function (r) { return [correr(r, 1)]; },
          function (x) { return Math.asin(x / 10) / GRAD; }, 'angulo'),
    T: op(function (R) { return ['tan θ = ' + R + '/10']; }, function (r) { return [correr(r, 1)]; },
          function (x) { return Math.atan(x / 10) / GRAD; }, 'angulo'),
    ST: op(function (R) { return ['θ = ' + R + '/100 rad']; }, function (r) { return [correr(r, 2) + ' rad']; },
           function (x) { return x / 100 / GRAD; }, 'angulo'),
    LL1: ll('LL1', 1, 2),
    LL2: ll('LL2', 1, 1),
    LL3: ll('LL3', 1, 0),
    LL01: ll('LL01', -1, 2),
    LL02: ll('LL02', -1, 1),
    LL03: ll('LL03', -1, 0)
  };

  // Texto de la lectura de una escala en u, o '—' fuera de su extensión.
  // En S y T se agrega el complemento rojo 90° − θ con las mismas cifras.
  // q es el exponente de la última cifra (null fuera de la extensión).
  function lectura(sc, u, rhoEf) {
    var q = Util.readoutStep(sc, u, rhoEf);
    if (q === null) return { texto: '—', complemento: null, q: null };
    var x = sc.uToVal(u);
    var grados = sc.readout === 'degrees' ? '°' : '';
    var comp = sc.complementLabels ? Util.formatAt(90 - x, q) + grados : null;
    return { texto: Util.formatAt(x, q) + grados, complemento: comp, q: q };
  }

  // Operación de la fila de la escala id con el estado y la densidad
  // efectiva dados, o null para D y C o si alguna lectura es '—'.
  // Devuelve { ref, refTexto, valor, final, exacto, segmentos }: valor es
  // la cuenta hecha con la lectura de la referencia; final, el texto de
  // la columna de lectura; exacto, si esa cuenta redondeada a las cifras
  // de la columna da final (se escribe "=") o no ("≈").
  function operacion(id, estado, rhoEf) {
    var o = OPERACIONES[id];
    if (!o) return null;
    var sc = Scales.get(id);
    var enReglilla = Scales.catalog(estado.mode, estado.side).slide.indexOf(id) >= 0;
    var refId = enReglilla ? 'C' : 'D';
    var u = enReglilla ? estado.cursorU - estado.slideU : estado.cursorU;
    var l = lectura(sc, u, rhoEf), lr = lectura(Scales.get(refId), u, rhoEf);
    if (l.q === null || lr.q === null) return null;
    var valor = o.valor(Number(lr.texto));
    var grados = sc.readout === 'degrees' ? '°' : '';
    var exacto = Util.formatAt(valor, l.q) + grados === l.texto;
    var signo = exacto ? '=' : '≈';
    var seg = o.rel(refId).concat([' = '], o.sus(lr.texto));
    if (o.tipo === 'igual') seg.push(' ' + signo + ' ' + l.texto);
    else if (o.tipo === 'impreso') seg.push(' → ' + (exacto ? '' : '≈ ') + l.texto);
    else seg.push(' → θ ' + signo + ' ' + l.texto);
    return { ref: refId, refTexto: lr.texto, valor: valor, final: l.texto, exacto: exacto, segmentos: seg };
  }

  // Escribe segmentos (textos o { sup }) en un elemento.
  function escribir(el, segmentos) {
    el.textContent = '';
    segmentos.forEach(function (s) {
      if (typeof s === 'string') el.appendChild(document.createTextNode(s));
      else { var sup = document.createElement('sup'); sup.textContent = s.sup; el.appendChild(sup); }
    });
  }

  // Fórmula de una escala ("e^0.1x") como segmentos, con el exponente.
  function formula(sc) {
    var p = sc.formula.split('^');
    return p.length > 1 ? [p[0], { sup: p[1] }] : [p[0]];
  }

  // Rehace la tabla cuando cambia la cara o el modo.
  function armarTabla(ids, tm) {
    var c = contenedor();
    if (tabla) tabla.remove();
    tabla = document.createElement('table');
    tabla.className = 'lectura';
    filas = {};
    ids.forEach(function (id) {
      var sc = Scales.get(id);
      var tr = document.createElement('tr');
      var tdN = document.createElement('td'), tdV = document.createElement('td');
      var tdF = document.createElement('td'), tdO = document.createElement('td');
      tdN.className = 'nombre';
      tdV.className = 'valor';
      tdF.className = 'formula';
      tdO.className = 'operacion';
      tdN.textContent = sc.label;
      if (OPERACIONES[id]) escribir(tdF, formula(sc));
      [tdN, tdV, tdF, tdO].forEach(function (td) { tr.appendChild(td); });
      tabla.appendChild(tr);
      filas[id] = { tr: tr, valor: tdV, operacion: tdO };
    });
    c.insertBefore(tabla, c.firstChild);
    idsActuales = ids.join(',');
  }

  // Actualiza la lectura digital con el estado y la vista actuales.
  function actualizar(estado, vista, tm) {
    var ids = Scales.idsOf(estado.mode, estado.side);
    if (ids.join(',') !== idsActuales) armarTabla(ids, tm);
    tabla.style.display = estado.showReadout ? '' : 'none';
    if (!estado.showReadout) return;
    var rhoEf = vista.rhoEf;
    var cat = Scales.catalog(estado.mode, estado.side);
    ids.forEach(function (id) {
      var sc = Scales.get(id);
      var u = cat.slide.indexOf(id) >= 0 ? estado.cursorU - estado.slideU : estado.cursorU;
      var l = lectura(sc, u, rhoEf);
      var f = filas[id];
      f.tr.style.color = sc.ink === 'red' ? tm.tintaRoja : tm.tintaNegra;
      f.valor.textContent = l.texto;
      if (l.complemento !== null) {
        var span = document.createElement('span');
        span.style.color = tm.tintaRoja;
        span.textContent = '  ' + l.complemento;
        f.valor.appendChild(span);
      }
      var o = operacion(id, estado, rhoEf);
      escribir(f.operacion, o ? o.segmentos : []);
    });
  }

  // Muestra la mediana y el máximo de los tiempos de dibujo (ms).
  function mostrarMedicion(tiempos) {
    if (!medicion) {
      medicion = document.createElement('p');
      medicion.className = 'medicion';
      contenedor().appendChild(medicion);
    }
    var t = tiempos.slice().sort(function (a, b) { return a - b; });
    var mediana = t[Math.floor(t.length / 2)], maximo = t[t.length - 1];
    medicion.textContent = 'Tiempo de dibujo: mediana ' + mediana.toFixed(2) + ' ms, máximo ' +
      maximo.toFixed(2) + ' ms, en los últimos ' + t.length + ' cuadros.';
  }

  return { actualizar: actualizar, mostrarMedicion: mostrarMedicion, lectura: lectura,
           operacion: operacion, OPERACIONES: OPERACIONES };
})();
