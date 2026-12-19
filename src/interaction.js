// interaction.js — Ratón, dedo, pluma, rueda y teclado.
//
// Papel del archivo: escuchar los Pointer Events y la rueda del canvas
// (sección 11.1) y el teclado de la ventana (sección 11.7), y cambiar el
// estado en consecuencia. Con un solo puntero, decide qué objeto toma el
// puntero al presionar (sección 11.2): el cursor, la reglilla, la franja
// de vista general o, con Z > 1, la vista misma. Todo cambio termina en
// Programa.actualizar, que acota la vista (sección 11.5), redibuja y
// escribe la dirección.
//
// Arrastre macro y desplazamiento de la vista: al presionar se guarda el
// u del punto tomado y se mantiene bajo el puntero durante el arrastre.
// En la franja de vista general, el centro de la vista sigue al puntero.
//
// Llegan en pasos posteriores: el micro y Shift en el arrastre, y el
// imán (paso 9); el pellizco (paso 10); las teclas M, N, G y F (pasos
// del aumento, el nonio, el imán y el volteo).

var Interaction = (function () {
  'use strict';

  // Arrastre en curso: { id, objeto, diferencia } para 'cursor' y
  // 'slide'; { id, objeto: 'vista', uTomado } para desplazar la vista;
  // { id, objeto: 'franja' } para la franja de vista general.
  var arrastre = null;

  // Último índice elegido con la tecla I: { cual, centro, slideU }.
  var indiceUltimo = null;

  var LIMITES = {
    cursor: [-0.06, 1.06],
    slide: [-1.05, 1.05]
  };

  // Posición del puntero en px CSS, relativa al canvas.
  function punto(ev, canvas) {
    var r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  // Zona del cristal: el cuerpo y las barras, con al menos 44 px de
  // ancho (zona táctil, sección 6).
  function enCristal(p) {
    var ctx = contexto();
    var c = Cursor.geometria(ctx);
    var medio = Math.max((c.der - c.izq) / 2, Layout.PX.zonaTactil / 2);
    return Math.abs(p.x - c.x) <= medio && p.y >= c.barraSup[0] && p.y <= c.barraInf[1];
  }

  // Zona de la reglilla: su banda vertical y su extensión horizontal.
  function enReglilla(p) {
    var P = Programa, v = P.vista, g = P.geo;
    var y0 = P.y0 + g.slide[0] * v.py, y1 = P.y0 + g.slide[1] * v.py;
    var s = P.estado.slideU, cu = Layout.U.cuerpo;
    var x0 = View.uToX(v, cu[0] + s), x1 = View.uToX(v, cu[1] + s);
    return p.y >= y0 && p.y <= y1 && p.x >= x0 && p.x <= x1;
  }

  // Zona de la franja de vista general: los 30 px de arriba del canvas.
  function enFranja(p) {
    return p.y >= 0 && p.y < Layout.PX.franjaVista;
  }

  function contexto() {
    var P = Programa;
    return Render.contexto(P.estado, P.vista, P.geo, Layout.tema(P.estado.theme), P.y0);
  }

  // Prioridad al presionar con un solo puntero (sección 11.2). Las
  // entradas comentadas llegan en el paso 9.
  function objetivo(p) {
    // 1. Perilla de micro del cursor -> micro del cursor (paso 9).
    if (enCristal(p)) return 'cursor';              // 2. macro del cursor
    // 3. Perillas de micro de la reglilla (paso 9).
    if (enReglilla(p)) return 'slide';              // 4. macro de la reglilla
    if (enFranja(p)) return 'franja';               // 5. mover la vista
    if (Programa.estado.zoom > 1) return 'vista';   // 6. desplazar la vista
    return null;
  }

  function posicion(objeto) {
    return objeto === 'cursor' ? Programa.estado.cursorU : Programa.estado.slideU;
  }

  function fijar(objeto, u) {
    var l = LIMITES[objeto];
    u = Math.min(l[1], Math.max(l[0], u));
    if (objeto === 'cursor') Programa.estado.cursorU = u;
    else Programa.estado.slideU = u;
  }

  // Mueve lo que toma el arrastre en curso al punto p.
  function moverArrastre(p) {
    var v = Programa.vista, e = Programa.estado;
    if (arrastre.objeto === 'franja') {
      e.viewCenterU = View.generalXToU(v, p.x);
    } else if (arrastre.objeto === 'vista') {
      e.viewCenterU = arrastre.uTomado - (p.x - v.cx) / v.rho;
    } else {
      fijar(arrastre.objeto, View.xToU(v, p.x) - arrastre.diferencia);
    }
    Programa.actualizar();
  }

  function alPresionar(ev) {
    if (arrastre !== null) return;                  // un segundo puntero: paso 10
    var canvas = ev.currentTarget;
    var p = punto(ev, canvas);
    var obj = objetivo(p);
    if (obj === null) return;
    ev.preventDefault();
    canvas.focus({ preventScroll: true, focusVisible: false });
    canvas.setPointerCapture(ev.pointerId);
    var uBajo = View.xToU(Programa.vista, p.x);
    arrastre = { id: ev.pointerId, objeto: obj };
    if (obj === 'vista') arrastre.uTomado = uBajo;
    else if (obj !== 'franja') arrastre.diferencia = uBajo - posicion(obj);
    if (obj === 'franja') moverArrastre(p);         // un clic ya mueve la vista
  }

  function alMover(ev) {
    if (arrastre === null || ev.pointerId !== arrastre.id) return;
    ev.preventDefault();
    moverArrastre(punto(ev, ev.currentTarget));
  }

  // Soltar, cancelar o perder la captura termina el arrastre donde está.
  function alTerminar(ev) {
    if (arrastre === null || ev.pointerId !== arrastre.id) return;
    arrastre = null;
  }

  // Cambia el zoom dejando fijo el u bajo la x dada (sección 11.5).
  function zoomEn(x, nuevoZoom) {
    var e = Programa.estado;
    var r = View.zoomAt(e, Programa.vista.ancho, x, nuevoZoom);
    e.zoom = r.zoom;
    e.viewCenterU = r.viewCenterU;
  }

  // Rueda: zoom centrado en la x del puntero. preventDefault siempre,
  // para que la página no se desplace.
  function alRueda(ev) {
    ev.preventDefault();
    var R = Layout.RUEDA, pasos;
    if (ev.deltaMode === 1) pasos = ev.deltaY / R.lineasPorPaso;   // líneas
    else if (ev.deltaMode === 2) pasos = ev.deltaY;                // páginas
    else pasos = ev.deltaY / R.pxPorPaso;                          // píxeles
    if (pasos === 0) return;
    var p = punto(ev, ev.currentTarget);
    zoomEn(p.x, Programa.estado.zoom * Math.pow(R.factor, -pasos));
    Programa.actualizar();
  }

  // Tecla I (sección 11.7). La primera pulsación centra en el índice de
  // la reglilla que cae en [0, 1] (el izquierdo si caen los dos); las
  // siguientes alternan, mientras la vista siga centrada donde la dejó
  // la última pulsación y la reglilla no se haya movido.
  function irAIndice() {
    var e = Programa.estado, cual;
    var sigue = indiceUltimo !== null && indiceUltimo.centro === e.viewCenterU &&
                indiceUltimo.slideU === e.slideU;
    if (sigue) cual = indiceUltimo.cual === 'izq' ? 'der' : 'izq';
    else cual = e.slideU >= 0 ? 'izq' : 'der';
    e.viewCenterU = e.slideU + (cual === 'der' ? 1 : 0);
    Programa.actualizar();
    indiceUltimo = { cual: cual, centro: e.viewCenterU, slideU: e.slideU };
  }

  // Teclado (sección 11.7): flechas, A, D, +, −, 0, J, I y R. Se ignora
  // con el foco en un campo de texto o con Ctrl, Alt o Meta, para no
  // tapar los atajos del navegador.
  function alTeclado(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var t = ev.target, tag = (t && t.tagName) ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || (t && t.isContentEditable)) return;
    var e = Programa.estado, v = Programa.vista, T = Layout.TECLADO;
    var px = ev.shiftKey ? T.pasoPxShift : T.pasoPx;
    switch (ev.key) {
      case 'ArrowLeft': fijar('cursor', e.cursorU - px / (v.rho * e.cursorMag)); break;
      case 'ArrowRight': fijar('cursor', e.cursorU + px / (v.rho * e.cursorMag)); break;
      case 'a': case 'A': fijar('slide', e.slideU - px / v.rho); break;
      case 'd': case 'D': fijar('slide', e.slideU + px / v.rho); break;
      case '+': zoomEn(View.uToX(v, e.cursorU), e.zoom * T.factorZoom); break;
      case '-': zoomEn(View.uToX(v, e.cursorU), e.zoom / T.factorZoom); break;
      case '0': e.zoom = 1; break;
      case 'j': case 'J': e.viewCenterU = e.cursorU; break;
      case 'i': case 'I': ev.preventDefault(); irAIndice(); return;
      case 'r': case 'R':
        e.slideU = 0; e.cursorU = 0; e.zoom = 1; e.viewCenterU = 0.5;
        break;
      default: return;
    }
    ev.preventDefault();
    Programa.actualizar();
  }

  function instalar(canvas) {
    canvas.addEventListener('pointerdown', alPresionar);
    canvas.addEventListener('pointermove', alMover);
    canvas.addEventListener('pointerup', alTerminar);
    canvas.addEventListener('pointercancel', alTerminar);
    canvas.addEventListener('lostpointercapture', alTerminar);
    canvas.addEventListener('wheel', alRueda, { passive: false });
    window.addEventListener('keydown', alTeclado);
  }

  return { instalar: instalar };
})();
