import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import { productoPorNombre } from '../contenido/mercadona.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { ORDEN_SECCIONES, textoCompra, type LineaCompra } from '../dominio/compra.ts'
import { lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidDe, uuidNuevo } from '../dominio/ids.ts'
import { conflictos } from '../dominio/menu.ts'
import type { Seccion } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Hoja, Icono, NavSemana, Segmento, Vacio } from '../ui/base.tsx'
import { Cabecera, useConexion } from '../ui/marco.tsx'
import { FotoProducto } from '../ui/producto.tsx'
import { compraDe, semanaTexto } from './comun.ts'
import { cosasDe, enCarro, enLista, esManual, estanteria, lineasPorComprar, nombreDe, porSecciones, type Cosa } from './compra-cosas.ts'

type Vista = 'lista' | 'super'
const espacio = (s: string) => s.replace(/ (g|kg|ml|l|ud)$/, ' $1')
const unidades = (c: Cosa): number => { const a = c.lineas.find(esManual); return a ? Math.max(1, Number.parseInt(a.cantidad) || 1) : 0 }

/** Dos momentos: en casa se toca lo que hace falta; en el súper, lo que entra en el carro. */
export function Compra() {
  const { datos, almacen } = useFit()
  const [q, setQ] = useSearchParams()
  const conexion = useConexion()
  const f = hoy()
  const semana = lunesDe(q.get('semana') ?? (f < datos.hogar.inicio ? datos.hogar.inicio : f))
  const { lineas, porComprar, texto: estado } = useMemo(() => compraDe(datos, semana), [datos, semana])
  const elegidas = useMemo(() => cosasDe(lineas).filter((c) => lineasPorComprar(c).length > 0), [lineas])
  // Con la compra a medias se vuelve directamente al carro.
  const [inicial] = useState<Vista>(() => (porComprar > 0 && elegidas.some(enCarro) ? 'super' : 'lista'))
  const vista: Vista = q.get('vista') === 'super' ? 'super' : q.get('vista') === 'lista' ? 'lista' : inicial
  const ir = (x: { semana?: string; vista?: Vista }) => setQ({ semana, vista, ...x }, { replace: true })
  const [buscar, setBuscar] = useState('')
  const [abierta, setAbierta] = useState<string | null>(null)
  const [manual, setManual] = useState<string | null>(null)
  const estantes = useMemo(() => porSecciones(estanteria(lineas, buscar)), [lineas, buscar])
  const detalle = abierta ? cosasDe(lineas).find((c) => c.id === abierta) : undefined
  const avisos = conflictos(datos.menu, COCINA).filter((c) => c.tipo === 'falta-racion' && datos.menu.preparaciones.some((p) => p.id === c.preparacion && p.fecha >= semana && p.fecha <= sumarDias(semana, 6)))
  // Mientras se compra entre dos, la lista se pone al día sola.
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void almacen.cargar(['compra_articulos', 'compra_ajustes', 'menu_comidas', 'preparaciones', 'asignaciones']).catch(() => undefined) }, 20_000)
    return () => window.clearInterval(t)
  }, [almacen])

  const marcar = (ls: readonly LineaCompra[], estado: LineaCompra['estado']) => { for (const l of ls) void almacen.marcarCompra({ semana, articulo: l.articulo, ingrediente: esManual(l) ? null : l.clave, seccion: l.seccion, estado, cubierta: l.necesaria }) }
  const borrar = (l: LineaCompra) => void almacen.hacer((b) => b.borrar('compra_articulos', { id: l.articulo!.id }))
  // El mismo producto en la misma semana es siempre el mismo artículo, lo añada quien lo añada.
  const poner = (c: Cosa, n: number) => {
    const puesta = c.lineas.find(esManual)
    if (n < 1) { if (puesta) borrar(puesta); return }
    const envase = c.producto?.envase
    void almacen.hacer((b) => b.guardar('compra_articulos', { id: puesta?.articulo?.id ?? uuidDe(`${datos.hogar.id}|producto|${semana}|${c.id}`), semana, origen: 'manual', nombre: c.nombre, cantidad_texto: envase ? `${n} ${n === 1 ? 'envase' : 'envases'} ${envase}` : `${n} ud`, seccion: c.seccion, estado: 'pendiente' }))
  }
  const elegir = (c: Cosa) => {
    const dentro = lineasPorComprar(c).length > 0
    if (!c.lineas.length) poner(c, 1)
    else if (!dentro) marcar(c.lineas, 'pendiente')
    // Un producto del estante se puede volver a tocar: se borra. Lo del menú o lo escrito a mano se queda, sin marcar.
    else for (const l of c.lineas) { if (esManual(l) && productoPorNombre[l.nombre]) borrar(l); else marcar([l], 'tenemos') }
  }

  const texto = textoCompra(lineas.map((l) => ({ ...l, nombre: nombreDe(l) })), NOMBRE_SECCION, `Compra ${semanaTexto(semana)}`)
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); almacen.avisar('Lista copiada. Pégala donde quieras.') } catch { setManual(texto) } }

  const tarjeta = (c: Cosa) => {
    const enSuper = vista === 'super'
    const ls = enSuper ? lineasPorComprar(c) : c.lineas
    const dentro = lineasPorComprar(c).length > 0
    const marcada = enSuper ? enCarro(c) : dentro
    const delMenu = c.lineas.some((l) => !esManual(l))
    const contador = !enSuper && dentro && !delMenu && !!c.producto
    const falta = ls.find((l) => l.falta)?.falta
    return (
      <div key={c.id} className={`articulo producto${marcada ? ' puesto' : ''}${contador ? ' con-cuantos' : ''}`}>
        <button type="button" className="marcar" role="checkbox" aria-checked={marcada} onClick={() => (enSuper ? marcar(lineasPorComprar(c), marcada ? 'pendiente' : 'carro') : elegir(c))}>
          <span className="foto"><FotoProducto p={c.producto} ingrediente={c.ingrediente} />{marcada ? <span className="caja"><Icono n="ok" t={18} /></span> : !enSuper && <span className="caja vacia"><Icono n="mas" t={18} /></span>}</span>
          <strong className="nom">{c.nombre}</strong> {!contador && ls.some((l) => l.cantidad) && <span className="num">{ls.map((l) => espacio(l.cantidad)).filter(Boolean).join(' + ')}</span>}
          {!enSuper && delMenu && <span className="etiqueta">Menú</span>}
          {falta && <span className="etiqueta ambar">Ha subido: faltan {falta}</span>}
          {!enSuper && dentro && c.lineas.some((l) => l.basico && l.estado === 'pendiente') && <span className="etiqueta">¿Queda?</span>}
        </button>
        {c.lineas.length > 0 && <button type="button" className="opciones" aria-label={`Opciones de ${c.nombre}`} onClick={() => setAbierta(c.id)}><span aria-hidden="true">•••</span></button>}
        {contador && <div className="cuantos" role="group" aria-label={`Cantidad de ${c.nombre}`}><button type="button" aria-label={`Uno menos de ${c.nombre}`} onClick={() => poner(c, unidades(c) - 1)}>−</button><output aria-live="polite">{unidades(c)}</output><button type="button" aria-label={`Uno más de ${c.nombre}`} onClick={() => poner(c, unidades(c) + 1)}>+</button></div>}
      </div>
    )
  }
  const seccion = (id: string, nombre: string, cosas: Cosa[], cuenta = false) => (
    <section key={id} id={`seccion-${id}`} className="pasillo" aria-label={nombre}><h2>{nombre}{cuenta && <> <span className="cuenta">{cosas.length}</span></>}</h2><div className="estante">{cosas.map(tarjeta)}</div></section>
  )
  const carro = elegidas.filter(enCarro)
  return (
    <>
      <Cabecera titulo="Compra" color="compra" sub={estado} />
      <main className="contenido compra" style={{ ['--carton' as string]: 'var(--c-compra)' }}>
        <NavSemana texto={semanaTexto(semana)} antes={() => ir({ semana: sumarDias(semana, -7) })} despues={() => ir({ semana: sumarDias(semana, 7) })} />
        <div className="barra-compra">
          <Segmento etiqueta="Qué vais a hacer" valor={vista} opciones={[{ id: 'lista', nombre: 'Hacer la lista' }, { id: 'super', nombre: <>En el súper <span className="cuenta">{porComprar}</span></> }]} cambiar={(v) => { ir({ vista: v }); window.scrollTo(0, 0) }} />
          {vista === 'lista' && !buscar && <div className="saltos" role="group" aria-label="Ir a una sección">{estantes.map((e) => <button key={e.seccion} type="button" onClick={() => document.getElementById(`seccion-${e.seccion}`)?.scrollIntoView()}>{NOMBRE_CORTO[e.seccion]}</button>)}</div>}
        </div>
        {avisos.map((a) => <p key={a.preparacion} className="nota roja">{a.texto} <Link to={`/menu?semana=${semana}`}>Ajustar en el menú</Link></p>)}
        {vista === 'lista' ? <>
          <p className="guia">Toca lo que hace falta. {lineas.some((l) => !esManual(l)) ? 'Lo del menú ya está marcado: quita lo que tengáis en casa.' : <>Aún no hay menú esta semana. <Link to={datos.propuesta ? '/menu/propuesta' : `/menu?semana=${semana}`}>{datos.propuesta ? 'Ver el menú propuesto' : 'Ir al menú'}</Link></>}</p>
          <Campo etiqueta="Buscar">{(c) => <input {...c} type="search" placeholder="Huevos, kéfir…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />}</Campo>
          {estantes.map((e) => seccion(e.seccion, NOMBRE_SECCION[e.seccion], e.cosas))}
          <OtraCosa key={estantes.length ? '' : buscar} semana={semana} texto={estantes.length ? '' : buscar.trim()} hecho={() => setBuscar('')} />
        </> : elegidas.length === 0 ? <Vacio titulo="La lista está vacía"><Boton primario onClick={() => ir({ vista: 'lista' })}>Hacer la lista</Boton></Vacio> : <>
          <progress aria-label="En el carro" value={carro.length} max={elegidas.length} />
          <p className="guia">{carro.length === elegidas.length ? 'Ya está todo en el carro.' : 'Toca lo que metas en el carro.'}</p>
          {porSecciones(elegidas.filter((c) => !enCarro(c))).map((e) => seccion(e.seccion, NOMBRE_SECCION[e.seccion], e.cosas, true))}
          {carro.length > 0 && seccion('carro', 'En el carro', carro, true)}
        </>}
        <details className="ficha"><summary>Más opciones</summary>
          <div className="fila envuelve"><Boton chico onClick={() => void copiar()} disabled={!porComprar}>Copiar lista</Boton><Boton chico onClick={() => { almacen.avisar('Actualizando…', 'info'); void almacen.refrescar().then(() => almacen.avisar('Lista actualizada.', 'info')) }} disabled={!conexion}>Actualizar</Boton></div>
          <p className="peq suave">Son productos de Mercadona consultados el 17 de diciembre. Precio, existencias y alérgenos: mira la ficha y la etiqueta.</p></details>
      </main>
      {detalle && (
        <Hoja titulo={detalle.nombre} abierta cerrar={() => setAbierta(null)}>
          {detalle.lineas.filter((l) => l.cantidad).map((l) => <p key={l.clave}><strong className="num">{l.cantidad}</strong>{l.notaPeso && `. ${l.notaPeso}`}{l.envase && <><br /><span className="suave">Envase orientativo: {l.envase}</span></>}</p>)}
          {detalle.producto && detalle.lineas.some((l) => !esManual(l)) && <div className="fila"><span style={{ marginRight: 'auto' }}>Además del menú</span><Contador etiqueta={`Además del menú: ${detalle.nombre}`} valor={unidades(detalle)} min={0} max={20} cambiar={(n) => poner(detalle, n)} /></div>}
          {detalle.producto && <a className="boton ancho" href={detalle.producto.enlace} target="_blank" rel="noopener noreferrer">Ver precio en Mercadona</a>}
          {detalle.lineas.some((l) => l.recetas.length > 0) && <div className="pila g6"><h3>Es para</h3><ul>{[...new Set(detalle.lineas.flatMap((l) => l.recetas))].map((n) => { const r = Object.values(COCINA.recetas).find((x) => x.nombre === n); return <li key={n}>{r ? <Link className="enlace-fila" to={`/receta/${r.id}`}>{n}<Icono n="der" t={18} /></Link> : n}</li> })}</ul></div>}
          <div className="pila g6">
            {detalle.lineas.some(enLista) && <Boton onClick={() => { marcar(detalle.lineas, 'tenemos'); setAbierta(null) }}>Ya lo tenemos</Boton>}
            {detalle.lineas.some((l) => l.estado !== 'pendiente') && <Boton onClick={() => { marcar(detalle.lineas, 'pendiente'); setAbierta(null) }}>Volver a ponerlo en la lista</Boton>}
            {detalle.lineas.some(esManual) && <Boton peligro onClick={() => { borrar(detalle.lineas.find(esManual)!); setAbierta(null) }}>{detalle.lineas.every(esManual) ? 'Quitar artículo' : 'Quitar lo añadido a mano'}</Boton>}
          </div>
        </Hoja>
      )}
      <Hoja titulo="Copiar lista" abierta={manual !== null} cerrar={() => setManual(null)}><p>El navegador no deja copiar automáticamente. Selecciona el texto y cópialo.</p><textarea readOnly aria-label="Lista de la compra" value={manual ?? ''} style={{ minHeight: 300 }} onFocus={(e) => e.target.select()} /></Hoja>
    </>
  )
}

