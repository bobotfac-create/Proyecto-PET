"""Animar a Pancito a partir del maestro con parca."""
from math import ceil, floor

from PIL import Image

# Cada ancla es (x, borde superior, borde inferior) de la tela.
MAESTRO = [(6, 29, 34), (13, 22, 36), (23, 17, 38), (36, 17, 42),
           (43, 13, 49), (49, 20, 48), (60, 23, 31), (62, 24, 31)]
PASO = [(21, 37, 44), (26, 30, 42), (33, 26, 43), (45, 26, 44),
        (49, 23, 49), (54, 28, 48), (63, 30, 38), (65, 31, 38)]
MANGA_X = [1, 0, 0, 0, -1, -1, -1, 0, 0, 1, 1, 1]
MANGA_Y = [0, 0, 0, 0, 0, -1, -1, -2, -3, -3, -2, -1]
CAPUCHA_Y = [0, 0, -1, -1, -1, 0, 0, 0, -1, -1, -1, 0]
# Al acostarse, el faldón sigue cubriendo la grupa y cae hacia el suelo.
ACOSTADO = [(20, 41, 48), (27, 35, 50), (36, 34, 52), (51, 35, 54),
            (56, 27, 56), (62, 31, 56), (68, 34, 47), (70, 35, 46)]
BAJADA = [
    [(21, 37, 44), (26, 30, 42), (33, 27, 44), (45, 27, 46),
     (49, 24, 49), (55, 29, 49), (63, 31, 38), (65, 32, 38)],
    [(19, 38, 46), (26, 31, 45), (34, 27, 46), (46, 29, 48),
     (51, 27, 51), (57, 32, 51), (65, 34, 42), (67, 35, 42)],
    [(18, 40, 48), (27, 34, 49), (36, 31, 51), (48, 32, 53),
     (53, 28, 54), (60, 32, 54), (66, 36, 46), (69, 36, 45)],
] + [ACOSTADO] * 4

# Anclas del faldón, el cuello y la manga en las poses clave de estirar.png.
ESTIRAMIENTO = {
    0: [(6, 36, 44), (12, 30, 41), (22, 27, 43), (33, 27, 45), (38, 24, 50), (42, 27, 49), (47, 28, 40), (49, 29, 37)],
    2: [(6, 35, 44), (12, 30, 41), (22, 27, 43), (34, 27, 46), (39, 26, 50), (43, 29, 49), (47, 31, 41), (49, 31, 38)],
    4: [(6, 34, 43), (12, 28, 41), (22, 29, 45), (34, 32, 48), (40, 34, 52), (45, 37, 53), (49, 39, 47), (50, 40, 45)],
    12: [(5, 33, 43), (11, 27, 40), (22, 29, 45), (32, 33, 50), (38, 34, 53), (43, 39, 54), (47, 41, 49), (49, 42, 47)],
    19: [(7, 33, 43), (13, 28, 41), (23, 27, 43), (35, 28, 46), (40, 26, 50), (44, 29, 50), (49, 31, 42), (50, 32, 39)],
    22: [(15, 34, 44), (21, 31, 41), (31, 28, 43), (41, 26, 44), (46, 19, 49), (49, 23, 48), (53, 26, 37), (55, 27, 35)],
    25: [(17, 37, 45), (24, 32, 43), (33, 29, 43), (40, 26, 44), (44, 19, 50), (48, 23, 49), (53, 25, 38), (55, 26, 35)],
    30: [(12, 33, 44), (19, 28, 42), (28, 26, 42), (36, 26, 43), (41, 20, 49), (46, 24, 49), (50, 26, 37), (52, 27, 35)],
    34: [(16, 37, 45), (23, 32, 43), (32, 29, 43), (39, 26, 44), (43, 19, 50), (47, 23, 48), (52, 25, 37), (54, 26, 35)],
    36: [(14, 36, 45), (20, 31, 42), (30, 29, 43), (37, 26, 44), (42, 20, 50), (46, 24, 49), (51, 26, 38), (53, 27, 35)],
    38: [(7, 36, 44), (13, 30, 41), (23, 27, 43), (34, 27, 45), (39, 24, 49), (43, 27, 48), (48, 28, 40), (50, 29, 37)],
}


