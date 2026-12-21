"""Los 53 movimientos. Cada uno es una función del tiempo: t = 0 posición inicial, t = 1 posición final.

`ciclo` = True para los que no van y vuelven (andar, pedalear): t recorre la vuelta entera.
Coordenadas en metros, con la persona mirando hacia +x y su izquierda en +y.
"""
from escena import *

EJ = {}
I = np.eye(3)
Y = lambda g: rot('y', g)
X = lambda g: rot('x', g)
Z = lambda g: rot('z', g)
mez = lambda a, b, t: np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t
grados = lambda a, b, t: a + (b - a) * t


def ejercicio(id, mujer=False, cam=((0, 0, .9), 50, 6, 4.8), ciclo=False, seg=4.2, pausa=.14, focal=70):
    def d(f): EJ[id] = dict(id=id, f=f, mujer=mujer, cam=cam, ciclo=ciclo, seg=seg, pausa=pausa, focal=focal); return f
    return d


def lados(f): return {'I': f(1), 'D': f(-1)}


def pies(d, c, x=0., sep=.0, y=None, polo=.12, giro=7):
    for l, s in (('I', 1), ('D', -1)):
        yy = (c.cadera_y + .012 + sep) if y is None else y
        d['pie' + l] = {'p': V(x - .03, s * yy, c.tobillo), 'rodilla': V(1, s * polo, 0), 'rot': Z(s * giro)}   # de pie, el peso cae unos centímetros por delante del tobillo
    return d


def mano(p, codo, dedos, palma, cierre=1., **k): return {'p': np.asarray(p, float), 'codo': np.asarray(codo, float), 'dedos': np.asarray(dedos, float), 'palma': np.asarray(palma, float), 'cierre': cierre, **k}


def agarre(centro, eje, codo, dorso, l, palma=None, **k):
    """Mano cerrada alrededor de una barra: `eje` de la barra, `dorso` hacia dónde mira el antebrazo→dedos."""
    ded = norm(np.asarray(dorso, float)); eje = norm(np.asarray(eje, float))
    pal = np.cross(ded, eje) if palma is None else np.asarray(palma, float)
    pal = norm(pal - ded * np.dot(pal, ded))
    return mano(np.asarray(centro, float) - ded * .082 - pal * .030, codo, ded, pal, 1., **k)


def en_cadera(d, c, pel, R):
    """Manos en la cintura."""
    for l, s in (('I', 1), ('D', -1)):
        d['mano' + l] = mano(pel + R @ V(-.02, s * .165, .115), R @ V(-.55, s * 1, -.1), R @ V(.75, -s * .35, -.45), R @ V(-.25, -s * 1, 0), .35)
    return d


def de_rodillas(d, l, rx, y, c, punta=62):
    """Espinilla en el suelo, hacia atrás desde la rodilla en (rx, y)."""
    d['pie' + l] = {'p': V(rx - c.pierna + .008, y, .044), 'rodilla': V(1, 0, -.55), 'rot': Y(158), 'dedos': 0}
    return d


def equilibra(c, pose, carga=0., dx=0.):
    """`pose(dx)` da la postura con la cadera `dx` más adelante y, detrás, el punto de lo que se carga (o None).
    Busca el `dx` con el que el peso de la persona y de la carga cae sobre el centro de los pies: así nadie se cae hacia atrás."""
    for _ in range(10):
        r = pose(dx); P = Postura(c, dict(r[0])); q = r[1] if len(r) > 1 else None
        e = (medio_pie(P, 'I')[0] + medio_pie(P, 'D')[0]) / 2 - centro_de_masa(P, [(carga, q)] if q is not None and carga else ())[0]
        if abs(e) < .002: break
        dx += e
    return r


ang = lambda a, b: float(np.degrees(np.arccos(np.clip(np.dot(norm(a), norm(b)), -1, 1))))


def busca(f, objetivo, a, b, n=18):
    """El valor entre a y b con el que f da el objetivo (f solo sube o solo baja en ese tramo)."""
    sube = f(b) > f(a)
    for _ in range(n):
        m = (a + b) / 2
        if (f(m) < objetivo) == sube: a = m
        else: b = m
    return (a + b) / 2


def prueba(c, d, **k):
    """La postura de d para medirla, aunque todavía le falten las manos o los pies."""
    q = dict(d)
    for l, s in (('I', 1), ('D', -1)):
        q.setdefault('mano' + l, mano((0, s * .3, 0), (0, s, 0), (1, 0, 0), (0, 0, -1), **k))
        q.setdefault('pie' + l, {'p': V(0, s * .1, 0), 'rodilla': V(1, 0, 0), 'rot': np.eye(3)})
    return Postura(c, q)


def hombros(c, d, **k):
    """Dónde quedan los hombros con el tronco de d."""
    H = prueba(c, {a: b for a, b in d.items() if not a.startswith('mano')}, **k).hueso; return {l: H['brazo' + l][1] for l in 'ID'}


def codo_de(c, d, l='I'):
    """Cuánto se dobla el codo."""
    H = prueba(c, d).hueso; return 180 - ang(H['brazo' + l][1] - H['ante' + l][1], H['mano' + l][1] - H['ante' + l][1])


def cadera_de(c, d, l='I'):
    """Flexión de la cadera, con signo: 0 con el muslo en la línea de la pelvis."""
    H = prueba(c, d).hueso; T = H['pelvis'][0] @ V(0, 0, 1); K = H['pierna' + l][1] - H['muslo' + l][1]
    a = np.degrees(np.arctan2(K[2], K[0]) - np.arctan2(T[2], T[0])) - 180; return float((a + 180) % 360 - 180)


def empuja(c, d, l, s, hom, u, eje, **k):
    """Mano de un press con mancuerna: el codo en hom + u·brazo y la muñeca justo encima, con el antebrazo vertical. Devuelve el centro de la mancuerna."""
    codo = hom + norm(np.asarray(u, float)) * c.brazo; mun = codo + V(0, 0, c.ante); p = mun + V(.030, 0, .082)
    d['mano' + l] = agarre(p, eje, codo - (hom + mun) / 2 + V(0, s * .004, -.002), (0, 0, 1), l, palma=(1, 0, 0), **k); return p


def talon(c, g):
    """Altura del tobillo cuando el talón sube `g` grados y la puntera sigue en el suelo."""
    a = np.radians(g); return .115 * c.e * np.sin(a) + .060 * np.cos(a) + .0275 * (.95 if c.mujer else 1)


# ───────────── Rodilla ─────────────

@ejercicio('prensa-piernas', cam=((.42, 0, .62), 82, 12, 4.9))
def f(c, t):
    R = Y(-32); pel = V(0, 0, .50); d = {'pelvis': pel, 'rot': R, 'vientre': Y(4), 'torax': Y(4), 'cuello': Y(3), 'cabeza': Y(0)}
    x = grados(.50, .800, t); n = 12
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(x, s * .125, .70), 'rodilla': V(0, s * .10, 1), 'rot': Z(s * 6) @ Y(-90 + n)}
        d['mano' + l] = agarre((-.03, s * .285, .50), (1, 0, .1), (-1, s * .5, 0), (.35, 0, -1), l, palma=(0, -s, 0))
    def eq():
        px = x + .098; G = Y(n)
        o = [cojin((-.215, 0, .80), (.10, .40, .78), Y(-30)), cojin((.02, 0, .385), (.44, .42, .10), Y(-6))]
        o += [bloque((px + .030, 0, .70), (.045, .56, .56), AZUL(), .02, G), bloque((px + .004, 0, .70), (.012, .50, .50), GOMA(), .005, G)]
        for s in (1, -1):
            o += [tubo((-.45, s * .30, .035), (1.42, s * .30, .035), .030, BLANCO()), tubo((-.10, s * .26, .16), (1.40, s * .26, .16), .020, ACERO()), tubo((-.03, s * .245, .40), (-.03, s * .285, .50), .014, NEGRO()), tubo((-.10, s * .285, .492), (.06, s * .285, .508), .018, GOMA())]
            o += [tubo((px + .06, s * .18, .66), (px + .20, s * .26, .20), .022, BLANCO()), tubo((px + .12, s * .26, .16), (px + .28, s * .26, .16), .034, NEGRO()), tubo((-.38, s * .14, .10), (-.36, s * .14, 1.06), .026, BLANCO())]
        o += [tubo((-.40, -.30, .035), (-.40, .30, .035), .030, BLANCO()), tubo((1.40, -.30, .035), (1.40, .30, .035), .030, BLANCO()), tubo((0, 0, .05), (0, 0, .34), .035, AZUL()), tubo((-.36, 0, .20), (.18, 0, .30), .028, AZUL())]
        return o
    return d, eq


@ejercicio('sentadilla-banco', mujer=True, cam=((-.06, 0, .78), 48, 6, 5.0))
def f(c, t):
    u = 1 - (1 - t) ** 1.4; h = grados(c.z_pelvis - .003, .555, t); inc = grados(2, 40, u)      # la cadera arranca antes que las rodillas
    def pose(dx):
        d = {'pelvis': V(dx, 0, h), 'rot': Y(inc * .9), 'vientre': Y(grados(0, 4, t)), 'torax': Y(grados(0, -4, t)), 'cuello': Y(-inc * .22), 'cabeza': Y(-inc * .16)}
        pies(d, c, .03, .03, polo=.22, giro=12)
        hs = V(dx, 0, h) + Y(inc * .9) @ V(0, 0, c.hombro_z - c.z_pelvis)
        for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano((hs[0] + c.brazo + c.ante - .035, s * .14, hs[2] - .02), (0, s * .5, -1), (1, -s * .05, -.03), (0, 0, -1), .12)
        return d,
    d, = equilibra(c, pose, dx=-.2 * t)
    def eq():
        o = [cojin((-.40, 0, .405), (.42, .46, .075)), cojin((-.635, 0, .80), (.055, .44, .26), Y(-6))]
        for s in (1, -1): o += [tubo((-.23, s * .19, .02), (-.23, s * .19, .37), .015, BLANCO()), tubo((-.60, s * .19, .02), (-.60, s * .19, .37), .015, BLANCO()), tubo((-.60, s * .19, .37), (-.655, s * .19, .90), .015, BLANCO()), tubo((-.60, s * .19, .37), (-.22, s * .19, .37), .014, BLANCO())]
        return o
    return d, eq


@ejercicio('sentadilla-goblet', cam=((0, 0, .80), 42, 5, 5.0))
def f(c, t):
    u = 1 - (1 - t) ** 1.4; h = grados(c.z_pelvis - .006, .47, t); inc = grados(2, 30, u); R = Y(inc); arr = R @ V(0, 0, 1); ad = R @ V(1, 0, 0)
    def pose(dx):
        pel = V(dx, 0, h); d = {'pelvis': pel, 'rot': R, 'vientre': Y(grados(0, 2, t)), 'torax': Y(grados(0, -5, t)), 'cuello': Y(-inc * .22), 'cabeza': Y(-inc * .16)}
        pies(d, c, .02, .075, polo=.45, giro=20)
        q = pel + R @ V(.215, 0, .37)
        for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano(q + arr * (-.075) + V(0, s * .060, 0) - ad * .01, R @ V(-.2, s * .55, -1), norm(arr * .9 + ad * .35), V(0, -s, 0) + arr * .3, .25)
        return d, q
    d, q = equilibra(c, pose, .15, -.12 * t)
    return d, lambda: mancuerna(q + arr * .02, arr, .062, .16)


