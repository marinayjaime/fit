"""Persona en 3D hecha desde cero: anatomía con volúmenes suaves, esqueleto con cinemática inversa y ropa.

En cada fotograma se recalcula la superficie entera en su postura, así que hombros, caderas y rodillas
se doblan sin las deformaciones típicas. Ejes: x hacia delante, y hacia su izquierda, z hacia arriba. Metros.
"""
import numpy as np
import openvdb

F = np.float32
V = lambda *x: np.array(x, dtype=np.float64)
norm = lambda v: v / max(np.linalg.norm(v), 1e-9)


def rot(eje, g):
    a = np.radians(g); c, s = np.cos(a), np.sin(a)
    return {'x': np.array([[1, 0, 0], [0, c, -s], [0, s, c]]), 'y': np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]), 'z': np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])}[eje]


def base(z, x):
    """Giro con el eje z dado y el x lo más parecido posible al indicado."""
    z = norm(z); x = x - z * np.dot(x, z)
    if np.linalg.norm(x) < 1e-4: x = np.cross(V(0, 1, 0), z)
    x = norm(x)
    return np.stack([x, np.cross(z, x), z], axis=1)


class Cuerpo:
    """Medidas de cada persona en reposo, de pie y con los brazos caídos."""
    def __init__(s, mujer=False):
        s.mujer = mujer
        e = 0.95 if mujer else 1.0
        s.e = e
        s.cadera_y = 0.088 * e * (1.06 if mujer else 1)
        s.hombro_y = (0.156 if mujer else 0.188)
        s.muslo, s.pierna = 0.43 * e, 0.415 * e
        s.brazo, s.ante = 0.285 * e, 0.255 * e
        s.tobillo = 0.088
        z0 = s.tobillo + s.muslo + s.pierna
        s.z_pelvis = z0
        t = e
        s.J = {'pelvis': V(0, 0, z0), 'vientre': V(-.01, 0, z0 + .12 * t), 'torax': V(-.022, 0, z0 + .27 * t), 'cuello': V(-.03, 0, z0 + .540 * t), 'cabeza': V(-.004, 0, z0 + .616 * t)}
        s.hombro_z = z0 + .488 * t


class Postura:
    """Transformaciones de cada hueso. `hueso[k] = (R, p)`: de coordenadas de reposo relativas a la articulación a la escena."""
    def __init__(s, c, d):
        s.c, s.d = c, d
        B = s.hueso = {}
        rp = d.get('rot', np.eye(3))
        B['pelvis'] = (rp, np.asarray(d['pelvis'], float))
        prev, pj = 'pelvis', c.J['pelvis']
        for k in ('vientre', 'torax', 'cuello', 'cabeza'):
            R, p = B[prev]
            B[k] = (R @ d.get(k, np.eye(3)), p + R @ (c.J[k] - pj))
            prev, pj = k, c.J[k]
        Rt, pt = B['torax']
        for l, sg in (('I', 1), ('D', -1)):
            h = d['mano' + l]
            alza = h.get('alza', 0.0)      # hombros arriba o abajo
            frente = h.get('frente', 0.0)  # hombros adelante o atrás
            hom = pt + Rt @ (V(-.018 + frente, sg * c.hombro_y, c.hombro_z + alza) - c.J['torax'])
            s.ik(B, hom, np.asarray(h['p'], float), c.brazo, c.ante, np.asarray(h['codo'], float), 'brazo' + l, 'ante' + l, -1)
            Rm = base(-norm(np.asarray(h['dedos'], float)), np.asarray(h['palma'], float))
            # En reposo los dedos van hacia -z y la palma mira hacia el cuerpo.
            B['mano' + l] = (Rm, B['ante' + l][1] + B['ante' + l][0] @ V(0, 0, -c.ante))
            g = d['pie' + l]
            cad = B['pelvis'][1] + rp @ V(0, sg * c.cadera_y, 0)
            s.ik(B, cad, np.asarray(g['p'], float), c.muslo, c.pierna, np.asarray(g.get('rodilla', rp @ V(1, 0, 0)), float), 'muslo' + l, 'pierna' + l, 1)
            B['pie' + l] = (g.get('rot', np.eye(3)), B['pierna' + l][1] + B['pierna' + l][0] @ V(0, 0, -c.pierna))
            B['punta' + l] = (B['pie' + l][0] @ rot('y', -g.get('dedos', 0)), B['pie' + l][1] + B['pie' + l][0] @ V(.115 * c.e, 0, -.060))

    def ik(s, B, a, b, l1, l2, polo, n1, n2, frente):
        v = b - a; L = np.linalg.norm(v)
        s.d.setdefault('avisos', [])
        if L > (l1 + l2) * .9995:
            if L > l1 + l2 + .012: s.d['avisos'].append(f'{n1}: faltan {100 * (L - l1 - l2):.1f} cm')
            v *= (l1 + l2) * .9995 / L; L = np.linalg.norm(v)
        u = v / L
        q = polo - u * np.dot(polo, u); q = norm(q)
        x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); h = np.sqrt(max(l1 * l1 - x * x, 0))
        m = a + u * x + q * h
        f = q * frente
        B[n1] = (base(a - m, f), a); B[n2] = (base(m - (a + v), f), m)

    def punto(s, k, x, y, z):
        R, p = s.hueso[k]; return p + R @ V(x, y, z)


