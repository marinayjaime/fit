import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { listaCompra, necesidades, ORDEN_SECCIONES, textoCompra, type LineaCompra } from '../dominio/compra.ts'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { conflictos } from '../dominio/menu.ts'
import type { Seccion } from '../dominio/tipos.ts'
import { Boton, Campo, Chips, Hoja, Icono, NavSemana, Vacio } from '../ui/base.tsx'
import { Cabecera, useConexion } from '../ui/marco.tsx'
import { mayuscula, semanaTexto } from './comun.ts'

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
  const lineas = useMemo(() => listaCompra(necesidades(datos.menu, semana, tipos, COCINA), datos.articulos, semana), [datos.menu, datos.articulos, semana, tipos])
  const pendientes = lineas.filter(l => l.estado === 'pendiente' || l.falta)
  const faltan = pendientes.length
  const avisos = conflictos(datos.menu, COCINA).filter((c) => c.tipo === 'falta-racion' && datos.menu.preparaciones.some((p) => p.id === c.preparacion && p.fecha >= semana && p.fecha <= sumarDias(semana, 6)))
  // Mientras se compra entre dos, la lista se pone al día sola.
  useEffect(() => {
    const t = window.setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine) void almacen.cargar(['compra', 'menu']).catch(() => undefined) }, 20_000)
    return () => window.clearInterval(t)
  }, [almacen])
  const marcar = (l: LineaCompra, estado: LineaCompra['estado']) => void almacen.marcarCompra({ semana, articulo: l.articulo, ingrediente: l.articulo?.origen === 'manual' ? null : l.clave, seccion: l.seccion, estado, cubierta: l.necesaria })
  const texto = textoCompra(lineas, NOMBRE_SECCION, `Compra ${semanaTexto(semana)}`)
  const copiar = async () => { try { await navigator.clipboard.writeText(texto); almacen.avisar('Lista copiada. Pégala donde quieras.') } catch { setManual(texto) } }
  const cubiertos = lineas.filter(l => l.estado !== 'pendiente' && !l.falta)
  const pasillos = [
    ...ORDEN_SECCIONES.map((s) => ({ id: s as string, nombre: NOMBRE_SECCION[s], lineas: pendientes.filter((l) => l.seccion === s) })),
    { id: 'listos', nombre: 'En el carro o en casa', lineas: cubiertos },
  ].filter((p) => p.lineas.length > 0)
  const fila = (l: LineaCompra) => {
    const listo = l.estado !== 'pendiente' && !l.falta
    return (
      <div key={l.clave} className={`articulo${listo ? ' listo' : ''}`}>
        <button type="button" className="marcar" role="checkbox" aria-checked={listo} disabled={!conexion} onClick={() => marcar(l, listo ? 'pendiente' : 'carro')}>
          <span className="foto">{COCINA.ingredientes[l.clave] ? <img alt="" width="64" height="64" loading="lazy" src={`${import.meta.env.BASE_URL}volumen/ing-${l.clave}.png`} /> : <Icono n="compra" t={34} />}{listo && <span className="caja"><Icono n="ok" t={18} /></span>}</span>
          <strong className="nom">{mayuscula(l.nombre)}</strong> <span className="num">{l.cantidad.replace(/ (g|kg|ml|l|ud)$/, '\u00a0$1')}</span>
          {l.estado === 'tenemos' && !l.falta && <span className="etiqueta verde">En casa</span>}
          {l.falta && <span className="etiqueta ambar">Ha subido: faltan {l.falta}</span>}{l.basico && l.estado === 'pendiente' && <span className="etiqueta">¿Queda?</span>}
        </button>
        <button type="button" className="opciones" aria-label={`Opciones de ${l.nombre}`} onClick={() => setDetalle(l)}><span aria-hidden="true">•••</span></button>
      </div>
    )
  }
  return (
    <>
      <Cabecera titulo="Compra" color="compra" volver={`/menu?semana=${semana}`} sub={lineas.length ? (faltan ? `Faltan ${faltan} de ${lineas.length}` : 'Lo tenéis todo') : undefined} />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-compra)' }}>
        {lineas.length > 0 && <progress aria-label="Artículos cubiertos" value={cubiertos.length} max={lineas.length} />}
        <NavSemana texto={semanaTexto(semana)} antes={() => setQ({ semana: sumarDias(semana, -7) }, { replace: true })} despues={() => setQ({ semana: sumarDias(semana, 7) }, { replace: true })} />
        {!conexion && <p className="nota ambar">Puedes consultar la última lista guardada. Para marcar artículos hace falta conexión.</p>}
        <div className="fila envuelve acciones-compra"><Boton chico aria-label="Actualizar" onClick={() => void almacen.refrescar().then(() => almacen.avisar('Lista actualizada.', 'info'))} disabled={!conexion}><Icono n="refrescar" t={20} /></Boton><Boton chico onClick={() => void copiar()} disabled={!faltan}>Copiar lista</Boton><Boton chico primario onClick={() => setNuevo(true)} disabled={!conexion}>Añadir artículo</Boton></div>
        {avisos.map((a) => <p key={a.preparacion} className="nota roja">{a.texto} <Link to={`/menu?semana=${semana}`}>Ajustar en el menú</Link></p>)}
        {lineas.length === 0 && <Vacio titulo="No hay nada en la lista"><p>{datos.propuesta ? 'Tu propuesta de menú todavía no está publicada. Al publicarla, aquí aparecerán las cantidades.' : 'La lista sale del menú publicado. También puedes añadir artículos sueltos.'}</p><Link className="boton primario" to={datos.propuesta ? '/menu/propuesta' : `/menu?semana=${semana}`}>{datos.propuesta ? 'Revisar propuesta' : 'Ir al menú'}</Link></Vacio>}
        {pasillos.map(({ id, nombre, lineas: xs }, k) => {
          const abierto = abiertos[id] ?? (todo || (k === 0 && id !== 'listos'))
          return <details key={id} aria-label={nombre} className="pasillo" open={abierto}>
            <summary onClick={(ev) => { ev.preventDefault(); setAbiertos({ ...abiertos, [id]: !abierto }) }}><h2>{nombre} <span className="cuenta">{xs.length}</span></h2>
              {!abierto && <span className="asoma" aria-hidden="true">{xs.filter((l) => COCINA.ingredientes[l.clave]).slice(0, 3).map((l) => <img key={l.clave} alt="" width="34" height="34" src={`${import.meta.env.BASE_URL}volumen/ing-${l.clave}.png`} />)}</span>}</summary>
            {abierto && <div className="estante">{xs.map(fila)}</div>}
          </details>
        })}
        {pasillos.length > 1 && <Boton texto onClick={() => { setTodo(!todo); setAbiertos({}) }}>{todo ? 'Plegar los pasillos' : 'Abrir todos los pasillos'}</Boton>}
        <details className="ficha"><summary>Filtrar por comidas</summary>
        <Chips etiqueta="Comidas incluidas en la lista" valores={tipos} opciones={TIPOS_COMIDA.map((t) => ({ id: t, nombre: NOMBRE_TIPO[t] }))} cambiar={(v) => void almacen.hacer((b) => b.guardar('compra_ajustes', { semana, tipos: v }), ['compra'])} />
        <p className="peq suave">Son nombres genéricos, sin precios ni disponibilidad.</p></details>
      </main>
      {detalle && (
        <Hoja titulo={mayuscula(detalle.nombre)} abierta cerrar={() => setDetalle(null)}>
          {detalle.cantidad && <p><strong className="num">{detalle.cantidad}</strong>{detalle.notaPeso && `. ${detalle.notaPeso}`}{detalle.envase && <><br /><span className="suave">Envase orientativo: {detalle.envase}</span></>}</p>}
          {detalle.recetas.length > 0 && <p className="peq">Para: {detalle.recetas.join(', ')}.</p>}
          <div className="pila g6">
            <Boton primario={detalle.estado === 'pendiente' || !!detalle.falta} disabled={!conexion} onClick={() => { marcar(detalle, 'tenemos'); setDetalle(null) }}>Ya lo tenemos</Boton>
            <Boton disabled={!conexion} onClick={() => { marcar(detalle, 'carro'); setDetalle(null) }}>En el carro</Boton>
            {detalle.estado !== 'pendiente' && <Boton disabled={!conexion} onClick={() => { marcar(detalle, 'pendiente'); setDetalle(null) }}>Volver a ponerlo en la lista</Boton>}
            {detalle.articulo?.origen === 'manual' && <Boton peligro disabled={!conexion} onClick={() => void almacen.hacer((b) => b.borrar('compra_articulos', { id: detalle.articulo!.id }), ['compra'], 'Artículo quitado.').then(() => setDetalle(null))}>Quitar artículo</Boton>}
          </div>
        </Hoja>
      )}
      {nuevo && <NuevoArticulo semana={semana} cerrar={() => setNuevo(false)} />}
      <Hoja titulo="Copiar lista" abierta={manual !== null} cerrar={() => setManual(null)}><p>El navegador no deja copiar automáticamente. Selecciona el texto y cópialo.</p><textarea readOnly aria-label="Lista de la compra" value={manual ?? ''} style={{ minHeight: 300 }} onFocus={(e) => e.target.select()} /></Hoja>
    </>
  )
}

