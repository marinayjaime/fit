/**
 * Reglas de los datos: qué tablas hay, qué valores admiten y qué hace cada operación.
 * Lo ejecutan el script de Google (datos reales), la demo y las pruebas.
 * Sin navegador, sin Google y sin fechas de JavaScript: todo lo de fuera entra por `Entorno`.
 * Los errores esperables empiezan por FIT_ para que la app los explique.
 */
export type Persona = 'marina' | 'jaime'
export type Fila = Record<string, unknown>
export type Filtros = Record<string, string | number | boolean>
export type Peticion =
  | { tipo: 'leer'; tablas: string[] }
  | { tipo: 'guardar'; tabla: string; fila: Fila }
  | { tipo: 'actualizar'; tabla: string; cambios: Fila; filtros: Filtros }
  | { tipo: 'borrar'; tabla: string; filtros: Filtros }
  | { tipo: 'rpc'; nombre: string; args: Fila }
/** `tablas`: lo leído, o cómo queda lo que toca el cambio, para no tener que volver a pedirlo. */
export interface Respuesta { r: unknown; tablas: Record<string, Fila[]> }
/** `hoy` es la fecha civil de Madrid; `ahora`, el instante en ISO. */
export interface Entorno { hoy: string; ahora: string; uuid: () => string }

export const PERSONAS: readonly Persona[] = ['marina', 'jaime']
const INICIO = '2026-12-21'

// ───────────── Tablas ─────────────

type Regla = (v: unknown) => boolean
interface Tabla {
  /** `persona`: cada fila es de alguien y solo aparece en su perfil. `casa`: compartida. */
  de: 'persona' | 'casa'
  /** Es de alguien, pero se ve en los dos perfiles. */
  visible?: boolean
  clave: string[]
  unicas?: string[][]
  columnas: Record<string, Regla>
  inicial?: Fila
}
const FECHA = /^\d{4}-\d\d-\d\d$/
const dias = (f: string): number => Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) / 86_400_000
const fecha: Regla = (v) => typeof v === 'string' && FECHA.test(v) && new Date(dias(v) * 86_400_000).toISOString().slice(0, 10) === v
const lunes: Regla = (v) => fecha(v) && (dias(v as string) + 3) % 7 === 0
const instante: Regla = (v) => typeof v === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)
const texto = (max = 80, min = 1): Regla => (v) => typeof v === 'string' && v.length >= min && v.length <= max
const numero = (min: number, max: number, entero = false): Regla => (v) => typeof v === 'number' && v >= min && v <= max && (!entero || v % 1 === 0)
const uno = (...xs: string[]): Regla => (v) => xs.indexOf(v as string) >= 0
const logico: Regla = (v) => typeof v === 'boolean'
const objeto: Regla = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const lista: Regla = (v) => Array.isArray(v)
const quiza = (r: Regla): Regla => (v) => v === null || r(v)
const id = texto()
const persona: Regla = uno(...PERSONAS)
const lugar = uno('gimnasio', 'casa')
const comida = uno('desayuno', 'comida', 'cena')
const cocina = { minutos: numero(10, 180, true), presupuesto: objeto, modalidad: uno('diario', 'lotes', 'mixto') }
const rev = numero(1, 1e9, true)

