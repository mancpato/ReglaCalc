// view.js — Conversión entre u y píxeles, y acotado de la vista.
//
// Papel del archivo: a partir del ancho del canvas y del estado, calcular
// las densidades (p, p_y, W, rho) y convertir posiciones entre u y px
// (sección 8.2), y en la franja de vista general (sección 8.6), que
// muestra el cuerpo a zoom 1 centrado. También acota el centro de la vista (sección 11.5) y
// hace el zoom que deja fijo el valor bajo un punto. No usa p5 ni el DOM.
//
// Notación (sección 2): p = px por mm horizontales, p_y = px por mm
// verticales, W = ancho de la escala sin zoom (250 mm · p),
// rho = W · zoom (px por unidad de u), rhoEf = rho · Z_c (densidad
// efectiva en la línea del cursor, sección 10; la usan la lectura
// digital, las flechas, el contenido ampliado del cristal y el nonio).

var View = (function () {
  'use strict';

  // Medidas de la vista para un canvas de ancho anchoPx.
  // cx es la x del centro del canvas.
  function compute(estado, anchoPx) {
    var p = anchoPx / Layout.MM.anchoUtil;
    var py = Math.max(p, Layout.MM.pyMin);
    var W = Layout.MM.longitudEscala * p;
    return {
      ancho: anchoPx,
      p: p,
      py: py,
      W: W,
      rho: W * estado.zoom,
      rhoEf: W * estado.zoom * estado.cursorMag,
      cx: anchoPx / 2,
      centroU: estado.viewCenterU
    };
  }

  // u -> x en px. Para la reglilla, u debe incluir slideU.
  function uToX(v, u) { return v.cx + (u - v.centroU) * v.rho; }
  function xToU(v, x) { return v.centroU + (x - v.cx) / v.rho; }

  // Franja de vista general: el cuerpo a zoom 1, con su centro en el
  // centro del canvas; ahí el cuerpo ocupa todo el ancho.
  function centroCuerpo() { return (Layout.U.cuerpo[0] + Layout.U.cuerpo[1]) / 2; }
  function generalUToX(v, u) { return v.cx + (u - centroCuerpo()) * v.W; }
  function generalXToU(v, x) { return centroCuerpo() + (x - v.cx) / v.W; }

  // Intervalo de u visible en el canvas.
  function visibleU(v) { return [xToU(v, 0), xToU(v, v.ancho)]; }

  // Acota viewCenterU (sección 11.5) a [u_izq + m, u_der − m], con m la
  // mitad del ancho visible en u. Si el intervalo queda vacío, el centro
  // es el punto medio de [u_izq, u_der]. Devuelve el valor acotado.
  function clampCenter(estado, anchoPx) {
    var rho = Layout.MM.longitudEscala * (anchoPx / Layout.MM.anchoUtil) * estado.zoom;
    var m = (anchoPx / 2) / rho;
    var uIzq = Layout.U.cuerpo[0] + Math.min(0, estado.slideU);
    var uDer = Layout.U.cuerpo[1] + Math.max(0, estado.slideU);
    var lo = uIzq + m, hi = uDer - m;
    if (lo > hi) return (uIzq + uDer) / 2;
    return Math.min(hi, Math.max(lo, estado.viewCenterU));
  }

  // Zoom que deja fijo el u bajo la x dada (sección 11.5). Devuelve
  // { zoom, viewCenterU } sin acotar el centro; el que llama lo acota.
  function zoomAt(estado, anchoPx, x, nuevoZoom) {
    var z = Math.min(10000, Math.max(1, nuevoZoom));
    var v = compute(estado, anchoPx);
    var uBajo = xToU(v, x);
    var rhoNueva = v.W * z;
    return { zoom: z, viewCenterU: uBajo - (x - v.cx) / rhoNueva };
  }

  return {
    compute: compute,
    uToX: uToX,
    xToU: xToU,
    visibleU: visibleU,
    generalUToX: generalUToX,
    generalXToU: generalXToU,
    clampCenter: clampCenter,
    zoomAt: zoomAt
  };
})();