@ejercicio('step-up', mujer=True, cam=((.12, 0, .95), 98, 6, 5.6), seg=4.6)
def f(c, t):
    alto = .36; u = np.clip(t / .86, 0, 1); u = u * u * (3 - 2 * u); w = np.clip((t - .10) / .80, 0, 1); w = w * w * (3 - 2 * w)
    inc = 16 * np.sin(np.pi * min(t * 1.15, 1)) + 3 * (1 - t)
    d = {'pelvis': V(grados(-.04, .36, u), grados(0, 0, t), grados(c.z_pelvis - .035, c.z_pelvis + alto - .010, u)), 'rot': Y(inc), 'cuello': Y(-inc * .4), 'cabeza': Y(-inc * .2)}
    d['pieI'] = {'p': V(.36, c.cadera_y + .01, alto + c.tobillo), 'rodilla': V(1, .1, 0), 'rot': Z(5)}
    px = grados(-.10, .36, w); pz = alto * np.clip(w * 1.45, 0, 1) + .055 * np.sin(np.pi * w); g = 34 * np.sin(np.pi * np.clip((t - .08) / .62, 0, 1))
    d['pieD'] = {'p': V(px - .03 * np.sin(np.radians(g)), -c.cadera_y - .01, pz + talon(c, g * (1 - w) + 0)), 'rodilla': V(1, -.1, 0), 'rot': Z(-5) @ Y(g)}
    hs = d['pelvis'] + Y(inc) @ V(0, 0, c.hombro_z - c.z_pelvis); b = np.sin(np.pi * t)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano(hs + V(.05 - s * .16 * b, s * (c.hombro_y + .05), -c.brazo - c.ante + .03 + .06 * b), (-1, s * .35, 0), (.25, 0, -1), (0, -s, 0), .35)
    def eq(): return [bloque((.42, 0, alto / 2 - .005), (.48, .62, alto - .012), AZUL(), .03), bloque((.42, 0, alto - .008), (.46, .60, .016), GOMA(), .008)] + [bloque((.42 - .241, 0, alto * .5), (.004, .30, .12), BLANCO(), .002)]
    return d, eq


@ejercicio('zancada-atras', cam=((-.14, 0, .85), 55, 5, 5.4), seg=4.6)
def f(c, t):
    pel = V(grados(0, -.27, t), 0, grados(c.z_pelvis - .012, .565, t)); R = Y(grados(1, 7, t)); d = {'pelvis': pel, 'rot': R, 'cuello': Y(-3)}
    en_cadera(d, c, pel, R)
    d['pieI'] = {'p': V(.07, c.cadera_y + .012, c.tobillo), 'rodilla': V(1, .08, 0), 'rot': Z(4)}
    w = t; alto = .10 * np.sin(np.pi * w); g = grados(0, 58, np.clip(w * 1.3, 0, 1))
    d['pieD'] = {'p': V(grados(.0, -.74, w), -c.cadera_y - .012, talon(c, g) + alto), 'rodilla': V(1, -.04, -.2), 'rot': Z(-2) @ Y(g), 'dedos': g * .85}
    return d, None


# ───────────── Cadera ─────────────

def tumbado(d, c, x=0., z=.125, inc=0., y=0.):
    """Boca arriba, con la cabeza hacia -x."""
    d['pelvis'] = V(x, y, z); d['rot'] = Y(-90 + inc); return d


@ejercicio('puente-gluteos', mujer=True, cam=((-.02, 0, .34), 58, 13, 4.5))
def f(c, t):
    hom = V(-.50, 0, .165); L = c.hombro_z - c.z_pelvis
    def pose(inc, px, k):
        R = Y(-90 - inc); d = {'pelvis': hom - R @ V(0, 0, L), 'rot': R, 'vientre': Y(0), 'torax': Y(10 * k), 'cuello': Y(2 + 14 * k), 'cabeza': Y(5 * k)}
        for l, s in (('I', 1), ('D', -1)):
            d['pie' + l] = {'p': V(px, s * .13, c.tobillo), 'rodilla': V(0, s * .05, 1), 'rot': Z(s * 5)}
            d['mano' + l] = mano((-.02, s * .31, .055), (-.2, s * 1, .25), (1, s * .05, -.04), (0, 0, -1), .08)
        return d
    px = .42      # arriba, hombros, cadera y rodillas en línea y las espinillas verticales
    for _ in range(4):
        top = busca(lambda a: cadera_de(c, pose(a, px, 1)), 3, 5, 45); cad = prueba(c, pose(top, px, 1)).hueso['musloI'][1]
        px = cad[0] + np.sqrt(max(c.muslo ** 2 - (cad[2] - c.tobillo - c.pierna) ** 2, 0))
    return pose(grados(0, top, t), px, t), lambda: esterilla(-.98, .78)


@ejercicio('peso-muerto-mancuernas', cam=((-.05, 0, .84), 52, 5, 5.0))
def f(c, t):
    inc = grados(2, 66, t); R = Y(inc); h = grados(c.z_pelvis - .006, c.z_pelvis - .040, t); o = {}      # la cadera va atrás y las rodillas apenas se doblan
    def pose(dx):
        pel = V(dx, 0, h); d = {'pelvis': pel, 'rot': R, 'vientre': Y(0), 'torax': Y(0), 'cuello': Y(-inc * .08), 'cabeza': Y(-inc * .06)}; pies(d, c, .0, .012, polo=.1, giro=5)
        hs = pel + R @ V(-.018, 0, c.hombro_z - c.z_pelvis); x = grados(dx + .145, .125, t); z = max(hs[2] - c.brazo - c.ante + .018, .36)      # las mancuernas, pegadas a las piernas
        for l, s in (('I', 1), ('D', -1)):
            p = V(x, s * .17, z - .075); o[l] = p; d['mano' + l] = agarre(p, (0, 1, 0), (-1, s * .5, 0), (.02, 0, -1), l, palma=(-1, 0, 0))
        return d, (o['I'] + o['D']) / 2
    d, _ = equilibra(c, pose, .25, -.15 * t)
    return d, lambda: sum([mancuerna(p, (0, 1, 0)) for p in o.values()], [])


@ejercicio('curl-femoral-maquina', mujer=True, cam=((.18, 0, .72), 62, 10, 4.9))
def f(c, t):
    R = Y(-16); pel = V(0, 0, .62); d = {'pelvis': pel, 'rot': R, 'vientre': Y(3), 'torax': Y(3), 'cuello': Y(6), 'cabeza': Y(4)}
    g = np.radians(grados(8, 100, t)); k = V(.40, 0, .665); o = V(np.cos(g), 0, -np.sin(g))
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': k + o * (c.pierna) + V(0, s * .10, 0), 'rodilla': V(.3, s * .02, 1), 'rot': Y(np.degrees(g) - 90 - 8)}
        d['mano' + l] = agarre((.16, s * .255, .72), (1, 0, 0), (-1, s * .6, -.2), (.3, 0, -1), l, palma=(0, -s, 0))
    r = k + o * (c.pierna - .045) + V(np.cos(g + np.pi / 2), 0, -np.sin(g + np.pi / 2)) * .098; ej = k + V(.0, 0, -.02)
    def eq():
        o2 = [cojin((-.185, 0, .99), (.10, .38, .74), Y(-15)), cojin((.14, 0, .505), (.50, .40, .10), Y(-4)), cojin((.235, 0, .795), (.13, .44, .10))]
        o2 += [tubo(r - V(0, .20, 0), r + V(0, .20, 0), .052, CUERO()), tubo(r - V(0, .235, 0), r + V(0, .235, 0), .014, ACERO())]
        for s in (1, -1):
            y = s * .235
            o2 += [tubo(ej + V(0, y, 0), r + V(0, y, 0), .020, AZUL()), tubo(ej + V(0, y - s * .02, 0), ej + V(0, y + s * .035, 0), .050, NEGRO()), tubo((.42, y, .62), (.36, s * .24, .05), .028, BLANCO()), tubo((-.44, s * .24, .035), (.70, s * .24, .035), .030, BLANCO()), tubo((.10, s * .255, .72), (.24, s * .255, .72), .018, GOMA()), tubo((.10, s * .245, .52), (.10, s * .255, .72), .014, NEGRO())]
        o2 += [tubo((-.42, -.24, .035), (-.42, .24, .035), .030, BLANCO()), tubo((-.30, 0, .04), (-.28, 0, 1.15), .034, AZUL()), tubo((-.28, 0, .40), (.20, 0, .44), .032, AZUL()), tubo((.235, 0, .795), (.235, -.235, .72), .012, NEGRO())]
        return o2 + torre(-.62, 0, 1.40, .22 * t)
    return d, eq


@ejercicio('hip-thrust', cam=((.10, 0, .48), 60, 11, 4.8))
def f(c, t):
    d, pel, R = empuje_cadera(c, t)
    q = pel + R @ V(.158, 0, .0); q = V(q[0], 0, q[2])
    for l, s in (('I', 1), ('D', -1)):
        d['mano' + l] = mano(q + V(-.055, s * .155, .015), (-.1, s * 1, .15), (.9, -s * .35, -.1), (0, -s, -.5), .55)
    def eq():
        o = [cojin((-.46, 0, .40), (.30, 1.10, .10)), tubo((-.46, -.45, .30), (-.46, .45, .30), .028, AZUL())]
        for s in (1, -1): o += [tubo((-.46, s * .38, .03), (-.46, s * .38, .34), .028, AZUL()), tubo((-.66, s * .38, .028), (-.26, s * .38, .028), .028, AZUL())]
        return o + mancuerna(q, (0, 1, 0), .062, .20)
    return d, eq


def empuje_cadera(c, t):
    """Hip thrust sin las manos: arriba, hombros, cadera y rodillas en línea y las espinillas verticales."""
    piv = V(-.34, 0, .475); L = .40
    def pose(inc, px, k):
        R = Y(-90 - inc); d = {'pelvis': piv - R @ V(-.118, 0, L), 'rot': R, 'torax': Y(6 * k), 'cuello': Y(4 + 8 * k), 'cabeza': Y(2 + 6 * k)}
        for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(px, s * .15, c.tobillo), 'rodilla': V(0, s * .10, 1), 'rot': Z(s * 8)}
        return d
    px = .50
    for _ in range(4):
        top = busca(lambda a: cadera_de(c, pose(a, px, 1)), 3, -25, 20); cad = prueba(c, pose(top, px, 1)).hueso['musloI'][1]
        px = cad[0] + np.sqrt(max(c.muslo ** 2 - (cad[2] - c.tobillo - c.pierna) ** 2, 0))
    d = pose(grados(top - 38, top, t), px, t); return d, d['pelvis'], d['rot']


# ───────────── Empujar ─────────────

def sentado(c, x=0., z=.56, inc=-8., pie_x=.46, sep=.15):
    d = {'pelvis': V(x, 0, z), 'rot': Y(inc), 'vientre': Y(2), 'torax': Y(2), 'cuello': Y(-inc * .4), 'cabeza': Y(-inc * .3)}
    for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(x + pie_x, s * sep, c.tobillo), 'rodilla': V(.5, s * .12, 1), 'rot': Z(s * 8)}
    return d


