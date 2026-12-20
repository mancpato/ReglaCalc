// panels.js — Paneles de texto en HTML.
//
// Papel del archivo: escribir en el div #paneles lo que no se dibuja en
// el canvas, en dos columnas: a la izquierda la lectura digital
// (sección 12.1); a la derecha el panel de factor (12.2), debajo el
// ejercicio con análisis de error (12.4) y, si la página se abrió con
// ?medir, el tiempo de dibujo por cuadro. Las instrucciones (Teclado y
// Ratón, de Panels.AYUDA) van en una ventana emergente, un <dialog>
// que abre la tecla H o el botón "?" (interaction.js). También calcula,
// sin p5, lo que dibuja la recta de logaritmos (12.3): Panels.recta da
// las barras y las marcas del eje, y Render.rectaLog las pinta. El
// cálculo del ejercicio (Panels.ejercicio) tampoco usa p5 ni el DOM:
// lo comprueba la prueba 15.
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
  var panelFactor = null; // <div> del panel de factor
  var panelEj = null;     // { div, campo, enunciado, resto, campoV, aviso, resultado } del ejercicio
  var ejResultado = null; // { exercise, datos } del último "Comparar"

  var GRAD = Math.PI / 180;

  function contenedor() { return document.getElementById('paneles'); }

  // Las dos columnas de #paneles: lectura y medio (factor y ejercicio).
  // Se crean una vez, en ese orden; lo de dentro se rehace. Si la de
  // lectura se oculta (display none), la otra queda a la izquierda.
  var cols = null;
  function columnas() {
    if (!cols) {
      cols = {};
      ['lectura', 'medio'].forEach(function (n) {
        var d = document.createElement('div');
        d.className = 'col col-' + n;
        contenedor().appendChild(d);
        cols[n] = d;
      });
    }
    return cols;
  }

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
    var c = columnas().lectura;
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
    c.appendChild(tabla);
    idsActuales = ids.join(',');
  }

  // Actualiza la lectura digital con el estado y la vista actuales.
  function actualizarLectura(estado, vista, tm) {
    var ids = Scales.idsOf(estado.mode, estado.side);
    if (ids.join(',') !== idsActuales) armarTabla(ids, tm);
    columnas().lectura.style.display = estado.showReadout ? '' : 'none';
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

  // ---------------------------------------------------------------
  // Ejercicio con análisis de error (12.4)
  // ---------------------------------------------------------------

  // Lleva x a (−0.5, 0.5] sumándole un entero: el logaritmo de una razón
  // referido a la década más cercana.
  function aDecada(x) { return x - Math.ceil(x - 0.5); }

  // Mantisa de 10^u: el número en [1, 10) que se lee en una escala C o D.
  function mantisaDeU(u) { return Math.pow(10, u - Math.floor(u)); }

  // Análisis de error de un ejercicio, sin p5 ni DOM.
  //   a, b > 0; op '*' o '/'; slideU y cursorU al presionar "Comparar";
  //   v > 0, lo que el alumno leyó.
  // Lecturas reales (12.4): m(F) = mantisa de 10^slideU, c' = mantisa de
  // 10^(cursorU − slideU) (C bajo la línea) y, en la división, d' =
  // mantisa de 10^cursorU (D bajo la línea).
  // Cada error se mide como δ = log10 de su razón de 12.4, llevado a la
  // década más cercana (−0.5, 0.5], y ε = expm1(δ·ln 10), que no pierde
  // cifras cuando ε es chico:
  //   a × b: δ_reglilla = slideU − log a; δ_cursor = (cursorU − slideU)
  //          − log b; δ_lectura = log v − cursorU (el resultado real
  //          está en D bajo la línea); δ_total = suma de los tres.
  //   a ÷ b: δ_cursor = cursorU − log a; δ_reglilla = (cursorU − slideU)
  //          − log b; δ_lectura = log v − slideU (el resultado real está
  //          bajo el índice); δ_total = δ_cursor + δ_lectura − δ_reglilla.
  // Así los factores se multiplican exactamente (en la división, el de
  // la reglilla divide) y dan 1 + ε_total, también cuando a·b y el
  // resultado real caen en décadas vecinas (9.99 y 10.02). δ_total es
  // log10 de v/(a·b) o v/(a/b) menos un entero k; el punto decimal de v
  // es correcto si k = 0.
  // op.sinReducir quita el paso a la década (control de la prueba 15).
  function ejercicio(a, b, oper, slideU, cursorU, v, op) {
    var red = (op && op.sinReducir) ? function (x) { return x; } : aDecada;
    var la = Math.log10(a), lb = Math.log10(b), lv = Math.log10(v), uC = cursorU - slideU;
    var dR, dC, dL, dT, lExacto;
    if (oper === '*') {
      dR = red(slideU - la); dC = red(uC - lb); dL = red(lv - cursorU);
      dT = dR + dC + dL; lExacto = la + lb;
    } else if (oper === '/') {
      dC = red(cursorU - la); dR = red(uC - lb); dL = red(lv - slideU);
      dT = dC + dL - dR; lExacto = la - lb;
    } else throw new Error('Panels.ejercicio: operación desconocida: ' + oper);
    function error(id, nombre, d) {
      var eps = Math.expm1(d * Math.LN10);
      return { id: id, nombre: nombre, delta: d, eps: eps, cifras: eps === 0 ? null : -Math.log10(Math.abs(eps)) };
    }
    var k = Math.round(lv - lExacto - dT);
    var lecturas = { mF: mantisaDeU(slideU), c: mantisaDeU(uC) };
    if (oper === '/') lecturas.d = mantisaDeU(cursorU);
    return {
      oper: oper, lecturas: lecturas,
      errores: [error('reglilla', 'ajuste de la reglilla', dR), error('cursor', 'ajuste del cursor', dC),
                error('lectura', 'lectura', dL)],
      total: error('total', 'total', dT),
      k: k, puntoCorrecto: k === 0
    };
  }

  // Lee un planteamiento escrito por el usuario ("2.37 × 4.81", "6÷3",
  // "2.37*4.81") y lo devuelve como lo guarda el estado ("2.37*4.81"),
  // o null si no es a × b ni a ÷ b con a, b > 0.
  function leerPlanteamiento(t) {
    var limpio = String(t).replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    var e = State.normalize({ exercise: limpio }).exercise;
    return (e !== '' && e === limpio) ? e : null;
  }

  // Partes de exercise: { a, b, oper } o null si está vacío.
  function partesEjercicio(ex) {
    var m = /^([\d.]+)([*/])([\d.]+)$/.exec(ex || '');
    return m ? { a: parseFloat(m[1]), b: parseFloat(m[3]), oper: m[2], ta: m[1], tb: m[3] } : null;
  }

  function textoEps(eps) { return (eps < 0 ? '−' : '+') + Math.abs(eps).toPrecision(3); }

  // Crea el panel del ejercicio: el campo para plantear (siempre a la
  // vista, para poder escribir uno) y, si hay ejercicio, el enunciado,
  // el campo de v, el botón "Comparar" y el resultado.
  function armarEjercicio() {
    var div = document.createElement('div');
    div.className = 'ejercicio';
    function el(tag, padre, texto) { var x = document.createElement(tag); if (texto) x.textContent = texto; padre.appendChild(x); return x; }
    var linea = el('p', div);
    var etiqueta = el('label', linea, 'Ejercicio (a × b o a ÷ b): ');
    var campo = el('input', etiqueta);
    campo.type = 'text';
    campo.size = 14;
    var aviso = el('span', linea);
    aviso.className = 'aviso';
    campo.addEventListener('change', function () {
      var t = campo.value.trim();
      var ex = t === '' ? '' : leerPlanteamiento(t);
      if (ex === null) { aviso.textContent = ' Escribe a × b o a ÷ b, con a y b positivos.'; return; }
      aviso.textContent = '';
      Programa.estado.exercise = ex;
      Programa.actualizar();
    });
    var resto = el('div', div);
    var enunciado = el('p', resto);
    enunciado.className = 'enunciado';
    var lineaV = el('p', resto);
    var etV = el('label', lineaV, 'Lo que leíste: ');
    var campoV = el('input', etV);
    campoV.type = 'text';
    campoV.size = 10;
    lineaV.appendChild(document.createTextNode(' '));
    var boton = el('button', lineaV, 'Comparar');
    boton.type = 'button';
    var avisoV = el('span', lineaV);
    avisoV.className = 'aviso';
    var resultado = el('div', resto);
    boton.addEventListener('click', function () {
      var e = Programa.estado, p = partesEjercicio(e.exercise);
      var v = /^\d+(\.\d+)?$|^\.\d+$/.test(campoV.value.trim()) ? parseFloat(campoV.value) : NaN;
      if (!p) return;
      if (!(v > 0)) { avisoV.textContent = ' Escribe un número positivo.'; return; }
      avisoV.textContent = '';
      ejResultado = { exercise: e.exercise, v: v, datos: ejercicio(p.a, p.b, p.oper, e.slideU, e.cursorU, v) };
      escribirResultado(resultado, p);
    });
    columnas().medio.appendChild(div);
    panelEj = { div: div, campo: campo, enunciado: enunciado, resto: resto, campoV: campoV, resultado: resultado };
  }

  // Escribe en el panel el resultado del último "Comparar".
  function escribirResultado(cont, p) {
    var d = ejResultado.datos, signo = p.oper === '*' ? '×' : '÷';
    cont.textContent = '';
    function el(tag, padre, texto) { var x = document.createElement(tag); if (texto !== undefined) x.textContent = texto; padre.appendChild(x); return x; }
    var L = d.lecturas;
    el('p', cont, 'La regla leyó: m(F) = ' + L.mF.toPrecision(6) + ', c′ = ' + L.c.toPrecision(6) +
       (L.d !== undefined ? ', d′ = ' + L.d.toPrecision(6) : '') + '.');
    var tabla = el('table', cont);
    tabla.className = 'errores';
    var cab = el('tr', tabla);
    ['Error', 'ε', 'Cifras correctas'].forEach(function (t) { el('th', cab, t); });
    d.errores.concat([d.total]).forEach(function (r) {
      var tr = el('tr', tabla);
      if (r.id === 'total') tr.className = 'total';
      el('td', tr, r.nombre);
      el('td', tr, textoEps(r.eps));
      el('td', tr, r.cifras === null ? 'exacto' : r.cifras.toFixed(1));
    });
    el('p', cont, p.oper === '*' ? '(1 + ε reglilla)·(1 + ε cursor)·(1 + ε lectura) = 1 + ε total'
                                 : '(1 + ε cursor)·(1 + ε lectura)/(1 + ε reglilla) = 1 + ε total');
    el('p', cont, d.puntoCorrecto ? 'Punto decimal: correcto.'
       : 'Punto decimal: incorrecto; con el punto en su lugar, ' + ejResultado.v + ' sería ' +
         Number((ejResultado.v / Math.pow(10, d.k)).toPrecision(6)) + '.');
  }

  // Pone el panel del ejercicio de acuerdo con el estado. No lo ocultan
  // las configuraciones: el campo para plantear está siempre, y el resto
  // aparece cuando exercise no está vacío.
  function actualizarEjercicio(estado) {
    if (!panelEj) armarEjercicio();
    var p = partesEjercicio(estado.exercise);
    if (document.activeElement !== panelEj.campo) {
      panelEj.campo.value = p ? p.ta + (p.oper === '*' ? ' × ' : ' ÷ ') + p.tb : '';
    }
    panelEj.resto.style.display = p ? '' : 'none';
    if (!p) return;
    panelEj.enunciado.textContent = 'Calcula ' + p.ta + (p.oper === '*' ? ' × ' : ' ÷ ') + p.tb;
    if (!ejResultado || ejResultado.exercise !== estado.exercise) {
      ejResultado = null;
      panelEj.resultado.textContent = '';
    }
  }

  // Pone los colores del tema tm en variables de CSS de la raíz, que
  // usa style.css para la página: así el HTML y el canvas salen del
  // mismo tema y los colores no se duplican.
  var temaPuesto = null;
  function aplicarTema(tm) {
    if (temaPuesto === tm) return;
    var r = document.documentElement.style;
    r.setProperty('--fondo', tm.fondo);
    r.setProperty('--cuerpo', tm.cuerpo);
    r.setProperty('--tinta', tm.tintaNegra);
    r.setProperty('--roja', tm.tintaRoja);
    r.setProperty('--marco', tm.marcoCursor);
    r.setProperty('--vista', tm.vistaGeneral);
    temaPuesto = tm;
  }

  // ---------------------------------------------------------------
  // Panel de controles: instrucciones básicas
  // ---------------------------------------------------------------

  // Lista única de la que sale el panel. Describe lo que hace
  // interaction.js, no la especificación. Cada fila es { t: segmentos,
  // donde { b: texto } va en negritas } y, si es de una tecla:
  //   keys: los valores de KeyboardEvent.key que atiende;
  //   campo: el campo del estado que la frase promete cambiar;
  //   shift: la frase promete que con Shift el cambio es más fino;
  //   soloAvanzado: la tecla solo actúa en modo avanzado; la fila no
  //     aparece en modo básico;
  //   ventana: la tecla abre o cierra esta ventana y no cambia el estado.
  // Un arnés pulsa cada tecla y comprueba la promesa contra el código.
  var AYUDA = [
    { titulo: 'Teclado', filas: [
      { t: [{ b: '← →' }, ' mueven el cursor un píxel; con ', { b: 'Shift' }, ', una décima.'],
        keys: ['ArrowLeft', 'ArrowRight'], campo: 'cursorU', shift: true },
      { t: [{ b: 'A D' }, ' mueven la reglilla un píxel; con ', { b: 'Shift' }, ', una décima.'],
        keys: ['a', 'd'], campo: 'slideU', shift: true },
      { t: [{ b: '+ −' }, ' acercan o alejan la vista (zoom) en el cursor.'], keys: ['+', '-'], campo: 'zoom' },
      { t: [{ b: '0' }, ' vuelve al zoom 1.'], keys: ['0'], campo: 'zoom' },
      { t: [{ b: 'J' }, ' centra la vista en el cursor.'], keys: ['j'], campo: 'viewCenterU' },
      { t: [{ b: 'I' }, ' centra la vista en un índice de la reglilla; otra vez, en el otro.'],
        keys: ['i'], campo: 'viewCenterU' },
      { t: [{ b: 'M' }, ' cambia la lupa del cursor (×1, ×2, ×4, ×10).'], keys: ['m'], campo: 'cursorMag' },
      { t: [{ b: 'N' }, ' enciende o apaga el nonio.'], keys: ['n'], campo: 'vernierOn' },
      { t: ['La lupa y el nonio se excluyen: encender uno apaga el otro.'] },
      { t: [{ b: 'G' }, ' enciende o apaga el imán: al soltar un arrastre, ajusta a la marca más cercana.'],
        keys: ['g'], campo: 'snapOn' },
      { t: [{ b: 'F' }, ' voltea la regla.'], keys: ['f'], campo: 'side', soloAvanzado: true },
      { t: [{ b: 'R' }, ' reinicia la reglilla, el cursor y el zoom.'], keys: ['r'], campo: 'slideU' },
      { t: [{ b: 'H' }, ' abre o cierra esta ventana; ', { b: 'Esc' }, ' también la cierra.'],
        keys: ['h'], ventana: true },
      { t: ['Las teclas no actúan mientras escribes en un campo.'] }
    ] },
    { titulo: 'Ratón', filas: [
      { t: ['Arrastra el ', { b: 'cristal' }, ' para mover el cursor.'] },
      { t: ['Arrastra la ', { b: 'reglilla' }, ' para moverla.'] },
      { t: ['Las ', { b: 'perillas' }, ' (la pestaña sobre el cursor y los extremos de la reglilla) mueven fino.'] },
      { t: ['Con ', { b: 'Shift' }, ', las perillas mueven más fino todavía.'] },
      { t: ['La ', { b: 'rueda' }, ' hace zoom donde está el ratón.'] },
      { t: ['Con zoom, arrastra ', { b: 'en otra parte' }, ' (no en el cursor ni en la reglilla) para desplazar la vista.'] },
      { t: ['La ', { b: 'franja de arriba' }, ': un clic o un arrastre mueve la vista.'] }
    ] }
  ];

  var dialogo = null;                  // <dialog> de la ventana Controles
  var ayuda = null, modoAyuda = null;   // <div> de su contenido y modo con que se armó

  // Crea la ventana emergente "Controles", cerrada: título, contenido
  // (armarAyuda) y botón "Cerrar". Se abre con showModal, que deja
  // inerte el resto de la página: el puntero no llega al canvas. Un clic
  // fuera del rectángulo de la ventana (sobre el fondo) la cierra; las
  // teclas H y Esc las atiende interaction.js. No toca el estado.
  function crearDialogo() {
    dialogo = document.createElement('dialog');
    dialogo.className = 'ayuda';
    dialogo.setAttribute('aria-labelledby', 'ayudaTitulo');
    var h = document.createElement('h2');
    h.id = 'ayudaTitulo';
    h.textContent = 'Controles';
    dialogo.appendChild(h);
    var pie = document.createElement('p');
    pie.className = 'pie';
    var cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.textContent = 'Cerrar';
    cerrar.addEventListener('click', cerrarAyuda);
    pie.appendChild(cerrar);
    dialogo.appendChild(pie);
    dialogo.addEventListener('click', function (ev) {
      if (ev.target !== dialogo) return;
      var r = dialogo.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom) cerrarAyuda();
    });
    document.body.appendChild(dialogo);
  }

  function ayudaAbierta() { return dialogo !== null && dialogo.open; }
  function abrirAyuda() {
    if (Programa.minima) return;        // en la versión mínima no hay ventana (D74)
    if (!dialogo) crearDialogo();
    if (modoAyuda !== Programa.estado.mode) armarAyuda(Programa.estado.mode);
    if (!dialogo.open) dialogo.showModal();
  }
  function cerrarAyuda() { if (ayudaAbierta()) dialogo.close(); }

  // Arma el contenido de la ventana para el modo dado: un div.grupo por
  // grupo de AYUDA (Teclado, Ratón), que style.css pone lado a lado; en
  // básico se omiten las filas soloAvanzado.
  function armarAyuda(modo) {
    if (!dialogo) crearDialogo();
    if (ayuda) ayuda.remove();
    ayuda = document.createElement('div');
    ayuda.className = 'controles';
    AYUDA.forEach(function (g) {
      var grupo = document.createElement('div');
      grupo.className = 'grupo';
      ayuda.appendChild(grupo);
      var h = document.createElement('p');
      h.className = 'titulo';
      h.textContent = g.titulo;
      grupo.appendChild(h);
      g.filas.forEach(function (f) {
        if (f.soloAvanzado && modo !== 'advanced') return;
        var p = document.createElement('p');
        f.t.forEach(function (s) {
          if (typeof s === 'string') p.appendChild(document.createTextNode(s));
          else { var b = document.createElement('b'); b.textContent = s.b; p.appendChild(b); }
        });
        grupo.appendChild(p);
      });
    });
    dialogo.insertBefore(ayuda, dialogo.lastChild);
    modoAyuda = modo;
  }

  // Actualiza todos los paneles HTML: el tema de la página, la lectura
  // digital, el factor y el ejercicio. La ventana de controles se arma
  // al abrirla.
  function actualizar(estado, vista, tm) {
    aplicarTema(tm);
    actualizarLectura(estado, vista, tm);
    actualizarFactor(estado, vista);
    actualizarEjercicio(estado);
  }

  // ---------------------------------------------------------------
  // Panel de factor (12.2) y recta de logaritmos (12.3)
  // ---------------------------------------------------------------

  // Texto de un número con el signo menos tipográfico, sin "−0".
  function conMenos(t) {
    if (Number(t) === 0) t = t.replace('-', '');
    return t.replace('-', '−');
  }

  // Un valor de u (un logaritmo) escrito con las cifras de L en esa u y
  // densidad rho. L solo existe en [0, 1]; como es lineal, sus cifras no
  // dependen de u, y fuera de ese tramo se evalúa en la u acotada.
  function textoU(u, rho) {
    var L = Scales.get('L');
    var q = Util.readoutStep(L, Math.min(L.extU[1], Math.max(L.extU[0], u)), rho);
    return conMenos(Util.formatAt(u, q));
  }

  // Contenido del panel de factor para el estado e y la vista v, sin DOM.
  // Cifras: las de D en u = slideU, con densidad rho (el factor no se lee
  // en la línea del cursor, así que no cuenta el aumento). Si slideU < 0
  // se evalúa D en slideU + 1, donde se lee 10F, y F lleva un decimal
  // más; F² lleva las cifras de A en la misma u, que lee F² (o 100F²,
  // y entonces F² lleva dos decimales más).
  // Devuelve { F, logF, diezF, F2, aviso, lineas }: textos, o null si no
  // aplican; aviso es { uC, uOtro, suma } si cursorU − slideU sale de
  // [0, 1]: suma es +1 o −1, lo que hay que sumar a u en C al pasar al
  // otro índice.
  function factor(e, v) {
    var s = e.slideU, rho = v.rho, neg = s < 0;
    var uD = neg ? s + 1 : s, F = Math.pow(10, s);
    var qD = Util.readoutStep(Scales.get('D'), uD, rho);
    var r = { F: null, logF: textoU(s, rho), diezF: null, F2: null, aviso: null, lineas: [] };
    if (qD !== null) {
      r.F = Util.formatAt(F, neg ? qD - 1 : qD);
      if (neg) r.diezF = Util.formatAt(10 * F, qD);
    }
    var ids = Scales.idsOf(e.mode, e.side);
    if (ids.indexOf('A') >= 0 && ids.indexOf('B') >= 0) {
      var qA = Util.readoutStep(Scales.get('A'), uD, rho);
      if (qA !== null) r.F2 = Util.formatAt(F * F, neg ? qA - 2 : qA);
    }
    var uC = e.cursorU - s;
    if (uC < 0 || uC > 1) {
      var suma = uC > 1 ? -1 : 1;
      r.aviso = { uC: textoU(uC, rho), uOtro: textoU(uC + suma, rho), suma: suma };
    }
    r.lineas.push('D = F · C, con F = 10^' + r.logF + ' = ' + (r.F === null ? '—' : r.F));
    r.lineas.push('log F = ' + r.logF);
    if (r.diezF !== null) r.lineas.push('F < 1: el índice derecho queda sobre 10F = ' + r.diezF + ' en D.');
    if (r.F2 !== null) r.lineas.push('A = F² · B, con F² = ' + r.F2);
    if (r.aviso) {
      r.lineas.push('La lectura en C salió de la escala: queda en u = ' + r.aviso.uC + '. Pasar al otro ' +
        'índice equivale a ' + (suma > 0 ? 'sumar 1 en u (multiplicar por 10)' : 'restar 1 en u (dividir entre 10)') +
        ': la misma lectura queda en u = ' + r.aviso.uOtro + '.');
    }
    return r;
  }

  // Escribe el panel de factor arriba de la columna de en medio.
  function actualizarFactor(estado, vista) {
    if (!panelFactor) {
      panelFactor = document.createElement('div');
      panelFactor.className = 'factor';
      var m = columnas().medio;
      m.insertBefore(panelFactor, m.firstChild);
    }
    panelFactor.style.display = estado.panelFactor ? '' : 'none';
    if (!estado.panelFactor) return;
    panelFactor.textContent = '';
    factor(estado, vista).lineas.forEach(function (t, i) {
      var p = document.createElement('p');
      if (i === 0) {                         // el exponente de 10^log F, levantado
        var k = t.indexOf('^'), fin = t.indexOf(' ', k);
        p.appendChild(document.createTextNode(t.slice(0, k)));
        var sup = document.createElement('sup');
        sup.textContent = t.slice(k + 1, fin);
        p.appendChild(sup);
        p.appendChild(document.createTextNode(t.slice(fin)));
      } else p.textContent = t;
      panelFactor.appendChild(p);
    });
  }

  // Lo que dibuja la recta de logaritmos para el estado e y la vista v,
  // sin p5. El eje es lineal en u sobre todo el intervalo visible; las
  // marcas van cada 0.1, rotuladas como logaritmos ("−0.3", "0", "1.2").
  // Barras, con x en px de View.uToX, recortadas al canvas (o a
  // op.recorte = [x0, x1]) y nunca a [0, 1]:
  //   renglón 1: F de 0 a slideU (log F) y C de slideU a cursorU (log C);
  //   renglón 2: D de 0 a cursorU (log D).
  // xFin < xIni si la barra es negativa. El rótulo ("log F = −0.300",
  // cifras de L) lleva rotuloVisible si cabe dentro de la parte visible
  // de la barra con el margen de los números a cada lado; anchoTexto(t)
  // da su ancho en px (sin él se estima con 0.6 × la letra de la recta
  // por carácter).
  // tramo es [x0, x1] del tramo [0, 1] recortado, o null si no se ve.
  function recta(e, v, op) {
    op = op || {};
    var rec = op.recorte || [0, v.ancho];
    var ancho = op.anchoTexto || function (t) { return t.length * 0.6 * Layout.PX.recta.letra; };
    var m = Layout.PX.margenNumero;
    function corta(x) { return Math.min(rec[1], Math.max(rec[0], x)); }
    var vis = View.visibleU(v), marcas = [];
    for (var k = Math.ceil(vis[0] * 10 - 1e-9); k <= Math.floor(vis[1] * 10 + 1e-9); k++) {
      marcas.push({ x: View.uToX(v, k / 10), texto: conMenos(Util.decToString(k, -1)) });
    }
    var t0 = corta(View.uToX(v, 0)), t1 = corta(View.uToX(v, 1));
    function barra(id, renglon, ua, ub) {
      var xi = corta(View.uToX(v, ua)), xf = corta(View.uToX(v, ub));
      var rot = 'log ' + id + ' = ' + textoU(ub - ua, v.rho);
      return { id: id, renglon: renglon, xIni: xi, xFin: xf, rotulo: rot,
               rotuloVisible: ancho(rot) + 2 * m <= Math.abs(xf - xi) };
    }
    return {
      marcas: marcas,
      tramo: t1 > t0 ? [t0, t1] : null,
      barras: [barra('F', 1, 0, e.slideU), barra('C', 1, e.slideU, e.cursorU), barra('D', 2, 0, e.cursorU)]
    };
  }

  // Muestra la mediana y el máximo de los tiempos de dibujo (ms).
  function mostrarMedicion(tiempos) {
    if (!medicion) {
      medicion = document.createElement('p');
      medicion.className = 'medicion';
      columnas().medio.appendChild(medicion);
    }
    var t = tiempos.slice().sort(function (a, b) { return a - b; });
    var mediana = t[Math.floor(t.length / 2)], maximo = t[t.length - 1];
    medicion.textContent = 'Tiempo de dibujo: mediana ' + mediana.toFixed(2) + ' ms, máximo ' +
      maximo.toFixed(2) + ' ms, en los últimos ' + t.length + ' cuadros.';
  }

  return { actualizar: actualizar, mostrarMedicion: mostrarMedicion, lectura: lectura,
           ejercicio: ejercicio, leerPlanteamiento: leerPlanteamiento, AYUDA: AYUDA,
           abrirAyuda: abrirAyuda, cerrarAyuda: cerrarAyuda, ayudaAbierta: ayudaAbierta,
           operacion: operacion, OPERACIONES: OPERACIONES, factor: factor, recta: recta };
})();