# ───────────── Volúmenes ─────────────

class Malla:
    def __init__(s, lo, hi, vox):
        s.vox = vox
        s.lo = np.floor(np.asarray(lo) / vox).astype(int); s.n = np.ceil(np.asarray(hi) / vox).astype(int) - s.lo + 1
        s.ej = [((np.arange(s.n[i]) + s.lo[i]) * vox).astype(F) for i in range(3)]

    def vacio(s, v=1.0): return np.full(s.n, v, F)


def local(m, R, p):
    """Coordenadas de la rejilla en el hueso, sin crear la lista de puntos."""
    x, y, z = m.ej; x = x - F(p[0]); y = y - F(p[1]); z = z - F(p[2]); R = R.astype(F)
    return [(x * R[0, i])[:, None, None] + (y * R[1, i])[None, :, None] + (z * R[2, i])[None, None, :] for i in range(3)]


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * F(.25)


def elipse(q, c, r):
    r = np.asarray(r, F)
    x, y, z = (q[0] - F(c[0])), (q[1] - F(c[1])), (q[2] - F(c[2]))
    k0 = np.sqrt((x / r[0]) ** 2 + (y / r[1]) ** 2 + (z / r[2]) ** 2)
    k1 = np.sqrt((x / r[0] ** 2) ** 2 + (y / r[1] ** 2) ** 2 + (z / r[2] ** 2) ** 2)
    return k0 * (k0 - 1) / np.maximum(k1, F(1e-5))


def cono(q, a, b, ra, rb, ap=1.0):
    """Cápsula de dos radios. `ap` la aplasta en el eje x del hueso."""
    a, b = np.asarray(a, F), np.asarray(b, F); d = b - a; L2 = float(d @ d)
    x, y, z = (q[0] - a[0]), (q[1] - a[1]), (q[2] - a[2])
    t = np.clip((x * d[0] + y * d[1] + z * d[2]) / F(L2), 0, 1)
    return np.sqrt(((x - t * d[0]) / F(ap)) ** 2 + (y - t * d[1]) ** 2 + (z - t * d[2]) ** 2) - (F(ra) + t * F(rb - ra))


def caja(q, c, h, r):
    d = [np.abs(q[i] - F(c[i])) - F(h[i] - r) for i in range(3)]
    return np.sqrt(sum(np.maximum(x, 0) ** 2 for x in d)) + np.minimum(np.maximum(np.maximum(d[0], d[1]), d[2]), 0) - F(r)


def superficie(m, f, iso=0.0):
    g = openvdb.FloatGrid(1.0)
    g.copyFromArray(np.clip(f, -4 * m.vox, 4 * m.vox).astype(F))
    g.transform = openvdb.createLinearTransform(voxelSize=1.0)
    p, t, c = g.convertToPolygons(isovalue=iso, adaptivity=0.0)
    if not len(p): return None
    # Un paso de Newton deja cada punto justo en la superficie: sin escalones de rejilla.
    i0 = np.clip(p.astype(int), 0, m.n - 2); w = p - i0
    def muestra(a):
        r = 0
        for dx in (0, 1):
            for dy in (0, 1):
                for dz in (0, 1):
                    r = r + a[i0[:, 0] + dx, i0[:, 1] + dy, i0[:, 2] + dz] * (w[:, 0] if dx else 1 - w[:, 0]) * (w[:, 1] if dy else 1 - w[:, 1]) * (w[:, 2] if dz else 1 - w[:, 2])
        return r
    nn = np.stack([muestra(x) for x in np.gradient(f)], 1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6)
    return (p + m.lo) * m.vox, np.concatenate([c, np.concatenate([t, t[:, 2:]], 1)]) if len(t) else c, nn


# ───────────── Anatomía ─────────────

