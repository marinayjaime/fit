# Fuentes y licencias

## Contenido de salud

Consultadas el 16-12-2026; las tres últimas de alimentación, el 18-12-2026, para rehacer los menús. Se usan como orientación general; no son una prescripción.

| Fuente | Qué se ha usado | Alcance de la consulta |
| --- | --- | --- |
| [OMS, actividad física](https://www.who.int/initiatives/behealthy/physical-activity/) | Al menos 150 min semanales de actividad moderada o 75 de vigorosa, y fuerza 2 o más días | Página leída |
| [AESAN, recomendaciones dietéticas](https://aesan.gob.es/nutricion/recomendaciones-dieteticas) | Frecuencias para equilibrar los cuatro menús: al menos 3 raciones de hortalizas y 2-3 de fruta al día; pescado al menos 3 veces por semana, huevos como máximo 4, carne como máximo 3 | Guía en PDF de diciembre de 2022, leída |
| [Harvard T.H. Chan, El Plato para Comer Saludable](https://nutritionsource.hsph.harvard.edu/healthy-eating-plate/translations/spanish/) | El reparto de cada comida y cena: la mitad verdura y fruta, un cuarto cereal (mejor integral) y un cuarto proteína; la patata no cuenta como verdura; poca carne roja y ninguna procesada | Página leída |
| [Fundación Dieta Mediterránea](https://dietamediterranea.com/nutricion-saludable-ejercicio-fisico/) | Aceite de oliva para cocinar, fruta a diario, pescado azul una o dos veces por semana, 3-4 huevos y cereales integrales | Página leída |
| [OMS, alimentación sana](https://www.who.int/es/news-room/fact-sheets/detail/healthy-diet) | Al menos 400 g de fruta y verdura al día, poca sal y pocos azúcares añadidos | Nota descriptiva leída |
| [Ramírez-Campillo et al., *Human Movement* 2022;23(3):1-14](https://doi.org/10.5114/hm.2022.110373) | Entrenar una zona no reduce su grasa de forma localizada: 13 estudios, 1158 participantes, efecto −0,03 (IC 95 %: −0,10 a 0,05) | Solo el resumen |
| [Reglamento (UE) 1169/2011, anexo II](https://www.boe.es/buscar/doc.php?id=DOUE-L-2011-82311) | La avena figura entre los cereales que contienen gluten | Anexo II, leído |
| [Reglamento (UE) 828/2014](https://www.legislation.gov.uk/eur/2014/828/data.htm) | La avena «sin gluten» debe evitar la contaminación y no pasar de 20 mg/kg. No todas las personas con intolerancia la toleran igual | Considerandos y anexo, leídos en inglés |

**Diferencia consciente:** AESAN recomienda legumbre al menos 4 veces por semana. FIT no la sigue: quienes usan la app han pedido un menú sin legumbres. La proteína viene de pescado, huevo, carne, lácteos y frutos secos.

**Lo que no se come en casa (18-12-2026):** boniato, quinoa, espinacas, pepino, gambas, kiwi, champiñones y verduras asadas. La merluza se cambió por lubina. Las recetas que los llevaban se adaptaron o se retiraron, y una prueba comprueba que no vuelven. En los cuatro menús ningún plato se repite dentro de la semana.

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

### Fotos de los platos

44 recetas llevan una foto real, buscada el 18-12-2026 en Wikimedia Commons (y en Openverse, que solo admite unas pocas búsquedas al día sin registro). Solo se aceptaron licencias que permiten usar y adaptar la imagen citando a su autor: CC0, dominio público, CC BY y CC BY-SA. Cada foto se miró antes de usarla: es del mismo tipo de plato, sin personas ni marcas y sin los alimentos que en casa no se comen. No siempre coincide con la receta al detalle: puede faltar la guarnición o cambiar un ingrediente. Los platos sin una foto fiel conservan su dibujo.

Todas están recortadas a 4:3 y reducidas a 640 × 480 px (`public/platos/`). Las adaptaciones de fotos CC BY-SA se comparten con su misma licencia. En la app, la receta muestra el autor, la licencia y el enlace a la foto original (`src/contenido/fotos.ts`).

| Receta | Autor y foto original | Licencia | Origen |
| --- | --- | --- | --- |
| `arroz-pollo-verduras` | [Kobako](https://commons.wikimedia.org/wiki/File:Arroz-con-Pollo.jpg) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | Wikimedia Commons |
| `avena-reposada-frutos-rojos` | [Markus Kuhn](https://commons.wikimedia.org/wiki/File:Fresh-muesli.jpg) | [Dominio público](https://creativecommons.org/publicdomain/mark/1.0/) | Wikimedia Commons |
| `bacalao-tomate` | [Tamorlan](https://commons.wikimedia.org/wiki/File:Bacalao_en_salsa_de_Tomate.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Wikimedia Commons |
| `berenjenas-pavo` | [Roger Ferrer Ibáñez](https://commons.wikimedia.org/wiki/File:Alberg%C3%ADnies_farcides_estil_%22papoutsaki%22.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Wikimedia Commons |
| `cerdo-pimientos-patata` | [Juan Emilio Prades Bel](https://commons.wikimedia.org/wiki/File:Lomo_de_cerdo_a_la_brasa.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `crema-calabacin-huevo` | [Krista](https://commons.wikimedia.org/wiki/File:Crema_de_calabac%C3%ADn_-_Krista.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons |
| `crema-calabaza-queso` | [Cala cala_maffia](https://commons.wikimedia.org/wiki/File:Autumn_Soup_%28Unsplash%29.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `crema-verduras-picatostes` | [Juan Emilio Prades Bel](https://commons.wikimedia.org/wiki/File:Crema_de_calabac%C3%ADn_con_tropezones.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `cuenco-fruta-almendras` | [Annabelle.Joseph](https://commons.wikimedia.org/wiki/File:Mid-day_snack.JPG) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `cuscus-verduras-almendras` | [Luca Nebuloni](https://commons.wikimedia.org/wiki/File:Couscous_with_vegetables_%286177185023%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons (importada de Flickr) |
| `ensalada-arroz-atun` | [Horacio Cambeiro](https://commons.wikimedia.org/wiki/File:Ensalada_regional_fr%C3%ADa_de_arroz.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Wikimedia Commons |
| `ensalada-patata-atun` | [Juan Emilio Prades Bel](https://commons.wikimedia.org/wiki/File:Ensalada_campera,_gastronom%C3%ADa_de_Espa%C3%B1a.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Wikimedia Commons |
| `ensalada-pollo-aguacate` | [Jacob Sunol](https://commons.wikimedia.org/wiki/File:Amanida_amb_pollastre_-_1_%284038529600%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons |
| `gachas-manzana-nueces` | [Shisma](https://commons.wikimedia.org/wiki/File:Apple_cinnamon_oatmeal_3.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Wikimedia Commons |
| `guiso-pollo-patata` | [MiguelAlanCS](https://commons.wikimedia.org/wiki/File:Estofado_de_pollo.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `hamburguesa-ensalada` | [Jubair1985](https://commons.wikimedia.org/wiki/File:Burger_c_minor_cafe.png) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `merluza-brocoli-patata` | [Kritzolina](https://commons.wikimedia.org/wiki/File:Food_in_Barcelona_05.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `merluza-horno-patata` | [Acabashi](https://commons.wikimedia.org/wiki/File:Pan_seared_sea_bass_at_the_White_Hart_Inn,_Moreton,_Essex,_England.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `pasta-atun-calabacin` | [Luca Nebuloni](https://commons.wikimedia.org/wiki/File:Pasta_with_tuna_%26_vegetables_%285746832862%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons (importada de Flickr) |
| `pasta-berenjena-queso` | [8w9d](https://commons.wikimedia.org/wiki/File:Pasta_alla_Norma_-_Wiki_Loves_Sicilia.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `pasta-bolonesa-pavo` | [Anagoria](https://commons.wikimedia.org/wiki/File:2015-05-24_Bolognesesauce_anagoria.JPG) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Wikimedia Commons |
| `pasta-tomate-verduras` | [Norrin strange](https://commons.wikimedia.org/wiki/File:Espaguetes_con_pisto.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Wikimedia Commons |
| `pavo-boniato-calabacin` | [Gravin mant](https://commons.wikimedia.org/wiki/File:Mexican_picadillo.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `pisto-arroz` | [Raimond Spekking](https://commons.wikimedia.org/wiki/File:Plate_with_Ratatouille_and_Rice-1129.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `pollo-limon-brocoli` | [Делфина](https://commons.wikimedia.org/wiki/File:%D0%9C%D0%B0%D0%BA%D0%B5%D0%B4%D0%BE%D0%BD%D1%81%D0%BA%D0%B8_%D0%BE%D0%B1%D1%80%D0%BE%D0%BA_%D0%BE%D0%B4_%D0%BF%D0%B8%D0%BB%D0%B5%D1%88%D0%BA%D0%B8_%D1%81%D1%82%D0%B5%D0%BA_%D1%81%D0%BE_%D0%B1%D0%B5%D1%88%D0%B0%D0%BC%D0%B5%D0%BB_%D0%BF%D1%80%D0%B5%D0%BB%D0%B8%D0%B2.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `pollo-lombarda-manzana` | [FitTasteTic](https://commons.wikimedia.org/wiki/File:Red_Cabbage_with_Potato_and_Chicken.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Wikimedia Commons (importada de Flickr) |
| `revuelto-champinones` | [やましこ](https://commons.wikimedia.org/wiki/File:Menemen_%2849657982813%29.jpg) | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Wikimedia Commons |
| `salmon-brocoli-boniato` | [Famartin](https://commons.wikimedia.org/wiki/File:2020-02-21_20_20_10_A_serving_of_salmon,_mashed_potatoes_and_broccoli_at_the_Olive_Garden_in_Fair_Lakes,_Fairfax_County,_Virginia.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `salmon-naranja-verduras` | [Daderot](https://commons.wikimedia.org/wiki/File:Grilled_salmon,_potato,_and_salad_-_Auckland,_New_Zealand.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `salmon-quinoa` | [joshmadison](https://commons.wikimedia.org/wiki/File:Apartment_Grilled_Salmon.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons (importada de Flickr) |
| `salteado-pollo-champinones` | [Missvain](https://commons.wikimedia.org/wiki/File:Chicken_fajitas_-_La_Hacienda_-_Sarah_Stierch.jpg) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Wikimedia Commons |
| `sopa-verduras-arroz` | [Tiia Monto](https://commons.wikimedia.org/wiki/File:Vegetable_soup_4.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `tacos-pollo-aguacate` | [Matthew Jording](https://commons.wikimedia.org/wiki/File:De_Guerreros_Taquer%C3%ADa_Pollo_Tacos.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons |
| `tortilla-espinacas-ensalada` | [Juan Emilio Prades Bel](https://commons.wikimedia.org/wiki/File:Tortilla_de_calabac%C3%ADn.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Openverse/Wikimedia Commons |
| `tortilla-patata-ensalada` | [Tamorlan](https://commons.wikimedia.org/wiki/File:Estudio_-_Tortilla_Espa%C3%B1ola.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Wikimedia Commons |
| `tortitas-avena-platano` | [Andy Li](https://commons.wikimedia.org/wiki/File:American_Pancakes_with_banana_and_blueberries_-_Jonny%27s_Goring_Bar_%26_Kitchen_2026-01-29.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `tostada-aguacate-tomate` | [Lablascovegmenu](https://commons.wikimedia.org/wiki/File:Tostadas_con_pasta_de_aguacate_y_tomate_%284562238751%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Wikimedia Commons |
| `tostada-cacahuete-platano` | [Deborah Tjituka](https://commons.wikimedia.org/wiki/File:Healthy_gym_breakfast_meal.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `tostada-huevo-espinacas` | [Kolforn](https://commons.wikimedia.org/wiki/File:-2019-01-13_Fried_egg_with_tomato_fondue_on_wholemeal_toast,_Cromer.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `tostada-queso-pepino` | [OKJaguar](https://commons.wikimedia.org/wiki/File:Toast_with_cheddar_cheese_and_tomato.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) | Wikimedia Commons |
| `tostada-queso-pera` | [USDAgov](https://commons.wikimedia.org/wiki/File:Child_Care_Recipes_%28Team_Nutiriton%29_%2820230123-FNS-UNK-004%29.jpg) | [Dominio público](https://creativecommons.org/publicdomain/mark/1.0/) | Wikimedia Commons |
| `tostada-sardinas-ensalada` | [Tamorlan](https://commons.wikimedia.org/wiki/File:Sardinas_tomate_-_Tapas.jpg) | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0) | Wikimedia Commons |
| `tostada-tomate-naranja` | [Rafax](https://commons.wikimedia.org/wiki/File:Pan_con_tomate_y_aceite.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Wikimedia Commons |
| `yogur-kiwi-avena` | [VirtualSteve](https://commons.wikimedia.org/wiki/File:Muesli.jpg) | [CC BY-SA 2.5](https://creativecommons.org/licenses/by-sa/2.5) | Wikimedia Commons |

## Tipografías

Se sirven desde la propia app, sin peticiones a terceros.

| Tipografía | Paquete | Licencia |
| --- | --- | --- |
| Atkinson Hyperlegible Next | `@fontsource-variable/atkinson-hyperlegible-next` | SIL OFL 1.1 |
| Sofia Sans Condensed | `@fontsource-variable/sofia-sans-condensed` | SIL OFL 1.1 |

## Código que llega al navegador

React y React Router, con licencia MIT. El detalle está en `package-lock.json`.

El código propio no tiene licencia abierta. Si el repositorio es público, otras personas pueden verlo, pero no hay permiso para reutilizarlo.
