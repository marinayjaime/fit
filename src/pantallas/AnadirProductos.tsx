import { useMemo, useState, type FormEvent } from 'react'
import { INGREDIENTES, NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import { FRECUENTES, PRODUCTO, type Producto } from '../contenido/mercadona.ts'
import { useFit } from '../datos/sesion.tsx'
import { ORDEN_SECCIONES } from '../dominio/compra.ts'
import { uuidDe, uuidNuevo } from '../dominio/ids.ts'
import type { Seccion } from '../dominio/tipos.ts'
import { Boton, Campo, Hoja, Icono } from '../ui/base.tsx'
import { FotoProducto } from '../ui/producto.tsx'

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
type Opcion = { p: Producto; seccion: Seccion; buscar: string }
const FRECUENTE: Opcion[] = FRECUENTES.flatMap((f) => f.productos.map((p) => ({ p, seccion: f.seccion, buscar: norm(p.nombre) })))
/** Al buscar salen también los ingredientes de las recetas, por su nombre o por el del producto. */
const TODO: Opcion[] = [...FRECUENTE, ...INGREDIENTES.flatMap((i) => { const p = PRODUCTO[i.id]; return p && !FRECUENTE.some((f) => f.p.enlace === p.enlace) ? [{ p, seccion: i.seccion, buscar: norm(`${p.nombre} ${i.nombre}`) }] : [] })]
  .filter((o, i, xs) => xs.findIndex((x) => x.p.enlace === o.p.enlace) === i)

/** `delMenu`: lo que ya piden las recetas de la semana, para no comprarlo dos veces sin querer. */
export function AnadirProductos({ semana, delMenu, cerrar }: { semana: string; delMenu: Map<string, string>; cerrar: () => void }) {
  const { datos, almacen } = useFit()
  const [texto, setTexto] = useState('')
  const buscado = norm(texto.trim())
  const opciones = useMemo(() => (buscado ? TODO.filter((o) => buscado.split(/\s+/).every((x) => o.buscar.includes(x))) : FRECUENTE), [buscado])
  const puestos = new Map(datos.articulos.filter((a) => a.semana === semana && a.origen === 'manual').map((a) => [a.nombre, a]))
  // El mismo producto en la misma semana es siempre el mismo artículo, lo añada quien lo añada.
  const poner = ({ p, seccion }: Opcion, n: number) => {
    const id = puestos.get(p.nombre)?.id ?? uuidDe(`${datos.hogar.id}|producto|${semana}|${p.enlace}`)
    void almacen.hacer((b) => (n < 1 ? b.borrar('compra_articulos', { id }) : b.guardar('compra_articulos', { id, semana, origen: 'manual', nombre: p.nombre, cantidad_texto: `${n} ud`, seccion, estado: 'pendiente' })))
  }
  return (
    <Hoja titulo="Añadir productos" abierta cerrar={cerrar}>
      <Campo etiqueta="Buscar">{(c) => <input {...c} type="search" placeholder="Huevos, kéfir…" value={texto} onChange={(e) => setTexto(e.target.value)} />}</Campo>
      {ORDEN_SECCIONES.map((s) => ({ s, xs: opciones.filter((o) => o.seccion === s) })).filter((g) => g.xs.length > 0).map(({ s, xs }) => (
        <section key={s} className="pila g6" aria-label={NOMBRE_SECCION[s]}><h3>{NOMBRE_SECCION[s]}</h3>
          <div className="estante">{xs.map((o) => {
            const a = puestos.get(o.p.nombre)
            const n = a ? Math.max(1, Number.parseInt(a.cantidadTexto ?? '1') || 1) : 0
            return <div key={o.p.enlace} className={`articulo producto${n ? ' puesto' : ''}`}>
              <button type="button" className="marcar" aria-pressed={n > 0} aria-label={`${n ? 'Quitar' : 'Añadir'} ${o.p.nombre}${delMenu.has(o.p.enlace) ? `. El menú ya pide ${delMenu.get(o.p.enlace)}` : ''}`} onClick={() => poner(o, n ? 0 : 1)}>
                <span className="foto"><FotoProducto p={o.p} />{n > 0 && <span className="caja"><Icono n="ok" t={18} /></span>}</span><strong className="nom">{o.p.nombre}</strong>{delMenu.has(o.p.enlace) && <span className="etiqueta">Del menú: {delMenu.get(o.p.enlace)}</span>}
              </button>
              {n > 0 && <div className="cuantos" role="group" aria-label={`Cantidad de ${o.p.nombre}`}><button type="button" aria-label="Uno menos" onClick={() => poner(o, n - 1)}>−</button><output aria-live="polite">{n}</output><button type="button" aria-label="Uno más" onClick={() => poner(o, n + 1)}>+</button></div>}
            </div>
          })}</div></section>
      ))}
      <OtraCosa key={opciones.length ? '' : texto} semana={semana} texto={opciones.length ? '' : texto.trim()} hecho={() => setTexto('')} />
      <div className="hoja-pie"><Boton primario ancho onClick={cerrar}>Listo</Boton></div>
    </Hoja>
  )
}

/** Para lo que no está entre los productos: se escribe y ya está. */
function OtraCosa({ semana, texto, hecho }: { semana: string; texto: string; hecho: () => void }) {
  const { almacen } = useFit()
  const [x, setX] = useState({ nombre: texto, cantidad: '', seccion: 'otros' as Seccion })
  const [error, setError] = useState<string | null>(null)
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    if (!x.nombre.trim()) { setError('Escribe qué hay que comprar.'); return }
    void almacen.hacer((b) => b.guardar('compra_articulos', { id: uuidNuevo(), semana, origen: 'manual', nombre: x.nombre.trim(), cantidad_texto: x.cantidad.trim() || null, seccion: x.seccion }), 'Artículo añadido.').then((ok) => { if (ok) { setX({ ...x, nombre: '', cantidad: '' }); hecho() } })
  }
  return (
    <details className="ficha" open={!!texto}><summary>Otra cosa</summary>
      <form className="pila" onSubmit={guardar} noValidate>
        <Campo etiqueta="Qué" error={error}>{(p) => <input {...p} maxLength={80} value={x.nombre} onChange={(e) => { setX({ ...x, nombre: e.target.value }); setError(null) }} />}</Campo>
        <Campo etiqueta="Cantidad (opcional)">{(p) => <input {...p} maxLength={40} placeholder="2 paquetes" value={x.cantidad} onChange={(e) => setX({ ...x, cantidad: e.target.value })} />}</Campo>
        <Campo etiqueta="Sección">{(p) => <select {...p} value={x.seccion} onChange={(e) => setX({ ...x, seccion: e.target.value as Seccion })}>{ORDEN_SECCIONES.map((s) => <option key={s} value={s}>{NOMBRE_SECCION[s]}</option>)}</select>}</Campo>
        <Boton type="submit" ancho>Añadir</Boton>
      </form>
    </details>
  )
}
