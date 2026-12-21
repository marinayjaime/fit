import type {
  ClasePlantilla, ContenidoSesion, DiaSemana, Ejercicio, FechaCivil, ItemSesion, ModoSemana, Patron, PlanGenerado,
  RespuestasEntreno, SesionGenerada, VersionSesion,
} from './tipos.ts'
import { diaDeSemana, diasEntre, enumerar, listaDias, lunesDe, sumarDias } from './fechas.ts'
import { sinPeso } from './cargas.ts'
import { EXPERIENCIAS, repartirDias } from './cuestionario.ts'
import { uuidDe } from './ids.ts'

/**
 * Motor de entrenamiento: determinista y sin efectos. Mismas respuestas, mismo
 * catálogo y misma fecha de inicio producen siempre la misma propuesta.
 */
export const VERSION_MOTOR = 3
export const SEMANAS_BLOQUE = 4
const SEG_REPETICION = 4
const SEG_TRANSICION = 60
const SEG_TRANSICION_SUAVE = 15

export type Catalogo = Record<string, Ejercicio>

// ───────────── Plantillas ─────────────

interface Hueco {
  clave: string
  patron: Patron
  /** Un ejercicio preferido por nivel (1, 2 y 3). El orden de los huecos es el orden de prioridad. */
  preferidos: [string, string, string]
  papel: 'principal' | 'tronco' | 'accesorio'
  /** Solo para quien ya entrena: llena el tiempo con trabajo, y es lo primero que se recorta. */
  extra?: boolean
}

const h = (clave: string, patron: Patron, a: string, b: string, c: string, papel: Hueco['papel'] = 'principal'): Hueco =>
  ({ clave, patron, preferidos: [a, b, c], papel })

const x = (clave: string, patron: Patron, b: string, c: string): Hueco => ({ ...h(clave, patron, b, b, c, 'accesorio'), extra: true })

