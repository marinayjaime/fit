import type { ContenidoSesion, FechaCivil, ModoSemana, SemanaGenerada, SesionGenerada } from './tipos.ts'
import { INICIO_PROGRAMA, lunesDe, sumarDias } from './fechas.ts'
import { uuidDe } from './ids.ts'

/** Sesión tal y como está guardada, con lo necesario para decidir si se puede cambiar. */
export interface SesionGuardada extends SesionGenerada {
  estado: 'planificada' | 'omitida'
  /** La persona la movió o la ajustó a mano. */
  manual: boolean
  /** Ese día se cambió por cardio: el título del entreno que tocaba, al que se puede volver, y su ficha. */
  cambiada?: string
  base?: ContenidoSesion
}

export interface Contexto {
  /** Ids de sesiones con visita vinculada. */
  conVisita: ReadonlySet<string>
  /** Ids de sesiones con entrenamiento iniciado o terminado. */
  conEntreno: ReadonlySet<string>
}

export interface SemanaGuardada extends SemanaGenerada { manual: boolean }

export interface Fusion {
  semanas: SemanaGenerada[]
  /** Se crean o se actualizan. */
  escribir: SesionGenerada[]
  /** Se retiran del calendario. */
  quitar: SesionGuardada[]
  /** No se tocan. */
  conservar: SesionGuardada[]
}

export const protegida = (s: SesionGuardada, c: Contexto, desde: FechaCivil): boolean =>
  s.fecha < desde || s.manual || s.estado === 'omitida' || c.conVisita.has(s.id) || c.conEntreno.has(s.id)

/** Lo que no se toca de una semana y, de ello, lo que suma al objetivo: ni lo omitido ni lo que pasó sin hacerse. */
export function separarSemana(actuales: readonly SesionGuardada[], c: Contexto, desde: FechaCivil, mantener: ReadonlySet<string> = new Set()): { fijas: SesionGuardada[]; cuentan: SesionGuardada[] } {
  const fijas = actuales.filter((s) => protegida(s, c, desde) || mantener.has(s.id))
  const hecha = (s: SesionGuardada) => c.conVisita.has(s.id) || c.conEntreno.has(s.id)
  return { fijas, cuentan: fijas.filter((s) => hecha(s) || (s.estado !== 'omitida' && s.fecha >= desde)) }
}

/**
 * Combina una propuesta con lo que ya hay. Conserva lo pasado, lo empezado, lo
 * hecho, lo omitido y lo movido a mano; el resto de la semana se rellena con la
 * propuesta sin ocupar dos veces un día. No crea «deuda»: lo conservado ya
 * cuenta dentro del objetivo de la semana.
 */
export function fusionar(args: {
  usuarioId: string
  desde: FechaCivil
  existentes: readonly SesionGuardada[]
  semanasExistentes: readonly SemanaGuardada[]
  propuesta: { semanas: readonly SemanaGenerada[]; sesiones: readonly SesionGenerada[] }
  contexto: Contexto
  /** Sesiones futuras que la persona pide dejar como están. */
  mantener?: ReadonlySet<string>
  /** Al activar una semana concreta también se sustituye una semana ajustada a mano. */
  forzarSemana?: boolean
}): Fusion {
  const { usuarioId, desde, existentes, propuesta, contexto, mantener = new Set<string>() } = args
  const salida: Fusion = { semanas: [], escribir: [], quitar: [], conservar: [] }
  for (const sem of propuesta.semanas) {
    const actuales = existentes.filter((s) => s.semana === sem.semana)
    const guardada = args.semanasExistentes.find((s) => s.semana === sem.semana)
    if (guardada?.manual && !args.forzarSemana) {
      salida.conservar.push(...actuales)
      continue
    }
    const { fijas, cuentan: posibles } = separarSemana(actuales, contexto, desde, mantener)
    const nuevas = propuesta.sesiones.filter((s) => s.semana === sem.semana && s.fecha >= desde)
    const parcial = desde > sem.semana
    // Al ajustar una semana a propósito manda el número elegido, y una sesión que ya pasó sin hacerse no ocupa hueco.
    const cuentan = args.forzarSemana ? posibles : fijas
    const meta = Math.max(parcial && !args.forzarSemana ? Math.max(guardada?.objetivo ?? 0, nuevas.length) : sem.objetivo, cuentan.filter((s) => s.estado !== 'omitida').length)
    const ocupados = new Set(fijas.map((s) => s.fecha))
    const ordenes = new Set(fijas.map((s) => s.orden))
    const clases = new Set(fijas.map((s) => s.contenido.clase))
    const huecos = Math.max(0, meta - cuentan.length)
    const elegidas = nuevas
      .filter((s) => !ocupados.has(s.fecha))
      .sort((a, b) => Number(clases.has(a.contenido.clase)) - Number(clases.has(b.contenido.clase)) || a.fecha.localeCompare(b.fecha))
      .slice(0, huecos)
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
    // No se pide más de lo hecho y lo que queda programado.
    const objetivo = args.forzarSemana ? cuentan.length + elegidas.length : meta
    let orden = 1
    const escribir = elegidas.map((s) => {
      while (ordenes.has(orden)) orden++
      ordenes.add(orden)
      return { ...s, orden, id: uuidDe(`${usuarioId}|${s.semana}|${orden}`) }
    })
    const ids = new Set(escribir.map((s) => s.id))
    salida.semanas.push({ semana: sem.semana, modo: sem.modo, objetivo })
    salida.escribir.push(...escribir)
    salida.conservar.push(...fijas)
    salida.quitar.push(...actuales.filter((s) => !fijas.includes(s) && !ids.has(s.id)))
  }
  return salida
}

