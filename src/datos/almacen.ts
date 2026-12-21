import type { Valoracion } from '../dominio/ajuste.ts'
import type { ContenidoSesion, FechaCivil, Respuestas, Slug, VersionSesion } from '../dominio/tipos.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { normalizarRespuestas } from '../dominio/cuestionario.ts'
import { fichaCardio } from '../dominio/entreno.ts'
import { INICIO_PROGRAMA, lunesDe } from '../dominio/fechas.ts'
import { uuidDe, uuidNuevo } from '../dominio/ids.ts'
import { idConNombre, type Fusion, type SemanaGuardada, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import type { SerieGuardada } from '../dominio/progreso.ts'
import { cambiosCon, ErrorFit, SIN_RED, traducirError, type Backend, type Cambios, type Fila, type Persona, type Peticion } from './backend.ts'
import { Cola, conTurno, type Elemento } from './cola.ts'
import { ahora, guardarLocal, hoy, leer, NOMBRES, PREFIJO } from './entorno.ts'
import { Motor, TABLAS } from './motor.ts'

export interface Cuenta { id: Slug; nombre: string }
export const cuentaDe = (id: Slug): Cuenta => ({ id, nombre: NOMBRES[id] })
export interface Entreno {
  id: string; sesionId: string | null; fecha: FechaCivil; version: 'habitual' | 'corta'; lugar: 'gimnasio' | 'casa'
  contenido: ContenidoEntreno; estado: 'en-curso' | 'finalizado'; iniciado: string; terminado: string | null
}
/** Instantánea de lo que se entrena: título, versión elegida y cambios de ejercicio. */
export interface ContenidoEntreno { clase: ContenidoSesion['clase']; titulo: string; ficha: VersionSesion; nombres: Record<string, string>; valoracion?: Valoracion }
export interface Medida { id: string; fecha: FechaCivil; tipo: 'peso' | 'cintura' | 'cadera' | 'pecho' | 'brazo' | 'muslo'; valor: number }
export interface Revision { semana: FechaCivil; energia: number | null; dificultad: number | null; nota: string }
export interface Plan { id: string; desde: FechaCivil; respuestas: Respuestas; activo: boolean; creado: string }
/**
 * Lo que la persona ha cambiado de una sesión sin tocar su fila en la hoja:
 * `cardio`, ese día se hace como cardio («Correr») y quitarlo devuelve el entreno que tocaba;
 * `km` y `min`, lo previsto o lo hecho de ese cardio; `base`, otra ficha en lugar de la guardada
 * (un día que se eliminó y en el que después se programó otra cosa).
 */
export interface CambioSesion { base?: ContenidoSesion; cardio?: string; km?: number | null; min?: number | null }
/** `pesos`: los kilos que la persona fijó para un ejercicio, y desde cuándo: mandan hasta que entrene con él después. */
export interface PreferenciasApp { pesoObjetivo?: number | null; descansoAutomatico?: boolean; cambios?: Record<string, CambioSesion | string>; pesos?: Record<string, { kg: number; desde: string }> }

export interface Datos {
  miembros: Cuenta[]
  hogar: { id: string; inicio: FechaCivil }
  ajustes: PreferenciasApp
  borrador: { respuestas: Respuestas; paso: string | null } | null
  confirmadas: Respuestas | null
  planes: Plan[]
  semanas: SemanaGuardada[]
  sesiones: SesionGuardada[]
  /** Las que la persona eliminó y siguen en la hoja como omitidas: no se enseñan, pero el plan cuenta con que su día está ocupado. */
  eliminadas: SesionGuardada[]
  visitas: Visita[]
  entrenos: Entreno[]
  series: SerieGuardada[]
  medidas: Medida[]
  revisiones: Revision[]
}

const VACIO: Datos = {
  miembros: [cuentaDe('marina'), cuentaDe('jaime')], hogar: { id: 'casa', inicio: INICIO_PROGRAMA }, ajustes: {}, borrador: null, confirmadas: null, planes: [], semanas: [], sesiones: [], eliminadas: [], visitas: [],
  entrenos: [], series: [], medidas: [], revisiones: [],
}

// ───────────── Cambios en cola ─────────────

/** Los del entrenamiento tienen nombre propio; el resto son peticiones tal cual. */
type Operacion =
  | { tipo: 'peticion'; peticion: Peticion; si?: Condicion }
  | { tipo: 'iniciar'; entreno: Entreno }
  | { tipo: 'contenido'; entreno: string; contenido: ContenidoEntreno }
  | { tipo: 'serie'; serie: SerieGuardada }
  | { tipo: 'borrar-serie'; id: string }
  | { tipo: 'finalizar'; entreno: string; visita: string; terminado: string }
  | { tipo: 'asistencia'; visita: Visita }
/** Solo se aplica si la fila sigue así: para lo que no se puede repetir sin deshacerlo. */
interface Condicion { tabla: string; id: string; columna: string; valor: unknown }
export type Pendiente = Elemento<Operacion>

const s = (v: unknown) => v as string
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v))