def torso(P, m, ropa=0.0, caida=0.0):
    c = P.c; w = c.mujer; e = c.e; H = P.hueso
    q = {k: local(m, *H[k]) for k in ('pelvis', 'vientre', 'torax')}
    o = ropa
    T = lambda x, y, z: (x - c.J['torax'][0], y, z * e + c.z_pelvis - c.J['torax'][2])
    U = lambda x, y, z: (x - c.J['vientre'][0], y, z * e + c.z_pelvis - c.J['vientre'][2])
    an = .84 if w else 1.0
    f = elipse(q['torax'], T(-.018, 0, .352), (.110 * (.90 if w else 1) + o, .154 * an + o, .182 + o))
    k = F(.05)
    for s in (1, -1):
        if w:
            f = smin(f, elipse(q['torax'], T(.058, s * .062, .352), (.044 + o, .058 + o, .056 + o)), F(.045))
        else:
            f = smin(f, elipse(q['torax'], T(.030, s * .072, .408), (.050 + o, .092 + o, .070 + o)), F(.07))
        f = smin(f, elipse(q['torax'], T(-.058, s * .086 * an, .345), (.056 + o, .078 * an + o, .150 + o)), k)
        f = smin(f, cono(q['torax'], T(-.034, s * .02, .518), T(-.020, s * (c.hombro_y - .012), .462), (.044 if w else .055) + o, (.043 if w else .053) + o), F(.07))
    for s in (1, -1): f = smin(f, cono(q['torax'], T(-.026, s * .045, .512), T(-.022, s * (c.hombro_y - .035), .482), (.046 if w else .058) + o, (.042 if w else .052) + o), F(.05))
    f = smin(f, elipse(q['vientre'], U(-.004, 0, .145), ((.084 if w else .101) + o, (.110 if w else .136) + o, .155 + o)), F(.07))
    f = smin(f, elipse(q['pelvis'], (-.008, 0, .010), ((.100 if w else .104) + o + caida, (.152 if w else .148) + o + caida, .115 + o)), F(.07))
    return f, q


def arrugas(q, fuerza, semilla=0.0):
    """Pliegues suaves de la tela, fijos a la prenda."""
    x, y, z = q; a = F(semilla)
    u = z + F(.35) * np.abs(y) + F(.018) * np.sin(x * F(31) + a) + F(.014) * np.sin(y * F(27) + a * 2)
    return F(fuerza) * (np.sin(u * F(74) + a) * np.sin(y * F(13) + x * F(17) + a) + F(.6) * np.sin(u * F(121) + y * F(19) + a * 3) * np.sin(x * F(23) - y * F(9)))


def pierna(P, m, l, o=0.0, vuelo=0.0):
    c = P.c; sg = 1 if l == 'I' else -1; w = c.mujer
    q = local(m, *P.hueso['muslo' + l]); r = local(m, *P.hueso['pierna' + l])
    L, M = c.muslo, c.pierna
    g = 1.06 if w else 1.07
    f = cono(q, (0, 0, -.02), (0, 0, -L), .086 * g + o, .054 + o + vuelo)
    f = smin(f, elipse(q, (.026, sg * .010, -L * .46), (.056 * g + o + vuelo, .064 * g + o + vuelo, .165 + o)), F(.04))
    f = smin(f, elipse(q, (-.030, -sg * .004, -L * .50), (.050 * g + o + vuelo, .058 * g + o + vuelo, .150 + o)), F(.04))
    f = smin(f, elipse(q, (.012, -sg * .030, -L * .24), (.060 * g + o, .050 * g + o, .100 + o)), F(.04))
    k = 1.0 if w else 1.08
    g2 = cono(r, (-.002, 0, 0), (-.008, 0, -M), .049 * k + o, .0335 + o)
    g2 = smin(g2, elipse(r, (-.034, -sg * .012, -M * .30), (.038 * k + o, .036 * k + o, .100 + o)), F(.035))
    g2 = smin(g2, elipse(r, (-.030, sg * .016, -M * .27), (.034 * k + o, .032 * k + o, .085 + o)), F(.035))
    g2 = smin(g2, elipse(r, (.020, 0, .005), (.034 + o, .038 + o, .048 + o)), F(.03))
    return smin(f, g2, F(.035)), q, r


def brazo(P, m, l, o=0.0, vuelo=0.0, manga=False):
    c = P.c; sg = 1 if l == 'I' else -1; w = c.mujer
    q = local(m, *P.hueso['brazo' + l]); r = local(m, *P.hueso['ante' + l])
    L, A = c.brazo, c.ante
    g = .88 if w else 1.10
    f = cono(q, (0, 0, -.034), (0, 0, -L), .046 * g + o, .037 * g + o + vuelo)
    f = smin(f, elipse(q, (-.002, sg * .002, -.060), (.053 * g + o, .048 * g + o, .080 + o)), F(.035))
    f = smin(f, elipse(q, (.020, 0, -L * .58), (.032 * g + o + vuelo, .033 * g + o + vuelo, .085 + o)), F(.025))
    f = smin(f, elipse(q, (-.020, sg * .004, -L * .48), (.033 * g + o + vuelo, .036 * g + o + vuelo, .100 + o)), F(.025))
    if manga: return f, q, r                                                  # sin antebrazo: la mano puede pasar cerca del hombro
    h = cono(r, (0, 0, 0), (0, 0, -A), .037 * g + o, .0255 * g + o, 1.0)
    h = smin(h, elipse(r, (.008, sg * .009, -A * .26), (.036 * g + o, .036 * g + o, .085 + o)), F(.025))
    return smin(f, h, F(.03)), q, r


