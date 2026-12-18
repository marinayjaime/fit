import { describe, expect, it } from 'vitest'
import { COCINA } from '../../src/contenido/cocina.ts'
import type { Datos } from '../../src/datos/almacen.ts'
import { formatearCantidad, listaCompra, necesidades, type Articulo } from '../../src/dominio/compra.ts'
import { TIPOS_COMIDA } from '../../src/dominio/cuestionario.ts'
import * as M from '../../src/dominio/menu.ts'
import type { RespuestasNutricion } from '../../src/dominio/tipos.ts'
import { acuerdoDe, preferenciasDe, previsualizarMenu } from '../../src/pantallas/comun.ts'
import { productoPorNombre } from '../../src/contenido/mercadona.ts'
import { cosasDe, enCarro, estanteria, lineasPorComprar, porEstado } from '../../src/pantallas/compra-cosas.ts'
import { JAIME_FICTICIO } from './ejemplos.ts'

/** Los fallos de la revisión del 17 de diciembre de 2026. Cada bloque lleva el número con el que se describió. */
const MA = 'marina', JA = 'jaime', H = 'hogar', LUN = '2026-12-21'
const R = COCINA.recetas
const libre: RespuestasNutricion = { ...JAIME_FICTICIO.nutricion, fuera: { desayuno: [], comida: [], cena: [] }, restricciones: { estado: 'ninguna', alergenos: [], evitar: [], texto: '' }, minutosCocina: 30, modalidad: 'mixto' }
const sinPescado: RespuestasNutricion = { ...libre, restricciones: { estado: 'indicadas', alergenos: ['pescado'], evitar: [], texto: '' } }
const proponer = (usuario: string, respuestas: RespuestasNutricion, actual = M.MENU_VACIO, extra: Partial<M.EntradaPropuesta> = {}) => M.proponerMenu({
  hogar: H, usuario, otros: [{ id: usuario === MA ? JA : MA, evitar: null }], desde: LUN, semanas: [LUN], respuestas,
  preferencias: { minutos: respuestas.minutosCocina, presupuesto: respuestas.presupuesto, modalidad: respuestas.modalidad }, actual, cocina: COCINA, ...extra,
})
const deCena = (m: M.Menu, para: string, fecha = LUN) => { const c = m.comidas.find((x) => x.fecha === fecha && x.tipo === 'cena')!; return m.asignaciones.find((a) => a.comida === c.id && a.para === para)! }
/** Una cena para dos, con las sustituciones que se indiquen. */
function cena(receta: string, suyas: M.Cambio[] = [], raciones = 2, r: [number, number] = [1, 1]): M.Menu {
  const a = (para: string, n: number, sustituciones: M.Cambio[]): M.Asignacion => ({ id: `a-${para}`, comida: 'c1', para, come: 'casa', preparacion: 'p1', raciones: n, sustituciones, estado: 'confirmada', rev: 1 })
  return { comidas: [{ id: 'c1', fecha: LUN, tipo: 'cena', manual: false, nota: '', rev: 1 }], preparaciones: [{ id: 'p1', fecha: LUN, tipo: 'cena', receta, raciones, rev: 1 }], asignaciones: [a(MA, r[0], suyas), a(JA, r[1], [])] }
}
const merluza = [{ de: 'salmon', a: 'lubina' }]

