import { describe, expect, it } from 'vitest'
import { INGREDIENTES } from '../../src/contenido/ingredientes.ts'
import { FRECUENTES, OTROS, PRODUCTO } from '../../src/contenido/mercadona.ts'
import { ETIQUETA, MEDIA, nutricionDe } from '../../src/contenido/nutricion.ts'

const productos = new Map([...Object.values(PRODUCTO), ...[...FRECUENTES, ...OTROS].flatMap((f) => f.productos)].map((p) => [p.numero, p.nombre]))

describe('Datos nutricionales de la compra', () => {
  it('cada dato es de un producto que se puede comprar, y de una sola fuente', () => {
    const sinFicha = INGREDIENTES.filter((i) => !PRODUCTO[i.id]).map((i) => i.id)
    for (const k of [...Object.keys(ETIQUETA), ...Object.keys(MEDIA)]) expect(productos.has(k) || sinFicha.includes(k), k).toBe(true)
    expect(Object.keys(ETIQUETA).filter((k) => k in MEDIA)).toEqual([])
  })
  it('solo faltan los que no tienen una fuente fiable', () => {
    expect([...productos].filter(([n]) => !nutricionDe(n)).map(([, nombre]) => nombre).sort()).toEqual(['Pan de hamburguesa', 'Pasta sin gluten'])
  })
  it('las calorías cuadran con lo que lleva, y ninguna parte supera a su total', () => {
    // El vinagre, la salsa de soja y la cerveza tienen también ácidos o alcohol, que no salen en la tabla.
    const aparte = new Set(['4940', '17360', '66463'])
    for (const [k, f] of [...Object.entries(ETIQUETA), ...Object.entries(MEDIA)]) {
      const [, kcal, grasas, saturadas, hidratos, azucares, fibra, proteinas, sal] = f
      const margen = Math.max(10, kcal * 0.15), suma = 4 * proteinas + 4 * hidratos + 9 * grasas + 2 * (fibra ?? 0)
      const nombre = `${productos.get(k) ?? k}: energía`
      if (!aparte.has(k)) expect(suma - kcal, nombre).toBeLessThanOrEqual(margen)
      // Si la etiqueta no da la fibra, puede explicar unas pocas calorías de más.
      if (!aparte.has(k)) expect(kcal - suma, nombre).toBeLessThanOrEqual(margen + (fibra === null ? 8 : 0))
      expect(saturadas ?? 0, k).toBeLessThanOrEqual(grasas)
      expect(azucares ?? 0, k).toBeLessThanOrEqual(hidratos)
      expect(grasas + hidratos + (fibra ?? 0) + proteinas + (sal ?? 0), k).toBeLessThanOrEqual(103)
    }
  })
})