/** El orden de las columnas es el de la hoja. Las columnas nuevas, siempre al final. */
export const TABLAS: Record<string, Tabla> = {
  ajustes: { de: 'persona', clave: ['persona'], columnas: { persona, preferencias: objeto } },
  cuestionarios: {
    de: 'persona', clave: ['persona'], inicial: { borrador: null, paso: null, confirmadas: null, confirmado_en: null },
    columnas: { persona, borrador: quiza(objeto), paso: quiza(texto()), confirmadas: quiza(objeto), confirmado_en: quiza(instante) },
  },
  planes: { de: 'persona', clave: ['id'], columnas: { id, persona, solicitud: id, desde: fecha, respuestas: objeto, creado_en: instante, sustituido_en: quiza(instante) } },
  semanas_entreno: { de: 'persona', clave: ['persona', 'semana'], columnas: { persona, semana: lunes, modo: uno('habitual', 'complicada'), objetivo: numero(0, 7, true), manual: logico } },
  sesiones: {
    de: 'persona', clave: ['id'], unicas: [['persona', 'fecha'], ['persona', 'semana', 'orden']],
    columnas: { id, persona, plan_id: quiza(id), semana: lunes, orden: numero(1, 14, true), fecha, tipo: uno('fuerza', 'complementaria'), contenido: objeto, estado: uno('planificada', 'omitida'), manual: logico },
  },
  // `extra`: otra visita real del mismo día, añadida de forma expresa.
  visitas: { de: 'persona', clave: ['id'], unicas: [['persona', 'sesion_id']], columnas: { id, persona, fecha, lugar, sesion_id: quiza(id), extra: logico } },
  entrenos: {
    de: 'persona', clave: ['id'], unicas: [['persona', 'sesion_id']],
    columnas: { id, persona, sesion_id: quiza(id), fecha, version: uno('habitual', 'corta'), lugar, contenido: objeto, estado: uno('en-curso', 'finalizado'), iniciado_en: instante, terminado_en: quiza(instante) },
  },
  series: {
    de: 'persona', clave: ['id'], unicas: [['entreno_id', 'clave', 'ejercicio_id', 'numero']],
    columnas: {
      id, persona, entreno_id: id, clave: id, ejercicio_id: id, numero: numero(1, 20, true), cantidad: quiza(numero(0, 3600)), carga_kg: quiza(numero(0, 1000)),
      modo_carga: uno('total', 'por-mano', 'corporal', 'banda', 'tiempo'), por_lado: logico, esfuerzo: quiza(numero(1, 10, true)), hecha: logico, editado_en: instante,
    },
  },
  medidas: { de: 'persona', clave: ['id'], unicas: [['persona', 'tipo', 'fecha']], columnas: { id, persona, fecha, tipo: uno('peso', 'cintura', 'cadera', 'pecho', 'brazo', 'muslo'), valor: numero(0.1, 499.9) } },
  revisiones: { de: 'persona', clave: ['persona', 'semana'], columnas: { persona, semana: lunes, energia: quiza(numero(1, 5, true)), dificultad: quiza(numero(1, 5, true)), nota: texto(500, 0) } },
  propuestas_menu: { de: 'persona', clave: ['id'], columnas: { id, persona, desde: fecha, contenido: objeto, estado: uno('pendiente', 'aplicada', 'descartada') } },
  // Lo que cada persona acepta enseñar para organizar la cocina. `evitar` nulo: no compartido.
  cocina_preferencias: { de: 'persona', visible: true, clave: ['persona'], columnas: { persona, ...cocina, evitar: quiza(lista) } },
  cocina_acuerdo: { de: 'casa', clave: ['casa'], inicial: { casa: 'casa' }, columnas: { casa: uno('casa'), ...cocina } },
  menu_comidas: { de: 'casa', clave: ['id'], unicas: [['fecha', 'tipo']], columnas: { id, fecha, tipo: comida, manual: logico, nota: texto(200, 0), rev } },
  preparaciones: { de: 'casa', clave: ['id'], columnas: { id, fecha, tipo: comida, receta_id: id, raciones: numero(0.01, 40), rev } },
  asignaciones: {
    de: 'casa', clave: ['id'], unicas: [['comida_id', 'para']],
    columnas: { id, comida_id: id, para: persona, come: uno('casa', 'fuera'), preparacion_id: quiza(id), raciones: numero(0, 10), sustituciones: lista, estado: uno('confirmada', 'provisional', 'por-verificar', 'revisar'), rev },
  },
  compra_articulos: {
    de: 'casa', clave: ['id'], unicas: [['semana', 'ingrediente_id']], inicial: { ingrediente_id: null, nombre: null, cantidad_texto: null, seccion: 'otros', estado: 'pendiente', cubierta: null, rev: 1 },
    columnas: { id, semana: lunes, origen: uno('menu', 'manual'), ingrediente_id: quiza(id), nombre: quiza(texto()), cantidad_texto: quiza(texto(40)), seccion: id, estado: uno('pendiente', 'tenemos', 'carro'), cubierta: quiza(numero(0, 1e8)), rev },
  },
  compra_ajustes: { de: 'casa', clave: ['semana'], columnas: { semana: lunes, tipos: lista } },
  recetas_favoritas: { de: 'casa', clave: ['receta_id'], columnas: { receta_id: id } },
  // Cambios del menú ya aplicados y planes ya confirmados: reintentar no duplica. Se escriben al final.
  menu_operaciones: { de: 'casa', clave: ['id'], columnas: { id } },
}
/** Tablas que la app relee juntas: se devuelven con cada cambio. */
const GRUPOS = [['sesiones', 'semanas_entreno', 'visitas', 'entrenos', 'series'], ['menu_comidas', 'preparaciones', 'asignaciones', 'propuestas_menu'], ['compra_articulos', 'compra_ajustes'], ['cocina_preferencias', 'cocina_acuerdo']]
const OPERACIONES_RECORDADAS = 300

