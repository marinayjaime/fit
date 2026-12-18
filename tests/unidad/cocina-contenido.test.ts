import { describe, expect, it } from 'vitest'
import { COCINA } from '../../src/contenido/cocina.ts'
import { INGREDIENTES, ingredientePorId, NOMBRE_ALERGENO, NOMBRE_SECCION } from '../../src/contenido/ingredientes.ts'
import { FRECUENTES, OTROS, PRODUCTO } from '../../src/contenido/mercadona.ts'
import { MENUS_BASE } from '../../src/contenido/menus.ts'
import { RECETAS, recetaPorId } from '../../src/contenido/recetas.ts'
import { TENTEMPIES } from '../../src/contenido/tentempies.ts'
import { resolverConSustituciones } from '../../src/dominio/menu.ts'
import { estanteria } from '../../src/pantallas/compra-cosas.ts'
import type { Alergeno, GrupoAlimento, Receta, TipoComida } from '../../src/dominio/tipos.ts'

const TIPOS: TipoComida[] = ['desayuno', 'comida', 'cena']
const ing = (id: string) => {
  const i = ingredientePorId[id]
  if (!i) throw new Error(`Ingrediente inexistente: ${id}`)
  return i
}
const rec = (id: string) => {
  const r = recetaPorId[id]
  if (!r) throw new Error(`Receta inexistente: ${id}`)
  return r
}
const grupos = (r: Receta) => new Set(r.ingredientes.map((l) => ing(l.ingrediente).grupo))
const contiene = (r: Receta, a: Alergeno) => r.ingredientes.some((l) => ing(l.ingrediente).contiene.includes(a))
/** Cantidad por ración de los ingredientes de un grupo, sin contar los excluidos. */
const porRacion = (r: Receta, g: GrupoAlimento[], excluir: string[] = []) =>
  r.ingredientes
    .filter((l) => g.includes(ing(l.ingrediente).grupo) && !excluir.includes(l.ingrediente))
    .reduce((t, l) => t + l.cantidad / r.racionesBase, 0)
const repetidos = (ids: string[]) => ids.filter((id, i) => ids.indexOf(id) !== i)

describe('ingredientes', () => {
  it('cada producto de Mercadona es de un ingrediente que existe y enlaza a su ficha', () => {
    Object.keys(PRODUCTO).forEach(ing)
    for (const [id, p] of [...Object.entries(PRODUCTO), ...[...FRECUENTES, ...OTROS].flatMap((f) => f.productos.map((p) => [f.seccion, p] as const))]) {
      expect(p.nombre.length, 'cabe en la hoja').toBeLessThanOrEqual(80); expect(p.foto, id).toMatch(/images\/[0-9a-f]{32}\.jpe?g\?/); expect(p.enlace, id).toMatch(/^https:\/\/tienda\.mercadona\.es\/product\/[\d.]+\/[a-z0-9-]+$/); expect(p.nombre.trim(), id).toBe(p.nombre) }
    expect(INGREDIENTES.filter((i) => !PRODUCTO[i.id]).map((i) => i.id).sort()).toEqual(['bebida-avena-sin-gluten', 'boniato', 'cuscus-integral', 'pavo-picado'])
  })
  it('tienen ids únicos, sección y alérgenos con nombre, y no se contradicen', () => {
    expect(repetidos(INGREDIENTES.map((i) => i.id))).toEqual([])
    for (const i of INGREDIENTES) {
      expect(NOMBRE_SECCION[i.seccion], i.id).toBeTruthy()
      for (const a of [...i.contiene, ...i.porVerificar]) expect(NOMBRE_ALERGENO[a], i.id).toBeTruthy()
      expect(i.contiene.filter((a) => i.porVerificar.includes(a)), i.id).toEqual([])
    }
  })

  it('declaran los alérgenos evidentes', () => {
    for (const i of INGREDIENTES) {
      if (i.grupo === 'lacteo') expect(i.contiene, i.id).toContain('lacteos')
      if (i.grupo === 'huevo') expect(i.contiene, i.id).toContain('huevo')
      if (i.grupo === 'pescado') expect(i.contiene.some((a) => a === 'pescado' || a === 'crustaceos'), i.id).toBe(true)
      if (i.grupo === 'fruto-seco') expect(i.contiene.some((a) => a === 'frutos-cascara' || a === 'cacahuete'), i.id).toBe(true)
    }
  })
})

