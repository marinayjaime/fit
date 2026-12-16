import type { DiaSemana, Experiencia, Modalidad, Objetivo, Patron, Respuestas, TipoComida } from './tipos.ts'

export const OBJETIVOS: { id: Objetivo; nombre: string; efecto: string }[] = [
  { id: 'peso', nombre: 'Perder peso de forma sostenible', efecto: 'Fuerza más actividad aeróbica opcional, con la constancia por delante.' },
  { id: 'habito', nombre: 'Coger hábito', efecto: 'Fichas cortas y repetibles, con los mismos movimientos cada semana.' },
  { id: 'fuerza', nombre: 'Ganar fuerza', efecto: 'Más series en los movimientos principales y descansos más largos.' },
  { id: 'resistencia', nombre: 'Mejorar la resistencia', efecto: 'Más repeticiones, descansos breves y un bloque suave de cardio.' },
]

export const EXPERIENCIAS: { id: Experiencia; nombre: string; efecto: string; nivel: 1 | 2 | 3 }[] = [
  { id: 'empiezo', nombre: 'Empiezo', efecto: 'Máquinas guiadas y movimientos fáciles de aprender.', nivel: 1 },
  { id: 'retomando', nombre: 'Estoy retomándolo', efecto: 'Como al empezar, con series que suben poco a poco.', nivel: 1 },
  { id: 'a-veces', nombre: 'Entreno a veces', efecto: 'Mezcla de máquinas y mancuernas.', nivel: 2 },
  { id: 'regular', nombre: 'Entreno con regularidad', efecto: 'Más peso libre y una serie más en lo principal.', nivel: 3 },
]

export const MODALIDADES: { id: Modalidad; nombre: string; efecto: string }[] = [
  { id: 'diario', nombre: 'Cocinar a diario', efecto: 'Recetas independientes y rápidas.' },
  { id: 'lotes', nombre: 'Preparar varias raciones', efecto: 'Pocos días de cocina y platos que aguantan en la nevera.' },
  { id: 'mixto', nombre: 'Combinar ambas', efecto: 'Algún lote entre semana y el resto al momento.' },
]

export const TIPOS_COMIDA: TipoComida[] = ['desayuno', 'comida', 'cena']
export const NOMBRE_TIPO: Record<TipoComida, string> = { desayuno: 'Desayuno', comida: 'Comida', cena: 'Cena' }
export const PATRONES_EVITABLES: Patron[] = [
  'rodilla', 'bisagra', 'empuje-horizontal', 'empuje-vertical', 'traccion-horizontal', 'traccion-vertical', 'tronco',
]

export function respuestasIniciales(): Respuestas {
  return {
    entreno: {
      objetivo: 'habito', objetivo2: null, diasPorSemana: 3, dias: [0, 2, 5], minutos: 45, minutosPrisa: 25,
      experiencia: 'empiezo', evitar: { ejercicios: [], patrones: [], texto: '', textoRevisado: false }, sesionesComplicada: 1,
    },
    nutricion: {
      comidas: { desayuno: true, comida: true, cena: true },
      fuera: { desayuno: [], comida: [], cena: [] },
      restricciones: { estado: 'pendiente', alergenos: [], evitar: [], texto: '' },
      minutosCocina: 30, presupuesto: { estado: 'por-decidir' }, modalidad: 'mixto',
    },
  }
}

export type Paso = 'objetivo' | 'peso' | 'dias' | 'tiempo' | 'experiencia' | 'evitar' | 'complicada' | 'comidas' | 'restricciones' | 'cocina' | 'modalidad'
export const PASOS: Paso[] = ['objetivo', 'peso', 'dias', 'tiempo', 'experiencia', 'evitar', 'complicada', 'comidas', 'restricciones', 'cocina', 'modalidad']

/** Kilos escritos con coma o punto. En blanco es `null`; lo que no es un número, -1 para que no pase la validación. */
export function leerKilos(texto: string): number | null {
  if (!texto.trim()) return null
  const v = Number(texto.trim().replace(',', '.'))
  return Number.isFinite(v) ? Math.round(v * 10) / 10 : -1
}
export const pesoValido = (v: number | null | undefined): boolean => v == null || (v >= 30 && v <= 300)

/** Aparta el peso de las respuestas para guardarlo una sola vez, donde se puede corregir y borrar. */
export function separarPeso<T extends Respuestas>(r: T): { respuestas: T; peso: number | null | undefined; pesoObjetivo: number | null | undefined } {
  const { peso, pesoObjetivo, ...entreno } = r.entreno
  return { respuestas: { ...r, entreno }, peso, pesoObjetivo }
}

