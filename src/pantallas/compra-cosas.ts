import { INGREDIENTES } from '../contenido/ingredientes.ts'
import { FRECUENTES, OTROS, PRODUCTO, productoPorNombre, type Producto } from '../contenido/mercadona.ts'
import { ORDEN_SECCIONES, type LineaCompra } from '../dominio/compra.ts'
import type { Seccion } from '../dominio/tipos.ts'

/** Lo que se ve como una tarjeta: un producto, aunque lo pidan a la vez el menú y alguien a mano. */
export interface Cosa { id: string; nombre: string; producto?: Producto | undefined; ingrediente?: string | undefined; seccion: Seccion; buscar: string; lineas: LineaCompra[] }

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** En la tarjeta va el nombre corto, pero se encuentra también por el completo, que es el de la dirección de su ficha. */
const completo = (p: Producto | undefined): string => p?.enlace.split('/').at(-1)!.replaceAll('-', ' ') ?? ''

/** Lo fresco va delante; la despensa, que es larga, al final. */
export const ORDEN_COMPRA: Seccion[] = [...new Set<Seccion>([...FRECUENTES.map((f) => f.seccion), ...ORDEN_SECCIONES])]

export const productoDe = (l: LineaCompra): Producto | undefined => PRODUCTO[l.clave] ?? productoPorNombre[l.nombre]
export const nombreDe = (l: LineaCompra): string => productoDe(l)?.nombre ?? mayuscula(l.nombre)

/** Está en el Carrito solo si alguien lo ha elegido. Que lo pida el menú no basta: eso solo se señala. */
export const enLista = (l: LineaCompra): boolean => !!l.articulo && l.estado !== 'tenemos'
export const lineasPorComprar = (c: Cosa): LineaCompra[] => c.lineas.filter(enLista)
export const enCarro = (c: Cosa): boolean => { const xs = lineasPorComprar(c); return xs.length > 0 && xs.every((l) => l.estado === 'carro' && !l.falta) }
/** Alguna línea la pide el menú de ahora. */
export const delMenu = (c: Cosa): boolean => c.lineas.some((l) => !esManual(l) && !l.sobra)
/** Si el menú lo pide ahora, no lo es, aunque alguien lo mantuviera antes. */
export const esManual = (l: LineaCompra): boolean => l.articulo?.origen === 'manual' && l.necesaria === null
/** Lo que alguien añade por su cuenta, con su contador. Lo que se mantuvo del menú va aparte, con la cantidad que tenía. */
export const esExtra = (l: LineaCompra): boolean => esManual(l) && !l.articulo?.ingrediente
/** En el Carrito, lo que falta y lo que ya se ha cogido del mismo producto se ven por separado. */
export function porEstado(c: Cosa): Cosa[] {
  const xs = lineasPorComprar(c), dentro = xs.filter((l) => l.estado === 'carro' && !l.falta)
  return [xs.filter((l) => !dentro.includes(l)), dentro].filter((ls) => ls.length > 0).map((lineas) => ({ ...c, lineas }))
}

/** Un ingrediente sin ficha en la tienda, apuntado a mano, es la misma tarjeta que ese ingrediente. */
const SIN_FICHA = new Map(INGREDIENTES.filter((i) => !PRODUCTO[i.id]).map((i) => [mayuscula(i.nombre), i.id]))
const idDe = (l: LineaCompra): string => productoDe(l)?.enlace ?? (esManual(l) ? SIN_FICHA.get(l.nombre) : undefined) ?? l.clave

export function cosasDe(lineas: readonly LineaCompra[]): Cosa[] {
  const r = new Map<string, Cosa>()
  for (const l of lineas) {
    const producto = productoDe(l)
    const id = idDe(l)
    const c = r.get(id) ?? { id, nombre: nombreDe(l), producto, seccion: l.seccion, buscar: '', lineas: [] }
    c.lineas.push(l)
    c.buscar += ` ${norm(`${c.nombre} ${completo(producto)} ${l.nombre}`)}`
    if (!esManual(l)) { c.ingrediente ??= l.clave; c.seccion = l.seccion } else c.ingrediente ??= l.articulo?.ingrediente ?? (id !== l.clave && !producto ? id : undefined)
    r.set(id, c)
  }
  return [...r.values()]
}

