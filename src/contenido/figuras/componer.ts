/** Compone el SVG final de cada posición a partir de la postura y su equipo. */
import { ALTO, ANCHO, COLOR, dibujar, suelo, type Articulaciones } from './maniqui.ts'
import { FIGURAS } from './poses.ts'

export function componerSvg(id: string): [string, string] {
  const f = FIGURAS[id]
  if (!f) throw new Error(`Falta la figura de «${id}»`)
  const d = f.poses.map((p, i) => dibujar(p, f.k, f.musculos, `${id}-${i + 1}`))
  const juntas = d.map((x) => x.j) as [Articulaciones, Articulaciones]
  return [0, 1].map((i) => {
    const { lejos, centro, cerca } = d[i]!
    const [pierna, brazo] = cerca.split('\u0000')
    const e = f.equipo?.(juntas[i]!, i as 0 | 1) ?? {}
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ANCHO} ${ALTO}" width="${ANCHO}" height="${ALTO}">` +
      `<rect width="${ANCHO}" height="${ALTO}" fill="${COLOR.fondo}"/>` +
      suelo() + (e.detras ?? '') + lejos + centro + pierna + (e.medio ?? '') + brazo + (e.delante ?? '') +
      (i === 1 ? f.recorrido(juntas[0], juntas[1]) : '') +
      '</svg>\n'
    )
  }) as [string, string]
}