const fallo: (codigo: string, mensaje: string) => never = (codigo, mensaje) => { throw new Error(`FIT_${codigo}: ${mensaje}`) }
const CAMBIADO = 'el menú ha cambiado mientras lo editabas'
const SESION_CAMBIADA = 'una sesión ha cambiado desde la vista previa'
const tiene = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k)
const igual = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)
const llave = (f: Fila, columnas: string[]): string => JSON.stringify(columnas.map((c) => f[c]))

// ───────────── Motor ─────────────

/**
 * Una petición de una persona. Trabaja en memoria: si algo falla no se ha escrito nada, y lo que
 * cambia se recoge al final con `cambios()`. Las filas no se modifican: se sustituyen.
 */
export class Motor {
  private readonly tablas = new Map<string, Fila[]>()
  private readonly antes = new Map<string, Fila[]>()
  private readonly yo: Persona
  private readonly entorno: Entorno
  private readonly cargar: (tabla: string) => Fila[]

  constructor(yo: Persona, entorno: Entorno, cargar: (tabla: string) => Fila[]) {
    if (!persona(yo)) fallo('PERSONA', 'elige Marina o Jaime')
    this.yo = yo
    this.entorno = entorno
    this.cargar = cargar
  }

  ejecutar(p: Peticion): Respuesta {
    if (p.tipo === 'leer') return { r: null, tablas: this.vistas(p.tablas) }
    let r: unknown = null
    if (p.tipo === 'guardar') this.guardar(p.tabla, p.fila)
    else if (p.tipo === 'actualizar') r = this.actualizar(p.tabla, p.cambios, p.filtros)
    else if (p.tipo === 'borrar') r = this.borrar(p.tabla, p.filtros)
    else if (p.tipo === 'rpc' && tiene(this.funciones, p.nombre)) r = this.funciones[p.nombre as keyof Motor['funciones']](p.args)
    else fallo('PETICION', 'operación desconocida')
    this.comprobarUnicas()
    const tocadas = new Set(this.cambios().map((c) => c.tabla))
    for (const g of GRUPOS) if (g.some((t) => tocadas.has(t))) g.forEach((t) => tocadas.add(t))
    tocadas.delete('menu_operaciones')
    return { r, tablas: this.vistas([...tocadas]) }
  }
  /** Los registros de «ya aplicado» van al final: si algo se corta a medias, reintentar no lo da por hecho. */
  cambios(): { tabla: string; antes: Fila[]; despues: Fila[] }[] {
    const ultimas = ['planes', 'menu_operaciones']
    return [...this.tablas.keys()].filter((t) => this.antes.get(t) !== this.tablas.get(t)).sort((a, b) => ultimas.indexOf(a) - ultimas.indexOf(b))
      .map((tabla) => ({ tabla, antes: this.antes.get(tabla)!, despues: this.tablas.get(tabla)! }))
  }

  // ───── Filas ─────

