// render.js — Dibujo del cuerpo, la reglilla y las escalas.
//
// Papel del archivo: dibujar con p5, en el orden de capas de la sección
// 8.3, todo lo que no es cursor ni panel: fondo del cuerpo y de la
// reglilla, marcas, números, constantes, nombres y fórmulas de las
// escalas, los puentes laterales y la franja de vista general. Las
// marcas las decide Ticks; aquí solo se convierten a píxeles (sección
// 8.2) y se pintan.
//
// sketch.js llama las capas en orden (fondos, tinte del cursor,
// escalas, contenido ampliado del cristal, puentes, marco del cursor,
// franja de vista general), porque el cursor se intercala. El contenido
// ampliado (Cursor.ampliado) reusa fondos y escalas con otra vista.
// Convenciones: y0 es la y en px del borde superior del cuerpo; las
// medidas verticales de Layout van en mm y se convierten con p_y.

var Render = (function () {
  'use strict';

  var FUENTE = 'sans-serif';

  // Alto de letra en px para un rango (sección 6): 2.4 mm en los rangos
  // 0 y 1, 1.8 mm en los finos, nunca menos de 9 px.
  function altoLetra(vista, rango) {
    var mm = rango <= 1 ? Layout.MM.letraGrande : Layout.MM.letraChica;
    return Math.max(Layout.PX.letraMin, mm * vista.py);
  }

  // Contexto de dibujo de un cuadro: lo comparten Render y Cursor.
  // recorte, opcional, es [x0, x1] en px: las escalas solo generan las
  // marcas de ese tramo (el cristal con aumento); si falta, el canvas.
  function contexto(estado, vista, geo, tm, y0, recorte) {
    return { e: estado, v: vista, g: geo, tm: tm, y0: y0, recorte: recorte || null };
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
    estrias(ctx);
  }

  // Estrías de agarre de las perillas de micro de la reglilla (sección
  // 6): los 12 mm de cada extremo. Van solo en una tira junto a los
  // bordes superior e inferior de la reglilla, porque el nombre y la
  // fórmula de cada escala caen dentro de esos 12 mm.
  function estrias(ctx) {
    var MM = Layout.MM, g = ctx.g, s = ctx.e.slideU, cu = Layout.U.cuerpo;
    var anchoU = MM.perillaReglilla / MM.longitudEscala, pasoU = MM.estriaPaso / MM.longitudEscala;
    var ya = yPx(ctx, g.slide[0]), yb = yPx(ctx, g.slide[1]), largo = MM.estriaLargo * ctx.v.py;
    var col = color(ctx.tm.tintaNegra);
    col.setAlpha(90);
    stroke(col);
    strokeWeight(1);
    [cu[0] + s, cu[1] + s - anchoU].forEach(function (inicio) {
      for (var u = inicio + pasoU / 2; u < inicio + anchoU; u += pasoU) {
        var x = xPx(ctx, u);
        line(x, ya, x, ya + largo);
        line(x, yb - largo, x, yb);
      }
    });
    noStroke();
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
    var vis = ctx.recorte ? [View.xToU(v, ctx.recorte[0]), View.xToU(v, ctx.recorte[1])]
                          : View.visibleU(v);
    var u0 = Math.max(vis[0] - desp, sc.extU[0]), u1 = Math.min(vis[1] - desp, sc.extU[1]);
    if (u1 <= u0) return;

    textFont(FUENTE);
    var gen = Ticks.generate(sc, u0, u1, v.rho, Layout.PX.sepMarcas, {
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

  // Capa 8: franja de vista general (sección 8.6), en los 30 px de
  // arriba del canvas. Muestra el cuerpo a zoom 1, simplificado:
  // contorno, reglilla desplazada, enteros de D como marcas cortas y
  // línea del cursor; encima, el rectángulo de la parte visible en el
  // color vistaGeneral del tema. El rectángulo nunca mide menos de
  // anchoMinVisible px, para que se vea a zoom alto.
  function vistaGeneral(ctx) {
    var v = ctx.v, g = ctx.g, e = ctx.e, tm = ctx.tm, cu = Layout.U.cuerpo;
    var altoFranja = Layout.PX.franjaVista, m = Layout.PX.margenVistaGeneral;
    var y0 = m, y1 = altoFranja - m;
    function gx(u) { return View.generalUToX(v, u); }
    function gy(mm) { return y0 + (mm / g.alto) * (y1 - y0); }

    strokeWeight(1);
    stroke(tm.tintaNegra);
    fill(tm.cuerpo);
    rect(gx(cu[0]) + 0.5, y0, gx(cu[1]) - gx(cu[0]) - 1, y1 - y0);
    fill(tm.reglilla);
    rect(gx(cu[0] + e.slideU), gy(g.slide[0]), gx(cu[1] + e.slideU) - gx(cu[0] + e.slideU),
         gy(g.slide[1]) - gy(g.slide[0]));

    // Enteros de D: marcas que ocupan el alto de la franja de D.
    g.franjas.forEach(function (f) {
      if (f.id !== 'D') return;
      var D = Scales.get('D');
      for (var k = 1; k <= 10; k++) {
        var x = gx(D.valToU(k));
        line(x, gy(f.y0), x, gy(f.y1));
      }
    });

    stroke(tm.lineaCursor);
    line(gx(e.cursorU), y0, gx(e.cursorU), y1);

    var vis = View.visibleU(v);
    var xa = gx(vis[0]), xb = gx(vis[1]), minimo = Layout.PX.anchoMinVisible;
    if (xb - xa < minimo) { var c = (xa + xb) / 2; xa = c - minimo / 2; xb = c + minimo / 2; }
    var relleno = color(tm.vistaGeneral);
    relleno.setAlpha(40);
    fill(relleno);
    stroke(tm.vistaGeneral);
    strokeWeight(2);
    rect(xa, 1, xb - xa, altoFranja - 2);
  }

  return { contexto: contexto, fondos: fondos, escalas: escalas, puentes: puentes,
           vistaGeneral: vistaGeneral, altoLetra: altoLetra };
})();
