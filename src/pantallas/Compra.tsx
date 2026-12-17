import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import { PRODUCTO, productoPorNombre, type Producto } from '../contenido/mercadona.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { ORDEN_SECCIONES, textoCompra, type LineaCompra } from '../dominio/compra.ts'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { lunesDe, sumarDias } from '../dominio/fechas.ts'
import { conflictos } from '../dominio/menu.ts'
import { Boton, Chips, Hoja, Icono, NavSemana, Vacio } from '../ui/base.tsx'
import { Cabecera, useConexion } from '../ui/marco.tsx'
import { FotoProducto } from '../ui/producto.tsx'
import { AnadirProductos } from './AnadirProductos.tsx'
import { compraDe, mayuscula, semanaTexto } from './comun.ts'

/** El producto de Mercadona si lo tiene; si no, el nombre del ingrediente. */
const productoDe = (l: LineaCompra): Producto | undefined => PRODUCTO[l.clave] ?? productoPorNombre[l.nombre]
const nombreDe = (l: LineaCompra): string => productoDe(l)?.nombre ?? mayuscula(l.nombre)

export function Compra() {
  const { datos, almacen } = useFit()
  const [q, setQ] = useSearchParams()
  const conexion = useConexion()
  const f = hoy()
  const semana = lunesDe(q.get('semana') ?? (f < datos.hogar.inicio ? datos.hogar.inicio : f))
  const tipos = datos.tiposCompra[semana] ?? TIPOS_COMIDA
  const [nuevo, setNuevo] = useState(false)
  const [detalle, setDetalle] = useState<LineaCompra | null>(null)
  const [manual, setManual] = useState<string | null>(null)
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({})
  const [todo, setTodo] = useState(false)
  const { lineas, pendientes, texto: estado } = useMemo(() => compraDe(datos, semana), [datos, semana])
  const faltan = pendientes.length
  const avisos = conflictos(datos.menu, COCINA).filter((c) => c.tipo === 'falta-racion' && datos.menu.preparaciones.some((p) => p.id === c.preparacion && p.fecha >= semana && p.fecha <= sumarDias(semana, 6)))
  // Mientras se compra entre dos, la lista se pone al día sola.
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void almacen.cargar(['compra_articulos', 'compra_ajustes', 'menu_comidas', 'preparaciones', 'asignaciones']).catch(() => undefined) }, 20_000)
    return () => window.clearInterval(t)
  }, [almacen])
  const marcar = (l: LineaCompra, estado: LineaCompra['estado']) => void almacen.marcarCompra({ semana, articulo: l.articulo, ingrediente: l.articulo?.origen === 'manual' ? null : l.clave, seccion: l.seccion, estado, cubierta: l.necesaria })
  const texto = textoCompra(lineas.map((l) => ({ ...l, nombre: nombreDe(l) })), NOMBRE_SECCION, `Compra ${semanaTexto(semana)}`)
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); almacen.avisar('Lista copiada. Pégala donde quieras.') } catch { setManual(texto) } }
  const cubiertos = lineas.filter(l => l.estado !== 'pendiente' && !l.falta)
  const pasillos = [
    ...ORDEN_SECCIONES.map((s) => ({ id: s as string, nombre: NOMBRE_SECCION[s], lineas: pendientes.filter((l) => l.seccion === s) })),
    { id: 'listos', nombre: 'En el carro o en casa', lineas: cubiertos },
  ].filter((p) => p.lineas.length > 0)
  // Lo que piden las recetas y además se ha añadido a mano sale dos veces: se dice cuál es cuál.
  const nombres = lineas.map(nombreDe)
  const deMas = new Set(nombres.filter((n, i) => nombres.indexOf(n) !== i))
  const fila = (l: LineaCompra) => {
    const listo = l.estado !== 'pendiente' && !l.falta
    return (
      <div key={l.clave} className={`articulo${listo ? ' listo' : ''}`}>
        <button type="button" className="marcar" role="checkbox" aria-checked={listo} onClick={() => marcar(l, listo ? 'pendiente' : 'carro')}>
          <span className="foto"><FotoProducto p={productoDe(l)} ingrediente={l.clave} />{listo && <span className="caja"><Icono n="ok" t={18} /></span>}</span>
          <strong className="nom">{nombreDe(l)}</strong> <span className="num">{l.cantidad.replace(/ (g|kg|ml|l|ud)$/, '\u00a0$1')}</span>
          {deMas.has(nombreDe(l)) && <span className="etiqueta">{l.articulo?.origen === 'manual' ? 'Extra' : 'Del menú'}</span>}
          {l.estado === 'tenemos' && !l.falta && <span className="etiqueta verde">En casa</span>}
          {l.falta && <span className="etiqueta ambar">Ha subido: faltan {l.falta}</span>}{l.basico && l.estado === 'pendiente' && <span className="etiqueta">¿Queda?</span>}
        </button>
        <button type="button" className="opciones" aria-label={`Opciones de ${nombreDe(l)}`} onClick={() => setDetalle(l)}><span aria-hidden="true">•••</span></button>
      </div>
    )
  }
  return (
    <>
      <Cabecera titulo="Compra" color="compra" sub={lineas.length ? estado : undefined} />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-compra)' }}>
        {lineas.length > 0 && <progress aria-label="Artículos cubiertos" value={cubiertos.length} max={lineas.length} />}
        <NavSemana texto={semanaTexto(semana)} antes={() => setQ({ semana: sumarDias(semana, -7) }, { replace: true })} despues={() => setQ({ semana: sumarDias(semana, 7) }, { replace: true })} />
        <div className="fila envuelve acciones-compra"><Boton chico aria-label="Actualizar" onClick={() => { almacen.avisar('Actualizando…', 'info'); void almacen.refrescar().then(() => almacen.avisar('Lista actualizada.', 'info')) }} disabled={!conexion}><Icono n="refrescar" t={20} /></Boton><Boton chico onClick={() => void copiar()} disabled={!faltan}>Copiar lista</Boton><Boton chico primario onClick={() => setNuevo(true)}>Añadir productos</Boton></div>
        {avisos.map((a) => <p key={a.preparacion} className="nota roja">{a.texto} <Link to={`/menu?semana=${semana}`}>Ajustar en el menú</Link></p>)}
        {lineas.length === 0 && <Vacio titulo="No hay nada en la lista"><p>{datos.propuesta ? 'Falta guardar tu menú. Al hacerlo, la lista se llena sola.' : 'La lista se llena sola con lo que pongáis en el menú de esta semana. También puedes añadir cosas sueltas.'}</p><Link className="boton primario" to={datos.propuesta ? '/menu/propuesta' : `/menu?semana=${semana}`}>{datos.propuesta ? 'Ver el menú propuesto' : 'Ir al menú'}</Link></Vacio>}
        {pasillos.map(({ id, nombre, lineas: xs }, k) => {
          const abierto = abiertos[id] ?? (todo || (k === 0 && id !== 'listos'))
          return <details key={id} aria-label={nombre} className="pasillo" open={abierto}>
            <summary onClick={(ev) => { ev.preventDefault(); setAbiertos({ ...abiertos, [id]: !abierto }) }}><h2>{nombre} <span className="cuenta">{xs.length}</span></h2>
              {!abierto && <span className="asoma" aria-hidden="true">{xs.slice(0, 3).map((l) => <FotoProducto key={l.clave} p={productoDe(l)} ingrediente={l.clave} t={34} />)}</span>}</summary>
            {abierto && <div className="estante">{xs.map(fila)}</div>}
          </details>
        })}
        {pasillos.length > 1 && <Boton texto onClick={() => { setTodo(!todo); setAbiertos({}) }}>{todo ? 'Plegar los pasillos' : 'Abrir todos los pasillos'}</Boton>}
        <details className="ficha"><summary>Filtrar por comidas</summary>
        <Chips etiqueta="Comidas incluidas en la lista" valores={tipos} opciones={TIPOS_COMIDA.map((t) => ({ id: t, nombre: NOMBRE_TIPO[t] }))} cambiar={(v) => void almacen.hacer((b) => b.guardar('compra_ajustes', { semana, tipos: v }))} />
        <p className="peq suave">Son productos de Mercadona consultados el 17 de diciembre. Precio, existencias y alérgenos: mira la ficha y la etiqueta.</p></details>
      </main>
      {detalle && (
        <Hoja titulo={nombreDe(detalle)} abierta cerrar={() => setDetalle(null)}>
          {detalle.cantidad && <p><strong className="num">{detalle.cantidad}</strong>{detalle.notaPeso && `. ${detalle.notaPeso}`}{detalle.envase && <><br /><span className="suave">Envase orientativo: {detalle.envase}</span></>}</p>}
          {productoDe(detalle) && <a className="boton ancho" href={productoDe(detalle)!.enlace} target="_blank" rel="noopener noreferrer">Ver precio en Mercadona</a>}
          {detalle.recetas.length > 0 && <div className="pila g6"><h3>Es para</h3><ul>{detalle.recetas.map((n) => { const r = Object.values(COCINA.recetas).find((x) => x.nombre === n); return <li key={n}>{r ? <Link className="enlace-fila" to={`/receta/${r.id}`}>{n}<Icono n="der" t={18} /></Link> : n}</li> })}</ul></div>}
          <div className="pila g6">
            <Boton primario={detalle.estado === 'pendiente' || !!detalle.falta} onClick={() => { marcar(detalle, 'tenemos'); setDetalle(null) }}>Ya lo tenemos</Boton>
            <Boton onClick={() => { marcar(detalle, 'carro'); setDetalle(null) }}>En el carro</Boton>
            {detalle.estado !== 'pendiente' && <Boton onClick={() => { marcar(detalle, 'pendiente'); setDetalle(null) }}>Volver a ponerlo en la lista</Boton>}
            {detalle.articulo?.origen === 'manual' && <Boton peligro onClick={() => void almacen.hacer((b) => b.borrar('compra_articulos', { id: detalle.articulo!.id }), 'Artículo quitado.').then(() => setDetalle(null))}>Quitar artículo</Boton>}
          </div>
        </Hoja>
      )}
      {nuevo && <AnadirProductos semana={semana} delMenu={new Map(lineas.flatMap((l) => { const p = PRODUCTO[l.clave]; return p ? [[p.enlace, l.cantidad]] : [] }))} cerrar={() => setNuevo(false)} />}
      <Hoja titulo="Copiar lista" abierta={manual !== null} cerrar={() => setManual(null)}><p>El navegador no deja copiar automáticamente. Selecciona el texto y cópialo.</p><textarea readOnly aria-label="Lista de la compra" value={manual ?? ''} style={{ minHeight: 300 }} onFocus={(e) => e.target.select()} /></Hoja>
    </>
  )
}