function NuevoArticulo({ semana, cerrar }: { semana: string; cerrar: () => void }) {
  const { almacen } = useFit()
  const [x, setX] = useState({ nombre: '', cantidad: '', seccion: 'otros' as Seccion })
  const [error, setError] = useState<string | null>(null)
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    if (!x.nombre.trim()) { setError('Escribe qué hay que comprar.'); return }
    void almacen.hacer((b) => b.guardar('compra_articulos', { id: uuidNuevo(), semana, origen: 'manual', nombre: x.nombre.trim(), cantidad_texto: x.cantidad.trim() || null, seccion: x.seccion }), ['compra'], 'Artículo añadido.').then((ok) => { if (ok) cerrar() })
  }
  return (
    <Hoja titulo="Añadir artículo" abierta cerrar={cerrar}>
      <form className="pila" onSubmit={guardar} noValidate>
        <Campo etiqueta="Qué" error={error}>{(p) => <input {...p} maxLength={80} value={x.nombre} onChange={(e) => { setX({ ...x, nombre: e.target.value }); setError(null) }} />}</Campo>
        <Campo etiqueta="Cantidad (opcional)">{(p) => <input {...p} maxLength={40} placeholder="2 paquetes" value={x.cantidad} onChange={(e) => setX({ ...x, cantidad: e.target.value })} />}</Campo>
        <Campo etiqueta="Sección">{(p) => <select {...p} value={x.seccion} onChange={(e) => setX({ ...x, seccion: e.target.value as Seccion })}>{ORDEN_SECCIONES.map((s) => <option key={s} value={s}>{NOMBRE_SECCION[s]}</option>)}</select>}</Campo>
        <Boton type="submit" primario ancho>Añadir</Boton>
      </form>
    </Hoja>
  )
}
