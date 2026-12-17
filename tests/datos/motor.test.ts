// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import type { Fila, Persona } from '../../src/datos/motor.ts'
import { Banco, id, JAIME, LUGARES, MARINA, sesion } from './base.ts'

const AHORA = '2026-12-22T10:00:00.000Z'
describe.each(LUGARES)('plan, calendario y asistencia (%s)', (lugar) => {
  let b: Banco
  const confirmar = (p: Persona, solicitud: number, escribir: Fila[], objetivo: number, quitar: string[] = []) => b.rpc(p, 'confirmar_plan', {
    p_solicitud: id(solicitud), p_desde: '2026-12-21', p_respuestas: { x: solicitud }, p_semanas: [{ semana: '2026-12-21', modo: 'habitual', objetivo }], p_escribir: escribir, p_quitar: quitar,
    p_cocina: { minutos: 30, presupuesto: { estado: 'por-decidir' }, modalidad: 'mixto', evitar: null }, p_propuesta: { id: id(solicitud + 500), desde: '2026-12-21' },
  }) as { plan: string; repetida: boolean }
  const sesiones = (p: Persona = MARINA) => b.leer(p, 'sesiones').sort((x, y) => String(x['fecha']).localeCompare(String(y['fecha'])))
  const fechas = (p: Persona = MARINA) => sesiones(p).map((s) => s['fecha'])
  const visitas = (p: Persona = MARINA) => b.leer(p, 'visitas')
  const marcar = (n: number, s: number | null = null, x: { fecha?: string; lugar?: string; extra?: boolean; p?: Persona } = {}) =>
    b.rpc(x.p ?? MARINA, 'marcar_asistencia', { p_visita: id(n), p_fecha: x.fecha ?? '2026-12-22', p_lugar: x.lugar ?? 'gimnasio', p_sesion: s === null ? null : id(s), p_extra: x.extra ?? false })
  const corregir = (n: number, fecha: string, casa: string, s: number | null, extra = false, p: Persona = MARINA) => b.rpc(p, 'corregir_visita', { p_visita: id(n), p_fecha: fecha, p_lugar: casa, p_sesion: s === null ? null : id(s), p_extra: extra })
  const iniciar = (n: number, s: number | null) => b.rpc(MARINA, 'iniciar_entreno', { p_id: id(n), p_sesion: s === null ? null : id(s), p_fecha: '2026-12-22', p_version: 'corta', p_lugar: 'gimnasio', p_contenido: {}, p_iniciado: AHORA })
  const finalizar = (n: number, v: number, p: Persona = MARINA) => b.rpc(p, 'finalizar_entreno', { p_id: id(n), p_visita: id(v), p_terminado: AHORA })
  const mover = (s: number, fecha: string, p: Persona = MARINA) => b.rpc(p, 'mover_sesion', { p_sesion: id(s), p_fecha: fecha })
  const intercambiar = () => b.rpc(MARINA, 'intercambiar_sesiones', { p_a: id(1), p_b: id(2) })
  const serie = (cantidad: number, en = AHORA, x: Fila = {}) => ({ id: id(80), entreno_id: id(50), clave: 'r', ejercicio_id: 'prensa-piernas', numero: 1, cantidad, carga_kg: 22.5, modo_carga: 'total', por_lado: false, esfuerzo: null, hecha: true, editado_en: en, ...x })

  beforeEach(() => {
    b = new Banco(lugar)
    b.fecha('2026-12-16T10:00:00Z')
    confirmar(MARINA, 100, [sesion(1, '2026-12-22', 1), sesion(2, '2026-12-26', 2)], 2)
    b.fecha('2026-12-22T10:00:00Z')
  })

  it('reenviar la confirmación devuelve lo mismo y no duplica', () => {
    expect(confirmar(MARINA, 100, [sesion(1, '2026-12-22', 1), sesion(2, '2026-12-26', 2)], 2).repetida).toBe(true)
    expect([sesiones(), b.leer(MARINA, 'planes'), b.leer(MARINA, 'propuestas_menu')].map((x) => x.length)).toEqual([2, 1, 1])
    expect(b.leer(MARINA, 'cuestionarios')[0]).toMatchObject({ confirmadas: { x: 100 }, borrador: null })
  })
  it('hay un único plan activo por fecha y el otro perfil no cambia', () => {
    confirmar(JAIME, 101, [sesion(11, '2026-12-23', 1)], 1)
    confirmar(MARINA, 102, [sesion(2, '2026-12-25', 2)], 2)
    expect(b.leer(MARINA, 'planes').filter((p) => p['sustituido_en'] === null)).toHaveLength(1)
    expect([fechas(), fechas(JAIME)]).toEqual([['2026-12-22', '2026-12-25'], ['2026-12-23']])
  })
  it('no sobrescribe una sesión empezada, hecha o movida', () => {
    iniciar(50, 1)
    expect(() => confirmar(MARINA, 103, [sesion(1, '2026-12-24', 1)], 2)).toThrow(/FIT_CONFLICTO/)
    expect(() => confirmar(MARINA, 104, [], 2, [id(1)])).toThrow(/FIT_CONFLICTO/)
    mover(2, '2026-12-27')
    expect(() => confirmar(MARINA, 105, [], 2, [id(2)])).toThrow(/FIT_CONFLICTO/)
    expect(fechas()).toEqual(['2026-12-22', '2026-12-27'])
  })
  it('rechaza dos sesiones el mismo día y no guarda nada a medias', () => {
    expect(() => confirmar(MARINA, 106, [sesion(3, '2026-12-26', 3)], 3)).toThrow(/FIT_CONFLICTO/)
    expect([b.leer(MARINA, 'planes').length, b.leer(MARINA, 'semanas_entreno')[0]!['objetivo']]).toEqual([1, 2])
  })
  it('mueve dentro de la semana y avisa si el día está ocupado', () => {
    expect(() => mover(1, '2026-12-26')).toThrow(/FIT_OCUPADO/)
    for (const f of ['2026-12-28', '2026-12-21', 'mañana']) expect(() => mover(1, f)).toThrow(/FIT_FECHA/)
    expect(() => mover(1, '2026-12-23', JAIME), 'cada perfil, lo suyo').toThrow(/FIT_NO_EXISTE/)
    mover(1, '2026-12-23')
    expect(fechas()).toEqual(['2026-12-23', '2026-12-26'])
  })
  it('intercambia dos fechas ocupadas', () => {
    intercambiar()
    expect(sesiones().map((s) => s['id'])).toEqual([id(2), id(1)])
    marcar(60, 2)
    expect(intercambiar).toThrow(/FIT_EMPEZADA/)
  })
  it('una semana complicada quita lo pendiente, baja el objetivo y se puede deshacer', () => {
    const semana = (modo: string, objetivo: number, escribir: Fila[], quitar: string[]) => b.rpc(MARINA, 'aplicar_semana', { p_semanas: [{ semana: '2026-12-21', modo, objetivo }], p_escribir: escribir, p_quitar: quitar })
    semana('complicada', 1, [], [id(2)])
    expect([fechas(), b.leer(MARINA, 'semanas_entreno')]).toEqual([['2026-12-22'], [{ persona: MARINA, semana: '2026-12-21', modo: 'complicada', objetivo: 1, manual: true }]])
    semana('habitual', 2, [sesion(2, '2026-12-26', 2)], [])
    expect([fechas().length, b.leer(MARINA, 'semanas_entreno')[0]!['manual']]).toEqual([2, false])
  })
  it('omitir una sesión y recuperarla al marcarla', () => {
    b.rpc(MARINA, 'omitir_sesion', { p_sesion: id(1), p_omitir: true })
    expect(sesiones()[0]!['estado']).toBe('omitida')
    marcar(60, 1)
    expect(sesiones()[0]!['estado']).toBe('planificada')
    expect(() => b.rpc(MARINA, 'omitir_sesion', { p_sesion: id(1), p_omitir: true })).toThrow(/FIT_EMPEZADA/)
  })
  it('marca asistencia sin series, una vez por sesión', () => {
    for (const n of [60, 61, 62]) marcar(n, 1)
    expect(visitas()).toHaveLength(1)
  })
  it('rechaza fechas futuras, anteriores al inicio o imposibles', () => {
    expect(() => marcar(60, null, { fecha: '2026-12-23' })).toThrow(/FIT_FUTURO/)
    expect(() => marcar(60, null, { fecha: '2026-12-20' })).toThrow(/FIT_ANTES_INICIO/)
    expect(() => marcar(60, null, { fecha: '2026-02-30' })).toThrow(/FIT_VALOR/)
  })
  it('usa la medianoche de Madrid, no la de UTC', () => {
    b.fecha('2026-12-22T23:30:00Z')
    marcar(60, null, { fecha: '2026-12-23' })
    expect(visitas()).toHaveLength(1)
  })
  it('una visita libre de ayer cuenta y se puede vincular después', () => {
    marcar(60, null, { fecha: '2026-12-21', lugar: 'casa' })
    marcar(61, 1, { fecha: '2026-12-21', lugar: 'casa' })
    expect(visitas()).toEqual([{ id: id(60), persona: MARINA, fecha: '2026-12-21', lugar: 'casa', sesion_id: id(1), extra: false }])
  })
  it('finalizar tras el check-in, o dos veces, no duplica el historial', () => {
    marcar(60, 1)
    for (const n of [50, 51]) iniciar(n, 1)
    for (const n of [70, 71]) finalizar(50, n)
    expect([b.leer(MARINA, 'entrenos').length, visitas().length]).toEqual([1, 1])
    expect(() => finalizar(50, 72, JAIME)).toThrow(/FIT_NO_EXISTE/)
  })
  it('una segunda visita real del día se añade de forma expresa y reintentarla no la duplica', () => {
    marcar(60); marcar(61)
    expect(visitas()).toHaveLength(1)
    for (let i = 0; i < 3; i++) marcar(62, null, { extra: true })
    marcar(60)
    expect(visitas().map((v) => v['extra'])).toEqual([false, true])
  })
  it('casa y gimnasio el mismo día no se pisan', () => {
    marcar(60, null, { lugar: 'casa' }); marcar(61)
    expect(visitas().map((v) => v['lugar'])).toEqual(['casa', 'gimnasio'])
  })
  it('completar dos sesiones el mismo día no se bloquea ni suma otra visita', () => {
    for (const [n, s] of [[50, 1], [51, 2]] as const) { iniciar(n, s); finalizar(n, n + 20); finalizar(n, n + 25) }
    expect(visitas().map((v) => [v['sesion_id'], v['extra']])).toEqual([[id(1), false], [id(2), false]])
    corregir(71, '2026-12-22', 'gimnasio', 2, true)
    expect(visitas().filter((v) => v['extra'])).toHaveLength(1)
  })
  it('corregir una visita no puede dejar dos iguales sin decir que son distintas', () => {
    marcar(60, null, { fecha: '2026-12-21' }); marcar(61)
    expect(() => corregir(61, '2026-12-21', 'gimnasio', null)).toThrow(/FIT_OCUPADO/)
    corregir(61, '2026-12-21', 'gimnasio', null, true)
    expect(visitas()).toHaveLength(2)
  })
  it('desmarcar la visita conserva las series; borrar el entrenamiento, no', () => {
    iniciar(50, 1)
    b.guardar(MARINA, 'series', serie(10))
    finalizar(50, 70)
    b.borrar(MARINA, 'visitas', { id: id(70) })
    expect(b.leer(MARINA, 'series')).toEqual([serie(10, AHORA, { persona: MARINA })])
    b.rpc(MARINA, 'borrar_entreno', { p_id: id(50), p_con_visita: true })
    expect([b.leer(MARINA, 'series').length, sesiones().length]).toEqual([0, 2])
    expect(() => b.guardar(MARINA, 'series', serie(10))).toThrow(/FIT_NO_EXISTE/)
  })
  it('corregir la visita mueve también su entrenamiento', () => {
    iniciar(50, 1); finalizar(50, 70)
    corregir(70, '2026-12-21', 'casa', 1)
    expect(b.leer(MARINA, 'entrenos')[0]).toMatchObject({ fecha: '2026-12-21', lugar: 'casa' })
    expect(() => corregir(70, '2026-12-24', 'casa', 1)).toThrow(/FIT_FUTURO/)
    expect(() => corregir(70, '2026-12-21', 'casa', null, false, JAIME)).toThrow(/FIT_NO_EXISTE/)
  })
  it('entre dos móviles gana la edición más reciente de una serie', () => {
    iniciar(50, 1)
    for (const [n, minuto] of [[10, '00'], [12, '05'], [8, '01']] as const) b.guardar(MARINA, 'series', serie(n, `2026-12-22T10:${minuto}:00.000Z`))
    expect(b.leer(MARINA, 'series').map((s) => s['cantidad'])).toEqual([12])
    expect(() => b.guardar(MARINA, 'series', serie(-1, '2026-12-22T11:00:00.000Z'))).toThrow(/FIT_VALOR/)
  })
  it('mantener en la compra algo que el menú ya no pide no cambia su estado ni su cantidad, aunque se repita', () => {
    const fila = { id: id(50), semana: '2026-12-21', origen: 'menu', ingrediente_id: 'tortillas-maiz', seccion: 'legumbres-despensa', estado: 'carro', cubierta: 6 }
    b.guardar(MARINA, 'compra_articulos', fila)
    b.guardar(MARINA, 'compra_articulos', { id: id(51), semana: '2026-12-21', origen: 'manual', nombre: 'Tortillas', cantidad_texto: '2 ud' })
    const mantener = { id: id(50), semana: '2026-12-21', origen: 'manual', ingrediente_id: 'tortillas-maiz', nombre: 'Tortillas', cantidad_texto: '6 ud', seccion: 'legumbres-despensa' }
    for (const quien of [MARINA, JAIME] as const) b.guardar(quien, 'compra_articulos', mantener)
    expect(b.leer(JAIME, 'compra_articulos').map((a) => [a['id'], a['origen'], a['estado'], a['cubierta'], a['cantidad_texto']])).toEqual([[id(50), 'manual', 'carro', 6, '6 ud'], [id(51), 'manual', 'pendiente', null, '2 ud']])
  })
  it('borra solo mis datos y deja los de casa y los de la otra persona', () => {
    confirmar(JAIME, 101, [sesion(11, '2026-12-23', 1)], 1)
    b.guardar(MARINA, 'compra_articulos', { id: id(40), semana: '2026-12-21', origen: 'manual', nombre: 'Pan' })
    b.guardar(MARINA, 'medidas', { id: id(41), fecha: '2026-12-22', tipo: 'peso', valor: 70.5 })
    b.guardar(JAIME, 'medidas', { id: id(42), fecha: '2026-12-22', tipo: 'peso', valor: 80 })
    b.rpc(MARINA, 'borrar_mis_datos', { p_ambito: 'todo' })
    for (const t of ['sesiones', 'planes', 'cuestionarios', 'medidas', 'propuestas_menu']) expect([b.leer(MARINA, t).length, b.leer(JAIME, t).length], t).toEqual([0, 1])
    expect(b.leer(JAIME, 'compra_articulos')).toHaveLength(1)
  })
  it('lo personal solo sale en su perfil, aunque se pida a nombre de la otra persona', () => {
    b.guardar(MARINA, 'revisiones', { semana: '2026-12-21', energia: 3, dificultad: null, nota: 'mía', persona: JAIME })
    expect([b.leer(MARINA, 'revisiones').length, b.leer(JAIME, 'revisiones').length]).toEqual([1, 0])
    expect(b.leer(JAIME, 'cocina_preferencias'), 'los criterios de cocina sí se comparten').toHaveLength(1)
  })
  it('rechaza peticiones que no hace la app', () => {
    expect(() => b.borrar(MARINA, 'visitas', {})).toThrow(/FIT_PETICION/)
    expect(() => b.borrar(MARINA, 'menu_comidas', { id: 'x' })).toThrow(/FIT_PETICION/)
    expect(() => b.actualizar(MARINA, 'compra_articulos', { rev: 9 }, { id: 'x' })).toThrow(/FIT_PETICION/)
    expect(() => b.leer(MARINA, 'constructor')).toThrow(/FIT_PETICION/)
    expect(() => b.rpc(MARINA, 'toString', {})).toThrow(/FIT_PETICION/)
    expect(() => b.leer('otra' as Persona, 'visitas')).toThrow(/FIT_PERSONA/)
  })
})

