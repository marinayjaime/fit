/**
 * Contrato común del dominio. Sin dependencias de interfaz ni de red.
 * Fechas civiles: cadenas ISO `YYYY-MM-DD`. Instantes: ISO en UTC.
 */

export type FechaCivil = string
export type Slug = 'marina' | 'jaime'
/** 0 = lunes … 6 = domingo */
export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6

// ───────────────────────────── Ejercicios ─────────────────────────────

export type Patron =
  | 'rodilla'
  | 'bisagra'
  | 'empuje-horizontal'
  | 'empuje-vertical'
  | 'traccion-horizontal'
  | 'traccion-vertical'
  | 'tronco'
  | 'accesorio'
  | 'cardio'
  | 'movilidad'

export type Equipo =
  | 'ninguno'
  | 'silla'
  | 'mancuernas'
  | 'banco'
  | 'cajon'
  | 'banda'
  | 'maquina'
  | 'polea'
  | 'cinta'
  | 'bici'
  | 'barra'
  | 'rueda'

/** Cómo se anota la carga. `por-mano`: kg de cada mancuerna. `total`: kg de la máquina o del conjunto. */
export type ModoCarga = 'total' | 'por-mano' | 'corporal' | 'banda' | 'tiempo'

export interface Ejercicio {
  /** Identificador estable: nunca se reutiliza ni se cambia (lo guarda el historial). */
  id: string
  nombre: string
  patron: Patron
  musculos: string[]
  equipo: Equipo[]
  equipoTexto: string
  /** 1 = fácil de aprender, 2 = intermedio, 3 = para quien ya entrena. */
  nivel: 1 | 2 | 3
  /** Se puede hacer en casa con peso corporal, una silla, una banda o mancuernas. */
  casa: boolean
  modoCarga: ModoCarga
  /** Las repeticiones (o segundos) se cuentan por lado. */
  porLado: boolean
  medida: 'repeticiones' | 'segundos' | 'minutos'
  posicionInicial: string
  posicionFinal: string
  recorrido: string
  /** 2 a 4 instrucciones. */
  instrucciones: string[]
  errores: string[]
  respiracion?: string
  /** Ids de ejercicios sustitutos, del más al menos parecido. */
  alternativas: string[]
  /** Textos alternativos de las dos fotos `videos/<id>-1.webp` y `-2.webp`; juntos describen el vídeo. */
  alt: [string, string]
}

// ───────────────────────────── Cuestionario ─────────────────────────────

export type Objetivo = 'peso' | 'habito' | 'fuerza' | 'resistencia'
export type Experiencia = 'empiezo' | 'retomando' | 'a-veces' | 'regular'

export interface RespuestasEntreno {
  objetivo: Objetivo
  objetivo2: Objetivo | null
  /** En kg. Solo viajan en el borrador: al confirmar, el peso pasa a las medidas y el objetivo a las preferencias. Sin definir, no se ha tocado. */
  peso?: number | null
  pesoObjetivo?: number | null
  diasPorSemana: number
  dias: DiaSemana[]
  minutos: number
  minutosPrisa: number
  experiencia: Experiencia
  evitar: {
    ejercicios: string[]
    patrones: Patron[]
    texto: string
    /** La persona ha revisado las equivalencias que sugiere el texto libre. */
    textoRevisado: boolean
  }
  sesionesComplicada: number
}

export interface Respuestas {
  entreno: RespuestasEntreno
}

// ───────────────────────────── Entrenamiento ─────────────────────────────

export type ClasePlantilla = 'A' | 'B' | 'C' | 'D' | 'E' | 'U' | 'MOV' | 'CAR'

export interface ItemSesion {
  /** Clave estable dentro de la ficha, p. ej. `rodilla-1`. */
  clave: string
  ejercicioId: string
  series: number
  /** Rango de repeticiones, segundos o minutos, según la medida del ejercicio. */
  min: number
  max: number
  descansoS: number
  nota?: string
  /** Peso fijado al aceptar un ajuste. Sin él se usa el sugerido. */
  pesoKg?: number
  /** Distancia mínima, en km: la cinta con la que acaba cada entreno. Se mide en kilómetros, no en minutos. */
  km?: number
  /** Repeticiones de cada serie cuando no son las mismas: al bajar, se sube el peso. */
  reps?: number[]
  /** Biserie o triserie: los ejercicios seguidos con el mismo bloque se hacen uno tras otro, sin descanso entre ellos. */
  bloque?: string
}

export interface VersionSesion {
  calentamiento: ItemSesion[]
  principal: ItemSesion[]
  calma: ItemSesion[]
  /** Minutos estimados con calentamiento, series, descansos y transiciones. */
  minutos: number
  avisos: string[]
}

export interface ContenidoSesion {
  version: 1
  clase: ClasePlantilla
  titulo: string
  enfasis: string
  consejo: string
  habitual: VersionSesion
  corta: VersionSesion
  /** Ajuste aceptado al terminar otro entreno. Con `version`, la sesión se abre por esa. */
  ajuste?: { entreno: string; version?: 'corta' }
  /** Programada a mano en el calendario, fuera del plan: se puede eliminar. */
  anadida?: true
}

export interface SesionGenerada {
  id: string
  semana: FechaCivil
  orden: number
  fecha: FechaCivil
  tipo: 'fuerza' | 'complementaria'
  contenido: ContenidoSesion
}

export type ModoSemana = 'habitual' | 'complicada'

export interface SemanaGenerada {
  semana: FechaCivil
  modo: ModoSemana
  objetivo: number
}

export interface PlanGenerado {
  semanas: SemanaGenerada[]
  sesiones: SesionGenerada[]
  /** Limitaciones y explicaciones ligadas a las respuestas. */
  avisos: string[]
  explicaciones: string[]
}