@ejercicio('press-pecho-maquina', cam=((.12, 0, .88), 50, 8, 5.3))
def f(c, t):
    d = sentado(c); x = grados(.185, .525, t); y = grados(.29, .215, t)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = agarre((x, s * y, .985), (0, .35, 1), (-.35, s * 1, -.45), (1, 0, 0), l, palma=(0, -s * .8, -.35))
    def eq():
        o = [cojin((-.215, 0, 1.02), (.10, .34, .86), Y(-7)), cojin((.10, 0, .425), (.46, .40, .10))]
        o += [tubo((-.36, 0, .04), (-.34, 0, 1.86), .038, AZUL()), tubo((.08, 0, .05), (.08, 0, .38), .035, AZUL()), tubo((-.40, 0, .035), (.46, 0, .035), .034, BLANCO()), tubo((-.34, -.36, 1.80), (-.34, .36, 1.80), .030, BLANCO()), tubo((.42, -.30, .035), (.42, .30, .035), .034, BLANCO())]
        for s in (1, -1):
            a = V(-.30, s * .36, 1.80); m = V(x * .55 + .02, s * .40, 1.30 - .03 * t); h = V(x, s * y, .985); u = norm(V(0, s * .35, 1))
            o += [curva([a, a * .4 + m * .6 + V(.02, 0, .10), m, h + u * .085 + V(-.02, s * .05, .02), h + u * .075], .019, BLANCO()), tubo(h - u * .075, h + u * .075, .0165, GOMA()), tubo(a - V(0, .03, 0), a + V(0, .03, 0), .045, NEGRO())]
        return o + torre(-.66, 0, 1.75, .30 * t)
    return d, eq


@ejercicio('flexion-inclinada', mujer=True, cam=((-.26, 0, .70), 60, 8, 5.2))
def f(c, t):
    alto = .52; pie = V(-.90, 0, .048); leg = c.muslo + c.pierna; MX = .12      # las manos, casi bajo los hombros: abajo el codo queda sobre la muñeca
    def pose(g):
        u = V(np.cos(np.radians(g)), 0, np.sin(np.radians(g))); pel = pie + V(.04, 0, .095) + u * (leg + .02); d = {'pelvis': pel, 'rot': Y(90 - g), 'cuello': Y(-6), 'cabeza': Y(-5)}
        for l, s in (('I', 1), ('D', -1)):
            d['pie' + l] = {'p': pel - u * (leg - .004) + V(0, s * .10, 0), 'rodilla': V(u[2], 0, -u[0]), 'rot': Y(62 - g * .2), 'dedos': 52}
            d['mano' + l] = mano((MX, s * .28, alto + .035), (-1, s * .6, .1), (1, -s * .08, -.02), (0, 0, -1), .05)
        return d
    # arriba, los brazos casi estirados sin bloquear el codo; abajo, el codo en ángulo recto y no más
    d = pose(grados(busca(lambda a: codo_de(c, pose(a)), 12, 28, 60), busca(lambda a: codo_de(c, pose(a)), 95, 15, 45), t))
    def eq():
        bx = MX + .105; o = [cojin((bx, 0, alto - .045), (.34, 1.05, .09)), tubo((bx, -.42, alto - .11), (bx, .42, alto - .11), .028, AZUL())]
        for s in (1, -1): o += [tubo((bx, s * .38, .03), (bx, s * .38, alto - .09), .028, AZUL()), tubo((bx - .22, s * .38, .028), (bx + .22, s * .38, .028), .028, AZUL())]
        return o
    return d, eq


@ejercicio('press-mancuernas-banco', cam=((-.12, 0, .62), 55, 14, 4.9))
def f(c, t):
    d = {'pelvis': V(.16, 0, .575), 'rot': Y(-90), 'vientre': Y(0), 'torax': Y(-3), 'cuello': Y(4), 'cabeza': Y(0)}
    hom = hombros(c, d); o = {}
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(.60, s * .24, c.tobillo), 'rodilla': V(.6, s * .25, 1), 'rot': Z(s * 12)}
        o[l] = empuja(c, d, l, s, hom[l], mez((.604, s * .720, -.342), (.02, s * .14, .99), t), (.25, 1 * s, 0))      # abajo, el codo a unos 50° del cuerpo
    return d, lambda: banco(-.66, .34, .455) + sum([mancuerna(o[l], (.25 * (1 if l == 'I' else -1), 1, 0)) for l in 'ID'], [])


def respaldo(x=0.): return [cojin((x - .205, 0, .90), (.09, .32, .78), Y(-8)), cojin((x + .10, 0, .425), (.46, .34, .09)), tubo((x - .02, 0, .36), (x + .28, 0, .36), .028, AZUL()), tubo((x + .22, 0, .03), (x + .22, 0, .36), .030, AZUL()), tubo((x - .30, 0, .04), (x - .10, 0, .38), .030, AZUL()), tubo((x + .22, -.24, .028), (x + .22, .24, .028), .028, AZUL()), tubo((x - .32, -.24, .028), (x - .32, .24, .028), .028, AZUL()), tubo((x - .32, 0, .05), (x - .26, 0, .90), .024, AZUL())]


@ejercicio('press-hombro-mancuernas', mujer=True, cam=((.05, 0, 1.0), 32, 4, 5.4))
def f(c, t):
    d = sentado(c); o = {}; alza = grados(0, .035, t); hom = hombros(c, d, alza=alza)
    for l, s in (('I', 1), ('D', -1)): o[l] = empuja(c, d, l, s, hom[l], mez((.366, s * .785, -.5), (.03, s * .14, .99), t), (0, 1 * s, 0), alza=alza)      # los codos, algo por delante del cuerpo
    return d, lambda: respaldo() + sum([mancuerna(p, (0, 1, 0)) for p in o.values()], [])


@ejercicio('press-hombro-maquina', cam=((-.02, 0, 1.02), 46, 6, 5.7))
def f(c, t):
    d = sentado(c); o = {}; zh = .56 + c.hombro_z - c.z_pelvis
    for l, s in (('I', 1), ('D', -1)):
        alza = grados(0, .035, t); o[l] = empuja(c, d, l, s, hombros(c, d, alza=alza)[l], mez((.366, s * .785, -.5), (.03, s * .14, .99), t), (0, 1 * s, 0), alza=alza)
    def eq():
        r = [cojin((-.215, 0, 1.0), (.10, .34, .84), Y(-7)), cojin((.10, 0, .425), (.46, .40, .10)), tubo((-.36, 0, .04), (-.34, 0, 1.62), .038, AZUL()), tubo((.08, 0, .05), (.08, 0, .38), .035, AZUL()), tubo((-.40, 0, .035), (.46, 0, .035), .034, BLANCO()), tubo((.42, -.30, .035), (.42, .30, .035), .034, BLANCO()), tubo((-.42, -.44, 1.18), (-.42, .44, 1.18), .030, BLANCO()), tubo((-.35, 0, 1.18), (-.42, 0, 1.18), .03, BLANCO())]
        for l, s in (('I', 1), ('D', -1)):
            p = o[l]; a = V(-.42, s * .42, 1.18); e = V(p[0], p[1] + s * .10, p[2])
            r += [tubo(a, e, .020, BLANCO()), tubo(a - V(0, .03, 0), a + V(0, .03, 0), .046, NEGRO()), tubo(e + V(0, s * .012, 0), p - V(0, s * .065, 0), .0165, GOMA())]
        return r + torre(-.72, 0, 1.62, .30 * t)
    return d, eq


# ───────────── Tirar ─────────────

def barra_v(p):
    """Agarre en V del remo."""
    return [tubo(p + V(0, s * .055, -.055), p + V(0, s * .055, .055), .015, GOMA()) for s in (1, -1)] + [tubo(p + V(0, s * .055, z * .05), p + V(.085, 0, 0), .007, ACERO()) for s in (1, -1) for z in (1, -1)]


@ejercicio('remo-polea', cam=((.42, 0, .62), 118, 10, 5.1))
def f(c, t):
    inc = grados(7, -7, t); d = {'pelvis': V(0, 0, .50), 'rot': Y(inc), 'vientre': Y(0), 'torax': Y(grados(3, -4, t)), 'cuello': Y(-inc * .5), 'cabeza': Y(-inc * .4)}
    pm = V(grados(.60, .235, t), 0, grados(.80, .70, t))
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(.735, s * .13, .43), 'rodilla': V(0, s * .12, 1), 'rot': Z(s * 4) @ Y(-62)}
        d['mano' + l] = agarre(pm + V(0, s * .055, 0), (0, 0, 1), (-1, s * .30, -.5), (1, 0, grados(.0, .12, t)), l, palma=(0, -s, 0), frente=grados(.045, -.03, t))
    def eq():
        o = [cojin((-.03, 0, .375), (.62, .34, .09)), tubo((-.34, 0, .31), (1.30, 0, .31), .032, AZUL())]
        for s in (1, -1): o += [bloque((.835, s * .13, .42), (.03, .16, .30), GOMA(), .012, Y(28)), tubo((.86, s * .13, .38), (.92, 0, .31), .018, ACERO())]
        o += [tubo((-.24, -.22, .03), (-.24, .22, .03), .030, BLANCO()), tubo((-.24, 0, .03), (-.24, 0, .31), .030, BLANCO()), tubo((.60, 0, .03), (.60, 0, .31), .030, BLANCO()), tubo((.60, -.22, .03), (.60, .22, .03), .030, BLANCO())]
        o += barra_v(pm) + polea((1.28, 0, .70)) + cable(pm + V(.085, 0, 0), V(1.28, 0, .745)) + [tubo((1.28, -.03, .70), (1.40, -.03, .70), .014, ACERO())]
        return o + torre(1.48, 0, 1.75, .37 * t)
    return d, eq


@ejercicio('remo-mancuerna', cam=((.05, 0, .72), -52, 9, 4.9))
def f(c, t):
    R = Y(80); pel = V(-.22, -.04, .835); d = {'pelvis': pel, 'rot': R, 'vientre': Y(0), 'torax': Y(0) @ Z(0), 'cuello': Y(-6), 'cabeza': Y(-4)}
    d['manoI'] = mano((.30, .16, .475), (-.4, .6, .3), (1, 0, -.05), (0, 0, -1), .06)
    p = V(grados(.28, .02, t), -.245, grados(.405, .735, t))
    d['manoD'] = agarre(p, (1, 0, 0), (-.45, -.25, 1), (grados(.06, .15, t), 0, -1), 'D', palma=(0, 1, 0), frente=grados(.03, -.03, t))
    d['pieD'] = {'p': V(-.26, -.22, c.tobillo), 'rodilla': V(1, -.15, 0), 'rot': Z(-6)}
    d['pieI'] = {'p': V(-.20 - c.pierna, .13, .53), 'rodilla': V(1, 0, -.6), 'rot': Y(96)}
    return d, lambda: banco(-.60, .48, .44, .13) + mancuerna(p, (1, 0, 0), .062, .17)


