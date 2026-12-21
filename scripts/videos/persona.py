"""Persona en 3D hecha desde cero: anatomía con volúmenes suaves y esqueleto con cinemática inversa.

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


def medio_pie(P, l):
    """Punto del suelo bajo el centro del pie: ahí debe caer el peso."""
    R, p = P.hueso['pie' + l]; d = R @ V(1, 0, 0); return p + norm(V(d[0], d[1], 0)) * .055


def centro_de_masa(P, cargas=()):
    """Centro de masas de la persona, con el reparto habitual del peso por segmentos, y de lo que carga:
    `cargas` = [(fracción del peso del cuerpo, punto)]."""
    H = P.hueso; pp = H['pelvis'][1]; cu = H['cuello'][1]
    com = .081 * (H['cabeza'][1] + H['cabeza'][0] @ V(0, 0, .10)) + .497 * (pp * .55 + cu * .45); m = 1.
    for l in 'ID':
        cad, rod, tob = H['muslo' + l][1], H['pierna' + l][1], H['pie' + l][1]; hom, cod, mun = H['brazo' + l][1], H['ante' + l][1], H['mano' + l][1]
        com = com + .028 * (hom + cod) / 2 + .016 * (cod + mun) / 2 + .006 * (mun + H['mano' + l][0] @ V(0, 0, -.08))
        com = com + .100 * (cad * .57 + rod * .43) + .0465 * (rod * .57 + tob * .43) + .0145 * (tob + H['pie' + l][0] @ V(.06, 0, -.04))
    for k, q in cargas: com = com + k * np.asarray(q, float); m += k
    return com / m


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


def superficie(m, f, iso=0.0, extra=()):
    """Con `extra`, devuelve también el valor de esos campos en cada punto."""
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
    r = (p + m.lo) * m.vox, np.concatenate([c, np.concatenate([t, t[:, 2:]], 1)]) if len(t) else c, nn
    return r + ([muestra(x) for x in extra],) if extra else r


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
        if not w:
            f = smin(f, elipse(q['torax'], T(.030, s * .072, .408), (.050 + o, .092 + o, .070 + o)), F(.07))
        f = smin(f, elipse(q['torax'], T(-.058, s * .086 * an, .345), (.056 + o, .078 * an + o, .150 + o)), k)
        f = smin(f, cono(q['torax'], T(-.034, s * .02, .518), T(-.020, s * (c.hombro_y - .012), .462), (.044 if w else .055) + o, (.043 if w else .053) + o), F(.07))
    for s in (1, -1): f = smin(f, cono(q['torax'], T(-.026, s * .045, .512), T(-.022, s * (c.hombro_y - .035), .482), (.046 if w else .058) + o, (.042 if w else .052) + o), F(.05))
    f = smin(f, elipse(q['vientre'], U(-.004, 0, .145), ((.084 if w else .101) + o, (.120 if w else .136) + o, .155 + o)), F(.07))
    f = smin(f, elipse(q['pelvis'], (-.008, 0, .010), ((.100 if w else .104) + o + caida, (.152 if w else .148) + o + caida, .115 + o)), F(.07))
    return f, q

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


ESC = lambda w: 1.0 if w else 1.05
# Zona de la cara que se calcula con más detalle: (centro, mitad de cada lado), en medidas de la cabeza.
def craneo(q, w):
    f = elipse(q, (0, 0, .128), (.094, .0755, .088))
    return smin(f, elipse(q, (-.030, 0, .085), (.058, .062, .052)), F(.03))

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
