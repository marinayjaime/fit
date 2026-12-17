import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import { nutricionDe } from '../contenido/nutricion.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import type { LineaCompra } from '../dominio/compra.ts'
import { lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidDe } from '../dominio/ids.ts'
import { conflictos } from '../dominio/menu.ts'
import type { Seccion } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Hoja, Icono, NavSemana, Segmento, Vacio } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { FotoProducto } from '../ui/producto.tsx'
import { compraDe, semanaTexto } from './comun.ts'
import { cosasDe, delMenu as esDelMenu, enCarro, enLista, esExtra, esManual, estanteria, lineasPorComprar, porEstado, porSecciones, type Cosa } from './compra-cosas.ts'

type Vista = 'lista' | 'super'
const unidades = (c: Cosa): number => { const a = c.lineas.find(esExtra); return a ? Math.max(1, Number.parseInt(a.cantidad) || 1) : 0 }

/** Dos momentos: en casa se eligen productos, que van al Carrito; en el súper se marca ahí lo que se va cogiendo. Tocar un producto abre su ficha. */
export function Compra() {
  const { datos, almacen } = useFit()
  const [q, setQ] = useSearchParams()
  const f = hoy()
  const semana = lunesDe(q.get('semana') ?? (f < datos.hogar.inicio ? datos.hogar.inicio : f))
  const { lineas, porComprar, texto: estado } = useMemo(() => compraDe(datos, semana), [datos, semana])
  const elegidas = useMemo(() => cosasDe(lineas).flatMap(porEstado), [lineas])
  // Con la compra a medias se vuelve directamente al Carrito.
  const [inicial] = useState<Vista>(() => (porComprar > 0 && elegidas.some(enCarro) ? 'super' : 'lista'))
  const vista: Vista = q.get('vista') === 'super' ? 'super' : q.get('vista') === 'lista' ? 'lista' : inicial
  const ir = (x: { semana?: string; vista?: Vista }) => setQ({ semana, vista, ...x }, { replace: true })
  const irSemana = (s: string) => { setBuscar(''); ir({ semana: s }) }
  const [buscar, setBuscar] = useState('')
  /** Las secciones empiezan plegadas; las que se abren siguen así al ir y volver del Carrito. */
  const [desplegadas, setDesplegadas] = useState<Seccion[]>([])
  /** El producto abierto y, en el Carrito, los artículos de la tarjeta que se tocó: puede haber otra con lo ya cogido. Las unidades son las que se añadirán. */
  const [abierta, setAbierta] = useState<{ id: string; uds: number; articulos?: string[] } | null>(null)
  const [mantenida, setMantenida] = useState<string | null>(null)
  const buscado = buscar.trim()
  const hallados = useMemo(() => estanteria(lineas, buscado), [lineas, buscado])
  const estantes = useMemo(() => porSecciones(hallados), [hallados])
  const detalle = abierta ? cosasDe(lineas).find((c) => c.id === abierta.id) ?? estanteria(lineas, buscado).find((c) => c.id === abierta.id) : undefined
  const parte = detalle && { ...detalle, lineas: abierta?.articulos ? detalle.lineas.filter((l) => l.articulo && abierta.articulos!.includes(l.articulo.id)) : detalle.lineas }
  const avisos = conflictos(datos.menu, COCINA).filter((c) => c.tipo === 'falta-racion' && datos.menu.preparaciones.some((p) => p.id === c.preparacion && p.fecha >= semana && p.fecha <= sumarDias(semana, 6)))
  // Mientras se compra entre dos, la lista se pone al día sola.
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void almacen.cargar(['compra_articulos', 'compra_ajustes', 'menu_comidas', 'preparaciones', 'asignaciones']).catch(() => undefined) }, 20_000)
    return () => window.clearInterval(t)
  }, [almacen])

  const marcar = (ls: readonly LineaCompra[], estado: LineaCompra['estado']) => { for (const l of ls) void almacen.marcarCompra({ semana, articulo: l.articulo, ingrediente: esManual(l) ? null : l.clave, seccion: l.seccion, estado, cubierta: l.necesaria ?? l.articulo?.cubierta ?? null }) }
  const borrar = (l: LineaCompra) => void almacen.hacer((b) => b.borrar('compra_articulos', { id: l.articulo!.id }))
  // El mismo producto en la misma semana es siempre el mismo artículo, lo añada quien lo añada.
  const poner = (c: Cosa, n: number) => {
    const puesta = c.lineas.find(esExtra)
    if (n < 1) { if (puesta) borrar(puesta); return }
    const envase = c.producto?.envase
    void almacen.hacer((b) => b.guardar('compra_articulos', { id: puesta?.articulo?.id ?? uuidDe(`${datos.hogar.id}|producto|${semana}|${c.id}`), semana, origen: 'manual', nombre: c.nombre, cantidad_texto: envase ? `${n} ${n === 1 ? 'envase' : 'envases'} ${envase}` : `${n} ud`, seccion: c.seccion, estado: 'pendiente' }))
  }
  // El menú ya no lo pide, pero se quiere igual. Es el mismo artículo, con su cantidad: ni cambia de estado ni se mezcla con lo añadido aparte.
  const mantener = (c: Cosa) => { for (const l of c.lineas.filter((x) => x.sobra)) void almacen.hacer((b) => b.guardar('compra_articulos', { id: l.articulo!.id, semana, origen: 'manual', ingrediente_id: l.clave, nombre: c.nombre, cantidad_texto: l.cantidad || null, seccion: l.seccion })) }
  /** Va al Carrito con lo que pide el menú y las unidades elegidas aparte. */
  const anadir = (c: Cosa, uds: number) => { marcar(c.lineas.filter((l) => !esExtra(l)), 'pendiente'); poner(c, uds) }
  const quitar = (c: Cosa) => { for (const l of c.lineas) if (l.articulo) borrar(l) }
  const minimo = (c: Cosa) => (c.lineas.every(esExtra) ? 1 : 0)
  const abrir = (c: Cosa) => setAbierta({ id: c.id, uds: Math.max(minimo(c), unidades(c)), ...(vista === 'super' ? { articulos: c.lineas.flatMap((l) => (l.articulo ? [l.articulo.id] : [])) } : {}) })
  const cerrar = () => { setAbierta(null); setMantenida(null) }

  const tarjeta = (c: Cosa) => {
    const enSuper = vista === 'super'
    const dentro = lineasPorComprar(c).length > 0
    const ls = dentro ? lineasPorComprar(c) : c.lineas
    const marcada = enSuper ? enCarro(c) : dentro
    const sobra = c.lineas.some((l) => l.sobra)
    const falta = ls.find((l) => l.falta)?.falta
    // Lo que pide el menú y cuánto está en su ficha. Aquí, solo las unidades que alguien ha elegido.
    const uds = dentro && ls.every(esExtra) ? unidades(c) : 0
    return (
      <div key={c.id} className={`articulo producto${marcada ? ' puesto' : ''}`} data-menu={esDelMenu(c) || undefined}>
        <button type="button" className="ver" onClick={() => abrir(c)}>
          <span className="foto"><FotoProducto p={c.producto} ingrediente={c.ingrediente} t={80} /></span>
          <span className="solo-lector">Ver </span><strong className="nom">{c.nombre}</strong>{uds > 1 && <span className="num">{uds} ud</span>}
          {sobra && <span className="etiqueta ambar">Ya no lo pide el menú</span>}
          {falta && <span className="etiqueta ambar">Ha subido: faltan {falta}</span>}
          {enSuper && <span className="solo-lector">{marcada ? ', ya cogido' : ', por coger'}</span>}
        </button>
        <button type="button" className="marcar" role="checkbox" aria-checked={marcada} aria-label={c.nombre} onClick={() => (enSuper ? marcar(lineasPorComprar(c), marcada ? 'pendiente' : 'carro') : dentro ? quitar(c) : anadir(c, Math.max(minimo(c), unidades(c))))}>
          <span className={`caja${marcada ? '' : enSuper ? ' hueca' : ' vacia'}`}>{(marcada || !enSuper) && <Icono n={marcada ? 'ok' : 'mas'} t={16} />}</span>
        </button>
      </div>
    )
  }
  const estante = (cosas: Cosa[]) => <div className="estante">{cosas.map(tarjeta)}</div>
  const seccion = (id: string, nombre: string, cosas: Cosa[], cuenta = false) => (
    <section key={id} className="pasillo" aria-label={nombre}><h2>{nombre}{cuenta && <> <span className="cuenta">{cosas.length}</span></>}</h2>{estante(cosas)}</section>
  )
  const plegable = (id: Seccion, cosas: Cosa[]) => {
    const n = cosas.filter((c) => lineasPorComprar(c).length > 0).length
    return (
      <section key={id} className="pasillo" aria-label={NOMBRE_SECCION[id]}>
        <details open={desplegadas.includes(id)} onToggle={(e) => { const si = e.currentTarget.open; setDesplegadas((xs) => [...xs.filter((x) => x !== id), ...(si ? [id] : [])]) }}>
          <summary><h2>{NOMBRE_SECCION[id]}</h2>{n > 0 && <span className="cuenta">{n}<span className="solo-lector"> en el carrito</span></span>}</summary>
          {estante(cosas)}
        </details>
      </section>
    )
  }
  const carro = elegidas.filter(enCarro)
  return (
    <>
      <Cabecera titulo="Compra" color="compra" sub={estado} />
      <main className="contenido compra" style={{ ['--carton' as string]: 'var(--c-compra)' }}>
        <NavSemana texto={semanaTexto(semana)} antes={() => irSemana(sumarDias(semana, -7))} despues={() => irSemana(sumarDias(semana, 7))} />
        <div className="barra-compra">
          <Segmento etiqueta="Qué vais a hacer" valor={vista} opciones={[{ id: 'lista', nombre: 'Productos' }, { id: 'super', nombre: <>Carrito <span className="cuenta">{porComprar}</span></> }]} cambiar={(v) => { ir({ vista: v }); window.scrollTo(0, 0) }} />
        </div>
        {avisos.map((a) => <p key={a.preparacion} className="nota roja">{a.texto} <Link to={`/menu?semana=${semana}`}>Ajustar en el menú</Link></p>)}
        {vista === 'lista' ? <>
          {!lineas.some((l) => !esManual(l)) && <p className="guia">Aún no hay menú esta semana. <Link to={datos.propuesta ? '/menu/propuesta' : `/menu?semana=${semana}`}>{datos.propuesta ? 'Ver el menú propuesto' : 'Ir al menú'}</Link></p>}
          <Campo etiqueta="Buscar">{(c) => <input {...c} type="search" placeholder="Huevos, kéfir…" maxLength={40} value={buscar} onChange={(e) => setBuscar(e.target.value)} />}</Campo>
          {buscado ? hallados.length > 0 && seccion('resultados', 'Resultados', hallados) : estantes.map((e) => plegable(e.seccion, e.cosas))}
          {!hallados.length && <Vacio titulo="No está entre los productos"><Boton onClick={() => setBuscar('')}>Ver todos</Boton></Vacio>}
        </> : elegidas.length === 0 ? <Vacio titulo="El carrito está vacío"><Boton primario onClick={() => ir({ vista: 'lista' })}>Ver productos</Boton></Vacio> : <>
          <progress aria-label="Ya cogido" value={carro.length} max={elegidas.length} />
          <p className="guia">{carro.length === elegidas.length ? 'Ya lo tenéis todo.' : 'Marca el círculo de lo que vayáis cogiendo.'}</p>
          {porSecciones(elegidas.filter((c) => !enCarro(c))).map((e) => seccion(e.seccion, NOMBRE_SECCION[e.seccion], e.cosas, true))}
          {carro.length > 0 && seccion('carro', 'Ya cogido', carro, true)}
        </>}
      </main>
      {abierta && detalle && parte && <Ficha key={detalle.id} cosa={detalle} parte={parte} directo={!!abierta.articulos} uds={abierta.uds} cambiarUds={(uds) => setAbierta({ ...abierta, uds })} mantenida={mantenida === detalle.id} cerrar={cerrar}
        poner={(n) => { poner(detalle, n); setAbierta({ ...abierta, uds: n }) }} mantener={() => { mantener(parte); setMantenida(detalle.id) }} anadir={() => { anadir(detalle, abierta.uds); cerrar() }} quitar={() => { quitar(parte); cerrar() }} />}
    </>
  )
}

