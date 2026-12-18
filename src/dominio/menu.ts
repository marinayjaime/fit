import type {
  Alergeno, FechaCivil, HuecoBase, Ingrediente, MenuBase, Modalidad, Presupuesto, Receta, RespuestasNutricion, TipoComida,
} from './tipos.ts'
import { diaSemana, diasDeSemana, diasEntre, INICIO_PROGRAMA, lunesDe, sumarDias } from './fechas.ts'
import { TIPOS_COMIDA } from './cuestionario.ts'
import { uuidDe } from './ids.ts'

/**
 * Menú compartido. Las ediciones son funciones puras Menu → Menu; `diferencias`
 * las convierte en cambios por fila, que la base de datos aplica de una vez.
 */
export interface Comida { id: string; fecha: FechaCivil; tipo: TipoComida; manual: boolean; nota: string; rev: number | null }
export interface Preparacion { id: string; fecha: FechaCivil; tipo: TipoComida; receta: string; raciones: number; rev: number | null }
export type EstadoAsignacion = 'confirmada' | 'provisional' | 'por-verificar' | 'revisar'
export interface Cambio { de: string; a: string }
export interface Asignacion {
  id: string; comida: string; para: string; come: 'casa' | 'fuera'; preparacion: string | null
  raciones: number; sustituciones: Cambio[]; estado: EstadoAsignacion; rev: number | null
}
export interface Menu { comidas: Comida[]; preparaciones: Preparacion[]; asignaciones: Asignacion[] }
export const MENU_VACIO: Menu = { comidas: [], preparaciones: [], asignaciones: [] }

export interface Cocina { ingredientes: Record<string, Ingrediente>; recetas: Record<string, Receta>; menus: MenuBase[] }
export interface PreferenciasCocina { minutos: number; presupuesto: Presupuesto; modalidad: Modalidad }
export type Restricciones = RespuestasNutricion['restricciones']

const copia = (m: Menu): Menu => structuredClone(m)
const red = (n: number) => Math.round(n * 100) / 100

export const idComida = (hogar: string, fecha: FechaCivil, tipo: TipoComida) => uuidDe(`${hogar}|comida|${fecha}|${tipo}`)
const idAsignacion = (comida: string, para: string) => uuidDe(`${comida}|${para}`)

// ───────────── Ingredientes efectivos y restricciones ─────────────

export interface LineaEfectiva { ingrediente: string; cantidad: number; nota?: string; sustituye?: string }

/** Ingredientes de una receta para `raciones`, con las sustituciones aplicadas. */
export function lineasDe(r: Receta, raciones: number, cambios: readonly Cambio[] = []): LineaEfectiva[] {
  return r.ingredientes.map((l) => {
    const c = cambios.find((x) => x.de === l.ingrediente)
    const s = c && r.sustituciones.find((x) => x.de === c.de && x.a === c.a)
    const base = (l.cantidad * raciones) / r.racionesBase
    return s ? { ingrediente: s.a, cantidad: base * s.factor, sustituye: s.de, ...(s.nota ? { nota: s.nota } : {}) }
      : { ingrediente: l.ingrediente, cantidad: base, ...(l.nota ? { nota: l.nota } : {}) }
  })
}

/** Los pasos de la receta tal y como se hacen con esas sustituciones. */
export function pasosDe(r: Receta, cambios: readonly Cambio[]): string[] {
  const retoques = cambios.flatMap((c) => r.sustituciones.find((s) => s.de === c.de && s.a === c.a)?.pasos ?? [])
  return r.pasos.map((p) => retoques.reduce((t, [busca, pone]) => t.replace(busca, () => pone), p).trim()).filter(Boolean)
}

/** Raciones de una preparación que se cocinan igual. Las que se cocinan de más van como la receta; si no son de nadie, `para` está vacío. */
export interface Variante { para: string[]; raciones: number; cambios: Cambio[] }
export function variantesDe(m: Menu, prep: string): Variante[] {
  const r = new Map<string, Variante>()
  for (const a of m.asignaciones.filter((x) => x.preparacion === prep)) {
    const cambios = [...a.sustituciones].sort((x, y) => (x.de < y.de ? -1 : 1))
    const k = JSON.stringify(cambios.map((c) => [c.de, c.a]))
    const v = r.get(k) ?? { para: [], raciones: 0, cambios }
    if (!v.para.includes(a.para)) v.para.push(a.para)
    v.raciones = red(v.raciones + a.raciones)
    r.set(k, v)
  }
  const deMas = red((m.preparaciones.find((p) => p.id === prep)?.raciones ?? 0) - consumo(m, prep))
  if (deMas > 0) { const v = r.get('[]') ?? { para: [], raciones: 0, cambios: [] }; v.raciones = red(v.raciones + deMas); r.set('[]', v) }
  return [...r.values()]
}

/** `para`: de quién es ese ingrediente cuando no lo llevan todas las raciones. Vacío, de la ración de más. */
export interface LineaPreparada extends LineaEfectiva { para: string[] | null }

/**
 * Todo lo que entra en una preparación: cada ración con sus sustituciones y, las que sobran, como la receta.
 * La receta y la compra salen de aquí, para que digan lo mismo. `raciones` recalcula el total sin perder la proporción.
 */
export function lineasDePreparacion(m: Menu, prepId: string, cocina: Cocina, raciones?: number): LineaPreparada[] {
  const p = m.preparaciones.find((x) => x.id === prepId)
  const r = p && cocina.recetas[p.receta]
  if (!p || !r) return []
  const pedidas = consumo(m, p.id)
  // Si falta cocinar, se cuenta lo que de verdad se cocina; el conflicto se avisa en el menú.
  const escala = (pedidas > p.raciones ? p.raciones / pedidas : 1) * (raciones === undefined ? 1 : p.raciones ? raciones / p.raciones : 0)
  const partes = variantesDe(m, p.id)
  const deParte = partes.map((v) => lineasDe(r, v.raciones * escala, v.cambios))
  const suma = new Map<string, LineaPreparada & { partes: Set<number> }>()
  r.ingredientes.forEach((_, i) => partes.forEach((v, k) => {
    const l = deParte[k]![i]!
    const x = suma.get(l.ingrediente)
    if (!x) { suma.set(l.ingrediente, { ...l, para: [...v.para], partes: new Set([k]) }); return }
    x.cantidad += l.cantidad
    x.partes.add(k)
    for (const quien of v.para) if (!x.para!.includes(quien)) x.para!.push(quien)
  }))
  return [...suma.values()].map(({ partes: en, para, ...l }) => ({ ...l, para: en.size === partes.length ? null : para }))
}

