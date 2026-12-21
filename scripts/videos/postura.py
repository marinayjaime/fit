"""Mide la postura de cada ejercicio para revisar la técnica con números y no solo a ojo.
Uso: blender -b --factory-startup -P postura.py -- [ids…]
Ángulos en grados y distancias en centímetros, al inicio, a mitad y al final del recorrido."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ejercicios import *

ang = lambda a, b: float(np.degrees(np.arccos(np.clip(np.dot(norm(a), norm(b)), -1, 1))))
MASA = {'cabeza': .081, 'tronco': .497, 'brazo': .028, 'ante': .016, 'mano': .006, 'muslo': .100, 'pierna': .0465, 'pie': .0145}


def medir(c, d):
    P = Postura(c, d); H = P.hueso; Rp, pp = H['pelvis']; Rt = H['torax'][0]; Rc = H['cabeza'][0]; cu = H['cuello'][1]; m = {}
    rel = Rp.T @ Rt; m['columna'] = float(np.degrees(np.arctan2(rel[0, 2], rel[2, 2])))          # + redondea hacia delante, - arquea
    rel = Rt.T @ Rc; m['cuello'] = float(np.degrees(np.arctan2(rel[0, 2], rel[2, 2])))            # + barbilla al pecho, - mira arriba
    m['tronco'] = ang(cu - pp, V(0, 0, 1)); m['giro'] = ang(Rp[:, 1], Rt[:, 1])
    for l, s in (('I', 1), ('D', -1)):
        cad, rod, tob = H['muslo' + l][1], H['pierna' + l][1], H['pie' + l][1]; Rf = H['pie' + l][0]; dedos = Rf @ V(1, 0, 0); punta = H['punta' + l][1]
        hom, cod, mun = H['brazo' + l][1], H['ante' + l][1], H['mano' + l][1]; mano = mun + H['mano' + l][0] @ V(0, 0, -.08)
        m['rodilla' + l] = 180 - ang(cad - rod, tob - rod); m['cadera' + l] = ang(Rp[:, 2], cad - rod)
        m['valgo' + l] = float(-s * np.dot(rod - (cad + tob) / 2, Rp[:, 1]) * 100)                 # + la rodilla se mete hacia dentro
        h = lambda v: norm(V(v[0], v[1], 0)); m['rod-pie' + l] = ang(h(rod - tob), h(dedos)) if np.linalg.norm((rod - tob)[:2]) > .05 else 0.
        m['rod-punta' + l] = float(np.dot(rod - punta - dedos * .09, h(dedos)) * 100)             # + la rodilla pasa de la punta del pie
        m['talon' + l] = float(np.degrees(np.arcsin(np.clip(dedos[2], -1, 1)))); m['tobillo-z' + l] = float(tob[2] * 100)
        m['codo' + l] = 180 - ang(hom - cod, mun - cod); m['hombro' + l] = ang(-Rt[:, 2], cod - hom)
        v = Rt.T @ (cod - hom); m['abre' + l] = float(np.degrees(np.arctan2(s * v[1], np.hypot(v[0], v[2]))))   # codo hacia fuera del cuerpo
        m['antebrazo' + l] = ang(mun - cod, V(0, 0, 1)); m['mano-x' + l] = float(mano[0] * 100); m['mano-z' + l] = float(mano[2] * 100)
        m['alza' + l] = float(d['mano' + l].get('alza', 0) * 100)
        m['medio-pie' + l] = float(medio_pie(P, l)[0] * 100); m['espinilla' + l] = ang(rod - tob, V(0, 0, 1))
    com = centro_de_masa(P); m['com-x'] = float(com[0] * 100); m['com-z'] = float(com[2] * 100); m['avisos'] = P.d['avisos']
    return m


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    CLAVES = ['tronco', 'columna', 'cuello', 'giro', 'cadera', 'rodilla', 'valgo', 'rod-pie', 'rod-punta', 'espinilla', 'talon', 'tobillo-z', 'hombro', 'abre', 'codo', 'antebrazo', 'mano-x', 'mano-z', 'alza', 'medio-pie', 'com-x', 'com-z']
    for i in a or list(EJ):
        e = EJ[i]; c = Cuerpo(e['mujer']); filas = [medir(c, e['f'](c, t)[0]) for t in (0, .5, 1)]
        print(f"\n== {i} ({'mujer' if e['mujer'] else 'hombre'}{', ciclo' if e['ciclo'] else ''})")
        for k in CLAVES:
            if k in filas[0]: print(f"  {k:10s} " + '  '.join(f'{f[k]:7.1f}' for f in filas))
            else: print(f"  {k:10s} " + '  '.join(f"{f[k + 'I']:6.1f}/{f[k + 'D']:6.1f}" for f in filas))
        if any(f['avisos'] for f in filas): print('  AVISOS', [f['avisos'] for f in filas])