/** Errores por paso. Se usa al avanzar, al guardar y otra vez antes de confirmar. */
export function validarPaso(paso: Paso, r: Respuestas): string[] {
  const e: string[] = []
  const t = r.entreno
  const n = r.nutricion
  const entero = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max
  switch (paso) {
    case 'objetivo':
      if (!OBJETIVOS.some((o) => o.id === t.objetivo)) e.push('Elige un objetivo principal.')
      if (t.objetivo2 === t.objetivo) e.push('El segundo objetivo tiene que ser distinto del principal.')
      break
    case 'peso':
      if (!pesoValido(t.peso)) e.push('Revisa tu peso: escribe los kilos, entre 30 y 300.')
      if (!pesoValido(t.pesoObjetivo)) e.push('Revisa tu peso objetivo: escribe los kilos, entre 30 y 300.')
      break
    case 'dias':
      if (!entero(t.diasPorSemana, 1, 7)) e.push('Elige entre 1 y 7 días por semana.')
      if (new Set(t.dias).size !== t.dias.length || t.dias.some((d) => !entero(d, 0, 6))) e.push('Revisa los días elegidos.')
      else if (t.dias.length !== t.diasPorSemana) e.push('El número de días y los días marcados no coinciden. Usa la propuesta o cambia uno de los dos.')
      break
    case 'tiempo':
      if (!entero(t.minutos, 15, 120)) e.push('La sesión normal debe durar entre 15 y 120 minutos.')
      if (!entero(t.minutosPrisa, 10, 120)) e.push('La sesión con prisa debe durar al menos 10 minutos.')
      if (t.minutosPrisa > t.minutos) e.push('El tiempo con prisa no puede superar el de la sesión normal.')
      break
    case 'experiencia':
      if (!EXPERIENCIAS.some((x) => x.id === t.experiencia)) e.push('Elige la opción que mejor te describe.')
      break
    case 'evitar':
      if (t.evitar.texto.length > 300) e.push('La aclaración admite 300 caracteres como máximo.')
      if (t.evitar.texto.trim() && !t.evitar.textoRevisado) e.push('Revisa los ejercicios sugeridos a partir de tu texto y marca que lo has hecho.')
      break
    case 'complicada':
      if (!entero(t.sesionesComplicada, 0, t.diasPorSemana)) e.push(`Elige entre 0 y ${t.diasPorSemana} sesiones.`)
      break
    case 'comidas':
      if (!TIPOS_COMIDA.some((c) => n.comidas[c])) e.push('Elige al menos una comida para planificar.')
      break
    case 'restricciones':
      if (n.restricciones.estado === 'indicadas' && !n.restricciones.alergenos.length && !n.restricciones.evitar.length)
        e.push('Marca al menos un alérgeno o ingrediente, o elige otra opción.')
      if (n.restricciones.texto.length > 300) e.push('La nota admite 300 caracteres como máximo.')
      break
    case 'cocina':
      if (!entero(n.minutosCocina, 10, 180)) e.push('El tiempo de cocina debe estar entre 10 y 180 minutos.')
      if (n.presupuesto.estado === 'rango') {
        const { min, max } = n.presupuesto
        if (!entero(min, 0, 2000) || !entero(max, 1, 2000) || min > max) e.push('Revisa el rango de presupuesto: el mínimo no puede superar al máximo.')
      }
      break
    case 'modalidad':
      if (!MODALIDADES.some((m) => m.id === n.modalidad)) e.push('Elige cómo prefieres cocinar.')
      break
  }
  return e
}

export function validarRespuestas(r: Respuestas): { paso: Paso; errores: string[] }[] {
  const fallos = PASOS.map((paso) => ({ paso, errores: validarPaso(paso, r) })).filter((x) => x.errores.length)
  if (!fallos.some((f) => f.paso === 'dias') && r.entreno.dias.length !== r.entreno.diasPorSemana)
    fallos.unshift({ paso: 'dias', errores: ['El número de días y los días marcados no coinciden. Acepta la propuesta o cámbiala.'] })
  return fallos
}

