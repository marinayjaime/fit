import { AvisosPlatos, Criterios, SemanaPlatos } from '../ui/semana.tsx'
import { Plato } from '../ui/plato.tsx'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { MODALIDADES, NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { diasDeSemana, esFechaCivil, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import * as M from '../dominio/menu.ts'
import type { Modalidad, Presupuesto } from '../dominio/tipos.ts'
import { Boton, Contador, Opciones } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, previsualizarMenu, semanaTexto } from './comun.ts'
import { CargaCocina } from './VistaPrevia.tsx'

/** Compara la propuesta con lo publicado. Solo al aceptar cambia el menú del hogar y, con él, la compra. */
export function PropuestaMenu() {
  const { datos, yo, almacen } = useFit()
  const ir = useNavigate()
  const [q] = useSearchParams()
  const suelta = q.get('semana')
  const propuesta = suelta ? null : datos.propuesta
  const f = hoy()
  const desde0 = suelta && esFechaCivil(suelta) ? lunesDe(suelta) : propuesta?.desde ?? f
  const desde = desde0 > f ? desde0 : f
  const semanas = propuesta ? Math.max(1, (propuesta.contenido.semanas ?? 4) - Math.round((Date.parse(lunesDe(desde)) - Date.parse(lunesDe(desde0))) / 604_800_000)) : 1
  const otra = datos.miembros.find((p) => p.id !== yo.id)
  const otraLista = datos.cocina.some((c) => c.usuario === otra?.id)
  const [provisional, setProvisional] = useState(false)
  const [excluidas, setExcluidas] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const n = datos.confirmadas!.nutricion
  const mias: M.PreferenciasCocina = { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad }
  const suyas = datos.cocina.find((c) => c.usuario === otra?.id)
  const dif = suyas ? M.divergencias(mias, suyas) : null
  const hayDif = !!dif && (dif.minutos || dif.presupuesto || dif.modalidad)

  const entera = useMemo(() => { const p = previsualizarMenu(datos, yo.id, n, desde, semanas, provisional); return { ...p, menu: M.conRaciones(p.menu, yo.id, propuesta?.contenido.raciones ?? {}) } }, [datos, yo.id, n, desde, semanas, provisional, propuesta])
  const final = useMemo(() => M.excluirDePropuesta(datos.menu, entera.menu, yo.id, new Set(excluidas)), [datos.menu, entera, yo.id, excluidas])
  if (!suelta && !propuesta) return <Navigate to="/menu" replace />

  const firma = (m: M.Menu, c: string, quien: string) => { const a = m.asignaciones.find((x) => x.comida === c && x.para === quien); return !a ? '' : a.come === 'fuera' ? 'Fuera' : `${M.recetaDe(m, a, COCINA)?.nombre ?? 'Por elegir'}${a.sustituciones.length ? ` (con ${a.sustituciones.map((s) => COCINA.ingredientes[s.a]!.nombre).join(', ')})` : ''}${a.raciones !== 1 ? ` ×${M.num(a.raciones)}` : ''}` }
  const filas = entera.menu.comidas.filter((c) => firma(entera.menu, c.id, yo.id) !== firma(datos.menu, c.id, yo.id) || (otra && firma(entera.menu, c.id, otra.id) !== firma(datos.menu, c.id, otra.id))).sort((a, b) => a.fecha.localeCompare(b.fecha) || TIPOS_COMIDA.indexOf(a.tipo) - TIPOS_COMIDA.indexOf(b.tipo))
  const lunes = [...new Set(filas.map((c) => lunesDe(c.fecha)))]
  const publicar = async () => {
    setOcupado(true)
    const ok = await almacen.aplicarMenu(final, 'Menú publicado. La compra ya está al día.', propuesta?.id ?? null)
    setOcupado(false)
    if (ok) void ir(`/menu?semana=${lunesDe(desde)}`, { replace: true })
  }
  return (
    <>
      <Cabecera titulo="Propuesta de menú" color="menu" volver="/menu" sub={semanas > 1 ? `${semanas} semanas desde el ${formatear(desde, 'largo')}` : `Semana del ${semanaTexto(lunesDe(desde))}`} />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-menu)' }}>
        {hayDif && <Acuerdo key={JSON.stringify(datos.acuerdo)} mias={mias} suyas={suyas!} otra={otra!.nombre} dif={dif} />}
        <Criterios textos={entera.criterios}/>
        {entera.avisos.map((a) => <p key={a} className="nota ambar">{a}</p>)}
        {otra && !otraLista && (
          <label className="opcion"><input type="checkbox" checked={provisional} onChange={(e) => setProvisional(e.target.checked)} /><span><strong>Añadir una ración provisional para {otra.nombre}</strong><span className="peq suave">Aún no ha respondido. Se compraría también su parte y la confirmará al entrar.</span></span></label>
        )}
        {filas.length === 0 ? <p className="nota verde">El menú publicado ya coincide con tu propuesta.</p> : <p><strong>{filas.length - excluidas.length}</strong> {filas.length - excluidas.length === 1 ? 'comida cambiará' : 'comidas cambiarán'}. Desmarca las que quieras dejar como están.</p>}
        {lunes.map(l => (
          <section key={l} className="pila ficha semana-propuesta">
            <h2>{semanaTexto(l)}</h2>
            <SemanaPlatos menu={final} semana={l} usuario={yo.id} />
            <AvisosPlatos menu={entera.menu} fechas={diasDeSemana(l)} usuario={yo.id}/>
            <details><summary>Elegir qué comidas cambiar</summary>
            <div className="pila"><CargaCocina menu={final} semana={l} />
              <div className="opciones">{filas.filter((c) => lunesDe(c.fecha) === l).map((c) => {
                const antes = [yo, ...(otra ? [otra] : [])].map((p) => firma(datos.menu, c.id, p.id)).filter(Boolean)
                const asignacion = entera.menu.asignaciones.find(a => a.comida === c.id && a.para === yo.id)
                const estado = asignacion?.estado
                const plato = asignacion && M.recetaDe(entera.menu, asignacion, COCINA)
                return <label key={c.id} className="opcion"><input type="checkbox" checked={!excluidas.includes(c.id)} onChange={(e) => setExcluidas(e.target.checked ? excluidas.filter((x) => x !== c.id) : [...excluidas, c.id])} /><span className="resumen-plato">{plato && <Plato id={plato.id}/>}<span className="peq suave">{mayuscula(formatear(c.fecha, 'medio'))}, {NOMBRE_TIPO[c.tipo].toLowerCase()}</span><br />
                  {[yo, ...(otra ? [otra] : [])].map((p) => { const t = firma(entera.menu, c.id, p.id); return t && <span key={p.id} style={{ display: 'block' }}><b>{p.nombre}:</b> {t}</span> })}
                  {antes.length > 0 && <span className="peq suave">Ahora: {[...new Set(antes)].join(' / ')}</span>}
                  {estado === 'por-verificar' && <span className="etiqueta ambar">Por verificar</span>}{estado === 'revisar' && <span className="etiqueta roja">Por revisar</span>}</span></label>
              })}</div></div>
            </details>
          </section>
        ))}
        <p className="nota">Al publicar, {otra?.nombre ?? 'tu hogar'} verá estos platos, raciones y cambios de ingrediente. Nunca el motivo.</p>
        <Boton className="publicar-menu" primario ancho disabled={ocupado || (hayDif && !datos.acuerdo)} aria-busy={ocupado} onClick={() => void publicar()}>{ocupado ? 'Publicando…' : 'Publicar en el menú'}</Boton>
        {hayDif && !datos.acuerdo && <p className="peq">Antes de publicar, acordad los criterios de cocina de arriba.</p>}
        {propuesta && <Boton texto onClick={() => void almacen.hacer((b) => b.actualizar('propuestas_menu', { estado: 'descartada' }, { id: propuesta.id }), ['propuesta'], 'Propuesta descartada.').then((ok) => { if (ok) void ir('/menu') })}>Descartar la propuesta</Boton>}
        <p className="peq suave">Propuesta hasta el {formatear(sumarDias(lunesDe(desde), semanas * 7 - 1), 'dia-mes')}. Comprobad etiquetas y trazas de los productos que compréis.</p>
      </main>
    </>
  )
}

