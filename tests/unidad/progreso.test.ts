import { describe, expect, it } from 'vitest'
import * as P from '../../src/dominio/progreso.ts'

const s = (entreno: string, ejercicio: string, cargaKg: number | null, cantidad: number, hecha = true): P.SerieGuardada =>
  ({ id: `${entreno}${ejercicio}${cargaKg}${cantidad}`, entreno, clave: 'x', ejercicio, numero: 1, cantidad, cargaKg, modoCarga: 'total', porLado: false, esfuerzo: null, hecha, editado: '' })

describe('progreso', () => {
  const fechas: Record<string, string> = { a: '2026-12-21', b: '2026-12-28' }
  const series = [s('a', 'prensa', 40, 10), s('a', 'prensa', 45, 8), s('b', 'prensa', 45, 10), s('b', 'goblet', 12, 10), s('b', 'prensa', 90, 1, false)]
  it('compara solo la misma variante y toma la mejor serie hecha', () => {
    expect(P.evolucion(series, (e) => fechas[e], 'prensa')).toEqual({ medida: 'carga', puntos: [{ fecha: '2026-12-21', valor: 45, etiqueta: '45 kg × 8' }, { fecha: '2026-12-28', valor: 45, etiqueta: '45 kg × 10' }] })
    expect(P.ultimaComparable(series, [{ id: 'a', fecha: fechas['a']! }, { id: 'b', fecha: fechas['b']! }], 'prensa', 'b')?.fecha).toBe('2026-12-21')
    expect(P.ultimaComparable(series, [{ id: 'b', fecha: fechas['b']! }], 'goblet', 'b')).toBeNull()
  })
  it('no muestra tendencia con pocos datos', () => {
    const p = (valor: number) => ({ fecha: '2026-12-21', valor, etiqueta: '' })
    expect(P.tendencia([p(1), p(2), p(3)])).toBeNull()
    expect(P.tendencia([p(70), p(71), p(69), p(70), p(68)])?.map((x) => x.valor)).toEqual([70, 69.5])
  })
  it('el CSV escapa separadores y neutraliza fórmulas', () => {
    expect(P.csv(['a', 'b'], [['x;y', 1.5], ['=SUM(A1)', null]])).toBe('﻿a;b\r\n"x;y";1,5\r\n\'=SUM(A1);\r\n')
  })
  it('el temporizador es correcto tras volver de segundo plano', () => {
    const t = P.tempIniciar(90, 1000)
    expect(P.tempRestante(t, 61_000)).toBe(30_000)
    expect(P.tempRestante(t, 500_000)).toBe(0)
    const p = P.tempPausar(t, 31_000)
    expect(P.tempRestante(p, 900_000)).toBe(60_000)
    expect(P.tempRestante(P.tempSeguir(p, 900_000), 910_000)).toBe(50_000)
  })
})