export function alergenosDe(r: Receta, cambios: readonly Cambio[], ing: Cocina['ingredientes']): { contiene: Alergeno[]; porVerificar: Alergeno[] } {
  const xs = lineasDe(r, 1, cambios).map((l) => ing[l.ingrediente]!)
  const contiene = [...new Set(xs.flatMap((i) => i.contiene))]
  return { contiene, porVerificar: [...new Set(xs.flatMap((i) => i.porVerificar))].filter((a) => !contiene.includes(a)) }
}

/** Ids de ingredientes incompatibles. Es lo único que se comparte con el hogar, y solo si la persona quiere: sin motivo. */
export function ingredientesEvitados(r: Restricciones, ing: Cocina['ingredientes']): string[] {
  if (r.estado !== 'indicadas') return []
  return Object.values(ing).filter((i) => r.evitar.includes(i.id) || i.contiene.some((a) => r.alergenos.includes(a))).map((i) => i.id).sort()
}

export interface Revision { conflictos: string[]; verificar: string[] }
export function revisarReceta(r: Receta, cambios: readonly Cambio[], restr: Restricciones, ing: Cocina['ingredientes'], extra: readonly string[] = []): Revision {
  const evitados = new Set([...ingredientesEvitados(restr, ing), ...extra])
  const ids = lineasDe(r, 1, cambios).map((l) => l.ingrediente)
  const alergenos = restr.estado === 'indicadas' ? restr.alergenos : []
  return {
    conflictos: ids.filter((i) => evitados.has(i)),
    verificar: ids.filter((i) => !evitados.has(i) && ing[i]!.porVerificar.some((a) => alergenos.includes(a))),
  }
}

export const estadoPara = (rev: Revision, restr: Restricciones): EstadoAsignacion =>
  rev.conflictos.length ? 'revisar' : rev.verificar.length || restr.estado === 'pendiente' ? 'por-verificar' : 'confirmada'

/** El estado que ve la persona: lo que no puede comer se señala aunque el plato aún esté por confirmar. */
export function estadoVisto(a: Asignacion, r: Receta, restr: Restricciones, ing: Cocina['ingredientes']): EstadoAsignacion {
  const rev = revisarReceta(r, a.sustituciones, restr, ing)
  return rev.conflictos.length ? 'revisar' : a.estado === 'provisional' && rev.verificar.length ? 'por-verificar' : a.estado
}

/**
 * Vuelve a revisar mis raciones de `desde` en adelante con las restricciones de ahora. El plato no se cambia: lo que ya
 * no encaja queda por revisar. `antes` son las restricciones con las que se dio por bueno; sin ellas, se vuelve a pedir.
 */
export function revisarRestricciones(m: Menu, usuario: string, restr: Restricciones, cocina: Cocina, desde: FechaCivil, antes?: Restricciones): Menu {
  const fechas = new Map(m.comidas.map((c) => [c.id, c.fecha]))
  const estado = (a: Asignacion, r: Receta): EstadoAsignacion => {
    const rev = revisarReceta(r, a.sustituciones, restr, cocina.ingredientes)
    const nuevo = estadoPara(rev, restr)
    // Lo que tocó otra persona lo tengo que ver yo, aunque encaje.
    if (nuevo === 'revisar' || a.estado === 'provisional') return nuevo === 'revisar' ? nuevo : a.estado
    const previa = antes && revisarReceta(r, a.sustituciones, antes, cocina.ingredientes)
    if (a.estado === 'revisar') return previa?.conflictos.length ? nuevo : 'revisar'
    const comprobado = a.estado === 'confirmada' && !!previa && rev.verificar.every((i) => previa.verificar.includes(i)) && (restr.estado !== 'pendiente' || antes!.estado === 'pendiente')
    return comprobado ? 'confirmada' : nuevo
  }
  return { ...m, asignaciones: m.asignaciones.map((a) => {
    const r = a.para === usuario && a.come === 'casa' && fechas.get(a.comida)! >= desde ? recetaDe(m, a, cocina) : null
    const e = r ? estado(a, r) : a.estado
    return e === a.estado ? a : { ...a, estado: e }
  }) }
}

/** Mis comidas de `desde` en adelante que llevan algo que evito, en orden. */
export interface Choque { fecha: FechaCivil; tipo: TipoComida; ingredientes: string[] }
export function choques(m: Menu, usuario: string, restr: Restricciones, cocina: Cocina, desde: FechaCivil): Choque[] {
  return m.comidas.filter((c) => c.fecha >= desde).flatMap((c) => {
    const a = m.asignaciones.find((x) => x.comida === c.id && x.para === usuario && x.come === 'casa')
    const r = a && recetaDe(m, a, cocina)
    const ingredientes = r ? revisarReceta(r, a.sustituciones, restr, cocina.ingredientes).conflictos : []
    return ingredientes.length ? [{ fecha: c.fecha, tipo: c.tipo, ingredientes }] : []
  }).sort((a, b) => a.fecha.localeCompare(b.fecha) || TIPOS_COMIDA.indexOf(a.tipo) - TIPOS_COMIDA.indexOf(b.tipo))
}

