import type { ContenidoSesion, FechaCivil, Respuestas, Slug, TipoComida, VersionSesion } from '../dominio/tipos.ts'
import { normalizarRespuestas, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { INICIO_PROGRAMA } from '../dominio/fechas.ts'
import { uuidDe, uuidNuevo } from '../dominio/ids.ts'
import type { Articulo } from '../dominio/compra.ts'
import { diferencias, sinCambios, type Asignacion, type Comida, type Menu, type PreferenciasCocina, type Preparacion } from '../dominio/menu.ts'
import { anotarVisita, type Fusion, type SemanaGuardada, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import type { SerieGuardada } from '../dominio/progreso.ts'
import { ErrorFit, traducirError, type Backend, type Fila } from './backend.ts'
import { Cola, conTurno, type Elemento } from './cola.ts'
import { ahora, guardarLocal, leer, NOMBRES, PREFIJO } from './entorno.ts'

export interface Cuenta { id: Slug; nombre: string }
export const cuentaDe = (id: Slug): Cuenta => ({ id, nombre: NOMBRES[id] })
export interface Entreno {
  id: string; sesionId: string | null; fecha: FechaCivil; version: 'habitual' | 'corta'; lugar: 'gimnasio' | 'casa'
  contenido: ContenidoEntreno; estado: 'en-curso' | 'finalizado'; iniciado: string; terminado: string | null
}
/** Instantánea de lo que se entrena: título, versión elegida y cambios de ejercicio. */
export interface ContenidoEntreno { clase: ContenidoSesion['clase']; titulo: string; ficha: VersionSesion; nombres: Record<string, string> }
export interface Medida { id: string; fecha: FechaCivil; tipo: 'peso' | 'cintura' | 'cadera' | 'pecho' | 'brazo' | 'muslo'; valor: number }
export interface Revision { semana: FechaCivil; energia: number | null; dificultad: number | null; nota: string }
export interface Plan { id: string; desde: FechaCivil; respuestas: Respuestas; activo: boolean; creado: string }
export interface PreferenciasApp { pesoObjetivo?: number | null; ocultarMedidas?: boolean; sonido?: boolean; vibracion?: boolean; descansoAutomatico?: boolean }
export interface ContenidoPropuesta { raciones?: Record<string, number>; semanas?: number; provisional?: boolean }

export interface Datos {
  miembros: Cuenta[]
  hogar: { id: string; inicio: FechaCivil }
  ajustes: PreferenciasApp
  borrador: { respuestas: Respuestas; paso: string | null } | null
  confirmadas: Respuestas | null
  planes: Plan[]
  semanas: SemanaGuardada[]
  sesiones: SesionGuardada[]
  visitas: Visita[]
  entrenos: Entreno[]
  series: SerieGuardada[]
  medidas: Medida[]
  revisiones: Revision[]
  propuesta: { id: string; desde: FechaCivil; contenido: ContenidoPropuesta } | null
  cocina: (PreferenciasCocina & { usuario: string; evitar: string[] | null })[]
  acuerdo: PreferenciasCocina | null
  menu: Menu
  articulos: Articulo[]
  tiposCompra: Record<FechaCivil, TipoComida[]>
  favoritas: string[]
}

const VACIO: Datos = {
  miembros: [cuentaDe('marina'), cuentaDe('jaime')], hogar: { id: 'casa', inicio: INICIO_PROGRAMA }, ajustes: {}, borrador: null, confirmadas: null, planes: [], semanas: [], sesiones: [], visitas: [],
  entrenos: [], series: [], medidas: [], revisiones: [], propuesta: null, cocina: [], acuerdo: null, menu: { comidas: [], preparaciones: [], asignaciones: [] }, articulos: [], tiposCompra: {}, favoritas: [],
}

// ───────────── Operaciones que pueden esperar a tener red ─────────────

type Operacion =
  | { tipo: 'iniciar'; entreno: Entreno }
  | { tipo: 'contenido'; entreno: string; contenido: ContenidoEntreno }
  | { tipo: 'serie'; serie: SerieGuardada }
  | { tipo: 'borrar-serie'; id: string }
  | { tipo: 'finalizar'; entreno: string; visita: string; terminado: string }
  | { tipo: 'asistencia'; visita: Visita }
export type Pendiente = Elemento<Operacion>

const s = (v: unknown) => v as string
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v))