describe('recetas', () => {
  it('tienen ids únicos y referencias, cantidades, tiempos y pasos válidos', () => {
    expect(repetidos(RECETAS.map((r) => r.id))).toEqual([])
    for (const r of RECETAS) {
      expect(r.racionesBase, r.id).toBe(2)
      expect(r.tipos.length, r.id).toBeGreaterThan(0)
      expect(repetidos(r.ingredientes.map((l) => l.ingrediente)), r.id).toEqual([])
      for (const l of r.ingredientes) {
        ing(l.ingrediente)
        expect(l.cantidad, `${r.id}/${l.ingrediente}`).toBeGreaterThan(0)
      }
      expect(r.minutosActivos, r.id).toBeGreaterThan(0)
      expect(r.minutosTotales, r.id).toBeGreaterThanOrEqual(r.minutosActivos)
      expect(r.pasos.length, r.id).toBeGreaterThanOrEqual(3)
      expect(r.pasos.length, r.id).toBeLessThanOrEqual(6)
      if (r.diasConserva >= 2) expect(r.aprovechamiento, r.id).toBeTruthy()
    }
  })

  it('tienen etiquetas coherentes con sus ingredientes', () => {
    for (const r of RECETAS) {
      const g = grupos(r)
      const carne = g.has('carne-blanca') || g.has('carne-roja')
      const tiene = (e: Receta['etiquetas'][number]) => r.etiquetas.includes(e)
      expect(tiene('carne'), r.id).toBe(carne)
      expect(tiene('pescado'), r.id).toBe(g.has('pescado'))
      expect(tiene('vegetariana'), r.id).toBe(!carne && !g.has('pescado'))
      expect(tiene('vegana'), r.id).toBe(!carne && !g.has('pescado') && !g.has('huevo') && !g.has('lacteo'))
      expect(tiene('rapida'), r.id).toBe(r.minutosTotales <= 20)
    }
  })

  it('tienen sustituciones aplicables', () => {
    for (const r of RECETAS) {
      for (const s of r.sustituciones) {
        expect(r.ingredientes.some((l) => l.ingrediente === s.de), `${r.id}: ${s.de}`).toBe(true)
        ing(s.a)
        expect(s.a, r.id).not.toBe(s.de)
        expect(s.factor, r.id).toBeGreaterThan(0)
        const original = r.ingredientes.find((l) => l.ingrediente === s.de)!.cantidad
        const nueva = (original * s.factor) / r.racionesBase
        const [min, max] = ing(s.a).unidad === 'ud' ? [0.2, 6] : [3, 260]
        expect(nueva, `${r.id}: ${s.de} → ${s.a}`).toBeGreaterThanOrEqual(min)
        expect(nueva, `${r.id}: ${s.de} → ${s.a}`).toBeLessThanOrEqual(max)
      }
    }
  })

  it('no prometen ausencia de alérgenos en el nombre', () => {
    for (const r of RECETAS) expect(r.nombre, r.id).not.toMatch(/\bapt[oa]\b|\bsin\b/i)
  })

  it('ofrecen cantidad y variedad suficientes', () => {
    const de = (t: TipoComida) => RECETAS.filter((r) => r.tipos.includes(t))
    expect(de('desayuno').length).toBeGreaterThanOrEqual(10)
    expect(de('comida').length).toBeGreaterThanOrEqual(18)
    expect(de('cena').length).toBeGreaterThanOrEqual(16)
    expect(de('comida').filter((r) => r.diasConserva >= 2).length).toBeGreaterThanOrEqual(8)
    for (const t of ['comida', 'cena'] as const) {
      expect(de(t).filter((r) => r.minutosActivos <= 15).length, t).toBeGreaterThanOrEqual(6)
      expect(de(t).filter((r) => r.minutosActivos <= 10).length, t).toBeGreaterThanOrEqual(2)
      expect(de(t).filter((r) => r.coste === 1).length, t).toBeGreaterThanOrEqual(6)
    }
  })

  it.each(TIPOS)('hay alternativas de %s para cada exclusión habitual', (t) => {
    const min = t === 'desayuno' ? 2 : 3
    const lista = RECETAS.filter((r) => r.tipos.includes(t))
    for (const a of ['gluten', 'lacteos', 'huevo', 'pescado', 'crustaceos', 'frutos-cascara', 'soja', 'sesamo'] as Alergeno[])
      // Con gluten cuentan las que traen su propia sustitución: pan, pasta o avena «sin gluten».
      expect(lista.filter((r) => !contiene(r, a) || (a === 'gluten' && resolverConSustituciones(r, { estado: 'indicadas', alergenos: [a], evitar: [], texto: '' }, COCINA.ingredientes))).length, a).toBeGreaterThanOrEqual(min)
    expect(lista.filter((r) => r.etiquetas.includes('vegana')).length).toBeGreaterThanOrEqual(min)
  })
})

