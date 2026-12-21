#!/usr/bin/env python3
"""Preparar, revisar y empaquetar las animaciones de la mascota."""
import argparse
import json
import sys
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageDraw
except ImportError:
    sys.exit('Falta Pillow. Instálalo con: python3 -m pip install -r pipeline/requirements.txt')

ROOT = Path(__file__).resolve().parent.parent
REFERENCE = ROOT / 'pipeline' / 'referencia.json'
PANCITO = ROOT / 'assets Pancito'
NAMES = ('caminar', 'superman', 'cola')
ALL_CLIPS = (*NAMES, 'dormir', 'sentado', 'estirar')


def load_package(manifest):
    data = json.loads(manifest.read_text(encoding='utf-8'))
    animations = data['animaciones']
    if not set(NAMES) <= set(animations) <= set(ALL_CLIPS):
        raise ValueError('El paquete debe contener caminar, superman y cola; dormir, sentado y estirar son opcionales.')
    result = {}
    for name in (name for name in ALL_CLIPS if name in animations):
        info = animations[name]
        w, h, count = (info[key] for key in ('ancho', 'alto', 'cuadros'))
        durations = info['duraciones_ms']
        if any(type(x) is not int or x <= 0 for x in (w, h, count)):
            raise ValueError(f'{name}: dimensiones y cantidad deben ser enteros positivos.')
        if len(durations) != count or any(type(ms) is not int or ms <= 0 or ms % 10 for ms in durations):
            raise ValueError(f'{name}: se necesita una duración positiva en múltiplos de 10 ms por cuadro.')
        if type(info['suelo_y']) is not int or not 0 <= info['suelo_y'] < h or type(info['bucle']) is not bool:
            raise ValueError(f'{name}: suelo_y o bucle inválido.')
        with Image.open(manifest.parent / info['archivo']) as image:
            if image.size != (w * count, h):
                raise ValueError(f'{name}: se esperaba una lámina de {w * count} × {h}; se recibió {image.size}.')
            image = image.convert('RGBA')
        result[name] = [image.crop((i * w, 0, (i + 1) * w, h)) for i in range(count)]
        for i, frame in enumerate(result[name], 1):
            bounds = frame.getchannel('A').getbbox()
            if not bounds:
                raise ValueError(f'{name}, cuadro {i}: imagen vacía.')
            if bounds[0] == 0 or bounds[1] == 0 or bounds[2] == w or bounds[3] == h:
                print(f'Aviso: {name}, cuadro {i} toca el borde; revisar si está recortado.')
            if bounds[3] - 1 != info['suelo_y']:
                print(f'Aviso: {name}, cuadro {i} termina en y={bounds[3] - 1}; suelo indicado: {info["suelo_y"]}.')
    return data, result


def align(a, b, ya, yb):
    """Centrar lienzos sobre una misma línea de suelo sin escalar sus píxeles."""
    width = max(a.width, b.width)
    above, below = max(ya, yb), max(a.height - ya, b.height - yb)
    aligned = []
    for image, y in ((a, ya), (b, yb)):
        canvas = Image.new('RGBA', (width, above + below))
        canvas.paste(image, ((width - image.width) // 2, above - y))
        aligned.append(canvas)
    return aligned


def differences(a, b):
    # RGB oculto bajo transparencia no influye en la apariencia.
    a, b = a.copy(), b.copy()
    a.paste((0, 0, 0, 0), mask=a.getchannel('A').point(lambda n: 255 if n == 0 else 0))
    b.paste((0, 0, 0, 0), mask=b.getchannel('A').point(lambda n: 255 if n == 0 else 0))
    return sum(any(pixel) for pixel in ImageChops.difference(a, b).getdata())


def review(data, frames, output):
    animations = data['animaciones']
    lines = []
    for left, right in (('caminar', 'superman'), ('superman', 'cola')):
        a, b = align(frames[left][-1], frames[right][0], animations[left]['suelo_y'], animations[right]['suelo_y'])
        count = differences(a, b)
        lines.append(f'Unión {left} → {right}: {count} píxeles diferentes; revisar visualmente.')
    for name in ('cola', 'dormir', 'sentado'):
        if name in frames:
            a, b = frames[name][-1], frames[name][0]
            lines.append(f'Bucle {name}, último → primero: {differences(a, b)} píxeles diferentes; revisar visualmente.')
    (output / 'uniones.txt').write_text('\n'.join(lines) + '\n', encoding='utf-8')
    print('\n'.join(lines))

    for name, images in frames.items():
        info = animations[name]
        w, h = images[0].size
        scale, cols = 2, 4
        rows = (len(images) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * w * scale, rows * (h * scale + 18)), '#e6e6e6')
        draw = ImageDraw.Draw(sheet)
        previews = []
        for i, frame in enumerate(images):
            background = Image.new('RGBA', (w, h), '#e6e6e6')
            background.alpha_composite(frame)
            previews.append(background.convert('RGB').resize((w * scale, h * scale), Image.Resampling.NEAREST))
            x, y = (i % cols) * w * scale, (i // cols) * (h * scale + 18)
            draw.text((x + 3, y + 3), f'{name} {i + 1:02} · {info["duraciones_ms"][i]} ms', fill='#222222')
            sheet.paste(previews[-1], (x, y + 18))
        sheet.save(output / f'{name}-revision.png')
        previews[0].save(output / f'{name}-vista.gif', save_all=True, append_images=previews[1:],
                         duration=info['duraciones_ms'], disposal=2, optimize=False,
                         **({'loop': 0} if info['bucle'] else {}))


def write_package(data, frames, output):
    output.mkdir()
    poses = output / 'poses'
    poses.mkdir()
    for name, images in frames.items():
        info = data['animaciones'][name]
        sheet = Image.new('RGBA', (info['ancho'] * info['cuadros'], info['alto']))
        for i, frame in enumerate(images):
            sheet.paste(frame, (i * info['ancho'], 0))
        sheet.save(output / f'{name}.png')
        info['archivo'] = f'{name}.png'
        images[0].save(poses / f'{name}-inicio.png')
        images[-1].save(poses / f'{name}-final.png')
    (output / 'paquete.json').write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    review(data, frames, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('accion', choices=('preparar', 'empaquetar', 'generar-parca'))
    parser.add_argument('salida', type=Path, help='Directorio nuevo; su carpeta contenedora debe existir.')
    parser.add_argument('--paquete', type=Path, help='paquete.json editado; requerido para empaquetar')
    args = parser.parse_args()
    if args.salida.exists():
        parser.error('La salida ya existe; elige un directorio nuevo.')
    if args.accion == 'empaquetar' and not args.paquete:
        parser.error('Para empaquetar indica --paquete ruta/paquete.json.')
    if args.accion != 'empaquetar' and args.paquete:
        parser.error('--paquete solo se usa con empaquetar.')
    try:
        if args.accion == 'generar-parca':
            from parca import animar_parca

            data, referencia = load_package(PANCITO / 'referencia-pipeline' / 'paquete.json')
            frames = animar_parca(PANCITO / 'sprite-maestro-parca.png', ROOT / 'sprite maestro.png', data, referencia, ROOT / 'public' / 'assets')
        else:
            data, frames = load_package(REFERENCE if args.accion == 'preparar' else args.paquete.resolve())
        write_package(data, frames, args.salida)
    except (OSError, ValueError, KeyError, TypeError) as error:
        sys.exit(f'No se pudo crear el paquete: {error}')
    print(f'Paquete y vistas de revisión: {args.salida}')


if __name__ == '__main__':
    main()
