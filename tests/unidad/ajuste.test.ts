import { describe, expect, it } from 'vitest'
import { ejercicioPorId as CAT } from '../../src/contenido/ejercicios.ts'
import { minutosPrevistos, proponerAjuste, siguientePendiente, versionPrevista, type Valoracion } from '../../src/dominio/ajuste.ts'
import { pesoSugerido, type PesoSugerido } from '../../src/dominio/cargas.ts'
import { generarPlan, minutosVersion, versionEnCasa } from '../../src/dominio/entreno.ts'
import type { SesionGuardada } from '../../src/dominio/planificacion.ts'
import type { Ejercicio, ItemSesion, RespuestasEntreno } from '../../src/dominio/tipos.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from './ejemplos.ts'

const HOY = '2026-12-21'
const NADA = { conVisita: new Set<string>(), conEntreno: new Set<string>() }
const plan = (r: RespuestasEntreno): SesionGuardada[] =>
  generarPlan({ usuarioId: 'x', respuestas: r, desde: HOY, catalogo: CAT, semanas: 2, ancla: HOY }).sesiones.map((s) => ({ ...s, estado: 'planificada', manual: false }))
const inicial = (i: ItemSesion, e: Ejercicio): PesoSugerido | null => pesoSugerido(e, i, 3, 80)

function proponer(valoracion: Valoracion, x: { r?: RespuestasEntreno; sesiones?: SesionGuardada[]; n?: number; hoy?: string; peso?: typeof inicial; semanaManual?: boolean; conVisita?: string[] } = {}) {
  const r = x.r ?? JAIME_FICTICIO.entreno
  const sesiones = x.sesiones ?? plan(r)
  const hecha = sesiones[x.n ?? 0]!
  const antes = structuredClone(sesiones)
  const p = proponerAjuste({
    valoracion, entreno: { id: 'e1', sesionId: hecha.id, contenido: { clase: hecha.contenido.clase, ficha: hecha.contenido.habitual } }, sesiones,
    semanas: x.semanaManual ? [{ semana: HOY, modo: 'complicada', objetivo: 2, manual: true }] : [], contexto: { conVisita: new Set(x.conVisita ?? []), conEntreno: new Set([hecha.id]) },
    respuestas: r, hoy: x.hoy ?? HOY, catalogo: CAT, peso: x.peso ?? inicial,
  })
  expect(sesiones, 'proponer no cambia el plan').toEqual(antes)
  return { p, sesiones, r }
}
const ajuste = (x: ReturnType<typeof proponer>) => { if (x.p.tipo !== 'ajuste') throw new Error(`se esperaba un ajuste: ${JSON.stringify(x.p)}`); return x.p }
const distintos = (a: ItemSesion[], b: ItemSesion[]) => a.filter((i, k) => JSON.stringify(i) !== JSON.stringify(b[k]))

