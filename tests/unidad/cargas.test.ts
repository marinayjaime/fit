import { describe, expect, it } from 'vitest'
import { EJERCICIOS, ejercicioPorId as CAT } from '../../src/contenido/ejercicios.ts'
import { llevaCarga, pesoSugerido, pesoTexto, subidas } from '../../src/dominio/cargas.ts'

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
    expect(pesoTexto(CAT['sentadilla-barra']!, 42.5)).toBe('42,5 kg con la barra')
    expect(pesoTexto(CAT['zancada-mancuernas']!, 10), 'por lado, pero con las dos en las manos').toBe('2 mancuernas de 10 kg')
    expect(pesoTexto(CAT['sentadilla-bulgara']!, 8)).toBe('2 mancuernas de 8 kg')
    expect(pesoTexto(CAT['pullover-mancuerna']!, 12)).toBe('1 mancuerna de 12 kg')
  })
  it('con barra nunca propone menos de lo que pesa la barra sola', () => {
    for (const id of ['sentadilla-barra', 'hip-thrust-barra']) for (const n of [1, 2, 3] as const) expect(pesoSugerido(CAT[id]!, i, n, 45)!.kg, id).toBeGreaterThanOrEqual(20)
    expect(pesoSugerido(CAT['sentadilla-barra']!, i, 3, 80)).toEqual({ kg: 62.5, motivo: 'empezar' })
  })
  it('si las repeticiones bajan de una serie a otra, el peso sube en cada bajada', () => {
    const reps = [15, 15, 12, 10], j = { series: 4, max: 15, reps }, e = CAT['jalon-pecho']!
    expect([0, 1, 2, 3].map((k) => subidas(reps, k))).toEqual([0, 0, 1, 2])
    expect(subidas(undefined, 3)).toBe(0)
    // La referencia es el peso de la primera serie, y vale haber llegado a las repeticiones de cada una.
    expect(pesoSugerido(e, j, 2, 80, [serie(30, 15), serie(30, 15), serie(32.5, 12), serie(35, 10)])).toEqual({ kg: 32.5, motivo: 'subir' })
    expect(pesoSugerido(e, j, 2, 80, [serie(30, 15), serie(30, 15), serie(32.5, 12), serie(35, 8)])).toEqual({ kg: 30, motivo: 'repetir' })
    expect(pesoSugerido(e, j, 2, 80, [serie(30, 15), serie(30, 15), serie(32.5, 12)]), 'faltó una serie').toEqual({ kg: 30, motivo: 'repetir' })
  })
})
