import { INGREDIENTES } from '../contenido/ingredientes.ts'
import { FRECUENTES, PRODUCTO, productoPorNombre, type Producto } from '../contenido/mercadona.ts'
import { ORDEN_SECCIONES, type LineaCompra } from '../dominio/compra.ts'
import type { Seccion } from '../dominio/tipos.ts'

/** Lo que se ve como una tarjeta: un producto, aunque lo pidan a la vez el menú y alguien a mano. */
export interface Cosa { id: string; nombre: string; producto?: Producto | undefined; ingrediente?: string | undefined; seccion: Seccion; buscar: string; lineas: LineaCompra[] }

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Lo fresco va delante; la despensa, que es larga, al final. */
export const ORDEN_COMPRA: Seccion[] = [...new Set<Seccion>([...FRECUENTES.map((f) => f.seccion), ...ORDEN_SECCIONES])]

export const productoDe = (l: LineaCompra): Producto | undefined => PRODUCTO[l.clave] ?? productoPorNombre[l.nombre]
export const nombreDe = (l: LineaCompra): string => productoDe(l)?.nombre ?? mayuscula(l.nombre)

/** Está en la lista solo si alguien lo ha elegido. Que lo pida el menú no basta: eso solo se señala. */
export const enLista = (l: LineaCompra): boolean => !!l.articulo && l.estado !== 'tenemos'
export const lineasPorComprar = (c: Cosa): LineaCompra[] => c.lineas.filter(enLista)
export const enCarro = (c: Cosa): boolean => { const xs = lineasPorComprar(c); return xs.length > 0 && xs.every((l) => l.estado === 'carro' && !l.falta) }
export const esManual = (l: LineaCompra): boolean => l.articulo?.origen === 'manual'

export function cosasDe(lineas: readonly LineaCompra[]): Cosa[] {
  const r = new Map<string, Cosa>()
  for (const l of lineas) {
    const producto = productoDe(l)
    const id = producto?.enlace ?? l.clave
    const c = r.get(id) ?? { id, nombre: nombreDe(l), producto, seccion: l.seccion, buscar: '', lineas: [] }
    c.lineas.push(l)
    c.buscar += ` ${norm(`${c.nombre} ${l.nombre}`)}`
    if (!esManual(l)) { c.ingrediente ??= l.clave; c.seccion = l.seccion }
    r.set(id, c)
  }
  return [...r.values()]
}

const FRECUENTE: Cosa[] = FRECUENTES.flatMap((f) => f.productos.map((p) => ({ id: p.enlace, nombre: p.nombre, producto: p, seccion: f.seccion, buscar: norm(p.nombre), lineas: [] })))
const DE_RECETAS: Cosa[] = INGREDIENTES.flatMap((i) => { const p = PRODUCTO[i.id]; return p ? [{ id: p.enlace, nombre: p.nombre, producto: p, ingrediente: i.id, seccion: i.seccion, buscar: norm(`${p.nombre} ${i.nombre}`), lineas: [] }] : [] })

/** Todo lo que se puede elegir: los productos frecuentes, estén o no en la lista, y lo demás que pide el menú. Al buscar, también el resto de ingredientes. */
export function estanteria(lineas: readonly LineaCompra[], buscar = ''): Cosa[] {
  const puestas = new Map(cosasDe(lineas).map((c) => [c.id, c]))
  const r = new Map<string, Cosa>()
  const buscado = norm(buscar.trim())
  for (const c of [...FRECUENTE, ...puestas.values(), ...(buscado ? DE_RECETAS : [])]) if (!r.has(c.id)) r.set(c.id, puestas.get(c.id) ?? c)
  const xs = [...r.values()]
  return buscado ? xs.filter((c) => buscado.split(/\s+/).every((x) => `${c.buscar} ${norm(c.nombre)}`.includes(x))) : xs
}
export const porSecciones = (cosas: readonly Cosa[]): { seccion: Seccion; cosas: Cosa[] }[] =>
  ORDEN_COMPRA.map((seccion) => ({ seccion, cosas: cosas.filter((c) => c.seccion === seccion) })).filter((g) => g.cosas.length > 0)
