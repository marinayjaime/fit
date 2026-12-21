"""Lo que cada vídeo enseña además del movimiento: qué músculos se marcan y a qué ritmo va.

Los músculos salen del catálogo de la app (`src/contenido/ejercicios.ts`): el primero de la ficha va en el color
fuerte y los demás en el suave, así el vídeo y el texto dicen lo mismo.
"""
import os, re

CATALOGO = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/contenido/ejercicios.ts')
ZONAS = {
    'cuádriceps': ('cuadriceps',), 'glúteos': ('gluteos',), 'isquiotibiales': ('isquios',), 'gemelos': ('gemelos',), 'piernas': ('cuadriceps', 'isquios', 'gluteos', 'gemelos'),
    'flexores de cadera': ('flexores',), 'abdomen': ('abdomen',), 'oblicuos': ('oblicuos',), 'zona lumbar': ('lumbares',), 'tronco': ('abdomen', 'oblicuos', 'lumbares'),
    'pecho': ('pecho',), 'pectoral': ('pecho',), 'espalda': ('dorsales', 'espalda-alta'), 'espalda alta': ('espalda-alta',), 'trapecio': ('espalda-alta',), 'romboides': ('espalda-alta',),
    'dorsales': ('dorsales',), 'dorsal': ('dorsales',), 'hombros': ('hombros',), 'hombro posterior': ('hombros',), 'bíceps': ('biceps',), 'tríceps': ('triceps',), 'agarre': ('antebrazos',),
    'corazón y pulmones': (),
}
# Empiezan arriba y bajan primero: el esfuerzo está en la vuelta.
VUELTA = {'sentadilla-banco', 'sentadilla-goblet', 'zancada-atras', 'peso-muerto-mancuernas', 'flexion-inclinada', 'sentadilla-barra', 'zancada-mancuernas', 'sentadilla-bulgara', 'pullover-mancuerna', 'fondos-banco', 'rueda-abdominal'}
# Se hacen despacio y se aguanta al final.
CALMA = {'plancha-rodillas', 'plancha-frontal', 'plancha-lateral-rodillas', 'dead-bug', 'bird-dog', 'gato-camello', 'bisagra-sin-peso', 'estiramiento-flexor-cadera', 'rotacion-toracica', 'estiramiento-pecho-pared', 'estiramiento-gemelo-pared'}


def musculos():
    """{id: (zonas del músculo principal, zonas de los demás)}."""
    r = {}
    for i, lista in re.findall(r"id: '([^']+)', nombre: '[^']+', patron: '[^']+',\s*\n\s*musculos: \[([^\]]*)\]", open(CATALOGO, encoding='utf-8').read()):
        m = [ZONAS[x.strip().strip("'")] for x in lista.split(',')]
        r[i] = (m[0], tuple(dict.fromkeys(z for g in m[1:] for z in g if z not in m[0])))
    return r


def ritmo(i):
    """Segundos de (ida, pausa al final, vuelta, pausa al principio) y en qué tramo va el esfuerzo."""
    if i in CALMA: return 1.8, .9, 1.8, .5, None
    return (1.5, .12, 1.0, .5, 'vuelta') if i in VUELTA else (1.0, .3, 1.5, .3, 'ida')
