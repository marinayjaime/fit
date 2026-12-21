"""Plató, materiales, luces, aparatos y grabación con Cycles."""
import bpy, math, os, sys
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.dirname(__file__))
from persona import *


def lin(h):
    h = h.lstrip('#'); return [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 255 / 12.92 for i in (0, 2, 4)] + [1]


_mats = {}
def mat(nombre, color, rug=.5, metal=0., sss=0., capa=0., brillo=0., bump=None):
    if nombre in _mats: return _mats[nombre]
    m = bpy.data.materials.new(nombre); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (1, .35, .18); b.inputs['Subsurface Scale'].default_value = .012
    if capa: b.inputs['Coat Weight'].default_value = capa; b.inputs['Coat Roughness'].default_value = .15
    if brillo: b.inputs['Sheen Weight'].default_value = brillo; b.inputs['Sheen Roughness'].default_value = .4
    if bump: relieve(m, bump if isinstance(bump, list) else [bump])
    _mats[nombre] = m; return m


def relieve(m, capas):
    """Relieve fino pegado a la pieza. Cada capa: (escala, fuerza, estirado, detalle)."""
    N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'reposo'; previo = None
    for escala, fuerza, estira, detalle in capas:
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = estira; L.new(a.outputs['Vector'], mp.inputs['Vector'])
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = escala; t.inputs['Detail'].default_value = detalle; L.new(mp.outputs['Vector'], t.inputs['Vector'])
        u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = fuerza; u.inputs['Distance'].default_value = .01; L.new(t.outputs['Fac'], u.inputs['Height'])
        if previo: L.new(previo.outputs['Normal'], u.inputs['Normal'])
        previo = u
    L.new(previo.outputs['Normal'], b.inputs['Normal'])


def piel_mat(nombre, color):
    """Piel: la luz entra y sale teñida, el tono cambia un poco de una zona a otra y no brilla como el plástico."""
    if nombre in _mats: return _mats[nombre]
    m = bpy.data.materials.new(nombre); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    a = N.new('ShaderNodeAttribute'); a.attribute_name = 'reposo'
    t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 16; t.inputs['Detail'].default_value = 3; L.new(a.outputs['Vector'], t.inputs['Vector'])
    base = np.array(lin(color)); mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    mx.inputs[6].default_value = (base * (.86, .80, .80, 1)).tolist(); mx.inputs[7].default_value = np.minimum(base * (1.10, 1.08, 1.06, 1), 1).tolist()
    L.new(t.outputs['Fac'], mx.inputs[0]); L.new(mx.outputs[2], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .50; b.inputs['Subsurface Weight'].default_value = .45; b.inputs['Subsurface Radius'].default_value = (1, .28, .14); b.inputs['Subsurface Scale'].default_value = .010
    b.inputs['Sheen Weight'].default_value = .08; b.inputs['Sheen Roughness'].default_value = .5
    relieve(m, [(900, .05, (1, 1, 1), 4), (140, .035, (1, 1, 1), 3)])
    _mats[nombre] = m; return m


def materiales(mujer):
    piel = piel_mat('piel', '#d9a487' if mujer else '#c48d6c')
    tela = lambda escala: [(escala, .10, (1, 1, 1), 2), (9, .12, (1, 1.4, .55), 3)]
    return {
        'piel': piel, 'pelo': mat('pelo', '#4a2e21' if mujer else '#2c211c', .50, brillo=.25, bump=[(60, .9, (1.0, 7, .35), 5), (420, .35, (1, 6, .4), 3)]),
        'camiseta': mat('camiseta', '#1553e6' if not mujer else '#12a0c4', .82, brillo=.45, bump=tela(1400)),
        'pantalon': mat('pantalon', '#18223f', .78, brillo=.35, bump=tela(1100)), 'malla': mat('malla', '#1b2a5c', .55, brillo=.4, bump=[(1600, .06, (1, 1, 1), 2)]),
        'labios': mat('labios', '#b8685f' if mujer else '#a86f5c', .42, sss=.25), 'cejas': mat('cejas', '#4a3024' if mujer else '#2a1d17', .85, bump=(300, .6, (1, 8, 1), 3)),
        'pestanas': mat('pestanas', '#1c1512', .8),
        'calcetin': mat('calcetin', '#f3f6ff', .88, brillo=.3, bump=[(900, .12, (1, 1, 6), 2)]), 'zapa': mat('zapa', '#16308f' if not mujer else '#f2705f', .62, brillo=.3, bump=[(1300, .10, (1, 1, 1), 2)]), 'suela': mat('suela', '#f4f6fb', .5),
    }


def objeto(nombre, p, caras, material, nn=None, reposo=None):
    me = bpy.data.meshes.new(nombre)
    me.vertices.add(len(p)); me.vertices.foreach_set('co', np.asarray(p, F).ravel())
    n = len(caras); me.loops.add(n * 4); me.loops.foreach_set('vertex_index', np.asarray(caras, np.int32).ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 4, 4, dtype=np.int32))
    me.update(calc_edges=True); me.validate()
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if reposo is not None and len(reposo) == len(me.vertices):
        a = me.attributes.new('reposo', 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set('vector', np.asarray(reposo, F).ravel())
    if nn is not None and len(nn) == len(me.vertices): me.normals_split_custom_set_from_vertices(nn.astype(F))
    me.materials.append(material)
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); return o


