"""Monta los vídeos y las dos fotos de cada ejercicio. Uso: python3 scripts/videos/montar.py <carpeta de fotogramas> [ids…]
Necesita ffmpeg y Pillow. Los que van y vuelven se graban en un sentido: aquí se añaden la pausa y el regreso."""
import os, re, subprocess, sys, tempfile
from PIL import Image

AQUI = os.path.dirname(os.path.abspath(__file__)); DESTINO = os.path.join(AQUI, '../../public/videos'); FPS = 30
codigo = open(os.path.join(AQUI, 'ejercicios.py')).read()
EJ = {}
for m in re.finditer(r"^@ejercicio\('([^']+)'(.*)\)$", codigo, re.M):
    num = lambda k, d: float((re.search(rf'\b{k}=([\d.]+)', m[2]) or [0, d])[1])
    EJ[m[1]] = dict(ciclo='ciclo=True' in m[2], seg=num('seg', 4.2), pausa=num('pausa', .14))
# Momento de cada foto en los continuos (fracción de la vuelta).
FOTOS = {'marcha-sitio': (.25, .75)}

origen, ids = sys.argv[1], sys.argv[2:] or list(EJ)
os.makedirs(DESTINO, exist_ok=True); total = 0
for i in ids:
    e = EJ[i]; f = sorted(x for x in os.listdir(f'{origen}/{i}') if x.endswith('.png')); n = len(f); rep = max(1, round(1.9 * FPS / n))
    quieto = round(e['seg'] * FPS * e['pausa'])
    orden = list(range(n)) * rep if e['ciclo'] else [0] * (quieto // 2) + list(range(n)) + [n - 1] * quieto + list(range(n - 1, -1, -1)) + [0] * (quieto - quieto // 2)
    with tempfile.TemporaryDirectory() as t:
        for k, j in enumerate(orden): os.symlink(os.path.abspath(f'{origen}/{i}/{f[j]}'), f'{t}/{k:05d}.png')
        sal = f'{DESTINO}/{i}.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', str(FPS), '-i', f'{t}/%05d.png', '-vf', 'scale=960:720:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', '20', '-profile:v', 'high', '-level', '3.1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-map_metadata', '-1', '-movflags', '+faststart', '-an', sal], check=True)
    a, b = FOTOS.get(i, (0, .5)) if e['ciclo'] else (0, 1)
    for k, q in ((1, a), (2, b)):
        Image.open(f'{origen}/{i}/{f[min(round(q * n), n - 1)]}').convert('RGB').resize((640, 480), Image.LANCZOS).save(f'{DESTINO}/{i}-{k}.webp', quality=80, method=6)
    total += os.path.getsize(sal); print(f'{i}: {len(orden) / FPS:.1f} s, {os.path.getsize(sal) // 1024} KB')
print(f'{len(ids)} vídeos, {total / 1e6:.1f} MB')
