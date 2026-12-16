"""Imágenes de los ingredientes que se confundían. Uso: blender -b --factory-startup -P alimentos.py -- <carpeta> [ids…]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from escena import *

mezcla = lambda a, b, t: np.array(lin(a)) * (1 - np.clip(t, 0, 1))[..., None] + np.array(lin(b)) * np.clip(t, 0, 1)[..., None]


def pintado(nombre, rug=.4, capa=.2, sss=0.):
    """Material que toma el color de cada vértice."""
    m = mat(nombre, '#ffffff', rug, capa=capa, sss=sss); N = m.node_tree.nodes
    if 'pinta' not in N:
        a = N.new('ShaderNodeAttribute'); a.name = 'pinta'; a.attribute_name = 'pinta'; m.node_tree.links.new(a.outputs['Color'], N['Principled BSDF'].inputs['Base Color'])
    return m


def rejilla(p, color, material):
    """Superficie a partir de una rejilla de puntos (n, m, 3) con su color."""
    n, m = p.shape[:2]; i = np.arange(n * m).reshape(n, m); c = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4)
    o = objeto('pieza', p.reshape(-1, 3), c, material); a = o.data.attributes.new('pinta', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.broadcast_to(color, (n, m, 4)).astype(F).ravel()); return o


def revol(r, color, material, R=np.eye(3), T=(0, 0, 0), th=(0, 2 * np.pi), eje=None, n=90, m=120):
    """Gira el perfil r(u), u de 0 a 1 de abajo arriba; `r` devuelve radio y altura."""
    u = (1 - np.cos(np.linspace(0, np.pi, n))) / 2; g = np.linspace(*th, m); U, G = np.meshgrid(u, g, indexing='ij'); rr, zz = r(U, G); p = np.stack([rr * np.cos(G), rr * np.sin(G), zz], -1)
    if eje is not None: p[..., 0] += eje(U)
    return rejilla(p @ np.asarray(R).T + np.asarray(T, float), color(U, G), material)


def corte(r, color, material, R=np.eye(3), T=(0, 0, 0)):
    """Cara plana de una pieza partida por la mitad (mira a +x)."""
    u = (1 - np.cos(np.linspace(0, np.pi, 160))) / 2; s = np.linspace(-1, 1, 161); U, S = np.meshgrid(u, s, indexing='ij'); rr, zz = r(U, 0 * U)
    return rejilla(np.stack([0 * U, rr * S, zz], -1) @ np.asarray(R).T + np.asarray(T, float), color(U, S, rr, zz), material)


esfera = lambda a=1., b=1.: (lambda U, G: (a * 2 * np.sqrt(np.maximum(U * (1 - U), 0)), b * (2 * U - 1)))
fijo = lambda c: (lambda U, G: np.broadcast_to(np.array(lin(c)), U.shape + (4,)))
Rx, Ry, Rz = (lambda g: rot('x', g)), (lambda g: rot('y', g)), (lambda g: rot('z', g))
hoja = lambda c, T, R, l=.42: revol(lambda U, G: (.36 * l * np.sin(np.pi * U) ** .8, l * (2 * U - 1)), fijo(c), pintado('hoja', .45), R=np.asarray(R) @ np.diag([.22, 1, 1]), T=T)


def aguacate():
    per = lambda U, G: ((.70 - .30 * np.clip((U - .42) / .58, 0, 1) ** 1.3) * 2 * np.sqrt(np.maximum(U * (1 - U), 0)) ** .92, 1.02 * (2 * U - 1))
    piel = lambda U, G: mezcla('#1d3d18', '#33601f', .5 + .5 * np.sin(G * 9 + U * 23) * np.sin(U * 41 + G * 4))
    revol(per, piel, pintado('piel', .55, .1), Rz(150) @ Ry(8), (-.42, .55, .05))
    R = Rz(22) @ Ry(-10) @ Rx(10); T = (.35, -.42, -.12)
    def carne(U, S, rr, zz):
        d = np.minimum(rr * (1 - np.abs(S)), np.minimum(U, 1 - U) * 1.6); return np.where((d < .035)[..., None], mezcla('#24471b', '#24471b', d), mezcla('#8fc23c', '#f6eb9c', (d - .03) / .22))
    revol(per, piel, pintado('piel', .55, .1), R, T, (np.pi / 2, 3 * np.pi / 2)); corte(per, carne, pintado('carne', .5, .15), R, T)
    revol(esfera(.33, .35), lambda U, G: mezcla('#6b3516', '#9a5526', U), pintado('hueso', .35, .5), R, np.array(T) + R @ V(.02, 0, -.30))


def kiwi():
    per = esfera(.72, .86); piel = lambda U, G: mezcla('#7a5526', '#93693a', .5 + .5 * np.sin(G * 31 + U * 70) * np.sin(U * 90 - G * 13))
    revol(per, piel, pintado('piel', .85, 0), Rz(60) @ Ry(78), (-.45, .62, -.05)); R = Rz(20) @ Ry(-14); T = (.30, -.40, -.05); per = esfera(.80, .80)
    def carne(U, S, rr, zz):
        q = np.hypot(rr * S, zz) / .80; g = np.arctan2(zz, rr * S); c = mezcla('#f4f3c8', '#9ccf33', (q - .22) / .22); c = np.where((q > .5)[..., None], mezcla('#8cc62c', '#5c9a1e', (q - .5) / .4), c)
        ray = (.5 + .5 * np.cos(g * 26)) * np.exp(-((q - .5) / .2) ** 2); c = c * (1 - .35 * ray[..., None]) + np.array(lin('#e6f0a0')) * .35 * ray[..., None]
        return np.where((q > .955)[..., None], np.array(lin('#6f4c20')), c)
    revol(per, piel, pintado('piel', .85, 0), R, T, (np.pi / 2, 3 * np.pi / 2)); corte(per, carne, pintado('carne', .3, .5), R, T)
    for k in range(26):
        a = 2 * np.pi * k / 26; q = .30 + .055 * (k % 2); revol(esfera(.018, .040), fijo('#16130f'), mat('pepita', '#16130f', .25), R @ Rx(90 - np.degrees(a)), np.array(T) + R @ V(.004, q * np.cos(a), q * np.sin(a)), n=12, m=12)


def limon():
    def per(U, G): return .66 * (2 * np.sqrt(np.maximum(U * (1 - U), 0))) ** 1.25 + .0, 1.0 * (2 * U - 1) + .0
    piel = lambda U, G: mezcla('#f7c90a', '#ffe04a', .5 + .5 * np.sin(G * 37 + U * 60) * np.sin(U * 80 - G * 11))
    revol(per, piel, pintado('piel', .38, .4), Rz(50) @ Ry(64), (-.40, .42, .10)); hoja('#3f8f2a', (-.15, 1.12, .62), Rx(-55) @ Rz(30))
    R = Rz(16) @ Ry(-12); T = (.42, -.45, -.18); pr = esfera(.68, .68)
    def carne(U, S, rr, zz):
        q = np.hypot(rr * S, zz) / .68; g = np.arctan2(zz, rr * S); gajo = np.abs(np.sin(g * 4.5)); c = mezcla('#fff7cf', '#ffdc3c', (gajo * q * 1.1 - .10) / .07); c = np.where((q < .10)[..., None] | (q > .84)[..., None], np.array(lin('#fffbe6')), c); return np.where((q > .93)[..., None], np.array(lin('#f9cf17')), c)
    revol(pr, piel, pintado('piel', .38, .4), R, T, (np.pi / 2, 3 * np.pi / 2)); corte(pr, carne, pintado('carne', .28, .6), R, T)


def platano():
    for k, (az, dz) in enumerate(((-30, 0), (0, .05), (30, 0))):
        t = np.linspace(0, 1, 90); a = np.radians(-112 + 118 * t); R0 = 1.15; n = 60; g = np.linspace(0, 2 * np.pi, n); r = .235 * np.clip(np.minimum((t + .012) / .11, 1), 0, 1) ** .6 * np.clip((1.03 - t) / .16, .20, 1) ** .9
        cen = np.stack([R0 * np.cos(a), 0 * a, R0 * np.sin(a)], -1); nor = np.stack([np.cos(a), 0 * a, np.sin(a)], -1); lad = np.array([0, 1., 0]); cua = 1 + .055 * np.cos(5 * g)
        p = cen[:, None] + (nor[:, None] * np.cos(g)[None, :, None] + lad * np.sin(g)[None, :, None]) * (r[:, None] * cua)[..., None]; tt = np.repeat(t[:, None], n, 1)
        c = np.where((tt < .035)[..., None], np.array(lin('#4a3316')), mezcla('#ffd428', '#a8b83a', (tt - .88) / .10)); c = np.where((tt > .985)[..., None], np.array(lin('#6b5a2a')), c)
        p = (p - V(R0, 0, .05)) @ Rz(az).T + V(.2, 0, .55 + dz); rejilla(p @ Rz(100).T @ Rx(0).T, c, pintado('piel', .42, .25))


def bulbo(color1, color2, rayas, T=(0, 0, 0), e=1., R=np.eye(3), gajos=0., punta=.55):
    def per(U, G):
        z = 2 * U - 1; r = .86 * np.sqrt(np.maximum(1 - z * z, 0)) * (1 - .0 * z); cuello = np.clip((U - .80) / .20, 0, 1); r = np.maximum(r * (1 - cuello ** .8) + .10 * cuello, 0) * np.where(U > .995, .6, 1); z = .74 * z + punta * cuello ** 1.8
        return e * r * (1 + gajos * (np.abs(np.cos(G * 4)) - .6) * np.clip(1 - cuello * 1.3, 0, 1)), e * z
    revol(per, lambda U, G: mezcla(color1, color2, .5 + .5 * np.sin(G * rayas + .6 * np.sin(U * 9)) * np.sin(G * rayas * .37 + 1)), pintado('piel' + color1, .38, .35), R, T)
    for k in range(9): a = k * 2.4; bpy.ops.mesh.primitive_uv_sphere_add(radius=.03 * e, location=V(*T) + R @ V(.06 * np.cos(a), .06 * np.sin(a), -.74 * e)); bpy.context.object.data.materials.append(mat('raiz', '#b9a27a', .8))


def cebolla(): bulbo('#c9762a', '#eeb064', 22, (-.12, .12, .0), 1.0, Ry(6) @ Rx(-8))
def ajo(): bulbo('#f7f1ea', '#e0cfdc', 18, (0, .15, .0), .95, Ry(8) @ Rx(-6), .16, .75); revol(lambda U, G: (.24 * np.sin(np.pi * U ** .8) ** .8, .46 * (2 * U - 1)), lambda U, G: mezcla('#f3e8e4', '#d9bfcf', U), pintado('diente', .4, .3), Rx(72) @ Rz(40), (.75, -.55, -.52))


def lombarda():
    revol(lambda U, G: ((.92 + .02 * np.sin(G * 7 + 5 * U)) * 2 * np.sqrt(np.maximum(U * (1 - U), 0)), .84 * (2 * U - 1)), lambda U, G: mezcla('#5a1f6e', '#7c3596', .5 + .5 * np.sin(G * 3 + U * 4)), pintado('col', .45, .25))
    for k in range(6):
        g0 = k * np.pi / 3 + .3; R = Rz(np.degrees(g0)); u = np.linspace(0, 1, 70); s = np.linspace(-1, 1, 70); U, S = np.meshgrid(u, s, indexing='ij')
        la = -1.15 + 2.25 * U; an = S * .62 * np.sin(np.pi * np.clip(U * .92 + .06, 0, 1)) ** .6; rr = .95 + .015 * (k % 3) + .075 * np.abs(S) ** 3 * np.clip(U * 2, 0, 1) + .10 * np.clip(U - .82, 0, 1) * 3 + .012 * np.sin(S * 18 + U * 8) * np.abs(S)
        p = np.stack([rr * np.cos(la) * np.cos(an), rr * np.cos(la) * np.sin(an), .92 * rr * np.sin(la)], -1); nervio = np.exp(-(S / .05) ** 2) + .65 * np.exp(-((np.abs(S) - ((U * 5) % 1) * .9) / .05) ** 2) * (np.abs(S) < .9)
        c = mezcla('#6b2784', '#8d43a8', .5 + .5 * np.sin(U * 5 + k)); c = c + (np.array(lin('#e3b9ea')) - c) * np.clip(nervio, 0, 1)[..., None] * .75; rejilla(p @ R.T, c, pintado('col', .45, .25))


def gambas_congeladas():
    for T, g, inc, e in (((-.42, .50, .12), 25, 8, .92), ((.42, -.42, -.12), -18, -6, 1.0)):
        t = np.linspace(0, 1, 120); n = 48; h = np.linspace(0, 2 * np.pi, n); a = np.radians(200 - 285 * t); R0 = .56; r = .30 * (1 - .62 * t ** 1.3) * np.clip((t + .004) / .10, 0, 1) ** .5 * (1 + .045 * np.abs(np.sin(t * np.pi * 7)) - .03)
        cen = np.stack([0 * a, R0 * np.cos(a), R0 * np.sin(a)], -1); nor = np.stack([0 * a, np.cos(a), np.sin(a)], -1); lad = np.array([1., 0, 0]); p = cen[:, None] + (nor[:, None] * np.cos(h)[None, :, None] + lad * np.sin(h)[None, :, None]) * r[:, None, None]
        tt = np.repeat(t[:, None], n, 1); hh = np.repeat(h[None], 120, 0); ban = np.clip(np.abs(np.sin(tt * np.pi * 7)) ** 3, 0, 1); c = mezcla('#ff8a5c', '#ffd9c6', .25 + .55 * ban - .35 * np.cos(hh) * .6); R = Rz(g) @ Rx(inc); rejilla((p * e) @ R.T + V(*T), c, pintado('gamba', .28, .6, .15))
        fin = cen[-1]
        for d in (-34, -10, 14, 38): revol(lambda U, G: (.085 * np.sin(np.pi * U ** .7) ** .7, .20 * (2 * U - 1)), lambda U, G: mezcla('#ff6f43', '#e8481f', U), pintado('cola', .3, .5), R @ Rx(d + 195) @ np.diag([.35, 1, 1]), R @ (fin * e + rot('x', d + 195) @ V(0, 0, .17)) + V(*T), n=30, m=30)


def tomate_cherry():
    for T, e in (((-.1, .62, .10), .56), ((.45, -.12, -.25), .60), ((-.25, -.70, .02), .54)):
        revol(lambda U, G: (e * 2 * np.sqrt(np.maximum(U * (1 - U), 0)), e * 1.02 * (2 * U - 1) - .10 * e * np.exp(-((1 - U) / .03))), lambda U, G: mezcla('#c4140c', '#f0341c', U), pintado('piel', .18, .9, .08), T=T)
        for k in range(5): a = 2 * np.pi * k / 5 + e * 9; hoja('#3d8b27', V(*T) + V(.17 * np.cos(a), .17 * np.sin(a), e * .99), Rz(np.degrees(a)) @ Ry(100), .17)
        curva([V(*T) + V(0, 0, e * .93), V(*T) + V(.02, .02, e * 1.15), V(*T) + V(.02, .10, e * 1.35)], .028, mat('rabo', '#4a8f2e', .6))


TODOS = {'aguacate': aguacate, 'kiwi': kiwi, 'limon': limon, 'platano': platano, 'cebolla': cebolla, 'ajo': ajo, 'lombarda': lombarda, 'gambas-congeladas': gambas_congeladas, 'tomate-cherry': tomate_cherry}
a = sys.argv[sys.argv.index('--') + 1:]
for k in a[1:] or TODOS:
    e = plato(400, 400, 96); TODOS[k](); bpy.context.view_layer.update(); e.render.film_transparent = True; e.render.image_settings.file_format = 'PNG'
    pts = np.concatenate([np.array([o.matrix_world @ Vector(v) for v in o.bound_box]) for o in e.objects if o.type in ('MESH', 'CURVE') and o.name != 'fondo'])
    camara((0, 0, 0), 0, 20, 9, 70); bpy.data.objects.remove(bpy.data.objects['fondo']); cam = e.camera; cam.data.type = 'ORTHO'; bpy.context.view_layer.update(); M = np.array(cam.matrix_world.inverted()); q = pts @ M[:3, :3].T + M[:3, 3]
    lo, hi = q[:, :2].min(0), q[:, :2].max(0); cam.data.ortho_scale = float((hi - lo).max() * 1.02); cam.location = cam.matrix_world @ Vector((*((lo + hi) / 2), 0)); e.view_settings.look = 'AgX - Punchy'; e.view_settings.exposure = .22
    for o in e.objects:
        if o.type == 'LIGHT': o.data.energy *= 1.0
    e.render.image_settings.color_mode = 'RGBA'; e.render.filepath = f'{a[0]}/ing-{k}.png'; bpy.ops.render.render(write_still=True); print('HECHO', k)