type Filas = Record<string, Fila[]>
type Tablas = (tabla: string) => Fila[]
const cambioDe = (c: PreferenciasApp['cambios'], id: string): CambioSesion => { const x = c?.[id]; return typeof x === 'string' ? { cardio: x } : x ?? {} }
/** La sesión tal como se enseña: con su fila de la hoja y lo que la persona haya cambiado de ella. */
function sesionDe(f: Fila, o: CambioSesion): SesionGuardada {
  const propio = o.base ?? (f['contenido'] as ContenidoSesion)
  const cardio = o.cardio ?? (propio.clase === 'CAR' && (o.km != null || o.min != null) ? propio.titulo : null)
  const contenido = cardio ? { ...fichaCardio(cardio, ejercicioPorId, o.km, o.min), ...(propio.anadida ? { anadida: true as const } : {}) } : propio
  return {
    id: s(f['id']), semana: s(f['semana']), orden: Number(f['orden']), fecha: s(f['fecha']), estado: f['estado'] as SesionGuardada['estado'], manual: !!f['manual'],
    tipo: contenido.clase === 'CAR' ? 'complementaria' : f['tipo'] as SesionGuardada['tipo'], contenido,
    ...(o.cardio ? { cambiada: propio.titulo, base: propio } : {}),
  }
}
/** De las filas de la hoja a lo que usan las pantallas. */
const LECTURAS = {
  ajustes: (t: Tablas) => ({ ajustes: (t('ajustes')[0]?.['preferencias'] ?? {}) as PreferenciasApp }),
  cuestionario: (t: Tablas) => {
    const f = t('cuestionarios')[0]
    return {
      borrador: f?.['borrador'] ? { respuestas: normalizarRespuestas(f['borrador']), paso: (f['paso'] as string | null) ?? null } : null,
      confirmadas: f?.['confirmadas'] ? normalizarRespuestas(f['confirmadas']) : null,
    }
  },
  planes: (t: Tablas) => ({
    planes: t('planes').map((f): Plan => ({ id: s(f['id']), desde: s(f['desde']), respuestas: normalizarRespuestas(f['respuestas']), activo: f['sustituido_en'] === null, creado: s(f['creado_en']) }))
      .sort((a, c) => a.desde.localeCompare(c.desde) || a.creado.localeCompare(c.creado)),
  }),
  semanas: (t: Tablas) => ({ semanas: t('semanas_entreno').map((f): SemanaGuardada => ({ semana: s(f['semana']), modo: f['modo'] as SemanaGuardada['modo'], objetivo: Number(f['objetivo']), manual: !!f['manual'] })) }),
  sesiones: (t: Tablas) => ({
    // Lo eliminado que la hoja no deja borrar (ya pasó, o se había movido a mano) sigue allí como omitido: no se enseña, pero ocupa su día.
    ...(() => {
      const cambios = ((t('ajustes')[0]?.['preferencias'] ?? {}) as PreferenciasApp).cambios
      const todas = t('sesiones').map((f) => sesionDe(f, cambioDe(cambios, s(f['id'])))).sort((a, c) => a.fecha.localeCompare(c.fecha))
      return { sesiones: todas.filter((x) => x.estado !== 'omitida'), eliminadas: todas.filter((x) => x.estado === 'omitida') }
    })(),
  }),
  visitas: (t: Tablas) => ({ visitas: t('visitas').map((f): Visita => ({ id: s(f['id']), fecha: s(f['fecha']), lugar: f['lugar'] as Visita['lugar'], sesionId: (f['sesion_id'] as string | null) ?? null, extra: !!f['extra'] })).sort((a, c) => a.fecha.localeCompare(c.fecha)) }),
  entrenos: (t: Tablas) => ({
    entrenos: t('entrenos').map((f): Entreno => ({
      id: s(f['id']), sesionId: (f['sesion_id'] as string | null) ?? null, fecha: s(f['fecha']), version: f['version'] as Entreno['version'], lugar: f['lugar'] as Entreno['lugar'],
      contenido: f['contenido'] as ContenidoEntreno, estado: f['estado'] as Entreno['estado'], iniciado: s(f['iniciado_en']), terminado: (f['terminado_en'] as string | null) ?? null,
    })).sort((a, c) => a.fecha.localeCompare(c.fecha)),
  }),
  series: (t: Tablas) => ({
    series: t('series').map((f): SerieGuardada => ({
      id: s(f['id']), entreno: s(f['entreno_id']), clave: s(f['clave']), ejercicio: s(f['ejercicio_id']), numero: Number(f['numero']), cantidad: n(f['cantidad']), cargaKg: n(f['carga_kg']),
      modoCarga: f['modo_carga'] as SerieGuardada['modoCarga'], porLado: !!f['por_lado'], esfuerzo: n(f['esfuerzo']), hecha: !!f['hecha'], editado: s(f['editado_en']),
    })),
  }),
  medidas: (t: Tablas) => ({ medidas: t('medidas').map((f): Medida => ({ id: s(f['id']), fecha: s(f['fecha']), tipo: f['tipo'] as Medida['tipo'], valor: Number(f['valor']) })).sort((a, c) => a.fecha.localeCompare(c.fecha)) }),
  revisiones: (t: Tablas) => ({ revisiones: t('revisiones').map((f): Revision => ({ semana: s(f['semana']), energia: n(f['energia']), dificultad: n(f['dificultad']), nota: s(f['nota']) })) }),
} satisfies Record<string, (t: Tablas) => Partial<Datos>>