describe('F1 · un plato puesto a mano se vuelve a revisar al cambiar las restricciones', () => {
  const inicial = proponer(MA, libre).menu
  const conSalmon = M.cambiarReceta(inicial, H, deCena(inicial, MA).comida, 'salmon-brocoli-boniato', [MA])

  it('conserva el plato y deja de darlo por bueno', () => {
    const { menu } = proponer(MA, sinPescado, conSalmon, { antes: libre.restricciones })
    expect(M.recetaDe(menu, deCena(menu, MA), COCINA)!.id).toBe('salmon-brocoli-boniato')
    expect(deCena(menu, MA).estado).toBe('revisar')
    expect(M.choques(menu, MA, sinPescado.restricciones, COCINA, LUN)).toEqual([{ fecha: LUN, tipo: 'cena', ingredientes: ['salmon'] }])
    expect(M.sinCambios(M.diferencias(conSalmon, menu)), 'el cambio se guarda').toBe(false)
  })
  it('al quitar la restricción vuelve a estar bien, sin tocar lo que cambió otra persona', () => {
    const { menu } = proponer(MA, sinPescado, conSalmon, { antes: libre.restricciones })
    expect(deCena(proponer(MA, libre, menu, { antes: sinPescado.restricciones }).menu, MA).estado).toBe('confirmada')
    const tocado = { ...conSalmon, asignaciones: conSalmon.asignaciones.map((a) => (a.id === deCena(conSalmon, MA).id ? { ...a, estado: 'revisar' as const } : a)) }
    expect(deCena(proponer(MA, libre, tocado, { antes: libre.restricciones }).menu, MA).estado).toBe('revisar')
  })
  it('no vuelve a pedir etiquetas ya comprobadas, pero sí las nuevas', () => {
    const r = Object.values(R).find((x) => x.tipos.includes('cena') && M.revisarReceta(x, [], { estado: 'indicadas', alergenos: ['sulfitos'], evitar: [], texto: '' }, COCINA.ingredientes).verificar.length > 0)
      ?? Object.values(R).find((x) => x.tipos.includes('cena') && x.ingredientes.some((l) => COCINA.ingredientes[l.ingrediente]!.porVerificar.length))!
    const alergeno = r.ingredientes.flatMap((l) => COCINA.ingredientes[l.ingrediente]!.porVerificar).find((al) => !M.revisarReceta(r, [], { estado: 'indicadas', alergenos: [al], evitar: [], texto: '' }, COCINA.ingredientes).conflictos.length)!
    const restr = { estado: 'indicadas' as const, alergenos: [alergeno], evitar: [], texto: '' }
    const puesto = M.cambiarReceta(inicial, H, deCena(inicial, MA).comida, r.id, [MA])
    expect(deCena(M.revisarRestricciones(puesto, MA, restr, COCINA, LUN, libre.restricciones), MA).estado).toBe('por-verificar')
    expect(deCena(M.revisarRestricciones(puesto, MA, restr, COCINA, LUN, restr), MA).estado, 'ya estaba comprobado').toBe('confirmada')
    expect(deCena(M.revisarRestricciones(puesto, MA, restr, COCINA, LUN), MA).estado, 'sin saber lo de antes, se pide').toBe('por-verificar')
  })
  it('un cambio a mitad de semana alcanza a los días que quedan, no a los pasados ni a la otra persona', () => {
    const m = cena('salmon-brocoli-boniato')
    const despues = M.revisarRestricciones(m, MA, sinPescado.restricciones, COCINA, LUN, libre.restricciones)
    expect(despues.asignaciones.map((a) => a.estado)).toEqual(['revisar', 'confirmada'])
    expect(M.revisarRestricciones(m, MA, sinPescado.restricciones, COCINA, '2026-12-22', libre.restricciones)).toEqual(m)
    const d = datos({ menu: m })
    const p = previsualizarMenu(d, MA, sinPescado, '2026-12-28', 1, { hoy: LUN, antes: libre.restricciones })
    expect(p.menu.asignaciones.find((a) => a.id === `a-${MA}`)!.estado).toBe('revisar')
  })
  it('un plato provisional que no puedo comer se señala en mi perfil', () => {
    const a = { ...cena('salmon-brocoli-boniato').asignaciones[0]!, estado: 'provisional' as const }
    expect(M.estadoVisto(a, R['salmon-brocoli-boniato']!, sinPescado.restricciones, COCINA.ingredientes)).toBe('revisar')
    expect(M.estadoVisto(a, R['salmon-brocoli-boniato']!, libre.restricciones, COCINA.ingredientes)).toBe('provisional')
  })
})

