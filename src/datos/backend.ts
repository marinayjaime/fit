import type { Fila, Filtros, Peticion, Respuesta } from './motor.ts'

export type { Fila, Filtros, Persona, Peticion, Respuesta } from './motor.ts'

/** Datos de una persona. La hoja de Google y la demo solo se distinguen en cómo entregan la petición. */
export abstract class Backend {
  abstract pedir(p: Peticion): Promise<Respuesta>
}
/** Los cambios que puede pedir una pantalla. */
export interface Cambios {
  guardar: (tabla: string, fila: Fila) => Promise<unknown>
  actualizar: (tabla: string, cambios: Fila, filtros: Filtros) => Promise<unknown>
  borrar: (tabla: string, filtros: Filtros) => Promise<unknown>
  rpc: (nombre: string, args: Fila) => Promise<unknown>
}
export const cambiosCon = (f: (p: Peticion) => Promise<unknown>): Cambios => ({
  guardar: (tabla, fila) => f({ tipo: 'guardar', tabla, fila }),
  actualizar: (tabla, cambios, filtros) => f({ tipo: 'actualizar', tabla, cambios, filtros }),
  borrar: (tabla, filtros) => f({ tipo: 'borrar', tabla, filtros }),
  rpc: (nombre, args) => f({ tipo: 'rpc', nombre, args }),
})

/** `red`: no ha llegado o no se sabe; se puede reintentar. `conflicto`: hay una versión más nueva. */
export type CodigoError = 'red' | 'conflicto' | 'regla' | 'otro'
export class ErrorFit extends Error {
  readonly codigo: CodigoError
  constructor(codigo: CodigoError, mensaje: string) { super(mensaje); this.name = 'ErrorFit'; this.codigo = codigo }
}

export const SIN_RED = 'No hay conexión. Inténtalo cuando la recuperes.'

/** Traduce los errores de las reglas o de la red a algo que se pueda leer. */
export function traducirError(e: unknown): ErrorFit {
  if (e instanceof ErrorFit) return e
  const propio = /FIT_([A-Z_]+): ([^\n]+)/.exec(String((e as { message?: string } | null)?.message ?? e))
  if (propio) {
    const texto = propio[2]!.charAt(0).toUpperCase() + propio[2]!.slice(1)
    if (propio[1] === 'CONFLICTO') return new ErrorFit('conflicto', `${texto}. Hemos cargado la versión más reciente: revísala y vuelve a intentarlo.`)
    return new ErrorFit('regla', `${texto}.`)
  }
  return new ErrorFit('otro', 'No hemos podido guardar el cambio. Vuelve a intentarlo.')
}
