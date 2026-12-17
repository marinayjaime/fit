import type { EtiquetaReceta, LineaReceta, Receta, Sustitucion } from '../dominio/tipos.ts'
import { ingredientePorId } from './ingredientes.ts'
import { PASOS_VARIANTE } from './pasos-variantes.ts'

/** Línea de receta, siempre en la unidad canónica del ingrediente. */
export const l = (ingrediente: string, cantidad: number, nota?: string): LineaReceta =>
  nota ? { ingrediente, cantidad, nota } : { ingrediente, cantidad }

export const s = (de: string, a: string, factor: number, nota?: string): Sustitucion =>
  nota ? { de, a, factor, nota } : { de, a, factor }

export const PAN_SG = s('pan-integral', 'pan-sin-gluten', 1)
export const AVENA_SG = s('avena', 'avena-sin-gluten', 1)
export const PASTA_SG = s('pasta-integral', 'pasta-sin-gluten', 1, 'Sigue el tiempo de cocción del paquete.')

/** Las etiquetas se calculan a partir de los ingredientes para que no puedan contradecirlos. */
export function receta(datos: Omit<Receta, 'etiquetas' | 'racionesBase'>, festiva = false): Receta {
  const grupos = new Set(
    datos.ingredientes.map(({ ingrediente }) => {
      const i = ingredientePorId[ingrediente]
      if (!i) throw new Error(`${datos.id}: no existe el ingrediente «${ingrediente}»`)
      return i.grupo
    }),
  )
  const carne = grupos.has('carne-blanca') || grupos.has('carne-roja')
  const pescado = grupos.has('pescado')
  const etiquetas: EtiquetaReceta[] = []
  if (!carne && !pescado) {
    etiquetas.push('vegetariana')
    if (!grupos.has('huevo') && !grupos.has('lacteo')) etiquetas.push('vegana')
  }
  if (pescado) etiquetas.push('pescado')
  if (carne) etiquetas.push('carne')
  if (datos.minutosTotales <= 20) etiquetas.push('rapida')
  if (festiva) etiquetas.push('festiva')
  const variantes = PASOS_VARIANTE[datos.id] ?? {}
  const sustituciones = datos.sustituciones.map((x) => { const pasos = variantes[`${x.de}>${x.a}`]; return pasos ? { ...x, pasos } : x })
  return { ...datos, sustituciones, racionesBase: 2, etiquetas }
}