  private def(t: string): Tabla { return tiene(TABLAS, t) ? TABLAS[t]! : fallo('PETICION', 'tabla desconocida') }
  private todas(t: string): Fila[] {
    this.def(t)
    if (!this.tablas.has(t)) { const x = this.cargar(t); this.antes.set(t, x); this.tablas.set(t, x) }
    return this.tablas.get(t)!
  }
  private poner(t: string, filas: Fila[]): void { this.todas(t); this.tablas.set(t, filas) }
  /** Las que puede cambiar quien pide: las suyas y las de casa. */
  private mias(t: string): Fila[] { const xs = this.todas(t); return this.def(t).de === 'persona' ? xs.filter((f) => f['persona'] === this.yo) : xs }
  private vistas(ts: string[]): Record<string, Fila[]> { return Object.fromEntries(ts.map((t) => [t, this.def(t).visible ? this.todas(t) : this.mias(t)])) }
  private buscar(t: string, f: (x: Fila) => boolean): Fila | undefined { return this.mias(t).filter(f)[0] }
  private validar(t: string, f: Fila): Fila {
    for (const [c, regla] of Object.entries(this.def(t).columnas)) if (!tiene(f, c) || !regla(f[c])) fallo('VALOR', `revisa el dato «${c}»: falta o está fuera de rango`)
    return f
  }
  private comprobarFecha(t: string, f: Fila, previa?: Fila): void {
    if ((t !== 'visitas' && t !== 'entrenos') || previa?.['fecha'] === f['fecha']) return
    if (String(f['fecha']) > this.entorno.hoy) fallo('FUTURO', 'no se puede registrar una fecha futura')
    if (String(f['fecha']) < INICIO) fallo('ANTES_INICIO', 'el registro empieza con el programa')
  }
  private insertar(t: string, x: Fila): Fila {
    const d = this.def(t)
    const f = this.soloColumnas(t, { ...d.inicial, ...x, ...(d.de === 'persona' ? { persona: this.yo } : {}) })
    this.validar(t, f)
    this.comprobarFecha(t, f)
    this.poner(t, [...this.todas(t), f])
    return f
  }
  private soloColumnas(t: string, x: Fila): Fila {
    const columnas = this.def(t).columnas
    for (const c of Object.keys(x)) if (!tiene(columnas, c)) fallo('PETICION', `columna desconocida: ${c}`)
    return x
  }
  private cambiar(t: string, f: Fila, cambios: Fila): Fila {
    const n = { ...f, ...this.soloColumnas(t, cambios) }
    if (igual(f, n)) return f
    if (tiene(this.def(t).columnas, 'rev')) n['rev'] = Number(f['rev']) + 1
    this.validar(t, n)
    this.comprobarFecha(t, n, f)
    this.poner(t, this.todas(t).map((x) => (x === f ? n : x)))
    return n
  }
  private quitar(t: string, f: (x: Fila) => boolean): number {
    const fuera = new Set(this.mias(t).filter(f))
    if (!fuera.size) return 0
    this.poner(t, this.todas(t).filter((x) => !fuera.has(x)))
    const ids = new Set([...fuera].map((x) => x['id']))
    const soltar = (en: string, columna: string) => { for (const x of this.mias(en)) if (ids.has(x[columna])) this.cambiar(en, x, { [columna]: null }) }
    if (t === 'sesiones') { soltar('visitas', 'sesion_id'); soltar('entrenos', 'sesion_id') }
    if (t === 'planes') soltar('sesiones', 'plan_id')
    if (t === 'entrenos') this.quitar('series', (x) => ids.has(x['entreno_id']))
    return fuera.size
  }
  private comprobarUnicas(): void {
    for (const { tabla, despues } of this.cambios()) {
      const d = this.def(tabla)
      for (const columnas of [d.clave, ...(d.unicas ?? [])]) {
        const vistas = new Set<string>()
        for (const f of despues) {
          if (columnas.some((c) => f[c] === null)) continue
          const k = llave(f, columnas)
          if (vistas.has(k)) fallo('CONFLICTO', tabla === 'sesiones' ? 'dos sesiones coinciden en el mismo día' : 'ya había un registro igual')
          vistas.add(k)
        }
      }
    }
  }

  // ───── Operaciones sueltas ─────

  private static readonly GUARDABLES = ['ajustes', 'cuestionarios', 'series', 'medidas', 'revisiones', 'cocina_acuerdo', 'compra_articulos', 'compra_ajustes', 'recetas_favoritas']
  private guardar(t: string, fila: Fila): void {
    if (Motor.GUARDABLES.indexOf(t) < 0) fallo('PETICION', 'esa tabla no se guarda así')
    const d = this.def(t)
    const f: Fila = { ...d.inicial, ...fila, ...(d.de === 'persona' ? { persona: this.yo } : {}) }
    const previa = this.buscar(t, (x) => llave(x, d.clave) === llave(f, d.clave))
    if (t === 'series') {
      if (!this.buscar('entrenos', (e) => e['id'] === f['entreno_id'])) fallo('NO_EXISTE', 'ese entrenamiento ya no existe')
      // Dos móviles editan la misma serie: gana la edición más reciente, llegue cuando llegue.
      if (previa && String(f['editado_en']) < String(previa['editado_en'])) return
    }
    if (previa) this.cambiar(t, previa, fila)
    else this.insertar(t, f)
  }
  private actualizar(t: string, cambios: Fila, filtros: Filtros): number {
    const permitidas: Record<string, string[]> = { entrenos: ['contenido'], compra_articulos: ['estado', 'cubierta'], propuestas_menu: ['estado'] }
    if (!tiene(permitidas, t) || Object.keys(cambios).some((c) => permitidas[t]!.indexOf(c) < 0)) fallo('PETICION', 'ese cambio no se hace así')
    const xs = this.mias(t).filter(this.filtro(t, filtros))
    xs.forEach((f) => this.cambiar(t, f, cambios))
    return xs.length
  }
  private borrar(t: string, filtros: Filtros): number {
    if (['visitas', 'series', 'medidas', 'compra_articulos', 'recetas_favoritas'].indexOf(t) < 0) fallo('PETICION', 'esa tabla no se borra así')
    return this.quitar(t, this.filtro(t, filtros))
  }
  /** Exige al menos un filtro: una petición incompleta no puede vaciar una tabla. */
  private filtro(t: string, filtros: Filtros): (f: Fila) => boolean {
    const ks = Object.keys(this.soloColumnas(t, filtros))
    if (!ks.length) fallo('PETICION', 'falta indicar qué fila')
    return (f) => ks.every((k) => f[k] === filtros[k])
  }

