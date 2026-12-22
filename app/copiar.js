'use strict';
// Copies the game into www/, which is what the app carries inside. The game itself lives one folder up and is
// never edited here: run this again (npm run sync does it) after any change to it.
const fs = require('fs'), path = require('path');
const from = path.join(__dirname, '..'), to = path.join(__dirname, 'www');
const DIRS = ['c', 'fonts', 'icons', 'vendor'];
fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(to);
const files = fs.readdirSync(from).filter(f => /\.(js|html|webmanifest)$/.test(f) && f !== 'sw.js');   // sw.js: the app has every file already
for (const f of files) fs.copyFileSync(path.join(from, f), path.join(to, f));
for (const d of DIRS) fs.cpSync(path.join(from, d), path.join(to, d), { recursive: true });
fs.copyFileSync(path.join(from, 'LICENSE'), path.join(to, 'LICENSE'));
if (process.env.APP_PRUEBA) {   // only for the simulators (pruebas/app-*.js): the page keeps a list of its own errors, from the first line
  const p = path.join(to, 'index.html'), keep = "<script>window.__errores=[];addEventListener('error',e=>__errores.push(String(e.message||e.target&&(e.target.src||e.target.href)||e)),true);addEventListener('unhandledrejection',e=>__errores.push('promesa: '+String(e.reason)));</script>";
  fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + keep));
}
console.log('www/: ' + files.length + ' archivos y ' + DIRS.length + ' carpetas');
