import { describe, expect, it } from 'vitest'
import { leerKilos, normalizarRespuestas, separarPeso, validarPaso, respuestasIniciales } from '../../src/dominio/cuestionario.ts'
import { formularioVacio, sinValoresAntiguos } from '../../src/ui/borrador.ts'

describe('borrador del cuestionario', () => {
  it('descarta un borrador antiguo que nadie tocó', () => {
    const r = respuestasIniciales()
    const girado = { nutricion: r.nutricion, entreno: r.entreno }
    expect(sinValoresAntiguos(girado, 'objetivo')).toBeNull()
    expect(sinValoresAntiguos(null, undefined)).toBeNull()
  })
  it('conserva todo lo que alguien haya respondido', () => {
    const r = respuestasIniciales()
    expect(sinValoresAntiguos(r, 'tiempo')).toBe(r)
    const otro = { ...r, entreno: { ...r.entreno, objetivo: 'fuerza' as const } }
    expect(sinValoresAntiguos(otro, 'objetivo')).toBe(otro)
    const vacio = formularioVacio()
    expect(sinValoresAntiguos(vacio, 'objetivo')).toBe(vacio)
  })
})

describe('peso en el cuestionario', () => {
  const con = (peso?: number | null, pesoObjetivo?: number | null) => { const r = respuestasIniciales(); return { ...r, entreno: { ...r.entreno, peso, pesoObjetivo } } }
  it('lee kilos con coma o punto y no da por bueno lo que no es un número', () => {
    expect(['72', '72,5', ' 72.46 ', '', '  '].map(leerKilos)).toEqual([72, 72.5, 72.5, null, null])
    for (const x of ['siete', '7,2,5', '-70', '0', '720']) expect(validarPaso('peso', con(leerKilos(x))), x).toHaveLength(1)
  })
  it('se puede dejar en blanco y valida los dos por separado', () => {
    expect(validarPaso('peso', con())).toEqual([])
    expect(validarPaso('peso', con(null, null))).toEqual([])
    expect(validarPaso('peso', con(30, 300))).toEqual([])
    expect(validarPaso('peso', con(-1, -1))).toHaveLength(2)
  })
  it('el peso no se queda en las respuestas confirmadas, pero sí en el borrador', () => {
    const r = normalizarRespuestas(con(72.5, 70))
    expect(r.entreno.peso).toBe(72.5)
    const x = separarPeso(r)
    expect([x.peso, x.pesoObjetivo]).toEqual([72.5, 70])
    expect(JSON.stringify(x.respuestas)).not.toMatch(/peso"|pesoObjetivo/)
    expect(x.respuestas.entreno.diasPorSemana).toBe(r.entreno.diasPorSemana)
  })
})
