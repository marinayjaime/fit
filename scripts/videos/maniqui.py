"""Figura lisa: sin cara, sin ropa y sin costuras. Los músculos que trabajan van en otro color.

El tronco, cada brazo, cada pierna y la cabeza calculan el mismo cuerpo en su propia rejilla y se quedan
con su parte, así que las uniones no se ven.
"""
from persona import *

MARGEN = F(.012)   # hasta dónde llega lo que es de cada extremidad


def _ejes(c):
    T = lambda x, y, z: (x - c.J['torax'][0], y, z * c.e + c.z_pelvis - c.J['torax'][2])
    U = lambda x, y, z: (x - c.J['vientre'][0], y, z * c.e + c.z_pelvis - c.J['vientre'][2])
    return T, U


def _dist(u): return np.sqrt(u[0] ** 2 + u[1] ** 2 + u[2] ** 2)


def cabeza_lisa(P, m):
    """Cabeza sin rasgos: cráneo, mandíbula y barbilla, para que se vea hacia dónde mira."""
    c = P.c; e = ESC(c.mujer); q = [x / F(e) for x in local(m, *P.hueso['cabeza'])]
    f = craneo(q, c.mujer)
    f = smin(f, elipse(q, (.036, 0, .084), (.054, .0615, .066)), F(.035))
    for s in (1, -1):
        f = smin(f, cono(q, (.000, s * .036, .042), (.066, s * .012, .018), .0195, .0170), F(.024))
        f = smin(f, cono(q, (.000, s * .036, .044), (-.004, s * .056, .088), .019, .018), F(.022))
    f = smin(f, elipse(q, (.076, 0, .0225), (.0175, .021, .0170)), F(.02))
    f = smin(f, elipse(q, (.028, 0, .040), (.046, .044, .030)), F(.03))
    f = smin(f, elipse(q, (.070, 0, .060), (.026, .036, .036)), F(.03))
    return f * F(e)


def campo(P, m, cab=False, brazos='ID', piernas='ID', caderas=False):
    """El cuerpo en la rejilla `m`: (campo, {extremidad: lo que es suyo}). Cada trozo calcula solo lo que le toca:
    el tronco, todo menos manos y pies; un brazo o una pierna, el tronco y esa extremidad entera.
    Un brazo lleva también las caderas (`caderas`): lo que queda bajo una mano apoyada en la cintura lo dibuja el brazo."""
    fino = len(brazos + piernas) == 1
    c = P.c; H = P.hueso; nucleo, q = torso(P, m); dueno = {}; sueltos = []
    n = local(m, *H['cuello'])
    k = cono(n, (-.010, 0, -.06), (.010, 0, .085), .056, .049)
    for s in (1, -1): k = smin(k, cono(n, (.030, s * .012, -.035), (.004, s * .046, .085), .010, .012), F(.02))
    nucleo = smin(nucleo, k, F(.03))
    for l in brazos:
        alto, u, r = brazo(P, m, l, manga=True); entero, _, _ = brazo(P, m, l)
        nucleo = smin(nucleo, alto, np.maximum(F(.06) * np.clip(1 - (_dist(u) - F(.07)) / F(.13), 0, 1), F(.004)))
        h = local(m, *H['mano' + l])
        suyo = np.minimum(np.maximum(alto, u[2] + F(c.brazo * .45)), np.minimum(cono(r, (0, 0, 0), (0, 0, -c.ante), .047, .036), elipse(h, (.010, 0, -.090), (.060, .078, .118))))
        if fino: entero = smin(entero, mano(P, m, l, P.d['mano' + l].get('cierre', 1.0)), F(.018))
        sueltos.append(entero); dueno['brazo' + l] = suyo
    for l in ('ID' if caderas else piernas):
        sg = 1 if l == 'I' else -1; b, u, r = pierna(P, m, l)
        g = elipse(q['pelvis'], (-.062, sg * .070, -.018), (.079, .080, .092))
        arranque = np.maximum(smin(b, g, F(.06)), -(u[2] + F(c.muslo * .58)))
        nucleo = smin(nucleo, arranque, np.maximum(F(.07) * np.clip(1 - (_dist(u) - F(.09)) / F(.12), 0, 1), F(.004)))
        if l not in piernas: continue
        p = local(m, *H['pie' + l])
        suyo = np.minimum(np.maximum(b, u[2] + F(c.muslo * .40)), np.minimum(cono(r, (0, 0, 0), (0, 0, -c.pierna), .062, .046), elipse(p, (.050, 0, -.035), (.200, .080, .095))))
        if fino: b = smin(b, pie(P, m, l), F(.022))
        sueltos.append(b); dueno['pierna' + l] = suyo
    if cab: hd = cabeza_lisa(P, m); nucleo = smin(nucleo, hd, F(.028)); k = np.minimum(k, hd)
    dueno['cabeza'] = np.maximum(k, F(.02) - n[2])
    for x in sueltos: nucleo = np.minimum(nucleo, x)
    return nucleo, dueno


