import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { EJERCICIOS, NOMBRE_PATRON, ejercicioPorId } from '../../src/contenido/ejercicios.ts'

const carpeta = fileURLToPath(new URL('../../public/videos/', import.meta.url))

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

describe('vídeos', () => {
  const leer = (archivo: string) => {
    expect(existsSync(carpeta + archivo), `Falta ${archivo}: está en scripts/videos/README.md cómo grabarlo`).toBe(true)
    return readFileSync(carpeta + archivo)
  }

  it('cada movimiento tiene su vídeo, ligero y listo para empezar sin descargarlo entero', () => {
    const vistos = new Set<string>()
    for (const { id } of EJERCICIOS) {
      const v = leer(`${id}.mp4`)
      expect(v.subarray(4, 8).toString('latin1'), id).toBe('ftyp')
      expect(v.includes('avc1'), `${id}: H.264, el que abre cualquier móvil`).toBe(true)
      expect(v.indexOf('moov'), id).toBeLessThan(v.indexOf('mdat'))
      expect(v.includes('soun'), `${id}: sin sonido`).toBe(false)
      expect(v.length, id).toBeGreaterThan(40_000)
      expect(v.length, id).toBeLessThan(600_000)
      vistos.add(createHash('sha256').update(v).digest('hex'))
    }
    expect(vistos.size).toBe(EJERCICIOS.length)
  })

  it('cada movimiento tiene dos fotos propias, distintas entre sí y del resto', () => {
    const vistas = new Set<string>()
    for (const { id } of EJERCICIOS) for (const n of [1, 2]) {
      const f = leer(`${id}-${n}.webp`)
      expect(f.subarray(8, 12).toString('latin1'), id).toBe('WEBP')
      expect(f.length, id).toBeLessThan(60_000)
      vistas.add(createHash('sha256').update(f).digest('hex'))
    }
    expect(vistas.size).toBe(EJERCICIOS.length * 2)
  })

  it('no sobran archivos', () => {
    expect(readdirSync(carpeta).filter((f) => !f.startsWith('.')).length).toBe(EJERCICIOS.length * 3)
  })
})