def recortar_parca(maestro, original):
    # ponytail: máscara por diferencia; supone que ambos maestros comparten pose y lienzo.
    zona = (0, 0, 64, 64)
    with Image.open(original) as base:
        if maestro.size != (192, 128) or base.size != maestro.size:
            raise ValueError('Los dos sprites maestros deben tener el mismo lienzo de 192 × 128.')
        base = base.convert('RGBA').crop(zona)
    vestido = maestro.crop(zona)
    parca = Image.new('RGBA', vestido.size)
    parca.putdata([a if a[3] and a != b else (0, 0, 0, 0)
                   for a, b in zip(vestido.getdata(), base.getdata())])
    if not parca.getbbox():
        raise ValueError('La pose lateral del sprite maestro no tiene una parca visible.')
    return parca.load()


def vestir(base, parca, anclas, offset=0, ajustar_silueta=False):
    frame = base.copy()
    pixeles = frame.load()
    for (x0, t0, b0), (x1, t1, b1), (sx0, st0, sb0), (sx1, st1, sb1) in zip(
            anclas, anclas[1:], MAESTRO, MAESTRO[1:]):
        for x in range(x0, x1):
            u = (x - x0) / (x1 - x0)
            top = t0 + (t1 - t0) * u
            bottom = b0 + (b1 - b0) * u
            sx = floor(sx0 + (sx1 - sx0) * u + .5)
            st = st0 + (st1 - st0) * u
            sb = sb0 + (sb1 - sb0) * u
            for y in range(ceil(top), floor(bottom) + 1):
                sy = floor(st + (sb - st) * ((y - top) / (bottom - top)) + .5)
                pixel = parca[sx, sy]
                if pixel[3] and (not ajustar_silueta or pixeles[x - offset, y][3]):
                    pixeles[x - offset, y] = pixel
    return frame


def leer_tira(archivo, cuadros):
    with Image.open(archivo) as tira:
        if tira.size != (64 * cuadros, 64):
            raise ValueError(f'Tamaño inesperado de la lámina: {archivo}')
        tira = tira.convert('RGBA')
    return [tira.crop((i * 64, 0, (i + 1) * 64, 64)) for i in range(cuadros)]


def animar_sentado(maestro, cuadros):
    frente = maestro.crop((128, 0, 192, 64))
    frente.paste((0, 0, 0, 0), (0, 0, 10, 45))  # La pose vecina cruza un píxel de la celda.
    for cuadro in cuadros:
        # El abrigo y la capucha salen del maestro; la cola conserva su movimiento original.
        cuadro.paste(frente.crop((0, 0, 64, 45)), (0, 0))
        cuadro.paste(frente.crop((29, 45, 64, 64)), (29, 45))
    return cuadros


def animar_estiramiento(cuadros, parca):
    claves = iter(ESTIRAMIENTO)
    inicio, fin = next(claves), next(claves)
    resultado = []
    for i, cuadro in enumerate(cuadros):
        if i > fin:
            inicio, fin = fin, next(claves)
        t = (i - inicio) / (fin - inicio)
        anclas = [tuple(round(a + (b - a) * t) for a, b in zip(origen, destino))
                  for origen, destino in zip(ESTIRAMIENTO[inicio], ESTIRAMIENTO[fin])]
        for j in (1, 2, 3):
            x, arriba, abajo = anclas[j]
            anclas[j] = (x, arriba - 2, abajo)
        resultado.append(vestir(cuadro, parca, anclas, ajustar_silueta=True))
    return resultado


