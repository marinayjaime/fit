// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cambiosCon, traducirError } from '../../src/datos/backend.ts'
vi.stubGlobal('__FIT_DEMO__', false)
const { BackendGoogle } = await import('../../src/datos/google.ts')

describe('conexión con el script de Google', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.stubGlobal('__FIT_DEMO__', false) })
  const con = (respuesta: () => Promise<Response>) => { const f = vi.fn<typeof fetch>(respuesta); vi.stubGlobal('fetch', f); return { f, b: new BackendGoogle('https://script.google.com/macros/s/x/exec', 'marina') } }
  const codigo = async (cuerpo: string) => traducirError(await con(() => Promise.resolve(new Response(cuerpo))).b.pedir({ tipo: 'rpc', nombre: 'x', args: {} }).catch((e: unknown) => e))
  it('envía la persona y la petición como texto, para que el navegador no pida permiso previo', async () => {
    const { f, b } = con(() => Promise.resolve(new Response('{"ok":true,"r":3,"tablas":{}}')))
    expect(await cambiosCon((p) => b.pedir(p)).actualizar('entrenos', { contenido: {} }, { id: 'a' })).toMatchObject({ r: 3 })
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
