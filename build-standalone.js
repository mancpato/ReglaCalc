// build-standalone.js — Arma una sola página HTML con todo dentro.
//
// Uso, desde la raíz del proyecto:
//   node build-standalone.js
// Escribe dist/regla-calculo.html.
//
// Lee index.html y reemplaza cada <link rel="stylesheet" href="...">
// por un <style> con el contenido del archivo, y cada
// <script src="..."></script> por un <script> con el código dentro.
// La página resultante no necesita ningún otro archivo: abre con
// file:// y se puede subir tal cual a un sitio web.
//
// Dentro del código, la secuencia "</script" cerraría la etiqueta
// antes de tiempo; se escribe "<\/script", que en JavaScript es el
// mismo texto.

'use strict';
var fs = require('fs');
var path = require('path');

var raiz = process.cwd();
var entrada = path.join(raiz, 'index.html');
var salidaDir = path.join(raiz, 'dist');
var salida = path.join(salidaDir, 'regla-calculo.html');

function leer(rel) {
  var p = path.join(raiz, rel);
  if (!fs.existsSync(p)) {
    console.error('Falta el archivo: ' + rel);
    process.exit(1);
  }
  return fs.readFileSync(p, 'utf8');
}

var html = fs.readFileSync(entrada, 'utf8');
var incluidos = [];

// Hojas de estilo.
html = html.replace(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi, function (etiqueta) {
  var m = /\bhref=["']([^"']+)["']/i.exec(etiqueta);
  if (!m) return etiqueta;
  var css = leer(m[1]).replace(/<\/style/gi, '<\\/style');
  incluidos.push(m[1]);
  return '<style>\n/* ' + m[1] + ' */\n' + css + '\n</style>';
});

// Scripts con src.
html = html.replace(/<script\b([^>]*)\bsrc=["']([^"']+)["']([^>]*)>\s*<\/script>/gi,
  function (todo, antes, src) {
    var js = leer(src).replace(/<\/script/gi, '<\\/script');
    incluidos.push(src);
    return '<script>\n// ' + src + '\n' + js + '\n</script>';
  });

// Nada debe quedar apuntando a otro archivo.
var restos = html.match(/<script\b[^>]*\bsrc=|<link\b[^>]*\brel=["']stylesheet["']/gi);
if (restos) {
  console.error('Quedaron referencias externas: ' + restos.join(', '));
  process.exit(1);
}

if (!fs.existsSync(salidaDir)) fs.mkdirSync(salidaDir);
fs.writeFileSync(salida, html, 'utf8');

console.log('Incluidos, en orden:');
incluidos.forEach(function (f) { console.log('  ' + f); });
console.log('Escrito ' + path.relative(raiz, salida) + ': ' +
  (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0) + ' KiB');
