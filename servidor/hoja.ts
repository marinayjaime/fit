/**
 * Script de Google: recibe las peticiones de FIT y las guarda en la hoja de cálculo, una pestaña por tabla.
 * No se edita en Google: se genera `google-apps-script.gs` con `npm run servidor` y se pega entero.
 */
import { Motor, TABLAS, type Fila, type Persona, type Peticion } from '../src/datos/motor.ts'

interface Rango { getDisplayValues(): string[][]; setValues(v: string[][]): Rango; setNumberFormat(f: string): Rango; setFontWeight(p: string): Rango }
interface Hoja { getLastRow(): number; getMaxRows(): number; getMaxColumns(): number; insertRowsAfter(fila: number, n: number): void; insertColumnsAfter(columna: number, n: number): void; getRange(fila: number, columna: number, filas: number, columnas: number): Rango; setFrozenRows(n: number): void }
interface Libro { getSheetByName(n: string): Hoja | null; insertSheet(n: string): Hoja }
declare const SpreadsheetApp: { openById(id: string): Libro; flush(): void }
declare const PropertiesService: { getScriptProperties(): { getProperties(): Record<string, string> } }
declare const LockService: { getScriptLock(): { tryLock(ms: number): boolean; releaseLock(): void } }
declare const Utilities: { formatDate(d: Date, zona: string, formato: string): string; getUuid(): string }
declare const ContentService: { createTextOutput(t: string): { setMimeType(m: unknown): unknown }; MimeType: { JSON: unknown } }

const CELDA_MAXIMA = 50_000
const columnasDe = (tabla: string): string[] => Object.keys(TABLAS[tabla]!.columnas)

// ───────────── Celdas ─────────────

/** Texto que una hoja no puede tomar por número, fecha ni fórmula, y que tampoco se confunde con JSON. */
const LLANO = /^(\p{L}[^]*|\d{4}-\d\d-\d\d(T[\d:.]+Z)?|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$/u
const llano = (v: string): boolean => LLANO.test(v) && ['true', 'false', 'null'].indexOf(v) < 0 && v === v.trim()
/** Todo se guarda como texto: lo llano tal cual, lo demás en JSON y lo vacío en blanco. */
export function aCelda(v: unknown): string {
  if (v === null || v === undefined) return ''
  const t = typeof v === 'string' && llano(v) ? v : JSON.stringify(v)
  if (t.length > CELDA_MAXIMA) throw new Error('FIT_LARGO: ese dato no cabe en la hoja')
  return t
}
export const deCelda = (t: string): unknown => (t === '' ? null : llano(t) ? t : (JSON.parse(t) as unknown))

// ───────────── Configuración ─────────────

/**
 * Propiedades del script (Configuración del proyecto → Propiedades de la secuencia de comandos):
 * - HOJA_ID: qué hoja de cálculo se usa.
 * - FECHA_DE_PRUEBA (AAAA-MM-DD): solo para ensayar con una hoja de pruebas. Sin ella, la fecha real.
 */
function configuracion(): { hoja: string; fechaDePrueba: string | null } {
  const p = PropertiesService.getScriptProperties().getProperties()
  const hoja = (p['HOJA_ID'] ?? '').trim()
  const fechaDePrueba = (p['FECHA_DE_PRUEBA'] ?? '').trim() || null
  if (!/^[\w-]{20,}$/.test(hoja)) throw new Error('FIT_CONFIG: falta HOJA_ID en las propiedades del script, o no es el identificador de una hoja')
  if (fechaDePrueba && !/^\d{4}-\d\d-\d\d$/.test(fechaDePrueba)) throw new Error('FIT_CONFIG: FECHA_DE_PRUEBA tiene que ser AAAA-MM-DD')
  return { hoja, fechaDePrueba }
}

// ───────────── Hoja ─────────────

class Almacen {
  private readonly libro: Libro
  /** En qué fila de la hoja está cada dato leído. */
  private readonly sitio = new Map<Fila, number>()
  constructor(libro: Libro) { this.libro = libro }

  leer = (tabla: string): Fila[] => {
    const hoja = this.libro.getSheetByName(tabla)
    const ultima = hoja ? hoja.getLastRow() : 0
    if (!hoja || !ultima) return []
    const columnas = columnasDe(tabla)
    const [cabecera, ...celdas] = hoja.getRange(1, 1, ultima, Math.min(columnas.length, hoja.getMaxColumns())).getDisplayValues()
    // Columnas añadidas en una versión posterior: aún sin título. Cualquier otra diferencia es un cambio a mano.
    if (cabecera!.some((c, i) => c !== '' && c !== columnas[i]) || cabecera![0] === '') throw new Error(`FIT_HOJA: la primera fila de la pestaña «${tabla}» no es la que espera FIT`)
    const filas: Fila[] = []
    celdas.forEach((xs, i) => {
      if (xs.every((x) => x === '')) return
      const f: Fila = {}
      columnas.forEach((c, k) => {
        try { f[c] = deCelda(xs[k] ?? '') } catch { throw new Error(`FIT_HOJA: no se entiende la fila ${i + 2} de la pestaña «${tabla}»`) }
      })
      this.sitio.set(f, i + 2)
      filas.push(f)
    })
    return filas
  }

  escribir({ tabla, antes, despues }: { tabla: string; antes: Fila[]; despues: Fila[] }): void {
    const columnas = columnasDe(tabla)
    const celdas = (f: Fila) => columnas.map((c) => aCelda(f[c]))
    const hoja = this.preparar(tabla, columnas)
    const poner = (fila: number, xs: string[][]) => {
      const faltan = fila + xs.length - 1 - hoja.getMaxRows()
      if (faltan > 0) hoja.insertRowsAfter(hoja.getMaxRows(), faltan + 100)
      hoja.getRange(fila, 1, xs.length, columnas.length).setNumberFormat('@').setValues(xs)
    }
    const ultima = Math.max(1, ...antes.map((f) => this.sitio.get(f)!))
    const clave = (f: Fila) => JSON.stringify(TABLAS[tabla]!.clave.map((c) => f[c]))
    const previas = new Map(antes.map((f) => [clave(f), f]))
    const quedan = new Set(despues.map(clave))
    if (antes.some((f) => !quedan.has(clave(f)))) {
      // Con filas quitadas se reescribe el bloque de una vez: nunca queda vacío a medias.
      const xs = despues.map(celdas)
      while (xs.length < ultima - 1) xs.push(columnas.map(() => ''))
      if (xs.length) poner(2, xs)
      return
    }
    const nuevas: string[][] = []
    for (const f of despues) {
      const previa = previas.get(clave(f))
      if (!previa) nuevas.push(celdas(f))
      else if (previa !== f) poner(this.sitio.get(previa)!, [celdas(f)])
    }
    if (nuevas.length) poner(ultima + 1, nuevas)
  }

  private preparar(tabla: string, columnas: string[]): Hoja {
    const hoja = this.libro.getSheetByName(tabla) ?? this.libro.insertSheet(tabla)
    const faltan = columnas.length - hoja.getMaxColumns()
    if (faltan > 0) hoja.insertColumnsAfter(hoja.getMaxColumns(), faltan)
    const cabecera = hoja.getRange(1, 1, 1, columnas.length)
    if (cabecera.getDisplayValues()[0]!.some((c, i) => c !== columnas[i])) { cabecera.setNumberFormat('@').setValues([columnas]).setFontWeight('bold'); hoja.setFrozenRows(1) }
    return hoja
  }
}

// ───────────── Peticiones ─────────────

const responder = (x: unknown) => ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)

