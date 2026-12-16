// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Backend, Fila } from '../../src/datos/backend.ts'

/** Navegador mínimo: la cola solo necesita almacenamiento, visibilidad, red y avisos entre pestañas. */
const caja = new Map<string, string>()
const oyentes: ((e: { key: string | null }) => void)[] = []
let lleno = false
vi.stubGlobal('localStorage', {
  getItem: (k: string) => caja.get(k) ?? null, removeItem: (k: string) => void caja.delete(k), key: (i: number) => [...caja.keys()][i] ?? null, get length() { return caja.size },
  setItem: (k: string, v: string) => { if (lleno) throw new Error('QuotaExceededError'); caja.set(k, v) },
})
vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' })
vi.stubGlobal('window', { addEventListener: (t: string, f: (e: { key: string | null }) => void) => { if (t === 'storage') oyentes.push(f) }, removeEventListener: () => {}, setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0 })
vi.stubGlobal('__FIT_DEMO__', false)
const { Almacen } = await import('../../src/datos/almacen.ts')
const { pendientesDe, conTurno } = await import('../../src/datos/cola.ts')
const { ErrorFit } = await import('../../src/datos/backend.ts')

const cuenta = { id: 'marina' as const, nombre: 'Marina' }
function falso(x: { leer?: (t: string) => Promise<Fila[]>; rpc?: () => Promise<unknown> } = {}) {
  const llamadas: { f: string; a: Fila }[] = []
  const lecturas: string[] = []
  const b = {
    seleccionar: (t: string) => { lecturas.push(t); return x.leer?.(t) ?? Promise.resolve([]) }, guardar: () => Promise.resolve(), actualizar: () => Promise.resolve(1), borrar: () => Promise.resolve(),
    rpc: async (f: string, a: Fila) => { llamadas.push({ f, a }); return x.rpc?.() },
  } as unknown as Backend
  return { b, llamadas, lecturas }
}
beforeEach(() => { caja.clear(); oyentes.length = 0; lleno = false })

describe('cola sin conexión', () => {
  it('lo registrado mientras se relee sale en la misma tanda', async () => {
    let soltar = () => {}
    let frenar = true
    const { b, llamadas } = falso({ leer: (t) => (t === 'visitas' && frenar ? new Promise((r) => { soltar = () => { frenar = false; r([]) } }) : Promise.resolve([])) })
    const a = new Almacen(b, cuenta)
    a.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await vi.waitFor(() => expect(llamadas).toHaveLength(1))
    await new Promise((r) => setTimeout(r, 5))
    a.marcarAsistencia('2026-12-22', 'gimnasio', null)
    soltar()
    await vi.waitFor(() => expect(llamadas).toHaveLength(2))
    await a.sincronizar()
    expect(a.leer().pendientes).toEqual([])
  })

  it('sin red conserva la operación y la reintenta con el mismo identificador', async () => {
    let red = false
    const { b, llamadas } = falso({ rpc: () => (red ? Promise.resolve() : Promise.reject(new ErrorFit('red', 'sin red'))) })
    const a = new Almacen(b, cuenta)
    a.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await a.sincronizar()
    expect(a.leer().pendientes).toHaveLength(1)
    expect(a.leer().datos.visitas).toHaveLength(1)
    red = true
    await a.sincronizar()
    expect(a.leer().pendientes).toEqual([])
    expect(new Set(llamadas.map((l) => l.a['p_visita'])).size).toBe(1)
  })

  it('al cambiar de persona lo pendiente se queda en el móvil y sale cuando vuelve', async () => {
    let red = false
    const { b, llamadas } = falso({ rpc: () => (red ? Promise.resolve() : Promise.reject(new ErrorFit('red', 'sin red'))) })
    const a = new Almacen(b, cuenta)
    a.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await a.sincronizar()
    a.desconectar()
    red = true; llamadas.length = 0
    const jaime = new Almacen(b, { id: 'jaime', nombre: 'Jaime' })
    await jaime.sincronizar()
    expect([llamadas.length, jaime.leer().datos.visitas.length, pendientesDe('marina')]).toEqual([0, 0, 1])
    const vuelve = new Almacen(b, cuenta)
    await vuelve.sincronizar()
    expect([llamadas.length, pendientesDe('marina')]).toEqual([1, 0])
  })

  it('al abrir enseña lo último visto mientras la hoja responde, y sigue ahí si no responde', async () => {
    const visita = { id: 'v', fecha: '2026-12-21', lugar: 'gimnasio', sesion_id: null, extra: false }
    const primero = new Almacen(falso({ leer: (t) => Promise.resolve(t === 'visitas' ? [visita] : []) }).b, cuenta)
    await primero.cargar()
    const a = new Almacen(falso({ leer: () => Promise.reject(new ErrorFit('red', 'sin red')) }).b, cuenta)
    expect([a.leer().carga, a.leer().datos.visitas.length]).toEqual(['lista', 1])
    await a.cargar()
    expect([a.leer().carga, a.leer().datos.visitas.length]).toEqual(['copia', 1])
  })
})

