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

export const MINIMO_TENDENCIA = 4
/**
 * Media móvil de las últimas 4 mediciones. Solo a partir de 4: con menos, una
 * variación normal de un día para otro parecería una tendencia.
 */
export function tendencia(puntos: readonly Punto[]): Punto[] | null {
  if (puntos.length < MINIMO_TENDENCIA) return null
  return puntos.slice(MINIMO_TENDENCIA - 1).map((p, i) => {
    const valor = puntos.slice(i, i + MINIMO_TENDENCIA).reduce((s, x) => s + x.valor, 0) / MINIMO_TENDENCIA
    return { fecha: p.fecha, valor: Math.round(valor * 10) / 10, etiqueta: '' }
  })
}

/** CSV con separador «;» y BOM para que Excel en español lo abra bien. Neutraliza fórmulas. */
export function csv(cabeceras: string[], filas: readonly (readonly (string | number | null | undefined | boolean)[])[]): string {
  const celda = (v: string | number | null | undefined | boolean): string => {
    if (v === null || v === undefined) return ''
    if (typeof v === 'number') return String(v).replace('.', ',')
    if (typeof v === 'boolean') return v ? 'sí' : 'no'
    const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
    return /[;"\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
  }
  return `\uFEFF${[cabeceras, ...filas].map((f) => f.map(celda).join(';')).join('\r\n')}\r\n`
}

/** Temporizador por marca temporal: correcto aunque el móvil haya estado bloqueado. */
export interface Temporizador { total: number; finMs: number | null; restanteMs: number }
export const tempIniciar = (segundos: number, ahora: number): Temporizador => ({ total: segundos, finMs: ahora + segundos * 1000, restanteMs: segundos * 1000 })
export const tempRestante = (t: Temporizador, ahora: number): number => Math.max(0, t.finMs === null ? t.restanteMs : t.finMs - ahora)
export const tempPausar = (t: Temporizador, ahora: number): Temporizador => ({ ...t, restanteMs: tempRestante(t, ahora), finMs: null })
export const tempSeguir = (t: Temporizador, ahora: number): Temporizador => ({ ...t, finMs: ahora + t.restanteMs })
