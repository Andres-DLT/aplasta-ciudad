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
if (process.env.APP_PRUEBA) {   // only for the simulators (pruebas/app-*.js): the pages keep a list of their errors and answer the test
  const add = '<meta charset="utf-8">\n<script>\n' + fs.readFileSync(path.join(from, 'pruebas/remoto.js'), 'utf8') + '</script>';
  for (const f of ['index.html', 'privacidad.html', 'c/index.html']) { const p = path.join(to, f), s = fs.readFileSync(p, 'utf8').replace('<meta charset="utf-8">', () => add); if (!s.includes('__errores')) throw new Error(f + ': no cupo'); fs.writeFileSync(p, s); }
}
console.log('www/: ' + files.length + ' archivos y ' + DIRS.length + ' carpetas');
