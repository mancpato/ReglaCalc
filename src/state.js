// state.js — Estado de la aplicación (AppState) y su copia en la dirección.
//
// Papel del archivo: definir los campos del estado (sección 3), sus
// valores iniciales y rangos, la función que los deja consistentes
// (normalize) y la lectura y escritura del fragmento de la dirección
// (#s=0.30103&c=0.77815&n=1). No usa p5; solo toca window al escribir
// la dirección, para poder probarse en verify.html y en Node.js.
//
// Las posiciones se guardan en u. Los interruptores se guardan como
// booleanos y se escriben como 0 o 1 en la dirección.

var State = (function () {
  'use strict';

  // Un campo: clave en la dirección, valor inicial y una función que
  // convierte el texto de la dirección (o un valor ya en memoria) en un
  // valor válido, o devuelve undefined si no lo es.
  function numeroEn(min, max) {
    return function (v) {
      var x = (typeof v === 'number') ? v : (/^-?\d+(\.\d+)?$/.test(String(v)) ? parseFloat(v) : NaN);
      return (isFinite(x) && x >= min && x <= max) ? x : undefined;
    };
  }
  function unoDe(lista) {
    return function (v) {
      for (var i = 0; i < lista.length; i++) if (String(lista[i]) === String(v)) return lista[i];
      return undefined;
    };
  }
  function interruptor(v) {
    if (v === true || v === 1 || v === '1') return true;
    if (v === false || v === 0 || v === '0') return false;
    return undefined;
  }
  // Ejercicio: "a*b" o "a/b" con a, b > 0, o vacío.
  function ejercicio(v) {
    var t = String(v);
    if (t === '') return '';
    var m = /^(\d+(?:\.\d+)?)([*/])(\d+(?:\.\d+)?)$/.exec(t);
    if (!m || !(parseFloat(m[1]) > 0) || !(parseFloat(m[3]) > 0)) return undefined;
    return t;
  }
  // El centro de la vista se acota de verdad en View (sección 11.5),
  // que conoce el ancho visible; aquí solo se rechaza lo absurdo.
  var CAMPOS = [
    { nombre: 'mode', clave: 'm', inicial: 'basic', leer: unoDe(['basic', 'advanced']) },
    { nombre: 'side', clave: 'f', inicial: 'front', leer: unoDe(['front', 'back']) },
    { nombre: 'slideU', clave: 's', inicial: 0, leer: numeroEn(-1.05, 1.05) },
    { nombre: 'cursorU', clave: 'c', inicial: 0, leer: numeroEn(-0.06, 1.06) },
    { nombre: 'zoom', clave: 'z', inicial: 1, leer: numeroEn(1, 10000) },
    { nombre: 'viewCenterU', clave: 'v', inicial: 0.5, leer: numeroEn(-1.2, 2.2) },
    { nombre: 'cursorMag', clave: 'cm', inicial: 1, leer: unoDe([1, 2, 4, 10]) },
    { nombre: 'vernierOn', clave: 'n', inicial: false, leer: interruptor },
    { nombre: 'vernierScaleId', clave: 'ns', inicial: 'D', leer: unoDe(Scales.ids) },
    { nombre: 'snapOn', clave: 'g', inicial: false, leer: interruptor },
    { nombre: 'classicTicks', clave: 'k', inicial: false, leer: interruptor },
    { nombre: 'showReadout', clave: 'r', inicial: true, leer: interruptor },
    { nombre: 'panelFactor', clave: 'pf', inicial: true, leer: interruptor },
    { nombre: 'panelLogLine', clave: 'pl', inicial: true, leer: interruptor },
    { nombre: 'exercise', clave: 'ex', inicial: '', leer: ejercicio },
    { nombre: 'theme', clave: 'th', inicial: 'ivory', leer: unoDe(['ivory', 'yellow', 'dark']) }
  ];

  function initial() {
    var s = {};
    CAMPOS.forEach(function (c) { s[c.nombre] = c.inicial; });
    return s;
  }

  // Campos que fija la versión mínima (pantalla chica, D74): modo
  // básico, sin nonio, lupa, marcas clásicas, factor ni recta. La tabla
  // de lectura (showReadout) no se toca.
  var MINIMA = { mode: 'basic', vernierOn: false, cursorMag: 1, classicTicks: false,
                 panelFactor: false, panelLogLine: false };

  // Reglas de consistencia (sección 3). Devuelve un estado nuevo:
  //   - un valor fuera de rango o mal formado toma su valor inicial;
  //   - con op.minima, los campos de MINIMA toman su valor;
  //   - en modo básico la cara es la frontal;
  //   - si la escala del nonio no está en la cara visible, pasa a D;
  //   - el nonio y el cursor con aumento se excluyen: si la dirección
  //     trae los dos, gana el nonio y el aumento pasa a 1.
  function normalize(entrada, op) {
    var s = {};
    CAMPOS.forEach(function (c) {
      var v = (entrada && c.nombre in entrada) ? c.leer(entrada[c.nombre]) : undefined;
      s[c.nombre] = (v === undefined) ? c.inicial : v;
    });
    if (op && op.minima) Object.assign(s, MINIMA);
    if (s.mode === 'basic') s.side = 'front';
    if (Scales.idsOf(s.mode, s.side).indexOf(s.vernierScaleId) < 0) s.vernierScaleId = 'D';
    if (s.vernierOn && s.cursorMag > 1) s.cursorMag = 1;
    return s;
  }

  // Volteo (sección 3): cambia la cara visible, solo en modo avanzado;
  // en básico devuelve el estado sin cambio. Pasa por normalize, que
  // lleva la escala del nonio a D si no está en la cara nueva. slideU y
  // cursorU conservan su valor. Devuelve un estado nuevo.
  function voltear(s) {
    var t = Object.assign({}, s);
    if (t.mode === 'advanced') t.side = t.side === 'front' ? 'back' : 'front';
    return normalize(t);
  }

  // Lee un fragmento ("#s=0.3&n=1" o sin #). Las claves desconocidas se
  // ignoran; las ausentes toman su valor inicial.
  function fromFragment(fragmento) {
    var texto = String(fragmento || '').replace(/^#/, '');
    var crudo = {};
    texto.split('&').forEach(function (par) {
      if (!par) return;
      var i = par.indexOf('=');
      if (i < 0) return;
      var clave = decodeURIComponent(par.slice(0, i)), valor = decodeURIComponent(par.slice(i + 1));
      CAMPOS.forEach(function (c) { if (c.clave === clave) crudo[c.nombre] = valor; });
    });
    return normalize(crudo);
  }

  // Decimales de los números en el fragmento: con 9, un enlace reabre
  // la regla a menos de 0.02 px a zoom 10 000 (con 6 eran hasta 7 px).
  var DECIMALES = 9;

  // Texto de un número con a lo más dec decimales, sin ceros finales y
  // nunca en notación exponencial (String(1e-7) da "1e-7", que la
  // lectura rechaza). toFixed no usa exponente para |x| < 1e21.
  function textoNumero(x, dec) {
    var t = x.toFixed(dec);
    if (t.indexOf('.') >= 0) t = t.replace(/0+$/, '').replace(/\.$/, '');
    return t === '-0' ? '0' : t;
  }

  // Escribe en el fragmento solo los campos que difieren de su valor
  // inicial, en el orden de la tabla. Los números van con DECIMALES
  // decimales; decimales, opcional, cambia ese número (lo usa el control
  // negativo de la prueba 14).
  function toFragment(s, decimales) {
    var dec = decimales === undefined ? DECIMALES : decimales;
    var partes = [];
    CAMPOS.forEach(function (c) {
      var v = s[c.nombre];
      if (v === c.inicial) return;
      var t;
      if (typeof v === 'boolean') t = v ? '1' : '0';
      else if (typeof v === 'number') t = textoNumero(v, dec);
      else t = encodeURIComponent(v);
      partes.push(c.clave + '=' + t);
    });
    return partes.length ? '#' + partes.join('&') : '';
  }

  // Configuraciones de uso (sección 11.8): fijan interruptores
  // existentes y no agregan estado. Exploración coincide con el estado
  // inicial, que es el que se aplica al abrir sin fragmento.
  var CONFIGURACIONES = {
    exploracion: { showReadout: true, panelFactor: true, panelLogLine: true, classicTicks: false },
    practica: { showReadout: false, panelFactor: false, panelLogLine: true, classicTicks: false },
    clasica: { showReadout: false, panelFactor: false, panelLogLine: false, classicTicks: true,
               cursorMag: 1, vernierOn: false }
  };

  // Aplica una configuración y pasa por normalize. Devuelve un estado nuevo.
  function configurar(s, nombre) {
    var c = CONFIGURACIONES[nombre];
    if (!c) throw new Error('State.configurar: configuración desconocida: ' + nombre);
    return normalize(Object.assign({}, s, c));
  }

  // Escritura diferida: a lo más una cada 300 ms, con el último estado.
  // history.replaceState puede fallar en file:// en algunos navegadores;
  // entonces se usa location.replace con el fragmento. ultimo guarda el
  // último fragmento escrito, para que la página ignore el hashchange
  // que provoca ella misma (location.replace lo dispara; replaceState no).
  var pendiente = null, temporizador = null, ultimo = null;
  function scheduleWrite(s) {
    pendiente = s;
    if (temporizador !== null) return;
    temporizador = setTimeout(function () {
      temporizador = null;
      var frag = toFragment(pendiente);
      ultimo = frag;
      var base = window.location.href.split('#')[0];
      try {
        window.history.replaceState(null, '', base + frag);
      } catch (err) {
        window.location.replace(base + (frag || '#'));
      }
    }, 300);
  }

  return {
    CAMPOS: CAMPOS,
    initial: initial,
    normalize: normalize,
    MINIMA: MINIMA,
    voltear: voltear,
    CONFIGURACIONES: CONFIGURACIONES,
    configurar: configurar,
    // ¿Es fragmento (location.hash) el último que escribió la página?
    esPropio: function (fragmento) {
      return ultimo !== null && String(fragmento || '').replace(/^#/, '') === ultimo.replace(/^#/, '');
    },
    fromFragment: fromFragment,
    toFragment: toFragment,
    scheduleWrite: scheduleWrite
  };
})();
