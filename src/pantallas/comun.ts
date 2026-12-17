import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Datos, Entreno } from '../datos/almacen.ts'
import { listaCompra, necesidades, type LineaCompra } from '../dominio/compra.ts'
import { cosasDe, enCarro, lineasPorComprar } from './compra-cosas.ts'
import { TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { acuerdoSugerido, divergencias, proponerMenu, type Menu, type PreferenciasCocina, type Propuesta } from '../dominio/menu.ts'
import { fusionar, type Contexto, type Fusion } from '../dominio/planificacion.ts'
import { generarPlan, SEMANAS_BLOQUE } from '../dominio/entreno.ts'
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
  const propias = { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad }
  return d.cocina.some((c) => c.usuario !== usuario) && d.acuerdo ? d.acuerdo : propias
}

/** Los criterios de cocina de casa: si las dos personas respondieron distinto, lo acordado o un punto medio. */
export function acuerdoDe(d: Datos, usuario: string, n: RespuestasNutricion): { mias: PreferenciasCocina; suyas: PreferenciasCocina; valor: PreferenciasCocina } | null {
  const mias = { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad }
  const suyas = d.cocina.find((c) => c.usuario !== usuario)
  if (!suyas) return null
  const dif = divergencias(mias, suyas)
  return dif.minutos || dif.presupuesto || dif.modalidad ? { mias, suyas, valor: d.acuerdo ?? acuerdoSugerido(mias, suyas) } : null
}

export function previsualizarMenu(d: Datos, usuario: string, n: RespuestasNutricion, desde: FechaCivil, semanas: number, provisional = false, actual: Menu = d.menu, rehacer = false): Propuesta {
  return proponerMenu({
    hogar: d.hogar.id, usuario, otros: d.miembros.filter((m) => m.id !== usuario).map((m) => ({ id: m.id, evitar: d.cocina.find((c) => c.usuario === m.id)?.evitar ?? null })),
    desde, semanas: Array.from({ length: semanas }, (_, i) => sumarDias(lunesDe(desde), i * 7)), respuestas: n, preferencias: preferenciasDe(d, usuario, n), actual, cocina: COCINA, racionProvisional: provisional, rehacer,
  })
}

/** El día del primer entreno: el primero que la persona eligió, no el lunes en que arranca el programa. */
export const primerEntreno = (d: Datos): FechaCivil => d.sesiones.map((s) => s.fecha).sort()[0] ?? d.hogar.inicio

/** La lista de una semana y cuántas cosas quedan por comprar. La usan Compra, Menú y Hoy, para que digan lo mismo. */
export function compraDe(d: Datos, semana: FechaCivil): { lineas: LineaCompra[]; porComprar: number; texto: string } {
  const lineas = listaCompra(necesidades(d.menu, semana, TIPOS_COMIDA, COCINA), d.articulos, semana)
  const elegidas = cosasDe(lineas).filter((c) => lineasPorComprar(c).length > 0)
  const porComprar = elegidas.filter((c) => !enCarro(c)).length
  return { lineas, porComprar, texto: !elegidas.length ? 'La lista está vacía' : porComprar ? `${porComprar} por comprar` : 'Todo en el carro' }
}

export const dosisTexto = (i: ItemSesion, e: Ejercicio): string => {
  const rango = i.min === i.max ? `${i.max}` : `${i.min}-${i.max}`
  const u = e.medida === 'segundos' ? ' s' : e.medida === 'minutos' ? ' min' : ' rep.'
  return `${i.series > 1 ? `${i.series} × ` : ''}${rango}${u}${e.porLado ? ' por lado' : ''}`
}

export const entrenoDe = (d: Datos, sesionId: string): Entreno | undefined => d.entrenos.find((e) => e.sesionId === sesionId)
export const semanaTexto = (lunes: FechaCivil): string => {
  const f = (x: FechaCivil, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...o, timeZone: 'UTC' }).format(new Date(`${x}T00:00:00Z`))
  const fin = sumarDias(lunes, 6)
  return lunes.slice(0, 7) === fin.slice(0, 7) ? `${Number(lunes.slice(8))}-${f(fin, { day: 'numeric', month: 'long' })}` : `${f(lunes, { day: 'numeric', month: 'short' })} – ${f(fin, { day: 'numeric', month: 'short' })}`
}
export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

export function descargar(nombre: string, contenido: string, tipo: string): void {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 5000)
}
