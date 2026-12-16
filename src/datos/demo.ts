import { fechaEnMadrid } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { Backend, ErrorFit, SIN_RED, type Fila, type Persona, type Peticion, type Respuesta } from './backend.ts'
import { ahora, estaConectado, guardarLocal, leer, PREFIJO } from './entorno.ts'
import { Motor } from './motor.ts'

/** Demo local: las mismas reglas que la hoja de Google, guardadas en este navegador. Solo datos ficticios. */
export class BackendDemo extends Backend {
  private readonly persona: Persona
  constructor(persona: Persona) { super(); this.persona = persona }

  protected async pedir(p: Peticion): Promise<Respuesta> {
    if (!estaConectado()) throw new ErrorFit('red', SIN_RED)
    const motor = new Motor(this.persona, { hoy: fechaEnMadrid(ahora()), ahora: ahora().toISOString(), uuid: uuidNuevo }, (t) => leer<Fila[]>(`${PREFIJO}:tabla:${t}`) ?? [])
    const x = motor.ejecutar(p)
    for (const { tabla, despues } of motor.cambios()) guardarLocal(`${PREFIJO}:tabla:${tabla}`, despues)
    return structuredClone(x)
  }
}