def pie(P, m, l):
    """Pie liso, con la forma de una zapatilla sin costuras."""
    f, s, _ = calzado(P, m, l); c = P.c; e = .93 if c.mujer else 1.0
    q = [x / F(e) for x in local(m, *P.hueso['pie' + l])]
    f = np.minimum(f, cono(q, (-.004, 0, -.01), (-.004, 0, .05), .034, .036) * F(e))   # sin la boca de la zapatilla
    return smin(f, s, F(.012))


# ───────────── Músculos ─────────────

def _musculo(n, c, L, T, U):
    """Cada zona es un volumen que asoma por fuera del cuerpo: lo que se marca es donde corta la piel."""
    Lm, Mm, Lb, Ab = c.muslo, c.pierna, c.brazo, c.ante; lados = (('I', 1), ('D', -1)); an = .84 if c.mujer else 1.0
    def el(k, cen, r, eje=None, lim=0., signo=1):
        g = elipse(L(k), cen, r)
        return g if eje is None else np.maximum(g, (F(lim) - L(k)[eje]) * signo)      # signo 1: se queda con lo que pasa de `lim`
    if n == 'cuadriceps':   # tres cabezas: dos surcos que se juntan hacia la rodilla
        r = []
        for l, s in lados:
            g = el('muslo' + l, (.045, s * .006, -Lm * .50), (.090, .076, Lm * .40), 0, -.006); q = L('muslo' + l); ab = .030 * (1 + (q[2] + F(Lm * .5)) / F(Lm * .9))
            r.append(np.maximum(g, F(.0030) - np.abs(np.abs(q[1] - F(s * .006)) - ab)))
        return r
    if n == 'isquios': return [el('muslo' + l, (-.045, 0, -Lm * .57), (.090, .068, Lm * .35), 0, -.016, -1) for l, s in lados]
    if n == 'aductores': return [el('muslo' + l, (-.004, -s * .070, -Lm * .36), (.046, .050, Lm * .20), 1, -s * .030, -s) for l, s in lados]
    if n == 'flexores': return [el('muslo' + l, (.064, s * .022, -Lm * .17), (.070, .034, Lm * .20)) for l, s in lados]
    if n == 'gluteos': return [el('pelvis', (-.078, s * .086, -.020), (.108, .084, .104), 0, -.002, -1) for l, s in lados]
    if n == 'gemelos': return [el('pierna' + l, (-.040, 0, -Mm * .27), (.072, .056, Mm * .24), 0, -.008, -1) for l, s in lados]
    if n == 'abdomen':
        g = el('vientre', U(.078, 0, .168), (.078, .070, .158), 0, U(.036, 0, 0)[0]); q = L('vientre'); g = np.maximum(g, F(.0035) - np.abs(q[1]))
        for z in (.110, .170, .230): g = np.maximum(g, F(.0035) - np.abs(q[2] - F(U(0, 0, z)[2])))
        return [g]
    if n == 'oblicuos': return [el('vientre', U(.022, s * .130 * an, .135), (.060, .062, .095)) for s in (1, -1)]
    if n == 'lumbares': return [el('vientre', U(-.094, s * .040, .130), (.062, .034, .120)) for s in (1, -1)]
    if n == 'pecho': return [np.maximum(el('torax', T(.060, s * .088 * an, .402), (.090, .098 * an, .082), 1, s * .006, s), F(T(0, 0, .338)[2]) - L('torax')[2]) for s in (1, -1)]
    if n == 'dorsales': return [el('torax', T(-.080, s * .120 * an, .290), (.092, .078 * an, .135), 0, T(-.016, 0, 0)[0], -1) for s in (1, -1)]
    if n == 'espalda-alta':   # rombo del trapecio, del cuello a media espalda
        q = L('torax'); g = (np.abs(q[1]) / F(.150 * an) + np.abs(q[2] - F(T(0, 0, .440)[2])) / F(.135) - 1) * F(.085)
        return [np.maximum(np.maximum(g, q[0] - F(T(-.050, 0, 0)[0])), F(.0035) - np.abs(q[1]))]
    if n == 'hombros': return [el('brazo' + l, (0, s * .014, -.026), (.074, .072, .080)) for l, s in lados]
    if n == 'biceps': return [el('brazo' + l, (.032, 0, -Lb * .60), (.056, .046, Lb * .28), 0, .004) for l, s in lados]
    if n == 'triceps': return [el('brazo' + l, (-.032, 0, -Lb * .60), (.056, .048, Lb * .30), 0, -.006, -1) for l, s in lados]
    if n == 'antebrazos': return [el('ante' + l, (0, 0, -Ab * .34), (.060, .060, Ab * .30)) for l, s in lados]
    raise KeyError(n)


