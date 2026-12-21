import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { EJERCICIOS } from '../contenido/ejercicios.ts'
import type { Datos } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { EXPERIENCIAS } from '../dominio/cuestionario.ts'
import { NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, diaSemana, esFechaCivil, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { estadoSesion, resumenSemana } from '../dominio/planificacion.ts'
import type { Ejercicio, Experiencia, FechaCivil } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Hoja, Icono, NavSemana, Segmento, Vacio } from '../ui/base.tsx'
import { MiniFigura, rutaFoto } from '../ui/figura.tsx'
import { Letra } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Agenda } from './Agenda.tsx'
import { duracion, mayuscula, nombreVisita, primerEntreno, previsualizarPlan, previsualizarSemana, semanaTexto, sesionParaEmpezar } from './comun.ts'
import { EtiquetaEstado, HojaDia } from './HojaDia.tsx'

type Vista = 'semana' | 'mes' | 'catalogo'
const VISTAS: [Vista, string][] = [['semana', 'Mi semana'], ['mes', 'Mes'], ['catalogo', 'Ejercicios']]

export function PantallaEntreno() {
  const [q, setQ] = useSearchParams()
  // El historial vive en Progreso, con el resto de lo ya hecho.
  if (q.get('vista') === 'historial') return <Navigate to="/progreso" replace />
  const vista = VISTAS.find(([id]) => id === q.get('vista'))?.[0] ?? 'semana'
  return (
    <>
      <Cabecera titulo="Entreno" color="entreno" />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-entreno)' }}>
        <div className="segmento" role="group" aria-label="Sección de Entreno">
          {VISTAS.map(([id, nombre]) => <label key={id}><input type="radio" name="vista" checked={vista === id} onChange={() => setQ({ vista: id }, { replace: true })} /><span>{nombre}</span></label>)}
        </div>
        {vista === 'semana' ? <MiSemana /> : vista === 'mes' ? <Agenda /> : <Catalogo />}
      </main>
    </>
  )
}

const inicioVisible = (inicio: FechaCivil): FechaCivil => (hoy() < inicio ? inicio : hoy())
const enCursoDe = (datos: Datos) => new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))

/** Qué hay un día, en una frase para lectores de pantalla. */
function textoDia(datos: Datos, d: FechaCivil): string {
  const s = datos.sesiones.find((x) => x.fecha === d)
  const v = datos.visitas.find((x) => x.fecha === d)
  return [s && `${NOMBRE_CLASE[s.contenido.clase]}, ${estadoSesion(s, hoy(), datos.visitas, enCursoDe(datos)).replace('-', ' ')}`, v && !(s && v.sesionId === s.id) && 'visita registrada'].filter(Boolean).join('. ') || 'sin sesión'
}

