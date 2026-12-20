import type { Respuestas } from '../../src/dominio/tipos.ts'

/** Las dos personas ficticias de los criterios de aceptación. Documentadas en docs/COMO_FUNCIONA.md. */
export const MARINA_FICTICIA: Respuestas = {
  entreno: {
    objetivo: 'habito', objetivo2: null, diasPorSemana: 2, dias: [1, 5], minutos: 35, minutosPrisa: 20, experiencia: 'empiezo',
    evitar: { ejercicios: [], patrones: [], texto: '', textoRevisado: false }, sesionesComplicada: 1,
  },
}
export const JAIME_FICTICIO: Respuestas = {
  entreno: {
    objetivo: 'fuerza', objetivo2: 'resistencia', diasPorSemana: 3, dias: [0, 2, 5], minutos: 50, minutosPrisa: 25, experiencia: 'regular',
    evitar: { ejercicios: [], patrones: [], texto: '', textoRevisado: false }, sesionesComplicada: 2,
  },
}
