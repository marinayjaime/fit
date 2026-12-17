import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Datos, Entreno } from '../datos/almacen.ts'
import { listaCompra, necesidades, type LineaCompra } from '../dominio/compra.ts'
import { cosasDe, enCarro, porEstado } from './compra-cosas.ts'
import { TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { acuerdoSugerido, divergencias, proponerMenu, revisarRestricciones, type Cambio, type PreferenciasCocina, type Propuesta, type Restricciones } from '../dominio/menu.ts'
import { fusionar, type Contexto, type Fusion } from '../dominio/planificacion.ts'
import type { Valoracion } from '../dominio/ajuste.ts'
import { pesoSugerido, type PesoSugerido } from '../dominio/cargas.ts'
import { generarPlan, nivelDe, SEMANAS_BLOQUE } from '../dominio/entreno.ts'
import { ultimaComparable } from '../dominio/progreso.ts'
import { ajustarSemana } from '../dominio/semana.ts'
import { diasEntre, lunesDe, sumarDias } from '../dominio/fechas.ts'
import type { Ejercicio, FechaCivil, ItemSesion, ModoSemana, PlanGenerado, Respuestas, RespuestasNutricion } from '../dominio/tipos.ts'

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

export function preferenciasDe(d: Datos, usuario: string, n: RespuestasNutricion): PreferenciasCocina {
  return acuerdoDe(d, usuario, n)?.valor ?? { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad }
}

/**
 * Los criterios de cocina de casa: si las dos personas respondieron distinto, lo acordado o un punto medio.
 * Solo en aquello en lo que no coinciden: un acuerdo antiguo no pasa por encima de lo que responden ahora.
 */
export function acuerdoDe(d: Datos, usuario: string, n: RespuestasNutricion): { mias: PreferenciasCocina; suyas: PreferenciasCocina; valor: PreferenciasCocina } | null {
  const mias = { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad }
  const suyas = d.cocina.find((c) => c.usuario !== usuario)
  if (!suyas) return null
  const dif = divergencias(mias, suyas)
  if (!dif.minutos && !dif.presupuesto && !dif.modalidad) return null
  const pacto = d.acuerdo ?? acuerdoSugerido(mias, suyas)
  return { mias, suyas, valor: { minutos: dif.minutos ? pacto.minutos : mias.minutos, presupuesto: dif.presupuesto ? pacto.presupuesto : mias.presupuesto, modalidad: dif.modalidad ? pacto.modalidad : mias.modalidad } }
}

export function previsualizarMenu(d: Datos, usuario: string, n: RespuestasNutricion, desde: FechaCivil, semanas: number, x: {
  provisional?: boolean; rehacer?: boolean
  /** Desde qué día se vuelven a revisar mis platos: los de esta semana no esperan a que empiece el plan nuevo. */
  hoy?: FechaCivil
  /** Restricciones con las que se aceptaron los platos de ahora. */
  antes?: Restricciones | undefined
} = {}): Propuesta {
  const p = proponerMenu({
    hogar: d.hogar.id, usuario, otros: d.miembros.filter((m) => m.id !== usuario).map((m) => ({ id: m.id, evitar: d.cocina.find((c) => c.usuario === m.id)?.evitar ?? null })),
    desde, semanas: Array.from({ length: semanas }, (_, i) => sumarDias(lunesDe(desde), i * 7)), respuestas: n, preferencias: preferenciasDe(d, usuario, n), actual: d.menu, cocina: COCINA, racionProvisional: !!x.provisional, rehacer: !!x.rehacer, ...(x.antes ? { antes: x.antes } : {}),
  })
  return x.hoy && x.hoy < desde ? { ...p, menu: revisarRestricciones(p.menu, usuario, n.restricciones, COCINA, x.hoy, x.antes) } : p
}

const nombreDe = (id: string): string => COCINA.ingredientes[id]!.nombre
/** «merluza en vez de salmón». */
export const textoCambios = (cs: readonly Cambio[]): string => cs.map((c) => `${nombreDe(c.a)} en vez de ${nombreDe(c.de)}`).join('; ')
/** «con merluza», para distinguir una ración de otra del mismo plato. */
export const conCambios = (cs: readonly Cambio[]): string => (cs.length ? `con ${cs.map((c) => nombreDe(c.a)).join(' y ')}` : '')

/** El día del primer entreno: el primero que la persona eligió, no el lunes en que arranca el programa. */
export const primerEntreno = (d: Datos, desde: FechaCivil = ''): FechaCivil => d.sesiones.map((s) => s.fecha).filter((f) => f >= desde).sort()[0] ?? (desde || d.hogar.inicio)

/** La lista de una semana y cuántas cosas quedan por comprar. La usan Compra, Menú y Hoy, para que digan lo mismo. */
export function compraDe(d: Datos, semana: FechaCivil): { lineas: LineaCompra[]; porComprar: number; texto: string } {
  const lineas = listaCompra(necesidades(d.menu, semana, TIPOS_COMIDA, COCINA), d.articulos, semana, COCINA.ingredientes)
  const elegidas = cosasDe(lineas).flatMap(porEstado)
  const porComprar = elegidas.filter((c) => !enCarro(c)).length
  return { lineas, porComprar, texto: !elegidas.length ? 'El carrito está vacío' : porComprar ? `${porComprar} por comprar` : 'Ya lo tenéis todo' }
}

export const dosisTexto = (i: ItemSesion, e: Ejercicio): string => {
  const rango = i.min === i.max ? `${i.max}` : `${i.min}-${i.max}`
  const u = e.medida === 'segundos' ? ' s' : e.medida === 'minutos' ? ' min' : ' rep.'
  return `${i.series > 1 ? `${i.series} × ` : ''}${rango}${u}${e.porLado ? ' por lado' : ''}`
}

/** El peso para hoy: el de la última vez, uno más si se quedó corto o, la primera, uno para empezar. */
export const pesoDeHoy = (d: Datos, i: ItemSesion, e: Ejercicio, entreno = ''): PesoSugerido | null =>
  pesoSugerido(e, i, nivelDe(d.confirmadas!.entreno), d.medidas.filter((m) => m.tipo === 'peso').at(-1)?.valor, ultimaComparable(d.series, d.entrenos, e.id, entreno)?.series)

export const VALORACIONES: [Valoracion, string][] = [['facil', 'Demasiado fácil'], ['justo', 'Justo'], ['exigente', 'Demasiado exigente']]

export const entrenoDe = (d: Datos, sesionId: string): Entreno | undefined => d.entrenos.find((e) => e.sesionId === sesionId)
export const semanaTexto = (lunes: FechaCivil): string => {
  const f = (x: FechaCivil, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...o, timeZone: 'UTC' }).format(new Date(`${x}T00:00:00Z`))
  const fin = sumarDias(lunes, 6)
  return lunes.slice(0, 7) === fin.slice(0, 7) ? `${Number(lunes.slice(8))}-${f(fin, { day: 'numeric', month: 'long' })}` : `${f(lunes, { day: 'numeric', month: 'short' })} – ${f(fin, { day: 'numeric', month: 'short' })}`
}
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
