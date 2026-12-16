import { describe, expect, it } from 'vitest'
import { respuestasIniciales } from '../../src/dominio/cuestionario.ts'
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