const NOMBRE_CORTO: Record<Seccion, string> = { ...NOMBRE_SECCION, 'fruta-verdura': 'Fruta', frigorifico: 'Frigorífico', 'carne-pescado': 'Carne y pescado' }

/** Para lo que no está entre los productos: se escribe y ya está. */
function OtraCosa({ semana, texto, hecho }: { semana: string; texto: string; hecho: () => void }) {
  const { almacen } = useFit()
  const [x, setX] = useState({ nombre: texto, cantidad: '', seccion: 'otros' as Seccion })
  const [error, setError] = useState<string | null>(null)
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    if (!x.nombre.trim()) { setError('Escribe qué hay que comprar.'); return }
    void almacen.hacer((b) => b.guardar('compra_articulos', { id: uuidNuevo(), semana, origen: 'manual', nombre: x.nombre.trim(), cantidad_texto: x.cantidad.trim() || null, seccion: x.seccion }), 'Añadido a la lista.').then((ok) => { if (ok) { setX({ ...x, nombre: '', cantidad: '' }); hecho() } })
  }
  return (
    <details className="ficha" open={!!texto}><summary>Añadir otra cosa</summary>
      <form className="pila" onSubmit={guardar} noValidate>
        <Campo etiqueta="Qué" error={error}>{(p) => <input {...p} maxLength={80} value={x.nombre} onChange={(e) => { setX({ ...x, nombre: e.target.value }); setError(null) }} />}</Campo>
        <Campo etiqueta="Cantidad (opcional)">{(p) => <input {...p} maxLength={40} placeholder="2 paquetes" value={x.cantidad} onChange={(e) => setX({ ...x, cantidad: e.target.value })} />}</Campo>
        <Campo etiqueta="Sección">{(p) => <select {...p} value={x.seccion} onChange={(e) => setX({ ...x, seccion: e.target.value as Seccion })}>{ORDEN_SECCIONES.map((s) => <option key={s} value={s}>{NOMBRE_SECCION[s]}</option>)}</select>}</Campo>
        <Boton type="submit" ancho>Añadir</Boton>
      </form>
    </details>
  )
}
