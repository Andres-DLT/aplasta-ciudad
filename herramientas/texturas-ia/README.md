# Texturas con IA

El juego ya dibuja en código un cielo y unas fachadas propias para cada ciudad (`texturas.js`). Este script genera
además, con IA y en tu propia computadora, un **cielo panorámico** y una **fachada que se repite** para cada ciudad,
pintados en acuarela para que combinen con el juego. Si existen, el juego los pone encima de lo dibujado.

## Requisitos

- Una tarjeta NVIDIA con CUDA (una RTX 5090 genera las 18 imágenes en pocos minutos).
- Python 3.10 o más nuevo.
- La primera vez descarga el modelo SDXL (unos 7 GB) de Hugging Face.

## Uso

```
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install torch --index-url https://download.pytorch.org/whl/cu128
pip install diffusers transformers accelerate safetensors pillow
python herramientas/texturas-ia/generar.py            # las nueve ciudades
python herramientas/texturas-ia/generar.py rome       # solo una
```

Deja las imágenes en `tex/` y escribe `tex/lista.json`. Abre el juego en local (`python3 -m http.server 8000`)
para verlas. Si te gustan, súbelas con un commit; si una no, bórrala de `tex/lista.json` o genera otra con
`--semilla`.

## Ajustes

- Los textos están en `prompts.json`: cambia ahí cómo se ve cada ciudad.
- En `tex/lista.json`, cada ciudad acepta `cieloK` y `fachadaK` (0 a 1): cuánto se nota la imagen sobre lo dibujado
  (0.75 y 0.6 si no se ponen).
- Con `--modelo` puedes usar otro modelo SDXL.

Las imágenes generadas son tuyas para el juego; revisa la licencia del modelo que uses.
