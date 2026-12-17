import { describe, expect, it } from 'vitest'
import { COCINA } from '../../src/contenido/cocina.ts'
import { NOMBRE_SECCION } from '../../src/contenido/ingredientes.ts'
import type { RespuestasNutricion } from '../../src/dominio/tipos.ts'
import * as M from '../../src/dominio/menu.ts'
import { listaCompra, necesidades, textoCompra, formatearCantidad, type Articulo } from '../../src/dominio/compra.ts'
import { TIPOS_COMIDA } from '../../src/dominio/cuestionario.ts'
import { sumarDias } from '../../src/dominio/fechas.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from './ejemplos.ts'

const MA = 'marina', JA = 'jaime', H = 'hogar', LUN = '2026-12-21'
const base: RespuestasNutricion = { ...JAIME_FICTICIO.nutricion, fuera: { desayuno: [], comida: [], cena: [] }, modalidad: 'mixto' }
const proponer = (usuario: string, respuestas: RespuestasNutricion, actual = M.MENU_VACIO, extra: Partial<M.EntradaPropuesta> = {}) =>
  M.proponerMenu({
    hogar: H, usuario, otros: [{ id: usuario === MA ? JA : MA, evitar: null }], desde: LUN, semanas: [LUN], respuestas,
    preferencias: { minutos: respuestas.minutosCocina, presupuesto: respuestas.presupuesto, modalidad: respuestas.modalidad }, actual, cocina: COCINA, ...extra,
  })
const compra = (m: M.Menu) => Object.fromEntries(necesidades(m, LUN, TIPOS_COMIDA, COCINA).map((n) => [n.ingrediente.id, n.cantidad]))
const activas = (m: M.Menu) => m.preparaciones.map((p) => COCINA.recetas[p.receta]!)

/** Menú mínimo para comprobar sumas a mano. */
function uno(receta: string, r: [number, number] = [1, 1]): M.Menu {
  const c = { id: 'c1', fecha: '2026-12-22', tipo: 'comida' as const, manual: false, nota: '', rev: 1 }
  const a = (id: string, para: string, raciones: number): M.Asignacion => ({ id, comida: 'c1', para, come: 'casa', preparacion: 'p1', raciones, sustituciones: [], estado: 'confirmada', rev: 1 })
  return { comidas: [c], preparaciones: [{ id: 'p1', fecha: c.fecha, tipo: 'comida', receta, raciones: r[0] + r[1], rev: 1 }], asignaciones: [a('a1', MA, r[0]), a('a2', JA, r[1])] }
}
const conSustitucion = Object.values(COCINA.recetas).find((r) => r.tipos.includes('comida') && r.sustituciones.length > 0)!