/** Sustituciones del propio catálogo que quitan todos los conflictos, o null si no las hay. */
export function resolverConSustituciones(r: Receta, restr: Restricciones, ing: Cocina['ingredientes'], extra: readonly string[] = []): Cambio[] | null {
  const cambios: Cambio[] = []
  for (const malo of revisarReceta(r, [], restr, ing, extra).conflictos) {
    const s = r.sustituciones.find((x) => x.de === malo && !revisarReceta(r, [...cambios, { de: x.de, a: x.a }], restr, ing, extra).conflictos.some((c) => c === x.a))
    if (!s) return null
    cambios.push({ de: s.de, a: s.a })
  }
  return cambios
}

// ───────────── Criterios de cocina ─────────────

export type NivelPresupuesto = 'ajustado' | 'medio' | 'sin-limite'
/** El rango solo ordena recetas por coste relativo: no calcula precios. Umbrales semanales para el hogar. */
export function nivelPresupuesto(p: Presupuesto): NivelPresupuesto {
  if (p.estado === 'por-decidir') return 'sin-limite'
  return p.max <= 70 ? 'ajustado' : p.max <= 120 ? 'medio' : 'sin-limite'
}
const costeMaximo = (p: Presupuesto) => ({ ajustado: 1, medio: 2, 'sin-limite': 3 })[nivelPresupuesto(p)]

export interface Divergencia { minutos: boolean; presupuesto: boolean; modalidad: boolean }
export function divergencias(a: PreferenciasCocina, b: PreferenciasCocina): Divergencia {
  return { minutos: a.minutos !== b.minutos, presupuesto: JSON.stringify(a.presupuesto) !== JSON.stringify(b.presupuesto), modalidad: a.modalidad !== b.modalidad }
}
/** Punto de partida que encaja con ambos. Siempre editable y con aceptación explícita. */
export function acuerdoSugerido(a: PreferenciasCocina, b: PreferenciasCocina): PreferenciasCocina {
  const pa = a.presupuesto
  const pb = b.presupuesto
  let presupuesto: Presupuesto = pa.estado === 'rango' ? pa : pb
  if (pa.estado === 'rango' && pb.estado === 'rango') {
    const max = Math.min(pa.max, pb.max)
    presupuesto = { estado: 'rango', min: Math.min(max, Math.max(pa.min, pb.min)), max }
  }
  return { minutos: Math.min(a.minutos, b.minutos), presupuesto, modalidad: a.modalidad === b.modalidad ? a.modalidad : 'mixto' }
}

// ───────────── Propuesta ─────────────

export interface EntradaPropuesta {
  hogar: string
  usuario: string
  /** Otras personas del hogar. */
  otros: { id: string; evitar: string[] | null }[]
  desde: FechaCivil
  semanas: FechaCivil[]
  respuestas: RespuestasNutricion
  preferencias: PreferenciasCocina
  actual: Menu
  cocina: Cocina
  /** Añade una ración provisional para quien aún no tenga la suya. Solo si se pide. */
  racionProvisional?: boolean
  /** Vuelve a pensar también los platos de las demás personas, salvo lo cambiado a mano y quien come fuera. Lo suyo queda por confirmar. */
  rehacer?: boolean
  /** Restricciones con las que se aceptaron los platos que ya hay. Sin ellas, sus etiquetas se vuelven a pedir. */
  antes?: Restricciones
}

export interface Propuesta { menu: Menu; avisos: string[]; criterios: string[] }