/** Distancia circular mínima entre días de entreno: cuanto mayor, más margen para recuperar. */
function separacion(dias: readonly number[]): number {
  if (dias.length < 2) return 7
  const o = [...dias].sort((a, b) => a - b)
  return Math.min(...o.map((d, i) => (i === o.length - 1 ? o[0]! + 7 - d : o[i + 1]! - d)))
}

function combinaciones<T>(xs: readonly T[], k: number): T[][] {
  if (k === 0) return [[]]
  return xs.flatMap((x, i) => combinaciones(xs.slice(i + 1), k - 1).map((c) => [x, ...c]))
}

/** Elige `k` días de `entre` (incluyendo `fijos`) con el mejor reparto; a igualdad, los primeros de la semana. */
export function repartirDias(k: number, entre: readonly DiaSemana[], fijos: readonly DiaSemana[] = []): DiaSemana[] {
  const libres = entre.filter((d) => !fijos.includes(d))
  const orden = (c: readonly number[]) => {
    const o = [...c].sort((a, b) => a - b)
    const huecos = o.map((d, i) => (i === o.length - 1 ? o[0]! + 7 - d : o[i + 1]! - d))
    return [separacion(o), -huecos.reduce((s, h) => s + h * h, 0)] as const
  }
  let mejor: DiaSemana[] = []
  let nota: readonly [number, number] = [-1, -Infinity]
  for (const c of combinaciones(libres, Math.max(0, k - fijos.length))) {
    const cand = [...fijos, ...c]
    const n = orden(cand)
    if (n[0] > nota[0] || (n[0] === nota[0] && n[1] > nota[1])) { mejor = cand; nota = n }
  }
  return mejor.sort((a, b) => a - b)
}

const TODOS: DiaSemana[] = [0, 1, 2, 3, 4, 5, 6]

export interface PropuestaDias {
  dias: DiaSemana[]
  coincide: boolean
  /** Alternativa con más descanso entre sesiones de fuerza, si la hay. */
  alternativa: DiaSemana[] | null
}

/** Resuelve la diferencia entre número de días y días marcados sin aplicar nada: la persona decide. */
export function proponerDias(n: number, marcados: readonly DiaSemana[]): PropuestaDias {
  const unicos = [...new Set(marcados)].sort((a, b) => a - b)
  const coincide = unicos.length === n
  const dias = coincide ? unicos : unicos.length > n ? repartirDias(n, unicos) : repartirDias(n, TODOS, unicos)
  let alternativa: DiaSemana[] | null = null
  if (n >= 2 && n <= 3 && separacion(dias) < 2) alternativa = repartirDias(n, TODOS, [dias[0]!])
  return { dias, coincide, alternativa }
}

/** Palabras de un texto libre que apuntan a patrones. Solo sugiere: la persona confirma. */
const PISTAS: [RegExp, Patron[]][] = [
  [/rodilla|sentadilla|zancada|prensa|escal[oó]n|step/i, ['rodilla']],
  [/espalda baja|lumbar|peso muerto|bisagra|cadera|isquio/i, ['bisagra']],
  [/hombro|por encima de la cabeza|press militar/i, ['empuje-vertical', 'traccion-vertical']],
  [/pecho|flexi[oó]n|press de banca|mu[ñn]eca/i, ['empuje-horizontal']],
  [/remo|codo/i, ['traccion-horizontal']],
  [/jal[oó]n|dominada/i, ['traccion-vertical']],
  [/plancha|abdominal|suelo pélvico/i, ['tronco']],
]
export function sugerirPatrones(texto: string): Patron[] {
  return [...new Set(PISTAS.filter(([re]) => re.test(texto)).flatMap(([, p]) => p))]
}

/** Limpia y completa un borrador guardado con un formato antiguo o incompleto. */
export function normalizarRespuestas(v: unknown): Respuestas {
  const base = respuestasIniciales()
  const r = (v ?? {}) as Partial<Respuestas>
  const e = (r.entreno ?? {}) as Partial<Respuestas['entreno']>
  const n = (r.nutricion ?? {}) as Partial<Respuestas['nutricion']>
  return {
    entreno: { ...base.entreno, ...e, evitar: { ...base.entreno.evitar, ...(e.evitar ?? {}) } },
    nutricion: {
      ...base.nutricion, ...n,
      comidas: { ...base.nutricion.comidas, ...(n.comidas ?? {}) },
      fuera: { ...base.nutricion.fuera, ...(n.fuera ?? {}) },
      restricciones: { ...base.nutricion.restricciones, ...(n.restricciones ?? {}) },
    },
  }
}