describe('propuesta de menú', () => {
  it('es determinista y no toca el menú de partida', () => {
    const a = proponer(JA, JAIME_FICTICIO.nutricion)
    expect(proponer(JA, JAIME_FICTICIO.nutricion)).toEqual(a)
    expect(M.MENU_VACIO).toEqual({ comidas: [], preparaciones: [], asignaciones: [] })
    expect(proponer(MA, MARINA_FICTICIA.nutricion).menu).not.toEqual(a.menu)
  })

  it('ningún plato se come dos días seguidos, y al día siguiente nunca toca lo mismo', () => {
    for (const minutos of [15, 20, 30, 60]) for (const modalidad of ['diario', 'lotes', 'mixto'] as const) for (const presupuesto of [{ estado: 'por-decidir' }, { estado: 'rango', min: 40, max: 65 }] as const) {
      const semanas = [0, 7, 14, 21].map((n) => sumarDias(LUN, n))
      const { menu } = proponer(JA, { ...base, minutosCocina: minutos, modalidad, presupuesto }, M.MENU_VACIO, { semanas })
      const dias = new Map<string, Set<string>>()
      const sobras = new Map<string, number>()
      for (const a of menu.asignaciones) {
        const p = menu.preparaciones.find((x) => x.id === a.preparacion)!
        const c = menu.comidas.find((x) => x.id === a.comida)!
        if (p.fecha !== c.fecha) sobras.set(c.fecha, (sobras.get(c.fecha) ?? 0) + 1)
        if (c.tipo !== 'desayuno') dias.set(p.receta, (dias.get(p.receta) ?? new Set()).add(c.fecha))
      }
      for (const [receta, fs] of dias) for (const f of fs) expect(fs.has(sumarDias(f, 1)), `${receta} ${f} ${minutos} ${modalidad} ${presupuesto.estado}`).toBe(false)
      expect(Math.max(0, ...sobras.values()), `sobras al día ${modalidad}`).toBeLessThanOrEqual(modalidad === 'diario' ? 0 : 1)
    }
  })

  it('rehacer cambia los platos de las dos personas a la vez, sin tocar lo puesto a mano ni a quien come fuera', () => {
    const marina = proponer(MA, MARINA_FICTICIA.nutricion).menu
    const ambos = proponer(JA, JAIME_FICTICIO.nutricion, marina).menu
    // Un menú antiguo: el martes se repite el plato del lunes.
    const de = (m: M.Menu, fecha: string, para: string, tipo = 'cena') => { const c = m.comidas.find((x) => x.fecha === fecha && x.tipo === tipo)!; return m.asignaciones.find((a) => a.comida === c.id && a.para === para)! }
    const lunes = de(ambos, LUN, MA), martes = '2026-12-22'
    const viejo: M.Menu = { ...ambos, asignaciones: ambos.asignaciones.map((a) => (a.comida === de(ambos, martes, MA).comida ? { ...a, preparacion: lunes.preparacion, sustituciones: [], estado: 'confirmada' as const } : a)) }
    viejo.preparaciones = viejo.preparaciones.map((p) => ({ ...p, raciones: M.consumo(viejo, p.id) })).filter((p) => p.raciones > 0)
    expect(M.recetaDe(viejo, de(viejo, martes, MA), COCINA)!.id).toBe(M.recetaDe(viejo, lunes, COCINA)!.id)
    const sin = proponer(MA, MARINA_FICTICIA.nutricion, viejo).menu
    expect(M.recetaDe(sin, de(sin, martes, JA), COCINA)!.id, 'sin rehacer, manda lo ya puesto').toBe(M.recetaDe(viejo, lunes, COCINA)!.id)
    const manual = M.cambiarRaciones(viejo, de(viejo, '2026-12-25', JA).id, 2)
    const nuevo = proponer(MA, MARINA_FICTICIA.nutricion, manual, { rehacer: true }).menu
    for (const quien of [MA, JA]) expect(M.recetaDe(nuevo, de(nuevo, martes, quien), COCINA)!.id).not.toBe(M.recetaDe(nuevo, de(nuevo, LUN, quien), COCINA)!.id)
    expect(de(nuevo, martes, JA).estado, 'lo nuevo lo confirma Jaime').toBe('provisional')
    expect(de(nuevo, '2026-12-25', JA)).toEqual(de(manual, '2026-12-25', JA))
    expect(nuevo.asignaciones.filter((a) => a.para === JA)).toHaveLength(manual.asignaciones.filter((a) => a.para === JA).length)
    expect(de(nuevo, martes, MA, 'comida')).toMatchObject({ come: 'fuera' })
    expect(de(nuevo, martes, JA, 'comida').come).toBe('casa')
    for (const p of nuevo.preparaciones) expect(M.consumo(nuevo, p.id)).toBe(p.raciones)
    expect(M.conflictos(nuevo, COCINA).filter((c) => c.tipo !== 'revisar')).toEqual([])
    expect(M.sinCambios(M.diferencias(nuevo, proponer(MA, MARINA_FICTICIA.nutricion, nuevo, { rehacer: true }).menu)), 'rehacer otra vez no cambia nada').toBe(true)
    // Desmarcar una comida la deja como estaba para los dos.
    const id = de(manual, martes, MA).comida
    const menos = M.excluirDePropuesta(manual, nuevo, MA, new Set([id]))
    for (const quien of [MA, JA]) expect(M.recetaDe(menos, de(menos, martes, quien), COCINA)!.id).toBe(M.recetaDe(manual, de(manual, martes, quien), COCINA)!.id)
    for (const p of menos.preparaciones) expect(M.consumo(menos, p.id)).toBe(p.raciones)
  })

  it('cada semana lleva como mucho tres raciones de carne y al menos dos de pescado, sin comer un plato más de dos veces', () => {
    for (const minutos of [15, 20, 30, 60]) for (const modalidad of ['diario', 'lotes', 'mixto'] as const) for (const presupuesto of [{ estado: 'por-decidir' }, { estado: 'rango', min: 40, max: 65 }] as const) for (const n of [0, 7, 14, 21]) {
      const desde = sumarDias(LUN, n)
      const { menu } = proponer(JA, { ...base, minutosCocina: minutos, modalidad, presupuesto }, M.MENU_VACIO, { desde, semanas: [desde] })
      const platos = menu.asignaciones.map((a) => M.recetaDe(menu, a, COCINA)!)
      const usos = platos.filter((r) => !r.tipos.includes('desayuno')).map((r) => r.id)
      expect(Math.max(...usos.map((id) => usos.filter((x) => x === id).length)), `repite ${n} ${minutos} ${modalidad}`).toBeLessThanOrEqual(2)
      const de = (e: 'carne' | 'pescado') => platos.filter((r) => r.etiquetas.includes(e)).length
      expect(de('carne'), `carne ${n} ${minutos} ${modalidad}`).toBeLessThanOrEqual(3)
      expect(de('pescado'), `pescado ${n} ${minutos} ${modalidad}`).toBeGreaterThanOrEqual(2)
    }
  })

  it('Marina come fuera el martes y la compra solo lleva la ración de Jaime', () => {
    const marina = proponer(MA, MARINA_FICTICIA.nutricion).menu
    const ambos = proponer(JA, JAIME_FICTICIO.nutricion, marina).menu
    const martes = ambos.comidas.find((c) => c.fecha === '2026-12-22' && c.tipo === 'comida')!
    const deMartes = ambos.asignaciones.filter((a) => a.comida === martes.id)
    expect(deMartes.find((a) => a.para === MA)).toMatchObject({ come: 'fuera', preparacion: null, raciones: 0 })
    const jaime = deMartes.find((a) => a.para === JA)!
    expect(jaime.come).toBe('casa')
    const prep = ambos.preparaciones.find((p) => p.id === jaime.preparacion)!
    const soloMartes = { ...ambos, preparaciones: [prep] }
    expect(M.consumo(soloMartes, prep.id)).toBe(prep.raciones)
    expect(ambos.asignaciones.filter((a) => a.preparacion === prep.id && a.comida === martes.id)).toHaveLength(1)
  })

  it('la segunda persona se suma a los platos publicados sin cambiar los de la primera', () => {
    const marina = proponer(MA, MARINA_FICTICIA.nutricion).menu
    const ambos = proponer(JA, JAIME_FICTICIO.nutricion, marina).menu
    for (const a of marina.asignaciones) expect(ambos.asignaciones.find((x) => x.id === a.id)).toEqual(a)
    const d = M.diferencias(marina, ambos)
    expect(d.quitarAsignaciones).toEqual([])
    expect(d.asignaciones.every((a) => a.para === JA)).toBe(true)
  })

  it('sin la segunda persona no añade su ración salvo que se pida, y entonces es provisional', () => {
    expect(proponer(MA, MARINA_FICTICIA.nutricion).menu.asignaciones.every((a) => a.para === MA)).toBe(true)
    const con = proponer(MA, MARINA_FICTICIA.nutricion, M.MENU_VACIO, { racionProvisional: true }).menu
    const otras = con.asignaciones.filter((a) => a.para === JA)
    expect(otras.length).toBeGreaterThan(5)
    expect(otras.every((a) => a.estado === 'provisional')).toBe(true)
  })

  it.each(['gluten', 'lacteos', 'huevo', 'pescado', 'frutos-cascara', 'soja'] as const)('excluir %s nunca deja un plato incompatible confirmado', (al) => {
    const restr = { estado: 'indicadas' as const, alergenos: [al], evitar: [], texto: '' }
    const { menu } = proponer(MA, { ...base, restricciones: restr })
    for (const a of menu.asignaciones.filter((x) => x.come === 'casa')) {
      const r = M.recetaDe(menu, a, COCINA)
      if (!r) { expect(a.estado).toBe('revisar'); continue }
      const rev = M.revisarReceta(r, a.sustituciones, restr, COCINA.ingredientes)
      expect(rev.conflictos).toEqual([])
      expect(a.estado).toBe(rev.verificar.length ? 'por-verificar' : 'confirmada')
    }
  })

  it('con restricciones pendientes todo queda por verificar', () => {
    const { menu } = proponer(MA, { ...base, restricciones: { estado: 'pendiente', alergenos: [], evitar: [], texto: '' } })
    expect(menu.asignaciones.every((a) => a.estado === 'por-verificar')).toBe(true)
  })

  it('si ningún plato encaja, queda por revisar en vez de inventar', () => {
    const { menu, avisos } = proponer(MA, { ...base, restricciones: { estado: 'indicadas', alergenos: [], evitar: Object.keys(COCINA.ingredientes), texto: '' } })
    expect(menu.asignaciones.every((a) => a.preparacion === null && a.estado === 'revisar')).toBe(true)
    expect(avisos.join()).toContain('Por revisar')
  })

  it('el tiempo limita el trabajo activo', () => {
    const { menu } = proponer(MA, { ...base, minutosCocina: 15 })
    expect(Math.max(...activas(menu).map((r) => r.minutosActivos))).toBeLessThanOrEqual(15)
    expect(proponer(MA, { ...base, minutosCocina: 60 }).menu).not.toEqual(menu)
  })

  it('un presupuesto ajustado baja el coste relativo', () => {
    const coste = (p: RespuestasNutricion['presupuesto']) => activas(proponer(MA, { ...base, minutosCocina: 60, presupuesto: p }).menu).reduce((s, r) => s + r.coste, 0)
    expect(coste({ estado: 'rango', min: 30, max: 60 })).toBeLessThan(coste({ estado: 'por-decidir' }))
  })

  it('por lotes se cocina menos veces que a diario, y a diario no hay sobras', () => {
    const lotes = proponer(MA, { ...base, modalidad: 'lotes' }).menu
    const diario = proponer(MA, { ...base, modalidad: 'diario' }).menu
    const mixto = proponer(MA, base).menu
    expect(diario.preparaciones).toHaveLength(21)
    expect(lotes.preparaciones.length).toBeLessThan(mixto.preparaciones.length)
    expect(mixto.preparaciones.length).toBeLessThan(21)
    for (const m of [lotes, diario, mixto]) expect(M.conflictos(m, COCINA)).toEqual([])
  })

  it('respeta las comidas ajustadas a mano al volver a generar', () => {
    const antes = proponer(MA, base).menu
    const c = antes.comidas.find((x) => x.tipo === 'cena')!
    const otra = Object.values(COCINA.recetas).find((r) => r.tipos.includes('cena') && !antes.preparaciones.some((p) => p.receta === r.id))!
    const editado = M.cambiarReceta(antes, H, c.id, otra.id, [MA])
    const despues = proponer(MA, { ...base, modalidad: 'diario' }, editado).menu
    const a = despues.asignaciones.find((x) => x.comida === c.id)!
    expect(M.recetaDe(despues, a, COCINA)!.id).toBe(otra.id)
  })

  it('volver a proponer lo mismo no genera cambios', () => {
    const a = proponer(MA, base).menu
    expect(M.sinCambios(M.diferencias(a, proponer(MA, base, a).menu))).toBe(true)
  })

  it('evita los ingredientes que la otra persona ha querido compartir', () => {
    const { menu } = proponer(MA, base, M.MENU_VACIO, { otros: [{ id: JA, evitar: ['contramuslo-pollo', 'calabacin', 'atun-lata'] }] })
    const ids = activas(menu).flatMap((r) => r.ingredientes.map((l) => l.ingrediente))
    expect(ids.filter((i) => ['contramuslo-pollo', 'calabacin', 'atun-lata'].includes(i))).toEqual([])
  })

  it('resuelve preferencias distintas con un punto de partida que encaja con ambos', () => {
    const a = { minutos: 20, presupuesto: { estado: 'rango' as const, min: 40, max: 65 }, modalidad: 'lotes' as const }
    const b = { minutos: 40, presupuesto: { estado: 'por-decidir' as const }, modalidad: 'diario' as const }
    expect(M.divergencias(a, b)).toEqual({ minutos: true, presupuesto: true, modalidad: true })
    expect(M.acuerdoSugerido(a, b)).toEqual({ minutos: 20, presupuesto: a.presupuesto, modalidad: 'mixto' })
  })
})

