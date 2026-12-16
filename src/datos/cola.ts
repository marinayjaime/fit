import { guardarLocal, leer, PREFIJO } from './entorno.ts'

export interface Elemento<T> { id: string; op: T; error?: string }

/**
 * Cola de operaciones pendientes de una persona, compartida por todas las
 * pestañas del navegador. Cada operación ocupa su propia clave: dos pestañas
 * que guardan a la vez no se pisan, porque ninguna reescribe lo de la otra.
 */
export class Cola<T> {
  private readonly prefijo: string
  /** Lo que el navegador no ha dejado guardar: al menos sobrevive mientras la app siga abierta. */
  private readonly sueltas = new Map<string, Elemento<T>>()
  constructor(usuario: string) { this.prefijo = prefijoCola(usuario) }

  /** En orden de creación, sea cual sea la pestaña que la creó. */
  leer(): Elemento<T>[] {
    const guardadas = clavesDe(this.prefijo).flatMap((k) => {
      const x = leer<{ op: T; error?: string }>(k)
      return x?.op ? [{ id: k.slice(this.prefijo.length), ...x }] : []
    })
    return [...guardadas, ...this.sueltas.values()].sort((a, b) => (a.id < b.id ? -1 : 1))
  }
  /** Devuelve si ha quedado guardada en el móvil. */
  anadir(op: T): boolean {
    // Posterior a todo lo que ya hay, aunque el reloj del móvil se haya atrasado.
    const ultima = Number.parseInt(this.leer().at(-1)?.id.slice(0, 9) ?? '0', 36)
    const x = { id: `${Math.max(Date.now(), ultima + 1).toString(36).padStart(9, '0')}-${crypto.randomUUID()}`, op }
    const ok = guardarLocal(this.prefijo + x.id, { op })
    if (!ok) this.sueltas.set(x.id, x)
    return ok
  }
  quitar(id: string): void { this.sueltas.delete(id); guardarLocal(this.prefijo + id, null) }
  /** Cambia el aviso de error. No resucita lo que otra pestaña ya ha quitado. */
  marcar(id: string, error: string | null): void {
    const x = this.leer().find((y) => y.id === id)
    if (!x) return
    const nuevo = { op: x.op, ...(error ? { error } : {}) }
    if (this.sueltas.has(id)) this.sueltas.set(id, { id, ...nuevo })
    else guardarLocal(this.prefijo + id, nuevo)
  }
  esMia(clave: string | null): boolean { return clave === null || clave.startsWith(this.prefijo) }
}

export const claveBorrador = (usuario: string): string => `${PREFIJO}:borrador:${usuario}`
const prefijoCola = (usuario: string) => `${PREFIJO}:cola:${usuario}:`
const clavesDe = (prefijo: string): string[] => {
  const xs: string[] = []
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(prefijo)) xs.push(k) } } catch { /* sin almacenamiento */ }
  return xs
}
/** Lo que solo está en este navegador: operaciones sin enviar y respuestas sin guardar en la hoja. */
export const pendientesDe = (usuario: string): number => clavesDe(prefijoCola(usuario)).length + (leer(claveBorrador(usuario)) ? 1 : 0)

/**
 * Solo una pestaña envía cada vez. Si la que tiene el turno no responde (el
 * móvil la ha congelado a mitad), se sigue sin él: el servidor reconoce los
 * identificadores repetidos.
 */
export async function conTurno(usuario: string, f: () => Promise<void>, esperaMs = 8000): Promise<void> {
  const cerrojos = typeof navigator === 'undefined' ? undefined : navigator.locks
  if (!cerrojos) return f()
  const espera = new AbortController()
  const reloj = setTimeout(() => espera.abort(), esperaMs)
  let dentro = false
  try {
    await cerrojos.request(`${PREFIJO}:envio:${usuario}`, { signal: espera.signal }, async () => { dentro = true; clearTimeout(reloj); await f() })
  } catch (e) {
    if (dentro || !espera.signal.aborted) throw e
    await f()
  } finally { clearTimeout(reloj) }
}