DEDOS = [(-.0015, .031, .076, .0092), (.002, .0105, .084, .0096), (.001, -.0105, .079, .0092), (-.003, -.030, .063, .0082)]


def mano(P, m, l, cierre):
    """`cierre`: 0 abierta, 1 puño cerrado alrededor de un agarre."""
    c = P.c; sg = 1 if l == 'I' else -1; R, p = P.hueso['mano' + l]
    e = .90 if c.mujer else 1.0
    q = [x / F(e) for x in local(m, R, p)]
    f = caja(q, (.002, 0, -.052), (.0165, .041, .044), .015)
    f = smin(f, cono(q, (0, 0, .012), (0, 0, -.03), .025, .026, .78), F(.02))
    f = smin(f, elipse(q, (.012, sg * .026, -.034), (.017, .019, .030)), F(.015))
    # El pulgar cae del lado de delante cuando la palma mira al cuerpo.
    for x, y, lon, r in DEDOS:
        y = y * sg; a = V(x, y, -.092); ang = 8 + 76 * cierre; tot = 0
        for k, fr in enumerate((.46, .31, .23)):
            tot += ang * (1.0 if k == 0 else (1.05 if k == 1 else .75))
            b = a + lon * fr * V(np.sin(np.radians(tot)), 0, -np.cos(np.radians(tot)))
            f = smin(f, cono(q, a, b, r * (1 - .07 * k), r * (1 - .07 * (k + 1))), F(.005 if k else .009)); a = b
    a = V(.010, sg * .030, -.030); ab = 1 - cierre
    b = a + V(.020 + .012 * cierre, sg * (.026 * ab + .012), -.030); d = b + V(.012 * cierre + .004, sg * (.010 * ab - .020 * cierre), -.028); g = d + V(.002, sg * (.004 * ab - .016 * cierre), -.020 + .010 * cierre)
    f = smin(f, cono(q, a, b, .014, .0115), F(.014)); f = smin(f, cono(q, b, d, .0115, .0102), F(.004)); f = smin(f, cono(q, d, g, .0102, .0088), F(.004))
    return f * F(e)


OJO = (.0720, .0315, .1060); R_OJO = .0125
ESC = lambda w: 1.0 if w else 1.05
# Zona de la cara que se calcula con más detalle: (centro, mitad de cada lado), en medidas de la cabeza.
CARA = ((.087, 0, .066), (.041, .064, .070))


def craneo(q, w):
    f = elipse(q, (0, 0, .128), (.094, .0755, .088))
    return smin(f, elipse(q, (-.030, 0, .085), (.058, .062, .052)), F(.03))