@ejercicio('remo-banda', mujer=True, cam=((.36, 0, .42), 120, 12, 4.6))
def f(c, t):
    inc = grados(5, -5, t); d = {'pelvis': V(0, 0, .135), 'rot': Y(inc), 'vientre': Y(0), 'torax': Y(grados(2, -3, t)), 'cuello': Y(-3), 'cabeza': Y(-2)}; m = {}
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(.785, s * .085, .104), 'rodilla': V(0, s * .1, 1), 'rot': Z(s * 5) @ Y(-84)}
        p = V(grados(.50, .13, t), s * grados(.10, .19, t), grados(.335, .34, t)); m[l] = p
        d['mano' + l] = agarre(p, (0, .15 * s, 1), (-1, s * .35, -.15), (1, 0, -.05), l, palma=(0, -s, 0), frente=grados(.045, -.03, t))
    def eq():
        B = mat('banda', '#ffb020', .5, brillo=.2); o = esterilla(-.42, 1.10)
        for l, s in (('I', 1), ('D', -1)):
            p = m[l]; o += [tubo(p + V(0, 0, -.055), p + V(0, 0, .055), .016, GOMA()), tubo(p + V(0, 0, -.05), V(.865, s * .085, .155), .0055, B, 12), tubo(p + V(0, 0, .05), V(.865, s * .085, .165), .0055, B, 12)]
        o += [bloque((.882, 0, .160), (.012, .26, .035), B, .005)]
        return o
    return d, eq


@ejercicio('retraccion-prona', mujer=True, cam=((.18, 0, .22), 40, 22, 4.4), focal=66)
def f(c, t):
    R = Y(90 - grados(0, 2, t)); d = {'pelvis': V(-.18, 0, .155), 'rot': R, 'vientre': Y(grados(0, -2, t)), 'torax': Y(grados(0, -6, t)), 'cuello': Y(grados(-4, -8, t)), 'cabeza': Y(grados(4, 2, t))}
    hx = -.18 + c.hombro_z - c.z_pelvis; zz = grados(.054, .205, t)
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(-.18 - c.muslo - c.pierna + .01, s * .10, .10), 'rodilla': V(0, s * .1, -1), 'rot': Y(150), 'dedos': 0}
        d['mano' + l] = mano((hx + .16, s * (c.hombro_y + .20 - .02 * t), zz), (-.75, s * 1, grados(.0, .55, t)), (1, s * .25, grados(0, .15, t)), (0, 0, -1), .10, frente=grados(.0, -.035, t))
    return d, lambda: esterilla(-1.22, .74)


@ejercicio('jalon-pecho', cam=((.10, 0, 1.12), 146, 6, 6.2))
def f(c, t):
    inc = grados(-3, -9, t); d = sentado(c, z=.56, inc=inc, pie_x=.44); d['vientre'] = Y(0); d['torax'] = Y(grados(0, -6, t)); d['cuello'] = Y(grados(-4, 4, t)); d['cabeza'] = Y(grados(-4, 2, t))
    zh = .56 + c.hombro_z - c.z_pelvis; z = grados(zh + .575, zh - .015, t); x = grados(.07, .155, t); yy = .40
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = agarre((x, s * yy, z), (0, 1 * s, 0), (grados(.4, -.35, t), s * 1, -.8), (0, s * .18, 1), l, palma=(1, 0, 0), alza=grados(.055, -.02, t))
    def eq():
        o = [cojin((.07, 0, .425), (.42, .36, .10)), tubo((.10, 0, .03), (.10, 0, .38), .035, AZUL()), tubo((.36, 0, .05), (.36, 0, .72), .030, AZUL()), tubo((.36, -.21, .735), (.36, .21, .735), .050, CUERO()), tubo((-.10, 0, .035), (.95, 0, .035), .034, BLANCO()), tubo((0, -.26, .035), (0, .26, .035), .034, BLANCO())]
        o += [curva([V(x - .03, -.62, z - .07), V(x, -.50, z), V(x, -.36, z), V(x, 0, z + .005), V(x, .36, z), V(x, .50, z), V(x - .03, .62, z - .07)], .0145, ACERO()), tubo((x, 0, z), (x, 0, z + .06), .010, NEGRO())]
        o += polea((.11, 0, 2.13)) + polea((.82, 0, 2.13)) + cable(V(x, 0, z + .06), V(.11, 0, 2.09)) + cable(V(.11, 0, 2.175), V(.82, 0, 2.175)) + [tubo((.02, 0, 2.22), (.95, 0, 2.22), .034, AZUL()), tubo((.11, 0, 2.13), (.11, 0, 2.22), .016, ACERO())]
        return o + torre(.92, 0, 2.20, .58 * t)
    return d, eq


@ejercicio('jalon-banda', mujer=True, cam=((.34, 0, .88), 140, 6, 5.4))
def f(c, t):
    pel = V(0, 0, c.muslo + .069); d = {'pelvis': pel, 'rot': Y(grados(6, -3, t)), 'torax': Y(grados(2, -3, t)), 'cuello': Y(grados(-6, -2, t)), 'cabeza': Y(grados(-4, -1, t))}; m = {}
    for l, s in (('I', 1), ('D', -1)):
        de_rodillas(d, l, .0, s * .12, c); p = V(grados(.43, .17, t), s * grados(.13, .22, t), grados(1.35, .94, t)); m[l] = p
        u = norm(V(1.02, 0, 1.92) - p); d['mano' + l] = agarre(p, np.cross(u, V(0, 1, 0)), (grados(-.2, -1, t), s * .45, -.9), u, l, palma=(0, -s, 0), alza=grados(.04, -.015, t))
    def eq():
        B = mat('banda', '#ffb020', .5, brillo=.2); o = esterilla(-.62, .30); a = V(1.02, 0, 1.92)
        for s in (1, -1): o += libre([tubo((1.06, s * .22, .03), (1.06, s * .22, 2.08), .030, BLANCO()), tubo((.80, s * .22, .03), (1.32, s * .22, .03), .030, BLANCO())])
        o += [tubo((1.06, -.22, 2.06), (1.06, .22, 2.06), .030, AZUL()), tubo((1.06, -.22, 1.92), (1.06, .22, 1.92), .022, AZUL())]
        for l in 'ID': u = norm(a - m[l]); v = np.cross(u, V(0, 1, 0)); o += [tubo(m[l] - v * .055, m[l] + v * .055, .016, GOMA()), tubo(m[l] + v * .05, a, .0055, B, 12), tubo(m[l] - v * .05, a, .0055, B, 12)]
        return o
    return d, eq


# ───────────── Tronco ─────────────

def antebrazos(d, x, c, sep=.17, z=.045):
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano((x + c.ante, s * (sep - .03), z), (-.2, s * .15, -1), (1, -s * .10, -.05), (0, -s, -.2), .75)
    return d


@ejercicio('plancha-rodillas', mujer=True, cam=((-.10, 0, .26), 60, 12, 4.4), pausa=.24)
def f(c, t):
    z0 = c.brazo + .065; L = c.hombro_z - c.z_pelvis; hx = .36; hz = z0
    k = V(hx - L - c.muslo + .04, 0, .058); pz = grados(.135, None or (hz * .46 + k[2] * .54), t)
    dx = np.sqrt(max(c.muslo ** 2 - (pz - k[2]) ** 2, .01)); px = k[0] + dx * .9985; ang = np.degrees(np.arctan2(hz - pz, hx - px)); R = Y(90 - ang)
    d = {'pelvis': V(px, 0, pz), 'rot': R @ Y(grados(14, 0, t)), 'vientre': Y(grados(-12, 0, t)), 'torax': Y(grados(-10, 0, t)), 'cuello': Y(grados(-4, -8, t)), 'cabeza': Y(4)}
    antebrazos(d, hx - .01, c)
    for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(k[0] - c.pierna * np.cos(np.radians(grados(2, 26, t))), s * .09, k[2] + c.pierna * np.sin(np.radians(grados(2, 26, t))) + .036), 'rodilla': V(.2, 0, -1), 'rot': Y(grados(160, 178, t))}
    return d, lambda: esterilla(-.98, .82)


@ejercicio('plancha-frontal', cam=((-.22, 0, .30), 60, 11, 5.0), pausa=.24)
def f(c, t):
    L = c.hombro_z - c.z_pelvis; hx = .44; hz = c.brazo + .065; pie = V(hx - L - c.muslo - c.pierna - .015, 0, talon(c, 70))
    kz = grados(.058, .5 * (pie[2] + grados(.22, .245, t)), t); pz = grados(.30, .268, t); px = hx - np.sqrt(L * L - (hz - pz) ** 2); ang = np.degrees(np.arctan2(hz - pz, hx - px))
    d = {'pelvis': V(px, 0, pz), 'rot': Y(90 - ang), 'cuello': Y(-7), 'cabeza': Y(3)}; antebrazos(d, hx - .01, c)
    leg = c.muslo + c.pierna; dist = np.sqrt((leg * .9985) ** 2 - (pz - pie[2]) ** 2); fx0 = px - dist
    for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(fx0 + grados(.055, 0, t), s * .10, talon(c, grados(76, 70, t))), 'rodilla': V(.05, 0, -1), 'rot': Y(grados(76, 70, t)), 'dedos': grados(74, 66, t)}
    return d, lambda: esterilla(-1.30, .92)


@ejercicio('dead-bug', mujer=True, cam=((-.05, 0, .40), 58, 13, 4.8))
def f(c, t):
    d = tumbado({}, c, 0, .160); d['cuello'] = Y(6); hx = -(c.hombro_z - c.z_pelvis); L = c.brazo + c.ante - .036
    for l, s in (('I', 1), ('D', -1)):
        mueve = l == 'D'; g = np.radians(grados(90, 168, t) if mueve else 90)
        d['mano' + l] = mano((hx + L * np.cos(g), s * c.hombro_y, .175 + L * np.sin(g)), (.2, s * 1, 0), (np.cos(g), 0, np.sin(g)), (np.sin(g) * .2, -s, 0), .08)
        quieta = l == 'D'; a = 0 if quieta else t
        th = np.radians(grados(88, 17, a)); sh = np.radians(grados(2, 14, a)); k = V(c.muslo * np.cos(th), 0, c.muslo * np.sin(th)); tb = V(0, s * .10, .160) + k + V(c.pierna * np.cos(sh), 0, c.pierna * np.sin(sh) * (1 if a < 1 else 1))
        d['pie' + l] = {'p': tb, 'rodilla': V(-.2, 0, 1), 'rot': Z(s * 3) @ Y(grados(-84, -72, a))}
    return d, lambda: esterilla(-.98, .92)


def cuadrupedia(c, z=None, inc=0.):
    """Manos bajo los hombros y rodillas bajo las caderas."""
    h = c.muslo + .073; L = c.hombro_z - c.z_pelvis; hz = c.brazo + c.ante + (.018 if c.mujer else .046); ang = np.degrees(np.arcsin((hz - h) / L)); R = Y(90 - ang); d = {'pelvis': V(-.26, 0, h), 'rot': R, 'cuello': Y(-6), 'cabeza': Y(0)}
    hom = d['pelvis'] + R @ V(0, 0, L)
    for l, s in (('I', 1), ('D', -1)):
        de_rodillas(d, l, -.26, s * .105, c); d['mano' + l] = mano((hom[0] - .02, s * (c.hombro_y + .0), .036 if c.mujer else .052), (-1, s * .3, 0), (1, 0, -.02), (0, 0, -1), .05)
    return d, hom


