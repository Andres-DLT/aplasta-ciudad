// Va dentro de las páginas solo cuando se prueban en un simulador (lo ponen app/copiar.js y app-comun.js; el juego publicado no
// lo lleva): junta los errores de la página desde la primera línea y, en el iPhone, contesta lo que pregunta la prueba por una
// conexión con la misma máquina.
window.__errores = [];
addEventListener('error', function (e) { window.__errores.push(String(e.message || e.target && (e.target.src || e.target.href) || e)); }, true);
addEventListener('unhandledrejection', function (e) { window.__errores.push('promesa: ' + String(e.reason)); });
if (/iPhone/.test(navigator.userAgent)) (function une() {
  var w; try { w = new WebSocket('ws://127.0.0.1:8781'); } catch (e) { setTimeout(une, 1500); return; }
  w.onopen = function () { w.send(JSON.stringify({ hola: location.href })); };
  w.onclose = function () { setTimeout(une, 1000); };
  w.onmessage = function (m) {
    var j = JSON.parse(m.data);
    Promise.resolve().then(function () { return (0, eval)('(' + j.f + ')').apply(null, j.a); })
      .then(function (v) { w.send(JSON.stringify({ id: j.id, v: v === undefined ? null : v })); }, function (e) { w.send(JSON.stringify({ id: j.id, e: String(e) })); });
  };
})();