export function proponerMenu(e: EntradaPropuesta): Propuesta {
  const { cocina, respuestas, preferencias, usuario, hogar } = e
  const { recetas, ingredientes } = cocina
  const restr = respuestas.restricciones
  const deOtros = [...new Set(e.otros.flatMap((o) => o.evitar ?? []))]
  const avisos = new Set<string>()
  const menu = copia(e.actual)
  const fin = sumarDias(e.semanas[e.semanas.length - 1]!, 6)
  const enRango = (f: FechaCivil) => f >= e.desde && f <= fin

  // Parte de cero solo en lo propio que nadie ha ajustado a mano.
  const comidaDe = new Map(menu.comidas.map((c) => [c.id, c]))
  for (const a of menu.asignaciones.filter((x) => x.para === usuario)) {
    const c = comidaDe.get(a.comida)!
    if (enRango(c.fecha) && !c.manual) quitarAsignacion(menu, a.id)
  }
  const ajenas = new Map<string, Asignacion[]>()
  if (e.rehacer) for (const a of menu.asignaciones.filter((x) => x.para !== usuario && x.come === 'casa')) {
    const c = comidaDe.get(a.comida)!
    if (!enRango(c.fecha) || c.manual || !respuestas.comidas[c.tipo]) continue
    ajenas.set(c.id, [...(ajenas.get(c.id) ?? []), { ...a }])
    quitarAsignacion(menu, a.id)
  }
  limpiar(menu, e.actual)

  // Quien se incorpora a un menú ya publicado (cuenta nueva) aprovecha lo que se cocina de más y los platos que
  // quedaron sin nadie al eliminarse una cuenta: así la compra no se duplica.
  const recien = !e.actual.asignaciones.some((a) => a.para === usuario)
  const sueltos = recien ? sinNadie(e.actual) : new Set<string>()
  const libres = (p: Preparacion) => red(p.raciones - consumo(menu, p.id))

  for (const semana of e.semanas) {
    const base = cocina.menus[(((Math.round(diasEntre(INICIO_PROGRAMA, semana) / 7) % cocina.menus.length) + cocina.menus.length) % cocina.menus.length)]!
    const usos = new Map<string, number>()
    const contar = (id: string) => usos.set(id, (usos.get(id) ?? 0) + 1)
    const porHueco = new Map<string, string>()
    /** Lo que se cocinó de más, en el hueco donde se va a comer. */
    const previstas = new Map<string, { fecha: FechaCivil; tipo: TipoComida; prep: string }>()

    for (const fecha of diasDeSemana(semana).filter(enRango)) {
      const dia = diaSemana(fecha)
      for (const tipo of TIPOS_COMIDA) {
        if (!respuestas.comidas[tipo]) continue
        const id = idComida(hogar, fecha, tipo)
        const comida = menu.comidas.find((c) => c.id === id)
        if (comida && menu.asignaciones.some((a) => a.comida === id && a.para === usuario)) continue
        if (!comida) menu.comidas.push({ id, fecha, tipo, manual: false, nota: '', rev: null })
        if (respuestas.fuera[tipo].includes(dia)) {
          menu.asignaciones.push({ id: idAsignacion(id, usuario), comida: id, para: usuario, come: 'fuera', preparacion: null, raciones: 0, sustituciones: [], estado: 'confirmada', rev: null })
          if (!ajenas.has(id)) continue
        }
        // Si quien propone come fuera, el plato es solo para quien se queda en casa.
        const otras = ajenas.get(id) ?? []
        const quien = respuestas.fuera[tipo].includes(dia) ? otras[0]!.para : usuario
        const asignar = (prep: Preparacion | null, cambios: Cambio[], para = usuario) => {
          const rev = prep ? revisarReceta(recetas[prep.receta]!, cambios, restr, ingredientes) : null
          const estado: EstadoAsignacion = para !== usuario ? 'provisional' : rev ? estadoPara(rev, restr) : 'revisar'
          menu.asignaciones.push({ id: idAsignacion(id, para), comida: id, para, come: 'casa', preparacion: prep?.id ?? null, raciones: 1, sustituciones: cambios, estado, rev: null })
          if (prep && !(recien && prep.rev !== null && libres(prep) >= 0)) prep.raciones = red(prep.raciones + 1)
        }
        const completar = (prep: Preparacion) => {
          for (const o of e.otros) {
            if (menu.asignaciones.some((a) => a.comida === id && a.para === o.id)) continue
            const antes = otras.find((a) => a.para === o.id)
            if (!antes && !e.racionProvisional) continue
            const r = recetas[prep.receta]!
            const suyos = antes?.preparacion === prep.id ? antes.sustituciones : resolverConSustituciones(r, { estado: 'indicadas', alergenos: [], evitar: o.evitar ?? [], texto: '' }, ingredientes) ?? []
            asignar(prep, suyos, o.id)
            const a = menu.asignaciones.at(-1)!
            if (!antes) continue
            prep.raciones = red(prep.raciones + antes.raciones - a.raciones)
            a.raciones = antes.raciones
            if (antes.preparacion === prep.id) a.estado = antes.estado
          }
        }

        // 1. Si ya hay un plato publicado para esa comida, sumarse a él; si no encaja, con sustitución.
        const ajena = menu.asignaciones.find((a) => a.comida === id && a.para !== usuario && a.preparacion)
        const suya = ajena ? menu.preparaciones.find((p) => p.id === ajena.preparacion) : menu.preparaciones
          .filter((p) => sueltos.has(p.id) && libres(p) >= 1 && p.fecha <= fecha && (p.fecha === fecha ? p.tipo === tipo : recetas[p.receta]?.tipos.includes(tipo) && diasEntre(p.fecha, fecha) <= recetas[p.receta]!.diasConserva))
          .sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
        if (suya) {
          const cambios = resolverConSustituciones(recetas[suya.receta]!, restr, ingredientes)
          if (cambios) { asignar(suya, cambios); contar(suya.receta); porHueco.set(`${dia}${tipo}`, suya.id); continue }
          avisos.add('En algún plato ya publicado no hay una variante compatible contigo: te proponemos otro para esa comida.')
        }

        // 2. Sobras: del menú base en modo mixto, o del lote abierto al cocinar varias raciones.
        const hueco: HuecoBase = base.dias[dia]![tipo]
        const aprovechar = (prepId: string | undefined): boolean => {
          const p = prepId ? menu.preparaciones.find((x) => x.id === prepId) : undefined
          // Nunca al día siguiente: el mismo plato dos días seguidos cansa.
          if (!p || diasEntre(p.fecha, fecha) < 2 || diasEntre(p.fecha, fecha) > recetas[p.receta]!.diasConserva) return false
          const cambios = resolverConSustituciones(recetas[p.receta]!, restr, ingredientes)
          if (!cambios) return false
          if (quien === usuario) asignar(p, cambios)
          completar(p)
          return true
        }
        const festiva = recetas[hueco.receta]!.etiquetas.includes('festiva')
        if (preferencias.modalidad === 'mixto' && hueco.sobrasDe && aprovechar(porHueco.get(`${hueco.sobrasDe.dia}${hueco.sobrasDe.tipo}`))) continue
        const prevista = previstas.get(id)
        previstas.delete(id)
        if (prevista && aprovechar(prevista.prep)) continue

        // 3. Receta nueva.
        // Cocinar de más: se come a los dos días, en la misma comida, y como mucho hay un plato aprovechado al día.
        const destino = sumarDias(fecha, 2)
        const idDestino = idComida(hogar, destino, tipo)
        const cabeLote = preferencias.modalidad === 'lotes' && tipo !== 'desayuno' && !festiva && enRango(destino) && lunesDe(destino) === semana
          && !respuestas.fuera[tipo].includes(diaSemana(destino)) && !menu.asignaciones.some((a) => a.comida === idDestino) && ![...previstas.values()].some((p) => p.fecha === destino)
        const recetaDePrep = (prep: string | null) => menu.preparaciones.find((p) => p.id === prep)?.receta
        const fechaDe = new Map(menu.comidas.map((c) => [c.id, c.fecha]))
        const comido = [
          ...menu.asignaciones.filter((a) => (a.para === usuario || a.para === quien) && a.preparacion).map((a) => ({ fecha: fechaDe.get(a.comida)!, receta: recetaDePrep(a.preparacion)!, para: a.para })),
          ...[...previstas.values()].map((p) => ({ fecha: p.fecha, receta: recetaDePrep(p.prep)!, para: quien })),
        ]
        const cerca = (dias: number) => new Set(comido.filter((x) => Math.abs(diasEntre(x.fecha, fecha)) <= dias).map((x) => x.receta))
        // Ni dos carnes ni dos pescados el mismo día, contando lo que ya está previsto aprovechar.
        const familiasDia = new Set(comido.filter((x) => x.fecha === fecha).map((x) => familiaDe(recetas[x.receta])))
        // Como mucho tres raciones de carne a la semana, contando la que un lote deja para otro día.
        const deSemana = comido.filter((x) => x.para === quien && lunesDe(x.fecha) === semana).map((x) => x.receta)
        const carnes = deSemana.filter((r) => familiaDe(recetas[r]) === 'carne').length
        const elegida = elegirReceta({ tipo, familiasDia, seguidas: cerca(1), recientes: cerca(2), carnes, deSemana, preferida: hueco.receta, preferencias, restr, deOtros, usos, cocina, paraLote: cabeLote, sueltas: preferencias.modalidad === 'diario' })
        if (!elegida) {
          asignar(null, [])
          avisos.add('Alguna comida no tiene opción compatible en el recetario: queda «Por revisar».')
          continue
        }
        if (elegida.lenta) avisos.add(`Alguna receta compatible supera tus ${preferencias.minutos} min de cocina: era la más rápida disponible.`)
        const prep: Preparacion = { id: idLibre(menu, hogar, fecha, tipo, elegida.receta.id), fecha, tipo, receta: elegida.receta.id, raciones: 0, rev: null }
        menu.preparaciones.push(prep)
        contar(elegida.receta.id)
        porHueco.set(`${dia}${tipo}`, prep.id)
        if (cabeLote && elegida.receta.diasConserva >= 2 && !deSemana.includes(elegida.receta.id) && (familiaDe(elegida.receta) !== 'carne' || carnes + 2 <= MAX_CARNE)) previstas.set(idDestino, { fecha: destino, tipo, prep: prep.id })
        if (quien === usuario) asignar(prep, elegida.cambios)
        completar(prep)
      }
    }
  }
  return { menu: revisarRestricciones(limpiar(menu, e.actual), usuario, restr, cocina, e.desde, e.antes), avisos: [...avisos], criterios: criterios(preferencias, respuestas) }
}

