import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { EJERCICIOS, NOMBRE_PATRON } from '../contenido/ejercicios.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { EXPERIENCIAS } from '../dominio/cuestionario.ts'
import { NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, diaSemana, formatear, LETRA_DIA, lunesDe, mesVecino, semanasDelMes, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { estadoSesion, resumenSemana, textoVisitas } from '../dominio/planificacion.ts'
import type { Experiencia, FechaCivil, Patron } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Hoja, Icono, Segmento, Vacio } from '../ui/base.tsx'
import { MiniFigura, rutaFoto } from '../ui/figura.tsx'
import { Letra, letraDe } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, previsualizarPlan, previsualizarSemana, semanaTexto } from './comun.ts'
import { EtiquetaEstado, HojaDia } from './HojaDia.tsx'

type Vista = 'calendario' | 'historial' | 'catalogo'

export function PantallaEntreno() {
  const [q, setQ] = useSearchParams()
  const vista = (q.get('vista') as Vista | null) ?? 'calendario'
  return (
    <>
      <Cabecera titulo="Entreno" color="entreno" />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-entreno)' }}>
        <div className="segmento" role="group" aria-label="Sección de Entreno">
          {([['calendario', 'Calendario'], ['historial', 'Historial'], ['catalogo', 'Ejercicios']] as const).map(([id, nombre]) => <label key={id}><input type="radio" name="vista" checked={vista === id} onChange={() => setQ({ vista: id }, { replace: true })} /><span>{nombre}</span></label>)}
        </div>
        {vista === 'calendario' ? <Calendario /> : vista === 'historial' ? <Historial /> : <Catalogo />}
      </main>
    </>
  )
}

function Calendario() {
  const { datos } = useFit()
  const f = hoy()
  const inicial = f < datos.hogar.inicio ? datos.hogar.inicio : f
  const [mes, setMes] = useState(inicial.slice(0, 7))
  const [semana, setSemana] = useState(lunesDe(inicial))
  const [dia, setDia] = useState<FechaCivil | null>(null)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const proxima = datos.sesiones.filter((s) => s.fecha >= f && !datos.visitas.some((v) => v.sesionId === s.id)).sort((a, b) => a.fecha.localeCompare(b.fecha))[0]
  return (
    <>
      {proxima && <Link className="proxima" to={`/sesion/${proxima.id}`}>
        <img src={rutaFoto(proxima.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet', 2)} alt="" width={640} height={480} />
        <span className="rotulo">{proxima.fecha === f ? 'Hoy' : mayuscula(formatear(proxima.fecha, 'medio'))}</span>
        <strong>{proxima.contenido.titulo}</strong>
        <span className="fila peq"><Icono n="reloj" t={18} />{proxima.contenido.habitual.minutos} min · {proxima.contenido.habitual.principal.length} ejercicios</span>
      </Link>}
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
                const v = datos.visitas.find((x) => x.fecha === d)
                const est = s && estadoSesion(s, f, datos.visitas, enCurso)
                const texto = [s && `${NOMBRE_CLASE[s.contenido.clase]}, ${est!.replace('-', ' ')}`, v && !(s && v.sesionId === s.id) && 'visita registrada'].filter(Boolean).join('. ') || 'sin sesión'
                return <td key={d}><button type="button" aria-label={`${formatear(d, 'largo')}: ${texto}`} aria-current={d === f ? 'date' : undefined} className={`dia${d.slice(0, 7) !== mes ? ' otro-mes' : ''}${d === f ? ' hoy' : ''}${l === semana ? ' elegida' : ''}`} onClick={() => { setSemana(l); setDia(d) }}>
                  <span>{Number(d.slice(8))}</span>{s ? <span className={`marca ${est}`}>{est === 'realizada' ? <Icono n="ok" t={14} /> : letraDe(s.contenido.clase)}</span> : v ? <span className="marca realizada"><Icono n="ok" t={14} /></span> : <span style={{ height: 24 }} />}</button></td>
              })}</tr>
            ))}
          </tbody>
        </table>
        <div className="leyenda peq"><span><i />Planificada</span><span><i className="r" />Hecha</span><span><i className="s" />Omitida o sin registrar</span></div>
        {mes !== f.slice(0, 7) && <Boton chico style={{ justifySelf: 'start' }} onClick={() => { setMes(f.slice(0, 7)); setSemana(lunesDe(f)) }}>Ir a hoy</Boton>}
      </section>
      <DetalleSemana semana={semana} abrir={setDia} mover={(n) => { const s = sumarDias(semana, n * 7); setSemana(s); setMes(sumarDias(s, 3).slice(0, 7)) }} />
      <SiguienteBloque />
      <HojaDia fecha={dia} cerrar={() => setDia(null)} />
    </>
  )
}

