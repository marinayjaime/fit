import { useState } from 'react'
import { Link } from 'react-router'
import type { Datos } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, festivo, formatear, sumarDias } from '../dominio/fechas.ts'
import { estadoSesion, textoVisitas, contarVisitas, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Boton, Campo, Confirmar, Hoja, Icono, Segmento } from '../ui/base.tsx'
import { MiniFigura } from '../ui/figura.tsx'
import { MarcarHecha } from '../ui/hecha.tsx'
import { Letra } from '../ui/letra.tsx'
import { duracion, entrenoDe, mayuscula } from './comun.ts'

type Modo = 'ver' | 'mover' | 'cambiar' | 'visita' | 'corregir'

/** Todo lo que se puede hacer con un día del calendario. */
export function HojaDia({ fecha, inicial = 'ver', cerrar }: { fecha: FechaCivil | null; inicial?: 'ver' | 'visita' | 'cambiar'; cerrar: () => void }) {
  return fecha ? <Contenido key={fecha} fecha={fecha} inicial={inicial} cerrar={cerrar} /> : null
}

function Contenido({ fecha, inicial, cerrar }: { fecha: FechaCivil; inicial: Modo; cerrar: () => void }) {
  const { datos, almacen } = useFit()
  const [modo, setModo] = useState<Modo>(inicial)
  const [elegida, setElegida] = useState<Visita | null>(null)
  const [quitar, setQuitar] = useState<Visita | null>(null)
  const f = hoy()
  const sesion = datos.sesiones.find((s) => s.fecha === fecha)
  const delDia = datos.visitas.filter((v) => v.fecha === fecha)
  const visitaSesion = sesion && datos.visitas.find((v) => v.sesionId === sesion.id)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const estado = sesion && estadoSesion(sesion, f, datos.visitas, enCurso)
  const registrable = fecha <= f && fecha >= datos.hogar.inicio
  const entreno = sesion && entrenoDe(datos, sesion.id)
  // Las del día y, si esta sesión se hizo otro día, también esa.
  const visitas = visitaSesion && !delDia.includes(visitaSesion) ? [...delDia, visitaSesion] : delDia

  if (quitar) {
    const s = datos.sesiones.find((x) => x.id === quitar.sesionId)
    const conSeries = s && datos.series.some((x) => x.entreno === entrenoDe(datos, s.id)?.id)
    return (
      <Confirmar titulo="Desmarcar visita" abierta cerrar={() => setQuitar(null)} si="Desmarcar visita" aceptar={() => void almacen.hacer((b) => b.borrar('visitas', { id: quitar.id }), 'Visita desmarcada.').then(cerrar)}>
        <p>Se quita la asistencia del {formatear(quitar.fecha, 'largo')}.{s && ' La sesión vuelve a quedar pendiente.'}</p>
        {conSeries && <p className="nota">Las series que registraste <strong>se conservan</strong>. Para borrarlas, abre la ficha y usa «Borrar entrenamiento».</p>}
      </Confirmar>
    )
  }
  if (modo === 'mover' && sesion) return <Mover sesion={sesion} cerrar={cerrar} volver={() => setModo('ver')} />
  if (modo === 'cambiar' && sesion) return <Cambiar sesion={sesion} cerrar={cerrar} volver={() => setModo('ver')} />
  if (modo === 'visita') return <VisitaLibre fecha={fecha} cerrar={cerrar} />
  if (modo === 'corregir' && elegida) return <Corregir visita={elegida} cerrar={cerrar} />

  return (
    <Hoja titulo={mayuscula(formatear(fecha, 'largo'))} abierta cerrar={cerrar}>
      {festivo(fecha) && <p className="nota ambar">{festivo(fecha)}: el gimnasio puede tener otro horario.</p>}
      {sesion && (
        <div className="pila">
          <div className="fila" style={{ gap: 14 }}><Letra clase={sesion.contenido.clase} /><div className="crece"><h3>{sesion.contenido.titulo}</h3><p className="peq suave">{NOMBRE_CLASE[sesion.contenido.clase]}, {duracion(sesion.contenido)}{sesion.tipo === 'complementaria' ? '. Complementaria' : ''}</p><EtiquetaEstado estado={estado!} /></div></div>
          {visitaSesion && visitaSesion.fecha !== fecha && <p className="nota">Hecha el {formatear(visitaSesion.fecha, 'largo')}.</p>}
          {estado !== 'realizada' && (
            <>
              <Link className="boton primario" to={`/sesion/${sesion.id}`}>{estado === 'en-curso' ? 'Seguir entrenando' : fecha === f ? 'Empezar entrenamiento' : 'Ver la ficha'}</Link>
              {registrable && <MarcarHecha sesion={sesion} despues={cerrar} />}
              {!entreno && <div className="acciones">
                {otrosEntrenos(datos, sesion, f).length > 0 && <button type="button" onClick={() => setModo('cambiar')}><Icono n="refrescar" /><span>Cambiar entreno</span><Icono n="der" t={18} /></button>}
                <button type="button" onClick={() => setModo('mover')}><Icono n="calendario" /><span>Mover sesión</span><Icono n="der" t={18} /></button>
                <button type="button" onClick={() => void almacen.hacer((b) => b.rpc('omitir_sesion', { p_sesion: sesion.id, p_omitir: estado !== 'omitida' }), estado === 'omitida' ? 'Sesión recuperada.' : 'Sesión omitida. No hace falta recuperarla.').then((ok) => { if (ok) cerrar() })}><Icono n="saltar" /><span>{estado === 'omitida' ? 'Recuperar la sesión' : 'Omitir esta sesión'}</span></button>
              </div>}
            </>
          )}
          {estado === 'realizada' && <Link className="boton" to={`/sesion/${sesion.id}`}>{entreno ? 'Ver lo registrado' : 'Ver la ficha y añadir series'}</Link>}
        </div>
      )}
      {visitas.length > 0 && <div className="pila">
        {delDia.length > 1 && <p className="nota">Este día cuenta como <strong>{textoVisitas(contarVisitas(delDia))}</strong>.</p>}
        {visitas.map((v) => {
          const s = datos.sesiones.find((x) => x.id === v.sesionId)
          const que = `${v.extra ? 'Otra visita' : 'Visita'} ${v.lugar === 'casa' ? 'en casa' : 'al gimnasio'}`
          return (
            <section key={v.id} className="pila g6" aria-label={que}>
              {(visitas.length > 1 || !s || s.id !== sesion?.id) && <div><h3>{que}</h3><p className="peq suave">{s ? `Completa ${NOMBRE_CLASE[s.contenido.clase]} del ${formatear(s.fecha, 'medio')}.` : 'Por tu cuenta. Cuenta como asistencia, pero no completa ninguna sesión del plan si no la eliges.'}</p></div>}
              <MismaVisita v={v} />
              <div className="fila envuelve"><Boton className="crece" onClick={() => { setElegida(v); setModo('corregir') }}>{v.sesionId ? 'Corregir visita' : 'Corregir o elegir sesión'}</Boton><Boton className="crece" onClick={() => setQuitar(v)}>Desmarcar visita</Boton></div>
            </section>
          )
        })}
      </div>}
      {registrable && <div className="acciones"><button type="button" onClick={() => setModo('visita')}><Icono n="mas" /><span>{delDia.length ? 'Apuntar otro entreno' : 'Apuntar un entreno'}</span><Icono n="der" t={18} /></button></div>}
      {!sesion && !visitas.length && !registrable && <p>{fecha > f ? 'No hay sesión. Las visitas se registran el mismo día o después.' : 'El registro empieza con el programa, el 21 de diciembre de 2026.'}</p>}
    </Hoja>
  )
}

