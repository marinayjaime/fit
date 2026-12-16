import type { FechaCivil, Slug } from '../dominio/tipos.ts'
import { fechaEnMadrid } from '../dominio/fechas.ts'

/** Lo fija Vite al compilar: en producción, el código de la demo no se incluye. */
export const ES_DEMO: boolean = __FIT_DEMO__
/** Claves separadas: la demo y producción nunca comparten almacenamiento. */
export const PREFIJO = ES_DEMO ? 'fit-demo' : 'fit'

export const esSlug = (v: unknown): v is Slug => v === 'marina' || v === 'jaime'
export const NOMBRES: Record<Slug, string> = { marina: 'Marina', jaime: 'Jaime' }

const RELOJ = `${PREFIJO}:reloj`
/** La demo permite simular la fecha; producción usa siempre la real. */
export function ahora(): Date {
  const real = new Date()
  const simulada = ES_DEMO ? leer<string>(RELOJ) : null
  return simulada ? new Date(`${simulada}T${real.toISOString().slice(11)}`) : real
}
export const hoy = (): FechaCivil => fechaEnMadrid(ahora())
export const simularFecha = (f: FechaCivil | null): void => { guardarLocal(RELOJ, f) }
export const fechaSimulada = (): FechaCivil | null => (ES_DEMO ? leer<string>(RELOJ) : null)

export function leer<T>(clave: string): T | null {
  try {
    const v = localStorage.getItem(clave)
    return v === null ? null : (JSON.parse(v) as T)
  } catch { return null }
}
export function guardarLocal(clave: string, valor: unknown): boolean {
  try {
    if (valor === null) localStorage.removeItem(clave)
    else localStorage.setItem(clave, JSON.stringify(valor))
    return true
  } catch { return false }
}

export const estaConectado = (): boolean => typeof navigator === 'undefined' || navigator.onLine !== false