describe('varias pestañas', () => {
  const sinRed = () => Promise.reject(new ErrorFit('red', 'sin red'))
  it('lo guardado sin conexión en dos pestañas sobrevive a la recarga y sale una sola vez', async () => {
    let red = false
    const { b, llamadas } = falso({ rpc: () => (red ? new Promise((r) => setTimeout(r, 5)) : sinRed()) })
    const una = new Almacen(b, cuenta), otra = new Almacen(b, cuenta)
    una.marcarAsistencia('2026-12-21', 'gimnasio', null)
    otra.marcarAsistencia('2026-12-22', 'gimnasio', null)
    una.marcarAsistencia('2026-12-23', 'casa', null)
    await Promise.all([una.sincronizar(), otra.sincronizar()])
    expect(pendientesDe('marina')).toBe(3)
    una.desconectar(); otra.desconectar()
    const a1 = new Almacen(b, cuenta), a2 = new Almacen(b, cuenta)
    expect(a1.leer().pendientes.map((p) => p.op.tipo === 'asistencia' && p.op.visita.fecha)).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
    red = true
    llamadas.length = 0
    await Promise.all([a1.sincronizar(), a2.sincronizar()])
    expect(llamadas.map((l) => l.a['p_fecha'])).toEqual(['2026-12-21', '2026-12-22', '2026-12-23'])
    expect(pendientesDe('marina')).toBe(0)
  })
  it('una pestaña ve lo que registra la otra, y quitar lo suyo no borra lo ajeno', async () => {
    const { b } = falso({ rpc: sinRed })
    const una = new Almacen(b, cuenta), otra = new Almacen(b, cuenta)
    una.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await una.sincronizar()
    oyentes[1]!({ key: [...caja.keys()].find((k) => k.includes(':cola:'))! })
    await vi.waitFor(() => expect(otra.leer().datos.visitas).toHaveLength(1))
    otra.marcarAsistencia('2026-12-22', 'gimnasio', null)
    await otra.sincronizar()
    una.descartarFallidas()
    expect(pendientesDe('marina')).toBe(2)
  })
  it('si la pestaña que tenía el turno se queda congelada, la otra sigue', async () => {
    let soltar = () => {}
    const congelada = conTurno('u9', () => new Promise<void>((r) => { soltar = r }))
    await new Promise((r) => setTimeout(r, 5))
    const hecho = vi.fn(() => Promise.resolve())
    await conTurno('u9', hecho, 20)
    expect(hecho).toHaveBeenCalledOnce()
    soltar()
    await congelada
  })
  it('sin espacio en el móvil avisa y no pierde lo registrado mientras la app siga abierta', async () => {
    let red = false
    const { b, llamadas } = falso({ rpc: () => (red ? Promise.resolve() : sinRed()) })
    const a = new Almacen(b, cuenta)
    lleno = true
    a.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await a.sincronizar()
    expect(a.leer().avisos.some((x) => /no deja guardar/.test(x.texto))).toBe(true)
    red = true; llamadas.length = 0
    await a.sincronizar()
    expect([llamadas.length, a.leer().pendientes.length]).toEqual([1, 0])
  })
})
