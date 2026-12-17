import { describe, expect, it } from 'vitest'
import { EJERCICIOS, ejercicioPorId as CAT } from '../../src/contenido/ejercicios.ts'
import { llevaCarga, pesoSugerido, pesoTexto } from '../../src/dominio/cargas.ts'

const i = { series: 3, max: 15 }
const serie = (cargaKg: number | null, cantidad: number) => ({ cargaKg, cantidad })

describe('el peso de cada ejercicio', () => {
  it('todo lo que lleva mancuernas, máquina o polea dice cuánto, y más con más experiencia', () => {
    for (const e of EJERCICIOS) for (const corporal of [null, 45, 70, 140]) {
      const kg = ([1, 2, 3] as const).map((n) => pesoSugerido(e, i, n, corporal)?.kg ?? null)
      if (!llevaCarga(e)) { expect(kg, e.id).toEqual([null, null, null]); continue }
      expect(kg.every((x) => x !== null && x > 0), e.id).toBe(true)
      expect(kg, e.id).toEqual([...kg].sort((a, b) => a! - b!))
    }
  })
  it('la primera vez redondea hacia abajo a un peso que existe', () => {
    expect(pesoSugerido(CAT['press-mancuernas-banco']!, i, 2, 80)).toEqual({ kg: 9, motivo: 'empezar' })
    expect(pesoSugerido(CAT['prensa-piernas']!, i, 1, 63)).toEqual({ kg: 30, motivo: 'empezar' })
    expect(pesoSugerido(CAT['prensa-piernas']!, i, 3, 140)!.kg, 'no crece sin límite con el peso corporal').toBe(95)
  })
  it('después manda lo levantado, y sube solo si todas las series llegaron arriba', () => {
    const e = CAT['peso-muerto-mancuernas']!
    expect(pesoSugerido(e, i, 2, 80, [serie(14, 15), serie(14, 13), serie(14, 12)])).toEqual({ kg: 14, motivo: 'repetir' })
    expect(pesoSugerido(e, i, 2, 80, [serie(14, 15), serie(14, 15)]), 'faltó una serie').toEqual({ kg: 14, motivo: 'repetir' })
    expect(pesoSugerido(e, i, 2, 80, [serie(14, 15), serie(14, 16), serie(14, 15)])).toEqual({ kg: 16, motivo: 'subir' })
    expect(pesoSugerido(e, i, 2, 80, [serie(null, 15)])!.motivo).toBe('empezar')
  })
  it('dice con qué', () => {
    expect(pesoTexto(CAT['press-mancuernas-banco']!, 12)).toBe('2 mancuernas de 12 kg')
    expect(pesoTexto(CAT['remo-mancuerna']!, 12)).toBe('1 mancuerna de 12 kg')
    expect(pesoTexto(CAT['prensa-piernas']!, 60)).toBe('60 kg en la máquina')
    expect(pesoTexto(CAT['remo-polea']!, 27.5)).toBe('27,5 kg en la polea')
  })
})
