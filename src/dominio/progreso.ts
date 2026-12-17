import { diasEntre } from './fechas.ts'
import type { FechaCivil, ModoCarga } from './tipos.ts'

export interface SerieGuardada {
  id: string; entreno: string; clave: string; ejercicio: string; numero: number; cantidad: number | null; cargaKg: number | null
  modoCarga: ModoCarga; porLado: boolean; esfuerzo: number | null; hecha: boolean; editado: string
}
export interface Punto { fecha: FechaCivil; valor: number; etiqueta: string }

/** Mejor serie de cada día para el mismo ejercicio. Solo se comparan variantes idénticas. */
export function evolucion(series: readonly SerieGuardada[], fechaDe: (entreno: string) => FechaCivil | undefined, ejercicio: string): { medida: 'carga' | 'cantidad'; puntos: Punto[] } {
  const xs = series.filter((s) => s.ejercicio === ejercicio && s.hecha && (s.cantidad !== null || s.cargaKg !== null) && fechaDe(s.entreno))
  const medida = xs.some((s) => (s.cargaKg ?? 0) > 0) ? 'carga' : 'cantidad'
  const mejores = new Map<FechaCivil, SerieGuardada>()
  const v = (s: SerieGuardada) => (medida === 'carga' ? [s.cargaKg ?? 0, s.cantidad ?? 0] : [s.cantidad ?? 0, 0])
  for (const s of xs) {
    const f = fechaDe(s.entreno)!
    const m = mejores.get(f)
    if (!m || v(s)[0]! > v(m)[0]! || (v(s)[0] === v(m)[0] && v(s)[1]! > v(m)[1]!)) mejores.set(f, s)
  }
  const puntos = [...mejores].sort(([a], [b]) => a.localeCompare(b)).map(([fecha, s]) => ({
    fecha, valor: v(s)[0]!, etiqueta: medida === 'carga' ? `${s.cargaKg!.toLocaleString('es-ES')} kg${s.cantidad ? ` × ${s.cantidad}` : ''}` : (s.cantidad ?? 0).toLocaleString('es-ES'),
  }))
  return { medida, puntos }
}

/** Última sesión anterior con el mismo ejercicio. */
export function ultimaComparable(series: readonly SerieGuardada[], entrenos: readonly { id: string; fecha: FechaCivil }[], ejercicio: string, entrenoActual: string): { fecha: FechaCivil; series: SerieGuardada[] } | null {
  const previos = entrenos.filter((e) => e.id !== entrenoActual && series.some((s) => s.entreno === e.id && s.ejercicio === ejercicio && s.hecha)).sort((a, b) => b.fecha.localeCompare(a.fecha))
  const e = previos[0]
  return e ? { fecha: e.fecha, series: series.filter((s) => s.entreno === e.id && s.ejercicio === ejercicio && s.hecha).sort((a, b) => a.numero - b.numero) } : null
}

/** De un peso a otro, y en cuántos días. `total`: desde el primero apuntado; `tramo`: el último cambio, si hubo otros antes. */
export interface CambioPeso { de: number; a: number; dias: number }
export function cambioPeso(pesos: readonly { fecha: FechaCivil; valor: number }[]): { total: CambioPeso; tramo: CambioPeso | null } | null {
  const entre = (x: { fecha: FechaCivil; valor: number }, y: { fecha: FechaCivil; valor: number }): CambioPeso => ({ de: x.valor, a: y.valor, dias: diasEntre(x.fecha, y.fecha) })
  const primero = pesos[0], ultimo = pesos.at(-1), previo = pesos.at(-2)
  if (!primero || !ultimo || !previo) return null
  return { total: entre(primero, ultimo), tramo: pesos.length > 2 ? entre(previo, ultimo) : null }
}

/** Temporizador por marca temporal: correcto aunque el móvil haya estado bloqueado. */
export interface Temporizador { total: number; finMs: number | null; restanteMs: number }
export const tempIniciar = (segundos: number, ahora: number): Temporizador => ({ total: segundos, finMs: ahora + segundos * 1000, restanteMs: segundos * 1000 })
export const tempRestante = (t: Temporizador, ahora: number): number => Math.max(0, t.finMs === null ? t.restanteMs : t.finMs - ahora)
export const tempPausar = (t: Temporizador, ahora: number): Temporizador => ({ ...t, restanteMs: tempRestante(t, ahora), finMs: null })
export const tempSeguir = (t: Temporizador, ahora: number): Temporizador => ({ ...t, finMs: ahora + t.restanteMs })