describe.each(LUGARES)('menú y compra compartidos (%s)', (lugar) => {
  let b: Banco
  const aplicar = (p: Persona, op: number, cambios: Fila) => b.rpc(p, 'aplicar_menu', { p_operacion: id(op), p_cambios: cambios, p_propuesta: null }) as { repetida: boolean }
  const asig = (n: number, para: string, extra: Fila = {}) => ({ id: id(n), comida: id(1), para, come: 'casa', preparacion: id(2), raciones: 1, sustituciones: [], estado: 'confirmada', rev: null, ...extra })
  const lote = (extra: Fila = {}) => ({ id: id(2), fecha: '2026-12-22', tipo: 'comida', receta: 'lentejas', raciones: 2, rev: null, ...extra })
  const inicial = { preparaciones: [lote()], comidas: [{ id: id(1), fecha: '2026-12-22', tipo: 'comida', rev: null }], asignaciones: [asig(3, MARINA), asig(4, JAIME)] }
  const estados = () => Object.fromEntries(b.leer(MARINA, 'asignaciones').map((a) => [a['para'], a['estado']]))
  beforeEach(() => { b = new Banco(lugar); aplicar(MARINA, 1, inicial) })

  it('la ración que añade otra persona es provisional, aunque pida confirmarla', () => { expect(estados()).toEqual({ marina: 'confirmada', jaime: 'provisional' }) })
  it('reintentar la misma operación no duplica', () => {
    expect(aplicar(MARINA, 1, inicial).repetida).toBe(true)
    expect(b.leer(JAIME, 'asignaciones')).toHaveLength(2)
  })
  it('cambiar la receta pide revisión a quien ya había confirmado', () => {
    aplicar(JAIME, 2, { asignaciones: [asig(4, JAIME, { rev: 1 })] })
    expect(estados()).toEqual({ marina: 'confirmada', jaime: 'confirmada' })
    aplicar(JAIME, 3, { preparaciones: [lote({ receta: 'gazpacho', rev: 1 })] })
    expect(estados()).toEqual({ marina: 'revisar', jaime: 'confirmada' })
  })
  it('editar sobre una versión antigua da conflicto y no aplica nada', () => {
    aplicar(MARINA, 2, { preparaciones: [lote({ raciones: 3, rev: 1 })] })
    expect(() => aplicar(JAIME, 3, { preparaciones: [lote({ raciones: 4, rev: 1 })], quitarAsignaciones: [{ id: id(3), rev: 1 }] })).toThrow(/FIT_CONFLICTO/)
    expect([b.leer(MARINA, 'asignaciones').length, b.leer(MARINA, 'preparaciones')[0]!['raciones']]).toEqual([2, 3])
  })
  it('dos móviles no pueden crear a la vez la misma comida', () => {
    expect(() => aplicar(JAIME, 2, { comidas: [{ id: id(9), fecha: '2026-12-22', tipo: 'comida', rev: null }] })).toThrow(/FIT_CONFLICTO/)
  })
  it('quitar una ración o un lote exige la versión que se estaba viendo', () => {
    aplicar(JAIME, 2, { asignaciones: [asig(4, JAIME, { rev: 1, raciones: 2 })] })
    expect(() => aplicar(MARINA, 3, { quitarAsignaciones: [{ id: id(4), rev: 1 }] })).toThrow(/FIT_CONFLICTO/)
    aplicar(JAIME, 4, { preparaciones: [lote({ raciones: 3, rev: 1 })] })
    const sueltas = [asig(3, MARINA, { rev: 1, preparacion: null }), asig(4, JAIME, { rev: 2, preparacion: null })]
    expect(() => aplicar(MARINA, 5, { asignaciones: sueltas, quitarPreparaciones: [{ id: id(2), rev: 1 }] })).toThrow(/FIT_CONFLICTO/)
    aplicar(MARINA, 6, { asignaciones: sueltas, quitarPreparaciones: [{ id: id(2), rev: 2 }] })
    expect([b.leer(MARINA, 'preparaciones').length, b.leer(MARINA, 'asignaciones').map((a) => a['preparacion_id'])]).toEqual([0, [null, null]])
  })
  it('no se borra un lote del que otra persona se sirve, ni sin versión, ni se sirve de uno que no existe', () => {
    expect(() => aplicar(MARINA, 2, { asignaciones: [asig(3, MARINA, { rev: 1, preparacion: null })], quitarPreparaciones: [{ id: id(2), rev: 1 }] })).toThrow(/FIT_CONFLICTO/)
    for (const x of [{ id: id(2) }, { id: id(99), rev: 1 }]) expect(() => aplicar(MARINA, 3, { quitarPreparaciones: [x] })).toThrow(/FIT_CONFLICTO/)
    expect(() => aplicar(MARINA, 4, { asignaciones: [asig(3, MARINA, { rev: 1, preparacion: id(99) })] })).toThrow(/FIT_CONFLICTO/)
    expect(b.leer(MARINA, 'preparaciones')).toHaveLength(1)
  })
  it('editar dos artículos desde dos móviles conserva las dos ediciones', () => {
    for (const [n, nombre] of [[20, 'Pan'], [21, 'Leche']] as const) b.guardar(MARINA, 'compra_articulos', { id: id(n), semana: '2026-12-21', origen: 'manual', nombre })
    b.actualizar(MARINA, 'compra_articulos', { estado: 'carro' }, { id: id(20) })
    b.actualizar(JAIME, 'compra_articulos', { estado: 'tenemos' }, { id: id(21) })
    expect(b.leer(MARINA, 'compra_articulos').map((x) => [x['nombre'], x['estado']])).toEqual([['Pan', 'carro'], ['Leche', 'tenemos']])
  })
  it('favoritas, comidas de la lista y criterios de cocina se guardan para la casa', () => {
    for (const p of [MARINA, JAIME] as const) { b.guardar(p, 'recetas_favoritas', { receta_id: 'lentejas' }); b.guardar(p, 'compra_ajustes', { semana: '2026-12-21', tipos: p === MARINA ? ['cena'] : ['comida'] }); b.guardar(p, 'cocina_acuerdo', { minutos: p === MARINA ? 20 : 40, presupuesto: {}, modalidad: 'mixto' }) }
    expect(b.leer(MARINA, 'recetas_favoritas')).toEqual([{ receta_id: 'lentejas' }])
    expect(b.leer(MARINA, 'compra_ajustes')).toEqual([{ semana: '2026-12-21', tipos: ['comida'] }])
    expect(b.leer(MARINA, 'cocina_acuerdo').map((x) => x['minutos'])).toEqual([40])
    b.borrar(JAIME, 'recetas_favoritas', { receta_id: 'lentejas' })
    expect(b.leer(MARINA, 'recetas_favoritas')).toEqual([])
  })
})