describe('F2 · los ingredientes de una receta son los de cada ración', () => {
  const de = (xs: M.LineaPreparada[]) => Object.fromEntries(xs.map((l) => [l.ingrediente, l.cantidad]))
  it('un salmón para dos con lubina para uno: los dos pescados, como en la compra', () => {
    const m = cena('salmon-brocoli-boniato', merluza)
    const xs = M.lineasDePreparacion(m, 'p1', COCINA)
    expect(de(xs)).toMatchObject({ salmon: 130, 'lubina': 136.5 })
    expect(xs.find((l) => l.ingrediente === 'salmon')!.para).toEqual([JA])
    expect(xs.find((l) => l.ingrediente === 'lubina')!.para).toEqual([MA])
    expect(xs.find((l) => l.ingrediente === 'brocoli')!.para).toBeNull()
    expect(de(M.lineasDePreparacion(m, 'p1', COCINA, 4)), 'recalcular mantiene la proporción').toMatchObject({ salmon: 260, 'lubina': 273 })
  })
  it('coincide con la compra también con sobras, raciones distintas y un lote corto', () => {
    for (const m of [cena('salmon-brocoli-boniato', merluza, 3), cena('salmon-brocoli-boniato', merluza, 2, [1.5, 1]), cena('pasta-atun-calabacin', [], 4)]) {
      const compra = Object.fromEntries(necesidades(m, LUN, TIPOS_COMIDA, COCINA).map((n) => [n.ingrediente.id, n.cantidad]))
      const receta = de(M.lineasDePreparacion(m, 'p1', COCINA))
      expect(Object.keys(receta).sort()).toEqual(Object.keys(compra).sort())
      for (const [k, v] of Object.entries(compra)) expect(receta[k], k).toBeCloseTo(v, 6)
    }
  })
  it('un lote que se come dos días junta las raciones iguales y separa las distintas', () => {
    const m = cena('salmon-brocoli-boniato', merluza, 3)
    m.comidas.push({ id: 'c2', fecha: '2026-12-22', tipo: 'cena', manual: false, nota: '', rev: 1 })
    m.asignaciones.push({ ...m.asignaciones[0]!, id: 'a3', comida: 'c2' })
    expect(M.variantesDe(m, 'p1')).toEqual([{ para: [MA], raciones: 2, cambios: merluza }, { para: [JA], raciones: 1, cambios: [] }])
    expect(de(M.lineasDePreparacion(m, 'p1', COCINA))).toMatchObject({ salmon: 130, 'lubina': 273 })
  })
})

