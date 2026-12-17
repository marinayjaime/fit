# Fuentes y licencias

## Contenido de salud

Consultadas el 16-12-2026. Se usan como orientación general; no son una prescripción.

| Fuente | Qué se ha usado | Alcance de la consulta |
| --- | --- | --- |
| [OMS, actividad física](https://www.who.int/initiatives/behealthy/physical-activity/) | Al menos 150 min semanales de actividad moderada o 75 de vigorosa, y fuerza 2 o más días | Página leída |
| [AESAN, recomendaciones dietéticas](https://aesan.gob.es/nutricion/recomendaciones-dieteticas) | Frecuencias para equilibrar los cuatro menús: al menos 3 raciones de hortalizas y 2-3 de fruta al día; pescado al menos 3 veces por semana, huevos como máximo 4, carne como máximo 3 | Guía en PDF de diciembre de 2022, leída |
| [Ramírez-Campillo et al., *Human Movement* 2022;23(3):1-14](https://doi.org/10.5114/hm.2022.110373) | Entrenar una zona no reduce su grasa de forma localizada: 13 estudios, 1158 participantes, efecto −0,03 (IC 95 %: −0,10 a 0,05) | Solo el resumen |
| [Reglamento (UE) 1169/2011, anexo II](https://www.boe.es/buscar/doc.php?id=DOUE-L-2011-82311) | La avena figura entre los cereales que contienen gluten | Anexo II, leído |
| [Reglamento (UE) 828/2014](https://www.legislation.gov.uk/eur/2014/828/data.htm) | La avena «sin gluten» debe evitar la contaminación y no pasar de 20 mg/kg. No todas las personas con intolerancia la toleran igual | Considerandos y anexo, leídos en inglés |

**Diferencia consciente:** AESAN recomienda legumbre al menos 4 veces por semana. FIT no la sigue: quienes usan la app han pedido un menú sin legumbres. La proteína viene de pescado, huevo, carne, lácteos, quinoa y frutos secos.

**Límite conocido:** las frecuencias de AESAN se comprueban en los cuatro menús base. Una propuesta personal puede apartarse de ellas, porque mandan las restricciones, el tiempo, el presupuesto y las comidas que cada persona planifica.

## Técnica de los ejercicios

Las páginas consultadas por movimiento están en [INVENTARIO_VISUAL.md](INVENTARIO_VISUAL.md). De 38 movimientos, 22 se contrastaron con una referencia y 16 no tienen una abierta. Ningún profesional ha validado las fichas.

## Recetas

Son originales de este proyecto. Los alérgenos siguen las 14 categorías del Reglamento (UE) 1169/2011. En la lista de la compra, cada ingrediente enlaza a un producto de Mercadona (`src/contenido/mercadona.ts`). Son fichas públicas de su tienda, localizadas en su mapa web el 17-12-2026; en la app llevan un nombre corto y el completo está en la ficha. Su `robots.txt` no permite consultar la API de forma automática, así que la app no la usa: no hay precios ni existencias. Las fotos son suyas, no se copian en el proyecto y se cargan desde su servidor al abrir la compra, sin enviar de qué página vienen; sin conexión sale un dibujo propio. El proyecto no tiene relación con Mercadona.

## Información nutricional de la compra

Está en `src/contenido/nutricion.ts`, por 100 g o 100 ml, con el origen de cada dato. Consultada el 17-12-2026. La ficha de cada producto enlaza a su fuente.

| Fuente | Qué se ha usado | Licencia |
| --- | --- | --- |
| [Open Food Facts](https://es.openfoodfacts.org/) | La etiqueta de los productos envasados, por su código de barras. La base se hace entre muchas personas y puede tener errores o ir por detrás de la etiqueta | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/); los contenidos, DbCL |
| [FoodData Central, USDA](https://fdc.nal.usda.gov/) (SR Legacy, 2018) | El valor medio de fruta, verdura, carne, pescado y lo que no tenía etiqueta en la otra base. No es el del producto concreto, y la ficha lo dice. A los hidratos se les resta la fibra, como en las etiquetas europeas | Dominio público |

Se descartaron las etiquetas cuyas calorías no cuadraban con sus nutrientes; una prueba lo comprueba. El pan de hamburguesa y la pasta sin gluten no tienen una fuente fiable, y su ficha lo dice en vez de dar una cifra. La etiqueta del envase manda siempre.

## Imágenes, iconos y sonido

| Recurso | Autoría | Licencia |
| --- | --- | --- |
| 38 vídeos y 76 fotos de ejercicios | Animados y grabados con Blender por `scripts/videos/` | Propios del proyecto |
| Ingredientes de la compra | Aguacate, ajo, cebolla, gambas, kiwi, limón, lombarda, plátano y tomate cherry, modelados en `scripts/videos/alimentos.py`. El resto ya estaba en `public/volumen/` | Propios del proyecto |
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
