import type {
  ClasePlantilla, ContenidoSesion, DiaSemana, Ejercicio, FechaCivil, ItemSesion, ModoSemana, Objetivo, Patron, PlanGenerado,
  RespuestasEntreno, SesionGenerada, VersionSesion,
} from './tipos.ts'
import { diaDeSemana, diasEntre, enumerar, listaDias, lunesDe, sumarDias } from './fechas.ts'
import { llevaCarga, sinPeso, sinReps } from './cargas.ts'
import { EXPERIENCIAS, repartirDias } from './cuestionario.ts'
import { uuidDe } from './ids.ts'

/**
 * Motor de entrenamiento: determinista y sin efectos. Mismas respuestas, mismo
 * catálogo y misma fecha de inicio producen siempre la misma propuesta.
 */
export const VERSION_MOTOR = 4
export const SEMANAS_BLOQUE = 4
const SEG_REPETICION = 4
const SEG_TRANSICION = 60
const SEG_TRANSICION_SUAVE = 15

export type Catalogo = Record<string, Ejercicio>

// ───────────── Rutina ─────────────

/**
 * La rutina de tres días que un entrenador personal preparó para Jaime, tal como la escribió.
 * Marina hace la misma estructura con la variante suave de cada hueco, más fácil de aprender.
 */
interface Hueco {
  clave: string
  /** El ejercicio de la rutina y su variante suave. El orden de los huecos es el de la rutina. */
  ids: [string, string]
  /** Repeticiones de cada serie, por lado si el ejercicio lo es. `repsSuave`: las de la variante suave, si son otras. */
  reps: number[]
  repsSuave?: number[]
  /** Los que comparten bloque se hacen seguidos, sin descanso entre ellos: biserie o triserie. */
  bloque?: string
  /** `accesorio` es lo primero que se recorta si falta tiempo; `tronco` no cambia con el objetivo. */
  papel: 'principal' | 'tronco' | 'accesorio'
}

const h = (clave: string, id: string | [string, string], reps: number[], extra: Partial<Pick<Hueco, 'bloque' | 'papel' | 'repsSuave'>> = {}): Hueco =>
  ({ clave, ids: typeof id === 'string' ? [id, id] : id, reps, papel: 'principal', ...extra })

