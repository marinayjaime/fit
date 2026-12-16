import type { DiaSemana, HuecoBase, MenuBase, TipoComida } from '../dominio/tipos.ts'

const h = (receta: string): HuecoBase => ({ receta })
const sobras = (receta: string, dia: DiaSemana, tipo: TipoComida = 'comida'): HuecoBase => ({ receta, sobrasDe: { dia, tipo } })
const dia = (desayuno: string, comida: string | HuecoBase, cena: string | HuecoBase): Record<TipoComida, HuecoBase> => ({
  desayuno: h(desayuno),
  comida: typeof comida === 'string' ? h(comida) : comida,
  cena: typeof cena === 'string' ? h(cena) : cena,
})

/** Semanas base editables, de lunes a domingo. Una ración por persona en cada hueco. */
export const MENUS_BASE: MenuBase[] = [
  {
    id: 'base-1',
    nombre: 'Semana 1 · Arranque sencillo',
    descripcion: 'Pensada para la semana del 21 de diciembre: platos conocidos y dos comidas festivas fáciles de mover o marcar fuera.',
    dias: [
      dia('gachas-manzana-nueces', 'lentejas-verduras', 'merluza-judias-verdes'),
      dia('tostada-tomate-naranja', 'arroz-pollo-verduras', 'crema-calabacin-huevo'),
      dia('yogur-kiwi-avena', sobras('lentejas-verduras', 0), 'salteado-tofu-champinones'),
      dia('tostada-queso-pera', 'pasta-atun-calabacin', 'salmon-naranja-verduras'),
      dia('cuenco-fruta-almendras', 'pollo-lombarda-manzana', 'sopa-verduras-garbanzos'),
      dia('tortitas-avena-platano', 'garbanzos-espinacas', 'revuelto-champinones'),
      dia('tostada-aguacate-tomate', 'bacalao-tomate', sobras('garbanzos-espinacas', 5)),
    ],
  },
  {
    id: 'base-2',
    nombre: 'Semana 2 · Entre fiestas',
    descripcion: 'Para la semana del 28 de diciembre: una cena de fin de año ligera de preparar y un guiso que sirve para dos días.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'curry-garbanzos-coliflor', 'tortilla-espinacas-ensalada'),
      dia('tostada-cacahuete-platano', sobras('curry-garbanzos-coliflor', 0), 'salmon-brocoli-boniato'),
      dia('yogur-kiwi-avena', 'pollo-limon-brocoli', 'tacos-alubias-aguacate'),
      dia('tostada-tomate-naranja', 'ensalada-lentejas-manzana', 'crema-calabaza-gambas'),
      dia('tostada-queso-pera', 'garbanzos-setas-almendras', 'ensalada-patata-atun'),
      dia('gachas-manzana-nueces', 'merluza-horno-patata', sobras('garbanzos-setas-almendras', 4)),
      dia('tostada-huevo-espinacas', 'pasta-bolonesa-lentejas', 'pavo-calabacin-tomate'),
    ],
  },
  {
    id: 'base-3',
    nombre: 'Semana 3 · Vuelta a la rutina',
    descripcion: 'Para la semana del 4 de enero: cuchara a principio y a final de semana, y un arroz para el día 6.',
    dias: [
      dia('tostada-tomate-naranja', 'alubias-calabaza', 'tostada-sardinas-ensalada'),
      dia('gachas-manzana-nueces', 'pasta-atun-calabacin', sobras('alubias-calabaza', 0)),
      dia('tortitas-avena-platano', 'arroz-gambas-guisantes', 'crema-calabacin-huevo'),
      dia('cuenco-fruta-almendras', 'pavo-boniato-calabacin', 'berenjenas-lentejas'),
      dia('tostada-aguacate-tomate', 'quinoa-verduras-queso', 'merluza-judias-verdes'),
      dia('yogur-kiwi-avena', 'lentejas-verduras', 'ensalada-pollo-aguacate'),
      dia('tostada-queso-pera', sobras('lentejas-verduras', 5), 'revuelto-champinones'),
    ],
  },
  {
    id: 'base-4',
    nombre: 'Semana 4 · Más variedad',
    descripcion: 'Para la semana del 11 de enero: dos lotes que ahorran cocina y más recetas rápidas entre semana.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'pasta-bolonesa-lentejas', 'salmon-brocoli-boniato'),
      dia('yogur-kiwi-avena', sobras('pasta-bolonesa-lentejas', 0), 'tortilla-espinacas-ensalada'),
      dia('tostada-hummus-pepino', 'arroz-integral-tofu', 'salteado-gambas-brocoli'),
      dia('tostada-cacahuete-platano', 'ensalada-garbanzos-queso', 'pavo-calabacin-tomate'),
      dia('tostada-tomate-naranja', 'bacalao-tomate', 'crema-calabaza-garbanzos'),
      dia('gachas-manzana-nueces', 'cerdo-pimientos-patata', sobras('crema-calabaza-garbanzos', 4, 'cena')),
      dia('tostada-huevo-espinacas', 'cuscus-garbanzos-almendras', 'coliflor-asada-hummus'),
    ],
  },
]