@ejercicio('bird-dog', mujer=True, cam=((-.02, 0, .46), 58, 8, 5.2), pausa=.18)
def f(c, t):
    d, hom = cuadrupedia(c); u = np.clip((t - .0) / 1, 0, 1)
    a0 = d['manoI']['p']; g = np.radians(grados(-88, 4, u)); L = c.brazo + c.ante - .012
    d['manoI'] = mano(hom + V(L * np.cos(g) + .02 * u, c.hombro_y, L * np.sin(g)), (-.3, .6, -1), (np.cos(g * u) if u else 1, 0, np.sin(g * u) * .9), (0, -u, -(1 - u) - .05), .06)
    p0 = d['pieD']['p']; h = d['pelvis']; th = np.radians(grados(90, 2, u)); k = h + V(-c.muslo * np.cos(th), 0, -c.muslo * np.sin(th)); sh = np.radians(grados(0, 2, u)); tb = k + V(-c.pierna * np.cos(sh), 0, c.pierna * np.sin(sh) * 1); tb[2] = grados(p0[2], h[2] + .02, u)
    d['pieD'] = {'p': V(tb[0], -.10, tb[2]), 'rodilla': V(.6 * (1 - u) + .05, 0, -1), 'rot': Y(grados(158, 100, u))}
    return d, lambda: esterilla(-.98, .62)


@ejercicio('press-pallof', cam=((.02, -.30, 1.0), 28, 8, 5.8))
def f(c, t):
    d = {'pelvis': V(0, 0, c.z_pelvis - .012), 'rot': Y(2)}; pies(d, c, -.02, .07, polo=.2, giro=10); p = V(grados(.175, .592, t), 0, 1.22)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano(p + V(-.070, s * .030, 0), (-.3, s * 1, -.55), (1, -s * .55, 0), (0, -s, 0), .85, frente=grados(-.01, .035, t))
    def eq():
        a = V(p[0], -.02, p[2]); q = V(.16, -1.02, 1.22)
        return [tubo(p + V(0, 0, -.055), p + V(0, 0, .055), .016, GOMA())] + cable(p + V(0, -.02, 0), q) + polea(q, .045, (1, 0, 0)) + torre(.16, -1.20, 2.05, .06 + .05 * t, giro90=True) + [tubo((.16, -1.02, 1.22), (.16, -1.14, 1.22), .016, ACERO())]
    return d, eq


@ejercicio('plancha-lateral-rodillas', mujer=True, cam=((-.02, 0, .34), 8, 10, 4.7), pausa=.24)
def f(c, t):
    # De lado sobre el codo derecho: el cuerpo va a lo largo de y, con la cara hacia la cámara.
    L = c.hombro_z - c.z_pelvis; hz = c.brazo + .062; pz = grados(.186, .335, t); lo, hi = 0., 60.
    for _ in range(24):
        ang = (lo + hi) / 2; u = V(0, -np.cos(np.radians(ang)), np.sin(np.radians(ang))); R = np.stack([V(1, 0, 0), np.cross(u, V(1, 0, 0)), u], axis=1); dob = X(grados(5, 0, t))
        bajo = R @ (c.J['vientre'] - c.J['pelvis']) + R @ dob @ (c.J['torax'] - c.J['vientre']) + R @ dob @ dob @ (V(0, -c.hombro_y, c.hombro_z) - c.J['torax'])
        lo, hi = (ang, hi) if pz + bajo[2] < hz else (lo, ang)
    d = {'pelvis': V(0, .16 + 0 * L, pz), 'rot': R, 'vientre': dob, 'torax': dob, 'cuello': X(grados(-12, -8, t)), 'cabeza': X(-6)}
    arr = R @ dob @ dob; hom = {1: d['pelvis'] + bajo + arr @ V(0, 2 * c.hombro_y, 0), -1: d['pelvis'] + bajo}
    baja = -1 if hom[-1][2] < hom[1][2] else 1; la, lb = ('D', 'I') if baja < 0 else ('I', 'D')
    h = hom[baja]; d['mano' + la] = mano((h[0] + c.ante + .0, h[1] + .02, .045), (-.1, 0, -1), (1, 0, -.04), (0, 0, -1), .1)
    h2 = hom[-baja]; d['mano' + lb] = mano(h2 + V(0, .04, c.brazo + c.ante - .045), (-.3, .5, 0), (0, .05, 1), (1, 0, 0), .08)
    for l, s in (('I', 1), ('D', -1)):
        cad = d['pelvis'] + R @ V(0, s * c.cadera_y, 0); ab = s == baja; kz = .082 if ab else grados(.175, .200, t); k = V(.05, cad[1] + np.sqrt(max(c.muslo ** 2 - (cad[2] - kz) ** 2 - .05 ** 2, 0)), kz)
        d['pie' + l] = {'p': k + V(-c.pierna * .985, .05, .012 if ab else -.02), 'rodilla': k - cad + V(.05, .3, -.1 if ab else 0), 'rot': np.stack([norm(V(-.25, .97, 0)), V(0, 0, -1 if s > 0 else -1) * -baja * -1, np.cross(norm(V(-.25, .97, 0)), V(0, 0, -1) * -baja * -1)], axis=1)}
    return d, lambda: [bloque((0, .12, .006), (.80, 1.75, .014), mat('esterilla', '#3f7dff', .85, brillo=.2), .006)]


# ───────────── Gemelo, agarre y cardio ─────────────

def pared(x, y0=-.9, y1=.9, alto=2.15): return libre([bloque((x + .05, (y0 + y1) / 2, alto / 2), (.10, y1 - y0, alto), mat('pared', '#e9f0ff', .7), .02), bloque((x - .002, (y0 + y1) / 2, .05), (.012, y1 - y0, .10), AZUL(), .004)])


@ejercicio('elevacion-gemelos', mujer=True, cam=((.10, 0, .86), 108, 6, 5.2))
def f(c, t):
    g = grados(0, 40, t); al = talon(c, g) - talon(c, 0); d = {'pelvis': V(grados(0, .035, t), 0, c.z_pelvis - .006 + al * .98), 'rot': Y(2)}
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(.115 * (1 - np.cos(np.radians(g))) - .01, s * (c.cadera_y + .01), c.tobillo + al), 'rodilla': V(1, 0, 0), 'rot': Y(g), 'dedos': g}
        d['mano' + l] = mano((.440, s * .20, 1.22 + al * .6), (-.6, s * .5, -1), (.10, 0, 1), (1, 0, 0), .04)
    return d, lambda: pared(.485)


def andar(c, f, paso, z=0., brazos=.30, alto=.10, codo=.0):
    """Ciclo de marcha en el sitio de la cámara: el pie apoyado retrocede con el suelo."""
    d = {}; w = 2 * np.pi * f; bob = .012 * np.cos(2 * w); giro = 5 * np.cos(w)
    d['pelvis'] = V(0, .012 * np.sin(w), c.z_pelvis - .030 - paso * paso * .16 + bob + z); d['rot'] = Z(-giro * .6) @ Y(3); d['torax'] = Z(giro * 1.4); d['cuello'] = Z(-giro * .8)
    for l, s, fa in (('I', 1, f % 1), ('D', -1, (f + .5) % 1)):
        if fa < .58:
            u = fa / .58; x = paso * (.5 - u); h = 0; g = -14 * (1 - u / .16) if u < .16 else (0 if u < .62 else 40 * ((u - .62) / .38) ** 1.4)
        else:
            u = (fa - .58) / .42; e = u * u * (3 - 2 * u); x = paso * (-.5 + e); h = alto * np.sin(np.pi * u) ** 1.2 * (1 - .35 * u); g = 40 * (1 - u) ** 1.3 - 14 * u ** 3
        sube = talon(c, max(g, 0)) - talon(c, 0) + .058 * np.sin(np.radians(max(-g, 0)))
        d['pie' + l] = {'p': V(x + .035 * np.sin(np.radians(max(g, 0))) + .0, s * (c.cadera_y + .004), c.tobillo + h + sube + z), 'rodilla': V(1, s * .03, 0), 'rot': Z(s * 5) @ Y(g), 'dedos': max(g, 0) * .9 if fa < .58 else max(g, 0) * .3}
        b = -np.cos(2 * np.pi * fa) * brazos; d['_' + l] = (s, b)
    return d


@ejercicio('paseo-granjero', cam=((0, 0, .90), 38, 5, 5.2), ciclo=True, seg=2.4)
def f(c, t):
    d = andar(c, t, .46, brazos=.05); o = {}; zh = d['pelvis'][2] + c.hombro_z - c.z_pelvis
    for l in 'ID':
        s, b = d.pop('_' + l); p = V(.03 + b * .7, s * (c.hombro_y + .085), zh - c.brazo - c.ante - .068); o[l] = p; d['mano' + l] = agarre(p, (1, 0, 0), (-1, s * .4, 0), (0, 0, -1), l, palma=(0, -s, 0))
    # Marcas en el suelo: se ve que avanza.
    def eq(): return sum([mancuerna(p, (1, 0, 0), .066, .18) for p in o.values()], []) + libre([bloque((x - .793 * t * 1.0, 0, .0015), (.10, 1.5, .003), mat('marca', '#dfe9ff', .8), .001) for x in np.arange(-3.172, 3.2, .793)])
    return d, eq


@ejercicio('caminar-cinta', mujer=True, cam=((.10, 0, .98), 60, 8, 5.8), ciclo=True, seg=2.0)
def f(c, t):
    al = .17; d = andar(c, t, .60, al, .30)
    zh = d['pelvis'][2] + c.hombro_z - c.z_pelvis
    for l in 'ID': s, b = d.pop('_' + l); g = b * 1.35; d['mano' + l] = mano((.04 + .40 * np.sin(g) + .05, s * (c.hombro_y + .045), zh - .50 + .12 * abs(g) + .10 * max(g, 0)), (-1, s * .3, -.25), (.35 + g, 0, -1), (0, -s, 0), .45)
    def eq():
        o = [bloque((0, 0, .085), (1.66, .74, .13), NEGRO(), .03), bloque((0, 0, .158), (1.54, .50, .018), GOMA(), .008)]
        o += [bloque((((x - 1.034 * t + .75) % 1.5) - .75, 0, .1675), (.012, .49, .001), mat('raya', '#4a5878', .8), .0004) for x in np.arange(-.75, .75, .25)]
        for s in (1, -1): o += [bloque((0, s * .31, .162), (1.62, .10, .022), BLANCO(), .008), tubo((.66, s * .37, .12), (.80, s * .37, 1.14), .028, AZUL()), curva([V(.80, s * .37, 1.14), V(.70, s * .37, 1.10), V(.50, s * .37, 1.04), V(.36, s * .37, 1.02)], .020, NEGRO())]
        o += [bloque((.82, 0, 1.19), (.07, .70, .24), NEGRO(), .03, Y(-28)), bloque((.783, 0, 1.195), (.006, .40, .15), mat('pantalla', '#6fb1ff', .2, capa=1), .003, Y(-28))]
        return o
    return d, eq


