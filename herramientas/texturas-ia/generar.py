#!/usr/bin/env python3
"""Genera los cielos y las fachadas de cada ciudad con IA, en tu propia máquina (pensado para una RTX 5090).

Uso:
    python -m venv .venv && source .venv/bin/activate   (en Windows: .venv\\Scripts\\activate)
    pip install torch --index-url https://download.pytorch.org/whl/cu128
    pip install diffusers transformers accelerate safetensors pillow
    python herramientas/texturas-ia/generar.py                 # todas las ciudades
    python herramientas/texturas-ia/generar.py cdmx paris      # solo esas
    python herramientas/texturas-ia/generar.py --semilla 7 --pasos 40

Escribe tex/<ciudad>-cielo.jpg (2048 x 1024), tex/<ciudad>-fachada.jpg (1024 x 1024, se repite sin costuras) y
tex/lista.json, que es lo que el juego lee (texturas.js). Para quitar una imagen, bórrala de la lista.
"""
import argparse, json, os, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, '..', '..'))
SALIDA = os.path.join(RAIZ, 'tex')


def sin_costuras(pipe):
    """Relleno circular en las convoluciones: la imagen se repite sin que se note la orilla (para las fachadas)."""
    import torch
    for m in list(pipe.unet.modules()) + list(pipe.vae.modules()):
        if isinstance(m, torch.nn.Conv2d):
            m.padding_mode = 'circular'


def con_orillas(pipe):
    import torch
    for m in list(pipe.unet.modules()) + list(pipe.vae.modules()):
        if isinstance(m, torch.nn.Conv2d):
            m.padding_mode = 'zeros'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('ciudades', nargs='*')
    ap.add_argument('--modelo', default='stabilityai/stable-diffusion-xl-base-1.0')
    ap.add_argument('--semilla', type=int, default=1810)
    ap.add_argument('--pasos', type=int, default=35)
    ap.add_argument('--guia', type=float, default=6.5)
    a = ap.parse_args()

    import torch
    from diffusers import StableDiffusionXLPipeline
    if not torch.cuda.is_available():
        sys.exit('No veo una tarjeta NVIDIA con CUDA: instala torch con soporte CUDA (ver arriba).')

    P = json.load(open(os.path.join(AQUI, 'prompts.json'), encoding='utf-8'))
    pedidas = a.ciudades or list(P['ciudades'].keys())
    os.makedirs(SALIDA, exist_ok=True)
    lista_f = os.path.join(SALIDA, 'lista.json')
    lista = json.load(open(lista_f, encoding='utf-8')) if os.path.exists(lista_f) else {}

    pipe = StableDiffusionXLPipeline.from_pretrained(a.modelo, torch_dtype=torch.float16, variant='fp16', use_safetensors=True).to('cuda')
    pipe.set_progress_bar_config(disable=False)
    g = torch.Generator('cuda')

    for c in pedidas:
        if c not in P['ciudades']:
            print('No conozco la ciudad', c); continue
        txt = P['ciudades'][c]
        ent = lista.get(c, {})
        # el cielo: panorámico, se genera a 2:1 y se sube a 2048 x 1024
        con_orillas(pipe)
        img = pipe(prompt=txt['cielo'] + ', ' + P['estilo'], negative_prompt=P['negativo'], width=1536, height=768,
                   num_inference_steps=a.pasos, guidance_scale=a.guia, generator=g.manual_seed(a.semilla)).images[0]
        img = img.resize((2048, 1024))
        img.save(os.path.join(SALIDA, c + '-cielo.jpg'), quality=88)
        ent['cielo'] = c + '-cielo.jpg'
        # la fachada: cuadrada y sin costuras
        sin_costuras(pipe)
        img = pipe(prompt=txt['fachada'] + ', ' + P['estilo'], negative_prompt=P['negativo'], width=1024, height=1024,
                   num_inference_steps=a.pasos, guidance_scale=a.guia, generator=g.manual_seed(a.semilla + 1)).images[0]
        img.save(os.path.join(SALIDA, c + '-fachada.jpg'), quality=88)
        ent['fachada'] = c + '-fachada.jpg'
        lista[c] = ent
        json.dump(lista, open(lista_f, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
        print('Listo:', c)
    print('Imágenes en', SALIDA, '· el juego las usa solas al abrirlo (texturas.js).')


if __name__ == '__main__':
    main()
