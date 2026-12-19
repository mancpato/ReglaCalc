// cursor.js — Dibujo del cursor: cristal, tinte, marco y línea.
//
// Papel del archivo: calcular dónde está el cursor en píxeles y
// dibujarlo en tres capas de la sección 8.3:
//   - capa 2 (tinte): un rectángulo del color de tinte del tema bajo el
//     cristal, entre el fondo y las marcas, para que las marcas
//     conserven su contraste;
//   - capa 4 (contenido ampliado, sección 10): con aumento Z_c > 1, el
//     cristal muestra todas las escalas con la densidad efectiva
//     rho · Z_c, centradas en la línea del cursor y recortadas al
//     rectángulo del cristal, sobre un fondo propio que tapa las marcas
//     normales;
//   - capa 5 (nonio, sección 9): con el nonio encendido, sus n + 1
//     marcas en el carril de 4 mm junto al borde de anclaje de la escala
//     elegida, o el mensaje de no disponible. Nonio.calcular decide paso,
//     sentido y posiciones; aquí solo se dibuja;
//   - capa 7 (marco): barras de 3 mm arriba y abajo del cuerpo, con su
//     sombra, la pestaña de la perilla de micro, el rótulo del aumento,
//     los bordes del cristal (1 px claro junto a 1 px oscuro) y la línea
//     del cursor.
// La línea se alinea a la malla de píxeles físicos (sección 8.4).
// También marca el punto tomado durante un micro (sección 11.3).


