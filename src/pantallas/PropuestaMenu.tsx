import { AvisosPlatos, Cuidados, SemanaPlatos } from '../ui/semana.tsx'
import { Plato } from '../ui/plato.tsx'
import { useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { diasDeSemana, esFechaCivil, formatear, lunesDe } from '../dominio/fechas.ts'
import * as M from '../dominio/menu.ts'
import { Boton } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Acuerdo } from './Acuerdo.tsx'
import { acuerdoDe, mayuscula, previsualizarMenu, semanaTexto } from './comun.ts'
import { CargaCocina } from './VistaPrevia.tsx'

/** Compara un menú nuevo con el que hay. Solo al aceptarlo cambian el menú de casa y la compra. */
export function PropuestaMenu() {
  const { datos, yo, almacen } = useFit()
  const ir = useNavigate()
  const [q] = useSearchParams()
  const suelta = q.get('semana')
  const propuesta = suelta ? null : datos.propuesta
  const f = hoy()
  const desde0 = suelta && esFechaCivil(suelta) ? lunesDe(suelta) : propuesta?.desde ?? f
  const desde = desde0 > f ? desde0 : f
  // Al rehacer, desde esa semana hasta la última que ya tiene menú.
  const ultima = datos.menu.comidas.reduce((x, c) => (c.fecha > x ? c.fecha : x), desde)
  const semanasHechas = Math.min(4, Math.round((Date.parse(lunesDe(ultima)) - Date.parse(lunesDe(desde))) / 604_800_000) + 1)
  const semanas = propuesta ? Math.max(1, (propuesta.contenido.semanas ?? 4) - Math.round((Date.parse(lunesDe(desde)) - Date.parse(lunesDe(desde0))) / 604_800_000)) : semanasHechas
  const otra = datos.miembros.find((p) => p.id !== yo.id)
  const otraLista = datos.cocina.some((c) => c.usuario === otra?.id)
  const [provisional, setProvisional] = useState(false)
  const [excluidas, setExcluidas] = useState<string[]>([])
  const [ocupado, setOcupado] = useState(false)
  const n = datos.confirmadas!.nutricion
  // Al rehacer, los platos ya se aceptaron con estas mismas restricciones. Un menú a medio guardar, quizá no.
  const antes = suelta ? n.restricciones : undefined
  const pacto = acuerdoDe(datos, yo.id, n)
  const [elegido, setElegido] = useState<M.PreferenciasCocina | null>(null)
  const acuerdo = pacto && (elegido ?? pacto.valor)
  const conAcuerdo = useMemo(() => ({ ...datos, acuerdo: acuerdo ?? datos.acuerdo }), [datos, acuerdo])

  const entera = useMemo(() => { const p = previsualizarMenu(conAcuerdo, yo.id, n, desde, semanas, { provisional, rehacer: !!suelta, hoy: f, antes }); return { ...p, menu: M.conRaciones(p.menu, yo.id, propuesta?.contenido.raciones ?? {}) } }, [conAcuerdo, yo.id, n, desde, semanas, provisional, propuesta, suelta, f, antes])
  // Lo que se deja como estaba también se revisa con las restricciones de ahora.
  const final = useMemo(() => M.revisarRestricciones(M.excluirDePropuesta(datos.menu, entera.menu, yo.id, new Set(excluidas)), yo.id, n.restricciones, COCINA, f, antes), [datos.menu, entera, yo.id, excluidas, n, f, antes])
  const choques = M.choques(final, yo.id, n.restricciones, COCINA, f)
  if (!suelta && !propuesta) return <Navigate to="/menu" replace />

  const firma = (m: M.Menu, c: string, quien: string) => { const a = m.asignaciones.find((x) => x.comida === c && x.para === quien); return !a ? '' : a.come === 'fuera' ? 'Fuera' : `${M.recetaDe(m, a, COCINA)?.nombre ?? 'Por elegir'}${a.sustituciones.length ? ` (con ${a.sustituciones.map((s) => COCINA.ingredientes[s.a]!.nombre).join(', ')})` : ''}${a.raciones !== 1 ? ` ×${M.num(a.raciones)}` : ''}` }
  const filas = entera.menu.comidas.filter((c) => firma(entera.menu, c.id, yo.id) !== firma(datos.menu, c.id, yo.id) || (otra && firma(entera.menu, c.id, otra.id) !== firma(datos.menu, c.id, otra.id))).sort((a, b) => a.fecha.localeCompare(b.fecha) || TIPOS_COMIDA.indexOf(a.tipo) - TIPOS_COMIDA.indexOf(b.tipo))
  const lunes = [...new Set(filas.map((c) => lunesDe(c.fecha)))]
  const publicar = async () => {
    setOcupado(true)
    const ok = await almacen.guardarAcuerdo(acuerdo) && await almacen.aplicarMenu(final, 'Menú guardado.', propuesta?.id ?? null)
    setOcupado(false)
    if (ok) void ir(`/menu?semana=${lunesDe(desde)}`, { replace: true })
  }
  return (
    <>
      <Cabecera titulo="Menú propuesto" color="menu" volver="/menu" sub={semanas > 1 ? `${semanas} semanas desde el ${formatear(desde, 'largo')}` : `Semana del ${semanaTexto(lunesDe(desde))}`} />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-menu)' }}>
        {pacto && <Acuerdo {...pacto} valor={acuerdo!} otra={otra!.nombre} elegir={setElegido} />}
        <Cuidados textos={entera.criterios} choques={choques}/>
        {entera.avisos.map((a) => <p key={a} className="nota ambar">{a}</p>)}
        {otra && !otraLista && (
          <label className="opcion"><input type="checkbox" checked={provisional} onChange={(e) => setProvisional(e.target.checked)} /><span><strong>Contar también con {otra.nombre}</strong><span className="peq suave">Aún no ha respondido. Se cocina también su parte.</span></span></label>
        )}
        {filas.length === 0 ? <p className="nota verde">El menú ya es así: no hay nada que cambiar.</p> : <p><strong>{filas.length - excluidas.length}</strong> {filas.length - excluidas.length === 1 ? 'comida cambiará' : 'comidas cambiarán'}. Desmarca las que quieras dejar como están.</p>}
        {lunes.map(l => (
          <section key={l} className="pila ficha semana-propuesta">
            <h2>{semanaTexto(l)}</h2>
            <SemanaPlatos menu={final} semana={l} usuario={yo.id} />
            <AvisosPlatos menu={final} fechas={diasDeSemana(l)} usuario={yo.id} choques={choques}/>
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
        <p className="nota">Al guardarlo, {otra?.nombre ?? 'la otra persona'} verá estos platos, raciones y cambios de ingrediente. En el menú compartido no aparecen tus notas ni el motivo de tus restricciones.</p>
        <Boton className="publicar-menu" primario ancho disabled={ocupado} aria-busy={ocupado} onClick={() => void publicar()}>{ocupado ? 'Guardando…' : 'Usar este menú'}</Boton>
        {propuesta && <Boton texto onClick={() => void almacen.hacer((b) => b.actualizar('propuestas_menu', { estado: 'descartada' }, { id: propuesta.id }), 'Menú propuesto descartado.').then((ok) => { if (ok) void ir('/menu') })}>Descartar este menú</Boton>}
      </main>
    </>
  )
}