def cara(q, w, fino=True):
    """Cabeza sin cuello. Con `fino`, también nariz, labios y cuencas: solo caben en la rejilla de la cara."""
    f = craneo(q, w)
    f = smin(f, elipse(q, (.038, 0, .082), (.050, .060 if w else .0625, .062)), F(.03))                 # macizo de la cara
    gy = .034 if w else .039
    for s in (1, -1):
        f = smin(f, cono(q, (.000, s * gy, .042), (.068, s * .013, .016), .0195, .0165), F(.022))       # mandíbula
        f = smin(f, cono(q, (.000, s * gy, .044), (-.004, s * .058, .088), .019, .018), F(.02))         # rama, hasta la oreja
        f = smin(f, elipse(q, (.060, s * .049, .089), (.022, .017, .016)), F(.028))                     # pómulo
        f = smin(f, elipse(q, (.052, s * .037, .058), (.030, .0235, .030)), F(.025))                    # mejilla
        o = elipse(q, (-.008, s * .0765, .0990), (.0165, .0072, .0300)); o = np.maximum(o, -elipse(q, (-.002, s * .0850, .1010), (.0100, .0060, .0175)))
        f = smin(f, o, F(.006))                                                                         # oreja
    f = smin(f, elipse(q, (.081, 0, .0215), (.0165, .018 if w else .0215, .0165)), F(.018))              # mentón
    f = smin(f, elipse(q, (.028, 0, .040), (.046, .044, .030)), F(.03))                                 # suelo de la boca
    f = smin(f, elipse(q, (.076, 0, .053), (.023, .031, .024)), F(.022))                                # arco de los dientes
    if not fino: return f
    bx = .0890 if w else .0912
    for s in (1, -1): f = smin(f, cono(q, (bx - .008, s * .046, .1235), (bx, s * .012, .1225), .0085, .0082 if w else .0090), F(.02))   # arco de la ceja
    for s in (1, -1): f = -smin(-f, elipse(q, (.0950, s * .0320, .1055), (.0200, .0200, .0118)), F(.010))                               # cuenca del ojo
    n1 = (.1095 if w else .1125, 0, .0795)
    f = smin(f, cono(q, (.0885, 0, .1100), n1, .0072, .0088 if w else .0098), F(.012))                  # caballete
    f = smin(f, elipse(q, (n1[0] + .001, 0, .0780), (.0092, .0100, .0085) if w else (.0102, .0112, .0092)), F(.008))
    for s in (1, -1):
        f = smin(f, elipse(q, (.1005, s * .0140, .0738), (.0092, .0074, .0080)), F(.008))               # aletas
        f = -smin(-f, elipse(q, (.1040, s * .0075, .0688), (.0062, .0038, .0046)), F(.003))             # orificios
    g = 1.0 if w else .78
    for s in (1, -1):
        f = smin(f, cono(q, (.0955, s * .0225, .0530), (.1000, s * .0065, .0556), .0026, .0042 * g), F(.006))
        f = smin(f, cono(q, (.0950, s * .0215, .0500), (.0990, s * .0070, .0472), .0026, .0050 * g), F(.006))
    f = smin(f, elipse(q, (.1005, 0, .0546), (.0044 * g, .0070, .0040 * g)), F(.004))
    f = smin(f, elipse(q, (.0988, 0, .0470), (.0052 * g, .0110, .0048 * g)), F(.005))
    return -smin(-f, elipse(q, (.1040, 0, .0514), (.0100, .0230, .0009)), F(.0020))                     # línea de la boca


def cabeza(P, m, fino=False):
    c = P.c; w = c.mujer; e = ESC(w)
    q = [x / F(e) for x in local(m, *P.hueso['cabeza'])]; n = local(m, *P.hueso['cuello'])
    g = .80 if w else 1.0
    k = cono(n, (-.010, 0, -.06), (.010, 0, .085), .062 * g, .053 * g)
    for s in (1, -1): k = smin(k, cono(n, (.030, s * .012, -.035), (.004, s * .046, .085), .010, .012), F(.02))
    return smin(cara(q, w, fino) * F(e), k, F(.028)), q


def rasgos(P, m, f, q):
    """Labios, cejas, párpados y pestañas: piezas finas con su propio color, pegadas a la piel `f`."""
    w = P.c.mujer; e = ESC(w); x, y, z = q; a = np.abs(y); f = f / F(e)
    g = 1.0 if w else .78; u = np.clip(1 - (a / F(.0245)) ** 2, 0, 1)
    alto = F(.0518) + F(.0058 * g) * u ** F(.75) - F(.0010) * np.exp(-(y / F(.0045)) ** 2); bajo = F(.0512) - F(.0078 * g) * u ** F(.85)
    lab = np.maximum(np.maximum(f - F(.0005), np.maximum(z - alto, bajo - z)), np.maximum(a - F(.0245), F(.085) - x))
    t = np.clip((a - F(.009)) / F(.040), 0, 1); zc = F(.1236) + F(.0026) * (1 - (2 * t - F(1.15)) ** 2 / F(1.3225)); h = F(.0027 if w else .0040) * (1 - F(.70) * t)
    cej = np.maximum(np.maximum(f - F(.0008), np.abs(z - zc) - h), np.maximum(np.maximum(F(.009) - a, a - F(.049)), F(.06) - x))
    yy = a - F(OJO[1]); u = np.clip(1 - (yy / F(.0150)) ** 2, 0, 1); cae = F(.0010) * yy / F(.015)
    arriba = F(OJO[2]) + F(.0041) * u + cae; abajo = F(OJO[2]) - F(.0047) * u + cae
    d2 = (x - F(OJO[0])) ** 2 + yy ** 2 + (z - F(OJO[2])) ** 2
    bola = np.sqrt(d2) - F(.0138); par = np.minimum(np.maximum(bola, arriba - z), np.maximum(bola, z - abajo))
    pes = np.maximum(np.maximum(np.sqrt(d2) - F(.0146), arriba - z), z - arriba - F(.0018 if w else .0012))
    return lab * F(e), cej * F(e), par * F(e), pes * F(e)


