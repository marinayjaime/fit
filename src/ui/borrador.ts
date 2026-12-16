import { respuestasIniciales, type Paso } from '../dominio/cuestionario.ts'
import type { Respuestas } from '../dominio/tipos.ts'

// Los borradores anteriores y las respuestas confirmadas conservan sus elecciones.
// La normalización de la hoja conserva los campos anidados de cada bloque.
export type FormularioFit = Respuestas & { entreno: { sinElegir?: Paso[] } }

export function formularioVacio(): FormularioFit {
  const r: FormularioFit = respuestasIniciales()
  r.entreno.sinElegir = ['objetivo', 'experiencia', 'restricciones', 'cocina', 'modalidad']
  r.entreno.dias = []
  // Un valor inferior al mínimo representa un contador pendiente, incluso si admite cero.
  r.entreno.diasPorSemana = 0
  r.entreno.minutos = r.entreno.minutosPrisa = 0
  r.entreno.sesionesComplicada = -1
  r.nutricion.comidas = { desayuno: false, comida: false, cena: false }
  r.nutricion.minutosCocina = 0
  return r
}

export function sinElegir(r: FormularioFit, paso: Paso) {
  return r.entreno.sinElegir?.includes(paso) ?? false
}

/** Las primeras versiones guardaban un borrador con valores ya marcados. Si nadie lo tocó, se empieza en blanco. */
export function sinValoresAntiguos(r: FormularioFit | null | undefined, paso: string | null | undefined): FormularioFit | null {
  if (!r) return null
  return (paso ?? 'objetivo') === 'objetivo' && igual(r, respuestasIniciales()) ? null : r
}
function igual(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return a === b
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>
  return Object.keys(x).length === Object.keys(y).length && Object.keys(x).every((k) => k in y && igual(x[k], y[k]))
}
