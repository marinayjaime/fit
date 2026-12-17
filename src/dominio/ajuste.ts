import { llevaCarga, pesoTexto, salto, type PesoSugerido } from './cargas.ts'
import { minutosVersion, type Catalogo } from './entreno.ts'
import { protegida, type Contexto, type SemanaGuardada, type SesionGuardada } from './planificacion.ts'
import type { ClasePlantilla, ContenidoSesion, Ejercicio, FechaCivil, ItemSesion, RespuestasEntreno, VersionSesion } from './tipos.ts'

/** Cómo ha ido un entreno. Es opcional: sin respuesta no cambia nada. */
export type Valoracion = 'facil' | 'justo' | 'exigente'

export type Propuesta =
  | { tipo: 'ajuste'; sesion: SesionGuardada; contenido: ContenidoSesion; cambios: string[] }
  /** Ya se aceptó con este mismo entreno: no se suma otra vez. */
  | { tipo: 'aceptado'; sesion: SesionGuardada }
  | { tipo: 'igual'; motivo: string | null }

const SUAVES: readonly ClasePlantilla[] = ['MOV', 'CAR']
/** Salen en casi todas las sesiones: que coincidan no hace que dos se parezcan. */
const COMUNES = ['tronco', 'accesorio', 'cardio', 'movilidad']
/** Un aumento pequeño no pasa de esta parte del peso; si el siguiente que hay es mayor, se suben repeticiones. */
const AUMENTO_MAXIMO = 0.15
const REPETICIONES_MAS = 2
const EJERCICIOS_MENOS = 2

/** La siguiente sesión por hacer, de hoy en adelante. */
export function siguientePendiente(sesiones: readonly SesionGuardada[], c: Contexto, hoy: FechaCivil, actual: string | null): SesionGuardada | undefined {
  return [...sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha))
    .find((s) => s.id !== actual && s.fecha >= hoy && s.estado === 'planificada' && !c.conVisita.has(s.id) && !c.conEntreno.has(s.id))
}

const rango = (i: Pick<ItemSesion, 'min' | 'max'>) => (i.min === i.max ? `${i.max}` : `${i.min}-${i.max}`)

/**
 * Qué cambiaría en la siguiente sesión según cómo ha ido esta. No guarda nada ni
 * encadena ajustes: como mucho uno por sesión, y siempre calculado sobre el plan.
 */
