// sketch.js — Programa principal de p5 (modo global).
//
// Papel del archivo: crear el canvas, leer el estado de la dirección,
// calcular la vista y dibujar cada cuadro en el orden de capas de la
// sección 8.3. El dibujo se hace solo cuando algo cambia (noLoop y
// redraw, sección 8.1). Interaction cambia el estado (arrastre, rueda,
// franja de vista general, teclado y los controles de #controles) y
// llama Programa.actualizar, que acota la vista y escribe la dirección. Si la dirección lleva ?medir, cada cuadro mide
// su tiempo de dibujo y Panels muestra la mediana y el máximo de los
// últimos 120 (criterio del hito 2: menos de 8 ms).
//
// Pantalla chica (D74, Layout.PANTALLA_CHICA): una consulta de
// matchMedia decide si la página muestra la versión mínima. Se reevalúa
// sola al cambiar el tamaño o la orientación. En la mínima, cada
// recálculo pasa el estado por State.normalize con minima, que fija los
// campos de State.MINIMA, y la clase "minima" de <html> oculta los
// controles y paneles que no aplican (style.css). Al volver a pantalla
// grande los controles reaparecen y los campos se quedan como estén.
//
// De arriba abajo el canvas tiene: la franja de vista general (30 px),
// el espacio de la pestaña de la perilla y de la barra superior del
// cursor, el cuerpo, la barra inferior del cursor y la recta de
// logaritmos (60 px, si está encendida).

var Programa = {
  estado: null,     // AppState normalizado
  vista: null,      // resultado de View.compute
  geo: null,        // resultado de Layout.vertical
  y0: 0,            // y en px del borde superior del cuerpo
  yRecta: 0,        // y en px de la franja de la recta de logaritmos
  medir: /[?&]medir\b/.test(window.location.search),
  minima: false,    // ¿pantalla chica? (versión mínima)
  tiempos: [],      // tiempos de dibujo en ms, si medir

  // Después de cambiar el estado: acota la vista, cambia el tamaño del
  // canvas si cambió su alto (el carril del nonio suma 4 mm), redibuja
  // y programa la escritura de la dirección.
  actualizar: function () {
    var t = recalcular();
    if (t.ancho !== width || t.alto !== height) resizeCanvas(t.ancho, t.alto, true);
    redraw();
    State.scheduleWrite(Programa.estado);
  }
};

// Ancho disponible para el canvas: el del contenedor.
function anchoDisponible() {
  var cont = document.getElementById('regla');
  return Math.max(200, Math.floor(cont.clientWidth));
}

// Pone o quita la versión mínima. Si se pone, cierra la ventana de
// controles.
function aplicarPantalla(chica) {
  Programa.minima = chica;
  document.documentElement.classList.toggle('minima', chica);
  if (chica) Panels.cerrarAyuda();
}

// Recalcula la vista y la geometría. Devuelve el tamaño del canvas. En
// la versión mínima, primero fija los campos de State.MINIMA; el estado
// se reemplaza solo si cambió, para no soltar referencias a él a media
// interacción.
function recalcular() {
  if (Programa.minima) {
    var n = State.normalize(Programa.estado, { minima: true });
    if (State.toFragment(n) !== State.toFragment(Programa.estado)) Programa.estado = n;
  }
  var e = Programa.estado, MM = Layout.MM;
  var ancho = anchoDisponible();
  e.viewCenterU = View.clampCenter(e, ancho);
  Programa.vista = View.compute(e, ancho);
  Programa.geo = Layout.vertical(e.mode, e.side, e.vernierOn ? e.vernierScaleId : null);
  var py = Programa.vista.py;
  Programa.y0 = Layout.PX.franjaVista + Math.ceil((MM.perillaCursor[1] + MM.barraMarco) * py);
  Programa.yRecta = Programa.y0 + Math.ceil((Programa.geo.alto + MM.barraMarco) * py) + 2;
  var alto = Programa.yRecta + (e.panelLogLine ? Layout.PX.rectaLog : 0);
  return { ancho: ancho, alto: alto };
}

function setup() {
  Programa.estado = State.fromFragment(window.location.hash);
  var P = Layout.PANTALLA_CHICA;
  var consulta = window.matchMedia('(max-width: ' + P.anchoMax + 'px), (max-height: ' + P.altoMax + 'px)');
  aplicarPantalla(consulta.matches);
  consulta.addEventListener('change', function (ev) {
    aplicarPantalla(ev.matches);
    Programa.actualizar();
  });
  var t = recalcular();
  var c = createCanvas(t.ancho, t.alto);
  c.parent('regla');
  c.elt.setAttribute('tabindex', '0');
  Interaction.instalar(c.elt);
  window.addEventListener('hashchange', alCambiarFragmento);
  noLoop();
}

// Si el fragmento cambia con la página abierta (el usuario lo edita o
// pega otro enlace en la misma pestaña), se lee y se aplica; el que
// escribió la propia página se ignora.
function alCambiarFragmento() {
  if (State.esPropio(window.location.hash)) return;
  Programa.estado = State.fromFragment(window.location.hash);
  Programa.actualizar();
}

function windowResized() {
  var t = recalcular();
  resizeCanvas(t.ancho, t.alto);
  redraw();
}

function draw() {
  var t0 = performance.now();
  var tm = Layout.tema(Programa.estado.theme);
  background(tm.fondo);
  var ctx = Render.contexto(Programa.estado, Programa.vista, Programa.geo, tm, Programa.y0);
  Render.fondos(ctx);       // capa 1
  Cursor.tinte(ctx);        // capa 2
  Render.escalas(ctx);      // capa 3
  Cursor.ampliado(ctx);     // capa 4
  Cursor.nonio(ctx);        // capa 5
  Render.puentes(ctx);      // capa 6
  Cursor.marco(ctx);        // capa 7
  Cursor.puntoTomado(ctx, Interaction.puntoTomado());
  Render.vistaGeneral(ctx); // capa 8
  if (Programa.estado.panelLogLine) Render.rectaLog(ctx, Programa.yRecta);
  Panels.actualizar(Programa.estado, Programa.vista, tm);
  Interaction.sincronizarControles(Programa.estado);
  if (Programa.medir) {
    Programa.tiempos.push(performance.now() - t0);
    if (Programa.tiempos.length > 120) Programa.tiempos.shift();
    Panels.mostrarMedicion(Programa.tiempos);
  }
}
