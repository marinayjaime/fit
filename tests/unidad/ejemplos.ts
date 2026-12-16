import type { Respuestas } from '../../src/dominio/tipos.ts'

/** Las dos personas ficticias de los criterios de aceptación. Documentadas en docs/COMO_FUNCIONA.md. */
export const MARINA_FICTICIA: Respuestas = {
  entreno: {
    objetivo: 'habito', objetivo2: null, diasPorSemana: 2, dias: [1, 5], minutos: 35, minutosPrisa: 20, experiencia: 'empiezo',
    evitar: { ejercicios: [], patrones: [], texto: '', textoRevisado: false }, sesionesComplicada: 1,
  },
  nutricion: {
    comidas: { desayuno: false, comida: true, cena: true }, fuera: { desayuno: [], comida: [1], cena: [] },
    restricciones: { estado: 'indicadas', alergenos: ['frutos-cascara'], evitar: [], texto: 'Nota privada ficticia' },
    minutosCocina: 20, presupuesto: { estado: 'rango', min: 40, max: 65 }, modalidad: 'lotes',
  },
}
export const JAIME_FICTICIO: Respuestas = {
  entreno: {
    objetivo: 'fuerza', objetivo2: 'resistencia', diasPorSemana: 3, dias: [0, 2, 5], minutos: 50, minutosPrisa: 25, experiencia: 'regular',
    evitar: { ejercicios: ['sentadilla-goblet'], patrones: [], texto: '', textoRevisado: false }, sesionesComplicada: 2,
  },
  nutricion: {
    comidas: { desayuno: true, comida: true, cena: true }, fuera: { desayuno: [], comida: [], cena: [4] },
    restricciones: { estado: 'ninguna', alergenos: [], evitar: [], texto: '' },
    minutosCocina: 40, presupuesto: { estado: 'por-decidir' }, modalidad: 'diario',
  },
}
