// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Backend, Fila, Peticion, Persona } from '../../src/datos/backend.ts'
import { Banco } from '../datos/base.ts'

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
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T10:00:00Z') })
const { Almacen } = await import('../../src/datos/almacen.ts')
const { pendientesDe, conTurno } = await import('../../src/datos/cola.ts')
const { ErrorFit } = await import('../../src/datos/backend.ts')

const cuenta = { id: 'marina' as const, nombre: 'Marina' }
function falso(x: { leer?: (t: string) => Promise<Fila[]>; rpc?: () => Promise<unknown> } = {}) {
  const llamadas: { f: string; a: Fila }[] = []
  const lecturas: string[] = []
  const b = {
    pedir: async (p: Peticion) => {
      if (p.tipo === 'leer') { lecturas.push(...p.tablas); return { r: null, tablas: Object.fromEntries(await Promise.all(p.tablas.map(async (t) => [t, (await x.leer?.(t)) ?? []] as const))) } }
      if (p.tipo === 'rpc') { llamadas.push({ f: p.nombre, a: p.args }); await x.rpc?.() }
      return { r: 1, tablas: {} }
    },
  } as unknown as Backend
  return { b, llamadas, lecturas }
}
beforeEach(() => { caja.clear(); oyentes.length = 0; lleno = false })

