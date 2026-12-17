import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { ES_DEMO, fechaSimulada, hoy, simularFecha } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { Boton, Icono, type NombreIcono } from './base.tsx'

const PESTANAS: { a: string; nombre: string; icono: NombreIcono; color: string; tambien: string[] }[] = [
  { a: '/hoy', nombre: 'Hoy', icono: 'hoy', color: 'var(--c-neutro)', tambien: [] },
  { a: '/entreno', nombre: 'Entreno', icono: 'entreno', color: 'var(--c-entreno)', tambien: ['/sesion', '/ejercicio'] },
  { a: '/menu', nombre: 'Menú', icono: 'menu', color: 'var(--c-menu)', tambien: ['/receta'] },
  { a: '/compra', nombre: 'Compra', icono: 'compra', color: 'var(--c-compra)', tambien: [] },
  { a: '/progreso', nombre: 'Progreso', icono: 'progreso', color: 'var(--c-progreso)', tambien: [] },
  { a: '/ajustes', nombre: 'Perfil', icono: 'usuario', color: 'var(--c-neutro)', tambien: [] },
]

/** Lo que puede tardar un solo cambio antes de avisar. Google suele contestar en 2-5 segundos. */
const ATASCO_MS = 20_000

/** Mientras se contesta solo hay un camino: el botón de seguir. */
const SIN_BARRA = ['/cuestionario', '/vista-previa']

export function Marco({ children }: { children: ReactNode }) {
  const { carga, pendientes, sincronizando, avisos, almacen, datos, yo } = useFit()
  const { pathname } = useLocation()
  const fallidas = pendientes.filter((p) => p.error).length
  const normales = pendientes.length - fallidas
  const conexion = useConexion()
  const enEspera = normales > 0 && (!conexion || !sincronizando)
  // Con red, cada cambio tarda unos segundos en llegar a la hoja: es lo normal y no se anuncia. Solo se cuenta lo que
  // llegó a quedar pendiente o un cambio que se atasca, y sigue a la vista hasta que la hoja contesta.
  const [anunciado, setAnunciado] = useState(false)
  if (anunciado !== (normales > 0 && (anunciado || enEspera))) setAnunciado(!anunciado)
  const enviando = normales > 0 && !enEspera
  const primero = pendientes.find((p) => !p.error)?.id
  useEffect(() => {
    if (!enviando) return
    const t = window.setTimeout(() => setAnunciado(true), ATASCO_MS)
    return () => window.clearTimeout(t)
  }, [enviando, primero])
  // La barra crece con la letra ampliada: el contenido deja abajo justo el sitio que ocupa.
  const conBarra = datos.confirmadas && !SIN_BARRA.includes(pathname)
  const barra = useRef<HTMLElement>(null)
  useEffect(() => {
    const n = barra.current
    if (!n) return
    const raiz = document.documentElement.style
    const o = new ResizeObserver(() => raiz.setProperty('--alto-barra', `${n.offsetHeight + 12}px`))
    o.observe(n)
    return () => { o.disconnect(); raiz.removeProperty('--alto-barra') }
  }, [conBarra])
  const primera = useRef(true)
  useEffect(() => {
    if (primera.current) { primera.current = false; return }
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true })
  }, [pathname])
  return (
    <div className="app movil">
      <div aria-live="polite">
        {(!conexion || carga === 'copia') && <p className="aviso-red"><Icono n="red" t={20} />Sin conexión. Ves lo último guardado en este móvil.</p>}
        {enEspera && <p className="aviso-red"><Icono n="reloj" t={20} />Pendiente de sincronizar: {normales} {normales === 1 ? 'cambio guardado' : 'cambios guardados'} solo en este móvil.{conexion && <Boton chico onClick={() => void almacen.sincronizar()}>Sincronizar</Boton>}</p>}
        {enviando && anunciado && <p className="aviso-red"><Icono n="refrescar" t={20} />Enviando · {normales === 1 ? 'queda 1 cambio' : `quedan ${normales} cambios`}</p>}
        {fallidas > 0 && <p className="aviso-red"><Icono n="aviso" t={20} />{fallidas === 1 ? 'Un cambio no se ha podido guardar.' : `${fallidas} cambios no se han podido guardar.`} <Link to="/ajustes">Ver en tu perfil</Link></p>}
      </div>
      {children}
      {ES_DEMO && <details className="panel-demo"><summary>Demo · Fecha de prueba</summary><BarraDemo /></details>}
      {conBarra && (
        <nav ref={barra} className="nav" aria-label="Principal"><ul>
          {PESTANAS.map((p) => {
            const activo = pathname.startsWith(p.a) || p.tambien.some((x) => pathname.startsWith(x))
            return <li key={p.a}><NavLink to={p.a} aria-label={p.a === '/ajustes' ? `Perfil de ${yo.nombre}` : undefined} className={activo ? 'activo' : ''} aria-current={activo ? 'page' : undefined} style={{ ['--marca' as string]: p.color }}><Icono n={p.icono} t={26} />{p.nombre}</NavLink></li>
          })}
        </ul></nav>
      )}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.slice(-1).map((a) => <div key={a.id} className={`toast ${a.tipo}`}><span>{a.texto}</span><button type="button" aria-label="Cerrar aviso" onClick={() => almacen.quitarAviso(a.id)}><Icono n="cerrar" t={18} /></button></div>)}
      </div>
    </div>
  )
}

export function useConexion(): boolean {
  const [c, setC] = useState(navigator.onLine)
  useEffect(() => {
    const f = () => setC(navigator.onLine)
    window.addEventListener('online', f)
    window.addEventListener('offline', f)
    return () => { window.removeEventListener('online', f); window.removeEventListener('offline', f) }
  }, [])
  return c
}

type Color = 'entreno' | 'menu' | 'progreso' | 'compra' | 'neutro'
export function Cabecera({ titulo, destacado, sub, color = 'neutro', volver, children }: { titulo: string; destacado?: string; sub?: ReactNode; color?: Color; volver?: string | true; children?: ReactNode }) {
  const ir = useNavigate()
  useEffect(() => { document.title = `${titulo} · FIT` }, [titulo])
  return (
    <header className="cabecera" style={{ ['--carton' as string]: `var(--c-${color})` }}><div>
      <div className="barra">
        {volver ? <button type="button" className="volver" onClick={() => (volver === true ? (window.history.length > 1 ? ir(-1) : ir('/hoy')) : ir(volver))}><Icono n="izq" />Volver</button> : <span className="titular" style={{ fontWeight: 900, fontSize: '1.6rem' }}>FIT</span>}
      </div>
      {destacado ? <div className="fecha-hoy"><h1 tabIndex={-1}>{titulo}</h1><strong>{destacado}</strong></div> : <h1 tabIndex={-1}>{titulo}</h1>}
      {sub && <p>{sub}</p>}
      {children}
    </div></header>
  )
}

export function BarraDemo() {
  const [f, setF] = useState(fechaSimulada() ?? hoy())
  return (
    <div className="demo" role="note">
      <strong>DEMO<span>, datos ficticios</span></strong>
      <input type="date" aria-label="Fecha simulada" value={f} style={{ width: 138 }} onChange={(e) => { if (!e.target.value) return; setF(e.target.value); simularFecha(e.target.value); location.reload() }} />
      {fechaSimulada() && <button type="button" onClick={() => { simularFecha(null); location.reload() }}>Hoy real</button>}
    </div>
  )
}
