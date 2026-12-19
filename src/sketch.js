// sketch.js — Programa principal de p5 (modo global).
//
// Papel del archivo: crear el canvas, leer el estado de la dirección,
// calcular la vista y dibujar cada cuadro. El dibujo se hace solo cuando
// algo cambia (noLoop y redraw, sección 8.1).
//
// En el paso 4 dibuja el cuerpo vacío: estatores, reglilla, rendijas,
// puentes y el contorno de la franja de cada escala, más los espacios
// reservados para la franja de vista general y la recta de logaritmos.
// Las escalas, el cursor y los paneles llegan en los pasos siguientes.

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
  dibujarCuerpo(tm);
}

// Cuerpo vacío de la regla, con la geometría de la sección 6.
// y0 es la y en px del borde superior del cuerpo.
function dibujarCuerpo(tm) {
  var v = Programa.vista, g = Programa.geo, e = Programa.estado;
  var y0 = Layout.PX.franjaVista;
  function y(mm) { return y0 + mm * v.py; }
  function x(u) { return View.uToX(v, u); }
  var cu = Layout.U.cuerpo;

  noStroke();
  // Estatores.
  fill(tm.cuerpo);
  rect(x(cu[0]), y(g.upperStator[0]), x(cu[1]) - x(cu[0]), y(g.upperStator[1]) - y(g.upperStator[0]));
  rect(x(cu[0]), y(g.lowerStator[0]), x(cu[1]) - x(cu[0]), y(g.lowerStator[1]) - y(g.lowerStator[0]));
  // Reglilla: mide lo mismo que el cuerpo, desplazada slideU.
  fill(tm.reglilla);
  rect(x(cu[0] + e.slideU), y(g.slide[0]), x(cu[1] + e.slideU) - x(cu[0] + e.slideU), y(g.slide[1]) - y(g.slide[0]));

  // Contorno de la franja de cada escala, tenue, para revisar la geometría.
  noFill();
  stroke(tm.tintaNegra);
  strokeWeight(1);
  drawingContext.globalAlpha = 0.15;
  g.franjas.forEach(function (f) {
    var desp = f.region === 'slide' ? e.slideU : 0;
    rect(x(0 + desp), y(f.y0), x(1 + desp) - x(0 + desp), y(f.y1) - y(f.y0));
  });
  drawingContext.globalAlpha = 1;

  // Puentes laterales: solo sobre los estatores.
  noStroke();
  fill(tm.puente);
  [Layout.U.puenteIzq, Layout.U.puenteDer].forEach(function (pu) {
    [g.upperStator, g.lowerStator].forEach(function (reg) {
      rect(x(pu[0]), y(reg[0]), x(pu[1]) - x(pu[0]), y(reg[1]) - y(reg[0]));
    });
  });
}