type Bloque = keyof typeof LECTURAS
const LECTURAS = {
  ajustes: async (b: Backend) => ({ ajustes: ((await b.seleccionar('ajustes'))[0]?.['preferencias'] ?? {}) as PreferenciasApp }),
  cuestionario: async (b: Backend) => {
    const f = (await b.seleccionar('cuestionarios'))[0]
    return {
      borrador: f?.['borrador'] ? { respuestas: normalizarRespuestas(f['borrador']), paso: (f['paso'] as string | null) ?? null } : null,
      confirmadas: f?.['confirmadas'] ? normalizarRespuestas(f['confirmadas']) : null,
    }
  },
  planes: async (b: Backend) => ({
    planes: (await b.seleccionar('planes')).map((f): Plan => ({ id: s(f['id']), desde: s(f['desde']), respuestas: normalizarRespuestas(f['respuestas']), activo: f['sustituido_en'] === null, creado: s(f['creado_en']) }))
      .sort((a, c) => a.desde.localeCompare(c.desde) || a.creado.localeCompare(c.creado)),
  }),
  semanas: async (b: Backend) => ({ semanas: (await b.seleccionar('semanas_entreno')).map((f): SemanaGuardada => ({ semana: s(f['semana']), modo: f['modo'] as SemanaGuardada['modo'], objetivo: Number(f['objetivo']), manual: !!f['manual'] })) }),
  sesiones: async (b: Backend) => ({
    sesiones: (await b.seleccionar('sesiones')).map((f): SesionGuardada => ({
      id: s(f['id']), semana: s(f['semana']), orden: Number(f['orden']), fecha: s(f['fecha']), tipo: f['tipo'] as SesionGuardada['tipo'], contenido: f['contenido'] as ContenidoSesion,
      estado: f['estado'] as SesionGuardada['estado'], manual: !!f['manual'],
    })).sort((a, c) => a.fecha.localeCompare(c.fecha)),
  }),
  visitas: async (b: Backend) => ({ visitas: (await b.seleccionar('visitas')).map((f): Visita => ({ id: s(f['id']), fecha: s(f['fecha']), lugar: f['lugar'] as Visita['lugar'], sesionId: (f['sesion_id'] as string | null) ?? null, extra: !!f['extra'] })).sort((a, c) => a.fecha.localeCompare(c.fecha)) }),
  entrenos: async (b: Backend) => ({
    entrenos: (await b.seleccionar('entrenos')).map((f): Entreno => ({
      id: s(f['id']), sesionId: (f['sesion_id'] as string | null) ?? null, fecha: s(f['fecha']), version: f['version'] as Entreno['version'], lugar: f['lugar'] as Entreno['lugar'],
      contenido: f['contenido'] as ContenidoEntreno, estado: f['estado'] as Entreno['estado'], iniciado: s(f['iniciado_en']), terminado: (f['terminado_en'] as string | null) ?? null,
    })).sort((a, c) => a.fecha.localeCompare(c.fecha)),
  }),
  series: async (b: Backend) => ({
    series: (await b.seleccionar('series')).map((f): SerieGuardada => ({
      id: s(f['id']), entreno: s(f['entreno_id']), clave: s(f['clave']), ejercicio: s(f['ejercicio_id']), numero: Number(f['numero']), cantidad: n(f['cantidad']), cargaKg: n(f['carga_kg']),
      modoCarga: f['modo_carga'] as SerieGuardada['modoCarga'], porLado: !!f['por_lado'], esfuerzo: n(f['esfuerzo']), hecha: !!f['hecha'], editado: s(f['editado_en']),
    })),
  }),
  medidas: async (b: Backend) => ({ medidas: (await b.seleccionar('medidas')).map((f): Medida => ({ id: s(f['id']), fecha: s(f['fecha']), tipo: f['tipo'] as Medida['tipo'], valor: Number(f['valor']) })).sort((a, c) => a.fecha.localeCompare(c.fecha)) }),
  revisiones: async (b: Backend) => ({ revisiones: (await b.seleccionar('revisiones')).map((f): Revision => ({ semana: s(f['semana']), energia: n(f['energia']), dificultad: n(f['dificultad']), nota: s(f['nota']) })) }),
  propuesta: async (b: Backend) => {
    const f = (await b.seleccionar('propuestas_menu')).find((x) => x['estado'] === 'pendiente')
    return { propuesta: f ? { id: s(f['id']), desde: s(f['desde']), contenido: f['contenido'] as ContenidoPropuesta } : null }
  },
  cocina: async (b: Backend) => {
    const [prefs, acuerdo] = await Promise.all([b.seleccionar('cocina_preferencias'), b.seleccionar('cocina_acuerdo')])
    const p = (f: Fila): PreferenciasCocina => ({ minutos: Number(f['minutos']), presupuesto: f['presupuesto'] as PreferenciasCocina['presupuesto'], modalidad: f['modalidad'] as PreferenciasCocina['modalidad'] })
    return { cocina: prefs.map((f) => ({ ...p(f), usuario: s(f['persona']), evitar: (f['evitar'] as string[] | null) ?? null })), acuerdo: acuerdo[0] ? p(acuerdo[0]) : null }
  },
  menu: async (b: Backend) => {
    const [c, p, a] = await Promise.all([b.seleccionar('menu_comidas'), b.seleccionar('preparaciones'), b.seleccionar('asignaciones')])
    const menu: Menu = {
      comidas: c.map((f): Comida => ({ id: s(f['id']), fecha: s(f['fecha']), tipo: f['tipo'] as TipoComida, manual: !!f['manual'], nota: s(f['nota']), rev: Number(f['rev']) })),
      preparaciones: p.map((f): Preparacion => ({ id: s(f['id']), fecha: s(f['fecha']), tipo: f['tipo'] as TipoComida, receta: s(f['receta_id']), raciones: Number(f['raciones']), rev: Number(f['rev']) })),
      asignaciones: a.map((f): Asignacion => ({
        id: s(f['id']), comida: s(f['comida_id']), para: s(f['para']), come: f['come'] as Asignacion['come'], preparacion: (f['preparacion_id'] as string | null) ?? null, raciones: Number(f['raciones']),
        sustituciones: f['sustituciones'] as Asignacion['sustituciones'], estado: f['estado'] as Asignacion['estado'], rev: Number(f['rev']),
      })),
    }
    // Tres lecturas sueltas pueden cruzarse con una edición: se descartan referencias a filas que aún no han llegado.
    const ids = new Set(menu.comidas.map((x) => x.id))
    menu.asignaciones = menu.asignaciones.filter((x) => ids.has(x.comida))
    return { menu }
  },
  compra: async (b: Backend) => {
    const [a, t] = await Promise.all([b.seleccionar('compra_articulos'), b.seleccionar('compra_ajustes')])
    return {
      articulos: a.map((f): Articulo => ({
        id: s(f['id']), semana: s(f['semana']), origen: f['origen'] as Articulo['origen'], ingrediente: (f['ingrediente_id'] as string | null) ?? null, nombre: (f['nombre'] as string | null) ?? null,
        cantidadTexto: (f['cantidad_texto'] as string | null) ?? null, seccion: f['seccion'] as Articulo['seccion'], estado: f['estado'] as Articulo['estado'], cubierta: n(f['cubierta']), rev: Number(f['rev']),
      })),
      tiposCompra: Object.fromEntries(t.map((f) => [s(f['semana']), f['tipos'] as TipoComida[]])),
    }
  },
  favoritas: async (b: Backend) => ({ favoritas: (await b.seleccionar('recetas_favoritas')).map((f) => s(f['receta_id'])) }),
} satisfies Record<string, (b: Backend) => Promise<Partial<Datos>>>