describe('compra', () => {
  it('suma raciones distintas y usa la variante solo para quien la eligió', () => {
    const s = conSustitucion.sustituciones[0]!
    const original = conSustitucion.ingredientes.find((l) => l.ingrediente === s.de)!.cantidad / conSustitucion.racionesBase
    const yaHay = (id: string) => (conSustitucion.ingredientes.find((l) => l.ingrediente === id)?.cantidad ?? 0) / conSustitucion.racionesBase
    const m = M.cambiarSustitucion(uno(conSustitucion.id, [1, 2]), 'a1', s.de, s.a)
    const c = compra(m)
    expect(c[s.de]).toBeCloseTo(original * 2, 1)
    expect(c[s.a]).toBeCloseTo(original * s.factor + yaHay(s.a) * 3, 1)
  })

  it('dos preparaciones suman; las sobras de una cuentan una sola vez', () => {
    const r = conSustitucion
    const ing = r.ingredientes[0]!
    const m = uno(r.id)
    m.comidas.push({ ...m.comidas[0]!, id: 'c2', fecha: '2026-12-23' })
    const sobras = M.usarSobras(m, 'c2', MA, 'p1')
    expect(sobras.preparaciones).toHaveLength(1)
    expect(sobras.preparaciones[0]!.raciones).toBe(3)
    expect(compra(sobras)[ing.ingrediente]).toBeCloseTo((ing.cantidad / 2) * 3, 1)
    const aparte = M.cambiarReceta(m, H, 'c2', r.id, [MA, JA])
    expect(aparte.preparaciones).toHaveLength(2)
    expect(compra(aparte)[ing.ingrediente]).toBeCloseTo(ing.cantidad * 2, 1)
  })

  it('una ración extra ya cocinada se aprovecha sin comprar más', () => {
    const m = M.cambiarTotalCocinado(uno(conSustitucion.id), 'p1', 3)
    const antes = compra(m)
    m.comidas.push({ ...m.comidas[0]!, id: 'c2', fecha: '2026-12-23' })
    expect(compra(M.usarSobras(m, 'c2', MA, 'p1'))).toEqual(antes)
  })

  it('reducir o borrar el lote avisa y no inventa existencias', () => {
    const corto = M.cambiarTotalCocinado(uno(conSustitucion.id), 'p1', 1)
    expect(M.conflictos(corto, COCINA).map((c) => c.tipo)).toContain('falta-racion')
    const i = conSustitucion.ingredientes[0]!
    expect(compra(corto)[i.ingrediente]).toBeCloseTo(i.cantidad / 2, 1)
    expect(M.conflictos(M.quitarLote(uno(conSustitucion.id), 'p1'), COCINA).map((c) => c.tipo)).toEqual(['sin-origen', 'sin-origen'])
  })

  it('cambiar raciones recalcula y marcar «fuera» quita la ración', () => {
    const i = conSustitucion.ingredientes[0]!
    expect(compra(M.cambiarRaciones(uno(conSustitucion.id), 'a1', 2))[i.ingrediente]).toBeCloseTo((i.cantidad / 2) * 3, 1)
    const fuera = M.cambiarFuera(uno(conSustitucion.id), 'c1', MA, true)
    expect(compra(fuera)[i.ingrediente]).toBeCloseTo(i.cantidad / 2, 1)
    expect(compra(M.cambiarFuera(fuera, 'c1', MA, false))[i.ingrediente]).toBeCloseTo(i.cantidad, 1)
  })

  it('avisa si sube lo que ya estaba marcado y conserva lo manual', () => {
    const i = conSustitucion.ingredientes[0]!
    const art = (x: Partial<Articulo>): Articulo => ({ id: 'x', semana: LUN, origen: 'menu', ingrediente: i.ingrediente, nombre: null, cantidadTexto: null, seccion: 'otros', estado: 'carro', cubierta: i.cantidad, rev: 1, ...x })
    const manual = art({ id: 'm', origen: 'manual', ingrediente: null, nombre: 'Servilletas', cubierta: null })
    const lista = (m: M.Menu) => listaCompra(necesidades(m, LUN, TIPOS_COMIDA, COCINA), [art({}), manual], LUN)
    const linea = (m: M.Menu) => lista(m).find((l) => l.clave === i.ingrediente)!
    expect(linea(uno(conSustitucion.id))).toMatchObject({ estado: 'carro', falta: null })
    expect(linea(uno(conSustitucion.id, [2, 2])).falta).not.toBeNull()
    expect(linea(uno(conSustitucion.id, [1, 0.5]))).toMatchObject({ estado: 'carro', falta: null })
    expect(lista(uno(conSustitucion.id, [2, 2])).some((l) => l.nombre === 'Servilletas')).toBe(true)
  })

  it('filtra por tipo de comida y por semana de cocinado', () => {
    expect(necesidades(uno(conSustitucion.id), LUN, ['desayuno'], COCINA)).toEqual([])
    expect(necesidades(uno(conSustitucion.id), '2026-12-28', TIPOS_COMIDA, COCINA)).toEqual([])
  })

  it('normaliza solo unidades compatibles', () => {
    expect(formatearCantidad(1250, 'g')).toBe('1,25 kg')
    expect(formatearCantidad(750, 'ml')).toBe('750 ml')
    expect(formatearCantidad(1.5, 'ud')).toBe('2 ud')
  })

  it('copia la lista agrupada', () => {
    const t = textoCompra(listaCompra(necesidades(uno(conSustitucion.id), LUN, TIPOS_COMIDA, COCINA), [], LUN), NOMBRE_SECCION, 'Compra')
    expect(t.split('\n')[0]).toBe('Compra')
    expect(t).toMatch(/\n- .+: \d/)
  })

  it('duplicar una semana conserva los lotes y la compra', () => {
    const a = proponer(MA, base).menu
    const b = M.duplicarSemana(a, H, LUN, '2027-01-18')
    const n = (s: string) => Object.fromEntries(necesidades(b, s, TIPOS_COMIDA, COCINA).map((x) => [x.ingrediente.id, x.cantidad]))
    expect(n('2027-01-18')).toEqual(n(LUN))
    expect(M.conflictos(b, COCINA)).toEqual([])
  })
})

