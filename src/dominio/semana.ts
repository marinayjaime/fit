import type { DiaSemana, FechaCivil, ModoSemana, RespuestasEntreno } from './tipos.ts'
import { repartirDias } from './cuestionario.ts'
import { generarSemana, type Catalogo } from './entreno.ts'
import { diaDeSemana, diasDeSemana, diaSemana } from './fechas.ts'
import { fusionar, separarSemana, type Contexto, type Fusion, type SemanaGuardada, type SesionGuardada } from './planificacion.ts'

/**
 * Cambia una sola semana, también si ya ha empezado. El objetivo es lo que ya
 * cuenta (hecho, empezado o colocado a mano) más lo que todavía cabe en los
 * días que quedan: nunca pide algo que no se pueda cumplir.
 */
export function ajustarSemana(args: {
  usuarioId: string; respuestas: RespuestasEntreno; semana: FechaCivil; semanaBloque: number; catalogo: Catalogo
  modo: ModoSemana
  /** Sesiones que se quieren en la semana complicada. */
  sesiones: number
  hoy: FechaCivil
  existentes: readonly SesionGuardada[]; semanasExistentes: readonly SemanaGuardada[]; contexto: Contexto
  /** Días en los que ya se ha entrenado: no se programa otra sesión encima. */
  diasConVisita: ReadonlySet<FechaCivil>
}): Fusion {
  const { usuarioId, respuestas: r, semana, modo, contexto, existentes } = args
  const desde = args.hoy > semana ? args.hoy : semana
  const { fijas, cuentan } = separarSemana(existentes.filter((s) => s.semana === semana), contexto, desde)
  const ocupados = new Set(fijas.map((s) => s.fecha))
  const libres = diasDeSemana(semana).filter((f) => f >= desde && !ocupados.has(f) && !args.diasConVisita.has(f)).map(diaSemana)
  const propios = libres.filter((d) => r.dias.includes(d))
  const ya = cuentan.map((s) => diaSemana(s.fecha))
  const faltan = Math.max(0, (modo === 'complicada' ? args.sesiones : r.dias.length) - ya.length)

  // En la complicada, si los días de siempre ya han pasado se usan los que quedan. La habitual no sale de ellos.
  const k = Math.min(faltan, (modo === 'complicada' ? libres : propios).length)
  const elegidos: DiaSemana[] = k === 0 ? [] : (k <= propios.length ? repartirDias(ya.length + k, propios, ya) : repartirDias(ya.length + k, libres.filter((d) => !propios.includes(d)), [...ya, ...propios])).filter((d) => !ya.includes(d))

  const g = generarSemana({ usuarioId, respuestas: r, semana, semanaBloque: args.semanaBloque, catalogo: args.catalogo, modo, ...(modo === 'complicada' ? { dias: [...ya, ...elegidos] } : {}) })
  // Primero las fichas que aún no se han hecho; si hay que recortar, se queda la fuerza.
  const pendientes = [...g.sesiones]
  for (const s of cuentan) {
    const i = pendientes.findIndex((x) => x.contenido.clase === s.contenido.clase)
    pendientes.splice(i < 0 ? pendientes.length - 1 : i, pendientes.length ? 1 : 0)
  }
  const sesiones = [...pendientes].sort((a, b) => Number(a.tipo !== 'fuerza') - Number(b.tipo !== 'fuerza') || a.orden - b.orden).slice(0, elegidos.length)
    .sort((a, b) => a.orden - b.orden).map((s, i) => ({ ...s, fecha: diaDeSemana(semana, elegidos[i]!) }))

  return fusionar({
    usuarioId, desde, existentes, semanasExistentes: args.semanasExistentes, contexto, forzarSemana: true,
    propuesta: { semanas: [{ semana, modo, objetivo: ya.length + sesiones.length }], sesiones },
  })
}