const TODO = Object.keys(LECTURAS) as Bloque[]
const REGISTRO: Bloque[] = ['visitas', 'sesiones', 'entrenos', 'series']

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
  private remoto: Datos = VACIO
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
    const copia = leer<Partial<Datos>>(this.clave('copia'))
    if (copia) this.remoto = { ...VACIO, ...copia }
    this.vista = { datos: this.remoto, carga: copia ? 'lista' : 'cargando', error: null, sincronizando: false, pendientes: this.cola.leer(), avisos: [] }
    this.vista.datos = this.conPendientes()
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

  async cargar(bloques: Bloque[] = TODO): Promise<void> {
    try {
      const partes = await Promise.all(bloques.map((b) => LECTURAS[b](this.backend)))
      if (this.cerrado) return
      const leido = Object.assign({}, this.remoto, ...partes) as Datos
      this.remoto = leido
      guardarLocal(this.clave('copia'), { ...leido, miembros: undefined, hogar: undefined })
      this.poner({ datos: this.conPendientes(), carga: 'lista', error: null })
    } catch (e) {
      const err = traducirError(e)
      if (this.cerrado) return
      if (this.vista.carga === 'cargando' || this.vista.carga === 'error') { this.poner({ carga: 'error', error: err.message }); return }
      if (err.codigo !== 'red') throw err
      this.poner({ carga: 'copia' })
    }
  }
  async refrescar(): Promise<void> {
    await this.sincronizar()
    await this.cargar().catch((e: unknown) => this.avisar(traducirError(e).message, 'error'))
  }

  /** Ejecuta un cambio que necesita red y recarga lo afectado. Devuelve si ha ido bien. */
  async hacer(f: (b: Backend) => Promise<unknown>, recargar: Bloque[], ok?: string): Promise<boolean> {
    try {
      await f(this.backend)
      await this.cargar(recargar)
      if (ok) this.avisar(ok)
      return true
    } catch (e) {
      const err = traducirError(e)
      this.avisar(err.message, 'error')
      if (err.codigo === 'conflicto') await this.cargar().catch(() => undefined)
      return false
    }
  }

  // ───────────── Cola ─────────────

  private conPendientes(): Datos {
    const d: Datos = { ...this.remoto }
    for (const { op } of this.vista.pendientes) aplicar(d, op)
    return d
  }
  private releerCola(): void { this.poner({ pendientes: this.cola.leer() }); this.poner({ datos: this.conPendientes() }) }
  /** Otra pestaña ha registrado o enviado algo. */
  private async colaCambiada(): Promise<void> {
    const ahora = this.cola.leer()
    // Lo que ya no está lo ha enviado o descartado la otra pestaña: se relee antes de dejar de mostrarlo.
    if (this.vista.pendientes.some((p) => !ahora.some((x) => x.id === p.id))) await this.cargar(REGISTRO).catch(() => undefined)
    if (!this.cerrado) this.releerCola()
  }
  private encolar(op: Operacion): void {
    if (this.cerrado) return
    // Una edición nueva de la misma serie sustituye a la que aún no ha salido.
    if (op.tipo === 'serie' && !this.enviando) for (const p of this.cola.leer()) if (p.op.tipo === 'serie' && p.op.serie.id === op.serie.id) this.cola.quitar(p.id)
    if (!this.cola.anadir(op)) this.avisar('Este móvil no deja guardar datos locales. No cierres la app hasta que se sincronice.', 'error')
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
    const tocados = new Set<Bloque>()
    let quedan = true
    while (quedan && !this.cerrado) {
      // Con el turno ya concedido: lo que otra pestaña haya enviado entretanto no se repite.
      this.releerCola()
      const p = this.vista.pendientes.find((x) => !x.error)
      if (!p) {
        if (!tocados.size) break
        // Releer tarda: lo que se registre entretanto se envía en la vuelta siguiente, sin esperar al reloj.
        const releer = [...tocados]
        tocados.clear()
        await this.cargar(releer).catch(() => undefined)
        continue
      }
      this.poner({ sincronizando: true })
      try {
        for (const b of await enviar(this.backend, p.op)) tocados.add(b)
        // Confirmado por el servidor: fuera de la cola aunque la cuenta se haya cerrado mientras tanto.
        this.cola.quitar(p.id)
        if (this.cerrado) return
        // Lo confirmado pasa a ser el estado base hasta la siguiente lectura.
        this.remoto = { ...this.remoto }
        aplicar(this.remoto, p.op)
        this.releerCola()
      } catch (e) {
        const err = traducirError(e)
        if (err.codigo === 'red' || this.cerrado) quedan = false
        else {
          for (const b of REGISTRO) tocados.add(b)
          this.avisar(err.message, 'error')
          if (p.op.tipo === 'asistencia') this.cola.quitar(p.id)
          else this.cola.marcar(p.id, err.message)
        }
      }
    }
    this.poner({ sincronizando: false })
    if (tocados.size) await this.cargar([...tocados]).catch(() => undefined)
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
  corregirVisita(v: Visita, ok: string): Promise<boolean> {
    return this.hacer((b) => b.rpc('corregir_visita', { p_visita: v.id, p_fecha: v.fecha, p_lugar: v.lugar, p_sesion: v.sesionId, p_extra: v.extra }), ['visitas', 'entrenos', 'sesiones'], ok)
  }

  // ───────────── Calendario y plan ─────────────

  confirmarPlan(x: {
    solicitud: string; desde: FechaCivil; respuestas: Respuestas; fusion: Fusion
    cocina: (PreferenciasCocina & { evitar: string[] | null }) | null; propuesta: { id: string; desde: FechaCivil; contenido: ContenidoPropuesta } | null
  }, ok = 'Plan confirmado.'): Promise<boolean> {
    return this.hacer((b) => b.rpc('confirmar_plan', {
      p_solicitud: x.solicitud, p_desde: x.desde, p_respuestas: x.respuestas, p_semanas: x.fusion.semanas, p_escribir: x.fusion.escribir, p_quitar: x.fusion.quitar.map((q) => q.id), p_cocina: x.cocina, p_propuesta: x.propuesta,
    }), ['cuestionario', 'planes', 'semanas', 'sesiones', 'propuesta', 'cocina'], ok)
  }
  aplicarSemana(f: Fusion, ok: string): Promise<boolean> {
    return this.hacer((b) => b.rpc('aplicar_semana', { p_semanas: f.semanas, p_escribir: f.escribir, p_quitar: f.quitar.map((q) => q.id) }), ['semanas', 'sesiones'], ok)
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
    }, ['medidas', 'ajustes'], ok)
  }
  guardarBorrador(respuestas: Respuestas, paso: string): Promise<boolean> {
    return this.hacer((b) => b.guardar('cuestionarios', { borrador: respuestas, paso }), ['cuestionario'])
  }

  // ───────────── Menú y compra ─────────────

  /** Criterios de cocina de casa. Sin acuerdo, o si es el que ya había, no hay nada que guardar. */
  async guardarAcuerdo(x: PreferenciasCocina | null): Promise<boolean> {
    if (!x || JSON.stringify(x) === JSON.stringify(this.vista.datos.acuerdo)) return true
    return this.hacer((b) => b.guardar('cocina_acuerdo', { minutos: x.minutos, presupuesto: x.presupuesto, modalidad: x.modalidad }), ['cocina'])
  }
  async aplicarMenu(nuevo: Menu, ok: string, propuesta: string | null = null): Promise<boolean> {
    const cambios = diferencias(this.remoto.menu, nuevo)
    if (sinCambios(cambios) && !propuesta) return true
    return this.hacer((b) => b.rpc('aplicar_menu', { p_operacion: uuidNuevo(), p_cambios: cambios, p_propuesta: propuesta }), ['menu', 'propuesta'], ok)
  }
  marcarCompra(x: { semana: FechaCivil; articulo: Articulo | null; ingrediente: string | null; seccion: string; estado: Articulo['estado']; cubierta: number | null }): Promise<boolean> {
    const cambios = { estado: x.estado, cubierta: x.estado === 'pendiente' ? null : x.cubierta }
    if (x.articulo) return this.hacer((b) => b.actualizar('compra_articulos', cambios, { id: x.articulo!.id }), ['compra'])
    return this.hacer((b) => b.guardar('compra_articulos', { id: uuidDe(`${this.remoto.hogar.id}|compra|${x.semana}|${x.ingrediente}`), semana: x.semana, origen: 'menu', ingrediente_id: x.ingrediente, seccion: x.seccion, ...cambios }), ['compra'])
  }
  tiposDe(semana: FechaCivil): TipoComida[] { return this.vista.datos.tiposCompra[semana] ?? TIPOS_COMIDA }

  /** Deja de escuchar. Lo que no se haya enviado sigue en el móvil y sale la próxima vez que entre esta persona. */
  desconectar(): void { this.cerrado = true; this.limpiezas.forEach((f) => f()); this.oyentes.clear() }
}