def persona(P, M, vox=1.0):
    obs = []
    for k, (p, caras, nn, rep) in construir(P, vox).items():
        fam = k.split('_')[0] if '_' in k else k.rstrip('ID') if k in ('zapaI', 'zapaD', 'suelaI', 'suelaD', 'calcetinI', 'calcetinD') else k
        obs.append(objeto('P_' + k, p, caras, M[fam], nn, rep))
    for c, R, r in ojos(P):
        # El iris mide lo que mide de verdad: unos 12 mm en un ojo de 28.
        for n, col, rr, d in (('blanco', '#e6e1db', r, 0), ('iris', '#553a27', r * .60, r * .479), ('pupila', '#0a0a0c', r * .25, r * .8565)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=rr, segments=24, ring_count=16, location=c + R @ V(d, 0, 0)); o = bpy.context.object; o.name = 'P_ojo'
            bpy.ops.object.shade_smooth(); o.data.materials.append(mat('ojo_' + n, col, .22 if n == 'blanco' else .08, capa=.6)); obs.append(o)
    return obs


# ───────────── Aparatos ─────────────

ACERO = lambda: mat('acero', '#dfe6f2', .28, .9)
NEGRO = lambda: mat('negro', '#141b30', .38, .25)
AZUL = lambda: mat('chasis', '#2460f2', .30, .0, capa=.6)
CUERO = lambda: mat('cuero', '#1a2444', .48, capa=.12)
BLANCO = lambda: mat('blanco', '#eef3ff', .35, capa=.3)
GOMA = lambda: mat('goma', '#20283f', .75)


def _fin(o, m, suave=True):
    o.data.materials.append(m)
    if suave: bpy.ops.object.shade_smooth()
    return o


def tubo(a, b, r, m, caras=32):
    a, b = Vector(a), Vector(b); d = b - a
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=max(d.length, 1e-4), vertices=caras, location=(a + b) / 2); o = bpy.context.object
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y')
    md = o.modifiers.new('b', 'BEVEL'); md.width = min(r * .35, .006); md.segments = 3; md.limit_method = 'ANGLE'
    _fin(o, m); md = o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o


