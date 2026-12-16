// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Backend, traducirError, type Fila, type Peticion, type Respuesta } from '../../src/datos/backend.ts'
vi.stubGlobal('__FIT_DEMO__', false)
const { BackendGoogle } = await import('../../src/datos/google.ts')

class Falso extends Backend {
  peticiones: Peticion[] = []
  responder: (p: Peticion) => Promise<Respuesta> = (p) => Promise.resolve({ r: 1, tablas: Object.fromEntries((p.tipo === 'leer' ? p.tablas : []).map((t) => [t, [{ t }]])) })
  protected pedir(p: Peticion): Promise<Respuesta> { this.peticiones.push(p); return this.responder(p) }
}

describe('lecturas y cambios', () => {
  it('todo lo que se pide a la vez va en una petición', async () => {
    const b = new Falso()
    const xs = await Promise.all(['visitas', 'sesiones', 'visitas'].map((t) => b.seleccionar(t)))
    expect([b.peticiones, xs[1]]).toEqual([[{ tipo: 'leer', tablas: ['visitas', 'sesiones'] }], [{ t: 'sesiones' }]])
  })
  it('lo que devuelve un cambio ahorra la relectura, una sola vez', async () => {
    const b = new Falso()
    const filas: Fila[] = [{ id: 'a' }]
    b.responder = () => Promise.resolve({ r: 1, tablas: { medidas: filas } })
    await b.guardar('medidas', { id: 'a' })
    expect([await b.seleccionar('medidas'), b.peticiones.length]).toEqual([filas, 1])
    await b.seleccionar('medidas')
    expect(b.peticiones).toHaveLength(2)
  })
  it('una lectura lenta no pisa lo que se guardó mientras tanto', async () => {
    const b = new Falso()
    let soltar = () => {}
    b.responder = () => new Promise((r) => { soltar = () => r({ r: null, tablas: { visitas: [{ v: 'antigua' }] } }) })
    const lectura = b.seleccionar('visitas')
    await vi.waitFor(() => expect(b.peticiones).toHaveLength(1))
    b.responder = () => Promise.resolve({ r: 1, tablas: { visitas: [{ v: 'nueva' }] } })
    await b.borrar('visitas', { id: 'x' })
    soltar()
    expect(await lectura).toEqual([{ v: 'nueva' }])
  })
})

describe('conexión con el script de Google', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal('__FIT_DEMO__', false) })
  const con = (respuesta: () => Promise<Response>) => { const f = vi.fn<typeof fetch>(respuesta); vi.stubGlobal('fetch', f); return { f, b: new BackendGoogle('https://script.google.com/macros/s/x/exec', 'marina') } }
  const codigo = async (cuerpo: string) => traducirError(await con(() => Promise.resolve(new Response(cuerpo))).b.rpc('x', {}).catch((e: unknown) => e))
  it('envía la persona y la petición como texto, para que el navegador no pida permiso previo', async () => {
    const { f, b } = con(() => Promise.resolve(new Response('{"ok":true,"r":3,"tablas":{}}')))
    expect(await b.actualizar('entrenos', { contenido: {} }, { id: 'a' })).toBe(3)
    const x = f.mock.calls[0]![1]!
    expect(x).toMatchObject({ method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
    expect(JSON.parse(x.body as string)).toEqual({ persona: 'marina', peticion: { tipo: 'actualizar', tabla: 'entrenos', cambios: { contenido: {} }, filtros: { id: 'a' } } })
  })
  it('distingue lo que se reintenta de lo que no', async () => {
    expect(await codigo('<html>Error de Google</html>')).toMatchObject({ codigo: 'red' })
    expect(await codigo('{"ok":false,"reintentar":true,"error":"ocupado"}')).toMatchObject({ codigo: 'red' })
    expect(await codigo('{"ok":false,"error":"FIT_OCUPADO: ese día ya tiene una sesión"}')).toMatchObject({ codigo: 'regla', message: 'Ese día ya tiene una sesión.' })
    expect(await codigo('{"ok":false,"error":"FIT_CONFLICTO: el menú ha cambiado"}')).toMatchObject({ codigo: 'conflicto' })
    expect(await codigo('{"ok":false,"error":"x is not a function"}')).toMatchObject({ codigo: 'otro' })
  })
})