  // ───── Plan y calendario ─────

  private completada(s: Fila): boolean { return [...this.mias('visitas'), ...this.mias('entrenos')].some((x) => x['sesion_id'] === s['id']) }
  /** Pasada, movida a mano, omitida, empezada o hecha: no se sobrescribe. */
  private protegida(s: Fila): boolean { return s['manual'] === true || s['estado'] === 'omitida' || String(s['fecha']) < this.entorno.hoy || this.completada(s) }
  private sesion(x: unknown): Fila { return this.buscar('sesiones', (s) => s['id'] === x) ?? fallo('NO_EXISTE', 'no encontramos esa sesión') }
  private enSuSemana(s: Fila): boolean { const d = dias(String(s['fecha'])) - dias(String(s['semana'])); return d >= 0 && d <= 6 }

  private escribirSesiones(plan: string | null, semanas: Fila[], escribir: Fila[], quitar: unknown[], manual: boolean): void {
    if (this.mias('sesiones').some((s) => quitar.indexOf(s['id']) >= 0 && this.protegida(s))) fallo('CONFLICTO', SESION_CAMBIADA)
    this.quitar('sesiones', (s) => quitar.indexOf(s['id']) >= 0)
    for (const x of escribir) {
      const datos = { orden: x['orden'], fecha: x['fecha'], tipo: x['tipo'], contenido: x['contenido'] }
      const s = this.buscar('sesiones', (y) => y['id'] === x['id'])
      if (s && this.protegida(s)) fallo('CONFLICTO', SESION_CAMBIADA)
      const n = s ? this.cambiar('sesiones', s, { ...datos, plan_id: plan ?? s['plan_id'] }) : this.insertar('sesiones', { id: x['id'], semana: x['semana'], plan_id: plan, estado: 'planificada', manual: false, ...datos })
      if (!this.enSuSemana(n)) fallo('FECHA', 'la sesión no cae en su semana')
    }
    for (const y of semanas) {
      const datos = { modo: y['modo'], objetivo: y['objetivo'], manual: manual && y['modo'] === 'complicada' }
      const w = this.buscar('semanas_entreno', (z) => z['semana'] === y['semana'])
      if (w) this.cambiar('semanas_entreno', w, datos)
      else this.insertar('semanas_entreno', { semana: y['semana'], ...datos })
    }
  }
  private mover(s: Fila, f: unknown): void { this.cambiar('sesiones', s, { fecha: f, manual: true, estado: 'planificada' }) }

  private marcarAsistencia(v: Fila): void {
    const xs = this.mias('visitas')
    const sesion = v['sesion_id']
    if (xs.some((x) => x['id'] === v['id'])) return
    if (sesion !== null) {
      const s = this.sesion(sesion)
      if (xs.some((x) => x['sesion_id'] === sesion)) return
      if (s['estado'] === 'omitida') this.cambiar('sesiones', s, { estado: 'planificada' })
    }
    if (!v['extra']) {
      // Primero la que aún no completa ninguna sesión: es la que se puede vincular.
      const mismas = xs.filter((x) => x['fecha'] === v['fecha'] && x['lugar'] === v['lugar'] && !x['extra'])
      const libre = mismas.filter((x) => x['sesion_id'] === null)[0]
      if (libre && sesion !== null) { this.cambiar('visitas', libre, { sesion_id: sesion }); return }
      if (sesion === null && mismas.length) return
    }
    this.insertar('visitas', v)
  }