def curva(puntos, r, m):
    """Tubo doblado que pasa por los puntos."""
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 8; cu.use_fill_caps = True
    s = cu.splines.new('NURBS'); s.points.add(len(puntos) - 1)
    for k, p in enumerate(puntos): s.points[k].co = (*p, 1)
    s.use_endpoint_u = True; s.order_u = 3; s.resolution_u = 12
    o = bpy.data.objects.new('tubo', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(m); return o


def bloque(c, t, m, bisel=.02, giro=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=tuple(c)); o = bpy.context.object; o.scale = tuple(t); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if giro is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Matrix(np.asarray(giro).tolist()).to_quaternion()
    md = o.modifiers.new('b', 'BEVEL'); md.width = min(bisel, min(t) * .49); md.segments = 6; _fin(o, m); o.modifiers.new('n', 'WEIGHTED_NORMAL'); return o


def cojin(c, t, giro=None): return bloque(c, t, CUERO(), min(t) * .42, giro)


def mancuerna(c, eje, hex_r=.052, largo=.15, m=None):
    c = np.asarray(c, float); e = norm(np.asarray(eje, float)); obs = [tubo(c - e * largo * .52, c + e * largo * .52, .0145, ACERO())]
    for s in (1, -1):
        a = c + e * s * largo * .42; b = c + e * s * (largo * .42 + .068)
        o = tubo(a, b, hex_r, m or NEGRO(), 6); o.modifiers['b'].width = .009; bpy.ops.object.shade_flat(); obs.append(o)
        obs.append(tubo(b - e * s * .001, b + e * s * .004, hex_r * .5, AZUL()))
    return obs


def polea(c, r=.045, eje=(0, 1, 0)):
    c = np.asarray(c, float); e = np.asarray(eje, float)
    return [tubo(c - e * .012, c + e * .012, r, NEGRO()), tubo(c - e * .018, c + e * .018, r * .35, ACERO())]


def libre(obs):
    """Piezas que pueden quedar cortadas por el encuadre."""
    for o in obs: o['libre'] = 1
    return obs


def pesas(x, y, z0, n=10, levanta=0., usados=4, ancho=.17, fondo=.11):
    """Torre de placas: las usadas suben con el movimiento."""
    obs = []
    for k in range(n):
        z = z0 + k * .034 + (levanta if k >= n - usados else 0)
        obs.append(bloque((x, y, z), (fondo, ancho, .029), NEGRO(), .004))
    return obs


def torre(x, y, alto, levanta=0., giro90=False):
    """Columna de polea con sus placas."""
    a, f = (.15, .25) if giro90 else (.25, .15)
    obs = [bloque((x, y, .03), (f + .16, a + .16, .06), AZUL(), .02), bloque((x, y, alto), (f + .03, a + .04, .07), AZUL(), .02)]
    for s in (1, -1):
        d = (s * f * .5, 0) if giro90 else (0, s * a * .5)
        obs.append(tubo((x + d[0], y + d[1], .05), (x + d[0], y + d[1], alto), .021, BLANCO()))
    for s in (1, -1):
        d = (s * .04, 0) if giro90 else (0, s * .055)
        obs.append(tubo((x + d[0], y + d[1], .05), (x + d[0], y + d[1], alto), .007, ACERO()))
    obs += pesas(x, y, .10, 12, levanta, 5, *((.10, .17) if giro90 else (.17, .10)))
    obs.append(tubo((x, y, .10 + .034 * 12 + levanta), (x, y, alto), .003, NEGRO()))
    return libre(obs)


def cable(*p): return [tubo(a, b, .0038, NEGRO(), 12) for a, b in zip(p, p[1:])]


def banco(x0, x1, z=.44, y=0., ancho=.28):
    L = x1 - x0
    obs = [cojin(((x0 + x1) / 2, y, z - .04), (L, ancho, .08)), tubo((x0 + .08, y, z - .10), (x1 - .08, y, z - .10), .026, AZUL())]
    for x in (x0 + .16, x1 - .16):
        obs += [tubo((x, y, .03), (x, y, z - .09), .026, AZUL()), tubo((x, y - .20, .026), (x, y + .20, .026), .026, AZUL())] + [tubo((x, y + s * .20, .026), (x, y + s * .225, .026), .029, GOMA()) for s in (1, -1)]
    return obs


def esterilla(x0, x1, ancho=.64, y=0.): return [bloque(((x0 + x1) / 2, y, .006), (x1 - x0, ancho, .014), mat('esterilla', '#3f7dff', .85, brillo=.2), .006)]


# ───────────── Plató ─────────────

def plato(ancho=960, alto=660, muestras=48):
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear()
    e = bpy.context.scene; e.render.engine = 'CYCLES'; e.render.resolution_x = ancho; e.render.resolution_y = alto; e.render.resolution_percentage = 100
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    c = e.cycles; c.device = 'GPU'; c.samples = muestras; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_use_gpu = True
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; e.render.use_persistent_data = False
    e.view_settings.view_transform = 'AgX'; e.view_settings.look = 'AgX - Medium High Contrast'; e.view_settings.exposure = -.10
    w = bpy.data.worlds.new('cielo'); e.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = lin('#e6edfb'); w.node_tree.nodes['Background'].inputs[1].default_value = .38
    # Fondo curvo, sin esquina entre suelo y pared, que gira con la cámara.
    me = bpy.data.meshes.new('fondo'); N = 24; perfil = [(-6, 0)] + [(2.2 + 1.6 * math.sin(t * math.pi / 2 / N), 1.6 - 1.6 * math.cos(t * math.pi / 2 / N)) for t in range(N + 1)] + [(3.8, 8)]
    v = [(x, y, z) for x, z in perfil for y in (-14, 14)]; me.from_pydata(v, [], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(len(perfil) - 1)]); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new('fondo', me); e.collection.objects.link(o); me.materials.append(mat('fondo', '#d5e0f6', .70)); return e