/** Lo que se lee al abrir: solo el entreno. Las tablas de menú y compra siguen en la hoja, pero la app ya no las usa. */
const TODO = ['ajustes', 'cuestionarios', 'planes', 'semanas_entreno', 'sesiones', 'visitas', 'entrenos', 'series', 'medidas', 'revisiones']
const SIN_FILAS: Fila[] = []

/** Aplica un cambio en el móvil con las mismas reglas que el script de Google. */
function ejecutar(persona: Persona, p: Peticion, filas: Filas): Filas {
  const motor = new Motor(persona, { hoy: hoy(), ahora: ahora().toISOString(), uuid: uuidNuevo }, (t) => filas[t] ?? SIN_FILAS)
  motor.ejecutar(p)
  const cambios = motor.cambios()
  return cambios.length ? { ...filas, ...Object.fromEntries(cambios.map((c) => [c.tabla, c.despues])) } : filas
}
const cumple = (c: Condicion | undefined, filas: Filas): boolean => !c || !!filas[c.tabla]?.some((f) => f['id'] === c.id && f[c.columna] === c.valor)

/** Dos cambios seguidos de lo mismo se envían como uno. Devuelve el que los reúne. */
function juntar(a: Operacion, b: Operacion): Operacion | null {
  if (a.tipo !== 'peticion' || b.tipo !== 'peticion') return null
  const x = a.peticion, y = b.peticion
  if (x.tipo === 'guardar' && y.tipo === 'guardar' && x.tabla === y.tabla && TABLAS[x.tabla]!.clave.every((c) => x.fila[c] === y.fila[c])) return { tipo: 'peticion', peticion: { ...y, fila: { ...x.fila, ...y.fila } } }
  if (x.tipo === 'actualizar' && y.tipo === 'actualizar' && x.tabla === y.tabla && JSON.stringify(x.filtros) === JSON.stringify(y.filtros)) return { tipo: 'peticion', peticion: { ...y, cambios: { ...x.cambios, ...y.cambios } } }
  return null
}

export interface Aviso { id: number; texto: string; tipo: 'ok' | 'error' | 'info' }
export interface Vista {
  datos: Datos
  carga: 'cargando' | 'lista' | 'copia' | 'error'
  error: string | null
  sincronizando: boolean
  pendientes: Pendiente[]
  avisos: Aviso[]
}

/** Datos de una persona. Se crea al entrar y se suelta al salir: nada pasa de un perfil a otro. */
export class Almacen {
  readonly cuenta: Cuenta
  readonly backend: Backend
  private vista: Vista
  /** Lo último que ha contestado la hoja, y eso mismo con lo que aún no se ha enviado encima. */
  private base: Filas = {}
  private filas: Filas = {}
  /** Cuándo se pidió lo que hay de cada tabla: una respuesta lenta no pisa otra más nueva. */
  private readonly marcas = new Map<string, number>()
  private turno = 0
  private readonly partes = new Map<string, { de: [string, Fila[]][]; parte: Partial<Datos> }>()
  private enVuelo: string | null = null
  private oyentes = new Set<() => void>()
  private cerrado = false
  private enviando: Promise<void> | null = null
  private siguienteAviso = 1
  private limpiezas: (() => void)[] = []
  private readonly cola: Cola<Operacion>

  constructor(backend: Backend, cuenta: Cuenta) {
    this.backend = backend
    this.cuenta = cuenta
    this.cola = new Cola(cuenta.id)
    // La hoja tarda unos segundos: mientras responde se enseña lo último que se vio en este móvil.
    const copia = leer<Filas>(this.clave('filas'))
    if (copia) this.base = copia
    guardarLocal(this.clave('copia'), null)
    const pendientes = this.cola.leer()
    this.vista = { datos: this.calcular(pendientes), carga: copia ? 'lista' : 'cargando', error: null, sincronizando: false, pendientes, avisos: [] }
    const volver = () => { if (document.visibilityState === 'visible') void this.refrescar() }
    const enRed = () => void this.refrescar()
    document.addEventListener('visibilitychange', volver)
    window.addEventListener('online', enRed)
    const otraPestana = (e: StorageEvent) => { if (this.cola.esMia(e.key)) void this.colaCambiada() }
    window.addEventListener('storage', otraPestana)
    const reloj = window.setInterval(() => { if (this.vista.pendientes.some((p) => !p.error)) void this.sincronizar() }, 30_000)
    this.limpiezas.push(() => document.removeEventListener('visibilitychange', volver), () => window.removeEventListener('online', enRed), () => window.removeEventListener('storage', otraPestana), () => window.clearInterval(reloj))
  }

