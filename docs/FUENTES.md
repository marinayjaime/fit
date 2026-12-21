# Fuentes y licencias

## Contenido de salud

Consultadas el 16-12-2026. Se usan como orientación general; no son una prescripción. Las fuentes de alimentación se retiraron con esa parte de la app, el 20-12-2026.

| Fuente | Qué se ha usado | Alcance de la consulta |
| --- | --- | --- |
| [OMS, actividad física](https://www.who.int/initiatives/behealthy/physical-activity/) | Al menos 150 min semanales de actividad moderada o 75 de vigorosa, y fuerza 2 o más días | Página leída |
| [Ramírez-Campillo et al., *Human Movement* 2022;23(3):1-14](https://doi.org/10.5114/hm.2022.110373) | Entrenar una zona no reduce su grasa de forma localizada: 13 estudios, 1158 participantes, efecto −0,03 (IC 95 %: −0,10 a 0,05) | Solo el resumen |

## Rutina de entrenamiento

La rutina de tres días (tren inferior, tren superior y cuerpo completo) la preparó un entrenador personal para Jaime, que la aportó al proyecto el 21-12-2026. La app la reproduce con sus ejercicios, series y repeticiones.

Son criterio de este proyecto, sin validar por un profesional: la variante suave de Marina, los cambios según el objetivo y la experiencia, los pesos de partida y los recortes cuando falta tiempo. Están descritos en [COMO_FUNCIONA.md](COMO_FUNCIONA.md).

## Técnica de los ejercicios

Las páginas consultadas por movimiento están en [INVENTARIO_VISUAL.md](INVENTARIO_VISUAL.md). De 53 movimientos, 22 se contrastaron con una referencia y 31 no tienen una abierta: entre ellos, los 15 que se añadieron con la rutina. Ningún profesional ha validado las fichas.

## Imágenes, iconos y sonido

| Recurso | Autoría | Licencia |
| --- | --- | --- |
| 53 vídeos y 106 fotos de ejercicios | Animados y grabados con Blender por `scripts/videos/` | Propios del proyecto |
| Icono de la app | Imagen aportada por el hogar, `diseno/iconos-fit/` | Del hogar |
| Iconos de la interfaz | Propios (`src/ui/base.tsx`) | Propios del proyecto |
| Aviso sonoro | Tono generado por el navegador | Sin archivo |

Todo se sirve desde la propia app: no hay vídeos, fotos ni enlaces multimedia externos.

## Tipografías

Se sirven desde la propia app, sin peticiones a terceros.

| Tipografía | Paquete | Licencia |
| --- | --- | --- |
| Atkinson Hyperlegible Next | `@fontsource-variable/atkinson-hyperlegible-next` | SIL OFL 1.1 |
| Sofia Sans Condensed | `@fontsource-variable/sofia-sans-condensed` | SIL OFL 1.1 |

## Código que llega al navegador

React y React Router, con licencia MIT. El detalle está en `package-lock.json`.

El código propio no tiene licencia abierta. Si el repositorio es público, otras personas pueden verlo, pero no hay permiso para reutilizarlo.