async function enviar(b: Backend, op: Operacion): Promise<Bloque[]> {
  switch (op.tipo) {
    case 'iniciar': {
      const e = op.entreno
      await b.rpc('iniciar_entreno', { p_id: e.id, p_sesion: e.sesionId, p_fecha: e.fecha, p_version: e.version, p_lugar: e.lugar, p_contenido: e.contenido, p_iniciado: e.iniciado })
      return ['entrenos']
    }
    case 'contenido':
      if (!(await b.actualizar('entrenos', { contenido: op.contenido }, { id: op.entreno }))) throw new ErrorFit('regla', 'Ese entrenamiento ya no existe.')
      return []
    case 'serie': {
      const x = op.serie
      await b.guardar('series', { id: x.id, entreno_id: x.entreno, clave: x.clave, ejercicio_id: x.ejercicio, numero: x.numero, cantidad: x.cantidad, carga_kg: x.cargaKg, modo_carga: x.modoCarga, por_lado: x.porLado, esfuerzo: x.esfuerzo, hecha: x.hecha, editado_en: x.editado })
      return []
    }
    case 'borrar-serie': await b.borrar('series', { id: op.id }); return []
    case 'finalizar': await b.rpc('finalizar_entreno', { p_id: op.entreno, p_visita: op.visita, p_terminado: op.terminado }); return ['entrenos', 'visitas', 'sesiones']
    case 'asistencia': await b.rpc('marcar_asistencia', { p_visita: op.visita.id, p_fecha: op.visita.fecha, p_lugar: op.visita.lugar, p_sesion: op.visita.sesionId, p_extra: op.visita.extra }); return ['visitas', 'sesiones']
  }
}

/** Mismo efecto que la operación en el servidor, sobre la copia en memoria. */
function aplicar(d: Datos, op: Operacion): void {
  const visitar = (v: Visita) => { d.visitas = anotarVisita(d.visitas, v) }
  switch (op.tipo) {
    case 'iniciar': if (!d.entrenos.some((e) => e.id === op.entreno.id)) d.entrenos = [...d.entrenos, op.entreno]; break
    case 'contenido': d.entrenos = d.entrenos.map((e) => (e.id === op.entreno ? { ...e, contenido: op.contenido } : e)); break
    case 'serie': d.series = [...d.series.filter((x) => x.id !== op.serie.id), op.serie]; break
    case 'borrar-serie': d.series = d.series.filter((x) => x.id !== op.id); break
    case 'finalizar': {
      const e = d.entrenos.find((x) => x.id === op.entreno)
      if (!e) break
      d.entrenos = d.entrenos.map((x) => (x === e ? { ...x, estado: 'finalizado', terminado: x.terminado ?? op.terminado } : x))
      visitar({ id: op.visita, fecha: e.fecha, lugar: e.lugar, sesionId: e.sesionId, extra: false })
      break
    }
    case 'asistencia': visitar(op.visita); break
  }
}