describe('F3 · los pasos acompañan a la sustitución', () => {
  const sinAcentos = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  /** La palabra con la que los pasos nombran cada ingrediente que se puede sustituir. */
  const PALABRA: Record<string, RegExp> = {
    leche: /\bleche\b/, kefir: /\bkefir\b/, 'yogur-soja': /\byogur\b/, 'bebida-soja': /\bsoja\b/, nueces: /\bnueces\b/, almendras: /\balmendras\b/, huevos: /\bhuevos?\b/, 'queso-light': /\bqueso\b/, 'queso-feta': /\bqueso\b/, 'crema-cacahuete': /\bcacahuete\b/,
    lubina: /\blubina\b/, 'gambas-congeladas': /\bgambas\b/, 'merluza-congelada': /\bmerluza\b/, 'bacalao-congelado': /\bbacalao\b/, salmon: /\bsalmon\b/, 'atun-lata': /\batun\b/, 'sardinas-lata': /\bsardinas\b/,
    'lomo-cerdo': /\blomo\b/, 'contramuslo-pollo': /\bpollo\b/, 'pechuga-pollo': /\bpollo\b/, 'pavo-picado': /\bcarne\b/, 'arroz-integral': /\barroz\b/, 'cuscus-integral': /\bcuscus\b/, 'vinagre-vino': /\bvinagre\b/, 'salsa-soja': /\bsoja\b/,
    // El ingrediente nuevo se llama y se usa igual: el paso sigue valiendo.
    avena: /$^/, 'pan-integral': /$^/, 'pasta-integral': /$^/, 'pan-hamburguesa': /$^/, 'tortillas-integrales': /$^/,
  }
  const casos = Object.values(R).flatMap((r) => r.sustituciones.map((s) => ({ r, s })))
  it('ninguna receta sigue nombrando el ingrediente que se ha quitado', () => {
    for (const { r, s } of casos) {
      expect(PALABRA[s.de], `falta saber cómo se nombra ${s.de}`).toBeDefined()
      const pasos = M.pasosDe(r, [s])
      expect(pasos.length).toBeGreaterThan(0)
      for (const p of pasos) { expect(sinAcentos(p), `${r.id}: ${s.de} → ${s.a}`).not.toMatch(PALABRA[s.de]!); expect(p).toMatch(/^\p{Lu}.*\.$/u) }
    }
  })
  it('cada retoque encuentra su texto una sola vez y dos sustituciones a la vez no se estorban', () => {
    for (const { r, s } of casos) for (const [busca] of s.pasos ?? []) expect(r.pasos.filter((p) => p.includes(busca)), `${r.id}: «${busca}»`).toHaveLength(1)
    for (const r of Object.values(R)) for (const a of r.sustituciones) for (const b of r.sustituciones) {
      if (a.de === b.de) continue
      const juntos = M.pasosDe(r, [a, b])
      expect(juntos, `${r.id}: ${a.a} y ${b.a}`).toEqual(M.pasosDe(r, [b, a]))
      for (const x of [a, b]) for (const p of juntos) expect(sinAcentos(p), `${r.id}: ${a.a} y ${b.a}`).not.toMatch(PALABRA[x.de]!)
    }
  })
  it('si la carne sustituye al pescado, los pasos dicen cuándo está hecha', () => {
    for (const { r, s } of casos.filter(({ s }) => /pollo|cerdo/.test(s.a))) expect(M.pasosDe(r, [s]).join(' '), `${r.id}: ${s.a}`).toMatch(/rosad|hecha por dentro|hecho por dentro/)
  })
  it('sin sustituciones, los pasos son los de la receta', () => {
    for (const r of Object.values(R)) expect(M.pasosDe(r, [])).toEqual(r.pasos)
  })
})

/** Lo justo de los datos de una persona para calcular su menú. */
const datos = (x: Partial<Datos>): Datos => ({ hogar: { id: H, inicio: LUN }, miembros: [{ id: MA, nombre: 'Marina' }, { id: JA, nombre: 'Jaime' }], cocina: [], acuerdo: null, menu: M.MENU_VACIO, articulos: [], ...x }) as unknown as Datos

describe('F4 · un acuerdo antiguo solo vale en lo que aún no coincide', () => {
  const viejo: M.PreferenciasCocina = { minutos: 45, presupuesto: { estado: 'rango', min: 30, max: 60 }, modalidad: 'lotes' }
  const rapido: RespuestasNutricion = { ...libre, minutosCocina: 10, presupuesto: { estado: 'por-decidir' }, modalidad: 'diario' }
  const suyas = { usuario: JA, minutos: 10, presupuesto: { estado: 'por-decidir' as const }, modalidad: 'diario' as const, evitar: null }
  it('si ya coinciden, mandan las respuestas: ninguna receta pasa de 10 minutos', () => {
    const d = datos({ cocina: [suyas], acuerdo: viejo })
    expect(acuerdoDe(d, MA, rapido)).toBeNull()
    expect(preferenciasDe(d, MA, rapido)).toEqual({ minutos: 10, presupuesto: { estado: 'por-decidir' }, modalidad: 'diario' })
    const p = previsualizarMenu(d, MA, rapido, LUN, 4)
    expect(p.menu.preparaciones.length).toBeGreaterThan(60)
    expect(p.menu.preparaciones.filter((x) => R[x.receta]!.minutosActivos > 10)).toEqual([])
  })
  it('lo acordado se aplica campo a campo, igual en el resumen y en el menú', () => {
    const d = datos({ cocina: [{ ...suyas, minutos: 20 }], acuerdo: viejo })
    const esperado = { minutos: 45, presupuesto: { estado: 'por-decidir' }, modalidad: 'diario' }
    expect(acuerdoDe(d, MA, rapido)!.valor).toEqual(esperado)
    expect(preferenciasDe(d, MA, rapido)).toEqual(esperado)
    expect(acuerdoDe({ ...d, acuerdo: null }, MA, rapido)!.valor.minutos, 'sin acuerdo, el punto medio').toBe(10)
  })
})