def respirar(maestro, lienzo, suelo):
    pose = maestro.crop((0, 76, 78, 124))
    bounds = pose.getbbox()
    if not bounds:
        raise ValueError('El sprite maestro no contiene la pose acurrucada.')
    pose = pose.crop(bounds)
    # El maestro está dibujado más grande que las poses laterales del paquete.
    pose = pose.resize((round(pose.width * .75), round(pose.height * .75)), Image.Resampling.NEAREST)
    x0, y0 = (lienzo[0] - pose.width) // 2, suelo + 1 - pose.height
    frames = []
    for amplitud in (0, 1, 2, 1):
        frame = Image.new('RGBA', lienzo)
        frame.paste(pose, (x0, y0))
        # Solo se expande el lomo: la cabeza, las patas y la cola quedan apoyadas.
        for x in range(34):
            subida = floor(amplitud * (1 - ((x - 17) / 17) ** 2) + .5)
            if not subida:
                continue
            columna = pose.crop((x, 0, x + 1, 17))
            bounds = columna.getbbox()
            if bounds:
                top = bounds[1]
                lomo = columna.crop((0, top, 1, columna.height))
                frame.paste(lomo.resize((1, lomo.height + subida), Image.Resampling.NEAREST),
                            (x0 + x, y0 + top - subida))
        frames.append(frame)
    return frames


def animar_parca(maestro, original, data, referencia, assets):
    walk = referencia['caminar']
    down = referencia['superman']
    if (len(walk) != len(MANGA_X) or len(down) != len(BAJADA) + 1
            or walk[0].size != (64, 64) or down[0].size != (96, 64)
            or referencia['cola'][0].size != down[0].size):
        raise ValueError('La parca está ajustada a los lienzos y cuadros de la referencia de Pancito.')
    with Image.open(maestro) as source:
        maestro = source.convert('RGBA')
    parca = recortar_parca(maestro, original)
    caminar = [vestir(base, parca, [
        (x + (MANGA_X[i] if j == 5 else 0), t + (CAPUCHA_Y[i] if j >= 3 else 0),
         b + (MANGA_Y[i] if j in (4, 5) else 0))
        for j, (x, t, b) in enumerate(PASO)
    ], offset=16) for i, base in enumerate(walk)]
    entrada = Image.new('RGBA', down[0].size)
    entrada.paste(caminar[0], (16, 0))
    cola = [vestir(base, parca, ACOSTADO) for base in referencia['cola']]
    superman = [entrada] + [vestir(base, parca, anclas) for base, anclas in zip(down[1:], BAJADA)]
    superman[-1] = cola[0]
    # Cambia el punto de inicio del bucle para terminar en la entrada a Superman.
    tiempos = data['animaciones']['caminar']['duraciones_ms']
    tiempos.append(tiempos.pop(0))
    suelo = data['animaciones']['caminar']['suelo_y']
    dormir = respirar(maestro, walk[0].size, suelo)
    data['animaciones']['dormir'] = {
        'ancho': dormir[0].width, 'alto': dormir[0].height, 'cuadros': len(dormir),
        'duraciones_ms': [940, 480, 660, 720], 'suelo_y': suelo, 'bucle': True,
    }
    sentado = animar_sentado(maestro, leer_tira(assets / 'sentado.png', 9))
    estirar = animar_estiramiento(leer_tira(assets / 'estirar.png', 39), parca)
    for nombre, frames, duraciones, bucle in (
            ('sentado', sentado, [120] * 9, True),
            ('estirar', estirar, [650 if i in (12, 30) else 160 for i in range(39)], False)):
        data['animaciones'][nombre] = {
            'ancho': 64, 'alto': 64, 'cuadros': len(frames), 'duraciones_ms': duraciones,
            'suelo_y': max(f.getchannel('A').getbbox()[3] - 1 for f in frames), 'bucle': bucle,
        }
    data['descripcion'] = 'Pancito con parca azul: caminar, Superman, cola, dormir, sentarse y estirarse'
    return {'caminar': caminar[1:] + caminar[:1], 'superman': superman, 'cola': cola, 'dormir': dormir,
            'sentado': sentado, 'estirar': estirar}