def pelo(P, m, q):
    """Pelo corto, más largo por arriba, o recogido en una coleta. Se afina hasta desaparecer en el nacimiento."""
    c = P.c; w = c.mujer; x, y, z = q; f = craneo(q, w)
    paso = lambda v: np.clip(v, 0, 1) ** 2 * (3 - 2 * np.clip(v, 0, 1))
    if w:
        dl = np.minimum((z - F(.176)) * F(.72) + (F(.079) - x) * F(.69) - np.abs(y) * F(.05), z + np.maximum(-x - F(.005), 0) * F(.35) - F(.060))
        T = F(.0055) + F(.0030) * paso((z - F(.150)) / F(.05))
    else:
        dl = np.minimum((z - F(.178)) * F(.75) + (F(.0770) - x) * F(.66) - np.maximum(np.abs(y) - F(.022), 0) * F(.22) + F(.0016) * np.sin(y * F(260)) * np.sin(x * F(190) + z * F(150)), z + np.maximum(-x - F(.01), 0) * F(.55) - F(.066))
        T = F(.0040) + F(.0115) * paso((z - F(.152)) / F(.045)) + F(.0055) * np.exp(-((x - F(.050)) / F(.035)) ** 2) * paso((z - F(.17)) / F(.03))
    f = np.maximum(f - T * np.clip(dl / F(.028), F(.03), 1), -dl)
    if w:
        f = smin(f, elipse(q, (-.098, 0, .162), (.028, .028, .028)), F(.02))
        g = elipse(q, (-.126, 0, .148), (.026, .025, .034)); g = smin(g, cono(q, (-.133, 0, .133), (-.130, 0, .035), .027, .020), F(.03)); g = smin(g, cono(q, (-.130, 0, .035), (-.118, 0, -.035), .020, .006), F(.02))
        f = smin(f, g, F(.012))
    return f * F(ESC(w))


def calzado(P, m, l):
    c = P.c; sg = 1 if l == 'I' else -1; e = .93 if c.mujer else 1.0
    q = [x / F(e) for x in local(m, *P.hueso['pie' + l])]; u = [x / F(e) for x in local(m, *P.hueso['punta' + l])]
    # Horma
    f = elipse(q, (-.030, 0, -.034), (.052, .0385, .050))
    f = smin(f, cono(q, (-.006, 0, .012), (-.010, 0, -.03), .0405, .043), F(.02))
    f = smin(f, cono(q, (.012, 0, -.026), (.100, sg * .003, -.047), .0385, .0335), F(.03))
    f = smin(f, elipse(u, (.030, sg * .003, .010), (.064, .0435, .030)), F(.035))
    f = np.maximum(f, q[2] - F(.026) + q[0] * F(.25))
    f = np.maximum(f, -cono(q, (-.004, 0, .0), (-.004, 0, .06), .034, .036))          # boca de la zapatilla
    # Suela: la misma silueta, algo más ancha y plana por abajo
    s1 = np.minimum(elipse(q, (-.026, 0, -.066), (.064, .0435, .040)), cono(q, (-.02, 0, -.062), (.085, sg * .003, -.062), .041, .042))
    s2 = elipse(u, (.030, sg * .003, .002), (.072, .0485, .040))
    s = smin(s1, s2, F(.03))
    s = np.maximum(np.maximum(s, q[2] + F(.060) - np.maximum(-q[0], 0) * F(.10)), np.maximum(-(q[2] + F(.0875)), -(u[2] + F(.0275))))
    # Delante de la almohadilla manda la puntera; detrás, el talón
    f = np.maximum(f, -(s - F(.001))); f = np.maximum(f, np.maximum(-(q[2] + F(.080)), -(u[2] + F(.021))))
    cor = None
    for x in (.026, .042, .058, .074):
        z = .0125 - (x - .026) * .34
        for t in (1, -1):
            k = cono(q, (x, 0, z), (x + .004, t * .019, z - .0065), .0030, .0030); cor = k if cor is None else np.minimum(cor, k)
    return f * F(e), s * F(e), cor * F(e)


def caja_de(pts, m): pts = np.array(pts); return pts.min(0) - m, pts.max(0) + m


