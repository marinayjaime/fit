// @vitest-environment node
import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { servidor } from '../../scripts/generar-servidor.ts'
import { Banco, id, JAIME, MARINA } from './base.ts'

it('google-apps-script.gs está al día (npm run servidor)', async () => {
  expect(readFileSync(new URL('../../google-apps-script.gs', import.meta.url), 'utf8')).toBe(await servidor())
})

describe('hoja de cálculo', () => {
  let b: Banco
  const medida = (n: number, valor = 70, fecha = `2026-12-${20 + n}`) => b.guardar(MARINA, 'medidas', { id: id(n), fecha, tipo: 'peso', valor })
  const nota = (t: string) => b.guardar(MARINA, 'revisiones', { semana: '2026-12-21', energia: null, dificultad: null, nota: t })
  const articulo = (n: number) => b.guardar(MARINA, 'compra_articulos', { id: id(n), semana: '2026-12-21', origen: 'manual', nombre: `Artículo ${n}` })
  const pedir = (cuerpo: string) => JSON.parse(b.google!.post(cuerpo)) as { ok: boolean; reintentar?: boolean; error?: string }
  beforeEach(() => { b = new Banco('hoja de Google'); b.fecha('2026-12-30T10:00:00Z') })

  it.each(['', '=SUMA(A1:A9)', '+34', '-5', "'comilla", '007', '1e5', '21/12/2026', 'true', 'null', ' con espacios ', '«Bien», con ñ\ny dos líneas', '{"a":1}', '2026-12-21'])('devuelve igual el texto %j', (t) => {
    nota(t)
    expect(b.leer(MARINA, 'revisiones')[0]!['nota']).toBe(t)
  })
  it('una pestaña por tabla, con títulos y datos legibles', () => {
    medida(1, 70.5)
    expect(b.google!.hojas.get('medidas')!.celdas.slice(0, 2).map((f) => f.slice(0, 5))).toEqual([['id', 'persona', 'fecha', 'tipo', 'valor'], [id(1), 'marina', '2026-12-21', 'peso', '70.5']])
  })
  it('crece más allá de las filas iniciales y solo reescribe lo que cambia', () => {
    for (let n = 1; n <= 40; n++) articulo(n)
    expect(b.leer(JAIME, 'compra_articulos')).toHaveLength(40)
    const antes = b.google!.escrituras
    b.actualizar(JAIME, 'compra_articulos', { estado: 'carro' }, { id: id(7) })
    b.guardar(JAIME, 'compra_articulos', { id: id(7), estado: 'carro' })
    expect(b.google!.escrituras - antes, 'repetir lo mismo no escribe').toBe(1)
  })
  it('quitar filas no deja huecos ni restos, y lo siguiente va detrás', () => {
    for (let n = 1; n <= 4; n++) medida(n)
    b.borrar(MARINA, 'medidas', { id: id(2) })
    medida(5)
    expect(b.google!.hojas.get('medidas')!.celdas.map((f) => f[0]).filter(Boolean)).toEqual(['id', id(1), id(3), id(4), id(5)])
  })
  it('respeta filas en blanco y columnas añadidas a la derecha', () => {
    medida(1); medida(2)
    const h = b.google!.hojas.get('medidas')!
    h.insertColumnsAfter(5, 1)
    h.celdas[2]![5] = 'apunte propio'
    h.insertRowsAfter(2, 1)
    b.guardar(MARINA, 'medidas', { id: id(2), fecha: '2026-12-22', tipo: 'peso', valor: 71 })
    medida(3)
    expect(h.celdas.slice(0, 5).map((f) => [f[0], f[4], f[5] ?? ''])).toEqual([['id', 'valor', ''], [id(1), '70', ''], ['', '', ''], [id(2), '71', 'apunte propio'], [id(3), '70', '']])
  })
  it('una pestaña cambiada a mano se detecta y no se sobrescribe', () => {
    medida(1)
    const h = b.google!.hojas.get('medidas')!
    h.celdas[1]![4] = '{roto'
    expect(() => medida(2)).toThrow(/FIT_HOJA: no se entiende la fila 2 de la pestaña «medidas»/)
    h.celdas[0]![0] = 'otra cosa'
    expect(() => medida(2)).toThrow(/FIT_HOJA/)
    expect(h.celdas[2]![0]).toBe('')
  })
  it('ocupada o con un fallo de Google pide reintentar, y al reintentar no duplica', () => {
    const cuerpo = JSON.stringify({ persona: MARINA, peticion: { tipo: 'rpc', nombre: 'marcar_asistencia', args: { p_visita: id(1), p_fecha: '2026-12-22', p_lugar: 'gimnasio', p_sesion: null, p_extra: false } } })
    b.google!.ocupado = true
    expect(pedir(cuerpo)).toMatchObject({ ok: false, reintentar: true })
    b.google!.ocupado = false
    b.google!.romper = () => true
    expect(pedir(cuerpo)).toMatchObject({ ok: false, reintentar: true })
    b.google!.romper = () => false
    for (let i = 0; i < 2; i++) expect(pedir(cuerpo).ok).toBe(true)
    expect(b.leer(MARINA, 'visitas')).toHaveLength(1)
  })
  it('si se corta a medias, el menú no queda dado por aplicado', () => {
    const cuerpo = JSON.stringify({ persona: MARINA, peticion: { tipo: 'rpc', nombre: 'aplicar_menu', args: { p_operacion: id(1), p_cambios: { comidas: [{ id: id(2), fecha: '2026-12-22', tipo: 'cena', rev: null }] }, p_propuesta: null } } })
    b.google!.romper = (h) => h === 'menu_comidas'
    expect(pedir(cuerpo)).toMatchObject({ ok: false, reintentar: true })
    b.google!.romper = () => false
    expect(pedir(cuerpo).ok).toBe(true)
    expect(b.leer(JAIME, 'menu_comidas')).toHaveLength(1)
  })
  it('abre la hoja por su identificador y, si falta o no es ese, lo explica sin guardar nada', () => {
    const cuerpo = JSON.stringify({ persona: MARINA, peticion: { tipo: 'leer', tablas: ['visitas'] } })
    expect(pedir(cuerpo).ok).toBe(true)
    for (const HOJA_ID of ['', 'corto', 'https://docs.google.com/spreadsheets/d/x/edit']) {
      b.google!.propiedades = { HOJA_ID }
      expect(JSON.parse(b.google!.get())).toMatchObject({ ok: false, error: expect.stringContaining('falta HOJA_ID') as string })
      expect(pedir(cuerpo)).toMatchObject({ ok: false, reintentar: false, error: expect.stringContaining('falta HOJA_ID') as string })
    }
    b.google!.propiedades = { HOJA_ID: 'otra-hoja-que-no-existe-o-sin-permiso' }
    expect(JSON.parse(b.google!.get())).toMatchObject({ ok: false, error: expect.stringContaining('no se puede abrir la hoja') as string })
    // No se pierde lo pendiente: se reintenta cuando la hoja vuelva a estar accesible.
    expect(pedir(cuerpo)).toMatchObject({ ok: false, reintentar: true })
  })
  it('la fecha de prueba solo actúa si está puesta, y se ve al abrir la dirección', () => {
    b.fecha('2026-12-16T10:00:00Z')
    const marcar = () => b.rpc(MARINA, 'marcar_asistencia', { p_visita: id(1), p_fecha: '2026-12-22', p_lugar: 'gimnasio', p_sesion: null, p_extra: false })
    expect(marcar).toThrow(/FIT_FUTURO/)
    b.google!.propiedades = { ...b.google!.propiedades, FECHA_DE_PRUEBA: '2026-12-22' }
    marcar()
    expect(b.leer(MARINA, 'visitas')).toHaveLength(1)
    expect(JSON.parse(b.google!.get())).toEqual({ ok: true, app: 'FIT', fechaDePrueba: '2026-12-22' })
  })
  it('una petición mal formada no se reintenta, y abrir la dirección no enseña datos', () => {
    for (const x of ['', 'hola', '{}']) expect(pedir(x)).toMatchObject({ ok: false, reintentar: false })
    medida(1)
    expect(JSON.parse(b.google!.get())).toEqual({ ok: true, app: 'FIT' })
  })
})
