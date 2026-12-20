// interaction.js — Ratón, dedo, pluma, rueda, teclado y controles.
//
// Papel del archivo: escuchar los Pointer Events y la rueda del canvas
// (sección 11.1), el teclado de la ventana (sección 11.7) y los
// controles de #controles (botones de configuración, sección 11.8, de
// modo avanzado y de volteo, botón y selector del nonio, sección 9,
// botón de marcas clásicas, sección 7.5, y selector del tema, sección
// 8.5), y cambiar el estado en
// consecuencia. El nonio y el cursor con aumento se excluyen: encender
// el nonio pone el aumento en 1 y subir el aumento con M apaga el nonio. Con un solo puntero, decide qué objeto toma el
// puntero al presionar (sección 11.2): la perilla de micro del cursor, el
// cristal, las perillas de micro de la reglilla, la reglilla, la franja
// de vista general o, con Z > 1, la vista misma. Todo cambio termina en
// Programa.actualizar, que acota la vista (sección 11.5), redibuja y
// escribe la dirección.
//
// Ganancia (sección 11.3):
//   - macro: al presionar se guarda la diferencia entre el u del punto
//     tomado y la posición del objeto, y se mantiene; el punto tomado se
//     queda bajo el puntero. Desplazar la vista hace lo mismo con el
//     centro. En la franja de vista general el centro sigue al puntero.
//   - micro: cada movimiento de Δx px mueve el objeto g·Δx/ρ, con
//     g = 1/10, o g = 1/Z_c para el cursor con aumento; Shift multiplica
//     g por 1/10. El punto tomado se marca.
//
// Imán (sección 11.6): con snapOn, al soltar un arrastre macro de la
// reglilla o del cursor se ajusta a la marca más cercana, si está a
// menos de 3 px. Las marcas son las que se dibujan (Render.marcas).
// Al soltar un micro no actúa, para no deshacer el ajuste fino.
//
// Varios dedos (sección 11.4): el control de punteros lleva la cuenta de
// los punteros presionados sobre el canvas. Un segundo puntero termina
// el arrastre donde está y empieza el pellizco, que solo cambia el zoom
// y la vista: ningún dedo mueve la reglilla ni el cursor mientras dura.
// Al levantarse o cancelarse uno de los dos dedos, el pellizco termina y
// los punteros que quedan no hacen nada hasta que se levantan todos; un
// dedo nuevo que llegue mientras tanto tampoco.
//
// El cálculo (el control de punteros, el arrastre, el pellizco y los
// ajustes del imán) recibe el estado y la vista como argumentos y no
// toca el DOM, para poder probarse en Node.js; los manejadores de
// eventos lo llaman con Programa.estado y Programa.vista.
//
// La ventana emergente "Controles" (Panels.AYUDA) describe lo que hace
// este archivo; si cambia una tecla o un gesto, cambia también ahí.
// Mientras está abierta, las teclas de la regla no actúan: solo H y Esc,
// que la cierran (el puntero no llega al canvas porque la ventana es
// modal).

