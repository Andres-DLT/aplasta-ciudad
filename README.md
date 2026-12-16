# Aplasta Ciudad

Eres un monstruo gigante que arrasa una ciudad costera en cuatro minutos mientras el ejército intenta detenerte. Juego de arcade en 3D con gráficos estilo PlayStation 1, hecho con JavaScript y three.js, que se juega en el navegador con teclado, pantalla táctil o control.

**Jugar:** https://andres-dlt.github.io/aplasta-ciudad/

![Aplasta Ciudad: el monstruo escupe un chorro de fuego sobre la ciudad al atardecer; las casas de madera arden y el fuego ilumina la calle](docs/screenshot.png)

## Cómo se juega

Derriba al menos el 90 % de la ciudad antes de que el reloj de 4:00 llegue a cero. Pierdes si te quedas sin vida o sin tiempo. Cada partida trae una ciudad distinta, con su número en pantalla: con R repites la misma y con N o Enter pasas a otra. Haz clic dentro del juego una vez para que reciba el teclado.

| Control | Acción |
|---|---|
| W A S D | caminar |
| Flechas, o arrastrar con el mouse | girar la cámara |
| J | golpe |
| Espacio | pisotón |
| K (mantenida) | aliento de fuego |
| P o Esc | pausa |
| M | sonido |
| V | calmar el temblor de cámara |
| R | reiniciar en la misma ciudad |
| N | otra ciudad |
| Enter o Espacio | empezar |

También se juega con un control de Xbox o PlayStation (stick izquierdo para caminar, derecho para la cámara, A golpe, B pisotón, X o gatillo derecho fuego, Start pausa, Y otra ciudad) y en el teléfono, con una palanca en pantalla y botones de golpe, pisotón y fuego; arrastrar el dedo gira la cámara.

- Cada edificio se rompe pedazo a pedazo según su material: la madera arde y pasa el fuego a la siguiente, el ladrillo aguanta varios golpes y el vidrio estalla.
- El ejército responde con soldados, tanques (el obús se avisa con una marca roja en el suelo) y helicópteros, que solo caen con fuego.
- Golpear y pisar llena la furia, que gasta el aliento de fuego. Derribar un edificio entero cura un poco.
- El cielo pasa de atardecer a noche y, al final, casi solo alumbran tus incendios; de noche los helicópteros te buscan con reflectores.
- La música chiptune se acelera en el último minuto.
- Tus 5 mejores puntajes se guardan en tu navegador, con la fecha, la ciudad y el porcentaje destruido.

## Cómo está hecho

- **Todo se dibuja en código.** No hay imágenes ni modelos externos: la ciudad, el monstruo y los vehículos son bloques con materiales procedurales, la fuente es de píxeles y el sonido y la música se sintetizan con Web Audio.
- **Efectos como en PS1:** fuego, explosiones, humo, polvo, chispas y agua son sprites de 16×16 de un atlas que se dibuja en código al arrancar, en dos grupos: uno con tramado y otro aditivo. Hasta ocho luces (incendios, el aliento, explosiones) iluminan la ciudad por vértice.
- **El look PS1** vive en un shader propio (`ps1.js`): vértices pegados a una rejilla de 384×216, texturas afines, 24 niveles de color con tramado 4×4, luz plana por vértice y niebla densa. El render se escala por números enteros, sin suavizar.
- **Simulación de paso fijo** de 1/60 s con un generador pseudoaleatorio con semilla: con las mismas entradas, la partida se repite igual. El número de la ciudad es esa semilla y también reordena las manzanas.
- **Ajuste:** todos los valores (daño, tiempos, cámara, ejército) están en `config.js`, cada uno con mínimo, máximo y paso.
- **Ganchos para pruebas automatizadas** en `index.html`: `window.game`, y los parámetros `?scene=`, `?seed=` y `?manual=1`; `?touch=1` muestra los controles táctiles y `?poster=1` quita el HUD para una imagen limpia.

| Archivo | Qué contiene |
|---|---|
| `index.html` | bucle del juego, escenas, entrada y sonido |
| `game.js` | monstruo, ronda, puntaje, cámara y pantallas |
| `city.js` | ciudad, bloques, fuego y escombros |
| `army.js` | soldados, tanques, helicópteros y depósitos de combustible |
| `ps1.js` | shader y materiales del look PS1, luces y cielo |
| `fx.js` | atlas de sprites, partículas, luces de los incendios y efectos |
| `models.js`, `font.js` | modelos de las figuras y fuente de píxeles |
| `music.js` | música chiptune |
| `pads.js` | control de consola y controles táctiles |
| `config.js` | valores de ajuste |
| `vendor/three.js` | three.js 0.186.1, empaquetado en un solo script |

## Ejecutarlo en local

No necesita instalación ni servidor: abre `index.html` en un navegador con WebGL.

## Licencia

MIT, ver [LICENSE](LICENSE). Incluye [three.js](https://threejs.org) (MIT, © three.js authors) en `vendor/`; su licencia está en [`vendor/LICENSE-three.txt`](vendor/LICENSE-three.txt).
