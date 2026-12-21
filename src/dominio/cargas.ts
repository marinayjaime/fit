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
  'sentadilla-barra': [0.35, 0.55, 0.8],
  'zancada-mancuernas': [0.06, 0.1, 0.14],
  'hip-thrust-barra': [0.4, 0.7, 1],
  'extension-cuadriceps': [0.2, 0.3, 0.4],
  'sentadilla-bulgara': [0.05, 0.08, 0.12],
  'face-pull': [0.1, 0.15, 0.2],
  'pullover-mancuerna': [0.1, 0.15, 0.2],
  'triceps-polea': [0.1, 0.15, 0.22],
  'sit-up': [0.04, 0.07, 0.1],
  'giro-ruso': [0.04, 0.06, 0.08],
}
/** Una barra sin discos ya pesa esto. */
const BARRA_KG = 20
/** Sin peso apuntado se cuenta con 60 kg. Más allá de 90 no se sube: el peso corporal deja de decir cuánto se puede levantar. */
const corporalUtil = (kg: number | null | undefined) => Math.min(90, Math.max(45, kg ?? 60))

export const llevaCarga = (e: Ejercicio): boolean => e.modoCarga === 'total' || e.modoCarga === 'por-mano'

/** Lo que se puede subir de una vez: de kilo en kilo o de dos en dos en mancuernas, 5 en máquina y 2,5 en polea o con barra. */
export const salto = (e: Ejercicio, kg: number): number => (e.equipo.includes('mancuernas') ? (kg < 10 ? 1 : 2) : e.equipo.includes('polea') || e.equipo.includes('barra') ? 2.5 : 5)

/** En cuántas series se ha subido ya el peso al llegar a la serie `k` (desde 0): una vez cada vez que bajan las repeticiones. */
export const subidas = (reps: readonly number[] | undefined, k: number): number => (reps ? reps.slice(1, k + 1).filter((r, n) => r < reps[n]!).length : 0)

/** `propio`: el que la persona fijó en su perfil y aún no ha entrenado con él. */
export interface PesoSugerido { kg: number; motivo: 'empezar' | 'repetir' | 'subir' | 'ajuste' | 'propio' }

/** `previas`: las series hechas la última vez con este ejercicio. */
export function pesoSugerido(e: Ejercicio, i: Pick<ItemSesion, 'series' | 'max' | 'pesoKg' | 'reps'>, nivel: 1 | 2 | 3, corporal: number | null | undefined, previas: readonly Pick<SerieGuardada, 'cantidad' | 'cargaKg'>[] = []): PesoSugerido | null {
  if (!llevaCarga(e)) return null
  const p = calcular(e, i, nivel, corporal, previas)
  // Lo aceptado no baja lo que ya se levanta: si entretanto se llegó más arriba, manda eso.
  return i.pesoKg !== undefined && i.pesoKg > (p?.kg ?? 0) ? { kg: i.pesoKg, motivo: 'ajuste' } : p
}
function calcular(e: Ejercicio, i: Pick<ItemSesion, 'series' | 'max' | 'reps'>, nivel: 1 | 2 | 3, corporal: number | null | undefined, previas: readonly Pick<SerieGuardada, 'cantidad' | 'cargaKg'>[]): PesoSugerido | null {
  // Si el peso sube de una serie a otra, la referencia es el de la primera, y vale haber llegado a las repeticiones de cada una.
  const primera = previas.find((s) => (s.cargaKg ?? 0) > 0)?.cargaKg ?? 0
  if (i.reps && primera > 0) {
    const completas = previas.filter((s, k) => (s.cantidad ?? 0) >= (i.reps![k] ?? i.max)).length
    return completas >= i.series ? { kg: primera + salto(e, primera), motivo: 'subir' } : { kg: primera, motivo: 'repetir' }
  }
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
  return { kg: Math.max(e.equipo.includes('barra') ? BARRA_KG : paso, Math.floor(bruto / paso) * paso), motivo: 'empezar' }
}

/** «2 mancuernas de 12 kg», «35 kg en la máquina». */
export function pesoTexto(e: Ejercicio, kg: number): string {
  const n = `${kg.toLocaleString('es-ES')} kg`
  // A una mano se trabaja con el brazo; en una zancada, por lado, se llevan las dos.
  const unaMano = e.porLado && e.patron !== 'rodilla' && e.patron !== 'bisagra'
  if (e.equipo.includes('mancuernas')) return e.modoCarga === 'por-mano' && !unaMano ? `2 mancuernas de ${n}` : `1 mancuerna de ${n}`
  return e.equipo.includes('barra') ? `${n} con la barra` : e.equipo.includes('polea') ? `${n} en la polea` : `${n} en la máquina`
}

/** Un peso ajustado es del ejercicio: al cambiarlo por otro deja de valer. */
export function sinPeso(i: ItemSesion): ItemSesion {
  const x = { ...i }
  delete x.pesoKg
  // Tampoco la distancia: es de la cinta.
  delete x.km
  return x
}

/** Las repeticiones de cada serie son del ejercicio que se mide igual: en otra medida dejan de valer. */
export function sinReps(i: ItemSesion): ItemSesion {
  const x = { ...i }
  delete x.reps
  return x
}
