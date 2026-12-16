import type { FechaCivil, Ingrediente, Seccion, TipoComida, Unidad } from './tipos.ts'
import { sumarDias } from './fechas.ts'
import { consumo, lineasDe, num, type Cocina, type Menu } from './menu.ts'

export interface Articulo {
  id: string; semana: FechaCivil; origen: 'menu' | 'manual'; ingrediente: string | null; nombre: string | null; cantidadTexto: string | null
  seccion: Seccion; estado: 'pendiente' | 'tenemos' | 'carro'; cubierta: number | null; rev: number
}

export interface Necesidad { ingrediente: Ingrediente; cantidad: number; recetas: string[] }

/**
 * Suma los ingredientes de lo que se cocina en la semana. Cada preparación
 * cuenta una vez, aunque sus raciones se coman otro día. Las raciones de quien
 * come fuera no existen; las variantes usan sus propios ingredientes.
 */
export function necesidades(menu: Menu, semana: FechaCivil, tipos: readonly TipoComida[], cocina: Cocina): Necesidad[] {
  const suma = new Map<string, { cantidad: number; recetas: Set<string> }>()
  const anadir = (id: string, cantidad: number, receta: string) => {
    const x = suma.get(id) ?? { cantidad: 0, recetas: new Set<string>() }
    x.cantidad += cantidad
    x.recetas.add(receta)
    suma.set(id, x)
  }
  for (const p of menu.preparaciones) {
    if (p.fecha < semana || p.fecha > sumarDias(semana, 6) || !tipos.includes(p.tipo)) continue
    const r = cocina.recetas[p.receta]
    if (!r) continue
    const pedidas = consumo(menu, p.id)
    // Si falta cocinar, la compra cubre lo que de verdad se cocina; el conflicto se avisa en el menú.
    const escala = pedidas > p.raciones ? p.raciones / pedidas : 1
    for (const a of menu.asignaciones.filter((x) => x.preparacion === p.id))
      for (const l of lineasDe(r, a.raciones * escala, a.sustituciones)) anadir(l.ingrediente, l.cantidad, r.nombre)
    const extra = p.raciones - pedidas
    if (extra > 0) for (const l of lineasDe(r, extra)) anadir(l.ingrediente, l.cantidad, r.nombre)
  }
  return [...suma].filter(([id]) => cocina.ingredientes[id]).map(([id, x]) => ({ ingrediente: cocina.ingredientes[id]!, cantidad: Math.round(x.cantidad * 100) / 100, recetas: [...x.recetas].sort() }))
}

export interface LineaCompra {
  clave: string
  nombre: string
  cantidad: string
  seccion: Seccion
  estado: Articulo['estado']
  /** Lo que falta desde que se marcó, si la necesidad ha subido. */
  falta: string | null
  envase?: string
  notaPeso?: string
  recetas: string[]
  basico: boolean
  necesaria: number | null
  articulo: Articulo | null
}

export const ORDEN_SECCIONES: Seccion[] = ['fruta-verdura', 'legumbres-despensa', 'frigorifico', 'carne-pescado', 'congelados', 'otros']

export function listaCompra(nec: readonly Necesidad[], articulos: readonly Articulo[], semana: FechaCivil): LineaCompra[] {
  const guardados = articulos.filter((a) => a.semana === semana)
  const delMenu = nec.map((n): LineaCompra => {
    const a = guardados.find((x) => x.origen === 'menu' && x.ingrediente === n.ingrediente.id) ?? null
    const marcado = a && a.estado !== 'pendiente'
    const falta = marcado && a.cubierta !== null && n.cantidad - a.cubierta > 0.5 ? n.cantidad - a.cubierta : 0
    const i = n.ingrediente
    return {
      clave: i.id, nombre: i.nombre, cantidad: formatearCantidad(n.cantidad, i.unidad), seccion: i.seccion, estado: a?.estado ?? 'pendiente',
      falta: falta ? formatearCantidad(falta, i.unidad) : null, recetas: n.recetas, basico: !!i.basico, necesaria: n.cantidad, articulo: a,
      ...(i.envase ? { envase: i.envase } : {}), ...(i.notaPeso ? { notaPeso: i.notaPeso } : {}),
    }
  })
  const manuales = guardados.filter((a) => a.origen === 'manual').map((a): LineaCompra => ({
    clave: a.id, nombre: a.nombre ?? '', cantidad: a.cantidadTexto ?? '', seccion: a.seccion, estado: a.estado, falta: null, recetas: [], basico: false, necesaria: null, articulo: a,
  }))
  return [...delMenu, ...manuales].sort((a, b) => ORDEN_SECCIONES.indexOf(a.seccion) - ORDEN_SECCIONES.indexOf(b.seccion) || a.nombre.localeCompare(b.nombre, 'es'))
}

/** Normaliza solo unidades compatibles: g→kg y ml→l. Las piezas se redondean hacia arriba: no se compra media. */
export function formatearCantidad(n: number, u: Unidad): string {
  if (u === 'ud') return `${num(Math.ceil(n - 0.01))} ud`
  const v = n < 10 ? Math.max(1, Math.round(n)) : Math.ceil(Math.round(n * 10) / 10 / 5) * 5
  if (v >= 1000) return `${num(Math.round(v / 10) / 100)} ${u === 'g' ? 'kg' : 'l'}`
  return `${num(v)} ${u}`
}

export function textoCompra(lineas: readonly LineaCompra[], nombres: Record<Seccion, string>, titulo: string): string {
  const bloques = ORDEN_SECCIONES.map((s) => {
    const xs = lineas.filter((l) => l.seccion === s && (l.estado === 'pendiente' || l.falta))
    return xs.length ? `${nombres[s].toUpperCase()}\n${xs.map((l) => `- ${l.nombre}${l.falta ?? l.cantidad ? `: ${l.falta ?? l.cantidad}` : ''}`).join('\n')}` : ''
  }).filter(Boolean)
  return [titulo, ...bloques].join('\n\n')
}
