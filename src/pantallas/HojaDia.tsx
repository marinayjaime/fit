import { useState } from 'react'
import { Link } from 'react-router'
import type { Datos } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { cardioEnKm, fichaCardio, KM_CINTA, NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, festivo, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { apuntadoEnId, estadoSesion, type SesionGuardada, type Visita } from '../dominio/planificacion.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Boton, Campo, Confirmar, Hoja, Icono } from '../ui/base.tsx'
import { MiniFigura } from '../ui/figura.tsx'
import { MarcarHecha } from '../ui/hecha.tsx'
import { Letra } from '../ui/letra.tsx'
import { ACTIVIDADES, CON_DISTANCIA, detalleVisita, duracion, entrenoDe, entrenosDelPlan, mayuscula, nombreVisita, PROGRAMABLES } from './comun.ts'

type Modo = 'ver' | 'mover' | 'cambiar' | 'visita' | 'programar' | 'corregir'

/** Todo lo que se puede hacer con un día del calendario. */
export function HojaDia({ fecha, inicial = 'ver', cerrar }: { fecha: FechaCivil | null; inicial?: 'ver' | 'visita' | 'cambiar' | 'programar'; cerrar: () => void }) {
  return fecha ? <Contenido key={fecha} fecha={fecha} inicial={inicial} cerrar={cerrar} /> : null
}

function Contenido({ fecha, inicial, cerrar }: { fecha: FechaCivil; inicial: Modo; cerrar: () => void }) {
  const { datos, almacen } = useFit()
  const [modo, setModo] = useState<Modo>(inicial)
  const [elegida, setElegida] = useState<Visita | null>(null)
  const [quitar, setQuitar] = useState<Visita | null>(null)
  const [quitarSesion, setQuitarSesion] = useState(false)
  const [cardio, setCardio] = useState<SesionGuardada | null>(null)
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
      <Confirmar titulo="Eliminar entreno" abierta peligro cerrar={() => setQuitar(null)} si="Eliminar entreno" aceptar={() => void almacen.hacer((b) => b.borrar('visitas', { id: quitar.id }), 'Entreno eliminado.').then(cerrar)}>
        <p>Se quita el entreno del {formatear(quitar.fecha, 'largo')}.{s && ' La sesión vuelve a quedar pendiente.'}</p>
        {conSeries && <p className="nota">Las series que registraste <strong>se conservan</strong>. Para borrarlas, abre la ficha y usa «Borrar entrenamiento».</p>}
      </Confirmar>
    )
  }
  if (quitarSesion && sesion) return (
    <Confirmar titulo="Eliminar entreno" abierta peligro cerrar={() => setQuitarSesion(false)} si="Eliminar entreno" aceptar={() => void almacen.eliminarSesion(sesion).then(cerrar)}>
      <p>Se quita {sesion.contenido.titulo} del {formatear(sesion.fecha, 'largo')}.</p>
    </Confirmar>
  )
  if (cardio) return (
    <DatosEntreno titulo="Editar" previsto nombre={cardio.contenido.titulo} fecha={cardio.fecha} inicial={previsto(cardio)} cerrar={cerrar} volver={() => setCardio(null)}
      guardar={(km, min) => void almacen.editarCardio(cardio.id, km, min).then((ok) => { if (ok) cerrar() })} />
  )
  if (modo === 'mover' && sesion) return <Mover sesion={sesion} cerrar={cerrar} volver={() => setModo('ver')} />
  if (modo === 'cambiar' && sesion) return <Cambiar sesion={sesion} cerrar={cerrar} volver={() => setModo('ver')} />
  if (modo === 'visita') return <Anadir fecha={fecha} cerrar={cerrar} />
  if (modo === 'programar') return <Anadir fecha={fecha} cerrar={cerrar} programar />
  if (modo === 'corregir' && elegida) {
    const apuntado = elegida.sesionId ? null : apuntadoEnId(elegida.id)
    return apuntado
      ? <DatosEntreno titulo="Editar" nombre={apuntado.nombre} fecha={elegida.fecha} inicial={apuntado} cerrar={cerrar} guardar={(km, min) => void almacen.editarEntreno(elegida, apuntado.nombre, km, min).then((ok) => { if (ok) cerrar() })} />
      : <Corregir visita={elegida} cerrar={cerrar} />
  }

  return (
    <Hoja titulo={mayuscula(formatear(fecha, 'largo'))} abierta cerrar={cerrar}>
      {festivo(fecha) && <p className="nota ambar">{festivo(fecha)}: el gimnasio puede tener otro horario.</p>}
      {sesion && (
        <div className="pila">
          <div className="fila" style={{ gap: 14 }}><Letra clase={sesion.contenido.clase} /><div className="crece"><h3>{sesion.contenido.titulo}</h3><p className="peq suave">{NOMBRE_CLASE[sesion.contenido.clase]}, {duracion(sesion.contenido)}{sesion.tipo === 'complementaria' && sesion.contenido.clase !== 'CAR' ? '. Complementaria' : ''}</p><EtiquetaEstado estado={estado!} /></div></div>
          {visitaSesion && visitaSesion.fecha !== fecha && <p className="nota">Hecha el {formatear(visitaSesion.fecha, 'largo')}.</p>}
          {estado !== 'realizada' && (
            <>
              <Link className="boton primario" to={`/sesion/${sesion.id}`}>{estado === 'en-curso' ? 'Seguir entrenando' : fecha === f ? 'Empezar entrenamiento' : 'Ver la ficha'}</Link>
              {registrable && <MarcarHecha sesion={sesion} despues={cerrar} />}
              {!entreno && <div className="acciones">
                {sePuedeCambiar(datos, sesion, f) && <button type="button" onClick={() => setModo('cambiar')}><Icono n="refrescar" /><span>Cambiar entreno</span><Icono n="der" t={18} /></button>}
                {sesion.contenido.clase === 'CAR' && <button type="button" onClick={() => setCardio(sesion)}><Icono n="lapiz" /><span>Editar</span><Icono n="der" t={18} /></button>}
                <button type="button" onClick={() => setModo('mover')}><Icono n="calendario" /><span>Mover sesión</span><Icono n="der" t={18} /></button>
                <button type="button" className="peligro" onClick={() => setQuitarSesion(true)}><Icono n="papelera" /><span>Eliminar entreno</span></button>
              </div>}
            </>
          )}
          {estado === 'realizada' && <Link className="boton" to={`/sesion/${sesion.id}`}>{entreno ? 'Ver lo registrado' : 'Ver la ficha y añadir series'}</Link>}
        </div>
      )}
      {visitas.length > 0 && <div className="pila">
        {visitas.map((v) => {
          const s = datos.sesiones.find((x) => x.id === v.sesionId)
          const que = nombreVisita(datos, v)
          return (
            <section key={v.id} className="pila g6" aria-label={que}>
              {(visitas.length > 1 || !s || s.id !== sesion?.id) && <div><h3>{que}</h3>{s && s.id !== sesion?.id && <p className="peq suave">Completa {NOMBRE_CLASE[s.contenido.clase]} del {formatear(s.fecha, 'medio')}.</p>}{!s && detalleVisita(v) && <p className="peq suave num">{detalleVisita(v)}</p>}</div>}
              <div className="fila envuelve par"><Boton onClick={() => { if (s && s.contenido.clase === 'CAR' && !entrenoDe(datos, s.id)) setCardio(s); else { setElegida(v); setModo('corregir') } }}>Editar</Boton><Boton peligro onClick={() => setQuitar(v)}>Eliminar entreno</Boton></div>
            </section>
          )
        })}
      </div>}
      {registrable && <div className="acciones"><button type="button" onClick={() => setModo('visita')}><Icono n="mas" /><span>{delDia.length ? 'Añadir otro entreno' : 'Añadir entreno'}</span><Icono n="der" t={18} /></button></div>}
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
const tocada = (datos: Datos, s: SesionGuardada) => s.estado === 'omitida' || datos.visitas.some((v) => v.sesionId === s.id) || datos.entrenos.some((e) => e.sesionId === s.id)
/** Solo se cambia lo que está por hacer: ni lo pasado ni lo empezado, hecho u omitido. */
export const sePuedeCambiar = (datos: Datos, sesion: SesionGuardada, f: FechaCivil): boolean => sesion.fecha >= f && !tocada(datos, sesion)

export function otrosEntrenos(datos: Datos, sesion: SesionGuardada, f: FechaCivil): SesionGuardada[] {
  if (!sePuedeCambiar(datos, sesion, f)) return []
  const libres = datos.sesiones.filter((s) => s.semana === sesion.semana && s.id !== sesion.id && s.fecha >= f && !tocada(datos, s) && s.contenido.titulo !== sesion.contenido.titulo).sort((a, b) => a.fecha.localeCompare(b.fecha))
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
  const hecho = (ok: boolean) => { if (ok) cerrar() }
  const [otro, setOtro] = useState<string | null>(null)
  if (otro) return <DatosEntreno titulo="Cambiar entreno" previsto nombre={otro} fecha={sesion.fecha} inicial={{ km: KM_CINTA, min: null }} cerrar={cerrar} volver={() => setOtro(null)} guardar={(km, min) => void almacen.cambiarPor(sesion.id, otro, km, min).then(hecho)} />
  return (
    <Hoja titulo="Cambiar entreno" abierta cerrar={cerrar}>
      <QueSesion s={sesion} />
      {(otros.length > 0 || sesion.cambiada) && <>
        <h3 className="etq" id="ca-plan">Del plan</h3>
        <ul className="semana-dias" aria-labelledby="ca-plan">
          {sesion.cambiada && <li><button type="button" className="con-sesion" aria-label={`Volver a ${sesion.cambiada}`} onClick={() => void almacen.cambiarPor(sesion.id, null).then(hecho)}>
            <span className="crece"><strong>{sesion.cambiada}</strong><span className="peq suave">El que tocaba este día</span></span><Icono n="refrescar" t={20} /></button></li>}
          {otros.map((o) => <li key={o.id}><button type="button" className="con-sesion" aria-label={`Cambiar por ${o.contenido.titulo}`} onClick={() => void almacen.moverSesion(sesion, o.fecha, o, 'Entreno cambiado.').then(hecho)}>
            <MiniFigura id={o.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} />
            <span className="crece"><strong>{o.contenido.titulo}</strong><span className="peq suave">{duracion(o.contenido)} · era el {formatear(o.fecha, 'medio')}</span></span>
            <Icono n="refrescar" t={20} /></button></li>)}
        </ul>
        {otros.length > 0 && <p className="peq suave">{sesion.contenido.titulo} pasa a ese día.</p>}
      </>}
      <h3 className="etq" id="ca-otros">Otros</h3>
      <ul className="semana-dias pares" aria-labelledby="ca-otros">
        {PROGRAMABLES.filter((a) => a !== sesion.contenido.titulo).map((a) => <li key={a}><button type="button" className="con-sesion" aria-label={`Cambiar por ${a}`} onClick={() => setOtro(a)}>
          <span className="crece"><strong>{a}</strong></span><Icono n="der" t={18} /></button></li>)}
      </ul>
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
            return <li key={d}><button type="button" className={otra ? 'con-sesion' : ''} disabled={bloqueada} aria-label={`${dia}. ${otra ? (bloqueada ? 'Ocupado' : `Intercambiar con ${otra.contenido.titulo}`) : 'Libre'}`} onClick={() => void almacen.moverSesion(sesion, d, otra, otra ? 'Sesiones intercambiadas.' : `Sesión movida al ${formatear(d, 'largo')}.`).then((ok) => { if (ok) cerrar() })}>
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

const aNumero = (s: string): number | null | undefined => {
  if (!s.trim()) return null
  const v = Number(s.trim().replace(',', '.'))
  return Number.isFinite(v) ? v : undefined
}
/** Lo que pide la ficha de un cardio del calendario: los kilómetros de la cinta o los minutos de la bicicleta, si son fijos. */
const previsto = (s: SesionGuardada): { km: number | null; min: number | null } => {
  const i = s.contenido.habitual.principal[0]
  return { km: i?.km ?? null, min: i && !i.km && i.min === i.max ? i.min : null }
}
const aTexto = (v: number | null | undefined) => (v == null ? '' : String(v).replace('.', ','))

/** Cuánto fue: la distancia, de lo que suma kilómetros a pie, y el tiempo. Vale para apuntarlo y para corregirlo. */
function DatosEntreno({ titulo, nombre, fecha, inicial, guardar, cerrar, volver, previsto = false }: {
  titulo: string; nombre: string; fecha: FechaCivil; inicial?: { km: number | null; min: number | null }
  guardar: (km: number | null, min: number | null) => void; cerrar: () => void; volver?: () => void
  /** Un cardio del calendario: la cinta, en kilómetros; la bicicleta, en minutos. */
  previsto?: boolean
}) {
  const conKm = previsto ? cardioEnKm(nombre) : CON_DISTANCIA.includes(nombre)
  const conMin = !previsto || !conKm
  const [km, setKm] = useState(aTexto(inicial?.km))
  const [min, setMin] = useState(aTexto(inicial?.min))
  const [visto, setVisto] = useState(false)
  const nKm = aNumero(km), nMin = aNumero(min)
  const malKm = conKm && !(typeof nKm === 'number' && nKm > 0 && nKm <= 200)
  const malMin = nMin === undefined || (nMin !== null && !(nMin > 0 && nMin <= 999))
  return (
    <Hoja titulo={titulo} abierta cerrar={cerrar}>
      <div><h3>{nombre}</h3><p className="peq suave">{mayuscula(formatear(fecha, 'largo'))}</p></div>
      {conKm && <Campo etiqueta="Distancia (km)" error={visto && malKm ? 'Escribe los kilómetros, entre 0,1 y 200.' : null}>{(p) => <input {...p} inputMode="decimal" autoComplete="off" value={km} onChange={(e) => setKm(e.target.value)} />}</Campo>}
      {conMin && <Campo etiqueta="Tiempo (min)" error={visto && malMin ? 'Escribe los minutos, entre 1 y 999.' : null}>{(p) => <input {...p} inputMode="numeric" autoComplete="off" value={min} onChange={(e) => setMin(e.target.value)} />}</Campo>}
      <Boton primario ancho onClick={() => { setVisto(true); if (!malKm && !(conMin && malMin)) guardar(conKm ? nKm ?? null : null, conMin ? nMin ?? null : null) }}>Guardar</Boton>
      {volver && <Boton texto onClick={volver}>Volver</Boton>}
    </Hoja>
  )
}

/**
 * Un entreno en un día que no lo tenía: uno de los del plan u otra cosa.
 * En un día que ya ha llegado se añade como hecho; con `programar`, queda previsto en el calendario.
 */
function Anadir({ fecha, cerrar, programar = false }: { fecha: FechaCivil; cerrar: () => void; programar?: boolean }) {
  const { almacen, datos } = useFit()
  const [otro, setOtro] = useState<string | null>(null)
  const plan = entrenosDelPlan(datos, fecha)
  const elegir = (s: SesionGuardada) => {
    if (programar) {
      // La ficha tal cual, sin el ajuste que tuviera la de origen: es de otra sesión.
      const contenido = { ...s.contenido }
      delete contenido.ajuste
      delete contenido.anadida
      void almacen.programarEntreno(fecha, s.tipo, contenido)
    }
    // Si esa semana sigue pendiente, queda hecha con la fecha real; si no, es uno más con su nombre.
    else if (s.semana === lunesDe(fecha) && !s.base && datos.sesiones.some((x) => x.id === s.id) && !datos.visitas.some((v) => v.sesionId === s.id)) almacen.marcarAsistencia(fecha, 'gimnasio', s.id)
    else almacen.anadirEntreno(fecha, s.contenido.titulo)
    cerrar()
  }
  if (otro && programar) return <DatosEntreno titulo="Programar entreno" previsto nombre={otro} fecha={fecha} inicial={{ km: KM_CINTA, min: null }} cerrar={cerrar} volver={() => setOtro(null)} guardar={(km, min) => { void almacen.programarEntreno(fecha, 'complementaria', fichaCardio(otro, ejercicioPorId, km, min)); cerrar() }} />
  if (otro) return <DatosEntreno titulo="Añadir entreno" nombre={otro} fecha={fecha} cerrar={cerrar} volver={() => setOtro(null)} guardar={(km, min) => { almacen.anadirEntreno(fecha, otro, km, min); cerrar() }} />
  return (
    <Hoja titulo={programar ? 'Programar entreno' : 'Añadir entreno'} abierta cerrar={cerrar}>
      <p className="peq suave">{mayuscula(formatear(fecha, 'largo'))}</p>
      {plan.length > 0 && <>
        <h3 className="etq" id="an-plan">Del plan</h3>
        <ul className="semana-dias" aria-labelledby="an-plan">
          {plan.map((s) => <li key={s.id}><button type="button" className="con-sesion" onClick={() => elegir(s)}>
            <MiniFigura id={s.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} /><span className="crece"><strong>{s.contenido.titulo}</strong></span><Icono n="mas" t={18} />
          </button></li>)}
        </ul>
      </>}
      <h3 className="etq" id="an-otros">Otros</h3>
      <ul className="semana-dias pares" aria-labelledby="an-otros">
        {(programar ? PROGRAMABLES : ACTIVIDADES).map((a) => <li key={a}><button type="button" className="con-sesion" onClick={() => setOtro(a)}>
          <span className="crece"><strong>{a}</strong></span><Icono n="der" t={18} /></button></li>)}
      </ul>
    </Hoja>
  )
}

function Corregir({ visita, cerrar }: { visita: Visita; cerrar: () => void }) {
  const { almacen, datos } = useFit()
  const [x, setX] = useState({ fecha: visita.fecha, lugar: visita.lugar, sesion: visita.sesionId ?? '', extra: visita.extra })
  return (
    <Hoja titulo="Editar" abierta cerrar={cerrar}>
      <Campo etiqueta="Fecha">{(p) => <input {...p} type="date" min={datos.hogar.inicio} max={hoy()} value={x.fecha} onChange={(e) => setX({ ...x, fecha: e.target.value })} />}</Campo>
      <SelectorSesion valor={x.sesion} cambiar={(sesion) => setX({ ...x, sesion })} fecha={visita.fecha} actual={visita.sesionId} />
      <Boton primario ancho disabled={!x.fecha} onClick={() => void almacen.corregirVisita({ id: visita.id, fecha: x.fecha, lugar: x.lugar, sesionId: x.sesion || null, extra: x.extra }, 'Visita corregida.').then((ok) => { if (ok) cerrar() })}>Guardar</Boton>
    </Hoja>
  )
}