  suscribir = (f: () => void): (() => void) => { this.oyentes.add(f); return () => this.oyentes.delete(f) }
  leer = (): Vista => this.vista
  private clave(x: string): string { return `${PREFIJO}:${x}:${this.cuenta.id}` }
  private poner(c: Partial<Vista>): void {
    if (this.cerrado) return
    this.vista = { ...this.vista, ...c }
    this.oyentes.forEach((f) => f())
  }
  avisar(texto: string, tipo: Aviso['tipo'] = 'ok'): void {
    const id = this.siguienteAviso++
    this.poner({ avisos: [...this.vista.avisos.slice(-2), { id, texto, tipo }] })
    window.setTimeout(() => this.quitarAviso(id), tipo === 'error' ? 9000 : 4000)
  }
  quitarAviso(id: number): void { if (this.vista.avisos.some((a) => a.id === id)) this.poner({ avisos: this.vista.avisos.filter((a) => a.id !== id) }) }

  // ───────────── Lectura ─────────────

  async cargar(tablas: string[] = TODO): Promise<void> {
    const pedido = ++this.turno
    try {
      const x = await this.backend.pedir({ tipo: 'leer', tablas })
      if (this.cerrado) return
      this.recibir(x.tablas, pedido)
      this.poner({ carga: 'lista', error: null })
    } catch (e) {
      const err = traducirError(e)
      if (this.cerrado) return
      if (this.vista.carga === 'cargando' || this.vista.carga === 'error') { this.poner({ carga: 'error', error: err.message }); return }
      if (err.codigo !== 'red') throw err
      this.poner({ carga: 'copia' })
    }
  }
  private recibir(tablas: Filas, pedido: number): void {
    const nuevas = Object.entries(tablas).filter(([t]) => pedido > (this.marcas.get(t) ?? 0))
    for (const [t] of nuevas) this.marcas.set(t, pedido)
    // Lo que llega igual conserva su identidad: las pantallas no tienen que recalcular nada.
    const distintas = nuevas.filter(([t, filas]) => JSON.stringify(filas) !== JSON.stringify(this.base[t]))
    if (!distintas.length) return
    this.base = { ...this.base, ...Object.fromEntries(distintas) }
    guardarLocal(this.clave('filas'), this.base)
    this.poner({ datos: this.calcular(this.vista.pendientes) })
  }
  async refrescar(): Promise<void> {
    void this.sincronizar()
    await this.cargar().catch((e: unknown) => this.avisar(traducirError(e).message, 'error'))
  }

  /** Lo que dice la hoja con lo pendiente encima. Lo que ya no encaja lo resolverá el script al recibirlo. */
  private calcular(pendientes: Pendiente[]): Datos {
    let filas = this.base
    for (const { op } of pendientes) {
      if (op.tipo === 'peticion' && !cumple(op.si, filas)) continue
      try { filas = ejecutar(this.cuenta.id, peticionDe(op), filas) } catch { /* ya está en la hoja, o no se podrá guardar */ }
    }
    return this.traducir(filas)
  }
  private traducir(filas: Filas): Datos {
    this.filas = filas
    const datos: Datos = { ...VACIO }
    for (const [k, f] of Object.entries(LECTURAS)) {
      const antes = this.partes.get(k)
      // Si sus tablas no han cambiado, se aprovecha lo anterior.
      if (antes?.de.every(([t, x]) => x === (filas[t] ?? SIN_FILAS))) { Object.assign(datos, antes.parte); continue }
      const de: [string, Fila[]][] = []
      const parte = f((t) => { const x = filas[t] ?? SIN_FILAS; de.push([t, x]); return x })
      this.partes.set(k, { de, parte })
      Object.assign(datos, parte)
    }
    return datos
  }

  /** Cambia al momento lo que se ve y lo envía a la hoja por detrás. Solo falla si las reglas no lo permiten. */
  async hacer(f: (b: Cambios) => Promise<unknown>, ok?: string): Promise<boolean> {
    try {
      await f(cambiosCon((peticion) => Promise.resolve().then(() => this.pedir(peticion))))
      if (ok) this.avisar(ok)
      return true
    } catch (e) {
      this.avisar(traducirError(e).message, 'error')
      return false
    }
  }
  private pedir(peticion: Peticion): void {
    // Repetir un intercambio lo desharía: solo se envía si la sesión sigue en su día de antes.
    const a = peticion.tipo === 'rpc' && peticion.nombre === 'intercambiar_sesiones' ? this.filas['sesiones']?.find((s) => s['id'] === peticion.args['p_a']) : undefined
    ejecutar(this.cuenta.id, peticion, this.filas)
    this.encolar({ tipo: 'peticion', peticion, ...(a ? { si: { tabla: 'sesiones', id: s(a['id']), columna: 'fecha', valor: a['fecha'] } } : {}) })
  }
  /** Para lo que no se puede dar por hecho hasta que la hoja lo confirme, como borrar datos. */
  async hacerEnLaHoja(f: (b: Cambios) => Promise<unknown>, ok: string): Promise<boolean> {
    try {
      await this.sincronizar()
      if (this.vista.pendientes.some((p) => !p.error)) throw new ErrorFit('red', SIN_RED)
      await f(cambiosCon(async (p) => { const x = await this.backend.pedir(p); this.recibir(x.tablas, ++this.turno) }))
      this.avisar(ok)
      return true
    } catch (e) {
      this.avisar(traducirError(e).message, 'error')
      return false
    }
  }

  // ───────────── Cola ─────────────

