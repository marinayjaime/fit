import type { Receta } from '../dominio/tipos.ts'
import { AVENA_SG, l, PAN_SG, receta, s } from './crear-receta.ts'

const NUECES_PIPAS = s('nueces', 'pipas-calabaza', 0.75)

export const DESAYUNOS: Receta[] = [
  receta({
    id: 'gachas-manzana-nueces', nombre: 'Gachas de avena con manzana y nueces', tipos: ['desayuno'],
    minutosActivos: 10, minutosTotales: 10, coste: 1, diasConserva: 1,
    ingredientes: [l('avena', 100), l('leche', 400), l('manzana', 300, 'en dados'), l('nueces', 40, 'troceadas'), l('canela', 2)],
    pasos: [
      'Pon la avena, la leche, la canela y la mitad de la manzana en un cazo.',
      'Cuece a fuego medio-bajo de 5 a 7 minutos, removiendo, hasta que espese.',
      'Reparte en dos cuencos y termina con el resto de la manzana y las nueces.',
    ],
    sustituciones: [AVENA_SG, s('leche', 'bebida-avena', 1), s('leche', 'bebida-avena-sin-gluten', 1), s('leche', 'bebida-soja', 1), NUECES_PIPAS],
    aprovechamiento: 'Si sobra, guárdala en la nevera y recaliéntala al día siguiente con un chorrito de leche.',
  }),
  receta({
    id: 'tostada-tomate-naranja', nombre: 'Tostada con tomate y aceite, y naranja', tipos: ['desayuno'],
    minutosActivos: 8, minutosTotales: 8, coste: 1, diasConserva: 0,
    ingredientes: [l('pan-integral', 120, 'en rebanadas'), l('tomate', 200), l('aceite-oliva', 20), l('naranja', 400)],
    pasos: [
      'Tuesta el pan.',
      'Ralla el tomate y descarta la piel.',
      'Reparte el tomate sobre el pan y aliña con el aceite.',
      'Pela la naranja, córtala en gajos y sírvela al lado.',
    ],
    sustituciones: [PAN_SG],
  }),
  receta({
    id: 'yogur-kiwi-avena', nombre: 'Yogur natural con kiwi, avena y nueces', tipos: ['desayuno'],
    minutosActivos: 5, minutosTotales: 5, coste: 1, diasConserva: 0,
    ingredientes: [l('yogur-natural', 250), l('kiwi', 300, 'en dados'), l('avena', 80), l('nueces', 40)],
    pasos: ['Pela y corta el kiwi.', 'Reparte el yogur en dos cuencos y añade la avena.', 'Termina con el kiwi y las nueces troceadas.'],
    sustituciones: [AVENA_SG, s('yogur-natural', 'yogur-soja', 1), NUECES_PIPAS],
  }),
  receta({
    id: 'tostada-huevo-espinacas', nombre: 'Tostada de huevo y espinacas, y mandarinas', tipos: ['desayuno'],
    minutosActivos: 10, minutosTotales: 10, coste: 1, diasConserva: 0,
    ingredientes: [l('pan-integral', 120), l('huevos', 2), l('espinacas', 100), l('aceite-oliva', 10), l('mandarina', 300)],
    pasos: [
      'Saltea las espinacas con la mitad del aceite 2 minutos y resérvalas. Tuesta el pan.',
      'Cuaja los huevos en la misma sartén con el resto del aceite, hasta que la clara y la yema estén hechas.',
      'Monta las tostadas con las espinacas y el huevo.',
      'Sirve las mandarinas al lado.',
    ],
    sustituciones: [PAN_SG, s('huevos', 'tofu', 60, 'Desmenuza el tofu y saltéalo 4 minutos.'), s('huevos', 'queso-fresco', 60)],
  }),
  receta({
    id: 'tostada-queso-pera', nombre: 'Tostada de queso fresco con pera y canela', tipos: ['desayuno'],
    minutosActivos: 5, minutosTotales: 5, coste: 1, diasConserva: 0,
    ingredientes: [l('pan-integral', 120), l('queso-fresco', 170), l('pera', 320, 'en láminas'), l('canela', 1)],
    pasos: ['Tuesta el pan.', 'Reparte el queso fresco en lonchas o chafado.', 'Coloca encima parte de la pera con la canela y sirve el resto al lado.'],
    sustituciones: [PAN_SG, s('queso-fresco', 'hummus', 0.5), s('queso-fresco', 'crema-cacahuete', 0.24)],
  }),
  receta({
    id: 'avena-reposada-frutos-rojos', nombre: 'Avena reposada con frutos rojos', tipos: ['desayuno'],
    minutosActivos: 5, minutosTotales: 365, coste: 2, diasConserva: 2,
    ingredientes: [l('avena', 100), l('bebida-soja', 300), l('frutos-rojos', 240), l('pipas-calabaza', 20)],
    pasos: [
      'La noche anterior, hierve los frutos rojos congelados 1 minuto y deja que se templen.',
      'Mezcla la avena con la bebida de soja en dos tarros y reparte la fruta encima.',
      'Tapa y deja reposar en la nevera al menos 6 horas.',
      'Remueve y añade las pipas al servir.',
    ],
    sustituciones: [AVENA_SG, s('bebida-soja', 'bebida-avena', 1), s('bebida-soja', 'bebida-avena-sin-gluten', 1), s('bebida-soja', 'leche', 1)],
    aprovechamiento: 'Aguanta 2 días en la nevera en tarros cerrados: puedes dejar dos desayunos hechos.',
  }),
  receta({
    id: 'tostada-aguacate-tomate', nombre: 'Tostada de aguacate y tomate, y naranja', tipos: ['desayuno'],
    minutosActivos: 8, minutosTotales: 8, coste: 2, diasConserva: 0,
    ingredientes: [l('pan-integral', 120), l('aguacate', 1), l('tomate', 150, 'en rodajas'), l('limon', 0.5), l('naranja', 400)],
    pasos: ['Tuesta el pan.', 'Chafa el aguacate con unas gotas de limón.', 'Reparte el aguacate y el tomate sobre el pan.', 'Sirve la naranja en gajos al lado.'],
    sustituciones: [PAN_SG],
  }),
  receta({
    id: 'tortitas-avena-platano', nombre: 'Tortitas de avena y plátano con frutos rojos', tipos: ['desayuno'],
    minutosActivos: 15, minutosTotales: 18, coste: 1, diasConserva: 1,
    ingredientes: [l('avena', 100), l('huevos', 2), l('platano', 240), l('leche', 100), l('frutos-rojos', 150), l('aceite-oliva', 5)],
    pasos: [
      'Tritura la avena, los huevos, el plátano pelado y la leche. Deja reposar 3 minutos.',
      'Hierve los frutos rojos en un cazo 1 minuto, para que suelten jugo.',
      'Engrasa una sartén antiadherente y cuaja porciones pequeñas, unos 2 minutos por lado, hasta que no quede masa líquida.',
      'Sirve las tortitas con los frutos rojos.',
    ],
    sustituciones: [AVENA_SG, s('leche', 'bebida-avena', 1), s('leche', 'bebida-avena-sin-gluten', 1), s('leche', 'bebida-soja', 1)],
  }),
  receta({
    id: 'tostada-cacahuete-platano', nombre: 'Tostada de crema de cacahuete y plátano', tipos: ['desayuno'],
    minutosActivos: 5, minutosTotales: 5, coste: 1, diasConserva: 0,
    ingredientes: [l('pan-integral', 120), l('crema-cacahuete', 40), l('platano', 260, 'en rodajas'), l('canela', 1)],
    pasos: ['Tuesta el pan.', 'Unta la crema de cacahuete.', 'Reparte el plátano por encima y espolvorea la canela.'],
    sustituciones: [PAN_SG, s('crema-cacahuete', 'queso-fresco', 3)],
  }),
  receta({
    id: 'cuenco-fruta-almendras', nombre: 'Cuenco de fruta, yogur de soja y almendras', tipos: ['desayuno'],
    minutosActivos: 8, minutosTotales: 8, coste: 2, diasConserva: 0,
    ingredientes: [l('yogur-soja', 250), l('manzana', 200), l('naranja', 250), l('kiwi', 150), l('almendras', 40)],
    pasos: ['Lava, pela y trocea la fruta.', 'Reparte el yogur en dos cuencos y añade la fruta.', 'Trocea las almendras y ponlas por encima.'],
    sustituciones: [s('yogur-soja', 'yogur-natural', 1), s('almendras', 'pipas-calabaza', 0.75)],
  }),
  receta({
    id: 'tostada-hummus-pepino', nombre: 'Tostada de hummus y pepino, y mandarinas', tipos: ['desayuno'],
    minutosActivos: 6, minutosTotales: 6, coste: 1, diasConserva: 0,
    ingredientes: [l('pan-integral', 120), l('hummus', 80), l('pepino', 150, 'en láminas'), l('mandarina', 300)],
    pasos: ['Tuesta el pan.', 'Unta el hummus y cubre con láminas de pepino.', 'Sirve las mandarinas al lado.'],
    sustituciones: [PAN_SG, s('hummus', 'queso-fresco', 1.5)],
  }),
]