def luz(p, hacia, tam, w, color):
    l = bpy.data.lights.new('luz', 'AREA'); l.size = tam; l.energy = w; l.color = lin(color)[:3]; o = bpy.data.objects.new('luz', l); bpy.context.scene.collection.objects.link(o); o.location = p
    o.rotation_euler = (Vector(hacia) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o


def camara(centro, azimut, altura, dist, focal=60):
    """`azimut`: 0 = de frente a la persona, 90 = desde su izquierda, -90 = desde su derecha."""
    e = bpy.context.scene; a = math.radians(azimut); h = math.radians(altura); c = Vector(centro)
    d = Vector((math.cos(a) * math.cos(h), math.sin(a) * math.cos(h), math.sin(h)))
    cam = bpy.data.cameras.new('cam'); cam.lens = focal; o = bpy.data.objects.new('cam', cam); e.collection.objects.link(o); o.location = c + d * dist
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); e.camera = o
    bpy.data.objects['fondo'].rotation_euler = (0, 0, a + math.pi); f = Vector((d.x, d.y, 0)).normalized(); bpy.data.objects['fondo'].location = (c.x, c.y, 0)
    lat = Vector((-f.y, f.x, 0))
    # Ventana grande delante y a un lado, relleno suave y dos contras que despegan la figura del fondo.
    luz(c + f * 2.4 + lat * 2.4 + Vector((0, 0, 2.7)), c + Vector((0, 0, .1)), 2.6, 250, '#fff4e8')
    luz(c + f * 2.4 - lat * 2.8 + Vector((0, 0, 1.2)), c, 3.0, 45, '#e4ecff')
    luz(c - f * 2.0 - lat * 1.8 + Vector((0, 0, 2.6)), c + Vector((0, 0, .3)), 1.4, 150, '#eaf1ff')
    luz(c - f * 1.7 + lat * 2.1 + Vector((0, 0, 2.3)), c + Vector((0, 0, .3)), 1.2, 70, '#fff1e2')
    return o


def disparar(ruta, calidad=95):
    e = bpy.context.scene; e.render.image_settings.file_format = 'PNG'; e.render.image_settings.color_mode = 'RGB'; e.render.filepath = ruta; bpy.ops.render.render(write_still=True)