export function proponerAjuste(args: {
  valoracion: Valoracion
  entreno: { id: string; sesionId: string | null; contenido: { clase: ClasePlantilla; ficha: VersionSesion } }
  sesiones: readonly SesionGuardada[]; semanas: readonly SemanaGuardada[]; contexto: Contexto
  respuestas: RespuestasEntreno; hoy: FechaCivil; catalogo: Catalogo
  /** Peso previsto para un ejercicio de la siguiente sesión. */
  peso: (i: ItemSesion, e: Ejercicio) => PesoSugerido | null
}): Propuesta {
  const { valoracion, entreno, respuestas: r, catalogo: cat } = args
  const sesion = siguientePendiente(args.sesiones, args.contexto, args.hoy, entreno.sesionId)
  if (valoracion === 'justo') return { tipo: 'igual', motivo: null }
  if (!sesion) return { tipo: 'igual', motivo: 'No queda ninguna sesión pendiente.' }
  const { contenido } = sesion
  if (contenido.ajuste?.entreno === entreno.id) return { tipo: 'aceptado', sesion }
  if (contenido.ajuste) return { tipo: 'igual', motivo: 'Tu próxima sesión ya está ajustada.' }
  if (protegida(sesion, args.contexto, args.hoy) || args.semanas.some((s) => s.semana === sesion.semana && s.manual)) return { tipo: 'igual', motivo: 'La próxima la cambiaste tú: se queda como está.' }

  const distinta: Propuesta = { tipo: 'igual', motivo: 'La próxima sesión es muy distinta.' }
  const suave = SUAVES.includes(contenido.clase)
  if (suave !== SUAVES.includes(entreno.contenido.clase) || (suave && contenido.clase !== entreno.contenido.clase)) return distinta
  const evitado = (e: Ejercicio) => r.evitar.ejercicios.includes(e.id) || r.evitar.patrones.includes(e.patron)
  const hechos = entreno.contenido.ficha.principal.flatMap((i) => cat[i.ejercicioId] ?? [])
  const comparables = contenido.habitual.principal.flatMap((i) => {
    const e = cat[i.ejercicioId]
    return e && !evitado(e) && !COMUNES.includes(e.patron) && hechos.some((x) => x.patron === e.patron) ? [{ i, e, mismo: hechos.some((x) => x.id === e.id) }] : []
  })
  if (!suave && !comparables.length) return distinta

  const conAjuste = (x: Partial<ContenidoSesion>, cambios: string[], version?: 'corta'): Propuesta =>
    ({ tipo: 'ajuste', sesion, cambios, contenido: { ...contenido, ...x, ajuste: { entreno: entreno.id, ...(version ? { version } : {}) } } })
  const cambiar = (v: VersionSesion, claves: readonly string[], f: (i: ItemSesion) => ItemSesion): VersionSesion => {
    const n = { ...v, principal: v.principal.map((i) => (claves.includes(i.clave) ? f(i) : i)) }
    return { ...n, minutos: minutosVersion(n, cat) }
  }

  if (valoracion === 'facil') {
    // Primero el mismo ejercicio y, si no, otro del mismo movimiento; antes más peso que más repeticiones.
    const orden = [...comparables].sort((a, b) => Number(b.mismo) - Number(a.mismo) || Number(llevaCarga(b.e)) - Number(llevaCarga(a.e)))
    for (const { i, e } of orden) {
      const peso = args.peso(i, e)
      if (peso?.motivo === 'subir') continue
      const mas = peso ? salto(e, peso.kg) : 0
      if (peso && mas <= peso.kg * AUMENTO_MAXIMO) {
        const pesoKg = peso.kg + mas
        const poner = (v: VersionSesion) => cambiar(v, [i.clave], (x) => ({ ...x, pesoKg }))
        return conAjuste({ habitual: poner(contenido.habitual), corta: poner(contenido.corta) }, [`${e.nombre}: ${pesoTexto(e, pesoKg)}, en lugar de ${peso.kg.toLocaleString('es-ES')} kg.`])
      }
      if (e.medida !== 'repeticiones') continue
      const subir = (v: VersionSesion) => cambiar(v, [i.clave], (x) => ({ ...x, min: x.min + REPETICIONES_MAS, max: x.max + REPETICIONES_MAS }))
      const habitual = subir(contenido.habitual), corta = subir(contenido.corta)
      if (habitual.minutos > r.minutos) continue
      return conAjuste({ habitual, corta: corta.minutos > r.minutosPrisa ? contenido.corta : corta }, [`${e.nombre}: ${i.min + REPETICIONES_MAS}-${i.max + REPETICIONES_MAS} repeticiones, en lugar de ${rango(i)}.`])
    }
    return { tipo: 'igual', motivo: orden.some(({ i, e }) => args.peso(i, e)?.motivo === 'subir') ? 'La próxima ya sube de peso.' : null }
  }

  const menos = comparables.filter(({ i }) => i.series > 2).sort((a, b) => b.i.series - a.i.series).slice(0, EJERCICIOS_MENOS)
  if (menos.length) {
    const habitual = cambiar(contenido.habitual, menos.map(({ i }) => i.clave), (i) => ({ ...i, series: i.series - 1 }))
    return conAjuste({ habitual }, [...menos.map(({ i, e }) => `${e.nombre}: ${i.series - 1} series, en lugar de ${i.series}.`), `Duración: ${habitual.minutos} min, en lugar de ${contenido.habitual.minutos}.`])
  }
  if (contenido.corta.minutos < contenido.habitual.minutos) return conAjuste({}, [`Versión con prisa: ${contenido.corta.minutos} min, en lugar de ${contenido.habitual.minutos}.`], 'corta')
  return { tipo: 'igual', motivo: null }
}

/** La versión con la que se abre una sesión y lo que dura. */
export const versionPrevista = (c: ContenidoSesion): 'habitual' | 'corta' => c.ajuste?.version ?? 'habitual'
export const minutosPrevistos = (c: ContenidoSesion): number => c[versionPrevista(c)].minutos