var Cursor = (function () {
  'use strict';

  // Geometría del cursor en px CSS. ctx viene de Render.contexto.
  function geometria(ctx) {
    var v = ctx.v, py = v.py, MM = Layout.MM;
    var anchoMm = ctx.e.cursorMag > 1 ? MM.cristalAumento : MM.cristal;
    var x = View.uToX(v, ctx.e.cursorU);
    var w = anchoMm * v.p;
    var yCuerpo0 = ctx.y0, yCuerpo1 = ctx.y0 + ctx.g.alto * py;
    var barra = MM.barraMarco * py;
    var pw = MM.perillaCursor[0] * v.p, ph = MM.perillaCursor[1] * py;
    return {
      x: x,
      izq: x - w / 2,
      der: x + w / 2,
      y0: yCuerpo0,
      y1: yCuerpo1,
      barraSup: [yCuerpo0 - barra, yCuerpo0],
      barraInf: [yCuerpo1, yCuerpo1 + barra],
      perilla: { x0: x - pw / 2, x1: x + pw / 2, y0: yCuerpo0 - barra - ph, y1: yCuerpo0 - barra }
    };
  }

  // Capa 2: tinte bajo el cristal, en toda la altura del cuerpo.
  function tinte(ctx) {
    var c = geometria(ctx), t = ctx.tm.tinte;
    var col = color(t[0]);
    col.setAlpha(255 * t[1]);
    noStroke();
    fill(col);
    rect(c.izq, c.y0, c.der - c.izq, c.y1 - c.y0);
  }

  // Capa 4: contenido ampliado del cristal (sección 10). La vista
  // ampliada tiene densidad rhoEf y convierte con
  // u = cursorU + (x − x_c)/rhoEf, x_c la línea del cursor en pantalla;
  // en la reglilla, como u ya incluye slideU, es la misma conversión que
  // u_c = cursorU − slideU de la sección 10. Se dibuja recortada al
  // cristal, con borde duro: lo que no cabe no se ve. El fondo propio es
  // primero el del canvas (rendijas y lo que cae fuera del cuerpo),
  // luego cuerpo y reglilla en la vista ampliada, y encima el tinte.
  function ampliado(ctx) {
    if (ctx.e.cursorMag <= 1) return;
    var c = geometria(ctx);
    var ca = Render.contexto(ctx.e, vistaAmpliada(ctx, c), ctx.g, ctx.tm, ctx.y0, [c.izq, c.der]);
    recortarAlCristal(c);
    noStroke();
    fill(ctx.tm.fondo);
    rect(c.izq, c.y0, c.der - c.izq, c.y1 - c.y0);
    Render.fondos(ca);
    tinte(ctx);
    Render.escalas(ca);
    drawingContext.restore();
  }

  // Vista del contenido ampliado: la de ctx con densidad rhoEf, centrada
  // en cursorU y con ese u en la x de la línea del cursor (c.x).
  function vistaAmpliada(ctx, c) {
    var va = {};
    Object.keys(ctx.v).forEach(function (k) { va[k] = ctx.v[k]; });
    va.rho = ctx.v.rhoEf;
    va.cx = c.x;
    va.centroU = ctx.e.cursorU;
    return va;
  }

  // Recorta el dibujo que sigue al rectángulo del cristal; lo deshace
  // drawingContext.restore().
  function recortarAlCristal(c) {
    drawingContext.save();
    drawingContext.beginPath();
    drawingContext.rect(c.izq, c.y0, c.der - c.izq, c.y1 - c.y0);
    drawingContext.clip();
  }

  // Capa 5: nonio (sección 9). Las marcas que recibe Nonio.calcular son
  // las de la escala dibujada: Ticks.generate con la densidad y la
  // separación de Render. Sin aumento, con rho sobre el ancho visible;
  // con aumento, con rhoEf y la conversión del cristal, sobre el ancho
  // del canvas en esa conversión (un intervalo mayor que el cristal da
  // las mismas marcas donde se traslapan, porque los bloques dependen
  // del dominio y no de la ventana), y el dibujo se recorta al cristal.
  // Las marcas van de lado a lado del carril y llegan al borde de
  // anclaje de la escala. Si el nonio no está disponible, el carril
  // muestra el motivo junto a la línea del cursor.
  function nonio(ctx) {
    var e = ctx.e, car = ctx.g.carril;
    if (!e.vernierOn || car === null) return;
    var sc = Scales.get(car.id);
    var enReglilla = ctx.g.franjas.some(function (f) { return f.id === car.id && f.region === 'slide'; });
    var desp = enReglilla ? e.slideU : 0;
    var c = geometria(ctx), aumento = e.cursorMag > 1;
    var v = aumento ? vistaAmpliada(ctx, c) : ctx.v;

    var vis = View.visibleU(v);
    var u0 = Math.max(vis[0] - desp, sc.extU[0]), u1 = Math.min(vis[1] - desp, sc.extU[1]);
    var gen = u1 > u0 ? Ticks.generate(sc, u0, u1, v.rho, Layout.PX.sepMarcas, { numeros: false })
                      : { marcas: [], bloques: [] };
    var r = Nonio.calcular(sc, gen, e.cursorU - desp, ctx.v.rhoEf);

    var py = ctx.v.py;
    var ya = ctx.y0 + car.y0 * py, yb = ctx.y0 + car.y1 * py, yBorde = ctx.y0 + car.borde * py;
    var yOpuesto = yBorde === ya ? yb : ya;
    if (!r.disponible) {
      var alto = Math.max(Layout.PX.letraMin, 0.7 * (yb - ya));
      textFont('sans-serif');
      textSize(alto);
      var medio = textWidth(r.motivo) / 2 + 4;
      noStroke();
      fill(ctx.tm.lineaCursor);
      textAlign(CENTER, CENTER);
      text(r.motivo, Math.min(width - medio, Math.max(medio, c.x)), (ya + yb) / 2);
      return;
    }
    if (aumento) recortarAlCristal(c);
    stroke(ctx.tm.lineaCursor);
    strokeWeight(1);
    r.marcas.forEach(function (m) {
      if (isNaN(m.u)) return;            // marca del sentido inverso fuera del dominio
      var x = View.uToX(v, m.u + desp);
      line(x, yOpuesto, x, yBorde);
    });
    if (aumento) drawingContext.restore();
  }

  // x de la línea alineada a píxeles físicos y su grosor en px CSS.
  // d = pixelDensity(), g = max(1, round(d)) píxeles físicos de grosor;
  // con g impar la línea se centra en un píxel físico, con g par en el
  // borde entre dos.
  function lineaAlineada(x) {
    var d = pixelDensity();
    var g = Math.max(1, Math.round(d));
    var xa = (g % 2 === 1) ? (Math.round(x * d) + 0.5) / d : Math.round(x * d) / d;
    return { x: xa, grosor: g / d };
  }

  // Capa 7: marco, perilla, bordes del cristal y línea del cursor.
  function marco(ctx) {
    var c = geometria(ctx), tm = ctx.tm;

    // Barras y pestaña de la perilla, con sombra de 3 px.
    drawingContext.save();
    drawingContext.shadowColor = 'rgba(0, 0, 0, 0.35)';
    drawingContext.shadowBlur = Layout.PX.sombraMarco;
    drawingContext.shadowOffsetY = 1;
    noStroke();
    fill(tm.marcoCursor);
    rect(c.izq, c.barraSup[0], c.der - c.izq, c.barraSup[1] - c.barraSup[0]);
    rect(c.izq, c.barraInf[0], c.der - c.izq, c.barraInf[1] - c.barraInf[0]);
    rect(c.perilla.x0, c.perilla.y0, c.perilla.x1 - c.perilla.x0, c.perilla.y1 - c.perilla.y0, 2, 2, 0, 0);
    drawingContext.restore();

    // Rótulo del aumento ("×4") en la barra superior, a la izquierda de
    // la pestaña de la perilla, en el color del cuerpo para contrastar
    // con el marco. Letra del alto de la barra, nunca menos de 9 px.
    if (ctx.e.cursorMag > 1) {
      var altoBarra = c.barraSup[1] - c.barraSup[0];
      noStroke();
      fill(tm.cuerpo);
      textFont('sans-serif');
      textSize(Math.max(Layout.PX.letraMin, 0.9 * altoBarra));
      textAlign(RIGHT, CENTER);
      text('×' + ctx.e.cursorMag, c.perilla.x0 - 3, (c.barraSup[0] + c.barraSup[1]) / 2);
    }

    // Bordes del cristal: 1 px claro por fuera junto a 1 px oscuro por dentro.
    var a = lineaAlineada(c.izq), b = lineaAlineada(c.der);
    strokeWeight(1);
    stroke(255, 255, 255, 200);
    line(a.x - 1, c.y0, a.x - 1, c.y1);
    line(b.x + 1, c.y0, b.x + 1, c.y1);
    stroke(0, 0, 0, 140);
    line(a.x, c.y0, a.x, c.y1);
    line(b.x, c.y0, b.x, c.y1);

    // Línea del cursor.
    var l = lineaAlineada(c.x);
    stroke(tm.lineaCursor);
    strokeWeight(l.grosor);
    strokeCap(SQUARE);
    line(l.x, c.y0, l.x, c.y1);
    strokeCap(ROUND);
  }

  // Capa 7: círculo en el punto tomado durante un micro (sección 11.3),
  // del color de la línea del cursor. pt = { u, y } viene de
  // Interaction.puntoTomado(); u ya incluye la posición del objeto, así
  // que el círculo se mueve con él.
  function puntoTomado(ctx, pt) {
    if (pt === null) return;
    var r = Layout.PX.radioPuntoTomado;
    stroke(ctx.tm.lineaCursor);
    strokeWeight(1.5);
    noFill();
    circle(View.uToX(ctx.v, pt.u), pt.y, 2 * r);
  }

  return { geometria: geometria, tinte: tinte, ampliado: ampliado, nonio: nonio, marco: marco, lineaAlineada: lineaAlineada,
           puntoTomado: puntoTomado };
})();
