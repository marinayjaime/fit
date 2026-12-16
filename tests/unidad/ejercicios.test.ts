import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { EJERCICIOS, NOMBRE_PATRON, ejercicioPorId } from '../../src/contenido/ejercicios.ts'
import { componerSvg } from '../../src/contenido/figuras/componer.ts'
import { avisosIK } from '../../src/contenido/figuras/maniqui.ts'

const carpeta = fileURLToPath(new URL('../../public/ilustraciones/', import.meta.url))
const leer = (id: string, n: 1 | 2) => readFileSync(`${carpeta}${id}-${n}.svg`, 'utf8')

describe('catálogo de ejercicios', () => {
  it('tiene al menos 18 movimientos con ids y nombres únicos', () => {
    expect(EJERCICIOS.length).toBeGreaterThanOrEqual(18)
    expect(new Set(EJERCICIOS.map((e) => e.id)).size).toBe(EJERCICIOS.length)
    expect(new Set(EJERCICIOS.map((e) => e.nombre)).size).toBe(EJERCICIOS.length)
  })

  it('cubre todos los patrones y cada patrón de fuerza tiene una opción para casa', () => {
    for (const p of Object.keys(NOMBRE_PATRON)) {
      const delPatron = EJERCICIOS.filter((e) => e.patron === p)
      expect(delPatron.length, p).toBeGreaterThan(0)
      expect(delPatron.some((e) => e.casa), `${p} en casa`).toBe(true)
      expect(delPatron.some((e) => e.nivel === 1), `${p} de nivel 1`).toBe(true)
    }
  })

  it.each(EJERCICIOS.map((e) => [e.id, e] as const))('%s tiene ficha completa', (_, e) => {
    expect(e.instrucciones.length).toBeGreaterThanOrEqual(2)
    expect(e.instrucciones.length).toBeLessThanOrEqual(4)
    expect(e.errores.length).toBeGreaterThanOrEqual(2)
    expect(e.musculos.length).toBeGreaterThan(0)
    expect(e.equipo.length).toBeGreaterThan(0)
    for (const t of [e.equipoTexto, e.posicionInicial, e.posicionFinal, e.recorrido]) expect(t.length).toBeGreaterThan(3)
    expect(e.posicionInicial).not.toBe(e.posicionFinal)
    for (const a of e.alt) expect(a.length).toBeGreaterThan(30)
  })

  it('las alternativas existen, no se repiten y siempre hay una opción para casa', () => {
    for (const e of EJERCICIOS) {
      expect(e.alternativas.length, e.id).toBeGreaterThan(0)
      expect(new Set(e.alternativas).size, e.id).toBe(e.alternativas.length)
      expect(e.alternativas, e.id).not.toContain(e.id)
      for (const a of e.alternativas) expect(ejercicioPorId[a], `${e.id} → ${a}`).toBeDefined()
      expect(e.casa || e.alternativas.some((a) => ejercicioPorId[a]!.casa), e.id).toBe(true)
    }
  })

  it('los textos alternativos son específicos y no se repiten', () => {
    const alts = EJERCICIOS.flatMap((e) => e.alt)
    expect(new Set(alts).size).toBe(alts.length)
  })
})

describe('ilustraciones', () => {
  it('cada movimiento tiene dos SVG propios, distintos entre sí y del resto', () => {
    const vistos = new Map<string, string>()
    for (const e of EJERCICIOS)
      for (const n of [1, 2] as const) {
        const ruta = `${carpeta}${e.id}-${n}.svg`
        expect(existsSync(ruta), ruta).toBe(true)
        const svg = leer(e.id, n)
        expect(svg.length, ruta).toBeGreaterThan(800)
        expect(svg.length, ruta).toBeLessThan(12_000)
        expect(svg).not.toMatch(/NaN|undefined/)
        const hash = createHash('sha256').update(svg).digest('hex')
        expect(vistos.get(hash), `${ruta} repite a ${vistos.get(hash)}`).toBeUndefined()
        vistos.set(hash, ruta)
      }
  })

  it('no sobran archivos y los publicados coinciden con el generador', () => {
    expect(readdirSync(carpeta).filter((f) => f.endsWith('.svg')).length).toBe(EJERCICIOS.length * 2)
    for (const e of EJERCICIOS) {
      const [a, b] = componerSvg(e.id)
      expect(leer(e.id, 1), `${e.id}: ejecuta npm run ilustraciones`).toBe(a)
      expect(leer(e.id, 2), `${e.id}: ejecuta npm run ilustraciones`).toBe(b)
    }
  })

  it('manos y pies alcanzan siempre su apoyo', () => {
    expect(avisosIK).toEqual([])
  })
})
