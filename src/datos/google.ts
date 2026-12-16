import { Backend, ErrorFit, SIN_RED, type Persona, type Peticion, type Respuesta } from './backend.ts'
import { estaConectado } from './entorno.ts'

const ESPERA_MS = 45_000

/** Datos reales: el script de Google que guarda en la hoja de cálculo. */
export class BackendGoogle extends Backend {
  private readonly url: string
  private readonly persona: Persona
  constructor(url: string, persona: Persona) { super(); this.url = url; this.persona = persona }

  protected async pedir(peticion: Peticion): Promise<Respuesta> {
    if (!estaConectado()) throw new ErrorFit('red', SIN_RED)
    let x: { ok?: boolean; r?: unknown; tablas?: Respuesta['tablas']; error?: string; reintentar?: boolean } | null
    try {
      // Como texto: con otro tipo de contenido el navegador pediría antes un permiso que Apps Script no sabe dar.
      const r = await fetch(this.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ persona: this.persona, peticion }), credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(ESPERA_MS) })
      // Cuando Google falla responde con una página web: no se sabe si ha guardado, y reintentar no duplica.
      x = await r.json() as typeof x
    } catch { throw new ErrorFit('red', estaConectado() ? 'La hoja de Google no ha respondido. Vuelve a intentarlo en un momento.' : SIN_RED) }
    if (x?.ok && x.tablas) return { r: x.r, tablas: x.tablas }
    if (!x || x.reintentar) throw new ErrorFit('red', 'La hoja de Google está ocupada. Vuelve a intentarlo en un momento.')
    throw new Error(x.error)
  }
}
