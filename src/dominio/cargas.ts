import type { SerieGuardada } from './progreso.ts'
import type { Ejercicio, ItemSesion } from './tipos.ts'

/**
 * Peso con el que empezar cada ejercicio, como parte del peso corporal y según la
 * experiencia (empieza, a veces, con regularidad). Es un punto de partida prudente:
 * desde la segunda vez manda lo que la persona levantó.
 */
const PARTE: Record<string, [number, number, number]> = {
  'prensa-piernas': [0.5, 0.8, 1.1],
  'sentadilla-goblet': [0.12, 0.18, 0.25],
  'peso-muerto-mancuernas': [0.08, 0.13, 0.19],
  'curl-femoral-maquina': [0.2, 0.3, 0.4],
  'hip-thrust': [0.15, 0.25, 0.35],
  'press-pecho-maquina': [0.2, 0.32, 0.45],
  'press-mancuernas-banco': [0.07, 0.12, 0.17],
  'press-hombro-mancuernas': [0.05, 0.08, 0.12],
  'press-hombro-maquina': [0.13, 0.22, 0.32],
  'remo-polea': [0.25, 0.38, 0.5],
  'remo-mancuerna': [0.1, 0.15, 0.22],
  'jalon-pecho': [0.27, 0.4, 0.52],
  'press-pallof': [0.06, 0.09, 0.12],
  'paseo-granjero': [0.12, 0.18, 0.25],
}
/** Sin peso apuntado se cuenta con 60 kg. Más allá de 90 no se sube: el peso corporal deja de decir cuánto se puede levantar. */
const corporalUtil = (kg: number | null | undefined) => Math.min(90, Math.max(45, kg ?? 60))

export const llevaCarga = (e: Ejercicio): boolean => e.modoCarga === 'total' || e.modoCarga === 'por-mano'

/** Lo que se puede subir de una vez: de kilo en kilo o de dos en dos en mancuernas, 5 en máquina y 2,5 en polea. */
export const salto = (e: Ejercicio, kg: number): number => (e.equipo.includes('mancuernas') ? (kg < 10 ? 1 : 2) : e.equipo.includes('polea') ? 2.5 : 5)

/** `propio`: el que la persona fijó en su perfil y aún no ha entrenado con él. */
export interface PesoSugerido { kg: number; motivo: 'empezar' | 'repetir' | 'subir' | 'ajuste' | 'propio' }

/** `previas`: las series hechas la última vez con este ejercicio. */
export function pesoSugerido(e: Ejercicio, i: Pick<ItemSesion, 'series' | 'max' | 'pesoKg'>, nivel: 1 | 2 | 3, corporal: number | null | undefined, previas: readonly Pick<SerieGuardada, 'cantidad' | 'cargaKg'>[] = []): PesoSugerido | null {
  if (!llevaCarga(e)) return null
  const p = calcular(e, i, nivel, corporal, previas)
  // Lo aceptado no baja lo que ya se levanta: si entretanto se llegó más arriba, manda eso.
  return i.pesoKg !== undefined && i.pesoKg > (p?.kg ?? 0) ? { kg: i.pesoKg, motivo: 'ajuste' } : p
}
function calcular(e: Ejercicio, i: Pick<ItemSesion, 'series' | 'max'>, nivel: 1 | 2 | 3, corporal: number | null | undefined, previas: readonly Pick<SerieGuardada, 'cantidad' | 'cargaKg'>[]): PesoSugerido | null {
  const ultimo = Math.max(0, ...previas.map((s) => s.cargaKg ?? 0))
  if (ultimo > 0) {
    // Se sube cuando todas las series llegaron arriba con ese peso.
    const completas = previas.filter((s) => (s.cargaKg ?? 0) >= ultimo && (s.cantidad ?? 0) >= i.max).length
    return completas >= i.series ? { kg: ultimo + salto(e, ultimo), motivo: 'subir' } : { kg: ultimo, motivo: 'repetir' }
  }
  const parte = PARTE[e.id]
  if (!parte) return null
  const bruto = parte[nivel - 1]! * corporalUtil(corporal)
  const paso = salto(e, bruto)
  return { kg: Math.max(paso, Math.floor(bruto / paso) * paso), motivo: 'empezar' }
}

/** «2 mancuernas de 12 kg», «35 kg en la máquina». */
export function pesoTexto(e: Ejercicio, kg: number): string {
  const n = `${kg.toLocaleString('es-ES')} kg`
  if (e.equipo.includes('mancuernas')) return e.modoCarga === 'por-mano' && !e.porLado ? `2 mancuernas de ${n}` : `1 mancuerna de ${n}`
  return e.equipo.includes('polea') ? `${n} en la polea` : `${n} en la máquina`
}

/** Un peso ajustado es del ejercicio: al cambiarlo por otro deja de valer. */
export function sinPeso(i: ItemSesion): ItemSesion {
  const x = { ...i }
  delete x.pesoKg
  // Tampoco la distancia: es de la cinta.
  delete x.km
  return x
}