function idLibre(menu: Menu, hogar: string, fecha: FechaCivil, tipo: TipoComida, receta: string): string {
  for (let i = 0; ; i++) {
    const id = uuidDe(`${hogar}|prep|${fecha}|${tipo}|${receta}${i ? `|${i}` : ''}`)
    if (!menu.preparaciones.some((p) => p.id === id)) return id
  }
}

const MAX_CARNE = 3
const familiaDe = (r: Receta | undefined) => (['carne', 'pescado'] as const).find((t) => r?.etiquetas.includes(t)) ?? 'otra'

function elegirReceta(x: {
  tipo: TipoComida; preferida: string; preferencias: PreferenciasCocina; restr: Restricciones; deOtros: string[]; usos: Map<string, number>; cocina: Cocina; paraLote: boolean; sueltas: boolean; familiasDia: ReadonlySet<string>; seguidas: ReadonlySet<string>; recientes: ReadonlySet<string>; carnes: number; deSemana: readonly string[]
}): { receta: Receta; cambios: Cambio[]; lenta: boolean } | null {
  const { recetas, ingredientes } = x.cocina
  const tope = costeMaximo(x.preferencias.presupuesto)
  const todas = Object.values(recetas).filter((r) => !r.retirada && r.tipos.includes(x.tipo) && (!r.etiquetas.includes('festiva') || r.id === x.preferida))
  const limpia = (r: Receta, extra: string[]) => !revisarReceta(r, [], x.restr, ingredientes, extra).conflictos.length
  const rapida = (r: Receta) => r.minutosActivos <= x.preferencias.minutos
  // Mantener la familia del plato base (pescado, carne…) conserva el equilibrio de la semana.
  const deBase = familiaDe(recetas[x.preferida])
  const nota = (r: Receta, cambios: Cambio[]): number[] => [
    x.seguidas.has(r.id) ? 1 : 0,
    // Ningún plato dos veces en la semana: solo se repite lo que se cocina de más a propósito, por lotes.
    x.deSemana.includes(r.id) || (x.usos.get(r.id) ?? 0) > 0 ? 1 : 0,
    Math.max(0, r.coste - tope),
    familiaDe(r) !== 'otra' && x.familiasDia.has(familiaDe(r)) ? 1 : 0,
    familiaDe(r) === 'carne' && x.carnes + (x.paraLote ? 2 : 1) > MAX_CARNE ? 1 : 0,
    x.recientes.has(r.id) ? 1 : 0,
    // Un lote ya son dos raciones: no se abre otro igual la misma semana.
    x.paraLote && x.deSemana.includes(r.id) ? 1 : 0,
    x.paraLote ? (r.diasConserva >= 2 ? 0 : r.diasConserva === 1 ? 1 : 2) : 0,
    (x.usos.get(r.id) ?? 0) > 1 ? 1 : 0,
    x.sueltas && r.minutosActivos > 20 ? 1 : 0,
    // Mejor un plato que ya encaja que uno con sustitución, pero sin caer en repetir el mismo toda la semana.
    cambios.length ? 1 : 0,
    familiaDe(r) === deBase ? 0 : 1,
    x.usos.get(r.id) ?? 0,
    r.id === x.preferida ? 0 : 1,
    r.coste,
  ]
  for (const extra of x.deOtros.length ? [x.deOtros, []] : [[]]) {
    const opciones = todas.filter(rapida).flatMap((r) => {
      const cambios = limpia(r, extra) ? [] : resolverConSustituciones(r, x.restr, ingredientes, extra)
      return cambios ? [{ receta: r, cambios, nota: nota(r, cambios) }] : []
    }).sort((a, b) => {
      for (let i = 0; i < a.nota.length; i++) if (a.nota[i] !== b.nota[i]) return a.nota[i]! - b.nota[i]!
      return a.receta.id < b.receta.id ? -1 : 1
    })
    if (opciones[0]) return { receta: opciones[0].receta, cambios: opciones[0].cambios, lenta: false }
  }
  const lenta = todas.filter((r) => limpia(r, [])).sort((a, b) => a.minutosActivos - b.minutosActivos || (a.id < b.id ? -1 : 1))[0]
  return lenta ? { receta: lenta, cambios: [], lenta: true } : null
}