  // ───── Menú ─────

  /** Nadie confirma por otra persona: si alguien cambia su ración, queda pendiente de que la revise. */
  private cuidar(n: Fila, a?: Fila): unknown {
    if (n['para'] === this.yo) return n['estado']
    if (!a) return 'provisional'
    const toca = (x: Fila) => [x['come'], x['preparacion_id'], x['raciones'], x['sustituciones']]
    if (!igual(toca(n), toca(a))) return a['estado'] === 'provisional' ? 'provisional' : 'revisar'
    return n['estado'] === 'revisar' ? 'revisar' : a['estado']
  }
  /** Cambia o añade una fila del menú, solo si nadie la ha tocado desde que se leyó. */
  private filaMenu(t: string, x: Fila, datos: Fila): void {
    const f = this.buscar(t, (y) => y['id'] === x['id'])
    if ((x['rev'] ?? null) === null) {
      const nueva = { id: x['id'], ...datos, rev: 1 }
      const otra = this.def(t).unicas?.some((c) => this.todas(t).some((y) => llave(y, c) === llave(nueva, c)))
      if (f || otra) fallo('CONFLICTO', CAMBIADO)
      this.insertar(t, t === 'asignaciones' ? { ...nueva, estado: this.cuidar(nueva) } : nueva)
      return
    }
    if (!f || f['rev'] !== x['rev']) return fallo('CONFLICTO', CAMBIADO)
    if (t === 'asignaciones') this.cambiar(t, f, { ...datos, estado: this.cuidar({ ...f, ...datos }, f) })
    else this.cambiar(t, f, datos)
    if (t === 'preparaciones' && datos['receta_id'] !== f['receta_id'])
      for (const a of this.todas('asignaciones')) if (a['preparacion_id'] === f['id'] && a['para'] !== this.yo && (a['estado'] === 'confirmada' || a['estado'] === 'por-verificar')) this.cambiar('asignaciones', a, { estado: 'revisar' })
  }
  private quitarMenu(t: string, x: Fila): void {
    const f = this.buscar(t, (y) => y['id'] === x['id'])
    if (!f || f['rev'] !== x['rev'] || (t === 'preparaciones' && this.todas('asignaciones').some((a) => a['preparacion_id'] === f['id']))) fallo('CONFLICTO', CAMBIADO)
    this.quitar(t, (y) => y === f)
  }

