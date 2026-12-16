import type { DiaSemana, FechaCivil } from './tipos.ts'

/**
 * Las fechas civiles se operan como días enteros en UTC solo para la aritmética:
 * nunca se interpretan como un instante, así que ni el horario de verano ni la
 * zona del móvil las desplazan.
 */
export const ZONA = 'Europe/Madrid'
export const INICIO_PROGRAMA: FechaCivil = '2026-12-21'
const MS_DIA = 86_400_000

export function esFechaCivil(v: unknown): v is FechaCivil {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  return desdeDias(aDias(v)) === v
}

function aDias(f: FechaCivil): number {
  const [a, m, d] = f.split('-').map(Number) as [number, number, number]
  return Math.round(Date.UTC(a, m - 1, d) / MS_DIA)
}

function desdeDias(n: number): FechaCivil {
  return new Date(n * MS_DIA).toISOString().slice(0, 10)
}

export const sumarDias = (f: FechaCivil, n: number): FechaCivil => desdeDias(aDias(f) + n)
export const diasEntre = (desde: FechaCivil, hasta: FechaCivil): number => aDias(hasta) - aDias(desde)

/** 1970-01-01 fue jueves (3 con lunes = 0). */
export const diaSemana = (f: FechaCivil): DiaSemana => ((((aDias(f) + 3) % 7) + 7) % 7) as DiaSemana
export const lunesDe = (f: FechaCivil): FechaCivil => sumarDias(f, -diaSemana(f))
export const diaDeSemana = (lunes: FechaCivil, dia: DiaSemana): FechaCivil => sumarDias(lunes, dia)
export const diasDeSemana = (lunes: FechaCivil): FechaCivil[] => Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))

const partes = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' })
/** Día civil en Madrid para un instante dado. */
export const fechaEnMadrid = (instante: Date): FechaCivil => partes.format(instante)

type Formato = 'largo' | 'medio' | 'corto' | 'mes' | 'dia-mes'
const FORMATOS: Record<Formato, Intl.DateTimeFormatOptions> = {
  largo: { weekday: 'long', day: 'numeric', month: 'long' },
  medio: { weekday: 'short', day: 'numeric', month: 'short' },
  corto: { day: 'numeric', month: 'short' },
  mes: { month: 'long', year: 'numeric' },
  'dia-mes': { day: 'numeric', month: 'long', year: 'numeric' },
}
export function formatear(f: FechaCivil, formato: Formato = 'largo'): string {
  return new Intl.DateTimeFormat('es-ES', { ...FORMATOS[formato], timeZone: 'UTC' }).format(new Date(aDias(f) * MS_DIA))
}

export const NOMBRE_DIA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'] as const
export const LETRA_DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const

export function listaDias(dias: readonly DiaSemana[]): string {
  return enumerar(dias.map((d) => NOMBRE_DIA[d]))
}

export function enumerar(xs: readonly string[]): string {
  if (xs.length <= 1) return xs[0] ?? ''
  return `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`
}

/** Rejilla de semanas completas que cubre el mes `YYYY-MM`. */
export function semanasDelMes(mes: string): FechaCivil[] {
  const primero = `${mes}-01`
  const salida: FechaCivil[] = []
  for (let l = lunesDe(primero); l.slice(0, 7) <= mes; l = sumarDias(l, 7)) salida.push(l)
  return salida
}

export function mesVecino(mes: string, delta: number): string {
  const [a, m] = mes.split('-').map(Number) as [number, number]
  const t = a * 12 + (m - 1) + delta
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`
}

/** Festivos de ámbito nacional del primer bloque y del resto de 2027 con fecha fija. */
const FESTIVOS: Record<string, string> = {
  '12-25': 'Navidad',
  '01-01': 'Año Nuevo',
  '01-06': 'Reyes',
  '05-01': 'Día del Trabajo',
  '08-15': 'Asunción',
  '10-12': 'Fiesta Nacional',
  '11-01': 'Todos los Santos',
  '12-06': 'Constitución',
  '12-08': 'Inmaculada',
}
export const festivo = (f: FechaCivil): string | null => FESTIVOS[f.slice(5)] ?? null
