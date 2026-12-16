import { Motor, type Fila, type Filtros, type Persona, type Peticion, type Respuesta } from '../../src/datos/motor.ts'
import { GoogleFalso } from './google-falso.ts'

export const MARINA = 'marina'
export const JAIME = 'jaime'
export const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
export const sesion = (n: number, fecha: string, orden: number, semana = '2026-12-21') => ({ id: id(n), semana, orden, fecha, tipo: 'fuerza', contenido: { clase: 'A', n } })

/** Las mismas pruebas, sobre las reglas en memoria y sobre el script que se pega en Google. */
export const LUGARES = ['memoria', 'hoja de Google'] as const
export class Banco {
  readonly google: GoogleFalso | null
  private readonly tablas = new Map<string, Fila[]>()
  private ahora = '2026-12-22T10:00:00Z'
  constructor(lugar: (typeof LUGARES)[number]) { this.google = lugar === 'memoria' ? null : new GoogleFalso() }
  fecha(iso: string): void { this.ahora = iso; if (this.google) this.google.ahora = iso }
  pedir(persona: Persona, peticion: Peticion): Respuesta {
    if (this.google) {
      const x = JSON.parse(this.google.post(JSON.stringify({ persona, peticion }))) as Respuesta & { ok: boolean; error: string }
      if (!x.ok) throw new Error(x.error)
      return x
    }
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(this.ahora))
    const m = new Motor(persona, { hoy, ahora: new Date(this.ahora).toISOString(), uuid: () => crypto.randomUUID() }, (t) => this.tablas.get(t) ?? [])
    const x = m.ejecutar(JSON.parse(JSON.stringify(peticion)) as Peticion)
    for (const c of m.cambios()) this.tablas.set(c.tabla, c.despues)
    return x
  }
  leer(p: Persona, tabla: string): Fila[] { return this.pedir(p, { tipo: 'leer', tablas: [tabla] }).tablas[tabla]! }
  rpc(p: Persona, nombre: string, args: Fila): unknown { return this.pedir(p, { tipo: 'rpc', nombre, args }).r }
  guardar(p: Persona, tabla: string, fila: Fila): void { this.pedir(p, { tipo: 'guardar', tabla, fila }) }
  actualizar(p: Persona, tabla: string, cambios: Fila, filtros: Filtros): unknown { return this.pedir(p, { tipo: 'actualizar', tabla, cambios, filtros }).r }
  borrar(p: Persona, tabla: string, filtros: Filtros): unknown { return this.pedir(p, { tipo: 'borrar', tabla, filtros }).r }
}
