# Vídeos de los ejercicios

Hacen falta Blender 5.3, `ffmpeg` y Python con Pillow. La app no los necesita: los vídeos ya montados están en `public/videos/`.

| Archivo | Contenido |
| --- | --- |
| `persona.py` | Medidas del cuerpo, articulaciones y reparto del peso. Codos y rodillas se calculan a partir de manos y pies |
| `maniqui.py` | La figura lisa de una pieza y las zonas de músculo que se marcan en color |
| `fichas.py` | Qué músculos se marcan en cada ejercicio (los lee del catálogo de la app) y con qué ritmo se mueve |
| `escena.py` | Luces, materiales, máquinas y accesorios |
| `ejercicios.py` | Los 53 movimientos: postura en cada instante, aparato, cámara y duración |
| `grabar.py` | Encuadra y graba los fotogramas |
| `montar.py` | Une los fotogramas en el vídeo, con su ritmo de ida y vuelta, y saca las dos fotos |
| `postura.py` | Mide ángulos, apoyos y equilibrio de cada movimiento |

## Cambiar o añadir un movimiento

1. Edita `ejercicios.py`. El identificador es el mismo que en `src/contenido/ejercicios.ts`.
2. Mide la postura: `blender -b --factory-startup -P scripts/videos/postura.py -- <id>`. Da los ángulos de tronco, cuello, cadera, rodilla, hombro y codo, y dónde cae el peso respecto al centro del pie, al inicio, a mitad y al final.
3. Mira el inicio, la mitad y el final en pequeño: `blender -b --factory-startup -P scripts/videos/grabar.py -- <carpeta> prueba <id>`. Avisa si una mano o un pie no alcanza su apoyo.
4. Graba todos los fotogramas: el mismo comando con `final` en lugar de `prueba`. Si se corta, al repetirlo sigue donde estaba.
5. Monta el vídeo: `python3 scripts/videos/montar.py <carpeta> <id>`.
6. Comprueba los archivos: `npx vitest run tests/unidad/ejercicios.test.ts`.

Usa una carpeta de fuera del proyecto para los fotogramas: ocupan mucho.

## Criterios de postura

- De pie y en sentadilla, el peso de la persona y de la carga cae sobre el centro del pie (`equilibra`).
- El cuello sigue la línea de la espalda. La columna no se redondea ni se arquea salvo en los ejercicios que consisten en eso.
- En los presses, la muñeca queda sobre el codo (`empuja`). En flexiones y fondos, el codo no pasa del ángulo recto.
- En bisagra y peso muerto, las rodillas apenas se doblan y la carga va pegada a las piernas.
- En puente y hip thrust, arriba quedan en línea hombros, cadera y rodillas, con las espinillas verticales.
- En cada vídeo se marcan en color los músculos que trabajan: el principal más fuerte.

Para grabarlos todos se pueden lanzar varias tandas a la vez, cada una con sus identificadores. No más de tres: con cuatro, la gráfica se quedó sin memoria y una tanda se cortó.
