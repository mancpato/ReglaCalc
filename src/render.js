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
// Marcas de una escala (Render.marcas): en modo normal las genera Ticks
// con la densidad de la vista; en modo clásico (sección 7.5) se generan
// una vez por escala en toda su extensión, en mm, se guardan, y el zoom
// solo las separa. Las usan el dibujo, el cristal ampliado, el imán y
// el nonio, para que todos vean las mismas marcas.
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

  // Ancho en px de un número de marca, medido con p5 en la letra de su
  // rango.
  function anchoTextoP5(v) {
    return function (t, rango) { textFont(FUENTE); textSize(altoLetra(v, rango)); return textWidth(t); };
  }

  // Marcas clásicas guardadas: clave es "modo|cara"; porEscala, el
  // resultado de Ticks.generate de cada escala. Se vacía al cambiar de
  // modo o de cara y al apagar el interruptor.
  var clasicas = { clave: null, porEscala: {} };

  // Marcas de la escala sc en [u0, u1] (u propia de la escala) para el
  // estado e y la vista v: { marcas, bloques } como Ticks.generate.
  // anchoTexto(t, rango) da el ancho en px de un número; sin él, en modo
  // normal no se deciden los números (el imán y el nonio no los usan) y
  // en modo clásico se mide con p5.
  // Modo clásico: rho y s en mm (Layout.CLASICO), en toda la extensión de
  // la escala, y los anchos de texto en mm (px divididos entre p, que no
  // depende del zoom), para que los números también queden fijos. Se
  // devuelve la lista guardada, recortada a [u0, u1], con todos sus
  // bloques.
  function marcas(e, v, sc, u0, u1, anchoTexto) {
    if (!e.classicTicks) {
      clasicas = { clave: null, porEscala: {} };
      var op = anchoTexto ? { margen: Layout.PX.margenNumero, rangoMaxNumero: 1, anchoTexto: anchoTexto }
                          : { numeros: false };
      return Ticks.generate(sc, u0, u1, v.rho, Layout.PX.sepMarcas, op);
    }
    var clave = e.mode + '|' + e.side;
    if (clasicas.clave !== clave) clasicas = { clave: clave, porEscala: {} };
    var g = clasicas.porEscala[sc.id];
    if (!g) {
      var medir = anchoTexto || anchoTextoP5(v), p = v.p, K = Layout.CLASICO;
      g = Ticks.generate(sc, sc.extU[0], sc.extU[1], K.rho, K.s, {
        margen: K.margen,
        rangoMaxNumero: 1,
        anchoTexto: function (t, rango) { return medir(t, rango) / p; }
      });
      clasicas.porEscala[sc.id] = g;
    }
    return {
      marcas: g.marcas.filter(function (m) { return m.u >= u0 && m.u <= u1; }),
      bloques: g.bloques
    };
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
  // En S y T, el número rojo 90° − θ (m.complemento, sección 5.1) va a
  // la derecha del negro, tras el margen con que Ticks reservó el par:
  // 4 px en modo normal, 0.8 mm a zoom 1 en el clásico.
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
    var gen = marcas(ctx.e, v, sc, u0, u1, anchoTextoP5(v));

    stroke(tinta);
    strokeWeight(1);
    gen.marcas.forEach(function (m) {
      var x = xPx(ctx, m.u + desp);
      var largo = Layout.longitudMarca(m.rango) * alto;
      line(x, yBorde, x, yBorde + sentido * largo);
    });

    noStroke();
    var vertical = desdeAbajo ? BOTTOM : TOP;
    var margenRojo = ctx.e.classicTicks ? Layout.CLASICO.margen * v.p : Layout.PX.margenNumero;
    gen.marcas.forEach(function (m) {
      if (m.numero === null) return;
      var x = xPx(ctx, m.u + desp);
      var y = yBorde + sentido * (Layout.longitudMarca(m.rango) * alto + 1);
      textSize(altoLetra(v, m.rango));
      fill(tinta);
      textAlign(CENTER, vertical);
      text(m.numero, x, y);
      if (m.complemento !== null) {
        fill(ctx.tm.tintaRoja);
        textAlign(LEFT, vertical);
        text(m.complemento, x + textWidth(m.numero) / 2 + margenRojo, y);
      }
    });
    fill(tinta);
    textAlign(CENTER, vertical);

    // Números forzados (forcedLabels): siempre llevan número, en letra
    // grande, en la punta de su marca (rango 0 si no está entre las
    // marcas generadas) y, en S y T, con su rojo 90° − θ. Ticks ya les
    // reservó el lugar antes que a los demás.
    (sc.forcedLabels || []).forEach(function (f) {
      var u = sc.valToUExact(f.n, f.e);
      if (u < u0 || u > u1) return;
      var rango = 0;
      gen.marcas.forEach(function (m) { if (Math.abs(m.u - u) < 1e-12) rango = m.rango; });
      var x = xPx(ctx, u + desp), t = Util.decToString(f.n, f.e);
      var y = yBorde + sentido * (Layout.longitudMarca(rango) * alto + 1);
      textSize(altoLetra(v, 0));
      text(t, x, y);
      if (sc.complementLabels) {
        var c = Util.decSub({ n: 90, e: 0 }, f);
        fill(ctx.tm.tintaRoja);
        textAlign(LEFT, vertical);
        text(Util.decToString(c.n, c.e), x + textWidth(t) / 2 + margenRojo, y);
        fill(tinta);
        textAlign(CENTER, vertical);
      }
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
    var yMedio = (yPx(ctx, franja.y0) + yPx(ctx, franja.y1)) / 2, U = Layout.U;
    rotulo(ctx, sc.label, U.nombre + desp, U.puenteIzq[1] + desp, sc.extU[0] + desp, yMedio);
    rotulo(ctx, sc.formula, U.formula + desp, sc.extU[1] + desp, U.puenteDer[0] + desp, yMedio);
  }

  // Nombre o fórmula de una escala, en la letra grande. Va centrado en
  // uc, pero se corre para quedar dentro del tramo libre [ua, ub] (en u,
  // con el margen de los números a cada lado): entre el puente y el
  // extremo de la escala. Si no cabe, se achica la letra hasta 9 px.
  // Una fórmula "e^0.1x" se escribe con el exponente en letra menor y
  // levantado.
  function rotulo(ctx, t, uc, ua, ub, y) {
    var m = Layout.PX.margenNumero;
    var a = xPx(ctx, ua) + m, b = xPx(ctx, ub) - m;
    var partes = t.split('^'), base = partes[0], exp = partes[1] || '';
    var alto = altoLetra(ctx.v, 0);
    function medir(h) {
      textSize(h);
      var wb = textWidth(base);
      textSize(Math.max(Layout.PX.letraMin, 0.7 * h));
      return { h: h, wb: wb, w: wb + (exp ? textWidth(exp) : 0) };
    }
    var d = medir(alto);
    if (d.w > b - a && d.h > Layout.PX.letraMin) d = medir(Math.max(Layout.PX.letraMin, d.h * (b - a) / d.w));
    var x = Math.max(a, Math.min(b - d.w, xPx(ctx, uc) - d.w / 2));
    textAlign(LEFT, CENTER);
    textSize(d.h);
    text(base, x, exp ? y + 0.15 * d.h : y);
    if (exp) {
      textSize(Math.max(Layout.PX.letraMin, 0.7 * d.h));
      text(exp, x + d.wb, y - 0.3 * d.h);
    }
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

  // Capa 8: recta de logaritmos (sección 12.3) en la franja de 60 px
  // que empieza en y. Lo que se dibuja lo calcula Panels.recta, sin p5:
  // el tramo [0, 1] resaltado con el color del cuerpo, las barras (log F
  // y, seguida, log C en el renglón 1, en escalera porque con F < 1 se
  // traslapan; log D en el renglón 2), sus rótulos si caben y el eje
  // con las marcas cada 0.1. No responde al puntero.
  function rectaLog(ctx, y) {
    var tm = ctx.tm, P = Layout.PX.recta, h = P.letra;
    textFont(FUENTE);
    textSize(h);
    var r = Panels.recta(ctx.e, ctx.v, { anchoTexto: function (t) { return textWidth(t); } });
    noStroke();
    if (r.tramo) {
      fill(tm.cuerpo);
      rect(r.tramo[0], y, r.tramo[1] - r.tramo[0], Layout.PX.rectaLog);
    }
    var yRenglon = { F: P.yF, C: P.yC, D: P.yD }, colores = { F: tm.rectaF, C: tm.rectaC, D: tm.rectaD };
    textAlign(CENTER, CENTER);
    r.barras.forEach(function (b) {
      var x0 = Math.min(b.xIni, b.xFin), w = Math.abs(b.xFin - b.xIni);
      if (w <= 0) return;
      var yb = y + yRenglon[b.id];
      fill(colores[b.id]);
      rect(x0, yb, w, P.altoBarra);
      if (b.rotuloVisible) {
        fill(tm.cuerpo);
        text(b.rotulo, x0 + w / 2, yb + P.altoBarra / 2);
      }
    });
    stroke(tm.tintaNegra);
    strokeWeight(1);
    line(0, y + P.yEje, ctx.v.ancho, y + P.yEje);
    textAlign(CENTER, TOP);
    r.marcas.forEach(function (m) {
      stroke(tm.tintaNegra);
      line(m.x, y + P.yEje, m.x, y + P.yEje + P.largoMarca);
      noStroke();
      fill(tm.tintaNegra);
      text(m.texto, m.x, y + P.yEje + P.largoMarca);
    });
  }

  return { contexto: contexto, marcas: marcas, fondos: fondos, escalas: escalas, puentes: puentes,
           vistaGeneral: vistaGeneral, rectaLog: rectaLog, altoLetra: altoLetra };
})();