/** Solo se puede decir si ningún plato choca, tampoco los que se conservan. */
export const SIN_EVITADOS = 'Sin los ingredientes que evitas.'
function criterios(p: PreferenciasCocina, r: RespuestasNutricion): string[] {
  const x = [`Recetas de hasta ${p.minutos} min de trabajo activo.`]
  x.push({ ajustado: 'Primero las recetas de coste bajo, con ingredientes básicos que se repiten.', medio: 'Recetas de coste bajo y medio.', 'sin-limite': 'Sin filtro de coste.' }[nivelPresupuesto(p.presupuesto)])
  x.push({ diario: 'Cada comida se cocina en el momento.', lotes: 'Algunos platos se cocinan dobles y se vuelven a comer a los dos días, nunca al día siguiente.', mixto: 'Algún plato se cocina de más para aprovecharlo otro día.' }[p.modalidad])
  if (r.restricciones.estado === 'indicadas') x.push(SIN_EVITADOS, 'Revisa siempre la etiqueta de cada producto.')
  if (r.restricciones.estado === 'pendiente') x.push('Tus restricciones están sin revisar: los platos quedan «Por verificar».')
  return x
}

// ───────────── Ediciones manuales ─────────────

/** Platos publicados de los que no come nadie: los deja quien elimina su cuenta. */
export const sinNadie = (m: Menu): Set<string> => new Set(m.preparaciones.filter((p) => !m.asignaciones.some((a) => a.preparacion === p.id)).map((p) => p.id))

/**
 * Elimina las preparaciones que este cambio deja sin consumo y las comidas
 * vacías que aún no se han guardado. Lo que ya estaba sin nadie no se toca:
 * solo se quita a propósito.
 */
function limpiar(m: Menu, antes: Menu): Menu {
  const previas = sinNadie(antes)
  m.preparaciones = m.preparaciones.filter((p) => previas.has(p.id) || m.asignaciones.some((a) => a.preparacion === p.id))
  m.comidas = m.comidas.filter((c) => c.rev !== null || m.asignaciones.some((a) => a.comida === c.id))
  return m
}

function quitarAsignacion(m: Menu, id: string): void {
  const a = m.asignaciones.find((x) => x.id === id)
  if (!a) return
  soltar(m, a)
  m.asignaciones = m.asignaciones.filter((x) => x.id !== id)
}

/** Separa una ración de su lote y deja de cocinarla. */
function soltar(m: Menu, a: Asignacion): void {
  const p = m.preparaciones.find((x) => x.id === a.preparacion)
  if (p) p.raciones = red(Math.max(0, p.raciones - a.raciones))
  a.preparacion = null
}

function editar(actual: Menu, comidaId: string, f: (m: Menu, c: Comida) => void): Menu {
  const m = copia(actual)
  const c = m.comidas.find((x) => x.id === comidaId)
  if (!c) return m
  c.manual = true
  f(m, c)
  return limpiar(m, actual)
}

export const consumo = (m: Menu, prep: string): number => red(m.asignaciones.filter((a) => a.preparacion === prep).reduce((s, a) => s + a.raciones, 0))

export function cambiarRaciones(actual: Menu, asigId: string, raciones: number): Menu {
  const a0 = actual.asignaciones.find((a) => a.id === asigId)
  if (!a0) return actual
  return editar(actual, a0.comida, (m) => {
    const a = m.asignaciones.find((x) => x.id === asigId)!
    const p = m.preparaciones.find((x) => x.id === a.preparacion)
    if (p) p.raciones = red(Math.max(0, p.raciones + raciones - a.raciones))
    a.raciones = raciones
  })
}

/** Total que se cocina. Por encima del consumo son raciones extra; por debajo, un conflicto visible. */
export function cambiarTotalCocinado(actual: Menu, prepId: string, raciones: number): Menu {
  const m = copia(actual)
  const p = m.preparaciones.find((x) => x.id === prepId)
  if (p) p.raciones = raciones
  return m
}

export function cambiarFuera(actual: Menu, comidaId: string, para: string, fuera: boolean): Menu {
  return editar(actual, comidaId, (m) => {
    let a = m.asignaciones.find((x) => x.comida === comidaId && x.para === para)
    if (!a) m.asignaciones.push((a = { id: idAsignacion(comidaId, para), comida: comidaId, para, come: 'casa', preparacion: null, raciones: 1, sustituciones: [], estado: 'confirmada', rev: null }))
    if (fuera) {
      soltar(m, a)
      Object.assign(a, { come: 'fuera', raciones: 0, sustituciones: [], estado: 'confirmada' })
      return
    }
    const otra = m.asignaciones.find((x) => x.comida === comidaId && x.para !== para && x.preparacion)
    const p = m.preparaciones.find((x) => x.id === otra?.preparacion)
    Object.assign(a, { come: 'casa', raciones: 1, preparacion: p?.id ?? null, estado: p ? 'confirmada' : 'revisar' })
    if (p) p.raciones = red(p.raciones + 1)
  })
}

/**
 * Cambia la receta en una preparación nueva del mismo día. Si es para varias
 * personas, quien come fuera sigue fuera; si es solo para una, pasa a comer en casa.
 */