describe('menús base', () => {
  it('son cuatro semanas de siete días con recetas del tipo correcto', () => {
    expect(MENUS_BASE.map((m) => m.id)).toEqual(['base-1', 'base-2', 'base-3', 'base-4'])
    for (const m of MENUS_BASE) {
      expect(m.dias.length).toBe(7)
      for (const d of m.dias) for (const t of TIPOS) expect(rec(d[t].receta).tipos, `${m.id}: ${d[t].receta}`).toContain(t)
    }
  })

  it('ningún plato se repite dentro de la semana, tampoco los desayunos, y no hay sobras', () => {
    for (const m of MENUS_BASE) {
      expect(repetidos(m.dias.flatMap((d) => TIPOS.map((t) => d[t].receta))), m.id).toEqual([])
      for (const d of m.dias) for (const t of TIPOS) expect(d[t].sobrasDe, m.id).toBeUndefined()
    }
  })

  it.each(MENUS_BASE)('$id reparte pescado, carne, huevo, verdura y fruta', (m) => {
    const principales = m.dias.flatMap((d) => [rec(d.comida.receta), rec(d.cena.receta)])
    const desayunos = m.dias.map((d) => rec(d.desayuno.receta))
    const todas = [...principales, ...desayunos]
    expect(principales.filter((r) => porRacion(r, ['pescado']) >= 100).length, 'pescado').toBeGreaterThanOrEqual(3)
    const blanca = principales.filter((r) => grupos(r).has('carne-blanca')).length
    const roja = principales.filter((r) => grupos(r).has('carne-roja')).length
    expect(blanca + roja, 'carne').toBeLessThanOrEqual(3)
    expect(roja, 'carne roja').toBeLessThanOrEqual(1)
    expect(todas.reduce((t, r) => t + porRacion(r, ['huevo']), 0), 'huevos').toBeLessThanOrEqual(4)
    for (const r of principales) expect(porRacion(r, ['hortaliza'], ['ajo']), r.id).toBeGreaterThanOrEqual(125)
    expect(desayunos.filter((r) => porRacion(r, ['fruta'], ['limon']) >= 100).length, 'fruta').toBeGreaterThanOrEqual(5)
    expect(todas.filter((r) => porRacion(r, ['fruto-seco']) >= 20).length, 'frutos secos').toBeGreaterThanOrEqual(3)
  })

  it('marcan las fiestas', () => {
    for (const m of MENUS_BASE.slice(0, 2)) {
      expect(rec(m.dias[3]!.cena.receta).etiquetas).toContain('festiva')
      expect(rec(m.dias[4]!.comida.receta).etiquetas).toContain('festiva')
    }
  })
})

it('lo que no comemos no está en ningún menú, receta en uso ni tentempié, ni se ofrece en la compra', () => {
  const fuera = INGREDIENTES.filter((i) => i.retirado).map((i) => i.id)
  expect(fuera.sort()).toEqual(['boniato', 'champinones', 'espinacas', 'gambas-congeladas', 'kiwi', 'merluza-congelada', 'pepino', 'quinoa'])
  const enUso = RECETAS.filter((r) => !r.retirada)
  expect(enUso.flatMap((r) => [...r.ingredientes.map((l) => l.ingrediente), ...r.sustituciones.map((s) => s.a)]).filter((i) => fuera.includes(i))).toEqual([])
  expect(TENTEMPIES.flatMap((t) => t.ingredientes.map((l) => l.ingrediente)).filter((i) => fuera.includes(i))).toEqual([])
  for (const m of MENUS_BASE) for (const d of m.dias) for (const t of TIPOS) expect(rec(d[t].receta).retirada, `${m.id}: ${d[t].receta}`).toBeUndefined()
  const patron = /boniato|quinoa|espinaca|pepino|gamba|kiwi|champi|merluza|\bsetas?\b|verduras? asadas?|asad[ao]s? con verdura/i
  const textos = [...TENTEMPIES.map((t) => t.nombre), ...MENUS_BASE.flatMap((m) => [m.nombre, m.descripcion]),
    ...enUso.flatMap((r) => [r.nombre, ...r.pasos, r.aprovechamiento ?? '', ...r.ingredientes.map((l) => l.nota ?? ''), ...r.sustituciones.flatMap((s) => [s.nota ?? '', ...(s.pasos ?? []).map(([, pone]) => pone)])])]
  expect(textos.filter((t) => patron.test(t))).toEqual([])
  for (const x of ['boniato', 'quinoa', 'espinacas', 'pepino', 'gambas', 'kiwi', 'champiñones', 'merluza']) expect(estanteria([], x), x).toEqual([])
  expect(estanteria([], 'lubina')[0]!.producto?.enlace).toBe('https://tienda.mercadona.es/product/87313/filete-lubina-bandeja')
})

it('no hay legumbres ni judías verdes en ningún ingrediente, receta, menú ni tentempié', () => {
  const patron = /lentej|garbanz|alubia|jud[ií]a|menestra|guisante|haba|soja texturizada|tofu|tempeh|hummus|edamame|altramuz/i
  const textos = [...INGREDIENTES.flatMap((i) => [i.id, i.nombre]), ...TENTEMPIES.flatMap((t) => [t.nombre, t.nota ?? '']), ...MENUS_BASE.map((m) => m.descripcion),
    ...RECETAS.flatMap((r) => [r.id, r.nombre, ...r.pasos, r.aprovechamiento ?? '', ...r.ingredientes.map((l) => l.nota ?? ''), ...r.sustituciones.map((s) => s.nota ?? '')])]
  expect(textos.filter((t) => patron.test(t))).toEqual([])
})

describe('tentempiés', () => {
  it('son al menos seis y usan ingredientes existentes', () => {
    expect(TENTEMPIES.length).toBeGreaterThanOrEqual(6)
    expect(repetidos(TENTEMPIES.map((t) => t.id))).toEqual([])
    for (const t of TENTEMPIES) for (const l of t.ingredientes) ing(l.ingrediente)
  })
})
