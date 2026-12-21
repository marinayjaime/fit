import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Datos, Entreno } from '../datos/almacen.ts'
import { estadoSesion, fusionar, nombreEnId, type Contexto, type Fusion, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import { minutosPrevistos, versionPrevista, type Valoracion } from '../dominio/ajuste.ts'
import { pesoSugerido, type PesoSugerido } from '../dominio/cargas.ts'
import { generarPlan, nivelDe, SEMANAS_BLOQUE } from '../dominio/entreno.ts'
import { ultimaComparable } from '../dominio/progreso.ts'
import { ajustarSemana } from '../dominio/semana.ts'
import { diasEntre, lunesDe, sumarDias } from '../dominio/fechas.ts'
import type { ContenidoSesion, Ejercicio, FechaCivil, ItemSesion, ModoSemana, PlanGenerado, Respuestas, VersionSesion } from '../dominio/tipos.ts'

/** Lo que se puede añadir a un día además de los entrenos del plan. */
export const ACTIVIDADES = ['Caminar', 'Correr', 'Bicicleta', 'Nadar', 'Otro deporte'] as const

/** Lo que se puede dejar programado además de los entrenos del plan: lo que tiene máquina y vídeo en el gimnasio. */
export const PROGRAMABLES = [['Caminar', 'caminar-cinta'], ['Correr', 'caminar-cinta'], ['Bicicleta', 'bici-estatica']] as const

/** Cómo se llama lo que se hizo: la sesión del plan, el entreno añadido o, sin más datos, «por tu cuenta». */
export const nombreVisita = (d: Datos, v: Visita): string => d.sesiones.find((s) => s.id === v.sesionId)?.contenido.titulo ?? nombreEnId(v.id) ?? 'Entreno por tu cuenta'

/** Los entrenos del plan, uno por título: los de la semana de ese día o, si no tiene, los de la última planificada antes. */
export function entrenosDelPlan(d: Datos, fecha: FechaCivil): SesionGuardada[] {
  const semanas = [...new Set(d.sesiones.map((s) => s.semana))].sort()
  const cual = semanas.filter((s) => s <= lunesDe(fecha)).at(-1) ?? semanas[0]
  const hecha = (s: SesionGuardada) => d.visitas.some((v) => v.sesionId === s.id)
  // Entre dos con el mismo título, la pendiente: es la que el entreno añadido puede completar.
  const xs = d.sesiones.filter((s) => s.semana === cual).sort((a, b) => Number(hecha(a)) - Number(hecha(b)) || a.fecha.localeCompare(b.fecha))
  return xs.filter((s, k) => xs.findIndex((x) => x.contenido.titulo === s.contenido.titulo) === k).sort((a, b) => a.fecha.localeCompare(b.fecha))
}

export const contextoDe = (d: Datos): Contexto => ({
  conVisita: new Set(d.visitas.flatMap((v) => (v.sesionId ? [v.sesionId] : []))),
  conEntreno: new Set(d.entrenos.flatMap((e) => (e.sesionId ? [e.sesionId] : []))),
})

/** El bloque en curso marca la progresión: cambiar respuestas a mitad no la reinicia. */
export function anclaDe(d: Datos, desde: FechaCivil): FechaCivil {
  const previo = d.planes.filter((p) => p.activo && p.desde < desde && diasEntre(p.desde, desde) < SEMANAS_BLOQUE * 7).at(-1)
  return lunesDe(previo?.desde ?? desde)
}

export function previsualizarPlan(d: Datos, usuario: string, r: Respuestas, desde: FechaCivil, mantener: ReadonlySet<string>): { plan: PlanGenerado; fusion: Fusion } {
  const ultima = d.semanas.map((s) => s.semana).sort().at(-1)
  const faltan = ultima && ultima >= lunesDe(desde) ? Math.round(diasEntre(lunesDe(desde), ultima) / 7) + 1 : 0
  const plan = generarPlan({ usuarioId: usuario, respuestas: r.entreno, desde, catalogo: ejercicioPorId, semanas: Math.max(SEMANAS_BLOQUE, faltan), ancla: anclaDe(d, desde) })
  return { plan, fusion: fusionar({ usuarioId: usuario, desde, existentes: d.sesiones, semanasExistentes: d.semanas, propuesta: plan, contexto: contextoDe(d), mantener }) }
}

export function previsualizarSemana(d: Datos, usuario: string, r: Respuestas, semana: FechaCivil, modo: ModoSemana, sesiones: number, hoy: FechaCivil): Fusion {
  return ajustarSemana({
    usuarioId: usuario, respuestas: r.entreno, semana, modo, sesiones, hoy, catalogo: ejercicioPorId, existentes: d.sesiones, semanasExistentes: d.semanas, contexto: contextoDe(d),
    diasConVisita: new Set(d.visitas.map((v) => v.fecha)),
    semanaBloque: Math.max(0, Math.round(diasEntre(anclaDe(d, sumarDias(semana, 1)), semana) / 7)),
  })
}

/** El día del primer entreno: el primero que la persona eligió, no el lunes en que arranca el programa. */
export const primerEntreno = (d: Datos, desde: FechaCivil = ''): FechaCivil => d.sesiones.map((s) => s.fecha).filter((f) => f >= desde).sort()[0] ?? (desde || d.hogar.inicio)

export const dosisTexto = (i: ItemSesion, e: Ejercicio): string => {
  if (i.km) return `${i.km} km mínimo`
  const rango = i.min === i.max ? `${i.max}` : `${i.min}-${i.max}`
  const u = e.medida === 'segundos' ? ' s' : e.medida === 'minutos' ? ' min' : ' rep.'
  return `${i.series > 1 ? `${i.series} × ` : ''}${rango}${u}${e.porLado ? ' por lado' : ''}`
}

/** « + 5 km» si la ficha acaba con la cinta: esos kilómetros van aparte de los minutos. */
export const kmTexto = (v: Pick<VersionSesion, 'principal'>): string => { const km = v.principal.reduce((s, i) => s + (i.km ?? 0), 0); return km ? ` + ${km} km` : '' }

/** Lo que dura la sesión prevista: los minutos de fuerza y, aparte, los kilómetros de cinta. */
export const duracion = (c: ContenidoSesion): string => `${minutosPrevistos(c)} min${kmTexto(c[versionPrevista(c)])}`

/** El peso para hoy: el de la última vez, uno más si se quedó corto o, la primera, uno para empezar. */
export const pesoDeHoy = (d: Datos, i: ItemSesion, e: Ejercicio, entreno = ''): PesoSugerido | null =>
  pesoSugerido(e, i, nivelDe(d.confirmadas!.entreno), d.medidas.filter((m) => m.tipo === 'peso').at(-1)?.valor, ultimaComparable(d.series, d.entrenos, e.id, entreno)?.series)

/** La sesión que toca empezar: la que está a medias; si no, la de hoy o la siguiente que siga pendiente. */
export const sesionParaEmpezar = (d: Datos, f: FechaCivil): SesionGuardada | undefined => {
  const enCurso = new Set(d.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const pendientes = d.sesiones.filter((s) => ['planificada', 'en-curso'].includes(estadoSesion(s, f, d.visitas, enCurso)) && (s.fecha >= f || enCurso.has(s.id)))
  return pendientes.sort((a, b) => Number(enCurso.has(b.id)) - Number(enCurso.has(a.id)) || a.fecha.localeCompare(b.fecha))[0]
}

export const VALORACIONES: [Valoracion, string][] = [['facil', 'Demasiado fácil'], ['justo', 'Justo'], ['exigente', 'Demasiado exigente']]

export const entrenoDe = (d: Datos, sesionId: string): Entreno | undefined => d.entrenos.find((e) => e.sesionId === sesionId)
export const semanaTexto = (lunes: FechaCivil): string => {
  const f = (x: FechaCivil, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...o, timeZone: 'UTC' }).format(new Date(`${x}T00:00:00Z`))
  const fin = sumarDias(lunes, 6)
  return lunes.slice(0, 7) === fin.slice(0, 7) ? `${Number(lunes.slice(8))}-${f(fin, { day: 'numeric', month: 'long' })}` : `${f(lunes, { day: 'numeric', month: 'short' })} – ${f(fin, { day: 'numeric', month: 'short' })}`
}
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