export function cambiarReceta(actual: Menu, hogar: string, comidaId: string, receta: string, para: string[]): Menu {
  return editar(actual, comidaId, (m, c) => {
    const id = idLibre(m, hogar, c.fecha, c.tipo, receta)
    const p: Preparacion = { id, fecha: c.fecha, tipo: c.tipo, receta, raciones: 0, rev: null }
    m.preparaciones.push(p)
    for (const quien of para) {
      let a = m.asignaciones.find((x) => x.comida === comidaId && x.para === quien)
      if (a?.come === 'fuera' && para.length > 1) continue
      if (!a) m.asignaciones.push((a = { id: idAsignacion(comidaId, quien), comida: comidaId, para: quien, come: 'casa', preparacion: null, raciones: 1, sustituciones: [], estado: 'confirmada', rev: null }))
      soltar(m, a)
      Object.assign(a, { come: 'casa', preparacion: id, raciones: a.raciones || 1, sustituciones: [], estado: 'confirmada' })
      p.raciones = red(p.raciones + a.raciones)
    }
  })
}

/** Come de un lote ya cocinado: suma una ración a ese lote, no una compra aparte. */
export function usarSobras(actual: Menu, comidaId: string, para: string, prepId: string): Menu {
  return editar(actual, comidaId, (m) => {
    const p = m.preparaciones.find((x) => x.id === prepId)!
    let a = m.asignaciones.find((x) => x.comida === comidaId && x.para === para)
    if (!a) m.asignaciones.push((a = { id: idAsignacion(comidaId, para), comida: comidaId, para, come: 'casa', preparacion: null, raciones: 1, sustituciones: [], estado: 'confirmada', rev: null }))
    soltar(m, a)
    const libres = red(p.raciones - consumo(m, p.id))
    Object.assign(a, { come: 'casa', preparacion: p.id, raciones: a.raciones || 1, sustituciones: [], estado: 'confirmada' })
    if (libres < a.raciones) p.raciones = red(p.raciones + a.raciones - Math.max(0, libres))
  })
}

export function cambiarSustitucion(actual: Menu, asigId: string, de: string, a: string | null): Menu {
  const x = actual.asignaciones.find((y) => y.id === asigId)
  if (!x) return actual
  return editar(actual, x.comida, (m) => {
    const asig = m.asignaciones.find((y) => y.id === asigId)!
    asig.sustituciones = [...asig.sustituciones.filter((s) => s.de !== de), ...(a ? [{ de, a }] : [])]
  })
}

/** Elimina un lote: quien iba a comer de él queda por revisar. */
export function quitarLote(actual: Menu, prepId: string): Menu {
  const m = copia(actual)
  for (const a of m.asignaciones.filter((x) => x.preparacion === prepId)) { a.preparacion = null; a.estado = 'revisar' }
  m.preparaciones = m.preparaciones.filter((p) => p.id !== prepId)
  return limpiar(m, actual)
}

/** Vuelve a calcular el estado de mis raciones tras una edición mía. Si cambia el plato, aplica la sustitución que lo hace compatible. */
export function revisarMias(m: Menu, usuario: string, restr: Restricciones, cocina: Cocina, antes: Menu): Menu {
  const previas = new Map(antes.asignaciones.map((a) => [a.id, JSON.stringify(a)]))
  const platos = new Map(antes.asignaciones.map((a) => [a.id, a.preparacion]))
  for (const a of m.asignaciones) {
    if (a.para !== usuario || a.come !== 'casa' || previas.get(a.id) === JSON.stringify(a)) continue
    const r = recetaDe(m, a, cocina)
    if (r && platos.get(a.id) !== a.preparacion && !a.sustituciones.length) a.sustituciones = resolverConSustituciones(r, restr, cocina.ingredientes) ?? []
    a.estado = r ? estadoPara(revisarReceta(r, a.sustituciones, restr, cocina.ingredientes), restr) : 'revisar'
  }
  return m
}

export function recetaDe(m: Menu, a: Asignacion, cocina: Cocina): Receta | null {
  const p = m.preparaciones.find((x) => x.id === a.preparacion)
  return p ? cocina.recetas[p.receta] ?? null : null
}

/** Copia una semana a otra vacía conservando lotes, raciones y sustituciones. */
export function duplicarSemana(actual: Menu, hogar: string, origen: FechaCivil, destino: FechaCivil): Menu {
  const m = copia(actual)
  const salto = diasEntre(origen, destino)
  const dentro = (f: FechaCivil) => f >= origen && f <= sumarDias(origen, 6)
  const preps = new Map<string, string>()
  for (const p of actual.preparaciones.filter((x) => dentro(x.fecha))) {
    const fecha = sumarDias(p.fecha, salto)
    const id = idLibre(m, hogar, fecha, p.tipo, p.receta)
    preps.set(p.id, id)
    m.preparaciones.push({ ...p, id, fecha, rev: null, raciones: 0 })
  }
  for (const c of actual.comidas.filter((x) => dentro(x.fecha))) {
    const fecha = sumarDias(c.fecha, salto)
    const id = idComida(hogar, fecha, c.tipo)
    if (m.asignaciones.some((a) => a.comida === id)) continue
    if (!m.comidas.some((x) => x.id === id)) m.comidas.push({ id, fecha, tipo: c.tipo, manual: false, nota: c.nota, rev: null })
    for (const a of actual.asignaciones.filter((x) => x.comida === c.id)) {
      const prep = a.preparacion ? preps.get(a.preparacion) ?? null : null
      const p = m.preparaciones.find((x) => x.id === prep)
      if (p) p.raciones = red(p.raciones + a.raciones)
      m.asignaciones.push({ ...a, id: idAsignacion(id, a.para), comida: id, preparacion: prep, estado: a.come === 'casa' && !prep ? 'revisar' : a.estado, rev: null })
    }
  }
  return limpiar(m, actual)
}

// ───────────── Conflictos y diferencias ─────────────

export interface Conflicto { tipo: 'falta-racion' | 'sin-origen' | 'caducado' | 'revisar'; comida: string; asignacion?: string; preparacion?: string; texto: string }