type Plantilla = 'A' | 'B' | 'C' | 'U' | 'T1' | 'P1' | 'T2' | 'P2' | 'T3'
const PLANTILLAS: Record<Plantilla, { titulo: string; enfasis: string; huecos: Hueco[] }> = {
  A: {
    titulo: 'Piernas y empuje',
    enfasis: 'Sentadilla, empuje horizontal y remo',
    huecos: [
      h('rodilla', 'rodilla', 'prensa-piernas', 'sentadilla-goblet', 'sentadilla-goblet'),
      h('empuje', 'empuje-horizontal', 'press-pecho-maquina', 'press-mancuernas-banco', 'press-mancuernas-banco'),
      h('traccion', 'traccion-horizontal', 'remo-polea', 'remo-polea', 'remo-mancuerna'),
      h('bisagra', 'bisagra', 'puente-gluteos', 'puente-gluteos', 'hip-thrust'),
      h('tronco', 'tronco', 'plancha-rodillas', 'plancha-frontal', 'plancha-frontal', 'tronco'),
      h('accesorio', 'accesorio', 'elevacion-gemelos', 'elevacion-gemelos', 'elevacion-gemelos', 'accesorio'),
      x('extra-1', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho'),
      x('extra-2', 'rodilla', 'prensa-piernas', 'prensa-piernas'),
    ],
  },
  B: {
    titulo: 'Cadera y espalda',
    enfasis: 'Bisagra de cadera, jalón y empuje vertical',
    huecos: [
      h('bisagra', 'bisagra', 'curl-femoral-maquina', 'peso-muerto-mancuernas', 'peso-muerto-mancuernas'),
      h('traccion', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho', 'jalon-pecho'),
      h('empuje', 'empuje-vertical', 'press-hombro-maquina', 'press-hombro-mancuernas', 'press-hombro-mancuernas'),
      h('rodilla', 'rodilla', 'sentadilla-banco', 'step-up', 'zancada-atras'),
      h('tronco', 'tronco', 'bird-dog', 'press-pallof', 'press-pallof', 'tronco'),
      h('accesorio', 'accesorio', 'paseo-granjero', 'paseo-granjero', 'paseo-granjero', 'accesorio'),
      x('extra-1', 'traccion-horizontal', 'remo-polea', 'remo-polea'),
      x('extra-2', 'bisagra', 'curl-femoral-maquina', 'curl-femoral-maquina'),
    ],
  },
  C: {
    titulo: 'Cuerpo completo',
    enfasis: 'Remo, piernas y estabilidad',
    huecos: [
      h('rodilla', 'rodilla', 'prensa-piernas', 'prensa-piernas', 'step-up'),
      h('traccion', 'traccion-horizontal', 'remo-polea', 'remo-mancuerna', 'remo-polea'),
      h('empuje', 'empuje-horizontal', 'flexion-inclinada', 'flexion-inclinada', 'flexion-inclinada'),
      h('bisagra', 'bisagra', 'puente-gluteos', 'hip-thrust', 'curl-femoral-maquina'),
      h('tronco', 'tronco', 'dead-bug', 'dead-bug', 'plancha-lateral-rodillas', 'tronco'),
      h('accesorio', 'accesorio', 'elevacion-gemelos', 'paseo-granjero', 'paseo-granjero', 'accesorio'),
      x('extra-1', 'empuje-vertical', 'press-hombro-maquina', 'press-hombro-maquina'),
      x('extra-2', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho'),
    ],
  },
  U: {
    titulo: 'Lo esencial',
    enfasis: 'Todos los patrones en una sola visita',
    huecos: [
      h('rodilla', 'rodilla', 'prensa-piernas', 'sentadilla-goblet', 'sentadilla-goblet'),
      h('traccion', 'traccion-horizontal', 'remo-polea', 'remo-polea', 'remo-mancuerna'),
      h('empuje', 'empuje-horizontal', 'press-pecho-maquina', 'press-mancuernas-banco', 'press-mancuernas-banco'),
      h('bisagra', 'bisagra', 'puente-gluteos', 'peso-muerto-mancuernas', 'peso-muerto-mancuernas'),
      h('tronco', 'tronco', 'plancha-rodillas', 'plancha-frontal', 'plancha-frontal', 'tronco'),
      h('vertical', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho', 'jalon-pecho', 'accesorio'),
      x('extra-1', 'empuje-vertical', 'press-hombro-mancuernas', 'press-hombro-mancuernas'),
    ],
  },
  // Con cuatro o más días de fuerza se alternan torso y pierna: más trabajo por zona y un día de descanso para cada una.
  T1: {
    titulo: 'Torso: pecho y espalda',
    enfasis: 'Press, remo y jalón',
    huecos: [
      h('empuje', 'empuje-horizontal', 'press-pecho-maquina', 'press-mancuernas-banco', 'press-mancuernas-banco'),
      h('traccion', 'traccion-horizontal', 'remo-polea', 'remo-polea', 'remo-mancuerna'),
      h('empuje-2', 'empuje-vertical', 'press-hombro-maquina', 'press-hombro-mancuernas', 'press-hombro-mancuernas'),
      h('traccion-2', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho', 'jalon-pecho'),
      h('tronco', 'tronco', 'plancha-rodillas', 'plancha-frontal', 'plancha-frontal', 'tronco'),
      h('accesorio', 'accesorio', 'paseo-granjero', 'paseo-granjero', 'paseo-granjero', 'accesorio'),
      x('extra-1', 'empuje-horizontal', 'press-pecho-maquina', 'press-pecho-maquina'),
      x('extra-2', 'traccion-horizontal', 'remo-mancuerna', 'remo-polea'),
    ],
  },
  P1: {
    titulo: 'Pierna y glúteo',
    enfasis: 'Sentadilla, peso muerto y gemelo',
    huecos: [
      h('rodilla', 'rodilla', 'prensa-piernas', 'sentadilla-goblet', 'sentadilla-goblet'),
      h('bisagra', 'bisagra', 'curl-femoral-maquina', 'peso-muerto-mancuernas', 'peso-muerto-mancuernas'),
      h('rodilla-2', 'rodilla', 'sentadilla-banco', 'step-up', 'zancada-atras'),
      h('bisagra-2', 'bisagra', 'puente-gluteos', 'curl-femoral-maquina', 'curl-femoral-maquina'),
      h('tronco', 'tronco', 'dead-bug', 'press-pallof', 'press-pallof', 'tronco'),
      h('accesorio', 'accesorio', 'elevacion-gemelos', 'elevacion-gemelos', 'elevacion-gemelos', 'accesorio'),
      x('extra-1', 'rodilla', 'prensa-piernas', 'prensa-piernas'),
    ],
  },
  T2: {
    titulo: 'Torso: espalda y hombro',
    enfasis: 'Jalón, press de hombro y remo',
    huecos: [
      h('traccion', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho', 'jalon-pecho'),
      h('empuje', 'empuje-vertical', 'press-hombro-maquina', 'press-hombro-mancuernas', 'press-hombro-mancuernas'),
      h('traccion-2', 'traccion-horizontal', 'remo-polea', 'remo-mancuerna', 'remo-polea'),
      h('empuje-2', 'empuje-horizontal', 'flexion-inclinada', 'press-pecho-maquina', 'press-pecho-maquina'),
      h('tronco', 'tronco', 'bird-dog', 'plancha-lateral-rodillas', 'plancha-lateral-rodillas', 'tronco'),
      h('accesorio', 'accesorio', 'paseo-granjero', 'paseo-granjero', 'paseo-granjero', 'accesorio'),
      x('extra-1', 'traccion-horizontal', 'remo-polea', 'remo-mancuerna'),
      x('extra-2', 'empuje-horizontal', 'flexion-inclinada', 'flexion-inclinada'),
    ],
  },
  P2: {
    titulo: 'Pierna: cadera y glúteo',
    enfasis: 'Empuje de cadera, prensa y femoral',
    huecos: [
      h('bisagra', 'bisagra', 'puente-gluteos', 'hip-thrust', 'hip-thrust'),
      h('rodilla', 'rodilla', 'prensa-piernas', 'prensa-piernas', 'prensa-piernas'),
      h('bisagra-2', 'bisagra', 'curl-femoral-maquina', 'peso-muerto-mancuernas', 'peso-muerto-mancuernas'),
      h('rodilla-2', 'rodilla', 'sentadilla-banco', 'sentadilla-goblet', 'step-up'),
      h('tronco', 'tronco', 'plancha-rodillas', 'dead-bug', 'plancha-frontal', 'tronco'),
      h('accesorio', 'accesorio', 'elevacion-gemelos', 'elevacion-gemelos', 'elevacion-gemelos', 'accesorio'),
      x('extra-1', 'bisagra', 'curl-femoral-maquina', 'curl-femoral-maquina'),
    ],
  },
  T3: {
    titulo: 'Torso y abdomen',
    enfasis: 'Flexiones, remo y tronco',
    huecos: [
      h('empuje', 'empuje-horizontal', 'press-pecho-maquina', 'press-pecho-maquina', 'press-mancuernas-banco'),
      h('traccion', 'traccion-horizontal', 'remo-polea', 'remo-mancuerna', 'remo-mancuerna'),
      h('traccion-2', 'traccion-vertical', 'jalon-pecho', 'jalon-pecho', 'jalon-pecho'),
      h('empuje-2', 'empuje-vertical', 'press-hombro-maquina', 'press-hombro-maquina', 'press-hombro-maquina'),
      h('tronco', 'tronco', 'plancha-rodillas', 'press-pallof', 'press-pallof', 'tronco'),
      h('tronco-2', 'tronco', 'dead-bug', 'plancha-frontal', 'plancha-frontal', 'tronco'),
      x('extra-1', 'empuje-horizontal', 'flexion-inclinada', 'flexion-inclinada'),
      x('extra-2', 'accesorio', 'paseo-granjero', 'paseo-granjero'),
    ],
  },
}

export const NOMBRE_CLASE: Record<ClasePlantilla, string> = {
  A: 'Sesión A', B: 'Sesión B', C: 'Sesión C', D: 'Sesión D', E: 'Sesión E', U: 'Sesión única', MOV: 'Movilidad', CAR: 'Cardio',
}

const PALABRA_PATRON: Record<Patron, string> = {
  rodilla: 'piernas (rodilla)', bisagra: 'bisagra de cadera', 'empuje-horizontal': 'empuje horizontal',
  'empuje-vertical': 'empuje vertical', 'traccion-horizontal': 'remo', 'traccion-vertical': 'jalón',
  tronco: 'tronco', accesorio: 'accesorios', cardio: 'cardio', movilidad: 'movilidad',
}

/** Si un patrón se queda sin opciones se prueba el de la misma familia. */
const AFIN: Partial<Record<Patron, Patron>> = {
  'empuje-horizontal': 'empuje-vertical', 'empuje-vertical': 'empuje-horizontal',
  'traccion-horizontal': 'traccion-vertical', 'traccion-vertical': 'traccion-horizontal',
}

// ───────────── Selección de ejercicios ─────────────

export const nivelDe = (r: RespuestasEntreno): 1 | 2 | 3 => EXPERIENCIAS.find((e) => e.id === r.experiencia)?.nivel ?? 1

const permitido = (e: Ejercicio | undefined, r: RespuestasEntreno): e is Ejercicio =>
  !!e && !r.evitar.ejercicios.includes(e.id) && !r.evitar.patrones.includes(e.patron)

function elegir(hueco: Hueco, r: RespuestasEntreno, cat: Catalogo, usados: ReadonlySet<string>): Ejercicio | null {
  const nivel = nivelDe(r)
  const sirve = (id: string) => permitido(cat[id], r) && !usados.has(id)
  const candidatos = [
    hueco.preferidos[nivel - 1]!,
    ...[...hueco.preferidos].reverse().filter((id) => (cat[id]?.nivel ?? 9) <= nivel),
    ...(cat[hueco.preferidos[nivel - 1]!]?.alternativas ?? []).filter((id) => cat[id]?.patron === hueco.patron && cat[id]!.nivel <= nivel && !cat[id]!.casa),
    ...Object.values(cat).filter((e) => e.patron === hueco.patron && e.nivel <= nivel).map((e) => e.id),
  ]
  const id = candidatos.find(sirve)
  if (id) return cat[id]!
  const afin = AFIN[hueco.patron]
  if (!afin) return null
  return Object.values(cat).find((e) => e.patron === afin && e.nivel <= nivel && sirve(e.id)) ?? null
}

export interface Alternativas {
  /** Mismo patrón con otro equipo del gimnasio. */
  gimnasio: Ejercicio[]
  /** Peso corporal, silla, banda o mancuernas. */
  casa: Ejercicio[]
}

/** Sustitutos ilustrados y compatibles con lo que la persona evita. */
export function alternativasDe(id: string, r: RespuestasEntreno, cat: Catalogo): Alternativas {
  const e = cat[id]
  if (!e) return { gimnasio: [], casa: [] }
  const nivel = nivelDe(r)
  const ids = [...new Set([...e.alternativas, ...Object.values(cat).filter((x) => x.patron === e.patron && x.nivel <= Math.max(nivel, e.nivel)).map((x) => x.id)])]
  const xs = ids.filter((x) => x !== id).map((x) => cat[x]).filter((x): x is Ejercicio => permitido(x, r))
  return { gimnasio: xs.filter((x) => !x.casa), casa: xs.filter((x) => x.casa) }
}

// ───────────── Duración ─────────────

export function segundosItem(it: ItemSesion, e: Ejercicio, suave = false): number {
  const lados = e.porLado ? 2 : 1
  const trabajo = e.medida === 'minutos' ? it.max * 60 : e.medida === 'segundos' ? it.max * lados : it.max * SEG_REPETICION * lados
  return it.series * trabajo + (it.series - 1) * it.descansoS + (suave ? SEG_TRANSICION_SUAVE : SEG_TRANSICION)
}

export function minutosVersion(v: Pick<VersionSesion, 'calentamiento' | 'principal' | 'calma'>, cat: Catalogo): number {
  // La cinta del final se mide en kilómetros: no entra en los minutos de la ficha.
  const suma = (xs: ItemSesion[], suave: boolean) => xs.reduce((s, it) => s + (it.km ? 0 : segundosItem(it, cat[it.ejercicioId]!, suave)), 0)
  return Math.ceil((suma(v.calentamiento, true) + suma(v.principal, false) + suma(v.calma, true)) / 60)
}

// ───────────── Construcción de una ficha ─────────────

function dosis(e: Ejercicio, papel: Hueco['papel'], r: RespuestasEntreno, semanaBloque: number): Pick<ItemSesion, 'series' | 'min' | 'max' | 'descansoS'> {
  const nivel = nivelDe(r)
  const i = semanaBloque % SEMANAS_BLOQUE
  const principal = papel === 'principal'
  let series: number = [[3, 3, 3, 3], [3, 3, 4, 4], [4, 4, 5, 4]][nivel - 1]![i]!
  if (!principal) series = nivel === 1 ? 2 : 3
  if (principal && r.objetivo === 'fuerza' && nivel >= 2) series = Math.min(5, series + 1)
  if (e.medida === 'minutos') return { series: 1, min: 5, max: 8, descansoS: 0 }
  if (e.medida === 'segundos') {
    const [min, max] = ([[20, 30], [30, 45], [45, 60]] as const)[nivel - 1]!
    return { series, min, max, descansoS: 45 }
  }
  const rango: [number, number] = !principal ? [12, 15]
    : r.objetivo === 'fuerza' ? (nivel === 1 ? [10, 12] : [8, 10])
    : r.objetivo === 'resistencia' ? [15, 20] : [12, 15]
  const descansoS = !principal ? 45 : r.objetivo === 'fuerza' ? (nivel === 1 ? 90 : 120) : r.objetivo === 'resistencia' ? 45 : nivel === 1 ? 75 : 60
  return { series, min: rango[0], max: rango[1], descansoS }
}

const item = (clave: string, ejercicioId: string, series: number, min: number, max: number, descansoS = 0, nota?: string): ItemSesion =>
  ({ clave, ejercicioId, series, min, max, descansoS, ...(nota ? { nota } : {}) })

function calentamiento(r: RespuestasEntreno, cat: Catalogo, corto: boolean): ItemSesion[] {
  const posibles = [
    item('cal-1', 'marcha-sitio', 1, corto ? 1 : 2, corto ? 1 : 2),
    item('cal-2', 'circulos-brazos', 1, 8, 10),
    item('cal-3', 'bisagra-sin-peso', 1, 8, 10),
  ].filter((it) => permitido(cat[it.ejercicioId], r))
  return corto ? posibles.slice(0, 2) : posibles
}

function calma(r: RespuestasEntreno, cat: Catalogo): ItemSesion[] {
  return [item('fin-1', 'estiramiento-flexor-cadera', 1, 20, 30), item('fin-2', 'estiramiento-pecho-pared', 1, 20, 30)]
    .filter((it) => permitido(cat[it.ejercicioId], r))
}

function cardioPara(r: RespuestasEntreno, cat: Catalogo, alternar = 0): Ejercicio | null {
  const ids = ['caminar-cinta', 'bici-estatica', 'marcha-sitio']
  const xs = ids.map((id) => cat[id]).filter((e): e is Ejercicio => permitido(e, r))
  return xs.length ? xs[alternar % Math.min(2, xs.length)]! : null
}

const quiereCardio = (r: RespuestasEntreno) => [r.objetivo, r.objetivo2].some((o) => o === 'peso' || o === 'resistencia')

/** Todos los entrenos de fuerza acaban igual: cinta, caminando o corriendo, con una distancia mínima. */
export const KM_CINTA = 5
const itemCinta = (km: number = KM_CINTA): ItemSesion => ({ ...item('cinta', 'caminar-cinta', 1, 30, 50, 0, 'Caminando o corriendo, a tu ritmo.'), km })
const cinta = (r: RespuestasEntreno, cat: Catalogo): ItemSesion[] => (permitido(cat['caminar-cinta'], r) ? [itemCinta()] : [])

function construirVersion(
  huecos: { hueco: Hueco; ejercicio: Ejercicio }[], r: RespuestasEntreno, cat: Catalogo, limite: number, semanaBloque: number, corta: boolean,
): VersionSesion {
  const v = { calentamiento: calentamiento(r, cat, corta || limite < 30), principal: [] as ItemSesion[], calma: [] as ItemSesion[] }
  const nivel = nivelDe(r)
  const usados = huecos.filter(({ hueco }) => !(hueco.papel === 'accesorio' && (corta || (nivel === 1 && (hueco.extra || r.objetivo === 'habito')))))
  v.principal = usados.map(({ hueco, ejercicio }) => {
    const d = dosis(ejercicio, hueco.papel, r, semanaBloque)
    return item(hueco.clave, ejercicio.id, corta ? Math.min(nivel === 1 ? 2 : 3, d.series) : d.series, d.min, d.max, d.descansoS)
  })
  if (nivel > 1 && !corta && v.principal[0] && cat[v.principal[0].ejercicioId]!.medida === 'repeticiones') v.principal[0].nota = 'Antes, haz una serie con la mitad de peso para entrar en calor.'
  const dura = () => minutosVersion(v, cat)
  const papel = (it: ItemSesion) => usados.find((u) => u.hueco.clave === it.clave)!.hueco.papel

  // Recortes de menos a más importantes. Los descansos no se tocan.
  const quitar = (clave: string) => { v.principal = v.principal.filter((it) => it.clave !== clave) }
  while (dura() > limite) {
    const alReves = [...v.principal].reverse()
    const accesorio = alReves.find((it) => papel(it) === 'accesorio')
    // Se quita primero donde más series hay, para no dejar el final de la ficha en nada.
    const largo = alReves.filter((it) => it.series > 2).sort((a, b) => b.series - a.series)[0]
    const basicos = v.principal.filter((it) => papel(it) === 'principal')
    if (accesorio) quitar(accesorio.clave)
    else if (largo) largo.series -= 1
    else if (v.principal.length > 3) quitar(alReves[0]!.clave)
    else if (alReves.some((it) => it.series > 1)) alReves.find((it) => it.series > 1)!.series = 1
    else if (basicos.length > 2) quitar(basicos[basicos.length - 1]!.clave)
    else if (v.calentamiento.length > 1) v.calentamiento.pop()
    else break
  }

  const avisos: string[] = []
  const familia = (it: { patron: Patron }) => it.patron.split('-')[0]!
  const quedan = new Set(v.principal.map((it) => familia(cat[it.ejercicioId]!)))
  const fuera = [...new Set(usados.filter(({ hueco, ejercicio }) => hueco.papel !== 'accesorio' && !quedan.has(familia(ejercicio))).map(({ ejercicio }) => PALABRA_PATRON[ejercicio.patron]))]
  if (fuera.length) {
    const dentro = v.principal.map((it) => PALABRA_PATRON[cat[it.ejercicioId]!.patron])
    avisos.push(`En ${limite} min priorizamos ${enumerar([...new Set(dentro)])}. Queda fuera: ${enumerar(fuera)}.`)
  }

  if (!corta) {
    const c = calma(r, cat)
    v.calma = c
    if (dura() > limite) v.calma = c.slice(0, 1)
    if (dura() > limite) v.calma = []
  }
  v.principal.push(...cinta(r, cat))
  return { ...v, minutos: dura(), avisos }
}

/** Cuánto hay que esforzarse: así se sabe si el peso indicado es el adecuado. */
const CONSEJOS: Record<'inicio' | 'fuerte', [string, string, string, string]> = {
  inicio: [
    'Empieza con el peso indicado: al acabar cada serie deberían quedarte 2 o 3 repeticiones. La técnica va primero.',
    'Si llegas al máximo de repeticiones en todas las series, sube un poco el peso.',
    'Busca que las dos últimas repeticiones de cada serie cuesten de verdad, sin perder la técnica.',
    'Intenta mejorar el peso o las repeticiones de la primera semana.',
  ],
  fuerte: [
    'Empieza con el peso indicado: al acabar cada serie solo deberían quedarte 2 repeticiones. Si te sobran más, sube.',
    'Si llegas al máximo de repeticiones en todas las series, sube el peso más pequeño que puedas.',
    'Semana fuerte: una serie más en lo principal. Quédate a 1 repetición de no poder, con buena técnica.',
    'Intenta mejorar el peso o las repeticiones de la primera semana.',
  ],
}

function fichaFuerza(clase: ClasePlantilla, plantilla: Plantilla, r: RespuestasEntreno, cat: Catalogo, semanaBloque: number, avisos: Set<string>): ContenidoSesion {
  const p = PLANTILLAS[plantilla]
  const usados = new Set<string>()
  const huecos: { hueco: Hueco; ejercicio: Ejercicio }[] = []
  for (const hueco of p.huecos) {
    const ejercicio = elegir(hueco, r, cat, usados)
    if (ejercicio) {
      usados.add(ejercicio.id)
      huecos.push({ hueco, ejercicio })
      if (ejercicio.patron !== hueco.patron && hueco.papel === 'principal')
        avisos.add(`Sin opciones de ${PALABRA_PATRON[hueco.patron]}: lo cambiamos por ${PALABRA_PATRON[ejercicio.patron]}.`)
    } else if (hueco.papel !== 'accesorio') {
      avisos.add(`No queda ningún ejercicio de ${PALABRA_PATRON[hueco.patron]} compatible con lo que evitas. Las fichas van sin él.`)
    }
  }
  return {
    version: 1, clase, titulo: p.titulo, enfasis: p.enfasis, consejo: CONSEJOS[nivelDe(r) === 1 ? 'inicio' : 'fuerte'][semanaBloque % SEMANAS_BLOQUE]!,
    habitual: construirVersion(huecos, r, cat, r.minutos, semanaBloque, false),
    corta: construirVersion(huecos, r, cat, r.minutosPrisa, semanaBloque, true),
  }
}

function fichaSuave(clase: 'MOV' | 'CAR', r: RespuestasEntreno, cat: Catalogo, alternar: number): ContenidoSesion {
  const version = (limite: number): VersionSesion => {
    const v = { calentamiento: [] as ItemSesion[], principal: [] as ItemSesion[], calma: [] as ItemSesion[] }
    const cardio = cardioPara(r, cat, alternar)
    if (clase === 'CAR' && cardio) {
      const min = Math.min(30, Math.max(6, limite - 4))
      v.principal = [item('cardio', cardio.id, 1, Math.max(5, min - 5), min, 0, nivelDe(r) === 1 ? 'A un ritmo que te permita mantener una conversación.' : 'Cinco minutos suaves y después alterna 1 min fuerte y 2 min cómodos. Acaba suave.')]
      v.calma = [item('fin-1', 'estiramiento-gemelo-pared', 1, 20, 30)].filter((it) => permitido(cat[it.ejercicioId], r))
    } else {
      v.calentamiento = calentamiento(r, cat, true).slice(0, 1)
      v.principal = [
        item('mov-1', 'gato-camello', 2, 6, 8, 20), item('mov-2', 'rotacion-toracica', 2, 6, 8, 20),
        item('mov-3', 'bisagra-sin-peso', 2, 8, 10, 20), item('mov-4', 'estiramiento-flexor-cadera', 2, 20, 30, 15),
        item('mov-5', 'estiramiento-pecho-pared', 2, 20, 30, 15),
      ].filter((it) => permitido(cat[it.ejercicioId], r))
      while (minutosVersion(v, cat) > limite && v.principal.length > 1) v.principal.pop()
    }
    return { ...v, minutos: minutosVersion(v, cat), avisos: [] }
  }
  return {
    version: 1, clase, titulo: clase === 'MOV' ? 'Movilidad suave' : nivelDe(r) === 1 ? 'Cardio cómodo' : 'Cardio con cambios de ritmo',
    enfasis: clase === 'MOV' || nivelDe(r) === 1 ? 'Actividad complementaria de intensidad suave o moderada' : 'Cardio por intervalos',
    consejo: clase === 'MOV' || nivelDe(r) === 1 ? 'Hoy toca moverse sin forzar. Si prefieres pasear al aire libre, también vale.' : 'Los minutos fuertes tienen que costar. Si no los recuperas en los cómodos, baja un punto.',
    habitual: version(r.minutos), corta: version(r.minutosPrisa),
  }
}

// ───────────── Plan ─────────────

/** Cuántos días son de fuerza: crecen con los días que se entrena y con la experiencia. Siempre queda alguno suave a partir de seis. */
export function diasDeFuerza(r: RespuestasEntreno, n: number): number {
  if (n <= 3) return n
  // Alternar torso y pierna necesita poder trabajar las dos zonas.
  const evita = (...ps: Patron[]) => ps.every((p) => r.evitar.patrones.includes(p))
  if (evita('rodilla') || evita('bisagra') || evita('empuje-horizontal', 'empuje-vertical') || evita('traccion-horizontal', 'traccion-vertical')) return 3
  return nivelDe(r) === 1 ? (n === 4 ? 3 : 4) : nivelDe(r) === 2 ? (n <= 5 ? 4 : 5) : Math.min(n, 5)
}

const CLASES: ClasePlantilla[] = ['A', 'B', 'C', 'D', 'E']
function repartoSemanal(r: RespuestasEntreno, dias: readonly DiaSemana[]): { dia: DiaSemana; clase: ClasePlantilla; plantilla?: Plantilla }[] {
  const n = dias.length
  const cuantos = diasDeFuerza(r, n)
  const fuerza = n <= 3 ? [...dias] : repartirDias(cuantos, dias)
  const plantillas: Plantilla[] = n === 1 ? ['U'] : cuantos <= 3 ? ['A', 'B', 'C'] : ['T1', 'P1', 'T2', 'P2', 'T3']
  const suaves: ClasePlantilla[] = quiereCardio(r) || nivelDe(r) > 1 ? ['CAR', 'MOV'] : ['MOV', 'CAR']
  let f = 0
  let s = 0
  return [...dias].sort((a, b) => a - b).map((dia) => {
    if (!fuerza.includes(dia)) return { dia, clase: suaves[s++ % 2]! }
    const plantilla = plantillas[f]!
    return { dia, clase: n === 1 ? 'U' : CLASES[f++]!, plantilla }
  })
}

export function generarSemana(args: {
  usuarioId: string; respuestas: RespuestasEntreno; semana: FechaCivil; semanaBloque: number; catalogo: Catalogo; modo?: ModoSemana; avisos?: Set<string>
  /** Días concretos, cuando los habituales no sirven: semana ya empezada. */
  dias?: readonly DiaSemana[]
}): { semana: FechaCivil; modo: ModoSemana; objetivo: number; sesiones: SesionGenerada[] } {
  const { usuarioId, semana, semanaBloque, catalogo, modo = 'habitual', avisos = new Set<string>() } = args
  let r = args.respuestas
  let dias: DiaSemana[] = [...r.dias].sort((a, b) => a - b)
  if (modo === 'complicada') {
    dias = args.dias ? [...args.dias].sort((a, b) => a - b) : r.sesionesComplicada === 0 ? [] : repartirDias(r.sesionesComplicada, dias)
    r = { ...r, minutos: r.minutosPrisa, dias, diasPorSemana: dias.length }
  }
  const reparto = repartoSemanal(r, dias)
  const sesiones = reparto.map(({ dia, clase, plantilla }, i): SesionGenerada => ({
    id: uuidDe(`${usuarioId}|${semana}|${i + 1}`), semana, orden: i + 1, fecha: diaDeSemana(semana, dia),
    tipo: plantilla ? 'fuerza' : 'complementaria',
    contenido: !plantilla ? fichaSuave(clase === 'CAR' ? 'CAR' : 'MOV', r, catalogo, semanaBloque) : fichaFuerza(clase, plantilla, r, catalogo, semanaBloque, avisos),
  }))
  return { semana, modo, objetivo: sesiones.length, sesiones }
}

export function generarPlan(args: {
  usuarioId: string; respuestas: RespuestasEntreno; desde: FechaCivil; catalogo: Catalogo; semanas?: number
  /** Lunes en que empezó el bloque, para no reiniciar la progresión al cambiar respuestas a mitad. */
  ancla?: FechaCivil
}): PlanGenerado {
  const { usuarioId, respuestas: r, desde, catalogo, semanas = SEMANAS_BLOQUE } = args
  const primera = lunesDe(desde)
  const ancla = args.ancla ? lunesDe(args.ancla) : primera
  const avisos = new Set<string>()
  const generadas = Array.from({ length: semanas }, (_, i) => {
    const semana = sumarDias(primera, i * 7)
    const pos = Math.max(0, Math.round(diasEntre(ancla, semana) / 7))
    return generarSemana({ usuarioId, respuestas: r, semana, semanaBloque: pos, catalogo, avisos })
  })
  const sesiones = generadas.flatMap((g) => g.sesiones).filter((s) => s.fecha >= desde)
  for (const s of sesiones.slice(0, r.dias.length)) for (const a of s.contenido.habitual.avisos) avisos.add(a)
  return {
    semanas: generadas.map((g) => ({ semana: g.semana, modo: g.modo, objetivo: sesiones.filter((s) => s.semana === g.semana).length })),
    sesiones, avisos: [...avisos], explicaciones: explicar(r),
  }
}

const NUMERO = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco']
const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function explicar(r: RespuestasEntreno): string[] {
  const n = r.diasPorSemana
  const x = [`${n === 1 ? 'Un entrenamiento' : `${n} entrenamientos`} de hasta ${r.minutos} min: ${listaDias([...r.dias].sort((a, b) => a - b))}.`]
  const f = diasDeFuerza(r, n)
  if (n >= 4) x.push(`${f === n ? 'Todos' : mayuscula(NUMERO[f]!)} son de fuerza${f > 3 ? ', alternando torso y pierna' : ''}${f === n ? '' : `; ${n - f === 1 ? 'el otro es' : 'los demás son'} de cardio o movilidad`}.`)
  x.push(nivelDe(r) === 1 ? 'Empiezas con máquinas y movimientos fáciles de aprender.' : nivelDe(r) === 2 ? 'Combinas máquinas y mancuernas, con variantes intermedias.' : 'Usas más peso libre, 4 o 5 series en lo principal y cargas exigentes.')
  x.push({
    peso: 'Fuerza con descansos cortos para no parar.',
    habito: 'Los movimientos se repiten de una semana a otra para que entrenar sea fácil de mantener.',
    fuerza: 'Más series en los movimientos principales y descansos más largos.',
    resistencia: 'Más repeticiones y descansos breves.',
  }[r.objetivo])
  x.push(`Cada entrenamiento de fuerza acaba con ${KM_CINTA} km de cinta, como mínimo, caminando o corriendo. Van aparte de los minutos.`)
  x.push(`Con prisa, cada ficha tiene una versión de hasta ${r.minutosPrisa} min con los mismos movimientos principales.`)
  if (r.evitar.ejercicios.length || r.evitar.patrones.length) x.push('Hemos quitado lo que prefieres evitar y puesto alternativas del mismo tipo cuando las hay.')
  return x
}

/** El cardio que se puede programar o poner en lugar de un entreno: lo que tiene máquina y vídeo en el gimnasio. */
export const CARDIO: Readonly<Record<string, string>> = { Caminar: 'caminar-cinta', Correr: 'caminar-cinta', Bicicleta: 'bici-estatica' }

/** Si ese cardio se mide en kilómetros (la cinta) o en minutos (la bicicleta). */
export const cardioEnKm = (titulo: string): boolean => (CARDIO[titulo] ?? 'caminar-cinta') === 'caminar-cinta'

/**
 * La ficha de ese cardio: la cinta se mide en kilómetros, como la del final de cada entreno; la bicicleta, en minutos.
 * Con `km` o `min`, lo que la persona dijo que haría; si no, 5 km o 30-45 min. Sin versión corta distinta.
 */
export function fichaCardio(titulo: string, cat: Catalogo, km?: number | null, min?: number | null): ContenidoSesion {
  const ejercicio = CARDIO[titulo] ?? 'caminar-cinta'
  const v = { calentamiento: [] as ItemSesion[], principal: cardioEnKm(titulo) ? [itemCinta(km && km > 0 ? km : KM_CINTA)] : [item('cardio', ejercicio, 1, min && min > 0 ? min : 30, min && min > 0 ? min : 45)], calma: [] as ItemSesion[] }
  // Con el tiempo elegido, ese es el que dura: sin el margen que se añade a una ficha con varios ejercicios.
  const version: VersionSesion = { ...v, minutos: !cardioEnKm(titulo) && min && min > 0 ? min : minutosVersion(v, cat), avisos: [] }
  return { version: 1, clase: 'CAR', titulo, enfasis: 'Cardio', consejo: '', habitual: version, corta: version }
}

/** Traduce una ficha a casa, hueco a hueco, sin repetir movimientos. Devuelve lo que no tiene equivalente. */
export function versionEnCasa(v: VersionSesion, r: RespuestasEntreno, cat: Catalogo): { version: VersionSesion; sinOpcion: string[] } {
  const usados = new Set<string>()
  const sinOpcion: string[] = []
  const pasar = (it: ItemSesion): ItemSesion[] => {
    const e = cat[it.ejercicioId]!
    // Los kilómetros del final se quedan como están: en casa se hacen en la calle.
    if (it.km) return [it]
    const destino = e.casa && !usados.has(e.id) ? e : alternativasDe(e.id, r, cat).casa.find((x) => !usados.has(x.id))
    if (!destino) { sinOpcion.push(e.nombre); return [] }
    usados.add(destino.id)
    if (destino.id === e.id) return [it]
    // Un peso ajustado es del ejercicio, no del hueco.
    const resto = sinPeso(it)
    if (destino.medida === e.medida) return [{ ...resto, ejercicioId: destino.id }]
    const [min, max] = destino.medida === 'segundos' ? [20, 30] : destino.medida === 'minutos' ? [4, 8] : [8, 12]
    return [{ ...resto, ejercicioId: destino.id, min: min!, max: max! }]
  }
  const nueva = { calentamiento: v.calentamiento.flatMap(pasar), principal: v.principal.flatMap(pasar), calma: v.calma.flatMap(pasar) }
  return { version: { ...nueva, minutos: minutosVersion(nueva, cat), avisos: v.avisos }, sinOpcion }
}