def construir(P, vox=1.0):
    """Devuelve {pieza: (puntos, caras, normales, coordenadas en reposo)}."""
    c = P.c; H = P.hueso; out = {}
    cierre = {l: P.d['mano' + l].get('cierre', 1.0) for l in 'ID'}

    def pon(nombre, m, f, hueso, guarda=None):
        r = superficie(m, f)
        if r is None: return
        p, caras, nn = r; R, o = H[hueso]; rep = (p - o) @ R
        if guarda is not None: g = guarda(rep)[caras]; caras = caras[g.any(1) if nombre == 'piel_cabeza' else g.all(1)]
        out[nombre] = (p, caras, nn, rep)

    # Cabeza y cuello
    lo, hi = caja_de([P.punto('cabeza', -.02, 0, .02), P.punto('cabeza', 0, 0, .13), P.punto('cuello', 0, 0, -.05)], .125)
    e = ESC(c.mujer); cc, ch = CARA
    # La cara va aparte, con una rejilla más fina: la nariz, los labios y los párpados no caben en la del resto de la cabeza.
    dentro = lambda holgura: lambda r: (np.abs(r / e - np.array(cc)) < np.array(ch) - holgura).all(1)
    m = Malla(lo, hi, .0028 * vox); f, q = cabeza(P, m, True); pon('piel_cabeza', m, f, 'cabeza', lambda r: ~dentro(.004)(r))
    esq = [P.punto('cabeza', (cc[0] + sx * ch[0]) * e, sy * ch[1] * e, (cc[2] + sz * ch[2]) * e) for sx in (1, -1) for sy in (1, -1) for sz in (1, -1)]
    m = Malla(*caja_de(esq, .004), .0013 * vox); f, q = cabeza(P, m, True); pon('piel_cara', m, f, 'cabeza', dentro(0))
    for nombre, g in zip(('labios', 'cejas', 'piel_parpados', 'pestanas'), rasgos(P, m, f, q)): pon(nombre, m, g, 'cabeza')
    lo, hi = caja_de([P.punto('cabeza', -.03, 0, .02), P.punto('cabeza', 0, 0, .13), P.punto('cabeza', -.12, 0, .05)], .13)
    m = Malla(lo, hi, .0030 * vox); q = [x / F(e) for x in local(m, *H['cabeza'])]; pon('pelo', m, pelo(P, m, q), 'cabeza')

    for l in 'ID':
        sg = 1 if l == 'I' else -1
        # Brazo desde dentro de la manga hasta la punta de los dedos, en una sola pieza
        codo = H['ante' + l][1]; mu = H['mano' + l][1]; g = .86 if c.mujer else 1.0
        pts = [H['brazo' + l][1] * .6 + codo * .4, codo, mu] + [P.punto('mano' + l, x, y, z) for x in (-.02, .075) for y in (-.06, .06) for z in (.02, -.18)]
        m = Malla(*caja_de(pts, .055), .0030 * vox)
        f, q, r = brazo(P, m, l); f = np.maximum(f, q[2] + F(.06))
        pon('piel_brazo' + l, m, smin(f, mano(P, m, l, cierre[l]), F(.018)), 'ante' + l)
        # Pierna
        lo, hi = caja_de([H['muslo' + l][1], H['pierna' + l][1], H['pie' + l][1]], .10); m = Malla(lo, hi, .0045 * vox)
        f, q, r = pierna(P, m, l, *((.004, 0) if c.mujer else (0, 0)))
        if c.mujer:
            f = np.maximum(f, -(r[2] + F(c.pierna - .075))); pon('malla_pierna' + l, m, f, 'pierna' + l)
            m = Malla(*caja_de([H['pie' + l][1], P.punto('pierna' + l, 0, 0, -c.pierna + .12)], .07), .0035 * vox); f, q, r = pierna(P, m, l); pon('piel_tobillo' + l, m, f, 'pierna' + l)
        else:
            pon('piel_pierna' + l, m, f, 'pierna' + l)
        m = Malla(*caja_de([H['pie' + l][1], P.punto('pierna' + l, 0, 0, -c.pierna + .10)], .07), .0030 * vox)
        f, q, r = pierna(P, m, l, .0035); f = np.maximum(np.maximum(f, r[2] + F(c.pierna - (.062 if c.mujer else .095))), -(r[2] + F(c.pierna + .03))); pon('calcetin' + l, m, f, 'pierna' + l)
        pts = [P.punto('pie' + l, x, y, z) for x in (-.09, .13) for y in (-.05, .05) for z in (.04, -.10)] + [P.punto('punta' + l, .11, 0, 0)]
        m = Malla(*caja_de(pts, .02), .0026 * vox); f, s, cor = calzado(P, m, l); pon('zapa' + l, m, f, 'pie' + l); pon('suela' + l, m, s, 'pie' + l); pon('suela_cordones' + l, m, cor, 'pie' + l)

    # Camiseta: torso y mangas en una sola pieza
    pts = [H[k][1] for k in ('pelvis', 'vientre', 'torax', 'cuello')] + [H['brazo' + l][1] for l in 'ID'] + [P.punto('brazo' + l, 0, 0, -c.brazo * .6) for l in 'ID']
    m = Malla(*caja_de(pts, .20), .0050 * vox)
    f, q = torso(P, m, .0065, .005)
    bajo = q['pelvis']; hem = -(bajo[2] + F(.018 if not c.mujer else -.012))
    # La camiseta cae por encima del pantalón, sin bajar por los muslos al sentarse.
    flex = max(min(float((H['muslo' + l][0][:, 2] * -1) @ H['pelvis'][0][:, 0]), 1) for l in 'ID'); flex = max(flex, 0)
    falda = np.maximum(pantalon(P, m, .009), elipse(bajo, (-.015 - .035 * flex, 0, .05), (.168 - .035 * flex, .205, .16)))
    f = smin(f, falda, F(.03))
    f = np.maximum(f + arrugas(q['torax'], .0022 if not c.mujer else .0014), hem)
    # Escote redondo con su ribete
    inc = rot('y', 20); R0, p0 = H['torax'][0], H['cuello'][1]
    a = local(m, R0 @ inc, p0 + R0 @ V(.004, 0, -.004)); rx, ry = (.062, .062) if c.mujer else (.072, .072)
    rho = np.sqrt((a[0] / F(rx)) ** 2 + (a[1] / F(ry)) ** 2)
    hueco = np.maximum((rho - 1) * F(min(rx, ry)), -(a[2] + F(.05)))
    f = -smin(-f, hueco, F(.012))
    f = smin(f, np.sqrt(((rho - 1) * F(min(rx, ry))) ** 2 + (np.maximum(np.abs(a[2] - F(.002)) - F(.005), 0)) ** 2) - F(.0062), F(.006))
    for l in 'ID':
        b, u, _ = brazo(P, m, l, .0075, .0055, manga=True)
        largo = c.brazo * (.60 if not c.mujer else .42)
        b = np.maximum(b, -(u[2] + F(largo)))
        d = np.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2)
        b = b + arrugas(u, .0016, 2.0)
        f = smin(f, b, np.maximum(F(.06) * np.clip(1 - (d - F(.07)) / F(.13), 0, 1), F(.004)))
    pon('camiseta', m, f, 'torax')

    # Pantalón corto, o cintura de las mallas
    pts = [H['pelvis'][1], H['vientre'][1]] + [P.punto('muslo' + l, 0, 0, -c.muslo * .62) for l in 'ID']
    m = Malla(*caja_de(pts, .19), .0050 * vox)
    pon('malla_cintura' if c.mujer else 'pantalon', m, pantalon(P, m), 'pelvis')
    return out