@ejercicio('bici-estatica', cam=((.22, 0, .86), 62, 7, 5.2), ciclo=True, seg=1.8)
def f(c, t):
    eje = V(.16, 0, .40); r = .165; w = -2 * np.pi * t; sube = .095; man = V(.12, 0, .05); pel = V(-.05, 0, 1.055 + sube); R = Y(25);      # sillín a la altura en que la rodilla casi se estira abajo
    d = {'pelvis': pel, 'rot': R, 'vientre': Y(3), 'torax': Y(3), 'cuello': Y(-10), 'cabeza': Y(-8)}; ped = {}
    for l, s in (('I', 1), ('D', -1)):
        a = w + (0 if s > 0 else np.pi) + np.pi / 2; p = eje + V(r * np.cos(a), s * .125, r * np.sin(a)); ped[l] = p; g = 14 + 14 * np.cos(a + .4); G = Y(g)
        d['pie' + l] = {'p': p + G @ V(-.105, 0, .100), 'rodilla': V(1, s * .05, .4), 'rot': G}
        d['mano' + l] = agarre(V(.565, s * .19, 1.235) + man, (1, -s * .2, .25), (-.2, s * .5, -1), (.6, 0, -.8), l, palma=(0, -s * .8, -.6))
    def eq():
        o = [bloque((-.07, 0, .945 + sube), (.27, .17, .065), CUERO(), .03), tubo((-.06, 0, .92 + sube), (.02, 0, .44), .024, ACERO()), tubo((.02, 0, .60), (.10, 0, .38), .040, AZUL()), curva([V(.06, 0, .46), V(.28, 0, .52), V(.46, 0, .78), V(.50, 0, 1.0)], .042, AZUL()), tubo((.50, 0, .98), V(.53, 0, 1.20) + man, .024, ACERO())]
        o += [tubo((.48, 0, .39), (.48, 0.04, .39), .235, NEGRO(), 64), tubo((.48, -.032, .39), (.48, .052, .39), .20, ACERO(), 64), tubo((.48, -.036, .39), (.48, .056, .39), .06, AZUL()), tubo((.16, 0, .40), (.48, 0, .39), .030, AZUL())]
        o += [tubo((-.30, 0, .05), (.72, 0, .05), .032, BLANCO()), tubo((-.28, -.25, .035), (-.28, .25, .035), .034, BLANCO()), tubo((.70, -.25, .035), (.70, .25, .035), .034, BLANCO()), tubo((.16, 0, .05), (.16, 0, .40), .036, AZUL()), tubo((.48, 0, .05), (.48, 0, .39), .026, AZUL())]
        o += [tubo((.16, -.055, .40), (.16, .055, .40), .072, BLANCO(), 48), tubo((.16, -.09, .40), (.16, .09, .40), .018, ACERO())]
        for l, s in (('I', 1), ('D', -1)): p = ped[l]; o += [tubo(V(.16, s * .078, .40), V(p[0], s * .078, p[2]), .014, ACERO()), bloque((p[0], s * .13, p[2]), (.10, .10, .022), NEGRO(), .008, d['pie' + l]['rot']), curva([V(.53, 0, 1.20) + man, V(.50, s * .14, 1.205) + man, V(.52, s * .19, 1.222) + man, V(.66, s * .165, 1.262) + man], .0155, GOMA())]
        o += [bloque(V(.56, 0, 1.29) + man, (.03, .20, .13), NEGRO(), .012, Y(-25)), bloque(V(.545, 0, 1.292) + man, (.004, .16, .09), mat('pantalla', '#6fb1ff', .2, capa=1), .002, Y(-25)), tubo(V(.53, 0, 1.19) + man, V(.56, 0, 1.25) + man, .014, NEGRO())]
        return o
    return d, eq


@ejercicio('marcha-sitio', cam=((.02, 0, .92), 42, 5, 5.1), ciclo=True, seg=2.0)
def f(c, t):
    w = 2 * np.pi * t; d = {'pelvis': V(0, -.018 * np.sin(w), c.z_pelvis - .009 + .006 * np.cos(2 * w)), 'rot': X(1.5 * np.sin(w)), 'torax': Z(6 * np.sin(w))}; zh = d['pelvis'][2] + c.hombro_z - c.z_pelvis
    for l, s in (('I', 1), ('D', -1)):
        a = max(s * np.sin(w), 0) ** 1.15; th = np.radians(82 * a); kn = V(c.muslo * np.sin(th), 0, -c.muslo * np.cos(th)); sh = np.radians(-grados(0, 14, a)); tb = kn + V(c.pierna * np.sin(sh), 0, -c.pierna * np.cos(sh)); cad = d['pelvis'] + V(0, s * c.cadera_y, 0)
        pos = cad + tb; pos[1] = s * (c.cadera_y + .008)
        if a < .02: pos = V(-.005, s * (c.cadera_y + .008), c.tobillo)
        pos[2] = max(pos[2], c.tobillo); d['pie' + l] = {'p': pos, 'rodilla': V(1, s * .04, 0), 'rot': Z(s * 4) @ Y(16 * a)}
        b = -s * np.sin(w); g = .75 * b; d['mano' + l] = mano((.15 + .22 * b, s * (c.hombro_y + .035 - .03 * max(b, 0)), zh - c.brazo + .03 + .17 * max(b, 0) - .03 * max(-b, 0)), (-1, s * .28, -.6), (1, -s * .1, .25 + .5 * max(b, 0)), (0, -s, 0), .8)
    return d, None


# ───────────── Movilidad ─────────────

@ejercicio('circulos-brazos', mujer=True, cam=((0, 0, 1.06), 48, 4, 6.1), ciclo=True, seg=4.0)
def f(c, t):
    d = {'pelvis': V(0, 0, c.z_pelvis - .003)}; pies(d, c, -.01, .02); a = 2 * np.pi * t; L = c.brazo + c.ante - .008; atras = max(-np.sin(a), 0)
    zh = d['pelvis'][2] + c.hombro_z - c.z_pelvis; d['torax'] = Y(-3 * (1 - np.cos(a)) / 2)
    for l, s in (('I', 1), ('D', -1)):
        ab = .10 + .55 * atras + .06 * (1 - np.cos(a)) / 2; v = norm(V(np.sin(a), s * ab, -np.cos(a))); al = .045 * (1 - np.cos(a)) / 2
        polo = norm(V(-np.cos(a), s * .5, -np.sin(a))) if True else 0
        d['mano' + l] = mano(V(-.018, s * c.hombro_y, zh + al) + v * L, polo, v, norm(V(np.cos(a) * .2, -s, np.sin(a) * .2)), .10, alza=al)
    return d, None


@ejercicio('gato-camello', cam=((-.02, 0, .46), 62, 7, 4.7), seg=5.0, pausa=.16)
def f(c, t):
    d, hom = cuadrupedia(c); b = d['rot']; k = grados(-1, 1, t)
    # t = 0 espalda hundida; t = 1 redondeada. Las manos no se mueven.
    d['rot'] = b @ Y(grados(13, -20, t)); d['vientre'] = Y(grados(-13, 20, t)); d['torax'] = Y(grados(-13, 24, t)); d['cuello'] = Y(grados(-14, 16, t)); d['cabeza'] = Y(grados(-12, 14, t))
    # La pelvis no sube ni baja: se busca la inclinación que deja los hombros a la altura de los brazos.
    J = c.J; obj = hom[2] + grados(-.018, -.006, t) - d['pelvis'][2]; lo, hi = -50., 50.; base0 = d['rot']
    for _ in range(24):
        g = (lo + hi) / 2; R = base0 @ Y(g); z = (R @ (J['vientre'] - J['pelvis']) + R @ d['vientre'] @ (J['torax'] - J['vientre']) + R @ d['vientre'] @ d['torax'] @ (V(0, 0, c.hombro_z) - J['torax']))[2]
        lo, hi = (lo, g) if z < obj else (g, hi)
    d['rot'] = R
    for l, s in (('I', 1), ('D', -1)): d['mano' + l]['p'][0] = hom[0] - .05
    return d, lambda: esterilla(-.98, .62)


@ejercicio('bisagra-sin-peso', mujer=True, cam=((-.08, 0, .84), 55, 5, 5.0))
def f(c, t):
    inc = grados(1, 62, t); R = Y(inc); h = grados(c.z_pelvis - .006, c.z_pelvis - .035, t)
    def pose(dx):
        pel = V(dx, 0, h); d = {'pelvis': pel, 'rot': R, 'cuello': Y(-inc * .08), 'cabeza': Y(-inc * .06)}; pies(d, c, .0, .012, polo=.1, giro=5); return en_cadera(d, c, pel, R),
    return equilibra(c, pose, dx=-.15 * t)[0], None


@ejercicio('estiramiento-flexor-cadera', mujer=True, cam=((.06, 0, .70), 58, 6, 4.8), pausa=.26)
def f(c, t):
    x = grados(0, .135, t); k = V(-.0, 0, .075); z = k[2] + np.sqrt(c.muslo ** 2 - x * x) - .004; pel = V(x, 0, z); R = Y(grados(3, -3, t)); d = {'pelvis': pel, 'rot': R, 'cuello': Y(-1)}
    de_rodillas(d, 'D', .0, -.10, c); d['pieI'] = {'p': V(.50, .13, c.tobillo), 'rodilla': V(1, .05, .6), 'rot': Z(3)}
    return en_cadera(d, c, pel, R), lambda: esterilla(-.60, .30)


@ejercicio('rotacion-toracica', cam=((.0, 0, .50), 62, 9, 4.7), seg=5.0, pausa=.18)
def f(c, t):
    d, hom = cuadrupedia(c); g = grados(-9, 46, t); d['vientre'] = Z(g * .25) @ Y(6); d['torax'] = Z(g * .75) @ Y(4); d['cuello'] = Z(g * .28) @ Y(-8); d['cabeza'] = Z(g * .25)
    # La izquierda va detrás de la cabeza y el codo abre hacia el techo; la derecha sostiene.
    c2 = dict(d); c2['manoI'] = dict(d['manoI']); P = Postura(c, c2); ca, pc = P.hueso['cabeza']; q = pc + ca @ V(-.075, .080, .085)
    Rt = P.hueso['torax'][0]; d['manoI'] = mano(q, Rt @ V(.25, 1, .55), ca @ V(-.45, -1, .25), ca @ V(1, -.35, 0), .18)
    d['manoD']['p'][1] = -.10; return d, lambda: esterilla(-.98, .62)


@ejercicio('estiramiento-pecho-pared', cam=((.12, .10, .96), 146, 6, 5.5), pausa=.26)
def f(c, t):
    pel = V(grados(0, .21, t), 0, grados(c.z_pelvis - .012, c.z_pelvis - .035, t)); d = {'pelvis': pel, 'rot': Y(2) @ Z(grados(0, -10, t)), 'torax': Z(grados(0, -8, t)), 'cuello': Z(grados(0, 8, t))}
    zh = pel[2] + c.hombro_z - c.z_pelvis; yy = c.hombro_y + c.brazo * .93
    d['manoI'] = mano((.045, yy + .015, zh + .235), (grados(-.15, -1, t), 1, -.55), (.02, 0, 1), (1, .05, 0), .05, frente=grados(0, -.03, t))
    d['manoD'] = mano((pel[0] + .03, -c.hombro_y - .055, zh - c.brazo - c.ante + .02), (-1, -.35, 0), (.08, 0, -1), (0, 1, 0), .30)
    w = t; d['pieI'] = {'p': V(-.02, c.cadera_y + .01, c.tobillo + .016 * t), 'rodilla': V(1, .1, 0), 'rot': Z(6) @ Y(8 * t), 'dedos': 8 * t}
    d['pieD'] = {'p': V(grados(.0, .42, w), -c.cadera_y - .01, c.tobillo + .05 * np.sin(np.pi * w)), 'rodilla': V(1, -.1, 0), 'rot': Z(-6)}
    def eq(): m = mat('pared', '#e9f0ff', .7); return libre([bloque((.125, yy + .50, 1.10), (.10, 1.10, 2.2), m, .015), bloque((.118, yy - .115, 1.10), (.112, .06, 2.2), AZUL(), .012)])
    return d, eq