const FRECUENTE: Cosa[] = FRECUENTES.flatMap((f) => f.productos.map((p) => ({ id: p.enlace, nombre: p.nombre, producto: p, seccion: f.seccion, buscar: norm(`${p.nombre} ${completo(p)}`), lineas: [] })))
const DE_RECETAS: Cosa[] = INGREDIENTES.filter((i) => !i.retirado).flatMap((i) => { const p = PRODUCTO[i.id]; const nombre = p?.nombre ?? mayuscula(i.nombre); return [{ id: p?.enlace ?? i.id, nombre, producto: p, ingrediente: i.id, seccion: i.seccion, buscar: norm(`${nombre} ${completo(p)} ${i.nombre}`), lineas: [] }] })
const BASICO: Cosa[] = OTROS.flatMap((f) => f.productos.map((p) => ({ id: p.enlace, nombre: p.nombre, producto: p, seccion: f.seccion, buscar: norm(`${p.nombre} ${completo(p)} ${p.palabras}`), lineas: [] })))

/** Para que «pavo picado» encuentre «carne picada de pavo», y un singular su plural. */
const raiz = (p: string) => (p.length > 3 ? p.replace(/s$/, '').replace(/[aeo]$/, '') : p)
/** 0 si cada palabra buscada está tal cual, 0,5 si solo cambia la terminación, 1 si alguna palabra empieza así, 2 si solo la contiene. Sin coincidencia, null. */
function parecido(texto: string, buscadas: readonly string[]): number | null {
  const palabras = texto.split(/[^\p{L}\p{N}]+/u)
  const nota = Math.max(...buscadas.map((b) => (palabras.includes(b) ? 0 : palabras.some((p) => raiz(p) === raiz(b)) ? 0.5 : palabras.some((p) => p.startsWith(b)) ? 1 : texto.includes(b) ? 2 : 3)))
  return nota > 2 ? null : nota
}

/** Todo lo que se puede elegir: los productos frecuentes, estén o no en la lista, y lo demás que pide el menú. Al buscar, también el resto de ingredientes y los básicos. */
export function estanteria(lineas: readonly LineaCompra[], buscar = ''): Cosa[] {
  const puestas = new Map(cosasDe(lineas).map((c) => [c.id, c]))
  const r = new Map<string, Cosa>()
  const buscado = norm(buscar.trim())
  for (const c of [...FRECUENTE, ...puestas.values(), ...(buscado ? [...DE_RECETAS, ...BASICO] : [])]) if (!r.has(c.id)) r.set(c.id, puestas.get(c.id) ?? c)
  const xs = [...r.values()]
  if (!buscado) return xs
  const buscadas = buscado.split(/\s+/)
  const hallados = xs.flatMap((c) => { 
    // El nombre de la tarjeta pesa más que la descripción del ingrediente.
    const nota = parecido(norm(c.nombre), buscadas) ?? 3, entero = parecido(`${c.buscar} ${norm(c.nombre)}`, buscadas)
    return entero === null ? [] : [{ c, nota: Math.min(nota, entero + 0.5) }]
  }).sort((a, b) => a.nota - b.nota)
  // «sal» es sal, salsa o salmón; «ensalada» solo si no hay nada mejor.
  return hallados.filter((x) => x.nota < 2 || hallados[0]!.nota >= 2).map((x) => x.c)
}
export const porSecciones = (cosas: readonly Cosa[]): { seccion: Seccion; cosas: Cosa[] }[] =>
  ORDEN_COMPRA.map((seccion) => ({ seccion, cosas: cosas.filter((c) => c.seccion === seccion) })).filter((g) => g.cosas.length > 0)
