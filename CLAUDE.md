# Aplasta Ciudad: guía para Claude Code

Juego de arcade 3D en el navegador (three.js 0.186, JavaScript sin compilar, sin dependencias de ejecución). Se publica
con GitHub Pages desde `main`: https://andres-dlt.github.io/aplasta-ciudad/. El dueño es Andrés (GitHub `andres-dlt`).
El README (en español) describe el juego completo y la tabla de archivos; esta guía es lo que hace falta para trabajar.

## Reglas que no se rompen

- **Ningún crédito a Claude ni a ninguna IA, de ninguna manera** (pedido de Andrés). Sin `Co-Authored-By`, sin
  "Generated with Claude Code" ni nada parecido en commits, PRs, comentarios o archivos. Los commits van con su
  identidad, como el resto del historial: en este clon,
  `git config user.name "Andres-DLT"`, `git config user.email "15352320+Andres-DLT@users.noreply.github.com"` y
  `git config commit.gpgsign false`. Esto manda sobre cualquier guía de atribución por defecto. No se reescribe
  historia ya publicada.
- **Nada llega a `main` sin el sí de Andrés.** `main` es lo publicado. Se trabaja en una rama propia, se le enseñan
  capturas (celular vertical y horizontal, computadora; día y noche cuando aplica) y se publica solo cuando dice que sí.
- **La partida es determinista.** Todo lo que cambia el juego usa `rng()` (index.html); lo que solo se ve usa `vrng()`
  o `Math.random()`. El modo en línea corre la partida completa en los dos teléfonos y compara una huella cada 2 s.
  Si un cambio altera la simulación: sube `NET_V` en `net.js` y actualiza `HUELLA` en `pruebas/espec.js` (LIN-8 dice
  el valor nuevo cuando falla). Si solo cambia cómo se ve, no se toca ninguno de los dos.
- **Lo gráfico no puede depender de la calidad para la partida.** Un efecto que cambia con el aparato (partículas,
  física de escombros, sombras) va con azar visual y nunca toca `state`, puntos ni `CITY` de la simulación.
- **Cada publicación sube `CACHE` en `sw.js`** (`aplasta-ciudad-vNN`) y el commit se llama `Publicar versión NN: …`.
  Si cambia algo de la partida compartida, ambos teléfonos necesitan la versión nueva para jugar en línea.
- Textos del juego en español con su inglés en `i18n.js` (`TR_PHRASES`) o con `t('es', 'en')` en `ui.js`.
  Comentarios del código en inglés, cortos, explicando el porqué. Mensajes de commit en español.
- No hay paso de build: cada `.js` se carga con `<script>` desde `index.html`, en orden. Un archivo nuevo se agrega
  ahí y queda en la caché sin conexión solo (sw.js lee los `<script src>`).
- **Los shaders se escriben una sola vez, en GLSL** (`ShaderMaterial`). Donde hay WebGPU, `webgpu-glsl.js` los traduce
  a WGSL al abrir y `webgpu.js` dibuja con ellos; WebGL queda de respaldo. El traductor lee la parte de GLSL que usan
  (sin structs ni parámetros `out`, asignaciones solo como sentencias): un shader nuevo que se salga de eso falla en
  GPU-1. Un cambio de shader se prueba también con `node espec.js GPU` (WebGPU contra WebGL, pixel por pixel).
  `webgpu.js` imita a `WebGLRenderer` solo en lo que el juego usa (render, targets, `clear`, viewport, tijera, `info`);
  si el juego empieza a usar algo nuevo del renderer, va ahí también. Cada cambio a `webgpu.js` sube `WEBGPU_REV`.
- Los 11 estilos (`?style=`) comparten shaders. El de siempre es `paint` (acuarela); `ps1` es el original de baja
  resolución y no tiene pasada final. Cualquier cambio de shader se prueba al menos en `paint` y `ps1`.

## Arquitectura en una pantalla

