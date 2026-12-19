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

var Panels = (function () {
  'use strict';

  var tabla = null;      // <table> de la lectura digital
  var filas = {};        // id de escala -> { tr, valor }
  var idsActuales = '';  // ids de la cara dibujada, para rehacer la tabla
  var medicion = null;   // <p> del tiempo de dibujo

  function contenedor() { return document.getElementById('paneles'); }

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
      tdN.className = 'nombre';
      tdV.className = 'valor';
      tdN.textContent = sc.label;
      tr.appendChild(tdN);
      tr.appendChild(tdV);
      tabla.appendChild(tr);
      filas[id] = { tr: tr, valor: tdV };
    });
    c.insertBefore(tabla, c.firstChild);
    idsActuales = ids.join(',');
  }

  // Texto de la lectura de una escala en u, o '—' fuera de su extensión.
  // En S y T se agrega el complemento rojo 90° − θ con las mismas cifras.
  function lectura(sc, u, rhoEf) {
    var q = Util.readoutStep(sc, u, rhoEf);
    if (q === null) return { texto: '—', complemento: null };
    var x = sc.uToVal(u);
    var grados = sc.readout === 'degrees' ? '°' : '';
    var comp = sc.complementLabels ? Util.formatAt(90 - x, q) + grados : null;
    return { texto: Util.formatAt(x, q) + grados, complemento: comp };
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

  return { actualizar: actualizar, mostrarMedicion: mostrarMedicion, lectura: lectura };
})();