describe('cambios compartidos', () => {
  const otra = Object.values(COCINA.recetas).find((r) => r.tipos.includes('comida') && r.id !== conSustitucion.id)!
  it('cambiar la receta para los dos deja fuera a quien come fuera, también de la compra', () => {
    const m = M.cambiarFuera(uno(conSustitucion.id), 'c1', MA, true)
    const tras = M.cambiarReceta(m, H, 'c1', otra.id, [MA, JA])
    expect(tras.asignaciones.find((a) => a.para === MA)).toMatchObject({ come: 'fuera', preparacion: null, raciones: 0 })
    expect(activas(tras).map((r) => r.id)).toEqual([otra.id])
    expect(tras.preparaciones[0]!.raciones).toBe(1)
    const solo = M.cambiarReceta({ ...m, asignaciones: m.asignaciones.filter((a) => a.para === JA) }, H, 'c1', otra.id, [JA])
    expect(compra(tras)).toEqual(compra(solo))
  })
  it('elegir receta solo para quien estaba fuera sí la pone en casa', () => {
    const tras = M.cambiarReceta(M.cambiarFuera(uno(otra.id), 'c1', MA, true), H, 'c1', conSustitucion.id, [MA])
    expect(tras.asignaciones.find((a) => a.para === MA)).toMatchObject({ come: 'casa', raciones: 1 })
  })
  it('quitar filas lleva la versión que se estaba viendo', () => {
    const m = uno(otra.id)
    const d = M.diferencias(m, M.cambiarReceta(m, H, 'c1', conSustitucion.id, [MA, JA]))
    expect(d.quitarPreparaciones).toEqual([{ id: 'p1', rev: 1 }])
    expect(M.diferencias(m, { ...m, asignaciones: m.asignaciones.slice(1) }).quitarAsignaciones).toEqual([{ id: 'a1', rev: 1 }])
  })

  // Marina publica el menú y elimina su cuenta: sus raciones desaparecen y los platos se quedan sin nadie asignado.
  const publicado = (): M.Menu => { const m = proponer(MA, base).menu; return { comidas: m.comidas.map((x) => ({ ...x, rev: 1 })), preparaciones: m.preparaciones.map((x) => ({ ...x, rev: 1 })), asignaciones: [] } }
  it('lo que deja quien elimina su cuenta sobrevive a las ediciones de la otra persona', () => {
    const m = publicado()
    const tras = M.cambiarReceta(m, H, m.comidas[0]!.id, otra.id, [JA])
    for (const p of m.preparaciones) expect(tras.preparaciones).toContainEqual(p)
    expect(M.diferencias(m, tras).quitarPreparaciones).toEqual([])
    expect(M.quitarLote(m, m.preparaciones[0]!.id).preparaciones).toHaveLength(m.preparaciones.length - 1)
  })
  it('la cuenta nueva se suma a esos platos sin comprar el doble', () => {
    const m = publicado()
    const tras = proponer(MA, base, m).menu
    expect(tras.preparaciones).toEqual(m.preparaciones)
    expect(compra(tras)).toEqual(compra(m))
    expect(tras.asignaciones.every((a) => a.preparacion)).toBe(true)
  })
})

