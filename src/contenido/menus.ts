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
      dia('gachas-manzana-nueces', 'guiso-pollo-patata', 'merluza-brocoli-patata'),
      dia('tostada-tomate-naranja', 'pasta-atun-calabacin', 'crema-calabacin-huevo'),
      dia('yogur-kiwi-avena', sobras('guiso-pollo-patata', 0), 'coliflor-asada-yogur'),
      dia('tostada-queso-pera', 'pisto-arroz', 'salmon-naranja-verduras'),
      dia('cuenco-fruta-almendras', 'pollo-lombarda-manzana', 'sopa-verduras-arroz'),
      dia('tortitas-avena-platano', sobras('pisto-arroz', 3), 'tostada-sardinas-ensalada'),
      dia('tostada-aguacate-tomate', 'bacalao-tomate', 'crema-calabaza-queso'),
    ],
  },
  {
    id: 'base-2',
    nombre: 'Semana 2 · Entre fiestas',
    descripcion: 'Para la semana del 28 de diciembre: una cena de fin de año ligera de preparar y una boloñesa que sirve para dos días.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'pasta-bolonesa-pavo', 'tortilla-espinacas-ensalada'),
      dia('tostada-cacahuete-platano', 'cuscus-verduras-almendras', 'salmon-brocoli-boniato'),
      dia('yogur-kiwi-avena', sobras('pasta-bolonesa-pavo', 0), 'tostada-sardinas-ensalada'),
      dia('tostada-tomate-naranja', 'merluza-horno-patata', 'crema-calabaza-gambas'),
      dia('tostada-queso-pera', 'arroz-setas-almendras', 'ensalada-patata-atun'),
      dia('gachas-manzana-nueces', 'pollo-limon-brocoli', 'crema-calabacin-huevo'),
      dia('cuenco-fruta-almendras', 'quinoa-verduras-queso', sobras('arroz-setas-almendras', 4)),
    ],
  },
  {
    id: 'base-3',
    nombre: 'Semana 3 · Vuelta a la rutina',
    descripcion: 'Para la semana del 4 de enero: pisto al empezar, un arroz para el día 6 y un guiso para el fin de semana.',
    dias: [
      dia('tostada-tomate-naranja', 'pisto-arroz', 'tostada-sardinas-ensalada'),
      dia('gachas-manzana-nueces', 'pasta-atun-calabacin', 'crema-calabacin-huevo'),
      dia('tortitas-avena-platano', 'arroz-gambas-calabacin', sobras('pisto-arroz', 0)),
      dia('cuenco-fruta-almendras', 'pavo-boniato-calabacin', 'coliflor-asada-yogur'),
      dia('tostada-aguacate-tomate', 'guiso-pollo-patata', 'merluza-brocoli-patata'),
      dia('yogur-kiwi-avena', 'quinoa-verduras-queso', 'crema-calabaza-queso'),
      dia('tostada-queso-pera', sobras('guiso-pollo-patata', 4), 'revuelto-champinones'),
    ],
  },
  {
    id: 'base-4',
    nombre: 'Semana 4 · Más variedad',
    descripcion: 'Para la semana del 11 de enero: dos lotes que ahorran cocina y más recetas rápidas entre semana.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'pasta-berenjena-queso', 'salmon-brocoli-boniato'),
      dia('yogur-kiwi-avena', 'ensalada-arroz-atun', 'tortilla-espinacas-ensalada'),
      dia('tostada-queso-pepino', sobras('pasta-berenjena-queso', 0), 'salteado-gambas-brocoli'),
      dia('tostada-cacahuete-platano', 'cuscus-verduras-almendras', 'pavo-calabacin-tomate'),
      dia('tostada-tomate-naranja', 'bacalao-tomate', 'crema-calabaza-queso'),
      dia('gachas-manzana-nueces', 'cerdo-pimientos-patata', 'berenjenas-pavo'),
      dia('tostada-huevo-espinacas', 'ensalada-quinoa-aguacate', sobras('crema-calabaza-queso', 4, 'cena')),
    ],
  },
]
