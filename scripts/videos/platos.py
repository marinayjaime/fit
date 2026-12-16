"""Platos ilustrativos de las recetas. Uso: blender -b --factory-startup -P platos.py -- <carpeta> [guiso|pisto]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from escena import *
rng = np.random.default_rng(4)


def giro(perfil, material, n=160):
    """Gira un perfil de puntos (radio, altura), suavizado."""
    p = np.array(perfil, float); s = np.linspace(0, 1, len(p)); u = np.linspace(0, 1, 90); r, z = np.interp(u, s, p[:, 0]), np.interp(u, s, p[:, 1])
    for _ in range(3): r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4; z[1:-1] = (z[:-2] + 2 * z[1:-1] + z[2:]) / 4
    g = np.linspace(0, 2 * np.pi, n); v = np.stack([r[:, None] * np.cos(g), r[:, None] * np.sin(g), np.repeat(z[:, None], n, 1)], -1)
    i = np.arange(90 * n).reshape(90, n); c = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1).reshape(-1, 4); return objeto('vajilla', v.reshape(-1, 3), c, material)


def loza():
    m = mat('loza', '#fffaf2', .22, capa=.6); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .97, .93, 1); b.inputs['Emission Strength'].default_value = .42; return m


def vajilla(): giro([(0, -.02), (.5, -.02), (.9, 0), (1.06, .10), (1.16, .20), (1.26, .24), (1.34, .20), (1.36, .12), (1.30, .02), (1.1, -.10), (.8, -.16), (0, -.16)], loza())
def salsa(c): giro([(0, .10), (.6, .10), (1.0, .10), (1.06, .085), (1.07, .06)], mat('salsa' + c, c, .25, capa=.7))


def trozo(x, y, z, t, c, forma='cubo', plano=1.):
    if forma == 'cubo': bpy.ops.mesh.primitive_cube_add(size=1)
    elif forma == 'disco': bpy.ops.mesh.primitive_cylinder_add(radius=.5, depth=.34, vertices=40)
    else: bpy.ops.mesh.primitive_uv_sphere_add(radius=.5, segments=24, ring_count=14)
    o = bpy.context.object; o.scale = (t, t * (1 if forma != 'grano' else .42), t * plano * (1 if forma != 'grano' else .42)); bpy.ops.object.transform_apply(location=False, rotation=False)
    if forma != 'grano': b = o.modifiers.new('b', 'BEVEL'); b.width = t * .16; b.segments = 5; b.limit_method = 'ANGLE'
    o.rotation_euler = (*rng.uniform(-.35, .35, 2), rng.uniform(0, 6.3)); o.location = (x, y, z); o.data.materials.append(mat('t' + c + forma, c, .38, capa=.3, sss=.05)); bpy.ops.object.shade_smooth()


def reparto(n, d, dentro, R=.92):
    """Puntos separados al menos `d` dentro del plato."""
    p = []
    for _ in range(9000):
        q = rng.uniform(-R, R, 2)
        if np.hypot(*q) < R and dentro(*q) and all(np.hypot(*(q - k)) > d for k in p): p.append(q)
        if len(p) == n: break
    return p


def perejil(n, dentro=lambda x, y: True, z=.36):
    for x, y in reparto(n, .34, dentro, .75):
        a = rng.uniform(0, 6.3)
        for s in (-.9, 0, .9):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.075, segments=20, ring_count=12, location=(x + .07 * np.cos(a + s), y + .07 * np.sin(a + s), z)); o = bpy.context.object; o.scale = (1.15, .62, .28); o.rotation_euler = (.15, -.25, a + s); o.data.materials.append(mat('perejil', '#3c9a36', .45)); bpy.ops.object.shade_smooth()


def guiso():
    salsa('#c8461f')
    piezas = [('#f4cf69', 'cubo', .27), ('#f0801f', 'disco', .27), ('#d08a45', 'cubo', .31), ('#f4cf69', 'cubo', .25), ('#f0801f', 'disco', .24)]
    for k, (x, y) in enumerate(reparto(32, .265, lambda x, y: True, .90)): c, f, t = piezas[k % 5]; trozo(x, y, .16 + .05 * (1 - np.hypot(x, y)), t, c, f)
    perejil(5)


def pisto():
    salsa('#d9572b'); arroz = lambda x, y: x < -.10 + .12 * np.sin(y * 3)
    for capa in range(3):
        for x, y in reparto(230, .062, arroz, .96 - .10 * capa): trozo(x, y, .11 + .055 * capa, .15, '#fff0cf', 'grano')
    cs = ['#d92d20', '#5f9e34', '#f2b632', '#6a3a78', '#d92d20', '#a9cf6a', '#f7e9b8']
    for capa in range(2):
        for k, (x, y) in enumerate(reparto(60, .165, lambda x, y: not arroz(x - .05, y), .93 - .16 * capa)): trozo(x, y, .15 + .12 * capa, .165, cs[k % 7], 'cubo', .8)
    perejil(4, lambda x, y: x > .05, .40)


TODOS = {'guiso': guiso, 'pisto': pisto}
a = sys.argv[sys.argv.index('--') + 1:]
for k in a[1:] or TODOS:
    e = plato(544, 544, 128); vajilla(); TODOS[k](); e.render.film_transparent = True; e.render.image_settings.file_format = 'PNG'; e.render.image_settings.color_mode = 'RGBA'
    camara((0, 0, .03), -90, 62, 9, 70); bpy.data.objects.remove(bpy.data.objects['fondo']); e.camera.data.type = 'ORTHO'; e.camera.data.ortho_scale = 2.98; e.view_settings.look = 'AgX - Punchy'; e.view_settings.exposure = .22
    e.render.filepath = f'{a[0]}/{k}.png'; bpy.ops.render.render(write_still=True); print('HECHO', k)
