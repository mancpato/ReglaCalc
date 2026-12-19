// sketch.js — Programa principal de p5 (modo global).
//
// Papel del archivo: crear el canvas, leer el estado de la dirección,
// calcular la vista y dibujar cada cuadro. El dibujo se hace solo cuando
// algo cambia (noLoop y redraw, sección 8.1).
//
// El dibujo de la regla lo hace Render; el cursor y los paneles llegan
// en los pasos siguientes. Arriba queda reservada la franja de vista
// general y abajo la recta de logaritmos.

var Programa = {
  estado: null,     // AppState normalizado
  vista: null,      // resultado de View.compute
  geo: null         // resultado de Layout.vertical
};

// Ancho disponible para el canvas: el del contenedor.
function anchoDisponible() {
  var cont = document.getElementById('regla');
  return Math.max(200, Math.floor(cont.clientWidth));
}

// Recalcula la vista y la geometría, y ajusta el alto del canvas.
function recalcular() {
  var e = Programa.estado;
  var ancho = anchoDisponible();
  e.viewCenterU = View.clampCenter(e, ancho);
  Programa.vista = View.compute(e, ancho);
  Programa.geo = Layout.vertical(e.mode, e.side);
  var alto = Layout.PX.franjaVista + Math.ceil(Programa.geo.alto * Programa.vista.py) +
             (e.panelLogLine ? Layout.PX.rectaLog : 0);
  return { ancho: ancho, alto: alto };
}

function setup() {
  Programa.estado = State.fromFragment(window.location.hash);
  var t = recalcular();
  var c = createCanvas(t.ancho, t.alto);
  c.parent('regla');
  c.elt.setAttribute('tabindex', '0');
  noLoop();
}

function windowResized() {
  var t = recalcular();
  resizeCanvas(t.ancho, t.alto);
  redraw();
}

function draw() {
  var tm = Layout.tema(Programa.estado.theme);
  background(tm.fondo);
  Render.dibujar(Programa.estado, Programa.vista, Programa.geo, tm, Layout.PX.franjaVista);
}
