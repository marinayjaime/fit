# Vídeos de los ejercicios

Hacen falta Blender 5.3, `ffmpeg` y Python con Pillow. La app no los necesita: los vídeos ya montados están en `public/videos/`.

| Archivo | Contenido |
| --- | --- |
| `persona.py` | Cuerpo, ropa y articulaciones. Codos y rodillas se calculan a partir de manos y pies |
| `escena.py` | Luces, materiales, máquinas y accesorios |
| `ejercicios.py` | Los 38 movimientos: postura en cada instante, aparato, cámara y duración |
| `grabar.py` | Encuadra y graba los fotogramas |
| `montar.py` | Une los fotogramas en el vídeo y saca las dos fotos |
| `alimentos.py` | Nueve ingredientes de la lista de la compra |
| `platos.py` | Los platos de guiso y de pisto que acompañan a las recetas |

## Cambiar o añadir un movimiento

1. Edita `ejercicios.py`. El identificador es el mismo que en `src/contenido/ejercicios.ts`.
2. Mira el inicio y el final en pequeño: `blender -b --factory-startup -P scripts/videos/grabar.py -- <carpeta> prueba <id>`. Avisa si una mano o un pie no alcanza su apoyo.
3. Graba todos los fotogramas: el mismo comando con `final` en lugar de `prueba`. Si se corta, al repetirlo sigue donde estaba.
4. Monta el vídeo: `python3 scripts/videos/montar.py <carpeta> <id>`.
5. Comprueba los archivos: `npx vitest run tests/unidad/ejercicios.test.ts`.

Usa una carpeta de fuera del proyecto para los fotogramas: ocupan mucho.