  private releerCola(): void { const pendientes = this.cola.leer(); this.poner({ pendientes, datos: this.calcular(pendientes) }) }
  /** Otra pestaña ha registrado o enviado algo. */
  private async colaCambiada(): Promise<void> {
    const ahora = this.cola.leer()
    // Lo que ya no está lo ha enviado o descartado la otra pestaña: se relee antes de dejar de mostrarlo.
    if (this.vista.pendientes.some((p) => !ahora.some((x) => x.id === p.id))) await this.cargar().catch(() => undefined)
    if (!this.cerrado) this.releerCola()
  }
  private encolar(op: Operacion): void {
    if (this.cerrado) return
    let nueva = op
    const libres = this.cola.leer().filter((p) => p.id !== this.enVuelo && !p.error)
    // Una edición nueva de la misma serie sustituye a la que aún no ha salido.
    if (op.tipo === 'serie') for (const p of libres) if (p.op.tipo === 'serie' && p.op.serie.id === op.serie.id) this.cola.quitar(p.id)
    const ultima = libres.at(-1)
    const junta = ultima && juntar(ultima.op, op)
    if (junta) { this.cola.quitar(ultima.id); nueva = junta }
    if (!this.cola.anadir(nueva)) this.avisar('Este móvil no deja guardar datos locales. No cierres la app hasta que se sincronice.', 'error')
    this.releerCola()
    void this.sincronizar()
  }

  sincronizar(): Promise<void> {
    // Desde ya, sin esperar el turno: el aviso de pendientes no debe parpadear con cada cambio.
    if (!this.enviando && this.vista.pendientes.some((p) => !p.error)) this.poner({ sincronizando: true })
    this.enviando ??= conTurno(this.cuenta.id, () => this.vaciarCola()).finally(() => { this.enviando = null })
    return this.enviando
  }
  private async vaciarCola(): Promise<void> {
    let releer = false
    while (!this.cerrado) {
      // Con el turno ya concedido: lo que otra pestaña haya enviado entretanto no se repite.
      this.releerCola()
      const p = this.vista.pendientes.find((x) => !x.error)
      if (!p) break
      this.poner({ sincronizando: true })
      this.enVuelo = p.id
      try {
        const tablas = await this.enviar(p.op)
        // Confirmado por el servidor: fuera de la cola aunque la cuenta se haya cerrado mientras tanto.
        this.cola.quitar(p.id)
        this.recibir(tablas, ++this.turno)
      } catch (e) {
        const err = traducirError(e)
        if (err.codigo === 'red' || this.cerrado) break
        releer = true
        this.avisar(err.message, 'error')
        // Lo que las reglas rechazan no tiene arreglo reintentando; las series y los fallos raros se conservan.
        if (p.op.tipo === 'asistencia' || (p.op.tipo === 'peticion' && err.codigo !== 'otro')) this.cola.quitar(p.id)
        else this.cola.marcar(p.id, err.message)
      } finally { this.enVuelo = null }
    }
    this.poner({ sincronizando: false })
    if (releer) { await this.cargar().catch(() => undefined); this.releerCola() }
  }
  private async enviar(op: Operacion): Promise<Filas> {
    if (op.tipo === 'peticion' && op.si) {
      const { tablas } = await this.backend.pedir({ tipo: 'leer', tablas: [op.si.tabla] })
      if (!cumple(op.si, tablas)) return tablas
    }
    const { r, tablas } = await this.backend.pedir(peticionDe(op))
    if (op.tipo === 'contenido' && !r) throw new ErrorFit('regla', 'Ese entrenamiento ya no existe.')
    return tablas
  }
  reintentarFallidas(): void { for (const p of this.vista.pendientes) if (p.error) this.cola.marcar(p.id, null); this.releerCola(); void this.sincronizar() }
  descartarFallidas(): void { for (const p of this.vista.pendientes) if (p.error) this.cola.quitar(p.id); this.releerCola() }

  // ───────────── Entrenamiento (funciona sin conexión) ─────────────