const ESTADOS = { planificada: ['Planificada', ''], 'en-curso': ['En curso', 'ambar'], realizada: ['Hecha', 'verde'], omitida: ['Omitida', ''], 'sin-registrar': ['Sin marcar', 'ambar'] } as const
export const EtiquetaEstado = ({ estado }: { estado: keyof typeof ESTADOS }) => <span className={`etiqueta ${ESTADOS[estado][1]}`}>{estado === 'realizada' && <Icono n="ok" t={14} />}{ESTADOS[estado][0]}</span>

/**
 * Los otros entrenos de la semana por los que se puede cambiar el de un día: los que siguen pendientes y son distintos.
 * Cambiar es intercambiar: cada entreno de la semana se sigue haciendo una vez.
 */
export function otrosEntrenos(datos: Datos, sesion: SesionGuardada, f: FechaCivil): SesionGuardada[] {
  const tocada = (s: SesionGuardada) => s.estado === 'omitida' || datos.visitas.some((v) => v.sesionId === s.id) || datos.entrenos.some((e) => e.sesionId === s.id)
  if (sesion.fecha < f || tocada(sesion)) return []
  const libres = datos.sesiones.filter((s) => s.semana === sesion.semana && s.id !== sesion.id && s.fecha >= f && !tocada(s) && s.contenido.titulo !== sesion.contenido.titulo).sort((a, b) => a.fecha.localeCompare(b.fecha))
  return libres.filter((s, k) => libres.findIndex((x) => x.contenido.titulo === s.contenido.titulo) === k)
}

