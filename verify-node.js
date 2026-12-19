// verify-node.js — Corre las pruebas de tests.js en la terminal.
//
// Papel del archivo: cargar, en un contexto del módulo vm de Node.js,
// los mismos scripts que carga verify.html y en el mismo orden, y
// mostrar el resultado. La lista de scripts se lee de las etiquetas
// <script src="..."> de verify.html, para que haya una sola lista.
//
// Uso: node verify-node.js
// Código de salida: 0 si todas las pruebas pasan y todos los controles
// negativos fallan; 1 en otro caso.

'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = __dirname;
const html = fs.readFileSync(path.join(raiz, 'verify.html'), 'utf8');
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
if (scripts.length === 0) {
  console.error('verify.html no tiene etiquetas <script src>.');
  process.exit(1);
}

const contexto = vm.createContext({ console });
for (const s of scripts) {
  const archivo = path.join(raiz, s);
  vm.runInContext(fs.readFileSync(archivo, 'utf8'), contexto, { filename: archivo });
}

const r = vm.runInContext('Tests.runAll()', contexto);

console.log('Scripts: ' + scripts.join(', '));
console.log('');
for (const p of r.pruebas) {
  console.log((p.pasa ? '✓' : '✗') + ' ' + p.id + '. ' + p.nombre);
  console.log('    esperado:   ' + p.esperado);
  console.log('    obtenido:   ' + p.obtenido);
  console.log('    tolerancia: ' + p.tolerancia);
}
console.log('');
console.log('Controles negativos (cada uno debe fallar):');
for (const c of r.controles) {
  console.log((c.falla ? '✓ falla ' : '✗ NO FALLA ') + 'prueba ' + c.id + ' con ' + c.defecto);
  console.log('    obtenido:   ' + c.obtenido);
}
const aprobadas = r.pruebas.filter(p => p.pasa).length;
const fallidos = r.controles.filter(c => c.falla).length;
console.log('');
console.log('Pruebas aprobadas: ' + aprobadas + ' de ' + r.pruebas.length +
            '. Controles que fallan: ' + fallidos + ' de ' + r.controles.length + '.');
console.log(r.aprobado ? 'RESULTADO: APROBADO' : 'RESULTADO: NO APROBADO');
process.exit(r.aprobado ? 0 : 1);
