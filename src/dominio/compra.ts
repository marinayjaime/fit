import type { FechaCivil, Ingrediente, Seccion, TipoComida, Unidad } from './tipos.ts'
import { sumarDias } from './fechas.ts'
import { lineasDePreparacion, num, type Cocina, type Menu } from './menu.ts'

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
    if (r) for (const l of lineasDePreparacion(menu, p.id, cocina)) anadir(l.ingrediente, l.cantidad, r.nombre)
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
  /** Alguien lo eligió y el menú ya no lo pide. */
  sobra: boolean
}

export const ORDEN_SECCIONES: Seccion[] = ['fruta-verdura', 'legumbres-despensa', 'frigorifico', 'carne-pescado', 'congelados', 'otros']

/** Las piezas se comparan como se compran, enteras; para gramos y mililitros, medio de margen. */
function loQueFalta(hace: number, hay: number, u: Unidad): number {
  if (u === 'ud') return Math.max(0, piezas(hace) - piezas(hay))
  return hace - hay > 0.5 ? hace - hay : 0
}
const piezas = (n: number): number => Math.ceil(n - 0.01)

/** `ingredientes`: para seguir enseñando lo que alguien eligió aunque el menú haya dejado de pedirlo. */
export function listaCompra(nec: readonly Necesidad[], articulos: readonly Articulo[], semana: FechaCivil, ingredientes: Readonly<Record<string, Ingrediente>> = {}): LineaCompra[] {
  const guardados = articulos.filter((a) => a.semana === semana)
  const delMenu = nec.map((n): LineaCompra => {
    const a = guardados.find((x) => x.ingrediente === n.ingrediente.id) ?? null
    const marcado = a && a.estado !== 'pendiente'
    const falta = marcado && a.cubierta !== null ? loQueFalta(n.cantidad, a.cubierta, n.ingrediente.unidad) : 0
    const i = n.ingrediente
    return {
      clave: i.id, nombre: i.nombre, cantidad: formatearCantidad(n.cantidad, i.unidad), seccion: i.seccion, estado: a?.estado ?? 'pendiente',
      falta: falta ? formatearCantidad(falta, i.unidad) : null, recetas: n.recetas, basico: !!i.basico, necesaria: n.cantidad, articulo: a, sobra: false,
      ...(i.envase ? { envase: i.envase } : {}), ...(i.notaPeso ? { notaPeso: i.notaPeso } : {}),
    }
  })
  const pedidos = new Set(nec.map((n) => n.ingrediente.id))
  const elegida = (a: Articulo, i: Ingrediente): string => (a.cubierta === null ? a.cantidadTexto ?? '' : formatearCantidad(a.cubierta, i.unidad))
  // Uno manual con ingrediente es del menú, que dejó de pedirlo, y alguien lo quiso mantener. Si lo vuelve a pedir, es el mismo.
  const manuales = guardados.filter((a) => a.origen === 'manual' && !(a.ingrediente && pedidos.has(a.ingrediente))).map((a): LineaCompra => ({
    clave: a.ingrediente ?? a.id, nombre: a.nombre ?? '', cantidad: a.ingrediente && ingredientes[a.ingrediente] ? elegida(a, ingredientes[a.ingrediente]!) : a.cantidadTexto ?? '', seccion: a.seccion, estado: a.estado, falta: null, recetas: [], basico: false, necesaria: null, articulo: a, sobra: false,
  }))
  const sobrantes = guardados.flatMap((a): LineaCompra[] => {
    const i = a.origen === 'menu' && a.estado !== 'tenemos' && a.ingrediente && !pedidos.has(a.ingrediente) ? ingredientes[a.ingrediente] : undefined
    return i ? [{ clave: i.id, nombre: i.nombre, cantidad: elegida(a, i), seccion: i.seccion, estado: a.estado, falta: null, recetas: [], basico: !!i.basico, necesaria: null, articulo: a, sobra: true }] : []
  })
  return [...delMenu, ...sobrantes, ...manuales].sort((a, b) => ORDEN_SECCIONES.indexOf(a.seccion) - ORDEN_SECCIONES.indexOf(b.seccion) || a.nombre.localeCompare(b.nombre, 'es'))
}

/** Normaliza solo unidades compatibles: g→kg y ml→l. Las piezas se redondean hacia arriba: no se compra media. */
export function formatearCantidad(n: number, u: Unidad): string {
  if (u === 'ud') return `${num(piezas(n))} ud`
  const v = n < 10 ? Math.max(1, Math.round(n)) : Math.ceil(Math.round(n * 10) / 10 / 5) * 5
  if (v >= 1000) return `${num(Math.round(v / 10) / 100)} ${u === 'g' ? 'kg' : 'l'}`
  return `${num(v)} ${u}`
}
