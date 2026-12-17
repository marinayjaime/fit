import { useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { EJERCICIOS, NOMBRE_PATRON } from '../contenido/ejercicios.ts'
import type { Datos } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { EXPERIENCIAS } from '../dominio/cuestionario.ts'
import { NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, diaSemana, esFechaCivil, formatear, LETRA_DIA, lunesDe, mesVecino, semanasDelMes, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { estadoSesion, resumenSemana, textoVisitas } from '../dominio/planificacion.ts'
import type { Experiencia, FechaCivil, Patron } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Hoja, Icono, NavSemana, Segmento, Vacio } from '../ui/base.tsx'
import { MiniFigura, rutaFoto } from '../ui/figura.tsx'
import { enLugar } from '../ui/hecha.tsx'
import { Letra, letraDe } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, primerEntreno, previsualizarPlan, previsualizarSemana, semanaTexto } from './comun.ts'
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
        {vista === 'semana' ? <MiSemana /> : vista === 'mes' ? <Mes /> : <Catalogo />}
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
  const planificada = datos.semanas.some((s) => s.semana === semana)
  const ultima = datos.semanas.map((s) => s.semana).sort().at(-1)
  const seAcaba = !ultima || ultima <= lunesDe(f)
  return (
    <>
      <NavSemana texto={semanaTexto(semana)} sub={[planificada ? res.texto : 'Sin planificar', res.gimnasio + res.casa > 0 && textoVisitas(res)].filter(Boolean).join(' · ')} antes={() => ir(sumarDias(semana, -7))} despues={() => ir(sumarDias(semana, 7))} />
      {res.modo === 'complicada' && <p className="nota ambar">Versión de semana complicada.</p>}
      {datos.sesiones.some((s) => s.semana === semana && !datos.visitas.some((v) => v.sesionId === s.id)) && <p className="guia-hecha"><span className="aro" aria-hidden="true"><Icono n="ok" t={13} /></span>{f < datos.hogar.inicio ? `Desde el ${formatear(primerEntreno(datos), 'dia-mes')}, toca el círculo cuando hagas la sesión.` : 'Toca el círculo cuando hagas la sesión.'}</p>}
      <ul className="semana-dias" aria-label="Días de la semana">
        {diasDeSemana(semana).map((d) => {
          const s = datos.sesiones.find((x) => x.fecha === d)
          const v = s && datos.visitas.find((x) => x.sesionId === s.id)
          const sueltas = datos.visitas.filter((x) => x.fecha === d && x.sesionId !== (s?.id ?? ''))
          const estado = s && estadoSesion(s, f, datos.visitas, enCurso)
          const marcable = s && !v && d <= f && d >= datos.hogar.inicio && estado !== 'omitida' && estado !== 'en-curso'
          return <li key={d}><button type="button" className={`${s ? 'con-sesion' : ''}${d === f ? ' es-hoy' : ''}`} aria-current={d === f ? 'date' : undefined} aria-label={`${formatear(d, 'largo')}: ${textoDia(datos, d)}`} onClick={() => setDia(d)}>
            <span className="cuando"><b>{mayuscula(formatear(d, 'medio').slice(0, 3))}</b>{Number(d.slice(8))}</span>
            {s && <MiniFigura id={s.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} />}
            <span className="crece">{s ? <><strong>{s.contenido.titulo}</strong><span className="peq suave">{s.contenido.habitual.minutos} min{v && ` · ${v.fecha !== d ? `Hecha el ${formatear(v.fecha, 'medio')} ` : ''}${v.fecha !== d ? enLugar(v.lugar) : mayuscula(enLugar(v.lugar))}`}</span>{estado !== 'planificada' && <EtiquetaEstado estado={estado!} />}</> : !sueltas.length && <span className="suave">{planificada ? 'Descanso' : '–'}</span>}
              {sueltas.map((x) => <span key={x.id} className="peq visita-suelta"><Icono n="ok" t={16} />{x.extra ? 'Otra visita' : 'Visita'} {x.lugar === 'casa' ? 'en casa' : 'al gimnasio'}</span>)}</span>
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

function Mes() {
  const { datos } = useFit()
  const f = hoy()
  const [mes, setMes] = useState(inicioVisible(datos.hogar.inicio).slice(0, 7))
  const [dia, setDia] = useState<FechaCivil | null>(null)
  const enCurso = enCursoDe(datos)
  return (
    <>
      <section className="pila" aria-label="Calendario mensual">
        <div className="semana-nav">
          <button type="button" aria-label="Mes anterior" onClick={() => setMes(mesVecino(mes, -1))}><Icono n="izq" /></button>
          <h2 aria-live="polite">{mayuscula(formatear(`${mes}-01`, 'mes'))}</h2>
          <button type="button" aria-label="Mes siguiente" onClick={() => setMes(mesVecino(mes, 1))}><Icono n="der" /></button>
        </div>
        <table className="calendario">
          <thead><tr>{LETRA_DIA.map((l, i) => <th key={l} scope="col"><span aria-hidden="true">{l}</span><span className="solo-lector">{['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'][i]}</span></th>)}</tr></thead>
          <tbody>
            {semanasDelMes(mes).map((l) => (
              <tr key={l}>{diasDeSemana(l).map((d) => {
                const s = datos.sesiones.find((x) => x.fecha === d)
                const est = s && estadoSesion(s, f, datos.visitas, enCurso)
                return <td key={d}><button type="button" aria-label={`${formatear(d, 'largo')}: ${textoDia(datos, d)}`} aria-current={d === f ? 'date' : undefined} className={`dia${d.slice(0, 7) !== mes ? ' otro-mes' : ''}${d === f ? ' hoy' : ''}`} onClick={() => setDia(d)}>
                  <span>{Number(d.slice(8))}</span>{s ? <span className={`marca ${est}`}>{est === 'realizada' ? <Icono n="ok" t={14} /> : letraDe(s.contenido.clase)}</span> : datos.visitas.some((x) => x.fecha === d) ? <span className="marca realizada"><Icono n="ok" t={14} /></span> : <span style={{ height: 24 }} />}</button></td>
              })}</tr>
            ))}
          </tbody>
        </table>
        <div className="leyenda peq"><span><i />Planificada</span><span><i className="r" />Hecha</span><span><i className="s" />Omitida o sin registrar</span></div>
        {mes !== f.slice(0, 7) && <Boton chico style={{ justifySelf: 'start' }} onClick={() => setMes(f.slice(0, 7))}>Ir a hoy</Boton>}
      </section>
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
        <Boton primario ancho disabled={ocupado} onClick={() => void (async () => { setOcupado(true); const ok = await almacen.confirmarPlan({ solicitud, desde, respuestas: r, fusion: previa!.fusion, cocina: null, propuesta: null }); setOcupado(false); if (ok) { setSolicitud(uuidNuevo()); setAbierto(false) } })()}>Añadir estas cuatro semanas</Boton>
        <Link to="/cuestionario" className="boton ancho">Cambiar más respuestas antes</Link>
      </Hoja>
    </section>
  )
}

function Catalogo() {
  const [patron, setPatron] = useState<Patron | ''>('')
  const [equipo, setEquipo] = useState<'' | 'casa' | 'gimnasio'>('')
  const [ampliado, setAmpliado] = useState(false)
  const [texto, setTexto] = useState('')
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const xs = EJERCICIOS.filter((e) => (!patron || e.patron === patron) && (!equipo || (equipo === 'casa') === e.casa) && (!texto || norm(`${e.nombre} ${e.musculos.join(' ')}`).includes(norm(texto))))
  return (
    <section className="pila" aria-label="Catálogo de ejercicios">
      <Campo etiqueta="Buscar">{(p) => <input {...p} type="search" value={texto} placeholder="Nombre o músculo" onChange={(e) => setTexto(e.target.value)} />}</Campo>
      <div className="fila"><div className="crece"><Campo etiqueta="Movimiento">{(p) => <select {...p} value={patron} onChange={(e) => setPatron(e.target.value as Patron | '')}><option value="">Todos</option>{(Object.keys(NOMBRE_PATRON) as Patron[]).map((x) => <option key={x} value={x}>{NOMBRE_PATRON[x]}</option>)}</select>}</Campo></div>
        <div className="crece"><Campo etiqueta="Lugar">{(p) => <select {...p} value={equipo} onChange={(e) => setEquipo(e.target.value as typeof equipo)}><option value="">Cualquiera</option><option value="gimnasio">Solo gimnasio</option><option value="casa">También en casa</option></select>}</Campo></div></div>
      <p className="peq suave" aria-live="polite">{xs.length} {xs.length === 1 ? 'ejercicio' : 'ejercicios'}</p>
      {xs.length ? <div className="mosaico catalogo">{(ampliado ? xs : xs.slice(0, 8)).map((e) => <Link key={e.id} className="item baldosa" to={`/ejercicio/${e.id}`}><img src={rutaFoto(e.id, 2)} alt="" width={640} height={480} loading="lazy" /><strong>{e.nombre}</strong></Link>)}</div> : <Vacio titulo="Nada con esos filtros"><Boton chico onClick={() => { setPatron(''); setEquipo(''); setTexto('') }}>Quitar filtros</Boton></Vacio>}
        {!ampliado && xs.length > 8 && <Boton onClick={() => setAmpliado(true)}>Ver los {xs.length} ejercicios</Boton>}
    </section>
  )
}