def pantalon(P, m, extra=0.0):
    c = P.c; H = P.hueso; o = (.004 if c.mujer else .006) + extra
    q = local(m, *H['pelvis']); v = local(m, *H['vientre'])
    f = elipse(q, (-.008, 0, .010), ((.100 if c.mujer else .104) + o, (.152 if c.mujer else .148) + o, .115 + o))
    f = smin(f, elipse(v, (.006, 0, .04), ((.084 if c.mujer else .100) + o, (.112 if c.mujer else .135) + o, .11)), F(.06))
    for l in 'ID':
        sg = 1 if l == 'I' else -1
        b, u, _ = pierna(P, m, l, o, 0 if c.mujer else .014)
        if not c.mujer: b = b + arrugas(u, .0024, 5.0)
        g = elipse(q, (-.062, sg * .070, -.018), (.079 + o, .080 + o, .092 + o)); b = smin(b, g, F(.06))
        b = np.maximum(b, -(u[2] + F(c.muslo * (.50 if c.mujer else .58))))
        d = np.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2)
        f = smin(f, b, np.maximum(F(.07) * np.clip(1 - (d - F(.09)) / F(.12), 0, 1), F(.004)))
    return np.maximum(f, v[2] - F(.06))


def ojos(P):
    """Centro, mirada y radio de cada ojo."""
    R, p = P.hueso['cabeza']; e = ESC(P.c.mujer)
    return [(p + R @ (V(OJO[0], s * OJO[1], OJO[2]) * e), R, R_OJO * e) for s in (1, -1)]


def de_pie(c, **k):
    """Postura neutra, punto de partida de los ejercicios."""
    h = c.z_pelvis
    d = {'pelvis': V(0, 0, h - .006)}
    for l, s in (('I', 1), ('D', -1)):
        d['mano' + l] = {'p': V(.015, s * (c.hombro_y + .055), h + c.hombro_z - h - c.brazo - c.ante + .012), 'codo': V(-1, s * .35, 0), 'dedos': V(.06, 0, -1), 'palma': V(0, -s, 0), 'cierre': .28}
        d['pie' + l] = {'p': V(-.01, s * (c.cadera_y + .012), c.tobillo), 'rodilla': V(1, s * .12, 0), 'rot': rot('z', s * 7)}
    d.update(k); return d
