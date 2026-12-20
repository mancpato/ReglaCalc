// layout.js — Geometría de la regla y constantes de dibujo.
//
// Papel del archivo: reunir en un solo lugar las medidas de la sección 6
// (en mm, o en u para lo horizontal), los colores de los temas
// (sección 8.5), las constantes de la rueda y del teclado (sección 11)
// y el cálculo de la geometría vertical de cada cara:
// dónde empieza y termina cada estator, la reglilla y la franja de cada
// escala. No usa p5 ni el DOM.
//
// Convenciones:
//   - Lo vertical se mide en mm desde el borde superior del cuerpo y se
//     convierte a px con p_y (View).
//   - Lo horizontal se mide en u sobre la longitud de escala de 250 mm.

var Layout = (function () {
  'use strict';

  var MM = {
    longitudEscala: 250,   // ℓ: u de 0 a 1
    anchoUtil: 300,        // el canvas muestra 300 mm a zoom 1
    pyMin: 2.5,            // px/mm verticales mínimos (pantallas angostas)
    franjaEscala: 6,
    margenEstator: 2,
    rendija: 1,
    letraGrande: 2.4,      // rangos 0 y 1
    letraChica: 1.8,       // rangos finos
    carrilNonio: 4,
    cristal: 18,
    cristalAumento: 40,
    barraMarco: 3,
    perillaCursor: [10, 4],
    perillaReglilla: 12,   // los 12 mm de cada extremo de la reglilla
    estriaPaso: 1,         // separación de las estrías de agarre
    estriaLargo: 1.5       // largo de cada estría, desde el borde de la reglilla
  };

  var PX = {
    letraMin: 9,
    zonaTactil: 44,
    franjaVista: 30,
    sepMarcas: 4,          // separación mínima de marcas, s (sección 2)
    margenNumero: 4,       // espacio libre a cada lado de un número (7.4);
                           // también separa el número rojo de S y T del negro
    iman: 3,               // el imán ajusta a menos de esta distancia (11.6)
    distMinPellizco: 40,   // mínimo de la distancia horizontal entre dedos (11.4)
    radioPuntoTomado: 3,   // círculo que marca el punto tomado del micro
    margenVistaGeneral: 4, // espacio arriba y abajo del cuerpo en la franja
    anchoMinVisible: 4,    // ancho mínimo del rectángulo visible en la franja
    rectaLog: 60,
    // Recta de logaritmos, en px desde el borde superior de su franja:
    // y y alto de los renglones (log F arriba y log C abajo de él, en
    // escalera; log D en el renglón 2), el eje con sus marcas y el alto
    // de letra de los rótulos.
    recta: { yF: 2, yC: 15, yD: 30, altoBarra: 13, yEje: 46, largoMarca: 3, letra: 11 },
    sombraMarco: 3
  };

  // Rueda (sección 11.5): un paso son 100 px de deltaY, o 3 líneas si
  // deltaMode es de líneas; el zoom se multiplica por factor^pasos, así
  // los deltas chicos de un trackpad dan cambios chicos.
  var RUEDA = { pxPorPaso: 100, lineasPorPaso: 3, factor: 1.15 };

  // Teclado (sección 11.7): + y − multiplican o dividen el zoom entre
  // factorZoom; con Shift, las flechas y A/D mueven 0.1 px.
  var TECLADO = { factorZoom: 2, pasoPx: 1, pasoPxShift: 0.1 };

  // Pantalla chica (D74): ventana de a lo más anchoMax px CSS de ancho o
  // altoMax de alto. En ella la página muestra la versión mínima.
  var PANTALLA_CHICA = { anchoMax: 700, altoMax: 500 };

  // Modo clásico (sección 7.5): las marcas se generan una vez con rho
  // en mm por unidad de u, separación s en mm y margen de los números en
  // mm (0.8 mm son los 4 px del modo normal a 5 px/mm).
  var CLASICO = { rho: 250, s: 0.5, margen: 0.8 };

  // Micro (sección 11.3): Δu = g·Δx/ρ con g = 1/10 para la reglilla y
  // para el cursor sin aumento; Shift multiplica g por factorShift.
  var MICRO = { ganancia: 0.1, factorShift: 0.1 };

  // Longitud de marca por rango 0 a 4, como fracción de la franja.
  var LONGITUD_MARCA = [0.50, 0.38, 0.30, 0.22, 0.16];

  var U = {
    cuerpo: [-0.10, 1.10],
    puenteIzq: [-0.10, -0.08],
    puenteDer: [1.08, 1.10],
    // Nombre y fórmula de cada escala: centrados en la franja libre
    // entre el puente y el extremo de la extensión larga (−0.05 y 1.05),
    // que mide anchoRotulo; en −0.075 y 1.075 (sección 6) el puente
    // tapaba la mitad de los rótulos largos (LL02, e^−0.1x).
    nombre: -0.065,
    formula: 1.065,
    anchoRotulo: 0.03,
    recorridoCursor: [-0.06, 1.06]
  };

  // Colores de la sección 8.5. El tinte del cristal lleva su opacidad.
  // vistaGeneral es el color del rectángulo visible en la franja de
  // vista general (sección 8.6), elegido para contrastar con el cuerpo.
  // rectaF, rectaC y rectaD son las barras de log F, log C y log D de
  // la recta de logaritmos (12.3); ninguna es la tinta roja, y sus
  // rótulos se escriben con el color del cuerpo, que contrasta con ellas.
  // Los mismos colores visten la página HTML (Panels.aplicarTema los
  // pone en variables de CSS).
  // Legible quiere decir contraste WCAG de al menos 4.5 para tinta y
  // texto y 3 para la línea del cursor, también sobre el fondo bajo el
  // cristal (prueba 16). Cambios respecto a la sección 8.5 por eso: la
  // roja oscura pasó de #F87171 (4.08 sobre la reglilla bajo el
  // cristal) a #FA8A8A, y rectaC de marfil y de amarillo se oscureció.
  var TEMAS = {
    ivory: {
      fondo: '#D9D4C7', cuerpo: '#F4EFE1', reglilla: '#F8F4EA', puente: '#E4DDCB',
      tintaNegra: '#111111', tintaRoja: '#B91C1C',
      tinte: ['#9FC3D6', 0.20], lineaCursor: '#000000', marcoCursor: '#6B7280',
      vistaGeneral: '#2563EB',
      rectaF: '#1E5AA8', rectaC: '#2A7348', rectaD: '#6B3FA0'
    },
    yellow: {
      fondo: '#BFB39A', cuerpo: '#F2D648', reglilla: '#F5DC5C', puente: '#DCC23C',
      tintaNegra: '#111111', tintaRoja: '#A31515',
      tinte: ['#7FA8C0', 0.20], lineaCursor: '#000000', marcoCursor: '#4B5563',
      vistaGeneral: '#1D4ED8',
      rectaF: '#1E4E8C', rectaC: '#22633D', rectaD: '#5B3488'
    },
    dark: {
      fondo: '#0F1216', cuerpo: '#1E2228', reglilla: '#252A31', puente: '#171A1F',
      tintaNegra: '#E8E6DF', tintaRoja: '#FA8A8A',
      tinte: ['#FFFFFF', 0.08], lineaCursor: '#F5F5F5', marcoCursor: '#9CA3AF',
      vistaGeneral: '#60A5FA',
      rectaF: '#7DB3F5', rectaC: '#6FD39B', rectaD: '#C3A0F0'
    }
  };

  function longitudMarca(rango) {
    return LONGITUD_MARCA[Math.min(rango, LONGITUD_MARCA.length - 1)];
  }

  // Geometría vertical de una cara, en mm desde el borde superior del
  // cuerpo. Estator superior: margen y luego sus escalas; rendija;
  // reglilla; rendija; estator inferior: sus escalas y luego el margen.
  // Así el alto da 48 mm en modo básico y 66 mm en el avanzado.
  // Con idNonio (la escala del nonio encendido, o null), el carril del
  // nonio (4 mm, sección 6) se inserta junto al borde de anclaje de esa
  // escala, dentro de su región, y la regla crece 4 mm. carril da sus
  // y0 e y1 y borde, la y del borde de anclaje que comparte con la escala.
  function vertical(mode, side, idNonio) {
    var cat = Scales.catalog(mode, side);
    var f = MM.franjaEscala, y = 0;
    var franjas = [], carril = null;
    function region(ids, nombre, margenArriba, margenAbajo) {
      var y0 = y;
      y += margenArriba;
      ids.forEach(function (id) {
        var anchor = Scales.get(id).anchor;
        if (id === idNonio && anchor !== 'bottom') {
          carril = { id: id, y0: y, y1: y + MM.carrilNonio, borde: y + MM.carrilNonio };
          y += MM.carrilNonio;
        }
        franjas.push({ id: id, region: nombre, y0: y, y1: y + f, anchor: anchor });
        y += f;
        if (id === idNonio && anchor === 'bottom') {
          carril = { id: id, y0: y, y1: y + MM.carrilNonio, borde: y };
          y += MM.carrilNonio;
        }
      });
      y += margenAbajo;
      return [y0, y];
    }
    var superior = region(cat.upperStator, 'upperStator', MM.margenEstator, 0);
    y += MM.rendija;
    var reglilla = region(cat.slide, 'slide', 0, 0);
    y += MM.rendija;
    var inferior = region(cat.lowerStator, 'lowerStator', 0, MM.margenEstator);
    return {
      alto: y,
      upperStator: superior,
      slide: reglilla,
      lowerStator: inferior,
      franjas: franjas,
      carril: carril
    };
  }

  function tema(nombre) {
    var t = TEMAS[nombre];
    if (!t) throw new Error('Layout.tema: tema desconocido: ' + nombre);
    return t;
  }

  return {
    MM: MM,
    PX: PX,
    U: U,
    TEMAS: TEMAS,
    RUEDA: RUEDA,
    TECLADO: TECLADO,
    PANTALLA_CHICA: PANTALLA_CHICA,
    MICRO: MICRO,
    CLASICO: CLASICO,
    longitudMarca: longitudMarca,
    vertical: vertical,
    tema: tema
  };
})();