function MiSemana() {
  const { datos, almacen } = useFit()
  const [q, setQ] = useSearchParams()
  const pedida = q.get('semana')
  const semana = lunesDe(pedida && esFechaCivil(pedida) ? pedida : inicioVisible(datos.hogar.inicio))
  const ir = (s: FechaCivil) => setQ({ semana: s }, { replace: true })
  const [dia, setDia] = useState<FechaCivil | null>(null)
  const [ajuste, setAjuste] = useState(false)
  const f = hoy()
  const res = resumenSemana(semana, datos.sesiones, datos.semanas, datos.visitas)
  const enCurso = enCursoDe(datos)
  // Lo añadido a mano esa semana, fuera del plan.
  const extras = datos.visitas.filter((v) => !v.sesionId && v.fecha >= semana && v.fecha <= sumarDias(semana, 6)).length
  // La visita de una sesión de esta semana hecha otro día: se cuenta en la fila de su sesión.
  const enSuFila = (v: { sesionId: string | null; fecha: FechaCivil }) => datos.sesiones.some((s) => s.id === v.sesionId && s.semana === semana && s.fecha !== v.fecha)
  const planificada = datos.semanas.some((s) => s.semana === semana)
  const ultima = datos.semanas.map((s) => s.semana).sort().at(-1)
  const seAcaba = !ultima || ultima <= lunesDe(f)
  const toca = sesionParaEmpezar(datos, f)
  return (
    <>
      {/* Lo primero: empezar. Abre el primer ejercicio de la sesión que toca; si ya está a medias, sigue donde iba. */}
      {toca && <Link className="boton primario ancho empezar" to={enCurso.has(toca.id) ? `/sesion/${toca.id}` : `/sesion/${toca.id}?ficha=1`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z" fill="currentColor"/></svg>{enCurso.has(toca.id) ? 'Seguir' : 'Empezar'}</Link>}
      <NavSemana texto={semanaTexto(semana)} sub={[planificada ? res.texto : 'Sin planificar', extras > 0 && `${extras} ${extras === 1 ? 'extra' : 'extras'}`].filter(Boolean).join(' · ')} antes={() => ir(sumarDias(semana, -7))} despues={() => ir(sumarDias(semana, 7))} />
      {res.modo === 'complicada' && <p className="nota ambar">Versión de semana complicada.</p>}
      {datos.sesiones.some((s) => s.semana === semana && !datos.visitas.some((v) => v.sesionId === s.id)) && <p className="guia-hecha"><span className="aro" aria-hidden="true"><Icono n="ok" t={13} /></span>{f < datos.hogar.inicio ? `Desde el ${formatear(primerEntreno(datos), 'dia-mes')}, toca el círculo cuando hagas la sesión.` : 'Toca el círculo cuando hagas la sesión.'}</p>}
      {/* Solo los días con entreno: los demás no se pintan. Para apuntar uno suelto está el calendario. */}
      <ul className="semana-dias" aria-label="Días de la semana">
        {/* Un entreno hecho otro día ya se ve en la fila de su sesión («Hecha el…»): no se repite en el día en que se hizo. */}
        {diasDeSemana(semana).filter((d) => datos.sesiones.some((s) => s.fecha === d) || datos.visitas.some((v) => v.fecha === d && !enSuFila(v))).map((d) => {
          const s = datos.sesiones.find((x) => x.fecha === d)
          const v = s && datos.visitas.find((x) => x.sesionId === s.id)
          const sueltas = datos.visitas.filter((x) => x.fecha === d && x.sesionId !== (s?.id ?? '') && !enSuFila(x))
          const estado = s && estadoSesion(s, f, datos.visitas, enCurso)
          const marcable = s && !v && d <= f && d >= datos.hogar.inicio && estado !== 'omitida' && estado !== 'en-curso'
          return <li key={d}><button type="button" className={`${s ? 'con-sesion' : ''}${d === f ? ' es-hoy' : ''}`} aria-current={d === f ? 'date' : undefined} aria-label={`${formatear(d, 'largo')}: ${textoDia(datos, d)}`} onClick={() => setDia(d)}>
            <span className="cuando"><b>{mayuscula(formatear(d, 'medio').slice(0, 3))}</b>{Number(d.slice(8))}</span>
            {s && <MiniFigura id={s.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} />}
            <span className="crece">{s && <><strong>{s.contenido.titulo}</strong><span className="peq suave">{duracion(s.contenido)}{v && v.fecha !== d && ` · Hecha el ${formatear(v.fecha, 'medio')}`}</span>{estado !== 'planificada' && <EtiquetaEstado estado={estado!} />}</>}
              {sueltas.map((x) => <span key={x.id} className="peq visita-suelta"><Icono n="ok" t={16} />{nombreVisita(datos, x)}</span>)}</span>
            {!s ? <Icono n="der" t={18} /> : marcable ? <span className="hueco-aro" /> : <span className={`aro${v ? ' lleno' : ' luego'}`} aria-hidden="true"><Icono n="ok" t={17} /></span>}
          </button>
          {marcable && <button type="button" className="marcar-dia" aria-label={`Marcar como hecha: ${s.contenido.titulo}, ${formatear(d, 'largo')}`} onClick={() => almacen.marcarAsistencia(d, 'gimnasio', s.id)}><span className="aro" aria-hidden="true"><Icono n="ok" t={17} /></span></button>}</li>
        })}
      </ul>
      {planificada && sumarDias(semana, 6) >= f && <Boton onClick={() => setAjuste(true)}>{res.modo === 'complicada' ? 'Cambiar esta semana' : 'Es una semana complicada'}</Boton>}
      {seAcaba ? <SiguienteBloque /> : <details className="ficha"><summary>Cambiar mi plan</summary><div className="pila"><Link className="boton" to="/cuestionario?paso=dias">Cambiar días o tiempos</Link><SiguienteBloque dentro /></div></details>}
      {ajuste && <AjusteSemana key={semana} semana={semana} cerrar={() => setAjuste(false)} />}
      <HojaDia fecha={dia} cerrar={() => setDia(null)} />
    </>
  )
}

function AjusteSemana({ semana, cerrar }: { semana: FechaCivil; cerrar: () => void }) {
  const { datos, yo, almacen } = useFit()
  const r = datos.confirmadas!
  const modoActual = datos.semanas.find((s) => s.semana === semana)?.modo ?? 'habitual'
  const [modo, setModo] = useState<'complicada' | 'habitual'>('complicada')
  const [n, setN] = useState(r.entreno.sesionesComplicada)
  const fusion = useMemo(() => previsualizarSemana(datos, yo.id, r, semana, modo, n, hoy()), [datos, yo.id, r, semana, modo, n])
  const objetivo = fusion.semanas[0]?.objetivo ?? 0
  const queda = [...fusion.conservar, ...fusion.escribir].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const hechas = fusion.conservar.filter((s) => datos.visitas.some((v) => v.sesionId === s.id)).length
  return (
    <Hoja titulo={`Semana del ${semanaTexto(semana)}`} abierta cerrar={cerrar}>
      {modoActual === 'complicada' && <Segmento etiqueta="Versión" valor={modo} opciones={[{ id: 'complicada', nombre: 'Complicada' }, { id: 'habitual', nombre: 'Habitual' }]} cambiar={setModo} />}
      {modo === 'complicada' && <div className="fila entre envuelve"><span className="etq">Sesiones esta semana</span><Contador etiqueta="Sesiones esta semana" valor={n} min={0} max={r.entreno.diasPorSemana} cambiar={setN} /></div>}
      <h3>Así quedaría</h3>
      {objetivo === 0 && !queda.length ? <p className="nota">Semana de descanso. La siguiente sigue como estaba.</p> : (
        <ul className="pila g6">{queda.map((s) => <li key={s.id} className="fila"><Letra clase={s.contenido.clase} mini /><span>{mayuscula(formatear(s.fecha, 'largo'))}, {s.contenido.habitual.minutos} min{fusion.conservar.some((c) => c.id === s.id) && <span className="suave"> (se conserva)</span>}</span></li>)}</ul>
      )}
      <p>Objetivo de la semana: <strong>{objetivo}</strong>{hechas > 0 && `. Ya llevas ${hechas}, que se ${hechas === 1 ? 'mantiene' : 'mantienen'}`}.</p>
      {fusion.quitar.length > 0 && <p className="suave">Se quitan: {fusion.quitar.map((s) => formatear(s.fecha, 'medio')).join('; ')}.</p>}
      {modo === 'complicada' && objetivo < n && <p className="nota ambar">Con los días que quedan no caben {n}: el objetivo baja a {objetivo} para que puedas cumplirlo.</p>}
      {modo === 'complicada' && fusion.escribir.some((s) => !r.entreno.dias.includes(diaSemana(s.fecha))) && <p className="peq suave">Tus días de siempre ya han pasado, así que proponemos otros. Podrás mover cada sesión.</p>}
      {modo === 'complicada' && objetivo > n && <p className="nota ambar">El objetivo no baja más porque ya hay sesiones hechas, empezadas o movidas a mano.</p>}
      <Boton primario ancho onClick={() => void almacen.aplicarSemana(fusion, 'Semana actualizada.').then((ok) => { if (ok) cerrar() })}>Aplicar a esta semana</Boton>
      <p className="peq suave">Solo cambia esta semana.</p>
    </Hoja>
  )
}

function SiguienteBloque({ dentro = false }: { dentro?: boolean }) {
  const { datos, yo, almacen } = useFit()
  const [abierto, setAbierto] = useState(false)
  const [nivel, setNivel] = useState<Experiencia>(datos.confirmadas!.entreno.experiencia)
  const [solicitud, setSolicitud] = useState(uuidNuevo)
  const [ocupado, setOcupado] = useState(false)
  const ultima = datos.semanas.map((s) => s.semana).sort().at(-1)
  const seguida = ultima ? sumarDias(ultima, 7) : lunesDe(hoy())
  const desde = seguida < hoy() ? (lunesDe(hoy()) === hoy() ? hoy() : sumarDias(lunesDe(hoy()), 7)) : seguida
  const r = { ...datos.confirmadas!, entreno: { ...datos.confirmadas!.entreno, experiencia: nivel } }
  const previa = abierto ? previsualizarPlan(datos, yo.id, r, desde, new Set()) : null
  return (
    <section className={dentro ? 'pila g6' : 'ficha pila'} aria-label="Próximas semanas">
      {!dentro && <h2>Prepara las próximas semanas</h2>}
      <p>{ultima ? `Tienes plan hasta el ${formatear(sumarDias(ultima, 6), 'dia-mes')}.` : 'Aún no hay semanas planificadas.'}</p>
      <Boton onClick={() => setAbierto(true)}>Añadir cuatro semanas más</Boton>
      <Hoja titulo="Cuatro semanas más" abierta={abierto} cerrar={() => setAbierto(false)}>
        <p>Cuatro semanas desde el <strong>{formatear(desde, 'largo')}</strong>. Tu historial no cambia y no subimos cargas por ti: los pesos los decides en cada sesión.</p>
        <Campo etiqueta="Nivel">{(p) => <select {...p} value={nivel} onChange={(e) => setNivel(e.target.value as Experiencia)}>{EXPERIENCIAS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</Campo>
        {previa && <ul className="pila g6">{previa.fusion.escribir.filter((s) => s.semana === lunesDe(desde)).map((s) => <li key={s.id} className="fila"><Letra clase={s.contenido.clase} mini /><span>{mayuscula(formatear(s.fecha, 'largo'))}: {s.contenido.titulo.toLowerCase()}, {s.contenido.habitual.minutos} min</span></li>)}</ul>}
        <Boton primario ancho disabled={ocupado} onClick={() => void (async () => { setOcupado(true); const ok = await almacen.confirmarPlan({ solicitud, desde, respuestas: r, fusion: previa!.fusion }); setOcupado(false); if (ok) { setSolicitud(uuidNuevo()); setAbierto(false) } })()}>Añadir estas cuatro semanas</Boton>
        <Link to="/cuestionario" className="boton ancho">Cambiar más respuestas antes</Link>
      </Hoja>
    </section>
  )
}

/** Cuatro apartados que entre todos tienen cada ejercicio una sola vez. El paseo del granjero va con los de brazos: lo que limita es el agarre. */
const GRUPOS: { id: string; nombre: string; foto: string; tiene: (e: Ejercicio) => boolean }[] = [
  { id: 'pierna', nombre: 'Piernas y glúteos', foto: 'prensa-piernas', tiene: (e) => ['rodilla', 'bisagra'].includes(e.patron) || e.id === 'elevacion-gemelos' },
  { id: 'torso', nombre: 'Pecho, espalda y brazos', foto: 'press-pecho-maquina', tiene: (e) => /^(empuje|traccion)/.test(e.patron) || (e.patron === 'accesorio' && e.id !== 'elevacion-gemelos') },
  { id: 'abdomen', nombre: 'Abdomen', foto: 'plancha-frontal', tiene: (e) => e.patron === 'tronco' },
  { id: 'cardio', nombre: 'Cardio y estiramientos', foto: 'bici-estatica', tiene: (e) => ['cardio', 'movilidad'].includes(e.patron) },
]

function Catalogo() {
  const [q, setQ] = useSearchParams()
  const [texto, setTexto] = useState('')
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const buscado = norm(texto.trim())
  const hallados = buscado ? EJERCICIOS.filter((e) => norm(`${e.nombre} ${e.musculos.join(' ')}`).includes(buscado)) : []
  // El apartado abierto va en la dirección: al volver de una ficha sigue abierto. Abrir uno cierra el otro, para que la pantalla sea corta.
  const abierto = q.get('grupo')
  const tocado = useRef<HTMLElement | null>(null)
  const abrir = (id: string, cabecera: HTMLElement) => { tocado.current = cabecera; setQ({ vista: 'catalogo', ...(abierto === id ? {} : { grupo: id }) }, { replace: true }) }
  // Al cerrarse el de arriba todo sube: el título que se acaba de tocar tiene que seguir a la vista.
  useLayoutEffect(() => { tocado.current?.scrollIntoView({ block: 'nearest' }) }, [abierto])
  const lista = (xs: readonly Ejercicio[]) => <ul className="ejercicios">{xs.map((e) => <li key={e.id}><Link className="item" to={`/ejercicio/${e.id}`}><img src={rutaFoto(e.id, 2)} alt="" width={640} height={480} loading="lazy" /><span className="crece"><strong>{e.nombre}</strong><span className="peq suave">{mayuscula(e.musculos.join(', '))}</span></span><Icono n="der" t={18} /></Link></li>)}</ul>
  return (
    <section className="pila" aria-label="Catálogo de ejercicios">
      <Campo etiqueta="Buscar">{(p) => <input {...p} type="search" value={texto} placeholder="Nombre o músculo" onChange={(e) => setTexto(e.target.value)} />}</Campo>
      {buscado ? hallados.length ? <div className="pasillo">{lista(hallados)}</div> : <Vacio titulo="No hay ningún ejercicio así"><Boton chico onClick={() => setTexto('')}>Ver todos</Boton></Vacio>
        : GRUPOS.map((g) => { const xs = EJERCICIOS.filter(g.tiene); return (
          <section key={g.id} className="pasillo grupo" aria-label={g.nombre}><details open={abierto === g.id}>
            <summary onClick={(e) => { e.preventDefault(); abrir(g.id, e.currentTarget) }}><img src={rutaFoto(g.foto, 2)} alt="" width={640} height={480} /><h2>{g.nombre}</h2><span className="cuenta">{xs.length}<span className="solo-lector"> ejercicios</span></span></summary>
            {abierto === g.id && lista(xs)}
          </details></section>) })}
    </section>
  )
}
