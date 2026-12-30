# Plan: gráficos al máximo sin trabarse en celular

Pedido de Andrés (30 dic 2026): las cinco mejoras gráficas, con su iPhone 16 Pro Max como referencia (ahí al máximo
y fluido; en celulares modestos, ligero pero fluido), respetando los ajustes que ya existen (Gráficos altos/ligeros,
estilo PS1, clima). Se publica solo cuando él vea las capturas y diga que sí.

Rama: `graficos-al-maximo`. Marca cada casilla en el mismo commit que la termina.

## 0. Repo listo para Claude Code
- [x] `CLAUDE.md` con arquitectura, reglas, cómo correr, probar y publicar
- [x] Este plan

## 1. Calidad automática por aparato (`calidad.js`)
Niveles 0 a 3 (ligero, medio, alto, máximo). Arranca con una estimación por aparato (pantalla, núcleos, memoria,
nombre del GPU, si hay WebGPU) y luego mide los cuadros por segundo: baja un nivel si va lento unos segundos y sube
uno si va sobrado un buen rato. Cada nivel fija un presupuesto: tamaño y suavidad del mapa de sombras, cada cuántos
cuadros se redibuja, partículas, humo, pedazos con física y qué efectos de postproceso corren. La resolución sigue
con su propio ajuste fino (`QUALITY` en `style.js`).
- [x] Niveles y presupuestos; estimación inicial; `?calidad=` para forzarlo
- [x] Medición de FPS que sube y baja el nivel (sin saltos: espera entre cambios)
- [x] Ajustes › Gráficos: AUTOMÁTICO (nuevo, el de inicio), ALTOS, LIGEROS
- [x] `?perf=1` muestra el nivel
- [ ] Pruebas GFX-*

## 2. WebGPU con respaldo a WebGL
Todo el dibujo usa `ShaderMaterial` con GLSL (ps1.js, style.js, clima.js, evolucion.js). El `WebGPURenderer` de
three.js no acepta GLSL: pasar el dibujo a WebGPU es reescribir cada shader en TSL. Paso 1 (este trabajo): detectar
WebGPU y usarlo como pista para el nivel inicial de calidad, y pedir el GPU de alto rendimiento en computadora.
Paso 2 (tarea aparte, si Andrés la quiere): portar los shaders a TSL y cargar `three.webgpu.js` donde exista.
- [x] Detección de WebGPU y pista para el nivel inicial
- [x] `powerPreference` según el aparato
- [ ] (Aparte) Puerto de shaders a TSL

## 3. Postproceso de cine (en `POST_FRAG`, solo estilos con pasada final)
- [x] Brillo (bloom) solo en lo que arde: fuego, explosiones, rayo; cálido y suave para la acuarela
- [x] Sombras suaves en esquinas (oclusión ambiental barata con la profundidad)
- [x] Desenfoque de fondo en el modo foto (enfoque en el monstruo; ajustable)
- [x] Color propio de cada ciudad (tono, saturación, luz y sombra): `GRADE` en `style.js`

## 4. Destrucción con física real ligera (`fisica.js`, solo visual)
- [x] Pedazos con cuerpo: caen, chocan entre sí, se apilan y ruedan (cajas como esferas con fricción)
- [x] Chocan con el suelo, los edificios en pie y los coches (abollan y se aplastan)
- [x] Presupuesto por nivel de calidad; nada toca la simulación (en línea sigue igual)

## 5. Texturas y cielos por ciudad
- [x] Cielos pintados por ciudad: nubes, bruma y color propios (procedural, en el shader del cielo)
- [x] Fachadas y letreros con variaciones por ciudad (procedural)
- [x] `herramientas/texturas-ia/`: prompts y script para generarlas con IA en la RTX 5090; el juego las usa si están en `tex/`

## 6. Cerrar
- [x] Pruebas completas en local y CI verde
- [x] Capturas: iPhone vertical y horizontal, computadora, día y noche, en `/mnt/project-files/aplasta-ciudad/graficos/`
- [x] Sí de Andrés → integrar con `main`, subir `CACHE`, publicar (versión 50, junto con el fuego que se propaga)

## Notas
- La física cambia el orden del azar visual de los escombros, que entra en la huella del modo en línea: `NET_V` sube
  (11 en esta rama) y `HUELLA` cambia. Al integrar con `main`, `NET_V` = el de `main` + 1 y `HUELLA` según LIN-8.
- La rama lleva aplicados los dos commits de `fuego-y-sombras` (aún sin publicar) para construir encima; si el fuego
  llega a `main`, al integrar se quedan los de `main` y este trabajo encima.
- El fuego con luz y sombras (rama `fuego-y-sombras`) trae Ajustes › Gráficos altos/ligeros (`GFX` en style.js).
  Si llega a `main` antes, este trabajo lo convierte en AUTOMÁTICO / ALTOS / LIGEROS.
