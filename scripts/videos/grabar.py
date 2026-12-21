"""Graba los vídeos. Uso: blender -b --factory-startup -P grabar.py -- <carpeta> <modo> [ids…]
modo: `prueba` = inicio, mitad y final a tamaño pequeño; `final` = todos los fotogramas."""
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ejercicios import *
from maniqui import figura
import fichas
MUSCULOS = fichas.musculos()
a = sys.argv[sys.argv.index('--') + 1:]; carpeta, modo, ids = a[0], a[1], a[2:] or list(EJ)
FPS = 30
suave = lambda u: u * u * u * (u * (6 * u - 15) + 10)


def fotogramas(e):
    """Tiempos únicos. Los que van y vuelven se graban en una dirección y se montan después."""
    if e['ciclo']: n = round(e['seg'] * FPS); return [k / n for k in range(n)]
    n = round(e['seg'] * FPS * (.5 - e['pausa'])); return [suave(k / n) for k in range(n + 1)]


_marco = {}
def encuadre(e, asp):
    """Ajusta la cámara para que la persona y el aparato llenen la imagen en todo el recorrido, sin cortes."""
    if e['id'] in _marco: return _marco[e['id']]
    c = Cuerpo(e['mujer']); cen, az, al, _ = e['cam']; a, h = np.radians(az), np.radians(al)
    z = V(np.cos(a) * np.cos(h), np.sin(a) * np.cos(h), np.sin(h)); x = norm(np.cross(V(0, 0, 1), z)); y = np.cross(z, x); pts = []
    for t in ((0, .12, .25, .37, .5, .62, .75, .87) if e['ciclo'] else (0, .33, .66, 1)):
        bpy.ops.wm.read_factory_settings(use_empty=True); import escena as E; E._mats.clear()
        d, eq = e['f'](c, t); P = Postura(c, d); pts += [p[::7] for p, *_ in figura(P, 2.6).values()]
        if eq:
            eq(); bpy.context.view_layer.update()
            for o in bpy.context.scene.objects:
                if 'libre' not in o: pts.append(np.array([o.matrix_world @ Vector(v) for v in o.bound_box]))
    p = np.concatenate(pts); cen = np.asarray(cen, float); tx = 18 / e['focal']; ty = tx / asp; m = .90
    for _ in range(12):
        # La cámara mira a `cen` desde `dist`: se centra y se acerca hasta que todo quepa con margen.
        q = p - cen; u, v, w = q @ x, q @ y, q @ z
        lo, hi = .5, 30.
        for _ in range(40):
            D = (lo + hi) / 2; r = D - w; ok = (r > .1).all() and (np.ptp(u / r) <= 2 * tx * m) and (np.ptp(v / r) <= 2 * ty * m); lo, hi = (lo, D) if ok else (D, hi)
        D = hi; r = D - w; cen = cen + x * D * ((u / r).max() + (u / r).min()) / 2 + y * D * ((v / r).max() + (v / r).min()) / 2
    _marco[e['id']] = (tuple(cen), az, al, D); return _marco[e['id']]


def escena(e, t, ancho, alto, muestras):
    cam = encuadre(e, ancho / alto)
    plato(ancho, alto, muestras); c = Cuerpo(e['mujer']); d, eq = e['f'](c, t); P = Postura(c, d); maniqui(P, MUSCULOS[e['id']])
    if eq: eq()
    camara(*cam, focal=e['focal']); return P.d['avisos']


for i in ids:
    e = EJ[i]; os.makedirs(f'{carpeta}/{i}', exist_ok=True); t0 = time.time()
    if modo == 'prueba':
        for k, t in enumerate((0., .25, .5) if e['ciclo'] else (0., .5, 1.)):
            av = escena(e, t, 480, 360, 20); disparar(f'{carpeta}/{i}/p{k}.png')
            if av: print('AVISO', i, t, av)
    else:
        for k, t in enumerate(fotogramas(e)):
            r = f'{carpeta}/{i}/{k:04d}.png'
            if not os.path.exists(r): escena(e, t, 960, 720, 64); disparar(r)
    print('HECHO', i, round(time.time() - t0, 1))