/** Cabecera de las hojas que actúan sobre una sesión: la misma que la del día. */
function QueSesion({ s }: { s: SesionGuardada }) {
  return <div className="fila" style={{ gap: 14 }}><Letra clase={s.contenido.clase} /><div className="crece"><h3>{s.contenido.titulo}</h3><p className="peq suave">{mayuscula(formatear(s.fecha, 'largo'))}</p></div></div>
}
const Cuando = ({ d }: { d: FechaCivil }) => <span className="cuando"><b>{mayuscula(formatear(d, 'medio').slice(0, 3))}</b>{Number(d.slice(8))}</span>

function Cambiar({ sesion, cerrar, volver }: { sesion: SesionGuardada; cerrar: () => void; volver: () => void }) {
  const { datos, almacen } = useFit()
  const otros = otrosEntrenos(datos, sesion, hoy())
  return (
    <Hoja titulo="Cambiar entreno" abierta cerrar={cerrar}>
      <QueSesion s={sesion} />
      {otros.length ? <>
        <h3 className="etq">Cambiar por</h3>
        <ul className="semana-dias" aria-label="Otros entrenos de la semana">
          {otros.map((o) => <li key={o.id}><button type="button" className="con-sesion" aria-label={`Cambiar por ${o.contenido.titulo}`} onClick={() => void almacen.hacer((b) => b.rpc('intercambiar_sesiones', { p_a: sesion.id, p_b: o.id }), 'Entreno cambiado.').then((ok) => { if (ok) cerrar() })}>
            <MiniFigura id={o.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} />
            <span className="crece"><strong>{o.contenido.titulo}</strong><span className="peq suave">{duracion(o.contenido)} · era el {formatear(o.fecha, 'medio')}</span></span>
            <Icono n="refrescar" t={20} /></button></li>)}
        </ul>
        <p className="peq suave">{sesion.contenido.titulo} pasa a ese día.</p>
      </> : <p>No queda otro entreno pendiente esta semana.</p>}
      <Boton texto onClick={volver}>Volver</Boton>
    </Hoja>
  )
}

function Mover({ sesion, cerrar, volver }: { sesion: SesionGuardada; cerrar: () => void; volver: () => void }) {
  const { datos, almacen } = useFit()
  const f = hoy()
  const tocada = (s: SesionGuardada) => datos.visitas.some((v) => v.sesionId === s.id) || datos.entrenos.some((e) => e.sesionId === s.id)
  // Solo los días que quedan: a uno que ya pasó no se puede mover.
  const dias = diasDeSemana(sesion.semana).filter((d) => d !== sesion.fecha && d >= f)
  return (
    <Hoja titulo="Mover sesión" abierta cerrar={cerrar}>
      <QueSesion s={sesion} />
      {dias.length ? <>
        <h3 className="etq">Mover al</h3>
        <ul className="semana-dias" aria-label="Días a los que se puede mover">
          {dias.map((d) => {
            const otra = datos.sesiones.find((s) => s.fecha === d)
            const bloqueada = !!otra && (tocada(otra) || sesion.fecha < f)
            const dia = mayuscula(formatear(d, 'largo'))
            return <li key={d}><button type="button" className={otra ? 'con-sesion' : ''} disabled={bloqueada} aria-label={`${dia}. ${otra ? (bloqueada ? 'Ocupado' : `Intercambiar con ${otra.contenido.titulo}`) : 'Libre'}`} onClick={() => void almacen.hacer((b) => (otra ? b.rpc('intercambiar_sesiones', { p_a: sesion.id, p_b: otra.id }) : b.rpc('mover_sesion', { p_sesion: sesion.id, p_fecha: d })), otra ? 'Sesiones intercambiadas.' : `Sesión movida al ${formatear(d, 'largo')}.`).then((ok) => { if (ok) cerrar() })}>
              <Cuando d={d} />
              {otra && <MiniFigura id={otra.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} />}
              <span className="crece">{otra ? <><strong>{otra.contenido.titulo}</strong><span className="peq suave">{bloqueada ? 'Ocupado' : 'Se intercambian'}</span></> : <strong>Libre</strong>}</span>
              {!bloqueada && <Icono n={otra ? 'refrescar' : 'der'} t={20} />}</button></li>
          })}
        </ul>
      </> : <p>No quedan días esta semana.</p>}
      <Boton texto onClick={volver}>Volver</Boton>
    </Hoja>
  )
}

