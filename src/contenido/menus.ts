import type { HuecoBase, MenuBase, TipoComida } from '../dominio/tipos.ts'

const h = (receta: string): HuecoBase => ({ receta })
const dia = (desayuno: string, comida: string | HuecoBase, cena: string | HuecoBase): Record<TipoComida, HuecoBase> => ({
  desayuno: h(desayuno),
  comida: typeof comida === 'string' ? h(comida) : comida,
  cena: typeof cena === 'string' ? h(cena) : cena,
})

/**
 * Semanas base editables, de lunes a domingo. Una ración por persona en cada hueco.
 * Ningún plato se repite dentro de la semana, tampoco los desayunos. Cada semana lleva al menos 5 platos de pescado,
 * como mucho 3 de carne (uno de carne roja) y 4 huevos, y verdura en todas las comidas y cenas.
 */
export const MENUS_BASE: MenuBase[] = [
  {
    id: 'base-1',
    nombre: 'Semana 1 · Arranque sencillo',
    descripcion: 'Pensada para la semana del 21 de diciembre: platos conocidos y dos comidas festivas fáciles de mover o marcar fuera.',
    dias: [
      dia('gachas-manzana-nueces', 'guiso-pollo-patata', 'merluza-brocoli-patata'),
      dia('tostada-tomate-naranja', 'pasta-atun-calabacin', 'crema-calabacin-huevo'),
      dia('yogur-kiwi-avena', 'pisto-arroz', 'tostada-sardinas-ensalada'),
      dia('tostada-queso-pera', 'pasta-berenjena-queso', 'salmon-naranja-verduras'),
      dia('cuenco-fruta-almendras', 'pollo-lombarda-manzana', 'crema-calabaza-queso'),
      dia('tortitas-avena-platano', 'ensalada-arroz-atun', 'hamburguesa-ensalada'),
      dia('tostada-aguacate-tomate', 'bacalao-tomate', 'tortilla-patata-ensalada'),
    ],
  },
  {
    id: 'base-2',
    nombre: 'Semana 2 · Entre fiestas',
    descripcion: 'Para la semana del 28 de diciembre: lubina al horno para fin de año y platos rápidos el resto de los días.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'pasta-bolonesa-pavo', 'tortilla-espinacas-ensalada'),
      dia('tostada-cacahuete-platano', 'cuscus-verduras-almendras', 'salmon-brocoli-boniato'),
      dia('tostada-huevo-espinacas', 'ensalada-patata-atun', 'crema-calabaza-queso'),
      dia('tostada-tomate-naranja', 'pisto-arroz', 'merluza-horno-patata'),
      dia('gachas-manzana-nueces', 'pollo-lombarda-manzana', 'sopa-verduras-arroz'),
      dia('tostada-queso-pepino', 'bacalao-tomate', 'tacos-pollo-aguacate'),
      dia('cuenco-fruta-almendras', 'pasta-berenjena-queso', 'wraps-atun'),
    ],
  },
  {
    id: 'base-3',
    nombre: 'Semana 3 · Vuelta a la rutina',
    descripcion: 'Para la semana del 4 de enero: pisto al empezar, un arroz para el día 6 y pescado casi a diario.',
    dias: [
      dia('tostada-tomate-naranja', 'pisto-arroz', 'tostada-sardinas-ensalada'),
      dia('gachas-manzana-nueces', 'pasta-atun-calabacin', 'tacos-pollo-aguacate'),
      dia('tortitas-avena-platano', 'arroz-pollo-verduras', 'crema-calabacin-huevo'),
      dia('cuenco-fruta-almendras', 'pavo-boniato-calabacin', 'merluza-brocoli-patata'),
      dia('tostada-aguacate-tomate', 'bacalao-tomate', 'crema-calabaza-queso'),
      dia('yogur-kiwi-avena', 'ensalada-arroz-atun', 'revuelto-champinones'),
      dia('tostada-queso-pera', 'pasta-tomate-verduras', 'salmon-brocoli-boniato'),
    ],
  },
  {
    id: 'base-4',
    nombre: 'Semana 4 · Más variedad',
    descripcion: 'Para la semana del 11 de enero: wraps, hamburguesa y recetas rápidas entre semana.',
    dias: [
      dia('avena-reposada-frutos-rojos', 'cerdo-pimientos-patata', 'wraps-atun'),
      dia('tostada-huevo-espinacas', 'salmon-quinoa', 'ensalada-pollo-aguacate'),
      dia('tostada-cacahuete-platano', 'cuscus-verduras-almendras', 'tortilla-patata-ensalada'),
      dia('tostada-queso-pepino', 'pollo-limon-brocoli', 'tostada-sardinas-ensalada'),
      dia('gachas-manzana-nueces', 'pasta-berenjena-queso', 'merluza-brocoli-patata'),
      dia('cuenco-fruta-almendras', 'ensalada-patata-atun', 'crema-verduras-picatostes'),
      dia('tostada-tomate-naranja', 'pisto-arroz', 'crema-calabacin-huevo'),
    ],
  },
]