  idEntreno(sesionId: string): string { return uuidDe(`entreno|${sesionId}`) }
  iniciarEntreno(x: { sesion: SesionGuardada; fecha: FechaCivil; version: 'habitual' | 'corta'; lugar: 'gimnasio' | 'casa'; contenido: ContenidoEntreno }): void {
    this.encolar({ tipo: 'iniciar', entreno: { id: this.idEntreno(x.sesion.id), sesionId: x.sesion.id, fecha: x.fecha, version: x.version, lugar: x.lugar, contenido: x.contenido, estado: 'en-curso', iniciado: ahora().toISOString(), terminado: null } })
  }
  cambiarContenido(entreno: string, contenido: ContenidoEntreno): void { this.encolar({ tipo: 'contenido', entreno, contenido }) }
  guardarSerie(x: Omit<SerieGuardada, 'id' | 'editado'>): void {
    this.encolar({ tipo: 'serie', serie: { ...x, id: uuidDe(`${x.entreno}|${x.clave}|${x.ejercicio}|${x.numero}`), editado: new Date().toISOString() } })
  }
  borrarSerie(id: string): void { this.encolar({ tipo: 'borrar-serie', id }) }
  finalizar(entreno: string): void { this.encolar({ tipo: 'finalizar', entreno, visita: uuidNuevo(), terminado: ahora().toISOString() }) }
  /** `extra`: otra visita real del mismo día. Sin ella, repetir la marca lleva siempre a la misma visita. */
  marcarAsistencia(fecha: FechaCivil, lugar: Visita['lugar'], sesionId: string | null, extra = false): void { this.encolar({ tipo: 'asistencia', visita: { id: uuidNuevo(), fecha, lugar, sesionId, extra } }) }
  /** Ese día, en lugar del entreno, cardio; con `null`, vuelve el entreno del plan. */
  cambiarPor(sesionId: string, cardio: string | null, km?: number | null, min?: number | null): Promise<boolean> {
    const antes = cambioDe(this.vista.datos.ajustes.cambios, sesionId)
    return this.hacer((b) => this.guardarCambio(b, sesionId, cardio ? { ...(antes.base ? { base: antes.base } : {}), cardio, km: km ?? null, min: min ?? null } : antes.base ? { base: antes.base } : null), 'Entreno cambiado.')
  }
  /** Los kilos de un ejercicio, puestos por la persona en su perfil; con `null`, vuelve a proponerlos la app. */
  fijarPeso(ejercicioId: string, kg: number | null): Promise<boolean> {
    const { ajustes } = this.vista.datos
    const pesos = { ...ajustes.pesos }
    if (kg === null) delete pesos[ejercicioId]
    else pesos[ejercicioId] = { kg, desde: ahora().toISOString() }
    return this.hacer((b) => b.guardar('ajustes', { preferencias: { ...ajustes, pesos } }), 'Peso guardado.')
  }
  /** Los kilómetros o los minutos de un cardio del calendario: lo previsto o, una vez hecho, lo que fue. */
  editarCardio(sesionId: string, km: number | null, min: number | null): Promise<boolean> {
    return this.hacer((b) => this.guardarCambio(b, sesionId, { ...cambioDe(this.vista.datos.ajustes.cambios, sesionId), km, min }), 'Entreno guardado.')
  }
  private guardarCambio(b: Cambios, sesionId: string, cambio: CambioSesion | null): Promise<unknown> {
    const { ajustes } = this.vista.datos
    const cambios = { ...ajustes.cambios }
    if (cambio) cambios[sesionId] = cambio
    else delete cambios[sesionId]
    return b.guardar('ajustes', { preferencias: { ...ajustes, cambios } })
  }
  /** Un entreno añadido a mano, con su nombre y, si se saben, los km y los minutos. Es una visita aparte: no se junta con otra del día ni la absorbe una sesión marcada después. */
  anadirEntreno(fecha: FechaCivil, nombre: string, km?: number | null, min?: number | null): void {
    this.encolar({ tipo: 'asistencia', visita: { id: idConNombre(uuidNuevo(), nombre, km, min), fecha, lugar: 'gimnasio', sesionId: null, extra: true } })
    this.avisar('Entreno añadido.')
  }
  /** Los datos van en el identificador: cambiarlos es quitar la visita y poner otra igual con los nuevos. */
  editarEntreno(v: Visita, nombre: string, km: number | null, min: number | null): Promise<boolean> {
    return this.hacer(async (b) => {
      await b.borrar('visitas', { id: v.id })
      await b.rpc('marcar_asistencia', { p_visita: idConNombre(uuidNuevo(), nombre, km, min), p_fecha: v.fecha, p_lugar: v.lugar, p_sesion: null, p_extra: true })
    }, 'Entreno guardado.')
  }
  corregirVisita(v: Visita, ok: string): Promise<boolean> {
    return this.hacer((b) => b.rpc('corregir_visita', { p_visita: v.id, p_fecha: v.fecha, p_lugar: v.lugar, p_sesion: v.sesionId, p_extra: v.extra }), ok)
  }

  // ───────────── Calendario y plan ─────────────