TODOS = ('cuadriceps', 'isquios', 'aductores', 'gluteos', 'gemelos', 'abdomen', 'oblicuos', 'lumbares', 'pecho', 'dorsales', 'espalda-alta', 'hombros', 'biceps', 'triceps', 'antebrazos', 'flexores')
# Qué zonas llegan a cada trozo de la figura.
EN = {'tronco': TODOS[:4] + TODOS[5:14] + TODOS[15:], 'cabeza': ('espalda-alta',), 'brazo': ('hombros', 'biceps', 'triceps', 'antebrazos'), 'pierna': ('cuadriceps', 'isquios', 'aductores', 'gemelos', 'flexores')}
LISOS = ('oblicuos', 'lumbares', 'aductores', 'flexores', 'antebrazos')   # se pintan, pero no hacen relieve
ALTO, BISEL = F(.0032), F(.007)   # cuánto sobresale cada músculo y lo que tarda en subir


def zonas(P, m, nombres):
    """{músculo: distancia a su zona, negativa dentro}."""
    c = P.c; T, U = _ejes(c); cache = {}
    def L(k):
        if k not in cache: cache[k] = local(m, *P.hueso[k])
        return cache[k]
    r = {}
    for n in nombres:
        for g in _musculo(n, c, L, T, U): r[n] = np.minimum(r[n], g) if n in r else g
    return r


def figura(P, vox=1.0, activos=((), ())):
    """Devuelve {pieza: (puntos, caras, normales, reposo, {dato: valores})}."""
    c = P.c; H = P.hueso; out = {}; partes = ('brazoI', 'brazoD', 'piernaI', 'piernaD', 'cabeza')

    def pon(nombre, m, hueso, **k):
        f, dueno = campo(P, m, **k); Z = zonas(P, m, EN[nombre.rstrip('ID')]); placa = None
        for n, g in Z.items():
            if n in LISOS: continue
            u = np.clip(-g / BISEL, 0, 1); u = u * u * (3 - 2 * u); placa = u if placa is None else np.maximum(placa, u)
        if placa is not None: f = f - ALTO * placa
        def junta(a):
            a = [Z[x] for x in a if x in Z]; return np.minimum.reduce(a) if a else m.vacio(1.0)
        r = superficie(m, f, extra=[dueno[x] if x in dueno else m.vacio(1.0) for x in partes] + [junta(a) for a in activos])
        if r is None: return
        p, caras, nn, ex = r; R, o = H[hueso]
        suyo = [x < MARGEN for x in ex[:5]]
        if nombre == 'tronco': g = ~np.any(suyo, 0)[caras]
        else: g = suyo[partes.index(nombre)][caras]
        caras = caras[g.any(1)]
        if len(caras): out[nombre] = (p, caras, nn, (p - o) @ R, {'m1': ex[5], 'm2': ex[6]})

    pts = [H[k][1] for k in ('pelvis', 'vientre', 'torax', 'cuello')] + [H['brazo' + l][1] for l in 'ID'] + [P.punto('brazo' + l, 0, 0, -c.brazo * .6) for l in 'ID'] + [P.punto('muslo' + l, 0, 0, -c.muslo * .55) for l in 'ID']
    pon('tronco', Malla(*caja_de(pts, .19), .0045 * vox), 'torax')
    pon('cabeza', Malla(*caja_de([P.punto('cabeza', -.02, 0, .02), P.punto('cabeza', 0, 0, .13), P.punto('cuello', 0, 0, -.03)], .125), .0030 * vox), 'cabeza', cab=True, brazos='', piernas='')
    for l in 'ID':
        pts = [H['brazo' + l][1] * .5 + H['ante' + l][1] * .5, H['ante' + l][1], H['mano' + l][1]] + [P.punto('mano' + l, x, y, z) for x in (-.02, .075) for y in (-.06, .06) for z in (.02, -.18)]
        pon('brazo' + l, Malla(*caja_de(pts, .060), .0030 * vox), 'ante' + l, brazos=l, piernas='', caderas=True)
        pts = [P.punto('muslo' + l, 0, 0, -c.muslo * .35), H['pierna' + l][1], H['pie' + l][1]] + [P.punto('pie' + l, x, y, -.05) for x in (-.09, .14) for y in (-.05, .05)] + [P.punto('punta' + l, .11, 0, 0)]
        pon('pierna' + l, Malla(*caja_de(pts, .085), .0040 * vox), 'pierna' + l, brazos='', piernas=l)
    return out
