// render.js — Dibujo del cuerpo, la reglilla y las escalas.
//
// Papel del archivo: dibujar con p5, en el orden de capas de la sección
// 8.3, todo lo que no es cursor ni panel: fondo del cuerpo y de la
// reglilla, marcas, números, constantes, nombres y fórmulas de las
// escalas, y los puentes laterales. Las marcas las decide Ticks; aquí
// solo se convierten a píxeles (sección 8.2) y se pintan.
//
// sketch.js llama las capas en orden (fondos, tinte del cursor,
// escalas, puentes, marco del cursor), porque el cursor se intercala.
// Convenciones: y0 es la y en px del borde superior del cuerpo; las
// medidas verticales de Layout van en mm y se convierten con p_y.

var Render = (function () {
  'use strict';

  var FUENTE = 'sans-serif';
  var S_PX = 4;            // separación mínima de marcas, s (sección 2)

  // Alto de letra en px para un rango (sección 6): 2.4 mm en los rangos
  // 0 y 1, 1.8 mm en los finos, nunca menos de 9 px.
  function altoLetra(vista, rango) {
    var mm = rango <= 1 ? Layout.MM.letraGrande : Layout.MM.letraChica;
    return Math.max(Layout.PX.letraMin, mm * vista.py);
  }

  // Contexto de dibujo de un cuadro: lo comparten Render y Cursor.
  function contexto(estado, vista, geo, tm, y0) {
    return { e: estado, v: vista, g: geo, tm: tm, y0: y0 };
  }

  // Capa 3 completa: todas las escalas de la cara.
  function escalas(ctx) {
    ctx.g.franjas.forEach(function (f) { escala(ctx, f); });
  }

  function yPx(ctx, mm) { return ctx.y0 + mm * ctx.v.py; }
  function xPx(ctx, u) { return View.uToX(ctx.v, u); }

  // Capa 1: estatores y reglilla. Las rendijas quedan del color de fondo.
  function fondos(ctx) {
    var g = ctx.g, cu = Layout.U.cuerpo, s = ctx.e.slideU;
    noStroke();
    fill(ctx.tm.cuerpo);
    [g.upperStator, g.lowerStator].forEach(function (r) {
      rect(xPx(ctx, cu[0]), yPx(ctx, r[0]), xPx(ctx, cu[1]) - xPx(ctx, cu[0]), yPx(ctx, r[1]) - yPx(ctx, r[0]));
    });
    fill(ctx.tm.reglilla);
    rect(xPx(ctx, cu[0] + s), yPx(ctx, g.slide[0]), xPx(ctx, cu[1] + s) - xPx(ctx, cu[0] + s),
         yPx(ctx, g.slide[1]) - yPx(ctx, g.slide[0]));
  }

  // Capa 6: puentes laterales, solo sobre los estatores.
  function puentes(ctx) {
    var g = ctx.g;
    noStroke();
    fill(ctx.tm.puente);
    [Layout.U.puenteIzq, Layout.U.puenteDer].forEach(function (pu) {
      [g.upperStator, g.lowerStator].forEach(function (r) {
        rect(xPx(ctx, pu[0]), yPx(ctx, r[0]), xPx(ctx, pu[1]) - xPx(ctx, pu[0]), yPx(ctx, r[1]) - yPx(ctx, r[0]));
      });
    });
  }

  // Capa 3 para una escala: marcas, números, constantes, nombre y fórmula.
  // Solo llevan número las marcas de rango 0 y 1; al hacer zoom, los
  // rangos se recalculan con la nueva densidad y aparecen más números.
  // Las marcas crecen desde el borde de anclaje; el número va justo
  // después de la punta de la marca, del lado hacia donde crece.
  function escala(ctx, franja) {
    var sc = Scales.get(franja.id);
    var desp = franja.region === 'slide' ? ctx.e.slideU : 0;
    var tinta = sc.ink === 'red' ? ctx.tm.tintaRoja : ctx.tm.tintaNegra;
    var v = ctx.v;
    var alto = (franja.y1 - franja.y0) * v.py;
    var desdeAbajo = franja.anchor === 'bottom';
    var yBorde = desdeAbajo ? yPx(ctx, franja.y1) : yPx(ctx, franja.y0);
    var sentido = desdeAbajo ? -1 : 1;

    // Intervalo visible en la u propia de la escala, dentro de su extensión.
    var vis = View.visibleU(v);
    var u0 = Math.max(vis[0] - desp, sc.extU[0]), u1 = Math.min(vis[1] - desp, sc.extU[1]);
    if (u1 <= u0) return;

    textFont(FUENTE);
    var gen = Ticks.generate(sc, u0, u1, v.rho, S_PX, {
      margen: 4,
      rangoMaxNumero: 1,
      anchoTexto: function (t, rango) { textSize(altoLetra(v, rango)); return textWidth(t); }
    });

    stroke(tinta);
    strokeWeight(1);
    gen.marcas.forEach(function (m) {
      var x = xPx(ctx, m.u + desp);
      var largo = Layout.longitudMarca(m.rango) * alto;
      line(x, yBorde, x, yBorde + sentido * largo);
    });

    noStroke();
    fill(tinta);
    textAlign(CENTER, desdeAbajo ? BOTTOM : TOP);
    gen.marcas.forEach(function (m) {
      if (m.numero === null) return;
      var x = xPx(ctx, m.u + desp);
      var largo = Layout.longitudMarca(m.rango) * alto;
      textSize(altoLetra(v, m.rango));
      text(m.numero, x, yBorde + sentido * (largo + 1));
    });

    // Constantes: marca de rango 1 y su rótulo en letra grande.
    sc.constants.forEach(function (c) {
      var u = sc.valToU(c.at);
      if (u < u0 || u > u1) return;
      var x = xPx(ctx, u + desp);
      var largo = Layout.longitudMarca(1) * alto;
      stroke(tinta);
      line(x, yBorde, x, yBorde + sentido * largo);
      noStroke();
      textSize(altoLetra(v, 0));
      text(c.label, x, yBorde + sentido * (largo + 1));
    });

    // Nombre a la izquierda y fórmula a la derecha, centrados en la franja.
    var yMedio = (yPx(ctx, franja.y0) + yPx(ctx, franja.y1)) / 2;
    textSize(altoLetra(v, 0));
    textAlign(CENTER, CENTER);
    text(sc.label, xPx(ctx, Layout.U.nombre + desp), yMedio);
    text(sc.formula, xPx(ctx, Layout.U.formula + desp), yMedio);
  }

  return { contexto: contexto, fondos: fondos, escalas: escalas, puentes: puentes, altoLetra: altoLetra };
})();