describe('F9, F10 y F12 · la lista de la compra', () => {
  const art = (x: Partial<Articulo>): Articulo => ({ id: 'x', semana: LUN, origen: 'menu', ingrediente: 'limon', nombre: null, cantidadTexto: null, seccion: 'fruta-verdura', estado: 'carro', cubierta: 1, rev: 1, ...x })
  const nec = (id: string, cantidad: number) => [{ ingrediente: COCINA.ingredientes[id]!, cantidad, recetas: [] }]
  const falta = (id: string, hay: number, hace: number) => listaCompra(nec(id, hace), [art({ ingrediente: id, cubierta: hay })], LUN)[0]!.falta
  it('F9: las piezas se comparan como se compran; los gramos, con su margen', () => {
    expect(falta('limon', 1, 1.5)).toBe('1 ud')
    expect(falta('limon', 1, 1.25)).toBe('1 ud')
    expect(falta('limon', 1.25, 1.5), 'ya se compraban dos').toBeNull()
    expect(falta('huevos', 4, 4.5)).toBe('1 ud')
    expect(falta('huevos', 4, 3)).toBeNull()
    expect(falta('salmon', 130, 130.4)).toBeNull()
    expect(falta('salmon', 130, 195)).toBe(formatearCantidad(65, 'g'))
    expect(enCarro(cosasDe(listaCompra(nec('limon', 1.5), [art({})], LUN))[0]!)).toBe(false)
  })
  it('F10: lo que alguien eligió no desaparece cuando el menú deja de pedirlo', () => {
    const [l] = listaCompra([], [art({})], LUN, COCINA.ingredientes)
    expect(l).toMatchObject({ clave: 'limon', sobra: true, estado: 'carro', cantidad: '1 ud', falta: null })
    expect(lineasPorComprar(cosasDe([l!])[0]!)).toHaveLength(1)
    // Se conserva la cantidad que se eligió, también la de lo pendiente; si no se sabe, no se inventa.
    expect(listaCompra([], [art({ cubierta: null, estado: 'pendiente' })], LUN, COCINA.ingredientes)[0]!.cantidad).toBe('')
    expect(listaCompra([], [art({ ingrediente: 'salmon', cubierta: 260, estado: 'pendiente' })], LUN, COCINA.ingredientes)[0]!.cantidad).toBe('260 g')
    expect(listaCompra([], [art({ estado: 'tenemos' })], LUN, COCINA.ingredientes), 'lo que nadie eligió no aparece').toEqual([])
    expect(listaCompra([], [art({})], '2026-12-28', COCINA.ingredientes)).toEqual([])
    // Si vuelve a hacer falta más que antes, lo dice.
    expect(listaCompra(nec('limon', 2), [art({})], LUN, COCINA.ingredientes)[0]).toMatchObject({ sobra: false, falta: '1 ud' })
  })
  it('F10: lo mantenido conserva cantidad y estado, y los extras pendientes siguen pendientes', () => {
    const extra = art({ id: 'e', origen: 'manual', ingrediente: null, nombre: 'Limones', cantidadTexto: '2 ud', estado: 'pendiente', cubierta: null })
    const mantenido = art({ id: 'm', origen: 'manual', nombre: 'Limones', cantidadTexto: '4 ud', cubierta: 4 })
    const lineas = listaCompra([], [mantenido, extra], LUN, COCINA.ingredientes)
    expect(lineas.map((l) => [l.cantidad, l.estado, l.sobra]).sort()).toEqual([['2 ud', 'pendiente', false], ['4 ud', 'carro', false]])
    const cosas = cosasDe(lineas)
    expect(cosas, 'un solo producto').toHaveLength(1)
    expect(porEstado(cosas[0]!).map((c) => [c.lineas.map((l) => l.cantidad), enCarro(c)])).toEqual([[['2 ud'], false], [['4 ud'], true]])
    // Si el menú vuelve a pedirlo, es el mismo artículo: se sabe lo que ya hay.
    const otra = listaCompra(nec('limon', 6), [mantenido, extra], LUN, COCINA.ingredientes)
    expect(otra.map((l) => [l.cantidad, l.falta]).sort()).toEqual([['2 ud', null], ['6 ud', '2 ud']])
  })
  it('F12: primero la palabra exacta, y también los ingredientes sin ficha', () => {
    const sal = estanteria([], 'sal').map((c) => c.nombre.toLowerCase())
    expect(sal.some((n) => n.includes('salmón'))).toBe(true)
    expect(sal.filter((n) => n.includes('ensalada'))).toEqual([])
    expect(estanteria([], 'nsalad').length, 'a mitad de palabra, solo si no hay nada mejor').toBeGreaterThan(0)
    expect(estanteria([], 'leche')[0]!.nombre.toLowerCase()).toMatch(/^leche\b/)
    for (const x of ['cuscús', 'pavo picado']) expect(estanteria([], x).map((c) => c.ingrediente), x).toContainEqual(expect.any(String))
    for (const x of ['café', 'sal fina', 'espaguetis', 'lechuga', 'agua']) expect(estanteria([], x)[0]?.producto?.enlace, x).toMatch(/^https:\/\/tienda\.mercadona\.es\/product\//)
    // El agua de casa es Bezoya y no hay otra.
    expect(estanteria([], 'agua').map((x) => x.producto?.nombre).filter((x) => x?.startsWith('Agua '))).toEqual(['Agua Bezoya'])
    expect(estanteria([], 'yogur coco').map((c) => c.nombre)).toEqual(['Yogur bífidus de coco'])
    expect(estanteria([], 'leche semidesnatada')[0]!.nombre).toBe('Leche semidesnatada Asturiana')
    // Nombres cortos en la tarjeta, sin marca ni detalles; el completo también se busca.
    expect(estanteria([], 'platano')[0]!.nombre).toBe('Plátanos')
    expect(estanteria([], 'queso lonchas cheddar')[0]!.nombre).toBe('Queso cheddar')
    expect(Object.keys(productoPorNombre).filter((x) => /hacendado|igp|lonchas|paquete/i.test(x) || x.length > 30)).toEqual([])
    for (const x of ['detergente', 'champú', 'servilletas']) expect(estanteria([], x), `${x}: solo comida y bebida`).toEqual([])
    // Lo que ya estuviera guardado se conserva: se ve, se marca y se puede quitar.
    const guardado = listaCompra([], [art({ id: 'd', origen: 'manual', ingrediente: null, nombre: 'Detergente', cantidadTexto: '1 ud', estado: 'pendiente', cubierta: null, seccion: 'otros' })], LUN)
    expect(estanteria(guardado, 'detergente').map((c) => c.nombre)).toEqual(['Detergente'])
    expect(lineasPorComprar(estanteria(guardado).find((c) => c.nombre === 'Detergente')!)).toHaveLength(1)
    const suelto = estanteria([], 'cuscús')[0]!
    const puesto = listaCompra([], [art({ id: 'm', origen: 'manual', ingrediente: null, nombre: suelto.nombre, cantidadTexto: '1 ud', estado: 'pendiente', cubierta: null })], LUN)
    const otra = estanteria(puesto, 'cuscús')
    expect(otra, 'elegido y sin elegir son la misma tarjeta').toHaveLength(1)
    expect(otra[0]!.lineas).toHaveLength(1)
  })
})