const presTexto = (p: Presupuesto) => (p.estado === 'rango' ? `${p.min}-${p.max} €` : 'Por decidir')

function Acuerdo({ mias, suyas, otra, dif }: { mias: M.PreferenciasCocina; suyas: M.PreferenciasCocina; otra: string; dif: M.Divergencia }) {
  const { datos, almacen } = useFit()
  const [x, setX] = useState<M.PreferenciasCocina>(datos.acuerdo ?? M.acuerdoSugerido(mias, suyas))
  const [abierto, setAbierto] = useState(!datos.acuerdo)
  if (!abierto) return <div className="nota fila entre envuelve"><span>Acordado: {x.minutos} min, {presTexto(x.presupuesto).toLowerCase()}, {MODALIDADES.find((m) => m.id === x.modalidad)!.nombre.toLowerCase()}.</span><Boton chico onClick={() => setAbierto(true)}>Cambiar</Boton></div>
  const presupuestos = [mias.presupuesto, suyas.presupuesto, M.acuerdoSugerido(mias, suyas).presupuesto].filter((p, i, xs) => xs.findIndex((y) => JSON.stringify(y) === JSON.stringify(p)) === i)
  return (
    <section className="ficha carton pila" aria-labelledby="acuerdo">
      <h2 id="acuerdo">Poneos de acuerdo</h2><p>Habéis respondido distinto. Te sugerimos un punto que encaja con ambos. Cada respuesta se conserva.</p>
      {dif.minutos && <div className="pila g6"><span><strong>Tiempo por receta.</strong> Tú: {mias.minutos} min. {otra}: {suyas.minutos} min.</span><Contador etiqueta="Tiempo acordado" valor={x.minutos} min={10} max={180} paso={5} texto={`${x.minutos} min`} cambiar={(minutos) => setX({ ...x, minutos })} /></div>}
      {dif.presupuesto && <Opciones etiqueta={`Presupuesto. Tú: ${presTexto(mias.presupuesto)}. ${otra}: ${presTexto(suyas.presupuesto)}.`} valor={JSON.stringify(x.presupuesto)} opciones={presupuestos.map((p) => ({ id: JSON.stringify(p), nombre: presTexto(p) }))} cambiar={(p) => setX({ ...x, presupuesto: JSON.parse(p) as Presupuesto })} />}
      {dif.modalidad && <Opciones<Modalidad> etiqueta={`Forma de cocinar. Tú: ${MODALIDADES.find((m) => m.id === mias.modalidad)!.nombre.toLowerCase()}. ${otra}: ${MODALIDADES.find((m) => m.id === suyas.modalidad)!.nombre.toLowerCase()}.`} valor={x.modalidad} opciones={MODALIDADES} cambiar={(modalidad) => setX({ ...x, modalidad })} />}
      <Boton primario ancho onClick={() => void almacen.hacer((b) => b.guardar('cocina_acuerdo', { minutos: x.minutos, presupuesto: x.presupuesto, modalidad: x.modalidad }), ['cocina'], 'Acuerdo guardado.').then((ok) => { if (ok) setAbierto(false) })}>Usar estos criterios</Boton>
    </section>
  )
}