describe('ajuste tras valorar un entreno', () => {
  it('justo: se sigue con el plan', () => expect(proponer('justo').p).toEqual({ tipo: 'igual', motivo: null }))

  it('demasiado fácil: un solo ejercicio del mismo movimiento, con un poco más', () => {
    const x = proponer('facil'), p = ajuste(x), antes = x.sesiones[1]!.contenido
    expect(p.sesion.id).toBe(x.sesiones[1]!.id)
    const otros = distintos(p.contenido.habitual.principal, antes.habitual.principal)
    expect(otros).toHaveLength(1)
    expect(p.cambios).toHaveLength(1)
    const e = CAT[otros[0]!.ejercicioId]!
    expect(x.sesiones[0]!.contenido.habitual.principal.map((i) => CAT[i.ejercicioId]!.patron)).toContain(e.patron)
    const base = inicial({ ...otros[0]!, pesoKg: 0 }, e)!.kg
    expect(otros[0]!.pesoKg).toBeGreaterThan(base)
    expect(otros[0]!.pesoKg! / base).toBeLessThanOrEqual(1.15)
    expect(p.contenido.habitual.minutos, 'el peso no alarga la sesión').toBe(antes.habitual.minutos)
  })
  it('si el siguiente peso es un salto grande, sube repeticiones y sigue cabiendo en el tiempo', () => {
    const x = proponer('facil', { peso: () => ({ kg: 5, motivo: 'empezar' }), r: { ...JAIME_FICTICIO.entreno, minutos: 60 } }), p = ajuste(x)
    const [i] = distintos(p.contenido.habitual.principal, x.sesiones[1]!.contenido.habitual.principal)
    expect(i!.pesoKg).toBeUndefined()
    expect(p.cambios[0]).toMatch(/repeticiones, en lugar de/)
    expect(p.contenido.habitual.minutos).toBeLessThanOrEqual(60)
  })
  it('lo que ya iba a subir de peso no sube dos veces', () =>
    expect(proponer('facil', { peso: () => ({ kg: 40, motivo: 'subir' }) }).p).toEqual({ tipo: 'igual', motivo: 'La próxima ya sube de peso.' }))

  it('demasiado exigente: menos series, nunca por debajo de dos, y menos minutos', () => {
    for (const r of [JAIME_FICTICIO.entreno, MARINA_FICTICIA.entreno]) {
      const x = proponer('exigente', { r }), p = ajuste(x), antes = x.sesiones[1]!.contenido
      const otros = distintos(p.contenido.habitual.principal, antes.habitual.principal)
      expect(otros.length).toBeGreaterThan(0)
      expect(otros.length).toBeLessThanOrEqual(2)
      for (const i of otros) expect(i.series).toBe(antes.habitual.principal.find((y) => y.clave === i.clave)!.series - 1)
      expect(Math.min(...otros.map((i) => i.series))).toBeGreaterThanOrEqual(2)
      expect(p.contenido.habitual.minutos).toBeLessThan(antes.habitual.minutos)
      expect(p.contenido.habitual.minutos).toBe(minutosVersion(p.contenido.habitual, CAT))
      expect(p.contenido.corta).toEqual(antes.corta)
    }
  })
  it('si ya no quedan series que quitar, propone la versión corta', () => {
    const sesiones = plan(JAIME_FICTICIO.entreno)
    const c = sesiones[1]!.contenido
    c.habitual = { ...c.habitual, principal: c.habitual.principal.map((i) => ({ ...i, series: 2 })) }
    const p = ajuste(proponer('exigente', { sesiones }))
    expect(p.contenido.habitual).toEqual(c.habitual)
    expect([versionPrevista(p.contenido), minutosPrevistos(p.contenido)]).toEqual(['corta', c.corta.minutos])
    expect(minutosPrevistos(c)).toBe(c.habitual.minutos)
  })

  it('aceptar dos veces no duplica, y otro entreno no suma encima', () => {
    const x = proponer('facil'), p = ajuste(x)
    const aceptadas = x.sesiones.map((s) => (s.id === p.sesion.id ? { ...s, contenido: p.contenido } : s))
    for (const v of ['facil', 'exigente'] as const) expect(proponer(v, { sesiones: aceptadas }).p.tipo).toBe('aceptado')
    const deOtro = aceptadas.map((s) => (s.contenido.ajuste ? { ...s, contenido: { ...s.contenido, ajuste: { entreno: 'e0' } } } : s))
    expect(proponer('facil', { sesiones: deOtro }).p).toMatchObject({ tipo: 'igual', motivo: expect.stringContaining('ya está ajustada') })
  })
  it('respeta lo cambiado a mano: ni la sesión movida ni la semana complicada', () => {
    const movida = plan(JAIME_FICTICIO.entreno).map((s, k) => (k === 1 ? { ...s, manual: true } : s))
    for (const v of ['facil', 'exigente'] as const) {
      expect(proponer(v, { sesiones: movida }).p.tipo).toBe('igual')
      expect(proponer(v, { semanaManual: true }).p.tipo).toBe('igual')
    }
  })
  it('no toca los movimientos que se evitan, aunque sigan en el plan', () => {
    const sesiones = plan(JAIME_FICTICIO.entreno)
    const comparables = sesiones[1]!.contenido.habitual.principal.map((i) => CAT[i.ejercicioId]!.patron)
    const r = { ...JAIME_FICTICIO.entreno, evitar: { ...JAIME_FICTICIO.entreno.evitar, patrones: [...new Set(comparables)] } }
    for (const v of ['facil', 'exigente'] as const) expect(proponer(v, { sesiones, r }).p).toEqual({ tipo: 'igual', motivo: 'La próxima sesión es muy distinta.' })
  })
  it('si la siguiente es muy distinta, conserva el plan', () => {
    const sesiones = plan(JAIME_FICTICIO.entreno)
    sesiones[1]!.contenido = { ...sesiones[1]!.contenido, clase: 'CAR' }
    for (const v of ['facil', 'exigente'] as const) expect(proponer(v, { sesiones }).p).toEqual({ tipo: 'igual', motivo: 'La próxima sesión es muy distinta.' })
  })
  it('la siguiente pendiente salta lo pasado, lo omitido y lo hecho', () => {
    const xs = plan(JAIME_FICTICIO.entreno)
    xs[1] = { ...xs[1]!, estado: 'omitida' }
    expect(siguientePendiente(xs, { ...NADA, conVisita: new Set([xs[2]!.id]) }, HOY, xs[0]!.id)?.id).toBe(xs[3]!.id)
    expect(siguientePendiente(xs, NADA, '2027-06-01', null)).toBeUndefined()
    expect(proponer('facil', { n: xs.length - 1, hoy: '2027-06-01' }).p).toMatchObject({ motivo: 'No queda ninguna sesión pendiente.' })
  })
  it('el peso aceptado es de ese ejercicio y no baja lo que ya se levanta', () => {
    const e = CAT['jalon-pecho']!, i = { series: 3, max: 15, pesoKg: 30 }
    expect(pesoSugerido(e, i, 2, 80, [{ cargaKg: 27.5, cantidad: 12 }])).toEqual({ kg: 30, motivo: 'ajuste' })
    expect(pesoSugerido(e, i, 2, 80, [{ cargaKg: 35, cantidad: 12 }])).toEqual({ kg: 35, motivo: 'repetir' })
    const v = plan(JAIME_FICTICIO.entreno)[1]!.contenido.habitual
    const casa = versionEnCasa({ ...v, principal: v.principal.map((y) => ({ ...y, pesoKg: 99 })) }, JAIME_FICTICIO.entreno, CAT).version.principal
    for (const y of casa) if (!v.principal.some((z) => z.ejercicioId === y.ejercicioId)) expect(y.pesoKg, y.ejercicioId).toBeUndefined()
  })
})