  confirmarPlan(x: {
    solicitud: string; desde: FechaCivil; respuestas: Respuestas; fusion: Fusion
  }, ok = 'Plan confirmado.'): Promise<boolean> {
    return this.hacer((b) => b.rpc('confirmar_plan', {
      p_solicitud: x.solicitud, p_desde: x.desde, p_respuestas: x.respuestas, p_semanas: x.fusion.semanas, p_escribir: x.fusion.escribir, p_quitar: x.fusion.quitar.map((q) => q.id), p_cocina: null, p_propuesta: null,
    }), ok)
  }
  aplicarSemana(f: Fusion, ok: string): Promise<boolean> {
    return this.hacer((b) => b.rpc('aplicar_semana', { p_semanas: f.semanas, p_escribir: f.escribir, p_quitar: f.quitar.map((q) => q.id) }), ok)
  }
  /** Cambia el contenido de una sola sesión por uno ya calculado: repetirlo deja lo mismo. */
  ajustarSesion({ id, semana, orden, fecha, tipo }: SesionGuardada, contenido: ContenidoSesion): Promise<boolean> {
    return this.hacer((b) => b.rpc('aplicar_semana', { p_semanas: [], p_escribir: [{ id, semana, orden, fecha, tipo, contenido }], p_quitar: [] }))
  }
  /** Una sesión nueva en un día libre. Entra en la cuenta de su semana: con ella hay una más que hacer. */
  programarEntreno(fecha: FechaCivil, tipo: SesionGuardada['tipo'], contenido: ContenidoSesion): Promise<boolean> {
    const semana = lunesDe(fecha), nuevo: ContenidoSesion = { ...contenido, anadida: true }
    const oculta = this.ocultaEn(fecha)
    return this.hacer(async (b) => {
      if (oculta) await this.reponer(b, oculta, nuevo)
      await b.rpc('aplicar_semana', {
        p_semanas: this.objetivoMas(semana, 1), p_quitar: [],
        p_escribir: oculta ? [] : [{ id: uuidNuevo(), semana, orden: this.ordenLibre(semana), fecha, tipo, contenido: nuevo }],
      })
    }, 'Entreno programado.')
  }
  /** La fila de la hoja, que puede llevar otra ficha que la que se enseña. */
  private fila(id: string): Fila | undefined { return this.filas['sesiones']?.find((y) => y['id'] === id) }
  /** Una sesión eliminada que la hoja no dejó borrar y sigue ocupando ese día. */
  private ocultaEn(fecha: FechaCivil): SesionGuardada | undefined { return this.vista.datos.eliminadas.find((x) => x.fecha === fecha) }
  /** Ese día vuelve a tener entreno: la fila que lo ocupaba se recupera con la ficha nueva, guardada aparte. */
  private async reponer(b: Cambios, oculta: SesionGuardada, contenido: ContenidoSesion): Promise<void> {
    await b.rpc('omitir_sesion', { p_sesion: oculta.id, p_omitir: false })
    await this.guardarCambio(b, oculta.id, { base: contenido })
  }
  /** Un número de orden sin usar esa semana, desde arriba: los del plan empiezan por abajo. Cuenta también lo que no se enseña. */
  private ordenLibre(semana: FechaCivil): number {
    const usados = new Set((this.filas['sesiones'] ?? []).filter((f) => f['semana'] === semana).map((f) => Number(f['orden'])))
    for (let k = 14; k > 1; k--) if (!usados.has(k)) return k
    return 1
  }
  private objetivoMas(semana: FechaCivil, n: number): { semana: FechaCivil; modo: SemanaGuardada['modo']; objetivo: number }[] {
    const info = this.vista.datos.semanas.find((s) => s.semana === semana)
    return info ? [{ semana, modo: info.modo, objetivo: Math.max(0, Math.min(7, info.objetivo + n)) }] : []
  }
  /** Tal como está en la hoja, en otro día. */
  private filaDe(x: SesionGuardada, fecha: FechaCivil): Fila {
    const f = this.fila(x.id)
    return { id: x.id, semana: x.semana, orden: f?.['orden'] ?? x.orden, fecha, tipo: f?.['tipo'] ?? x.tipo, contenido: f?.['contenido'] ?? x.contenido }
  }
  /** La hoja deja quitarla y volver a ponerla: es de las programadas a mano y no está protegida como «movida por ti». */
  private suelta(x: SesionGuardada): boolean { const f = this.fila(x.id); return !!f && !f['manual'] && !!(f['contenido'] as ContenidoSesion).anadida }
  /**
   * Quita un entreno del calendario. Si la hoja lo deja (no ha pasado ni se movió a mano), se borra;
   * si no, queda allí como omitido y deja de enseñarse. El objetivo de la semana baja en uno.
   */
  eliminarSesion(x: SesionGuardada): Promise<boolean> {
    const semanas = this.objetivoMas(x.semana, -1)
    const borrable = x.fecha >= hoy() && !this.fila(x.id)?.['manual']
    return this.hacer(async (b) => {
      if (borrable) await b.rpc('aplicar_semana', { p_semanas: semanas, p_escribir: [], p_quitar: [x.id] })
      else {
        await b.rpc('omitir_sesion', { p_sesion: x.id, p_omitir: true })
        if (semanas.length) await b.rpc('aplicar_semana', { p_semanas: semanas, p_escribir: [], p_quitar: [] })
      }
      if (this.vista.datos.ajustes.cambios?.[x.id]) await this.guardarCambio(b, x.id, null)
    }, 'Entreno eliminado.')
  }
  /**
   * Mueve una sesión a otro día o, con `otra`, la intercambia con la de ese día.
   * Lo programado a mano no se marca como «movido por ti» (eso lo protege y la hoja ya no dejaría borrarlo):
   * se quita y se vuelve a poner en el día nuevo. Un día que ocupa una sesión eliminada cuenta como libre.
   */
  moverSesion(x: SesionGuardada, fecha: FechaCivil, otra: SesionGuardada | undefined, ok: string): Promise<boolean> {
    const oculta = otra ? undefined : this.ocultaEn(fecha)
    const poner = (filas: Fila[], quitar: string[] = []) => ({ p_semanas: [], p_escribir: filas, p_quitar: quitar })
    return this.hacer(async (b) => {
      if (x.fecha < hoy()) {
        // Ya pasó, y lo pasado no se toca en la hoja: o se mueve con su regla, o se retira y en el día nuevo se pone otra igual.
        if (!this.suelta(x) && !oculta) return b.rpc('mover_sesion', { p_sesion: x.id, p_fecha: fecha })
        await b.rpc('omitir_sesion', { p_sesion: x.id, p_omitir: true })
        if (oculta) return this.reponer(b, oculta, x.contenido)
        return b.rpc('aplicar_semana', poner([{ id: uuidNuevo(), semana: x.semana, orden: this.ordenLibre(x.semana), fecha, tipo: x.tipo, contenido: { ...x.contenido, anadida: true } }]))
      }
      const con = otra ?? oculta
      if (!con) return this.suelta(x) ? b.rpc('aplicar_semana', poner([this.filaDe(x, fecha)], [x.id])) : b.rpc('mover_sesion', { p_sesion: x.id, p_fecha: fecha })
      const par: [SesionGuardada, FechaCivil][] = [[x, con.fecha], [con, x.fecha]]
      const sueltas = par.filter(([y]) => this.suelta(y)), resto = par.filter(([y]) => !this.suelta(y))
      if (!sueltas.length) return b.rpc('intercambiar_sesiones', { p_a: x.id, p_b: con.id })
      // La que ya estaba movida, o eliminada, no se puede reescribir: se mueve con su regla, una vez libre el día.
      const fijas = resto.filter(([y]) => y.manual || y.estado === 'omitida')
      if (!fijas.length) return b.rpc('aplicar_semana', poner([...resto, ...sueltas].map(([y, f]) => this.filaDe(y, f)), sueltas.map(([y]) => y.id)))
      await b.rpc('aplicar_semana', poner([], sueltas.map(([y]) => y.id)))
      for (const [y, f] of fijas) {
        await b.rpc('mover_sesion', { p_sesion: y.id, p_fecha: f })
        if (y.estado === 'omitida') await b.rpc('omitir_sesion', { p_sesion: y.id, p_omitir: true })
      }
      return b.rpc('aplicar_semana', poner(sueltas.map(([y, f]) => this.filaDe(y, f))))
    }, ok)
  }
  /** Un peso por día: repetir la fecha corrige el que había. */
  async guardarPeso(fecha: FechaCivil, peso: number | null | undefined, pesoObjetivo: number | null | undefined, ok?: string): Promise<boolean> {
    const { medidas, ajustes } = this.vista.datos
    const pesos = medidas.filter((m) => m.tipo === 'peso')
    const cambiaPeso = peso != null && pesos.at(-1)?.valor !== peso
    const cambiaObjetivo = pesoObjetivo !== undefined && (ajustes.pesoObjetivo ?? null) !== pesoObjetivo
    if (!cambiaPeso && !cambiaObjetivo) return true
    return this.hacer(async (b) => {
      if (cambiaPeso) await b.guardar('medidas', { id: pesos.find((m) => m.fecha === fecha)?.id ?? uuidNuevo(), fecha, tipo: 'peso', valor: peso })
      if (cambiaObjetivo) await b.guardar('ajustes', { preferencias: { ...ajustes, pesoObjetivo } })
    }, ok)
  }
  guardarBorrador(respuestas: Respuestas, paso: string): Promise<boolean> {
    return this.hacer((b) => b.guardar('cuestionarios', { borrador: respuestas, paso }))
  }