  private readonly funciones = {
    /** Confirma el plan. Repetir la misma solicitud no cambia nada. */
    confirmar_plan: (a: Fila): unknown => {
      const ya = this.buscar('planes', (p) => p['solicitud'] === a['p_solicitud'])
      if (ya) return { plan: ya['id'], repetida: true }
      for (const p of this.mias('planes')) if (p['sustituido_en'] === null && String(p['desde']) >= String(a['p_desde'])) this.cambiar('planes', p, { sustituido_en: this.entorno.ahora })
      const plan = this.entorno.uuid()
      this.insertar('planes', { id: plan, solicitud: a['p_solicitud'], desde: a['p_desde'], respuestas: a['p_respuestas'], creado_en: this.entorno.ahora, sustituido_en: null })
      this.escribirSesiones(plan, a['p_semanas'] as Fila[], a['p_escribir'] as Fila[], a['p_quitar'] as unknown[], false)
      this.guardar('cuestionarios', { borrador: null, paso: null, confirmadas: a['p_respuestas'], confirmado_en: this.entorno.ahora })
      const k = a['p_cocina'] as Fila | null
      if (k) {
        const previa = this.buscar('cocina_preferencias', () => true)
        const datos = { minutos: k['minutos'], presupuesto: k['presupuesto'], modalidad: k['modalidad'], evitar: k['evitar'] ?? null }
        if (previa) this.cambiar('cocina_preferencias', previa, datos)
        else this.insertar('cocina_preferencias', datos)
      }
      const m = a['p_propuesta'] as Fila | null
      if (m) {
        for (const x of this.mias('propuestas_menu')) if (x['estado'] === 'pendiente') this.cambiar('propuestas_menu', x, { estado: 'descartada' })
        this.insertar('propuestas_menu', { id: m['id'], desde: m['desde'], contenido: m['contenido'] ?? {}, estado: 'pendiente' })
      }
      return { plan, repetida: false }
    },
    /** Cambia una sola semana (complicada, o vuelta a la habitual) sin tocar el plan. */
    aplicar_semana: (a: Fila): unknown => { this.escribirSesiones(null, a['p_semanas'] as Fila[], a['p_escribir'] as Fila[], a['p_quitar'] as unknown[], true); return null },
    mover_sesion: (a: Fila): unknown => {
      const s = this.sesion(a['p_sesion'])
      const f = a['p_fecha']
      if (s['fecha'] === f) return null
      if (this.completada(s)) fallo('EMPEZADA', 'la sesión ya está empezada o hecha')
      if (!fecha(f) || !this.enSuSemana({ ...s, fecha: f }) || String(f) < this.entorno.hoy) fallo('FECHA', 'elige un día pendiente de la misma semana')
      if (this.mias('sesiones').some((o) => o !== s && o['fecha'] === f)) fallo('OCUPADO', 'ese día ya tiene una sesión')
      this.mover(s, f)
      return null
    },
    intercambiar_sesiones: (a: Fila): unknown => {
      const x = this.sesion(a['p_a']), y = this.sesion(a['p_b'])
      if (x['semana'] !== y['semana'] || String(x['fecha']) < this.entorno.hoy || String(y['fecha']) < this.entorno.hoy) fallo('FECHA', 'solo se intercambian sesiones pendientes de la misma semana')
      if (this.completada(x) || this.completada(y)) fallo('EMPEZADA', 'una de las sesiones ya está empezada o hecha')
      this.cambiar('sesiones', x, { fecha: y['fecha'], manual: true })
      this.cambiar('sesiones', y, { fecha: x['fecha'], manual: true })
      return null
    },
    omitir_sesion: (a: Fila): unknown => {
      const s = this.sesion(a['p_sesion'])
      if (a['p_omitir'] && this.mias('visitas').some((v) => v['sesion_id'] === s['id'])) fallo('EMPEZADA', 'la sesión ya está hecha')
      this.cambiar('sesiones', s, { estado: a['p_omitir'] ? 'omitida' : 'planificada' })
      return null
    },

    /**
     * Cada visita cuenta una vez: marcar, finalizar y reintentar llevan siempre a la misma.
     * Con `p_extra` es otra visita real del día; su identificador evita duplicarla al reintentar.
     */
    marcar_asistencia: (a: Fila): unknown => {
      this.marcarAsistencia({ id: a['p_visita'], fecha: a['p_fecha'], lugar: a['p_lugar'], sesion_id: a['p_sesion'] ?? null, extra: a['p_extra'] === true })
      return null
    },
    /** Corrige fecha, lugar, vínculo o si fue otra visita. El entrenamiento de esa sesión la acompaña. */
    corregir_visita: (a: Fila): unknown => {
      const sesion = a['p_sesion'] ?? null, extra = a['p_extra'] === true
      const v = this.buscar('visitas', (x) => x['id'] === a['p_visita']) ?? fallo('NO_EXISTE', 'no encontramos esa visita')
      const otras = this.mias('visitas').filter((x) => x !== v)
      if (!extra && sesion === null && otras.some((o) => o['fecha'] === a['p_fecha'] && o['lugar'] === a['p_lugar'] && !o['extra'])) fallo('OCUPADO', 'ese día ya tiene una visita; si fuiste dos veces, indica que es otra visita')
      if (sesion !== null && otras.some((o) => o['sesion_id'] === sesion)) fallo('OCUPADO', 'esa sesión ya está completada con otra visita')
      const s = sesion === null ? null : this.sesion(sesion)
      this.cambiar('visitas', v, { fecha: a['p_fecha'], lugar: a['p_lugar'], sesion_id: sesion, extra })
      if (s) {
        for (const e of this.mias('entrenos')) if (e['sesion_id'] === sesion) this.cambiar('entrenos', e, { fecha: a['p_fecha'], lugar: a['p_lugar'] })
        if (s['estado'] === 'omitida') this.cambiar('sesiones', s, { estado: 'planificada' })
      }
      return null
    },
    iniciar_entreno: (a: Fila): unknown => {
      const sesion = a['p_sesion'] ?? null
      if (this.mias('entrenos').some((e) => e['id'] === a['p_id'] || (sesion !== null && e['sesion_id'] === sesion))) return null
      if (sesion !== null) this.sesion(sesion)
      this.insertar('entrenos', { id: a['p_id'], sesion_id: sesion, fecha: a['p_fecha'], version: a['p_version'], lugar: a['p_lugar'], contenido: a['p_contenido'], estado: 'en-curso', iniciado_en: a['p_iniciado'], terminado_en: null })
      return null
    },
    finalizar_entreno: (a: Fila): unknown => {
      const e = this.buscar('entrenos', (x) => x['id'] === a['p_id']) ?? fallo('NO_EXISTE', 'no encontramos ese entrenamiento')
      this.cambiar('entrenos', e, { estado: 'finalizado', terminado_en: e['terminado_en'] ?? a['p_terminado'] })
      this.marcarAsistencia({ id: a['p_visita'], fecha: e['fecha'], lugar: e['lugar'], sesion_id: e['sesion_id'], extra: false })
      return null
    },
    /** Borra el entrenamiento con sus series. La visita, solo si se pide. */
    borrar_entreno: (a: Fila): unknown => {
      const e = this.buscar('entrenos', (x) => x['id'] === a['p_id'])
      if (!e) return null
      if (a['p_con_visita']) this.quitar('visitas', (v) => (e['sesion_id'] !== null ? v['sesion_id'] === e['sesion_id'] : v['sesion_id'] === null && !v['extra'] && v['fecha'] === e['fecha'] && v['lugar'] === e['lugar']))
      this.quitar('entrenos', (x) => x['id'] === e['id'])
      return null
    },

    /** Cambios del menú compartido: todo o nada, con control de versión por fila. */
    aplicar_menu: (a: Fila): unknown => {
      const ops = this.todas('menu_operaciones')
      if (ops.some((o) => o['id'] === a['p_operacion'])) return { repetida: true }
      this.poner('menu_operaciones', ops.slice(-OPERACIONES_RECORDADAS))
      this.insertar('menu_operaciones', { id: a['p_operacion'] })
      const c = (k: string): Fila[] => ((a['p_cambios'] as Record<string, Fila[]>)[k] ?? [])
      // Antes que nada: los cambios de más abajo pueden subir la versión de una ración que se quiere quitar.
      for (const x of c('quitarAsignaciones')) this.quitarMenu('asignaciones', x)
      for (const x of c('preparaciones')) this.filaMenu('preparaciones', x, { fecha: x['fecha'], tipo: x['tipo'], receta_id: x['receta'], raciones: x['raciones'] })
      for (const x of c('comidas')) this.filaMenu('menu_comidas', x, { ...((x['rev'] ?? null) === null ? { fecha: x['fecha'], tipo: x['tipo'] } : {}), manual: x['manual'] === true, nota: x['nota'] ?? '' })
      for (const x of c('asignaciones')) {
        const lote = x['preparacion'] ?? null
        this.filaMenu('asignaciones', x, {
          ...((x['rev'] ?? null) === null ? { comida_id: x['comida'], para: x['para'] } : {}), come: x['come'], preparacion_id: lote, raciones: x['raciones'], sustituciones: x['sustituciones'] ?? [], estado: x['estado'],
        })
        const f = this.buscar('asignaciones', (y) => y['id'] === x['id'])!
        if (!this.todas('menu_comidas').some((m) => m['id'] === f['comida_id']) || (lote !== null && (f['come'] !== 'casa' || !this.todas('preparaciones').some((p) => p['id'] === lote)))) fallo('CONFLICTO', CAMBIADO)
      }
      // Al final, cuando ya se han soltado las raciones. Si queda alguna, otra persona se ha servido de ese lote.
      for (const x of c('quitarPreparaciones')) this.quitarMenu('preparaciones', x)
      const p = this.buscar('propuestas_menu', (x) => x['id'] === a['p_propuesta'])
      if (p) this.cambiar('propuestas_menu', p, { estado: 'aplicada' })
      return { repetida: false }
    },

    /** Borra lo personal de quien lo pide. Nunca toca el menú ni la compra de casa. */
    borrar_mis_datos: (a: Fila): unknown => {
      const ambito = a['p_ambito']
      const que = ambito === 'medidas' ? ['medidas'] : ambito === 'entrenos' ? ['entrenos', 'visitas', 'revisiones']
        : ambito === 'todo' ? ['medidas', 'entrenos', 'visitas', 'revisiones', 'sesiones', 'semanas_entreno', 'planes', 'propuestas_menu', 'cuestionarios', 'cocina_preferencias', 'ajustes'] : fallo('AMBITO', 'ámbito desconocido')
      for (const t of que) this.quitar(t, () => true)
      return null
    },
  }
}