function DetalleSemana({ semana, abrir, mover }: { semana: FechaCivil; abrir: (f: FechaCivil) => void; mover: (n: number) => void }) {
  const { datos } = useFit()
  const [ajuste, setAjuste] = useState(false)
  const f = hoy()
  const res = resumenSemana(semana, datos.sesiones, datos.semanas, datos.visitas)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const sesiones = datos.sesiones.filter((s) => s.semana === semana)
  const planificada = datos.semanas.some((s) => s.semana === semana)
  const sueltas = datos.visitas.filter((v) => v.fecha >= semana && v.fecha <= sumarDias(semana, 6) && !sesiones.some((s) => s.id === v.sesionId))
  return (
    <section className="pila" aria-label="Semana elegida">
      <div className="semana-nav">
        <button type="button" aria-label="Semana anterior" onClick={() => mover(-1)}><Icono n="izq" /></button>
        <div aria-live="polite"><h2 style={{ fontSize: '1.45rem' }}>{semanaTexto(semana)}</h2><p className="peq">{planificada ? <><strong>{res.texto}</strong></> : 'Sin planificar'}</p>{res.gimnasio + res.casa > 0 && <p className="peq suave">{textoVisitas(res)}</p>}</div>
        <button type="button" aria-label="Semana siguiente" onClick={() => mover(1)}><Icono n="der" /></button>
      </div>
      {res.modo === 'complicada' && <p className="nota ambar">Versión de semana complicada.</p>}
      {(sesiones.length > 0 || sueltas.length > 0) && <div className="ficha" style={{ paddingBlock: 4 }}>
        {sesiones.map((s) => {
          const v = datos.visitas.find((x) => x.sesionId === s.id)
          return <button key={s.id} type="button" className="enlace-fila" onClick={() => abrir(s.fecha)}><span className="con-letra"><MiniFigura id={s.contenido.habitual.principal[0]?.ejercicioId ?? 'sentadilla-goblet'} /><Letra clase={s.contenido.clase} mini /></span><span className="crece">{mayuscula(formatear(s.fecha, 'medio'))}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{s.contenido.titulo}, {s.contenido.habitual.minutos} min{v && v.fecha !== s.fecha && `. Hecha el ${formatear(v.fecha, 'medio')}`}</span></span><EtiquetaEstado estado={estadoSesion(s, f, datos.visitas, enCurso)} /></button>
        })}
        {sueltas.map((v) => <button key={v.id} type="button" className="enlace-fila" onClick={() => abrir(v.fecha)}><span className="crece">{mayuscula(formatear(v.fecha, 'largo'))}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{v.extra ? 'Otra visita' : 'Visita'} {v.lugar === 'casa' ? 'en casa' : 'al gimnasio'}{v.sesionId ? ', de otra semana' : ' libre'}</span></span><EtiquetaEstado estado="realizada" /></button>)}
      </div>}
      {planificada && sumarDias(semana, 6) >= f && <Boton onClick={() => setAjuste(true)}>{res.modo === 'complicada' ? 'Cambiar esta semana' : 'Es una semana complicada'}</Boton>}
      {ajuste && <AjusteSemana semana={semana} cerrar={() => setAjuste(false)} />}
    </section>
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

function SiguienteBloque() {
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
    <section className="ficha pila" aria-labelledby="bloque">
      <h2 id="bloque">Siguiente bloque</h2>
      <p>{ultima ? `Tienes plan hasta el ${formatear(sumarDias(ultima, 6), 'dia-mes')}.` : 'Aún no hay semanas planificadas.'}</p>
      <Boton onClick={() => setAbierto(true)}>Planificar siguiente bloque</Boton>
      <Hoja titulo="Siguiente bloque" abierta={abierto} cerrar={() => setAbierto(false)}>
        <p>Cuatro semanas desde el <strong>{formatear(desde, 'largo')}</strong>. Tu historial no cambia y no subimos cargas por ti: los pesos los decides en cada sesión.</p>
        <Campo etiqueta="Nivel del bloque">{(p) => <select {...p} value={nivel} onChange={(e) => setNivel(e.target.value as Experiencia)}>{EXPERIENCIAS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>}</Campo>
        {previa && <ul className="pila g6">{previa.fusion.escribir.filter((s) => s.semana === lunesDe(desde)).map((s) => <li key={s.id} className="fila"><Letra clase={s.contenido.clase} mini /><span>{mayuscula(formatear(s.fecha, 'largo'))}: {s.contenido.titulo.toLowerCase()}, {s.contenido.habitual.minutos} min</span></li>)}</ul>}
        <Boton primario ancho disabled={ocupado} onClick={() => void (async () => { setOcupado(true); const ok = await almacen.confirmarPlan({ solicitud, desde, respuestas: r, fusion: previa!.fusion, cocina: null, propuesta: null }); setOcupado(false); if (ok) { setSolicitud(uuidNuevo()); setAbierto(false) } })()}>Añadir estas cuatro semanas</Boton>
        <Link to="/cuestionario" className="boton ancho">Cambiar más respuestas antes</Link>
      </Hoja>
    </section>
  )
}

function Historial() {
  const { datos } = useFit()
  const filas = [...datos.visitas.map((v) => ({ fecha: v.fecha, v, e: datos.entrenos.find((x) => v.sesionId && x.sesionId === v.sesionId) })),
    ...datos.entrenos.filter((e) => !datos.visitas.some((v) => v.sesionId && v.sesionId === e.sesionId)).map((e) => ({ fecha: e.fecha, v: null, e }))].sort((a, b) => b.fecha.localeCompare(a.fecha))
  if (!filas.length) return <Vacio titulo="Aquí verás tus entrenos"><p>Cuando marques tu primera visita aparecerá en esta lista.</p></Vacio>
  return (
    <ul className="ficha" style={{ paddingBlock: 4 }}>{filas.map(({ fecha, v, e }) => {
      const s = datos.sesiones.find((x) => x.id === (v?.sesionId ?? e?.sesionId))
      const n = e ? datos.series.filter((x) => x.entreno === e.id && x.hecha).length : 0
      const cuerpo = <><span className="crece">{mayuscula(formatear(fecha, 'largo'))}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{e?.contenido.titulo ?? s?.contenido.titulo ?? 'Visita libre'}{(v ?? e)!.lugar === 'casa' && ', en casa'}{v?.extra && ', otra visita del día'}{e && `. Versión ${e.version === 'corta' ? 'con prisa' : 'habitual'}, ${n} ${n === 1 ? 'serie' : 'series'}`}</span></span>{!v ? <EtiquetaEstado estado={e!.estado === 'en-curso' ? 'en-curso' : 'sin-registrar'} /> : s && <Icono n="der" />}</>
      return <li key={v?.id ?? e!.id}>{s ? <Link className="enlace-fila" to={`/sesion/${s.id}`}>{cuerpo}</Link> : <div className="enlace-fila">{cuerpo}</div>}</li>
    })}</ul>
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