var Interaction = (function () {
  'use strict';

  // Control de punteros de la página (ver nuevoControl).
  var control = null;

  // Último índice elegido con la tecla I: { cual, centro, slideU }.
  var indiceUltimo = null;

  var LIMITES = {
    cursor: [-0.06, 1.06],
    slide: [-1.05, 1.05]
  };

  // Aumentos del cursor que recorre la tecla M (sección 10).
  var AUMENTOS = [1, 2, 4, 10];

  // Escala compañera del estator para el índice de cada escala de la
  // reglilla (sección 11.6, ajuste a).
  var COMPANERA = { C: 'D', CI: 'D', CF: 'DF', CIF: 'DF', B: 'A', S: 'D', ST: 'D', T: 'D' };

  // ---------------------------------------------------------------
  // Zonas (sección 6 y 11.2), en px CSS relativos al canvas
  // ---------------------------------------------------------------

  // Posición del puntero en px CSS, relativa al canvas.
  function punto(ev, canvas) {
    var r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  }

  // ¿p cae en el rectángulo [x0, x1] × [y0, y1], agrandado alrededor de
  // su centro hasta medir al menos la zona táctil (44 × 44 px)?
  function enZonaTactil(p, x0, x1, y0, y1) {
    var z = Layout.PX.zonaTactil;
    var mx = Math.max(x1 - x0, z) / 2, my = Math.max(y1 - y0, z) / 2;
    return Math.abs(p.x - (x0 + x1) / 2) <= mx && Math.abs(p.y - (y0 + y1) / 2) <= my;
  }

  function contexto() {
    var P = Programa;
    return Render.contexto(P.estado, P.vista, P.geo, Layout.tema(P.estado.theme), P.y0);
  }

  // Perilla de micro del cursor: la pestaña sobre la barra superior.
  function enPerillaCursor(p) {
    var k = Cursor.geometria(contexto()).perilla;
    return enZonaTactil(p, k.x0, k.x1, k.y0, k.y1);
  }

  // Cristal: el cuerpo y las barras, con al menos 44 px de ancho.
  function enCristal(p) {
    var c = Cursor.geometria(contexto());
    var medio = Math.max((c.der - c.izq) / 2, Layout.PX.zonaTactil / 2);
    return Math.abs(p.x - c.x) <= medio && p.y >= c.barraSup[0] && p.y <= c.barraInf[1];
  }

  // Banda vertical de la reglilla en px.
  function bandaReglilla() {
    var P = Programa, py = P.vista.py;
    return [P.y0 + P.geo.slide[0] * py, P.y0 + P.geo.slide[1] * py];
  }

  // Perillas de micro de la reglilla: los 12 mm de cada extremo.
  function enPerillaReglilla(p) {
    var v = Programa.vista, s = Programa.estado.slideU, cu = Layout.U.cuerpo;
    var anchoU = Layout.MM.perillaReglilla / Layout.MM.longitudEscala;
    var b = bandaReglilla();
    return [cu[0] + s, cu[1] + s - anchoU].some(function (u) {
      return enZonaTactil(p, View.uToX(v, u), View.uToX(v, u + anchoU), b[0], b[1]);
    });
  }

  // Cuerpo de la reglilla: su banda vertical y su extensión horizontal.
  function enReglilla(p) {
    var v = Programa.vista, s = Programa.estado.slideU, cu = Layout.U.cuerpo;
    var b = bandaReglilla();
    return p.y >= b[0] && p.y <= b[1] &&
           p.x >= View.uToX(v, cu[0] + s) && p.x <= View.uToX(v, cu[1] + s);
  }

  // Franja de vista general: los 30 px de arriba del canvas.
  function enFranja(p) {
    return p.y >= 0 && p.y < Layout.PX.franjaVista;
  }

  // Id de la escala cuya franja contiene la y dada, o null.
  function escalaEnY(y) {
    var P = Programa, py = P.vista.py, id = null;
    P.geo.franjas.forEach(function (f) {
      if (y >= P.y0 + f.y0 * py && y <= P.y0 + f.y1 * py) id = f.id;
    });
    return id;
  }

  // Prioridad al presionar con un solo puntero (sección 11.2).
  function objetivo(p) {
    if (enPerillaCursor(p)) return 'microCursor';   // 1. micro del cursor
    if (enCristal(p)) return 'cursor';              // 2. macro del cursor
    if (enPerillaReglilla(p)) return 'microSlide';  // 3. micro de la reglilla
    if (enReglilla(p)) return 'slide';              // 4. macro de la reglilla
    if (enFranja(p)) return 'franja';               // 5. mover la vista
    if (Programa.estado.zoom > 1) return 'vista';   // 6. desplazar la vista
    return null;
  }

  // ---------------------------------------------------------------
  // Cálculo del arrastre (sin DOM)
  // ---------------------------------------------------------------

  // Objeto del estado que mueve cada arrastre: 'cursor' o 'slide'.
  function objetoDe(obj) {
    if (obj === 'cursor' || obj === 'microCursor') return 'cursor';
    if (obj === 'slide' || obj === 'microSlide') return 'slide';
    return null;
  }

  function posicion(e, objeto) {
    return objeto === 'cursor' ? e.cursorU : e.slideU;
  }

  function fijar(e, objeto, u) {
    var l = LIMITES[objeto];
    u = Math.min(l[1], Math.max(l[0], u));
    if (objeto === 'cursor') e.cursorU = u;
    else e.slideU = u;
  }

  // Ganancia micro (sección 11.3) para el objeto 'cursor' o 'slide':
  // 1/10 para la reglilla y para el cursor sin aumento; 1/Z_c para el
  // cursor con aumento, así el contenido ampliado del cristal se mueve
  // lo mismo que el puntero. Shift la multiplica por 1/10.
  function gananciaMicro(objeto, shift, e) {
    var g = (objeto === 'cursor' && e.cursorMag > 1) ? 1 / e.cursorMag : Layout.MICRO.ganancia;
    return g * (shift ? Layout.MICRO.factorShift : 1);
  }

  // Empieza un arrastre de obj con el puntero en p. Devuelve el registro
  // del arrastre (sin id de puntero).
  function iniciar(obj, p, e, v) {
    var a = { objeto: obj };
    var uBajo = View.xToU(v, p.x), o = objetoDe(obj);
    if (obj === 'vista') a.uTomado = uBajo;
    else if (obj === 'cursor' || obj === 'slide') a.diferencia = uBajo - posicion(e, o);
    else if (o !== null) { a.xPrevio = p.x; a.desfase = uBajo - posicion(e, o); a.y = p.y; }
    return a;
  }

  // Mueve lo que toma el arrastre a al punto p. shift es el estado de la
  // tecla Shift en ese evento.
  function mover(a, p, shift, e, v) {
    if (a.objeto === 'franja') {
      e.viewCenterU = View.generalXToU(v, p.x);
    } else if (a.objeto === 'vista') {
      e.viewCenterU = a.uTomado - (p.x - v.cx) / v.rho;
    } else if (a.objeto === 'cursor' || a.objeto === 'slide') {
      fijar(e, a.objeto, View.xToU(v, p.x) - a.diferencia);
    } else {
      var o = objetoDe(a.objeto);
      fijar(e, o, posicion(e, o) + gananciaMicro(o, shift, e) * (p.x - a.xPrevio) / v.rho);
      a.xPrevio = p.x;
    }
  }

  // ---------------------------------------------------------------
  // Pellizco (sección 11.4, sin DOM)
  // ---------------------------------------------------------------

  // Distancia horizontal entre dos puntos, con el mínimo de 11.4. El
  // mínimo se aplica también durante el gesto, no solo a D₀: si los dedos
  // empiezan casi alineados en vertical, con D sin mínimo el primer
  // movimiento daría Z = Z₀·D/40, un salto de zoom.
  function distancia(p1, p2) {
    return Math.max(Math.abs(p2.x - p1.x), Layout.PX.distMinPellizco);
  }

  // Empieza un pellizco con los dedos en p1 y p2: guarda D₀, Z₀ y el u
  // bajo el punto medio (u_m).
  function iniciarPellizco(p1, p2, e, v) {
    return { d0: distancia(p1, p2), z0: e.zoom, uMedio: View.xToU(v, (p1.x + p2.x) / 2) };
  }

  // Con los dedos en p1 y p2: Z = Z₀·D/D₀, acotado a [1, 10 000], y el
  // centro que deja u_m bajo el punto medio actual. Si el punto medio se
  // mueve, la vista se desplaza con él. El acotado del centro (11.5) lo
  // hace Programa.actualizar, como en los demás cambios de la vista.
  function moverPellizco(g, p1, p2, e, v) {
    var z = Math.min(10000, Math.max(1, g.z0 * distancia(p1, p2) / g.d0));
    e.zoom = z;
    e.viewCenterU = g.uMedio - ((p1.x + p2.x) / 2 - v.cx) / (v.W * z);
  }

  // ---------------------------------------------------------------
  // Control de punteros (sección 11.4, sin DOM)
  // ---------------------------------------------------------------

  // Estado de los punteros presionados:
  //   punteros: posición de cada puntero presionado, por su id;
  //   arrastre: el arrastre en curso o null. Campos según el objeto:
  //     'cursor', 'slide': diferencia (u del punto tomado − posición);
  //     'microCursor', 'microSlide': xPrevio, desfase (u del punto tomado
  //       − posición) e y, para marcar el punto tomado;
  //     'vista': uTomado; 'franja': nada más; y siempre id, el puntero;
  //   pellizco: el pellizco en curso o null, con ids (sus dos punteros);
  //   bloqueado: un gesto terminó con punteros presionados; nada responde
  //     hasta que se levantan todos.
  function nuevoControl() {
    return { punteros: {}, arrastre: null, pellizco: null, bloqueado: false };
  }

  function cuantos(c) { return Object.keys(c.punteros).length; }

  // Un puntero se presiona en p; obj es lo que tomaría según 11.2 (solo
  // cuenta si es el único puntero). Devuelve 'arrastre' o 'pellizco' si
  // empieza uno de ellos, o null si el puntero no hace nada.
  function presionar(c, id, p, obj, e, v) {
    c.punteros[id] = { x: p.x, y: p.y };
    if (c.bloqueado || c.pellizco !== null) return null;   // un tercer dedo no cuenta
    var ids = Object.keys(c.punteros);
    if (ids.length === 1) {
      if (obj === null) return null;
      c.arrastre = iniciar(obj, p, e, v);
      c.arrastre.id = id;
      return 'arrastre';
    }
    // Segundo puntero: el arrastre, si lo hay, termina donde está (sin
    // imán) y empieza el pellizco con la última posición de cada dedo.
    c.arrastre = null;
    var otro = ids[0] === String(id) ? ids[1] : ids[0];
    c.pellizco = iniciarPellizco(c.punteros[otro], c.punteros[id], e, v);
    c.pellizco.ids = [otro, String(id)];
    return 'pellizco';
  }

  // Un puntero se mueve a p. Devuelve true si cambió el estado.
  function moverPuntero(c, id, p, shift, e, v) {
    if (!(id in c.punteros)) return false;
    c.punteros[id] = { x: p.x, y: p.y };
    if (c.pellizco !== null) {
      if (c.pellizco.ids.indexOf(String(id)) < 0) return false;
      moverPellizco(c.pellizco, c.punteros[c.pellizco.ids[0]], c.punteros[c.pellizco.ids[1]], e, v);
      return true;
    }
    if (c.arrastre !== null && c.arrastre.id === id) {
      mover(c.arrastre, p, shift, e, v);
      return true;
    }
    return false;
  }

  // Un puntero se levanta (pointerup) o se cancela (pointercancel o
  // pérdida de captura): el gesto en que participa termina y el estado
  // se queda como está. Devuelve el arrastre que terminó, para que quien
  // llama aplique el imán si fue un pointerup, o null.
  function quitar(c, id) {
    if (!(id in c.punteros)) return null;
    delete c.punteros[id];
    var a = null;
    if (c.pellizco !== null && c.pellizco.ids.indexOf(String(id)) >= 0) {
      c.pellizco = null;
      c.bloqueado = true;
    } else if (c.arrastre !== null && c.arrastre.id === id) {
      a = c.arrastre;
      c.arrastre = null;
    }
    if (cuantos(c) === 0) c.bloqueado = false;
    return a;
  }

  // ---------------------------------------------------------------
  // Imán (sección 11.6, sin DOM)
  // ---------------------------------------------------------------

  // u de la marca de la escala sc más cercana a uLocal (en la u propia
  // de la escala), con las marcas que se dibujan (Render.marcas: las del
  // generador a la densidad de la vista, o las clásicas guardadas), o
  // null si no hay ninguna a menos del umbral del imán en pantalla.
  function marcaCercana(sc, uLocal, e, v) {
    var rho = v.rho, radio = Layout.PX.iman / rho;
    var u0 = Math.max(uLocal - radio, sc.extU[0]), u1 = Math.min(uLocal + radio, sc.extU[1]);
    if (!(u1 > u0)) return null;
    var gen = Render.marcas(e, v, sc, u0, u1);
    var mejor = null;
    gen.marcas.forEach(function (m) {
      if (mejor === null || Math.abs(m.u - uLocal) < Math.abs(mejor - uLocal)) mejor = m.u;
    });
    if (mejor === null || Math.abs(mejor - uLocal) * rho >= Layout.PX.iman) return null;
    return mejor;
  }

  // Ajuste de la reglilla al soltar: el menor de
  //   (a) un índice (u local 0 o 1) con la marca más cercana de la
  //       escala compañera del estator;
  //   (b) la marca más cercana a la línea del cursor, de cualquier
  //       escala de la reglilla, con la línea del cursor.
  // Solo cuentan las escalas de la cara visible. Devuelve el slideU
  // ajustado, o null si no hay ajuste a menos de 3 px.
  function ajusteReglilla(e, v) {
    var cat = Scales.catalog(e.mode, e.side);
    var estator = cat.upperStator.concat(cat.lowerStator);
    var mejor = null;
    function considerar(nuevo) {
      if (mejor === null || Math.abs(nuevo - e.slideU) < Math.abs(mejor - e.slideU)) mejor = nuevo;
    }
    // (a) Índices con la compañera. Todos los índices de la reglilla
    // están en slideU y slideU + 1; basta con cada compañera distinta.
    var companeras = {};
    cat.slide.forEach(function (id) {
      var c = COMPANERA[id];
      if (c && estator.indexOf(c) >= 0) companeras[c] = true;
    });
    Object.keys(companeras).forEach(function (id) {
      [0, 1].forEach(function (k) {
        var m = marcaCercana(Scales.get(id), e.slideU + k, e, v);
        if (m !== null) considerar(m - k);
      });
    });
    // (b) Marca de la reglilla con la línea del cursor.
    cat.slide.forEach(function (id) {
      var m = marcaCercana(Scales.get(id), e.cursorU - e.slideU, e, v);
      if (m !== null) considerar(e.cursorU - m);
    });
    return mejor;
  }

  // Ajuste del cursor al soltar: la marca más cercana de la escala id
  // (la que está bajo el puntero). Devuelve el cursorU ajustado, o null.
  function ajusteCursor(e, v, id) {
    if (id === null) return null;
    var cat = Scales.catalog(e.mode, e.side);
    var desp = cat.slide.indexOf(id) >= 0 ? e.slideU : 0;
    var m = marcaCercana(Scales.get(id), e.cursorU - desp, e, v);
    return m === null ? null : m + desp;
  }

  // ---------------------------------------------------------------
  // Manejadores de eventos
  // ---------------------------------------------------------------

  // Todo puntero presionado sobre el canvas se captura, aunque no tome
  // nada: así su pointerup llega aunque se suelte fuera, y el control no
  // se queda con un puntero que ya no existe. Con dos dedos el pellizco
  // funciona aunque el primero haya caído en una zona sin objeto.
  function alPresionar(ev) {
    var canvas = ev.currentTarget;
    var p = punto(ev, canvas);
    var solo = cuantos(control) === 0;
    var r = presionar(control, ev.pointerId, p, solo ? objetivo(p) : null,
                      Programa.estado, Programa.vista);
    canvas.setPointerCapture(ev.pointerId);
    if (r === null) return;
    ev.preventDefault();
    if (r === 'arrastre') {
      canvas.focus({ preventScroll: true, focusVisible: false });
      if (control.arrastre.objeto === 'franja') {
        mover(control.arrastre, p, ev.shiftKey, Programa.estado, Programa.vista);
      }
    }
    Programa.actualizar();          // un clic en la franja ya mueve la vista; en un
  }                                 // micro aparece el punto tomado; en un pellizco se va

  function alMover(ev) {
    var p = punto(ev, ev.currentTarget);
    if (!moverPuntero(control, ev.pointerId, p, ev.shiftKey, Programa.estado, Programa.vista)) return;
    ev.preventDefault();
    Programa.actualizar();
  }

  // Al soltar un arrastre macro con el imán encendido, se aplica el
  // ajuste de 11.6.
  function alSoltar(ev) {
    if (!(ev.pointerId in control.punteros)) return;
    var e = Programa.estado, v = Programa.vista;
    var a = quitar(control, ev.pointerId);
    if (a !== null && e.snapOn && a.objeto === 'slide') {
      var s = ajusteReglilla(e, v);
      if (s !== null) fijar(e, 'slide', s);
    } else if (a !== null && e.snapOn && a.objeto === 'cursor') {
      var c = ajusteCursor(e, v, escalaEnY(punto(ev, ev.currentTarget).y));
      if (c !== null) fijar(e, 'cursor', c);
    }
    Programa.actualizar();          // quita la marca del punto tomado
  }

  // pointercancel o pérdida de captura: el gesto termina donde está, sin
  // imán. Tras un pointerup, la pérdida de captura llega con el puntero
  // ya quitado y no hace nada.
  function alTerminar(ev) {
    if (!(ev.pointerId in control.punteros)) return;
    quitar(control, ev.pointerId);
    Programa.actualizar();
  }

  // Punto tomado del micro en curso, { u, y } con u absoluta, o null.
  function puntoTomado() {
    var a = control.arrastre;
    if (a === null || a.desfase === undefined) return null;
    return { u: posicion(Programa.estado, objetoDe(a.objeto)) + a.desfase, y: a.y };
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

  // Teclado (sección 11.7): flechas, A, D, +, −, 0, J, I, M, N, G, F y R,
  // y H, que abre o cierra la ventana de controles. Se ignora con el foco
  // en un campo de texto o con Ctrl, Alt o Meta, para no tapar los
  // atajos del navegador. Con la ventana abierta solo actúan H y Esc;
  // Esc se atiende aquí y no se deja al navegador, para que la cierre
  // por el mismo camino que H.
  function alTeclado(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var t = ev.target, tag = (t && t.tagName) ? t.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || (t && t.isContentEditable)) return;
    if (ev.key === 'h' || ev.key === 'H') {
      ev.preventDefault();
      if (Panels.ayudaAbierta()) Panels.cerrarAyuda(); else Panels.abrirAyuda();
      return;
    }
    if (Panels.ayudaAbierta()) {
      if (ev.key === 'Escape') { ev.preventDefault(); Panels.cerrarAyuda(); }
      return;
    }
    var e = Programa.estado, v = Programa.vista, T = Layout.TECLADO;
    var px = ev.shiftKey ? T.pasoPxShift : T.pasoPx;
    switch (ev.key) {
      case 'ArrowLeft': fijar(e, 'cursor', e.cursorU - px / v.rhoEf); break;
      case 'ArrowRight': fijar(e, 'cursor', e.cursorU + px / v.rhoEf); break;
      case 'a': case 'A': fijar(e, 'slide', e.slideU - px / v.rho); break;
      case 'd': case 'D': fijar(e, 'slide', e.slideU + px / v.rho); break;
      case '+': zoomEn(View.uToX(v, e.cursorU), e.zoom * T.factorZoom); break;
      case '-': zoomEn(View.uToX(v, e.cursorU), e.zoom / T.factorZoom); break;
      case '0': e.zoom = 1; break;
      case 'j': case 'J': e.viewCenterU = e.cursorU; break;
      case 'i': case 'I': ev.preventDefault(); irAIndice(); return;
      case 'm': case 'M':
        e.cursorMag = AUMENTOS[(AUMENTOS.indexOf(e.cursorMag) + 1) % AUMENTOS.length];
        if (e.cursorMag > 1) e.vernierOn = false;
        break;
      case 'n': case 'N': alternarNonio(e); break;
      case 'g': case 'G': e.snapOn = !e.snapOn; break;
      case 'f': case 'F':
        if (e.mode !== 'advanced') return;          // en básico F no hace nada
        Programa.estado = State.voltear(e);
        break;
      case 'r': case 'R':
        e.slideU = 0; e.cursorU = 0; e.zoom = 1; e.viewCenterU = 0.5;
        break;
      default: return;
    }
    ev.preventDefault();
    Programa.actualizar();
  }

  // ---------------------------------------------------------------
  // Controles del nonio en #controles (sección 9)
  // ---------------------------------------------------------------

  var botonModo = null, botonVoltear = null, botonNonio = null, selectorNonio = null, idsSelector = '', botonClasicas = null, selectorTema = null;

  // Cambia entre modo básico y avanzado. El estado pasa por
  // State.normalize, que en básico pone la cara frontal y lleva la
  // escala del nonio a D si no está en la cara nueva.
  function alternarModo() {
    var e = Programa.estado;
    e.mode = e.mode === 'basic' ? 'advanced' : 'basic';
    Programa.estado = State.normalize(e);
  }

  // Enciende o apaga el nonio; al encenderlo, el aumento pasa a 1.
  function alternarNonio(e) {
    e.vernierOn = !e.vernierOn;
    if (e.vernierOn) e.cursorMag = 1;
  }

  // Crea los botones de configuración (Exploración, Práctica y Clásica,
  // que aplican State.configurar), el de modo avanzado, el de volteo
  // (visible solo en modo avanzado), el que enciende el nonio, el
  // selector de su escala, el botón de marcas clásicas y el selector del
  // tema, que pasa por State.normalize; al final, el botón "?" que abre
  // la ventana de controles, que no toca el estado.
  // Cada cambio pasa por Programa.actualizar, que escribe la dirección.
  // Todo menos el selector del tema va en span.completa, que la versión
  // mínima oculta (D74).
  function instalarControles() {
    var barra = document.getElementById('controles');
    var cont = document.createElement('span');
    cont.className = 'completa';
    barra.appendChild(cont);
    [['exploracion', 'Exploración'], ['practica', 'Práctica'], ['clasica', 'Clásica']].forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = c[1];
      b.addEventListener('click', function () {
        Programa.estado = State.configurar(Programa.estado, c[0]);
        Programa.actualizar();
      });
      cont.appendChild(b);
      cont.appendChild(document.createTextNode(' '));
    });
    cont.appendChild(document.createTextNode('\u00a0\u00a0'));
    botonModo = document.createElement('button');
    botonModo.type = 'button';
    botonModo.textContent = 'Modo avanzado';
    botonModo.addEventListener('click', function () {
      alternarModo();
      Programa.actualizar();
    });
    botonVoltear = document.createElement('button');
    botonVoltear.type = 'button';
    botonVoltear.textContent = 'Voltear';
    botonVoltear.addEventListener('click', function () {
      Programa.estado = State.voltear(Programa.estado);
      Programa.actualizar();
    });
    botonNonio = document.createElement('button');
    botonNonio.type = 'button';
    botonNonio.textContent = 'Nonio';
    botonNonio.addEventListener('click', function () {
      alternarNonio(Programa.estado);
      Programa.actualizar();
    });
    var etiqueta = document.createElement('label');
    etiqueta.textContent = ' Escala del nonio ';
    selectorNonio = document.createElement('select');
    selectorNonio.addEventListener('change', function () {
      Programa.estado.vernierScaleId = selectorNonio.value;
      Programa.actualizar();
    });
    etiqueta.appendChild(selectorNonio);
    botonClasicas = document.createElement('button');
    botonClasicas.type = 'button';
    botonClasicas.textContent = 'Marcas clásicas';
    botonClasicas.addEventListener('click', function () {
      Programa.estado.classicTicks = !Programa.estado.classicTicks;
      Programa.actualizar();
    });
    cont.appendChild(botonModo);
    cont.appendChild(document.createTextNode(' '));
    cont.appendChild(botonVoltear);
    cont.appendChild(document.createTextNode(' '));
    cont.appendChild(botonNonio);
    cont.appendChild(etiqueta);
    cont.appendChild(document.createTextNode(' '));
    cont.appendChild(botonClasicas);
    var etTema = document.createElement('label');
    etTema.textContent = '  Tema ';
    selectorTema = document.createElement('select');
    [['ivory', 'Marfil'], ['yellow', 'Amarillo'], ['dark', 'Oscuro']].forEach(function (t) {
      var o = document.createElement('option');
      o.value = t[0];
      o.textContent = t[1];
      selectorTema.appendChild(o);
    });
    selectorTema.addEventListener('change', function () {
      Programa.estado = State.normalize(Object.assign({}, Programa.estado, { theme: selectorTema.value }));
      Programa.actualizar();
    });
    etTema.appendChild(selectorTema);
    barra.appendChild(etTema);
    cont = document.createElement('span');
    cont.className = 'completa';
    barra.appendChild(cont);
    cont.appendChild(document.createTextNode('\u00a0\u00a0'));
    var botonAyuda = document.createElement('button');
    botonAyuda.type = 'button';
    botonAyuda.textContent = '?';
    botonAyuda.title = 'Controles (H)';
    botonAyuda.setAttribute('aria-label', 'Controles');
    botonAyuda.addEventListener('click', Panels.abrirAyuda);
    cont.appendChild(botonAyuda);
  }

  // Pone los controles de acuerdo con el estado: cada botón marcado si
  // su interruptor está encendido, y en el selector las escalas de la cara
  // visible (se rehacen si cambia la cara) con la elegida.
  function sincronizarControles(e) {
    botonModo.setAttribute('aria-pressed', e.mode === 'advanced' ? 'true' : 'false');
    botonVoltear.style.display = e.mode === 'advanced' ? '' : 'none';
    botonNonio.setAttribute('aria-pressed', e.vernierOn ? 'true' : 'false');
    botonClasicas.setAttribute('aria-pressed', e.classicTicks ? 'true' : 'false');
    var ids = Scales.idsOf(e.mode, e.side);
    if (ids.join(',') !== idsSelector) {
      selectorNonio.innerHTML = '';
      ids.forEach(function (id) {
        var o = document.createElement('option');
        o.value = id;
        o.textContent = Scales.get(id).label;
        selectorNonio.appendChild(o);
      });
      idsSelector = ids.join(',');
    }
    selectorNonio.value = e.vernierScaleId;
    selectorTema.value = e.theme;
  }

  function instalar(canvas) {
    control = nuevoControl();
    instalarControles();
    canvas.addEventListener('pointerdown', alPresionar);
    canvas.addEventListener('pointermove', alMover);
    canvas.addEventListener('pointerup', alSoltar);
    canvas.addEventListener('pointercancel', alTerminar);
    canvas.addEventListener('lostpointercapture', alTerminar);
    canvas.addEventListener('wheel', alRueda, { passive: false });
    window.addEventListener('keydown', alTeclado);
  }

  return {
    instalar: instalar,
    sincronizarControles: sincronizarControles,
    puntoTomado: puntoTomado,
    // Cálculo sin DOM, expuesto para las comprobaciones en Node.js.
    iniciar: iniciar,
    mover: mover,
    iniciarPellizco: iniciarPellizco,
    moverPellizco: moverPellizco,
    nuevoControl: nuevoControl,
    presionar: presionar,
    moverPuntero: moverPuntero,
    quitar: quitar,
    ajusteReglilla: ajusteReglilla,
    ajusteCursor: ajusteCursor
  };
})();
