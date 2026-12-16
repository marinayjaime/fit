import { readFileSync } from 'node:fs'
import { createContext, runInContext } from 'node:vm'

export const HOJA_ID = 'hoja-de-mentira-para-las-pruebas'

/**
 * Ejecuta el google-apps-script.gs que se pega en Google, con una hoja de cálculo de mentira.
 * Imita lo que puede estropear datos: celdas sin formato de texto que se convierten, límites y bloqueos.
 */
export class GoogleFalso {
  readonly hojas = new Map<string, HojaFalsa>()
  propiedades: Record<string, string> = { HOJA_ID }
  ahora = '2026-12-22T10:00:00Z'
  ocupado = false
  /** Si devuelve true, esa escritura falla como cuando Google no responde. */
  romper: (hoja: string) => boolean = () => false
  escrituras = 0
  private readonly guion: { doPost(e: unknown): { texto: string }; doGet(): { texto: string } }

  constructor() {
    const instante = () => this.ahora
    class Reloj extends Date { constructor(...a: unknown[]) { super(...((a.length ? a : [instante()]) as [string])) } }
    const salida = (texto: string) => ({ texto, setMimeType: () => ({ texto }) })
    const contexto = createContext({
      Date: Reloj, PropertiesService: { getScriptProperties: () => ({ getProperties: () => ({ ...this.propiedades }) }) },
      // Proyecto suelto, sin hoja propia: solo se llega a ella por su identificador.
      SpreadsheetApp: {
        flush: () => {}, getActiveSpreadsheet: () => null,
        openById: (x: string) => {
          if (x !== HOJA_ID) throw new Error('Falta el documento o no tienes permiso para acceder.')
          return { getSheetByName: (n: string) => this.hojas.get(n) ?? null, insertSheet: (n: string) => { const h = new HojaFalsa(n, this); this.hojas.set(n, h); return h } }
        },
      },
      LockService: { getScriptLock: () => ({ tryLock: () => !this.ocupado, releaseLock: () => {} }) },
      Utilities: { getUuid: () => crypto.randomUUID(), formatDate: (d: Date, timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d) },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: salida },
    })
    runInContext(readFileSync(new URL('../../google-apps-script.gs', import.meta.url), 'utf8'), contexto)
    this.guion = contexto as unknown as GoogleFalso['guion']
  }
  post(cuerpo: string): string { return this.guion.doPost({ postData: { contents: cuerpo } }).texto }
  get(): string { return this.guion.doGet().texto }
}

export class HojaFalsa {
  celdas: string[][] = Array.from({ length: 20 }, () => Array.from({ length: 5 }, () => ''))
  private readonly texto = new Set<string>()
  private readonly nombre: string
  private readonly google: GoogleFalso
  constructor(nombre: string, google: GoogleFalso) { this.nombre = nombre; this.google = google }
  getLastRow(): number { for (let i = this.celdas.length; i > 0; i--) if (this.celdas[i - 1]!.some((x) => x !== '')) return i; return 0 }
  getMaxRows(): number { return this.celdas.length }
  getMaxColumns(): number { return this.celdas[0]!.length }
  insertRowsAfter(fila: number, n: number): void { this.celdas.splice(fila, 0, ...Array.from({ length: n }, () => Array.from({ length: this.getMaxColumns() }, () => ''))) }
  insertColumnsAfter(_: number, n: number): void { this.celdas.forEach((f) => f.push(...Array.from({ length: n }, () => ''))) }
  setFrozenRows(): void {}
  getRange(fila: number, columna: number, filas: number, columnas: number) {
    if (filas < 1 || columnas < 1 || fila + filas - 1 > this.getMaxRows() || columna + columnas - 1 > this.getMaxColumns()) throw new Error('Las coordenadas del rango están fuera de las dimensiones de la hoja.')
    const cada = (f: (i: number, j: number) => void) => { for (let i = 0; i < filas; i++) for (let j = 0; j < columnas; j++) f(i, j) }
    const rango = {
      getDisplayValues: () => Array.from({ length: filas }, (_, i) => this.celdas[fila - 1 + i]!.slice(columna - 1, columna - 1 + columnas)),
      setNumberFormat: (formato: string) => { cada((i, j) => { if (formato === '@') this.texto.add(`${fila + i},${columna + j}`) }); return rango },
      setFontWeight: () => rango,
      setValues: (v: string[][]) => {
        if (this.google.romper(this.nombre)) throw new Error('Se ha agotado el tiempo de espera del servicio: Hojas de cálculo')
        if (v.length !== filas || v.some((x) => x.length !== columnas)) throw new Error('El número de datos no coincide con el rango.')
        this.google.escrituras++
        cada((i, j) => {
          const x = v[i]![j]!
          if (typeof x !== 'string' || x.length > 50_000) throw new Error('Celda no válida')
          // Sin formato de texto, Google convierte números, fechas y fórmulas.
          const convierte = x !== '' && (!this.texto.has(`${fila + i},${columna + j}`) && /^[\d=+-]/.test(x))
          this.celdas[fila - 1 + i]![columna - 1 + j] = convierte || x.startsWith('=') || x.startsWith("'") ? '#CONVERTIDO' : x
        })
        return rango
      },
    }
    return rango
  }
}