describe('cola sin conexión', () => {
  it('lo registrado mientras se envía sale en la misma tanda', async () => {
    const sueltas: (() => void)[] = []
    const { b, llamadas } = falso({ rpc: () => new Promise((r) => { sueltas.push(() => r(null)) }) })
    const a = new Almacen(b, cuenta)
    a.marcarAsistencia('2026-12-21', 'gimnasio', null)
    await vi.waitFor(() => expect(llamadas).toHaveLength(1))
    a.marcarAsistencia('2026-12-22', 'gimnasio', null)
    expect(a.leer().datos.visitas).toHaveLength(2)
    sueltas[0]!()
    await vi.waitFor(() => expect(llamadas).toHaveLength(2))
    sueltas[1]!()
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

describe('cambios al momento', () => {
  /** La hoja, con las reglas de verdad y contestando solo cuando la prueba quiere. */
  function hoja(persona: Persona, banco = new Banco('memoria')) {
    banco.fecha('2026-12-23T10:00:00Z')
    const enviadas: Peticion[] = []
    const x = { abierta: true, cortada: false, seguir: [] as (() => void)[] }
    const b = {
      pedir: async (p: Peticion) => {
        if (p.tipo !== 'leer') enviadas.push(p)
        const r = x.cortada && p.tipo !== 'leer' ? null : banco.pedir(persona, p)
        if (!x.abierta) await new Promise<void>((s) => x.seguir.push(s))
        if (x.cortada) throw new ErrorFit('red', 'sin red')
        return r!
      },
    } as unknown as Backend
    return { banco, b, enviadas, x, soltar: () => { x.abierta = true; x.seguir.splice(0).forEach((f) => f()) } }
  }
  const articulo = { semana: '2026-12-21', articulo: null, ingrediente: 'tomate', seccion: 'verdura', cubierta: 5 }

  it('se ve antes de que la hoja conteste, y lo repetido viaja una vez', async () => {
    const h = hoja('marina')
    h.x.abierta = false
    const a = new Almacen(h.b, cuenta)
    expect(await a.marcarCompra({ ...articulo, estado: 'carro' })).toBe(true)
    expect(a.leer().datos.articulos.map((y) => y.estado)).toEqual(['carro'])
    for (const estado of ['pendiente', 'tenemos'] as const) await a.marcarCompra({ ...articulo, articulo: a.leer().datos.articulos[0]!, estado })
    expect(a.leer().datos.articulos.map((y) => y.estado)).toEqual(['tenemos'])
    expect(a.leer().pendientes).toHaveLength(2)
    h.soltar()
    await a.sincronizar()
    expect([h.enviadas.length, a.leer().pendientes.length]).toEqual([2, 0])
    expect(h.banco.leer('jaime', 'compra_articulos').map((y) => y['estado'])).toEqual(['tenemos'])
  })
  it('las reglas se comprueban sin esperar, y lo que no vale no se envía', async () => {
    const h = hoja('marina')
    const a = new Almacen(h.b, cuenta)
    expect(await a.hacer((b) => b.guardar('medidas', { id: 'm', fecha: '2026-12-21', tipo: 'peso', valor: -3 }))).toBe(false)
    expect([h.enviadas.length, a.leer().avisos.at(-1)?.tipo]).toEqual([0, 'error'])
  })
  it('una lectura lenta no pisa lo que se guardó mientras tanto', async () => {
    const h = hoja('marina')
    const a = new Almacen(h.b, cuenta)
    h.x.abierta = false
    const lectura = a.cargar()
    await vi.waitFor(() => expect(h.x.seguir).toHaveLength(1))
    h.x.abierta = true
    await a.marcarCompra({ ...articulo, estado: 'carro' })
    await a.sincronizar()
    h.soltar()
    await lectura
    expect(a.leer().datos.articulos.map((y) => y.estado)).toEqual(['carro'])
  })
  it('si la otra persona cambió el mismo plato antes, gana lo suyo y se avisa', async () => {
    const h = hoja('marina')
    const menu = (rev: number | null, raciones: number) => ({ p_operacion: `op-${raciones}`, p_cambios: { preparaciones: [{ id: 'p', fecha: '2026-12-24', tipo: 'cena', receta: 'x', raciones, rev }] }, p_propuesta: null })
    h.banco.rpc('jaime', 'aplicar_menu', menu(null, 2))
    const a = new Almacen(h.b, cuenta)
    await a.cargar()
    h.banco.rpc('jaime', 'aplicar_menu', menu(1, 3))
    expect(await a.hacer((b) => b.rpc('aplicar_menu', menu(1, 4)))).toBe(true)
    expect(a.leer().datos.menu.preparaciones[0]!.raciones).toBe(4)
    await a.sincronizar()
    expect([a.leer().datos.menu.preparaciones[0]!.raciones, a.leer().pendientes.length]).toEqual([3, 0])
    expect(a.leer().avisos.some((y) => /ha cambiado mientras/.test(y.texto))).toBe(true)
  })
  it('un intercambio que llegó sin que lo supiéramos no se deshace al reintentar', async () => {
    const h = hoja('marina')
    const sesion = (id: string, orden: number, fecha: string) => ({ id, semana: '2026-12-21', orden, fecha, tipo: 'fuerza', contenido: { id } })
    h.banco.rpc('marina', 'confirmar_plan', { p_solicitud: 's', p_desde: '2026-12-23', p_respuestas: {}, p_semanas: [], p_escribir: [sesion('a', 1, '2026-12-24'), sesion('b', 2, '2026-12-26')], p_quitar: [], p_cocina: null, p_propuesta: null })
    const a = new Almacen(h.b, cuenta)
    await a.cargar()
    const fechas = () => Object.fromEntries(a.leer().datos.sesiones.map((y) => [y.id, y.fecha]))
    const pedir = h.b.pedir.bind(h.b)
    let perdida = true
    h.b.pedir = async (p) => { const r = await pedir(p); if (p.tipo === 'rpc' && perdida) { perdida = false; throw new ErrorFit('red', 'sin respuesta') } return r }
    await a.hacer((b) => b.rpc('intercambiar_sesiones', { p_a: 'a', p_b: 'b' }))
    expect(fechas()).toEqual({ a: '2026-12-26', b: '2026-12-24' })
    await a.sincronizar()
    await a.cargar()
    expect(fechas()).toEqual({ a: '2026-12-26', b: '2026-12-24' })
    await a.sincronizar()
    expect([fechas(), a.leer().pendientes.length]).toEqual([{ a: '2026-12-26', b: '2026-12-24' }, 0])
    expect(h.banco.leer('marina', 'sesiones').find((y) => y['id'] === 'a')!['fecha']).toBe('2026-12-26')
  })
  it('borrar datos espera a la hoja: sin conexión no se da por hecho', async () => {
    const h = hoja('marina')
    const a = new Almacen(h.b, cuenta)
    await a.hacer((b) => b.guardar('medidas', { id: 'm', fecha: '2026-12-21', tipo: 'peso', valor: 60 }))
    await a.sincronizar()
    h.x.cortada = true
    expect(await a.hacerEnLaHoja((b) => b.rpc('borrar_mis_datos', { p_ambito: 'medidas' }), 'Datos borrados.')).toBe(false)
    expect(a.leer().datos.medidas).toHaveLength(1)
    h.x.cortada = false
    expect(await a.hacerEnLaHoja((b) => b.rpc('borrar_mis_datos', { p_ambito: 'medidas' }), 'Datos borrados.')).toBe(true)
    expect([a.leer().datos.medidas.length, h.banco.leer('marina', 'medidas').length]).toEqual([0, 0])
  })
})