export function conflictos(m: Menu, cocina: Cocina): Conflicto[] {
  const x: Conflicto[] = []
  for (const p of m.preparaciones) {
    const falta = red(consumo(m, p.id) - p.raciones)
    if (falta > 0) {
      const ultima = m.asignaciones.filter((a) => a.preparacion === p.id).map((a) => m.comidas.find((c) => c.id === a.comida)!).sort((a, b) => b.fecha.localeCompare(a.fecha))[0]!
      x.push({ tipo: 'falta-racion', comida: ultima.id, preparacion: p.id, texto: `Se cocinan ${num(p.raciones)} raciones de ${cocina.recetas[p.receta]?.nombre ?? 'esta receta'} y hacen falta ${num(red(p.raciones + falta))}.` })
    }
  }
  for (const a of m.asignaciones) {
    if (a.come !== 'casa') continue
    const c = m.comidas.find((y) => y.id === a.comida)!
    const p = m.preparaciones.find((y) => y.id === a.preparacion)
    if (!p) { x.push({ tipo: 'sin-origen', comida: c.id, asignacion: a.id, texto: 'Esta ración no tiene plato asignado.' }); continue }
    const dias = diasEntre(p.fecha, c.fecha)
    if (dias < 0 || dias > (cocina.recetas[p.receta]?.diasConserva ?? 0))
      x.push({ tipo: 'caducado', comida: c.id, asignacion: a.id, preparacion: p.id, texto: dias < 0 ? 'El lote se cocina después de esta comida.' : `Han pasado ${dias} días desde que se cocinó: mejor prepararlo de nuevo.` })
    if (a.estado === 'revisar') x.push({ tipo: 'revisar', comida: c.id, asignacion: a.id, texto: 'Este plato ha cambiado o no encaja: hay que revisarlo.' })
  }
  return x
}

/** Fila que se quita, con la versión que se estaba viendo: si ha cambiado, el servidor no la borra. */
export interface Quitar { id: string; rev: number | null }
export interface CambiosMenu { preparaciones: Preparacion[]; comidas: Comida[]; asignaciones: Asignacion[]; quitarAsignaciones: Quitar[]; quitarPreparaciones: Quitar[] }

export function diferencias(antes: Menu, despues: Menu): CambiosMenu {
  const cambia = <T extends { id: string; rev: number | null }>(a: T[], b: T[]): T[] => {
    const previo = new Map(a.map((x) => [x.id, x]))
    return b.flatMap((x) => {
      const y = previo.get(x.id)
      if (!y) return [{ ...x, rev: null }]
      return JSON.stringify({ ...y, rev: 0 }) === JSON.stringify({ ...x, rev: 0 }) ? [] : [{ ...x, rev: y.rev }]
    })
  }
  const ordenar = <T extends object>(xs: T[], claves: (keyof T)[]) => xs.map((x) => Object.fromEntries(claves.map((k) => [k, x[k]])) as T)
  const P: (keyof Preparacion)[] = ['id', 'fecha', 'tipo', 'receta', 'raciones', 'rev']
  const C: (keyof Comida)[] = ['id', 'fecha', 'tipo', 'manual', 'nota', 'rev']
  const A: (keyof Asignacion)[] = ['id', 'comida', 'para', 'come', 'preparacion', 'raciones', 'sustituciones', 'estado', 'rev']
  const faltan = (a: Quitar[], b: Quitar[]): Quitar[] => a.filter((x) => !b.some((y) => y.id === x.id)).map(({ id, rev }) => ({ id, rev }))
  return {
    preparaciones: cambia(ordenar(antes.preparaciones, P), ordenar(despues.preparaciones, P)),
    comidas: cambia(ordenar(antes.comidas, C), ordenar(despues.comidas, C)),
    asignaciones: cambia(ordenar(antes.asignaciones, A), ordenar(despues.asignaciones, A)),
    quitarAsignaciones: faltan(antes.asignaciones, despues.asignaciones),
    quitarPreparaciones: faltan(antes.preparaciones, despues.preparaciones),
  }
}

export const sinCambios = (c: CambiosMenu): boolean => Object.values(c).every((x) => x.length === 0)

export const num = (n: number): string => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n)

/** Quita de una propuesta las comidas que la persona no quiere cambiar: vuelven a estar como en `actual`. */
export function excluirDePropuesta(actual: Menu, propuesto: Menu, usuario: string, excluidas: ReadonlySet<string>): Menu {
  if (!excluidas.size) return propuesto
  const m = copia(propuesto)
  for (const id of excluidas) {
    const igual = (a: Asignacion) => actual.asignaciones.some((y) => y.id === a.id && y.para !== usuario && y.preparacion === a.preparacion && y.raciones === a.raciones)
    for (const a of m.asignaciones.filter((x) => x.comida === id && !igual(x))) quitarAsignacion(m, a.id)
    for (const a of actual.asignaciones.filter((x) => x.comida === id && !m.asignaciones.some((y) => y.id === x.id))) {
      const origen = actual.preparaciones.find((p) => p.id === a.preparacion)
      if (origen) {
        let p = m.preparaciones.find((x) => x.id === origen.id)
        if (!p) m.preparaciones.push((p = { ...origen, raciones: 0 }))
        p.raciones = red(p.raciones + a.raciones)
      }
      m.asignaciones.push({ ...a })
    }
    const c = actual.comidas.find((x) => x.id === id)
    if (c) m.comidas = m.comidas.map((x) => (x.id === id ? { ...c } : x))
  }
  return limpiar(m, actual)
}

/** Aplica raciones elegidas en la vista previa sin marcar la comida como ajustada a mano. */
export function conRaciones(m: Menu, usuario: string, raciones: Readonly<Record<string, number>>): Menu {
  const r = copia(m)
  for (const a of r.asignaciones) {
    const n = raciones[a.comida]
    if (a.para !== usuario || a.come !== 'casa' || n === undefined || n === a.raciones) continue
    const p = r.preparaciones.find((x) => x.id === a.preparacion)
    if (p) p.raciones = red(p.raciones + n - a.raciones)
    a.raciones = n
  }
  return r
}