  /** Deja de escuchar. Lo que no se haya enviado sigue en el móvil y sale la próxima vez que entre esta persona. */
  desconectar(): void { this.cerrado = true; this.limpiezas.forEach((f) => f()); this.oyentes.clear() }
}

function peticionDe(op: Operacion): Peticion {
  const rpc = (nombre: string, args: Fila): Peticion => ({ tipo: 'rpc', nombre, args })
  switch (op.tipo) {
    case 'peticion': return op.peticion
    case 'iniciar': { const e = op.entreno; return rpc('iniciar_entreno', { p_id: e.id, p_sesion: e.sesionId, p_fecha: e.fecha, p_version: e.version, p_lugar: e.lugar, p_contenido: e.contenido, p_iniciado: e.iniciado }) }
    case 'contenido': return { tipo: 'actualizar', tabla: 'entrenos', cambios: { contenido: op.contenido }, filtros: { id: op.entreno } }
    case 'serie': {
      const x = op.serie
      return { tipo: 'guardar', tabla: 'series', fila: { id: x.id, entreno_id: x.entreno, clave: x.clave, ejercicio_id: x.ejercicio, numero: x.numero, cantidad: x.cantidad, carga_kg: x.cargaKg, modo_carga: x.modoCarga, por_lado: x.porLado, esfuerzo: x.esfuerzo, hecha: x.hecha, editado_en: x.editado } }
    }
    case 'borrar-serie': return { tipo: 'borrar', tabla: 'series', filtros: { id: op.id } }
    case 'finalizar': return rpc('finalizar_entreno', { p_id: op.entreno, p_visita: op.visita, p_terminado: op.terminado })
    case 'asistencia': return rpc('marcar_asistencia', { p_visita: op.visita.id, p_fecha: op.visita.fecha, p_lugar: op.visita.lugar, p_sesion: op.visita.sesionId, p_extra: op.visita.extra })
  }
}
