import type { Fila, Filtros, Peticion, Respuesta } from './motor.ts'

export type { Fila, Filtros, Persona, Peticion, Respuesta } from './motor.ts'

/** Lo que una respuesta de cambio trae ya leído sirve para la relectura inmediata, no para más tarde. */
const RECIENTE_MS = 3000

/** Datos de una persona. La hoja de Google y la demo solo se distinguen en cómo entregan la petición. */
export abstract class Backend {
  protected abstract pedir(p: Peticion): Promise<Respuesta>
  private lote: { tablas: Set<string>; respuesta: Promise<Record<string, Fila[]>> } | null = null
  private readonly recientes = new Map<string, { filas: Fila[]; hasta: number }>()
  private escrituras = 0

  async seleccionar(tabla: string): Promise<Fila[]> {
    const x = this.recientes.get(tabla)
    this.recientes.delete(tabla)
    if (x && x.hasta > Date.now()) return x.filas
    // Todo lo que se pide a la vez va en una sola petición: cada una tarda alrededor de un segundo.
    if (!this.lote) {
      const tablas = new Set<string>()
      this.lote = { tablas, respuesta: Promise.resolve().then(() => { this.lote = null; return this.leerJuntas([...tablas]) }) }
    }
    this.lote.tablas.add(tabla)
    return (await this.lote.respuesta)[tabla] ?? []
  }
  /** Si mientras se leía se ha guardado algo, lo leído puede ser anterior: se repite. */
  private async leerJuntas(tablas: string[]): Promise<Record<string, Fila[]>> {
    for (let i = 0; ; i++) {
      const antes = this.escrituras
      const { tablas: t } = await this.pedir({ tipo: 'leer', tablas })
      if (antes === this.escrituras || i === 2) return t
    }
  }
  private async cambiar(p: Peticion): Promise<unknown> {
    try {
      const { r, tablas } = await this.pedir(p)
      for (const [t, filas] of Object.entries(tablas)) this.recientes.set(t, { filas, hasta: Date.now() + RECIENTE_MS })
      return r
    } finally { this.escrituras++ }
  }
  async guardar(tabla: string, fila: Fila): Promise<void> { await this.cambiar({ tipo: 'guardar', tabla, fila }) }
  async actualizar(tabla: string, cambios: Fila, filtros: Filtros): Promise<number> { return Number(await this.cambiar({ tipo: 'actualizar', tabla, cambios, filtros })) }
  async borrar(tabla: string, filtros: Filtros): Promise<void> { await this.cambiar({ tipo: 'borrar', tabla, filtros }) }
  rpc(nombre: string, args: Fila): Promise<unknown> { return this.cambiar({ tipo: 'rpc', nombre, args }) }
}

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