function SelectorSesion({ valor, cambiar, fecha, actual }: { valor: string; cambiar: (v: string) => void; fecha: FechaCivil; actual?: string | null }) {
  const { datos } = useFit()
  const libres = datos.sesiones.filter((s) => s.id === actual || (!datos.visitas.some((v) => v.sesionId === s.id) && s.fecha >= sumarDias(fecha, -14) && s.fecha <= sumarDias(fecha, 7)))
  return (
    <Campo etiqueta="¿Completa alguna sesión del plan?" ayuda="Cada sesión se cuenta una sola vez, con la fecha real de la visita.">{(p) => (
      <select {...p} value={valor} onChange={(e) => cambiar(e.target.value)}><option value="">No, fui por mi cuenta</option>{libres.map((s) => <option key={s.id} value={s.id}>{NOMBRE_CLASE[s.contenido.clase]} del {formatear(s.fecha, 'medio')}</option>)}</select>)}</Campo>
  )
}
const LUGARES = [{ id: 'gimnasio' as const, nombre: 'Gimnasio' }, { id: 'casa' as const, nombre: 'En casa' }]

const enElMismoSitio = (visitas: readonly Visita[], fecha: FechaCivil, lugar: Visita['lugar'], menos?: string) => visitas.filter((v) => v.fecha === fecha && v.lugar === lugar && v.id !== menos)

/** Dos sesiones del mismo día en el gimnasio son una visita, salvo que se diga lo contrario. */
export function MismaVisita({ v }: { v: Visita }) {
  const { almacen, datos } = useFit()
  const previas = enElMismoSitio(datos.visitas, v.fecha, v.lugar, v.id).filter((x) => !x.extra)
  if (v.lugar !== 'gimnasio' || v.extra || !previas.length || datos.visitas.indexOf(v) < datos.visitas.indexOf(previas[0]!)) return null
  return <div className="nota pila g6"><p>Ese día ya tenía otra sesión, así que cuentan como una sola visita.</p><Boton chico style={{ justifySelf: 'start' }} onClick={() => void almacen.corregirVisita({ ...v, extra: true }, 'Contada como otra visita.')}>Fui dos veces: contar otra visita</Boton></div>
}

function VisitaLibre({ fecha, cerrar }: { fecha: FechaCivil; cerrar: () => void }) {
  const { almacen, datos } = useFit()
  const [lugar, setLugar] = useState<Visita['lugar']>('gimnasio')
  const [sesion, setSesion] = useState('')
  const extra = enElMismoSitio(datos.visitas, fecha, lugar).length > 0
  return (
    <Hoja titulo={datos.visitas.some((v) => v.fecha === fecha) ? 'Apuntar otro entreno' : 'Apuntar un entreno'} abierta cerrar={cerrar}>
      <p>{mayuscula(formatear(fecha, 'largo'))}</p>
      <Segmento etiqueta="Dónde" valor={lugar} opciones={LUGARES} cambiar={setLugar} />
      {extra && <p className="nota ambar">Este día ya tiene {lugar === 'casa' ? 'un entreno en casa' : 'una visita al gimnasio'}. Guarda otra solo si fueron dos veces distintas: sumará una más.</p>}
      <SelectorSesion valor={sesion} cambiar={setSesion} fecha={fecha} />
      <Boton primario ancho onClick={() => { almacen.marcarAsistencia(fecha, lugar, sesion || null, extra); cerrar() }}>{extra ? 'Guardar otra visita' : 'Guardar visita'}</Boton>
    </Hoja>
  )
}

function Corregir({ visita, cerrar }: { visita: Visita; cerrar: () => void }) {
  const { almacen, datos } = useFit()
  const [x, setX] = useState({ fecha: visita.fecha, lugar: visita.lugar, sesion: visita.sesionId ?? '', extra: visita.extra })
  const hayOtra = enElMismoSitio(datos.visitas, x.fecha, x.lugar, visita.id).length > 0
  return (
    <Hoja titulo="Corregir visita" abierta cerrar={cerrar}>
      <Campo etiqueta="Fecha">{(p) => <input {...p} type="date" min={datos.hogar.inicio} max={hoy()} value={x.fecha} onChange={(e) => setX({ ...x, fecha: e.target.value })} />}</Campo>
      <Segmento etiqueta="Dónde" valor={x.lugar} opciones={LUGARES} cambiar={(lugar) => setX({ ...x, lugar })} />
      {hayOtra && <label className="opcion"><input type="checkbox" checked={x.extra} onChange={(e) => setX({ ...x, extra: e.target.checked })} /><span><strong>Es otra visita del mismo día</strong><span className="peq suave">Ese día ya hay una registrada en el mismo sitio. Márcalo si fuiste dos veces.</span></span></label>}
      <SelectorSesion valor={x.sesion} cambiar={(sesion) => setX({ ...x, sesion })} fecha={visita.fecha} actual={visita.sesionId} />
      <Boton primario ancho disabled={!x.fecha} onClick={() => void almacen.corregirVisita({ id: visita.id, fecha: x.fecha, lugar: x.lugar, sesionId: x.sesion || null, extra: hayOtra && x.extra }, 'Visita corregida.').then((ok) => { if (ok) cerrar() })}>Guardar</Boton>
    </Hoja>
  )
}