type Plantilla = 'A' | 'B' | 'C'
const PLANTILLAS: Record<Plantilla, { titulo: string; enfasis: string; huecos: Hueco[] }> = {
  A: {
    titulo: 'Tren inferior',
    enfasis: 'Sentadilla, zancada, peso muerto y empuje de cadera',
    huecos: [
      h('sentadilla', ['sentadilla-barra', 'sentadilla-goblet'], [12, 12, 10, 10]),
      h('zancada', ['zancada-mancuernas', 'zancada-atras'], [10, 10, 10]),
      h('peso-muerto', 'peso-muerto-mancuernas', [15, 15, 15]),
      h('cadera', ['hip-thrust-barra', 'hip-thrust'], [12, 12, 10, 10]),
      h('cuadriceps', 'extension-cuadriceps', [12, 12, 10], { bloque: 'a', papel: 'accesorio' }),
      h('abdomen', ['rodillas-pecho-colgado', 'rodillas-pecho-tumbado'], [25, 25, 25], { bloque: 'a', papel: 'tronco', repsSuave: [15, 15, 15] }),
    ],
  },
  B: {
    titulo: 'Tren superior',
    enfasis: 'Jalón, press de hombros, remo y press de pecho',
    huecos: [
      h('jalon', 'jalon-pecho', [15, 15, 12, 10]),
      h('hombro', 'press-hombro-mancuernas', [12, 12, 12]),
      h('face-pull', 'face-pull', [15, 15, 15], { papel: 'accesorio' }),
      h('remo', 'remo-polea', [12, 12, 10, 10]),
      h('pecho', 'press-mancuernas-banco', [12, 12, 12]),
      h('abdomen', ['rueda-abdominal', 'plancha-frontal'], [15, 15, 15], { papel: 'tronco', repsSuave: [30, 30, 30] }),
    ],
  },
  C: {
    titulo: 'Cuerpo completo',
    enfasis: 'Cuatro biseries y una triserie de abdomen',
    huecos: [
      h('subida', 'step-up', [10, 10, 10], { bloque: 'a' }),
      h('remo', 'remo-mancuerna', [10, 10, 10], { bloque: 'a' }),
      h('bulgara', ['sentadilla-bulgara', 'zancada-atras'], [12, 12, 12], { bloque: 'b' }),
      h('fondos', 'fondos-banco', [15, 15, 15], { bloque: 'b', papel: 'accesorio', repsSuave: [10, 10, 10] }),
      h('pullover', 'pullover-mancuerna', [15, 15, 15], { bloque: 'c' }),
      h('triceps', 'triceps-polea', [15, 15, 15], { bloque: 'c', papel: 'accesorio' }),
      h('prensa', 'prensa-piernas', [12, 12, 12], { bloque: 'd' }),
      h('femoral', 'curl-femoral-maquina', [15, 15, 15], { bloque: 'd' }),
      h('sit-up', 'sit-up', [20, 20, 20], { bloque: 'e', papel: 'tronco', repsSuave: [15, 15, 15] }),
      h('giro', 'giro-ruso', [20, 20, 20], { bloque: 'e', papel: 'tronco', repsSuave: [16, 16, 16] }),
      h('piernas', 'elevacion-piernas-tumbado', [20, 20, 20], { bloque: 'e', papel: 'tronco', repsSuave: [12, 12, 12] }),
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

const patronDe = (hueco: Hueco, cat: Catalogo): Patron => cat[hueco.ids[0]]!.patron

/** El ejercicio de la rutina o su variante suave; si la persona lo evita, el más parecido que quede. */
function elegir(hueco: Hueco, r: RespuestasEntreno, cat: Catalogo, usados: ReadonlySet<string>, suave: boolean): Ejercicio | null {
  const sirve = (id: string) => permitido(cat[id], r) && !usados.has(id)
  const [rutina, facil] = hueco.ids
  const patron = patronDe(hueco, cat)
  const candidatos = [
    suave ? facil : rutina, suave ? rutina : facil,
    ...(cat[rutina]?.alternativas ?? []).filter((id) => cat[id]?.patron === patron && !cat[id]!.casa),
    ...Object.values(cat).filter((e) => e.patron === patron).map((e) => e.id),
  ]
  const id = candidatos.find(sirve)
  if (id) return cat[id]!
  const afin = AFIN[patron]
  return afin ? Object.values(cat).find((e) => e.patron === afin && sirve(e.id)) ?? null : null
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
  const cuenta = it.reps ? it.reps.reduce((a, b) => a + b, 0) : it.series * it.max
  const trabajo = e.medida === 'minutos' ? cuenta * 60 : e.medida === 'segundos' ? cuenta * lados : cuenta * SEG_REPETICION * lados
  return trabajo + (it.series - 1) * it.descansoS + (suave ? SEG_TRANSICION_SUAVE : SEG_TRANSICION)
}

export function minutosVersion(v: Pick<VersionSesion, 'calentamiento' | 'principal' | 'calma'>, cat: Catalogo): number {
  // La cinta del final se mide en kilómetros: no entra en los minutos de la ficha.
  const suma = (xs: ItemSesion[], suave: boolean) => xs.reduce((s, it) => s + (it.km ? 0 : segundosItem(it, cat[it.ejercicioId]!, suave)), 0)
  return Math.ceil((suma(v.calentamiento, true) + suma(v.principal, false) + suma(v.calma, true)) / 60)
}

// ───────────── Construcción de una ficha ─────────────

/** Lo que cambia el objetivo: las repeticiones que escribió el entrenador se bajan para ganar fuerza y se suben para la resistencia. */
const REPS: Record<Objetivo, Record<number, number>> = {
  peso: {}, habito: {},
  fuerza: { 10: 8, 12: 10, 15: 12, 20: 15, 25: 20 },
  resistencia: { 10: 12, 12: 15, 15: 20, 20: 25, 25: 30 },
}

/** Al quitar series se conservan la primera y la última: lo que se sube de peso sigue subiendo. */
const repartir = (reps: number[], n: number): number[] => (n >= reps.length ? reps : n <= 1 ? reps.slice(0, 1) : Array.from({ length: n }, (_, k) => reps[Math.round((k * (reps.length - 1)) / (n - 1))]!))

/** El mismo ejercicio con menos series: si cada una tenía sus repeticiones, se reparten otra vez. */
export function conSeries(it: ItemSesion, n: number): ItemSesion {
  const x: ItemSesion = { ...it, series: n }
  if (!it.reps) return x
  const reps = repartir(it.reps, n)
  x.min = Math.min(...reps); x.max = Math.max(...reps)
  if (x.min < x.max) x.reps = reps
  else delete x.reps
  return x
}

const descansoDe = (hueco: Hueco, r: RespuestasEntreno): number =>
  hueco.papel === 'tronco' ? 45 : { peso: 60, habito: 75, fuerza: hueco.papel === 'principal' && nivelDe(r) > 1 ? 120 : 90, resistencia: 45 }[r.objetivo]

function dosis(e: Ejercicio, hueco: Hueco, r: RespuestasEntreno, suave: boolean, corta: boolean): Pick<ItemSesion, 'series' | 'min' | 'max' | 'descansoS' | 'reps'> {
  const nivel = nivelDe(r)
  if (e.medida === 'minutos') return { series: 1, min: 5, max: 8, descansoS: 0 }
  let reps = (suave || e.id !== hueco.ids[0]) && hueco.repsSuave ? hueco.repsSuave : hueco.reps
  // Si acabó siendo otro ejercicio, de aguantar: segundos en lugar de repeticiones.
  if (e.medida === 'segundos' && !hueco.ids.includes(e.id)) reps = reps.map(() => 30)
  if (e.medida === 'repeticiones' && hueco.papel !== 'tronco') reps = reps.map((n) => REPS[r.objetivo][n] ?? n)
  let series = reps.length
  // Coger hábito: la misma rutina con una serie menos. Quien empieza no pasa de tres.
  if (r.objetivo === 'habito') series = Math.max(2, series - 1)
  if (nivel === 1) series = Math.min(3, series)
  if (corta) series = Math.min(nivel === 1 ? 2 : 3, series)
  reps = repartir(reps, series)
  const min = Math.min(...reps), max = Math.max(...reps)
  return { series, min, max, descansoS: descansoDe(hueco, r), ...(min < max ? { reps } : {}) }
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
/** Con perder peso o mejorar la resistencia como objetivo, la cinta del final es más larga. */
export const kmCinta = (r: Pick<RespuestasEntreno, 'objetivo'>): number => (r.objetivo === 'resistencia' ? 7 : r.objetivo === 'peso' ? 6 : KM_CINTA)
const itemCinta = (km: number = KM_CINTA): ItemSesion => ({ ...item('cinta', 'caminar-cinta', 1, 30, 50, 0, 'Caminando o corriendo, a tu ritmo.'), km })
const cinta = (r: RespuestasEntreno, cat: Catalogo): ItemSesion[] => (permitido(cat['caminar-cinta'], r) ? [itemCinta(kmCinta(r))] : [])

function construirVersion(
  huecos: { hueco: Hueco; ejercicio: Ejercicio }[], r: RespuestasEntreno, cat: Catalogo, limite: number, suave: boolean, corta: boolean,
): VersionSesion {
  const v = { calentamiento: calentamiento(r, cat, corta || limite < 30), principal: [] as ItemSesion[], calma: [] as ItemSesion[] }
  const nivel = nivelDe(r)
  // Con prisa se quedan los movimientos principales y el abdomen.
  const usados = huecos.filter(({ hueco }) => !(hueco.papel === 'accesorio' && corta))
  const huecoDe = (it: ItemSesion) => usados.find((u) => u.hueco.clave === it.clave)!.hueco
  v.principal = usados.map(({ hueco, ejercicio }) => ({ ...item(hueco.clave, ejercicio.id, 1, 1, 1), ...dosis(ejercicio, hueco, r, suave, corta), ...(hueco.bloque ? { bloque: hueco.bloque } : {}) }))
  // Solo si lo primero lleva peso: sin él no hay mitad que valga.
  if (nivel > 1 && !corta && v.principal[0] && llevaCarga(cat[v.principal[0].ejercicioId]!)) v.principal[0].nota = 'Antes, haz una serie con la mitad de peso para entrar en calor.'
  // En una biserie o triserie solo se descansa al acabar la vuelta. Si un bloque se queda con un ejercicio, deja de serlo.
  // Y todos dan las mismas vueltas: las del que menos series tiene.
  const bloques = () => {
    v.principal = v.principal.map((it) => {
      const grupo = it.bloque ? v.principal.filter((x) => x.bloque === it.bloque) : []
      const vueltas = Math.min(it.series, ...grupo.map((x) => x.series))
      const x = vueltas < it.series ? conSeries(it, vueltas) : { ...it }
      if (grupo.length < 2) delete x.bloque
      return x
    })
    v.principal.forEach((it, k) => { it.descansoS = it.bloque && v.principal[k + 1]?.bloque === it.bloque ? 0 : descansoDe(huecoDe(it), r) })
  }
  bloques()
  const dura = () => minutosVersion(v, cat)
  const papel = (it: ItemSesion) => huecoDe(it).papel
  // Una serie menos: las repeticiones de cada serie se reparten otra vez.
  const menos = (it: ItemSesion, n = it.series - 1) => { v.principal = v.principal.map((x) => (x === it ? conSeries(it, n) : x)); bloques() }

  // Recortes de menos a más importantes. Los descansos no se tocan.
  const quitar = (clave: string) => { v.principal = v.principal.filter((it) => it.clave !== clave); bloques() }
  while (dura() > limite) {
    const alReves = [...v.principal].reverse()
    const accesorio = alReves.find((it) => papel(it) === 'accesorio')
    // Se quita primero donde más series hay, para no dejar el final de la ficha en nada.
    const largo = alReves.filter((it) => it.series > 2).sort((a, b) => b.series - a.series)[0]
    const basicos = v.principal.filter((it) => papel(it) === 'principal')
    if (accesorio) quitar(accesorio.clave)
    else if (largo) menos(largo)
    else if (v.principal.length > 3) quitar(alReves[0]!.clave)
    else if (alReves.some((it) => it.series > 1)) menos(alReves.find((it) => it.series > 1)!, 1)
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
  // En la versión habitual se dice también qué ejercicio de la rutina no ha cabido.
  const sinSitio = usados.filter(({ hueco }) => !v.principal.some((it) => it.clave === hueco.clave)).map(({ ejercicio }) => ejercicio.nombre)
  if (!corta && !fuera.length && sinSitio.length) avisos.push(`En ${limite} min no cabe todo. Queda fuera: ${enumerar(sinSitio)}.`)

  if (!corta) {
    const c = calma(r, cat)
    v.calma = c
    if (dura() > limite) v.calma = c.slice(0, 1)
    if (dura() > limite) v.calma = []
  }
  for (const it of v.principal) if (it.reps) it.nota = [it.nota, 'Sube el peso cuando bajan las repeticiones.'].filter(Boolean).join(' ')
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
    'Semana fuerte: quédate a 1 repetición de no poder, con buena técnica.',
    'Intenta mejorar el peso o las repeticiones de la primera semana.',
  ],
}

function fichaFuerza(clase: ClasePlantilla, plantilla: Plantilla, r: RespuestasEntreno, cat: Catalogo, semanaBloque: number, avisos: Set<string>, suave: boolean): ContenidoSesion {
  const p = PLANTILLAS[plantilla]
  const usados = new Set<string>()
  const huecos: { hueco: Hueco; ejercicio: Ejercicio }[] = []
  for (const hueco of p.huecos) {
    const ejercicio = elegir(hueco, r, cat, usados, suave)
    const patron = patronDe(hueco, cat)
    if (ejercicio) {
      usados.add(ejercicio.id)
      huecos.push({ hueco, ejercicio })
      if (ejercicio.patron !== patron && hueco.papel === 'principal')
        avisos.add(`Sin opciones de ${PALABRA_PATRON[patron]}: lo cambiamos por ${PALABRA_PATRON[ejercicio.patron]}.`)
    } else if (hueco.papel !== 'accesorio') {
      avisos.add(`No queda ningún ejercicio de ${PALABRA_PATRON[patron]} compatible con lo que evitas. Las fichas van sin él.`)
    }
  }
  return {
    version: 1, clase, titulo: p.titulo, enfasis: p.enfasis, consejo: CONSEJOS[nivelDe(r) === 1 ? 'inicio' : 'fuerte'][semanaBloque % SEMANAS_BLOQUE]!,
    habitual: construirVersion(huecos, r, cat, r.minutos, suave, false),
    corta: construirVersion(huecos, r, cat, r.minutosPrisa, suave, true),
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

/** Cuántos días son de fuerza: la rutina tiene tres. Con más días, los demás son de cardio o movilidad. */
export function diasDeFuerza(_r: RespuestasEntreno, n: number): number {
  return Math.min(n, 3)
}

/** Marina hace la rutina con las variantes suaves; Jaime, tal como la escribió su entrenador. */
export const esSuave = (usuarioId: string): boolean => usuarioId === 'marina'

const CLASES: ClasePlantilla[] = ['A', 'B', 'C', 'D', 'E']
function repartoSemanal(r: RespuestasEntreno, dias: readonly DiaSemana[]): { dia: DiaSemana; clase: ClasePlantilla; plantilla?: Plantilla }[] {
  const n = dias.length
  const cuantos = diasDeFuerza(r, n)
  const fuerza = n <= 3 ? [...dias] : repartirDias(cuantos, dias)
  // Un solo día: el de cuerpo completo. Dos: tren inferior y superior.
  const plantillas: Plantilla[] = n === 1 ? ['C'] : ['A', 'B', 'C']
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
    contenido: !plantilla ? fichaSuave(clase === 'CAR' ? 'CAR' : 'MOV', r, catalogo, semanaBloque) : fichaFuerza(clase, plantilla, r, catalogo, semanaBloque, avisos, esSuave(usuarioId)),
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

function explicar(r: RespuestasEntreno): string[] {
  const n = r.diasPorSemana
  const x = [`${n === 1 ? 'Un entrenamiento' : `${n} entrenamientos`} de hasta ${r.minutos} min: ${listaDias([...r.dias].sort((a, b) => a - b))}.`]
  const partes = n === 1 ? 'cuerpo completo' : n === 2 ? 'tren inferior y tren superior' : 'tren inferior, tren superior y cuerpo completo'
  x.push(`Es la rutina de un entrenador personal: ${partes}.`)
  if (n >= 4) x.push(`Tres son de fuerza; ${n === 4 ? 'el otro es' : 'los demás son'} de cardio o movilidad.`)
  x.push({
    peso: 'Tal como está escrita, con descansos cortos.',
    habito: 'Con una serie menos en cada ejercicio: más corta y fácil de mantener.',
    fuerza: 'Con menos repeticiones, más peso y descansos largos.',
    resistencia: 'Con más repeticiones y descansos breves.',
  }[r.objetivo])
  x.push(nivelDe(r) === 1 ? 'Empiezas con pesos ligeros y tres series como mucho.' : nivelDe(r) === 2 ? 'Empiezas con pesos medios.' : 'Empiezas con pesos exigentes.')
  x.push(`Cada entrenamiento de fuerza acaba con ${kmCinta(r)} km de cinta, como mínimo, caminando o corriendo. Van aparte de los minutos.`)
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
    if (destino.medida === e.medida) return [{ ...sinPeso(it), ejercicioId: destino.id }]
    const resto = sinReps(sinPeso(it))
    const [min, max] = destino.medida === 'segundos' ? [20, 30] : destino.medida === 'minutos' ? [4, 8] : [8, 12]
    return [{ ...resto, ejercicioId: destino.id, min: min!, max: max! }]
  }
  const nueva = { calentamiento: v.calentamiento.flatMap(pasar), principal: v.principal.flatMap(pasar), calma: v.calma.flatMap(pasar) }
  return { version: { ...nueva, minutos: minutosVersion(nueva, cat), avisos: v.avisos }, sinOpcion }
}