@ejercicio('estiramiento-gemelo-pared', cam=((.02, 0, .86), 108, 6, 5.5), pausa=.26)
def f(c, t):
    pel = V(grados(-.02, .115, t), 0, grados(c.z_pelvis - .055, c.z_pelvis - .105, t)); inc = grados(8, 17, t); d = {'pelvis': pel, 'rot': Y(inc), 'cuello': Y(-inc * .5), 'cabeza': Y(-inc * .3)}
    d['pieI'] = {'p': V(.22, c.cadera_y + .01, c.tobillo), 'rodilla': V(1, .05, 0), 'rot': Z(2)}
    leg = (c.muslo + c.pierna) * .9985; dz = pel[2] - c.tobillo; x = pel[0] - np.sqrt(max(leg ** 2 - dz ** 2, 0)); fijo = -.30
    d['pieD'] = {'p': V(fijo, -c.cadera_y - .01, c.tobillo), 'rodilla': V(1, 0, 0), 'rot': Z(-1)}
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano((.545, s * .20, 1.27), (-.5, s * .6, -1), (.10, 0, 1), (1, 0, 0), .04)
    return d, lambda: pared(.590)


# ───────────── Rutina de tres días ─────────────

def barra(c, largo=1.86, disco=.205, eje=(0, 1, 0)):
    """Barra larga con un disco a cada lado."""
    c = np.asarray(c, float); e = norm(np.asarray(eje, float)); o = [tubo(c - e * largo / 2, c + e * largo / 2, .0135, ACERO())]
    for s in (1, -1):
        a = c + e * s * (largo / 2 - .30)
        o += [tubo(a - e * s * .014, a + e * s * .008, .034, ACERO()), tubo(a, c + e * s * largo / 2, .024, ACERO()), tubo(a + e * s * .010, a + e * s * .055, disco, NEGRO(), 56), tubo(a + e * s * .052, a + e * s * .060, disco * .42, AZUL(), 40)]
    return o


def a_los_lados(d, c, pel, R, sep=.075):
    """Una mancuerna en cada mano, con los brazos caídos. Devuelve dónde va cada una."""
    hs = pel + R @ V(-.018, 0, c.hombro_z - c.z_pelvis); o = {}
    for l, s in (('I', 1), ('D', -1)):
        p = V(hs[0] + .03, s * (c.hombro_y + sep), hs[2] - c.brazo - c.ante - .060); o[l] = p
        d['mano' + l] = agarre(p, (1, 0, 0), (-1, s * .4, 0), (0, 0, -1), l, palma=(0, -s, 0))
    return o


def banco_cruzado(x, z=.45):
    """Banco puesto de través: se ve su lado largo."""
    o = [cojin((x, 0, z - .05), (.30, 1.10, .10)), tubo((x, -.45, z - .15), (x, .45, z - .15), .028, AZUL())]
    for s in (1, -1): o += [tubo((x, s * .38, .03), (x, s * .38, z - .11), .028, AZUL()), tubo((x - .20, s * .38, .028), (x + .20, s * .38, .028), .028, AZUL())]
    return o


def al_pecho(d, pel, R, q, y=None):
    """Las dos manos sujetan una mancuerna contra el pecho, en `q`."""
    arr = R @ V(0, 0, 1); ad = R @ V(1, 0, 0); lat = R @ V(0, 1, 0)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano(q + arr * (-.075) + lat * s * .060 - ad * .01, R @ V(-.2, s * .55, -1), norm(arr * .9 + ad * .35), -lat * s + arr * .3, .25)
    return lambda: mancuerna(q + arr * .02, arr, .062, .16)


@ejercicio('sentadilla-barra', cam=((0, 0, .86), 38, 5, 5.8))
def f(c, t):
    u = 1 - (1 - t) ** 1.4; h = grados(c.z_pelvis - .006, .52, t); inc = grados(4, 42, u); L = c.hombro_z - c.z_pelvis; R = Y(inc)
    def pose(dx):
        pel = V(dx, 0, h); d = {'pelvis': pel, 'rot': R, 'vientre': Y(0), 'torax': Y(grados(0, -4, t)), 'cuello': Y(-inc * .25), 'cabeza': Y(-inc * .17)}
        pies(d, c, .02, .085, polo=.45, giro=20)
        b = pel + R @ V(-.092, 0, L + .028)
        for l, s in (('I', 1), ('D', -1)): d['mano' + l] = agarre(b + V(0, s * .36, 0), (0, 1, 0), R @ V(-.45, s * .35, -1), R @ V(.12, 0, 1), l, palma=R @ V(1, 0, -.12))
        return d, b
    d, b = equilibra(c, pose, .6, -.12 * t)      # con la barra cargada, el peso queda sobre el centro del pie
    return d, lambda: barra(b)


@ejercicio('zancada-mancuernas', mujer=True, cam=((-.14, 0, .85), 55, 5, 5.4), seg=4.6)
def f(c, t):
    pel = V(grados(0, -.27, t), 0, grados(c.z_pelvis - .012, .565, t)); R = Y(grados(1, 7, t)); d = {'pelvis': pel, 'rot': R, 'cuello': Y(-3)}
    o = a_los_lados(d, c, pel, R)
    d['pieI'] = {'p': V(.07, c.cadera_y + .012, c.tobillo), 'rodilla': V(1, .08, 0), 'rot': Z(4)}
    alto = .10 * np.sin(np.pi * t); g = grados(0, 58, np.clip(t * 1.3, 0, 1))
    d['pieD'] = {'p': V(grados(.0, -.74, t), -c.cadera_y - .012, talon(c, g) + alto), 'rodilla': V(1, -.04, -.2), 'rot': Z(-2) @ Y(g), 'dedos': g * .85}
    return d, lambda: sum([mancuerna(p, (1, 0, 0), .056, .15) for p in o.values()], [])


@ejercicio('hip-thrust-barra', cam=((.10, 0, .48), 60, 11, 5.2))
def f(c, t):
    d, pel, R = empuje_cadera(c, t)
    q = pel + R @ V(.150, 0, .0); q = V(q[0], 0, q[2])
    for l, s in (('I', 1), ('D', -1)):
        d['mano' + l] = agarre(q + V(0, s * .30, 0), (0, 1, 0), (-.1, s * 1, .2), (1, 0, -.35), l, palma=(-.3, 0, -1))
    return d, lambda: banco_cruzado(-.46) + barra(q, 1.80, .175) + [tubo(q - V(0, .17, 0), q + V(0, .17, 0), .034, CUERO())]


@ejercicio('extension-cuadriceps', mujer=True, cam=((.22, 0, .72), 62, 10, 4.9))
def f(c, t):
    R = Y(-16); pel = V(0, 0, .62); d = {'pelvis': pel, 'rot': R, 'vientre': Y(3), 'torax': Y(3), 'cuello': Y(6), 'cabeza': Y(4)}
    g = np.radians(grados(86, 6, t)); k = V(.40, 0, .665); o = V(np.cos(g), 0, -np.sin(g)); n = V(np.sin(g), 0, np.cos(g))
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': k + o * c.pierna + V(0, s * .10, 0), 'rodilla': V(.3, s * .02, 1), 'rot': Y(np.degrees(g) - 90 - 8)}
        d['mano' + l] = agarre((.16, s * .255, .72), (1, 0, 0), (-1, s * .6, -.2), (.3, 0, -1), l, palma=(0, -s, 0))
    r = k + o * (c.pierna - .050) + n * .100; ej = k + V(0, 0, -.02)
    def eq():
        o2 = [cojin((-.185, 0, .99), (.10, .38, .74), Y(-15)), cojin((.14, 0, .505), (.50, .40, .10), Y(-4))]
        o2 += [tubo(r - V(0, .20, 0), r + V(0, .20, 0), .052, CUERO()), tubo(r - V(0, .235, 0), r + V(0, .235, 0), .014, ACERO())]
        for s in (1, -1):
            y = s * .235
            o2 += [tubo(ej + V(0, y, 0), r + V(0, y, 0), .020, AZUL()), tubo(ej + V(0, y - s * .02, 0), ej + V(0, y + s * .035, 0), .050, NEGRO()), tubo((.42, y, .62), (.36, s * .24, .05), .028, BLANCO()), tubo((-.44, s * .24, .035), (.70, s * .24, .035), .030, BLANCO()), tubo((.10, s * .255, .72), (.24, s * .255, .72), .018, GOMA()), tubo((.10, s * .245, .52), (.10, s * .255, .72), .014, NEGRO())]
        o2 += [tubo((-.42, -.24, .035), (-.42, .24, .035), .030, BLANCO()), tubo((-.30, 0, .04), (-.28, 0, 1.15), .034, AZUL()), tubo((-.28, 0, .40), (.20, 0, .44), .032, AZUL())]
        return o2 + torre(-.62, 0, 1.40, .22 * t)
    return d, eq


@ejercicio('rodillas-pecho-colgado', cam=((.05, 0, 1.22), 52, 4, 6.6))
def f(c, t):
    zb = 2.30; L = c.hombro_z - c.z_pelvis; hom = V(0, 0, zb - .082 - c.brazo - c.ante + .012); R = Y(grados(1, -14, t))
    pel = hom - R @ V(-.018, 0, L) + V(grados(0, -.02, t), 0, 0)
    d = {'pelvis': pel, 'rot': R, 'vientre': Y(grados(0, 12, t)), 'torax': Y(grados(0, 8, t)), 'cuello': Y(grados(-4, 4, t)), 'cabeza': Y(grados(-4, 0, t))}
    a = np.radians(grados(84, -18, t)); b = np.radians(grados(88, 96, t))
    for l, s in (('I', 1), ('D', -1)):
        cad = pel + R @ V(0, s * c.cadera_y, 0); k = cad + c.muslo * V(np.cos(a), 0, -np.sin(a))
        d['pie' + l] = {'p': k + c.pierna * V(np.cos(b), 0, -np.sin(b)), 'rodilla': V(1, s * .06, .3), 'rot': Z(s * 4) @ Y(grados(28, 18, t))}
        d['mano' + l] = agarre((0, s * .30, zb), (0, 1, 0), (.25, s * 1, -.5), (0, s * .10, 1), l, palma=(1, 0, 0), alza=.05)
    def eq():
        o = [tubo((0, -.66, zb), (0, .66, zb), .016, ACERO())]
        for s in (1, -1): o += [tubo((0, s * .66, .03), (0, s * .66, zb + .05), .032, AZUL()), tubo((-.36, s * .66, .028), (.36, s * .66, .028), .030, AZUL()), tubo((0, s * .66, zb - .32), (-.0, s * .40, zb), .018, AZUL())]
        return o + [tubo((0, -.66, .09), (0, .66, .09), .024, AZUL())]
    return d, eq


def boca_arriba(c, z=None):
    """Tumbado en la esterilla, con las palmas apoyadas junto a la cadera."""
    d = tumbado({}, c, 0, z or (.140 if c.mujer else .150)); d['cuello'] = Y(4)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = mano((.0, s * (c.hombro_y + .11), .055), (-.2, s * 1, .25), (1, s * .05, -.04), (0, 0, -1), .08)
    return d


@ejercicio('rodillas-pecho-tumbado', mujer=True, cam=((-.05, 0, .40), 58, 13, 4.8))
def f(c, t):
    d = boca_arriba(c); z = d['pelvis'][2]; d['rot'] = Y(-90 - grados(0, 10, t)); th = np.radians(grados(13, 112, t)); sh = np.radians(grados(7, -4, t))
    for l, s in (('I', 1), ('D', -1)):
        k = V(c.muslo * np.cos(th), s * .095, z + c.muslo * np.sin(th))
        d['pie' + l] = {'p': k + c.pierna * V(np.cos(sh), 0, np.sin(sh)), 'rodilla': V(-.2, 0, 1), 'rot': Z(s * 3) @ Y(grados(-80, -70, t))}
    return d, lambda: esterilla(-.98, .92)


