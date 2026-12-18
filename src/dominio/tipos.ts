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

// ───────────────────────────── Cocina ─────────────────────────────

export type TipoComida = 'desayuno' | 'comida' | 'cena'
export type Unidad = 'g' | 'ml' | 'ud'

/** Los 14 alérgenos de declaración obligatoria (Reglamento UE 1169/2011). */
export type Alergeno =
  | 'gluten'
  | 'crustaceos'
  | 'huevo'
  | 'pescado'
  | 'cacahuete'
  | 'soja'
  | 'lacteos'
  | 'frutos-cascara'
  | 'apio'
  | 'mostaza'
  | 'sesamo'
  | 'sulfitos'
  | 'altramuces'
  | 'moluscos'

export type Seccion =
  | 'fruta-verdura'
  | 'legumbres-despensa'
  | 'frigorifico'
  | 'carne-pescado'
  | 'congelados'
  | 'otros'

export type GrupoAlimento =
  | 'hortaliza'
  | 'fruta'
  | 'tuberculo'
  | 'cereal'
  | 'fruto-seco'
  | 'pescado'
  | 'huevo'
  | 'lacteo'
  | 'carne-blanca'
  | 'carne-roja'
  | 'grasa'
  | 'condimento'

export interface Ingrediente {
  /** Identificador canónico estable. */
  id: string
  /** Nombre genérico de compra, p. ej. «atún en conserva al natural». */
  nombre: string
  seccion: Seccion
  grupo: GrupoAlimento
  /** Unidad canónica en la que se agrega la compra. */
  unidad: Unidad
  /** Alérgenos que contiene por naturaleza. */
  contiene: Alergeno[]
  /** Alérgenos que dependen del producto o de las trazas: hay que mirar la etiqueta. */
  porVerificar: Alergeno[]
  /** Aclara si el peso es en crudo, en seco, escurrido… */
  notaPeso?: string
  /** Ya no se usa en recetas ni se busca en la compra; se conserva para lo guardado. */
  retirado?: true
  /** Envase orientativo y genérico, p. ej. «bote de 400 g escurridos». No son precios ni stock. */
  envase?: string
  /** Básico de despensa que suele haber en casa (aceite, especias…). */
  basico?: boolean
}

export interface LineaReceta {
  ingrediente: string
  /** Cantidad para `racionesBase`, en la unidad canónica del ingrediente. */
  cantidad: number
  /** Aclaración de cocina: «en dados», «escurridos»… */
  nota?: string
}

export interface Sustitucion {
  /** Ingrediente de la receta que se cambia. */
  de: string
  /** Ingrediente que entra. */
  a: string
  /** Cantidad nueva = cantidad original × factor (en la unidad canónica de `a`). */
  factor: number
  nota?: string
  /** Qué cambia en la preparación: [texto de la receta, lo que hay que hacer]. */
  pasos?: readonly (readonly [string, string])[]
}

export interface Receta {
  id: string
  nombre: string
  tipos: TipoComida[]
  racionesBase: number
  minutosActivos: number
  minutosTotales: number
  ingredientes: LineaReceta[]
  pasos: string[]
  /** Etiquetas comprobables por ingredientes (hay test): vegetariana, vegana, pescado, rapida… */
  etiquetas: EtiquetaReceta[]
  coste: 1 | 2 | 3
  sustituciones: Sustitucion[]
  /** Se puede preparar en lote y aguanta este número de días en nevera (0 = consumir al momento). */
  diasConserva: number
  aprovechamiento?: string
  /** Ya no se propone ni se elige, pero los menús guardados la siguen abriendo. */
  retirada?: true
}

export type EtiquetaReceta = 'vegetariana' | 'vegana' | 'pescado' | 'carne' | 'rapida' | 'festiva'

export interface Tentempie {
  id: string
  nombre: string
  ingredientes: LineaReceta[]
  nota?: string
}

/** Un hueco de un menú base. `sobrasDe` apunta a otro hueco anterior de la misma semana que se cocina en lote. */
export interface HuecoBase {
  receta: string
  sobrasDe?: { dia: DiaSemana; tipo: TipoComida }
}

export interface MenuBase {
  id: string
  nombre: string
  descripcion: string
  /** 7 días, índice 0 = lunes. */
  dias: Record<TipoComida, HuecoBase>[]
}

// ───────────────────────────── Cuestionario ─────────────────────────────

export type Objetivo = 'peso' | 'habito' | 'fuerza' | 'resistencia'
export type Experiencia = 'empiezo' | 'retomando' | 'a-veces' | 'regular'
export type Modalidad = 'diario' | 'lotes' | 'mixto'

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

export type Presupuesto = { estado: 'por-decidir' } | { estado: 'rango'; min: number; max: number }

export interface RespuestasNutricion {
  comidas: Record<TipoComida, boolean>
  fuera: Record<TipoComida, DiaSemana[]>
  restricciones: {
    estado: 'ninguna' | 'indicadas' | 'pendiente'
    /** Alergias o intolerancias. */
    alergenos: Alergeno[]
    /** Ingredientes que prefiere evitar (ids canónicos). */
    evitar: string[]
    /** Nota privada: nunca sale del perfil. */
    texto: string
  }
  minutosCocina: number
  presupuesto: Presupuesto
  modalidad: Modalidad
}

export interface Respuestas {
  entreno: RespuestasEntreno
  nutricion: RespuestasNutricion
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