const g = (n: number) => `${n.toLocaleString('es-ES', { maximumFractionDigits: 2 })} g`

/** Lo que lleva el producto por 100 g o 100 ml, con su fuente. Lo que la fuente no dice no sale. */
function Nutrientes({ clave }: { clave: string }) {
  const n = nutricionDe(clave)
  if (!n) return <p className="nota">No hay datos nutricionales fiables de este producto. Están en su etiqueta.</p>
  const resto: [string, number | null][] = [['Azúcares', n.azucares], ['Grasas saturadas', n.saturadas], ['Fibra', n.fibra], ['Sal', n.sal]]
  return (
    <section className="pila g6" aria-label="Información nutricional">
      <h3>Por {n.por}{n.preparada && ', ya preparado y sin azúcar'}</h3>
      <dl className="macros"><div><dt>Proteínas</dt><dd>{g(n.proteinas)}</dd></div><div><dt>Hidratos</dt><dd>{g(n.hidratos)}</dd></div><div><dt>Grasas</dt><dd>{g(n.grasas)}</dd></div><div><dt>Energía</dt><dd>{n.kcal} kcal</dd></div></dl>
      <dl className="micros">{resto.map(([k, v]) => v !== null && <div key={k}><dt>{k}</dt><dd>{g(v)}</dd></div>)}</dl>
      <p className="peq suave">{n.etiqueta ? 'Datos de la etiqueta, en ' : 'Valor medio de este alimento, en '}<a href={n.enlace} target="_blank" rel="noopener noreferrer">{n.etiqueta ? 'Open Food Facts' : 'FoodData Central'}</a>.</p>
    </section>
  )
}

