// interaction.js — Ratón, dedo y pluma: arrastre de la reglilla y del cursor.
//
// Papel del archivo: escuchar los Pointer Events del canvas (sección
// 11.1), decidir qué objeto toma el puntero al presionar (sección 11.2)
// y moverlo (sección 11.3). En este paso: arrastre macro del cursor y
// de la reglilla. El micro, el pellizco, la rueda, el teclado y el imán
// llegan en el hito 3; la lista de prioridades ya tiene su lugar.
//
// Arrastre macro: al presionar se guarda la diferencia entre el u del
// punto tomado y la posición del objeto, y se mantiene durante el
// arrastre; así el punto tomado se queda bajo el puntero.

var Interaction = (function () {
  'use strict';

  var arrastre = null;   // { id, objeto: 'cursor' | 'slide', diferencia }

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

  function contexto() {
    var P = Programa;
    return Render.contexto(P.estado, P.vista, P.geo, Layout.tema(P.estado.theme), P.y0);
  }

  // Prioridad al presionar con un solo puntero (sección 11.2). Las
  // entradas comentadas llegan en el hito 3.
  function objetivo(p) {
    // 1. Perilla de micro del cursor -> micro del cursor (paso 9).
    if (enCristal(p)) return 'cursor';              // 2. macro del cursor
    // 3. Perillas de micro de la reglilla (paso 9).
    if (enReglilla(p)) return 'slide';              // 4. macro de la reglilla
    // 5. Franja de vista general (paso 8). 6. Desplazar la vista (paso 8).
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

  function alPresionar(ev) {
    if (arrastre !== null) return;                  // un segundo puntero: paso 10
    var canvas = ev.currentTarget;
    var p = punto(ev, canvas);
    var obj = objetivo(p);
    if (obj === null) return;
    ev.preventDefault();
    canvas.focus({ preventScroll: true, focusVisible: false });
    canvas.setPointerCapture(ev.pointerId);
    arrastre = { id: ev.pointerId, objeto: obj, diferencia: View.xToU(Programa.vista, p.x) - posicion(obj) };
  }

  function alMover(ev) {
    if (arrastre === null || ev.pointerId !== arrastre.id) return;
    ev.preventDefault();
    var p = punto(ev, ev.currentTarget);
    fijar(arrastre.objeto, View.xToU(Programa.vista, p.x) - arrastre.diferencia);
    Programa.actualizar();
  }

  // Soltar, cancelar o perder la captura termina el arrastre donde está.
  function alTerminar(ev) {
    if (arrastre === null || ev.pointerId !== arrastre.id) return;
    arrastre = null;
  }

  function instalar(canvas) {
    canvas.addEventListener('pointerdown', alPresionar);
    canvas.addEventListener('pointermove', alMover);
    canvas.addEventListener('pointerup', alTerminar);
    canvas.addEventListener('pointercancel', alTerminar);
    canvas.addEventListener('lostpointercapture', alTerminar);
  }

  return { instalar: instalar };
})();