describe('gluten', () => {
  const sinGluten = { estado: 'indicadas' as const, alergenos: ['gluten' as const], evitar: [], texto: '' }
  const ing = COCINA.ingredientes
  it('la avena convencional lo lleva; la etiquetada sin gluten se verifica', () => {
    const evita = M.ingredientesEvitados(sinGluten, ing)
    for (const i of ['avena', 'bebida-avena', 'pan-integral', 'pasta-integral', 'cuscus-integral', 'salsa-soja']) expect(evita, i).toContain(i)
    for (const i of ['avena-sin-gluten', 'bebida-avena-sin-gluten', 'pan-sin-gluten', 'pasta-sin-gluten']) { expect(evita, i).not.toContain(i); expect(ing[i]!.porVerificar, i).toContain('gluten') }
  })
  it('ningún cereal con gluten figura como «por verificar»', () => {
    for (const i of Object.values(ing)) if (/avena|trigo|cebada|centeno|espelta|cusc|pan |pasta/i.test(i.nombre) && !/sin gluten/.test(i.nombre)) expect(i.contiene, i.nombre).toContain('gluten')
  })
  it('las recetas con avena ofrecen la versión sin gluten y deja de haber conflicto', () => {
    const conAvena = Object.values(COCINA.recetas).filter((r) => r.ingredientes.some((l) => l.ingrediente === 'avena'))
    expect(conAvena.length).toBeGreaterThan(3)
    for (const r of conAvena) {
      const c = M.resolverConSustituciones(r, sinGluten, ing)
      expect(c, r.id).toContainEqual({ de: 'avena', a: 'avena-sin-gluten' })
      const rev = M.revisarReceta(r, c!, sinGluten, ing)
      expect([rev.conflictos, M.estadoPara(rev, sinGluten)], r.id).toEqual([[], 'por-verificar'])
    }
  })
  it('una sustitución nunca mete otra cosa que se evita, para ninguna combinación de dos alérgenos', () => {
    const alergenos = [...new Set(Object.values(ing).flatMap((i) => i.contiene))]
    for (const a of alergenos) for (const b of alergenos) for (const r of Object.values(COCINA.recetas)) {
      const restr = { ...sinGluten, alergenos: [a, b] }
      const c = M.resolverConSustituciones(r, restr, ing)
      if (c) expect(M.revisarReceta(r, c, restr, ing).conflictos, `${r.id} ${a} ${b}`).toEqual([])
    }
  })
  it('una semana entera sin gluten no compra nada que lo lleve', () => {
    for (const alergenos of [['gluten'], ['gluten', 'lacteos'], ['gluten', 'soja']] as const) {
      const { menu } = proponer(JA, { ...base, restricciones: { ...sinGluten, alergenos: [...alergenos] } })
      const desayunos = menu.preparaciones.filter((p) => p.tipo === 'desayuno').map((p) => p.receta)
      expect(new Set(desayunos).size, 'no repite el mismo desayuno toda la semana').toBeGreaterThan(2)
      for (const n of necesidades(menu, LUN, TIPOS_COMIDA, COCINA)) expect(n.ingrediente.contiene.filter((x) => (alergenos as readonly string[]).includes(x)), n.ingrediente.id).toEqual([])
    }
  })
})
