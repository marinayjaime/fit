import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Datos, Entreno } from '../datos/almacen.ts'
import { apuntadoEnId, estadoSesion, fusionar, nombreEnId, type Contexto, type Fusion, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import { versionPrevista, type Valoracion } from '../dominio/ajuste.ts'
import { llevaCarga, pesoSugerido, type PesoSugerido } from '../dominio/cargas.ts'
import { CARDIO, generarPlan, nivelDe, SEMANAS_BLOQUE } from '../dominio/entreno.ts'
import { ultimaComparable } from '../dominio/progreso.ts'
import { ajustarSemana } from '../dominio/semana.ts'
import { diasEntre, lunesDe, sumarDias } from '../dominio/fechas.ts'
import type { ContenidoSesion, Ejercicio, FechaCivil, ItemSesion, ModoSemana, PlanGenerado, Respuestas, VersionSesion } from '../dominio/tipos.ts'

/** Lo que se puede añadir a un día además de los entrenos del plan. */
export const ACTIVIDADES = ['Caminar', 'Correr', 'Bicicleta', 'Nadar', 'Otro deporte'] as const

/** De estos se pregunta la distancia: son los que suman kilómetros a pie. */
export const CON_DISTANCIA: readonly string[] = ['Caminar', 'Correr']

export const kmFmt = (km: number): string => `${(Math.round(km * 10) / 10).toLocaleString('es-ES')} km`

/** «5,2 km · 32 min» de un entreno añadido a mano; vacío si no se apuntó nada. */
export const detalleVisita = (v: Visita): string => { const a = apuntadoEnId(v.id); return [a?.km && kmFmt(a.km), a?.min && `${a.min} min`].filter(Boolean).join(' · ') }

/**
 * Los kilómetros a pie de cada día: lo apuntado al añadir caminar o correr y la cinta de cada sesión hecha.
 * De una sesión con series cuenta lo registrado en la cinta; de una solo marcada como hecha, lo que pedía la ficha.
 */
export function kmHechos(d: Datos): { fecha: FechaCivil; km: number }[] {
  return d.visitas.flatMap((v) => {
    const propio = apuntadoEnId(v.id)?.km
    if (propio) return [{ fecha: v.fecha, km: propio }]
    const s = d.sesiones.find((x) => x.id === v.sesionId)
    if (!s) return []
    const e = d.entrenos.find((x) => x.sesionId === s.id)
    const series = e ? d.series.filter((x) => x.entreno === e.id && x.hecha) : []
    const items = (series.length ? e!.contenido.ficha : s.contenido[versionPrevista(s.contenido)]).principal.filter((i) => i.km)
    const km = items.reduce((t, i) => t + (series.length ? series.filter((x) => x.clave === i.clave).reduce((n, x) => n + (x.cantidad ?? i.km!), 0) : i.km!), 0)
    return km > 0 ? [{ fecha: v.fecha, km }] : []
  })
}

/** Lo que se puede dejar programado, o poner en lugar de un entreno, además de los del plan. */
export const PROGRAMABLES: readonly string[] = Object.keys(CARDIO)

/** Cómo se llama lo que se hizo: la sesión del plan, el entreno añadido o, sin más datos, «por tu cuenta». */
export const nombreVisita = (d: Datos, v: Visita): string => d.sesiones.find((s) => s.id === v.sesionId)?.contenido.titulo ?? nombreEnId(v.id) ?? 'Entreno por tu cuenta'

/** Los entrenos del plan, uno por título: los de la semana de ese día o, si no tiene, los de la última planificada antes. */
export function entrenosDelPlan(d: Datos, fecha: FechaCivil): SesionGuardada[] {
  const semana = lunesDe(fecha)
  const hecha = (s: SesionGuardada) => d.visitas.some((v) => v.sesionId === s.id)
  // De un día cambiado por cardio, el entreno que tocaba; el cardio programado a mano no es del plan.
  const todas = [...d.sesiones, ...d.eliminadas].map((s) => (s.base ? { ...s, contenido: s.base } : s)).filter((s) => s.contenido.clase !== 'CAR')
  // De cada entreno, mejor el de esa semana que sigue pendiente (es el que un entreno añadido puede completar); si esa semana ya no está, el de la más cercana.
  const lejos = (s: SesionGuardada) => Math.abs(diasEntre(semana, s.semana))
  const xs = todas.sort((a, b) => lejos(a) - lejos(b) || Number(a.estado === 'omitida') - Number(b.estado === 'omitida') || Number(hecha(a)) - Number(hecha(b)) || a.fecha.localeCompare(b.fecha))
  return xs.filter((s, k) => xs.findIndex((x) => x.contenido.titulo === s.contenido.titulo) === k).sort((a, b) => a.contenido.clase.localeCompare(b.contenido.clase) || a.contenido.titulo.localeCompare(b.contenido.titulo))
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
  return { plan, fusion: fusionar({ usuarioId: usuario, desde, existentes: [...d.sesiones, ...d.eliminadas], semanasExistentes: d.semanas, propuesta: plan, contexto: contextoDe(d), mantener }) }
}

export function previsualizarSemana(d: Datos, usuario: string, r: Respuestas, semana: FechaCivil, modo: ModoSemana, sesiones: number, hoy: FechaCivil): Fusion {
  return ajustarSemana({
    usuarioId: usuario, respuestas: r.entreno, semana, modo, sesiones, hoy, catalogo: ejercicioPorId, existentes: [...d.sesiones, ...d.eliminadas], semanasExistentes: d.semanas, contexto: contextoDe(d),
    diasConVisita: new Set(d.visitas.map((v) => v.fecha)),
    semanaBloque: Math.max(0, Math.round(diasEntre(anclaDe(d, sumarDias(semana, 1)), semana) / 7)),
  })
}

/** El día del primer entreno: el primero que la persona eligió, no el lunes en que arranca el programa. */
export const primerEntreno = (d: Datos, desde: FechaCivil = ''): FechaCivil => d.sesiones.map((s) => s.fecha).filter((f) => f >= desde).sort()[0] ?? (desde || d.hogar.inicio)

export const dosisTexto = (i: ItemSesion, e: Ejercicio): string => {
  if (i.km) return `${kmFmt(i.km)} mínimo`
  const u = e.medida === 'segundos' ? ' s' : e.medida === 'minutos' ? ' min' : ' rep.'
  // Con repeticiones distintas en cada serie se escriben todas: «12-12-10-10 rep.».
  if (i.reps) return `${i.reps.join('-')}${u}${e.porLado ? ' por lado' : ''}`
  const rango = i.min === i.max ? `${i.max}` : `${i.min}-${i.max}`
  return `${i.series > 1 ? `${i.series} × ` : ''}${rango}${u}${e.porLado ? ' por lado' : ''}`
}

/** Los ejercicios que se hacen seguidos con este, sin descanso entre ellos: él solo si no va en biserie. */
export const grupoDe = (xs: readonly ItemSesion[], i: ItemSesion): ItemSesion[] => (i.bloque ? xs.filter((x) => x.bloque === i.bloque) : [i])

export const nombreBloque = (n: number): string => (n === 2 ? 'Biserie' : n === 3 ? 'Triserie' : 'Circuito')

/** «Biserie» o «Triserie» en el primer ejercicio de cada bloque, para rotularlo en las listas. */
export const rotuloBloque = (xs: readonly ItemSesion[], i: ItemSesion): string => { const g = grupoDe(xs, i); return g.length > 1 && g[0] === i ? nombreBloque(g.length) : '' }

/** Si va en un bloque, para marcarlo en las listas. */
export const enBloque = (xs: readonly ItemSesion[], i: ItemSesion): boolean => grupoDe(xs, i).length > 1

/** «50 min + 5 km» si la ficha acaba con la cinta, o solo «5 km» si no tiene otra cosa: los kilómetros van aparte de los minutos. */
export const duracionVersion = (v: Pick<VersionSesion, 'principal' | 'minutos'>): string => {
  const km = v.principal.reduce((s, i) => s + (i.km ?? 0), 0)
  return v.minutos > 0 || !km ? `${v.minutos} min${km ? ` + ${kmFmt(km)}` : ''}` : kmFmt(km)
}

/** Lo que dura la sesión prevista: los minutos de fuerza y, aparte, los kilómetros de cinta. */
export const duracion = (c: ContenidoSesion): string => duracionVersion(c[versionPrevista(c)])

/** El peso para hoy: el de la última vez, uno más si se quedó corto o, la primera, uno para empezar. */
export const pesoDeHoy = (d: Datos, i: ItemSesion, e: Ejercicio, entreno = ''): PesoSugerido | null => {
  const ultima = ultimaComparable(d.series, d.entrenos, e.id, entreno)
  // El peso puesto en el perfil manda hasta que se entrena con él; desde entonces, lo que se levantó.
  const propio = d.ajustes.pesos?.[e.id], inicio = ultima && d.entrenos.find((x) => x.id === ultima.series[0]?.entreno)?.iniciado
  if (propio && llevaCarga(e) && (!inicio || propio.desde > inicio)) return { kg: propio.kg, motivo: 'propio' }
  return pesoSugerido(e, i, nivelDe(d.confirmadas!.entreno), d.medidas.filter((m) => m.tipo === 'peso').at(-1)?.valor, ultima?.series)
}

/** Cuatro apartados que entre todos tienen cada ejercicio una sola vez. El paseo del granjero va con los de brazos: lo que limita es el agarre. */
export const GRUPOS: { id: string; nombre: string; foto: string; tiene: (e: Ejercicio) => boolean }[] = [
  { id: 'pierna', nombre: 'Piernas y glúteos', foto: 'prensa-piernas', tiene: (e) => ['rodilla', 'bisagra'].includes(e.patron) || e.id === 'elevacion-gemelos' },
  { id: 'torso', nombre: 'Pecho, espalda y brazos', foto: 'press-pecho-maquina', tiene: (e) => /^(empuje|traccion)/.test(e.patron) || (e.patron === 'accesorio' && e.id !== 'elevacion-gemelos') },
  { id: 'abdomen', nombre: 'Abdomen', foto: 'plancha-frontal', tiene: (e) => e.patron === 'tronco' },
  { id: 'cardio', nombre: 'Cardio y estiramientos', foto: 'bici-estatica', tiene: (e) => ['cardio', 'movilidad'].includes(e.patron) },
]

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