interface PropsFicha { cosa: Cosa; parte: Cosa; directo: boolean; uds: number; cambiarUds: (n: number) => void; mantenida: boolean; cerrar: () => void; poner: (n: number) => void; mantener: () => void; anadir: () => void; quitar: () => void }
/** Hasta «Añadir» no se guarda nada. Con el producto ya en el Carrito, o abierto desde ahí, las unidades cambian al momento. */
function Ficha({ cosa, parte, directo, uds, cambiarUds, mantenida, cerrar, poner, mantener, anadir, quitar }: PropsFicha) {
  const dentro = parte.lineas.some(enLista)
  const alMomento = directo || dentro
  const aparte = cosa.lineas.every(esExtra)
  const etiqueta = aparte ? 'Unidades' : esDelMenu(cosa) ? 'Además del menú' : 'Además'
  // Lo ya cogido no cambia de unidades; lo que no tiene ficha de tienda solo se cuenta si no lo pide el menú.
  const contar = aparte ? !dentro || !enCarro(cosa) : !!cosa.producto
  const recetas = [...new Set(parte.lineas.flatMap((l) => l.recetas))]
  return (
    <Hoja titulo={cosa.nombre} abierta cerrar={cerrar}>
      <div className="foto-ficha"><FotoProducto p={cosa.producto} ingrediente={cosa.ingrediente} t={112} /></div>
      {parte.lineas.filter((l) => l.cantidad).map((l) => <p key={l.clave}>{l.necesaria === null ? 'En el carrito: ' : 'El menú pide '}<strong className="num">{l.cantidad}</strong>{l.notaPeso && `. ${l.notaPeso}`}{l.envase && <><br /><span className="suave">Envase orientativo: {l.envase}</span></>}</p>)}
      {/* La hoja sigue abierta y el botón en su sitio: un segundo toque no cae en el producto que hay debajo. */}
      {(parte.lineas.some((l) => l.sobra) || mantenida) && <div className="nota ambar pila g6"><p>Ya no lo pide el menú de esta semana.</p><Boton chico style={{ justifySelf: 'start' }} disabled={mantenida} onClick={mantener}>{mantenida ? 'Se queda en el carrito' : 'Mantener en el carrito'}</Boton></div>}
      <Nutrientes clave={cosa.producto?.numero ?? cosa.ingrediente ?? ''} />
      {contar && <div className="fila"><span style={{ marginRight: 'auto' }}>{etiqueta}{cosa.producto?.envase && <><br /><span className="peq suave">Envase {cosa.producto.envase}</span></>}</span><Contador etiqueta={`${etiqueta}: ${cosa.nombre}`} valor={alMomento ? unidades(cosa) : uds} min={aparte ? 1 : 0} max={20} cambiar={alMomento ? poner : cambiarUds} /></div>}
      {recetas.length > 0 && <div className="pila g6"><h3>Es para</h3><ul>{recetas.map((n) => { const r = Object.values(COCINA.recetas).find((x) => x.nombre === n); return <li key={n}>{r ? <Link className="enlace-fila" to={`/receta/${r.id}`}>{n}<Icono n="der" t={18} /></Link> : n}</li> })}</ul></div>}
      {cosa.producto ? <div className="pila g6"><a className="boton ancho" href={cosa.producto.enlace} target="_blank" rel="noopener noreferrer">Ver precio en Mercadona</a><p className="peq suave">Alérgenos y trazas: mira siempre la etiqueta.</p></div> : <p className="peq suave">Sin ficha de Mercadona.</p>}
      {(dentro || !directo) && <div className="pie-ficha">{dentro ? <Boton ancho onClick={quitar}>Quitar del carrito</Boton> : <Boton primario ancho onClick={anadir}>Añadir</Boton>}</div>}
    </Hoja>
  )
}