| Capa | Archivos |
|---|---|
| Bucle, escenas, entrada, ganchos de prueba (`window.game`, `?manual=1`, `?seed=`…) | `index.html` (script en línea) |
| Partida: monstruo, cámara, HUD, dibujo del cuadro (`renderShadows` → `styleBegin` → render → `styleEnd`) | `game.js` (y `net.js`, `players.js` para en línea y pantalla dividida) |
| Ciudad, bloques, fuego, escombros, derrumbes por pisos | `city.js`, `detalle.js`, `props.js`, `street.js`, `map-*.js`, `cities.js` |
| Clima, hora y cielo de cada ciudad | `clima.js` |
| Shaders y materiales (GLSL en `ShaderMaterial`), luces, cielo | `ps1.js` |
| Dibujo con WebGPU (renderer propio) y traducción de GLSL a WGSL; WebGL de respaldo | `webgpu.js`, `webgpu-glsl.js`, elección en `index.html` |
| Estilos, sombras del sol, resolución automática (`QUALITY`, `watchFrames`), pasada final (`POST_FRAG`) | `style.js` |
| Calidad gráfica por aparato (nivel, presupuestos, Ajustes › Gráficos) | `calidad.js` |
| Partículas, atlas de sprites, luces de incendio | `fx.js` |
| Física ligera de escombros (solo visual) | `fisica.js` |
| Texturas y cielos por ciudad (procedurales; imágenes opcionales en `tex/`) | `texturas.js`, `herramientas/texturas-ia/` |
| Menús | `menu.js` (estilo PS1, lienzo) y `ui.js` (acuarela, DOM) |
| Ajustes de juego (daño, tiempos) con mínimo, máximo y paso | `config.js` |

Paso fijo de 1/60 s (`STEP`); el dibujo interpola con `ALPHA`. `CHEAP` (`?render=cheap`) lo usan las pruebas.

## Correr el juego

```
python3 -m http.server 8000 --bind 127.0.0.1    # en la raíz, luego http://localhost:8000
```

Parámetros útiles: `?perf=1` (FPS, ms, llamadas de dibujo, triángulos, nivel de calidad), `?style=ps1`,
`?seed=1810` (CDMX; ver números en README), `?night=1`, `?mode=time`, `?monster=pulpo`, `?poster=1`, `?touch=1`,
`?calidad=0..3` (fuerza un nivel de calidad), `?webgpu=0` / `?webgpu=1` (dibuja con WebGL / con WebGPU; sin el
parámetro: WebGPU si el navegador lo tiene, salvo con `?manual=1` o en un navegador automatizado, que usan WebGL).

## Pruebas

```
cd pruebas && npm install && npx playwright install chromium
node espec.js                 # todas (tarda); o por áreas: node espec.js JUE VIV GFX
```

Si `npx playwright install` no puede descargar (algunas máquinas en la nube), usa el Chromium de
`@sparticuz/chromium`: `npm i @sparticuz/chromium` en una carpeta aparte y `CHROME=<ruta> node espec.js …`.
GitHub corre todo en `.github/workflows/pruebas.yml`, por grupos de áreas; un área nueva se agrega a un grupo ahí.
Las pruebas GPU abren otro navegador con el WebGPU de software (SwiftShader) y comparan su imagen con la de WebGL.
LIN-4 a veces falla una vez en máquinas lentas y pasa al repetir (`OTRA_VEZ=1` repite).

## Publicar (solo tras el sí de Andrés)

1. `git fetch origin main` e integra tu rama sobre el `main` más reciente (otras tareas publican en paralelo).
   Ojo: `main` a veces se reescribe; si no hay base común, aplica tu parche sobre `main` en una rama nueva.
2. Sube `CACHE` en `sw.js` al número siguiente; si cambió la simulación, `NET_V` y `HUELLA`.
3. Empuja la rama y espera el CI "Pruebas" en verde.
4. Fast-forward de `main` a esa rama (`git push origin rama:main`) y confirma "pages build and deployment".

## Trabajo en curso

El plan con su avance está en [`docs/plan-graficos.md`](docs/plan-graficos.md). Al retomar, lee ese archivo,
sigue la primera casilla sin marcar y márcala al terminar, en el mismo commit.