@ejercicio('elevacion-piernas-tumbado', cam=((-.05, 0, .52), 58, 12, 5.2))
def f(c, t):
    d = boca_arriba(c); z = d['pelvis'][2]; g = grados(9, 84, t); th = np.radians(g); leg = (c.muslo + c.pierna) * .997
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(leg * np.cos(th), s * .085, z + leg * np.sin(th)), 'rodilla': V(-np.sin(th), 0, np.cos(th)), 'rot': Z(s * 3) @ Y(-82 - g)}
    return d, lambda: esterilla(-.98, .98)


@ejercicio('face-pull', mujer=True, cam=((.42, 0, 1.02), 122, 6, 6.0))
def f(c, t):
    pel = V(grados(0, -.03, t), 0, c.z_pelvis - .010); R = Y(grados(2, -5, t)); d = {'pelvis': pel, 'rot': R, 'cuello': Y(2), 'cabeza': Y(grados(0, 3, t))}
    pies(d, c, -.01, .06, polo=.15, giro=8); zh = pel[2] + c.hombro_z - c.z_pelvis; o = {}; pol = V(1.20, 0, zh + .28)
    for l, s in (('I', 1), ('D', -1)):
        p = V(grados(.50, .06, t), s * grados(.075, .30, t), zh + grados(.10, .165, t)); ded = norm(mez((1, -s * .05, .05), (.50, -s * .50, .62), t)); o[l] = p + ded * .085
        d['mano' + l] = mano(p, mez((-.3, s * .5, -.6), (-.25, s * 1, -.05), t), ded, (0, -s, 0), .92, alza=grados(0, .012, t))
    def eq():
        n = (o['I'] + o['D']) / 2 + V(.11, 0, .0); obs = cable(n, pol + V(-.045, 0, 0))
        for p in o.values(): obs += [tubo(p - norm(n - p) * .09, n, .010, BLANCO(), 16), tubo(p - norm(n - p) * .105, p - norm(n - p) * .085, .017, GOMA())]
        return obs + polea(pol) + [tubo(pol, pol + V(.14, 0, 0), .014, ACERO())] + torre(1.42, 0, 2.05, .10 + .30 * t)
    return d, eq


@ejercicio('rueda-abdominal', cam=((.32, 0, .30), 62, 10, 5.2), pausa=.18)
def f(c, t):
    rr = .085; brazo = c.brazo + c.ante - .030; L = c.hombro_z - c.z_pelvis; rx = -.34
    a = np.radians(grados(5, 57, t)); fi = np.radians(grados(2, 67, t))
    cad = V(rx + c.muslo * np.sin(a), 0, .073 + c.muslo * np.cos(a)); hz = rr + .020 + brazo * np.cos(fi); be = np.arcsin(np.clip((hz - cad[2]) / L, -1, 1))
    hom = cad + L * V(np.cos(be), 0, np.sin(be)); wx = hom[0] + brazo * np.sin(fi); u = V(np.sin(fi), 0, -np.cos(fi))
    d = {'pelvis': cad, 'rot': Y(90 - np.degrees(be)), 'vientre': Y(grados(4, 0, t)), 'torax': Y(grados(4, 0, t)), 'cuello': Y(grados(-8, -4, t)), 'cabeza': Y(-3)}
    w = V(wx, 0, rr)
    for l, s in (('I', 1), ('D', -1)):
        de_rodillas(d, l, rx, s * .10, c)
        d['mano' + l] = agarre(w + V(0, s * .135, 0), (0, 1, 0), (-.3, s * .5, -1) if t < .5 else (-.2, s * .6, .6), u, l, palma=(-np.cos(fi), 0, -np.sin(fi)))
    def eq(): return esterilla(-.95, .30) + [tubo(w - V(0, .022, 0), w + V(0, .022, 0), rr, GOMA(), 56), tubo(w - V(0, .026, 0), w + V(0, .026, 0), rr * .55, AZUL(), 40), tubo(w - V(0, .21, 0), w + V(0, .21, 0), .0135, ACERO())] + [tubo(w + V(0, s * .075, 0), w + V(0, s * .20, 0), .0165, GOMA()) for s in (1, -1)]
    return d, eq


@ejercicio('sentadilla-bulgara', cam=((-.30, 0, .80), 60, 5, 5.8), seg=4.6)
def f(c, t):
    pel = V(grados(-.08, -.15, t), 0, grados(c.z_pelvis - .045, .575, t)); R = Y(grados(3, 15, t)); d = {'pelvis': pel, 'rot': R, 'cuello': Y(grados(-2, -8, t)), 'cabeza': Y(-2)}
    o = a_los_lados(d, c, pel, R)
    d['pieI'] = {'p': V(.12, c.cadera_y + .012, c.tobillo), 'rodilla': V(1, .08, 0), 'rot': Z(4)}
    d['pieD'] = {'p': V(-.70, -c.cadera_y - .012, .515), 'rodilla': V(1, -.03, -.75), 'rot': Y(156), 'dedos': 0}
    return d, lambda: banco_cruzado(-.86) + sum([mancuerna(p, (1, 0, 0), .060, .16) for p in o.values()], [])


@ejercicio('fondos-banco', mujer=True, cam=((.05, 0, .56), 62, 9, 5.2))
def f(c, t):
    L = c.hombro_z - c.z_pelvis; brazo = c.brazo + c.ante; zm = .475; baja = grados(0, .173, t)
    hom = V(grados(-.17, -.11, t), 0, zm + brazo - .012 - baja); R = Y(grados(-4, 3, t)); pel = hom - R @ V(-.018, 0, L)
    d = {'pelvis': pel, 'rot': R, 'vientre': Y(2), 'torax': Y(0), 'cuello': Y(4), 'cabeza': Y(2)}
    for l, s in (('I', 1), ('D', -1)):
        d['mano' + l] = mano((-.265, s * (c.hombro_y + .045), zm), (-1, s * .12, .1), (1, 0, -.12), (0, 0, -1), .30)
        d['pie' + l] = {'p': V(.44, s * .10, c.tobillo), 'rodilla': V(.3, s * .05, 1), 'rot': Z(s * 5)}
    return d, lambda: banco_cruzado(-.40, .455)


@ejercicio('pullover-mancuerna', cam=((-.30, 0, .66), 55, 13, 5.2))
def f(c, t):
    d = {'pelvis': V(.16, 0, .575), 'rot': Y(-90), 'vientre': Y(0), 'torax': Y(grados(-2, -4, t)), 'cuello': Y(4), 'cabeza': Y(0)}
    hh = hombros(c, d, alza=grados(0, .03, t)); hom = (hh['I'] + hh['D']) / 2; g = np.radians(grados(4, 90, t)); u = V(-np.sin(g), 0, np.cos(g)); n = V(np.cos(g), 0, np.sin(g))
    largo = np.sqrt(c.brazo ** 2 + c.ante ** 2 + 2 * c.brazo * c.ante * np.cos(np.radians(25))); q = hom + u * (np.sqrt(largo ** 2 - (c.hombro_y - .060) ** 2) + .075) - n * .01
    for l, s in (('I', 1), ('D', -1)):
        d['pie' + l] = {'p': V(.60, s * .24, c.tobillo), 'rodilla': V(.6, s * .25, 1), 'rot': Z(s * 12)}
        d['mano' + l] = mano(q - u * .075 + V(0, s * .060, 0) + n * .01, n * .8 + V(0, s * .7, 0) + u * -.2, norm(u * .9 - n * .30), V(0, -s, 0) + u * .3, .25, alza=grados(0, .03, t))
    return d, lambda: banco(-.66, .34, .455) + mancuerna(q + u * .02, u, .064, .17)


@ejercicio('triceps-polea', mujer=True, cam=((.22, 0, 1.02), 58, 6, 6.0))
def f(c, t):
    pel = V(0, 0, c.z_pelvis - .010); R = Y(7); d = {'pelvis': pel, 'rot': R, 'cuello': Y(-2), 'cabeza': Y(4)}; pies(d, c, -.02, .05, polo=.15, giro=8)
    hom = pel + R @ V(-.018, 0, c.hombro_z - c.z_pelvis); g = np.radians(grados(38, -68, t)); u = V(np.cos(g), 0, np.sin(g)); pal = V(np.sin(g), 0, -np.cos(g))
    cod = V(hom[0] + .055, 0, hom[2] - c.brazo + .012); b = cod + u * (c.ante + .082) + pal * .030; pol = V(.46, 0, 2.02)
    for l, s in (('I', 1), ('D', -1)): d['mano' + l] = agarre(b + V(0, s * .115, 0), (0, 1, 0), (-1, s * .12, -.1), u, l, palma=pal)
    def eq(): return [tubo(b - V(0, .20, 0), b + V(0, .20, 0), .0145, ACERO()), tubo(b, b - pal * .05, .008, NEGRO())] + [tubo(b + V(0, s * .06, 0), b + V(0, s * .19, 0), .0165, GOMA()) for s in (1, -1)] + cable(b - pal * .05, pol + V(-.045, 0, 0)) + polea(pol) + [tubo(pol, pol + V(.16, 0, 0), .014, ACERO())] + torre(.70, 0, 2.10, .10 + .30 * t)
    return d, eq


@ejercicio('sit-up', cam=((-.12, 0, .44), 58, 12, 5.0))
def f(c, t):
    al = grados(0, 68, t); R = Y(-90 + al); pel = V(0, 0, .150 - .02 * t); b = np.sin(np.pi * t)
    d = {'pelvis': pel, 'rot': R, 'vientre': Y(grados(0, 6, t) + 10 * b), 'torax': Y(grados(0, 4, t) + 10 * b), 'cuello': Y(grados(8, 0, t) + 8 * b), 'cabeza': Y(4)}
    for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(.50, s * .12, c.tobillo), 'rodilla': V(0, s * .05, 1), 'rot': Z(s * 5)}
    Rt = R @ Y(grados(0, 10, t) + 20 * b); q = pel + R @ V(.02, 0, .12) + Rt @ V(.19, 0, .23)
    return d, (lambda eq: lambda: esterilla(-.98, .82) + eq())(al_pecho(d, pel, Rt, q))


@ejercicio('giro-ruso', mujer=True, cam=((.10, 0, .46), 30, 14, 5.0), ciclo=True, seg=3.2)
def f(c, t):
    a = 46 * np.cos(2 * np.pi * t); R = Y(-90 + 52); pel = V(0, 0, .135)
    d = {'pelvis': pel, 'rot': R, 'vientre': Y(3) @ Z(a * .22), 'torax': Y(3) @ Z(a * .60), 'cuello': Y(6) @ Z(a * .12), 'cabeza': Y(4)}
    for l, s in (('I', 1), ('D', -1)): d['pie' + l] = {'p': V(.47, s * .10, c.tobillo), 'rodilla': V(0, s * .05, 1), 'rot': Z(s * 5)}
    Rt = R @ Y(8) @ Z(a * .95); q = pel + R @ V(.02, 0, .10) + Rt @ V(.255, 0, .13)
    return d, (lambda eq: lambda: esterilla(-.70, .80) + eq())(al_pecho(d, pel, Rt, q))