const mensajeDe = (e: unknown): string => String((e as { message?: string } | null)?.message ?? e)

/** Para comprobar en el navegador que el script está publicado y llega a la hoja. No enseña ningún dato. */
export function doGet() {
  try {
    const { hoja, fechaDePrueba } = configuracion()
    try { SpreadsheetApp.openById(hoja) } catch { throw new Error('FIT_CONFIG: no se puede abrir la hoja de HOJA_ID; revisa el identificador y que la cuenta del script tenga acceso') }
    return responder({ ok: true, app: 'FIT', ...(fechaDePrueba ? { fechaDePrueba } : {}) })
  } catch (e) { return responder({ ok: false, app: 'FIT', error: mensajeDe(e) }) }
}

export function doPost(e: { postData?: { contents?: string } }) {
  let cerrojo: { releaseLock(): void } | null = null
  // Lo que falle al leer o escribir en la hoja puede ir bien al reintentar; un dato mal formado, no.
  let enHoja = false
  const conHoja = <T>(f: () => T): T => { enHoja = true; const x = f(); enHoja = false; return x }
  try {
    const { persona, peticion } = JSON.parse(e.postData?.contents ?? '') as { persona: Persona; peticion: Peticion }
    if (peticion.tipo !== 'leer') {
      const c = LockService.getScriptLock()
      // Un cambio cada vez: dos móviles no pueden pisarse.
      if (!c.tryLock(25_000)) return responder({ ok: false, reintentar: true, error: 'ocupado' })
      cerrojo = c
    }
    const { hoja, fechaDePrueba } = configuracion()
    const almacen = conHoja(() => new Almacen(SpreadsheetApp.openById(hoja)))
    const d = new Date()
    const motor = new Motor(persona, { hoy: fechaDePrueba ?? Utilities.formatDate(d, 'Europe/Madrid', 'yyyy-MM-dd'), ahora: d.toISOString(), uuid: () => Utilities.getUuid() }, (t) => conHoja(() => almacen.leer(t)))
    const x = motor.ejecutar(peticion)
    conHoja(() => { for (const c of motor.cambios()) almacen.escribir(c); if (cerrojo) SpreadsheetApp.flush() })
    return responder({ ok: true, ...x })
  } catch (error) {
    const mensaje = mensajeDe(error)
    return responder({ ok: false, reintentar: enHoja && !/^FIT_/.test(mensaje), error: mensaje })
  } finally { if (cerrojo) cerrojo.releaseLock() }
}