/** Primera fecha en la que tiene sentido aplicar un plan nuevo: el inicio del programa o el próximo lunes. */
export function aplicarDesde(hoy: FechaCivil): FechaCivil {
  return hoy <= INICIO_PROGRAMA ? INICIO_PROGRAMA : hoy === lunesDe(hoy) ? hoy : sumarDias(lunesDe(hoy), 7)
}

// ───────────── Resumen semanal ─────────────

export interface Visita {
  id: string; fecha: FechaCivil; lugar: 'gimnasio' | 'casa'; sesionId: string | null
  /** Otra visita real del mismo día, añadida de forma expresa. */
  extra: boolean
}

/** Mismo criterio que `marcar_asistencia` en la base de datos. */
export function anotarVisita(visitas: readonly Visita[], v: Visita): Visita[] {
  if (visitas.some((x) => x.id === v.id || (v.sesionId && x.sesionId === v.sesionId))) return [...visitas]
  if (!v.extra) {
    const misma = visitas.filter((x) => x.fecha === v.fecha && x.lugar === v.lugar && !x.extra && (!v.sesionId || !x.sesionId))
    const previa = misma.find((x) => !x.sesionId) ?? misma[0]
    if (previa) return visitas.map((x) => (x === previa ? { ...x, sesionId: x.sesionId ?? v.sesionId } : x))
  }
  return [...visitas, v].sort((a, b) => a.fecha.localeCompare(b.fecha))
}

/**
 * Veces que se ha ido al gimnasio y entrenos hechos en casa. Dos sesiones
 * completadas el mismo día en el gimnasio son una visita, salvo que se indique otra.
 */
export function contarVisitas(visitas: readonly Visita[]): { gimnasio: number; casa: number } {
  const gym = visitas.filter((v) => v.lugar === 'gimnasio')
  return { gimnasio: new Set(gym.filter((v) => !v.extra).map((v) => v.fecha)).size + gym.filter((v) => v.extra).length, casa: visitas.length - gym.length }
}

/**
 * Un entreno añadido a mano lleva sus datos en el identificador («…:Correr|5.2|32»: nombre, km y minutos):
 * la hoja no tiene otra columna donde guardarlos, y así es un solo cambio. Caben en los 80 caracteres de un id.
 */
export interface Apuntado { nombre: string; km: number | null; min: number | null }
const cifra = (n: number | null | undefined, max: number): string => (n == null || !(n > 0) ? '' : String(Math.min(max, Math.round(n * 100) / 100)))
export const idConNombre = (id: string, nombre: string, km?: number | null, min?: number | null): string =>
  `${id}:${nombre.replace(/[|]/g, ' ').slice(0, 28)}|${cifra(km, 999)}|${cifra(min == null ? min : Math.round(min), 9999)}`.replace(/\|+$/, '')
export function apuntadoEnId(id: string): Apuntado | null {
  if (!id.includes(':')) return null
  const [nombre = '', km = '', min = ''] = id.slice(id.indexOf(':') + 1).split('|')
  const n = (s: string) => (s && Number.isFinite(Number(s)) && Number(s) > 0 ? Number(s) : null)
  return { nombre, km: n(km), min: n(min) }
}
export const nombreEnId = (id: string): string | null => apuntadoEnId(id)?.nombre ?? null

export type EstadoSesion = 'planificada' | 'en-curso' | 'realizada' | 'omitida' | 'sin-registrar'

export function estadoSesion(s: SesionGuardada, hoy: FechaCivil, visitas: readonly Visita[], enCurso: ReadonlySet<string>): EstadoSesion {
  if (visitas.some((v) => v.sesionId === s.id)) return 'realizada'
  if (enCurso.has(s.id)) return 'en-curso'
  if (s.estado === 'omitida') return 'omitida'
  return s.fecha < hoy ? 'sin-registrar' : 'planificada'
}

export interface ResumenSemana { hechas: number; objetivo: number; modo: ModoSemana; descanso: boolean; gimnasio: number; casa: number; texto: string }

export function resumenSemana(semana: FechaCivil, sesiones: readonly SesionGuardada[], semanas: readonly SemanaGuardada[], visitas: readonly Visita[]): ResumenSemana {
  const propias = sesiones.filter((s) => s.semana === semana)
  const info = semanas.find((s) => s.semana === semana)
  const hechas = propias.filter((s) => visitas.some((v) => v.sesionId === s.id)).length
  // Recuperar después una sesión que ya no contaba amplía el objetivo: nunca «2 de 1».
  const objetivo = Math.max(info?.objetivo ?? propias.length, hechas)
  const fin = sumarDias(semana, 6)
  const descanso = !!info && objetivo === 0 && hechas === 0
  return {
    hechas, objetivo, modo: info?.modo ?? 'habitual', descanso, ...contarVisitas(visitas.filter((v) => v.fecha >= semana && v.fecha <= fin)),
    texto: descanso ? 'Semana de descanso' : `${hechas} de ${objetivo} ${objetivo === 1 ? 'sesión' : 'sesiones'}`,
  }
}
