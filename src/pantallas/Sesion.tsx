import { Fragment, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { ContenidoEntreno, Entreno } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { versionPrevista } from '../dominio/ajuste.ts'
import { llevaCarga, pesoTexto, salto, sinPeso, sinReps, subidas } from '../dominio/cargas.ts'
import { alternativasDe, NOMBRE_CLASE, versionEnCasa } from '../dominio/entreno.ts'
import { formatear } from '../dominio/fechas.ts'
import type { SesionGuardada } from '../dominio/planificacion.ts'
import { ultimaComparable, type SerieGuardada } from '../dominio/progreso.ts'
import type { Ejercicio, ItemSesion, VersionSesion } from '../dominio/tipos.ts'
import { Boton, Confirmar, Hoja, Icono, Segmento } from '../ui/base.tsx'
import { MarcarHecha } from '../ui/hecha.tsx'
import { MiniFigura, Video } from '../ui/figura.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Temporizador, useTemporizador } from '../ui/temporizador.tsx'
import { dosisTexto, enBloque, entrenoDe, grupoDe, mayuscula, nombreBloque, pesoDeHoy, primerEntreno, duracionVersion, rotuloBloque } from './comun.ts'
import { HojaFichas } from './Ejercicio.tsx'
import { Valorar } from './Valorar.tsx'

export function Sesion() {
  const { id = '' } = useParams()
  const { datos } = useFit()
  const s = datos.sesiones.find((x) => x.id === id)
  if (!s) return <Navigate to="/entreno" replace />
  const e = entrenoDe(datos, s.id)
  return e ? <EnMarcha key={e.id} s={s} e={e} /> : <Previa s={s} />
}

function Previa({ s }: { s: SesionGuardada }) {
  const { datos, almacen } = useFit()
  const r = datos.confirmadas!.entreno
  const [version, setVersion] = useState<'habitual' | 'corta'>(() => versionPrevista(s.contenido))
  const visita = datos.visitas.find((v) => v.sesionId === s.id)
  // Siempre es en el gimnasio, salvo que ya se apuntara en casa.
  const lugar = visita?.lugar ?? 'gimnasio'
  // «Empezar», en Entreno, llega con ?ficha: se abre el primer ejercicio.
  const [q, setQ] = useSearchParams()
  const [ver, setVer] = useState<number | null>(() => (q.has('ficha') ? 0 : null))
  const f = hoy()
  const base = s.contenido[version]
  const casa = lugar === 'casa' ? versionEnCasa(base, r, ejercicioPorId) : null
  const ficha = casa?.version ?? base
  const todos = [...ficha.calentamiento, ...ficha.principal, ...ficha.calma]
  const puede = f >= datos.hogar.inicio
  // Si ya se marcó la visita, las series van a esa fecha; si no, a hoy.
  const fecha = visita?.fecha ?? f
  const empezar = () => {
    almacen.iniciarEntreno({ sesion: s, fecha, version, lugar, contenido: contenido(s, ficha) })
  }
  return (
    <>
      <Cabecera titulo={s.contenido.titulo} color="entreno" volver sub={`${NOMBRE_CLASE[s.contenido.clase]}, ${formatear(s.fecha, 'largo')}`} />
      <main className="contenido">
        {visita && <p className="nota verde">Hecha el {formatear(visita.fecha, 'largo')}. Puedes añadir las series si quieres.</p>}
        {s.contenido.corta.minutos < s.contenido.habitual.minutos && <Segmento etiqueta="Tiempo" valor={version} cambiar={setVersion} opciones={[{ id: 'habitual', nombre: `Normal, ${s.contenido.habitual.minutos} min` }, { id: 'corta', nombre: `Con prisa, ${s.contenido.corta.minutos} min` }]} />}
        {ficha.avisos.map((a) => <p key={a} className="nota ambar">{a}</p>)}
        {casa && casa.sinOpcion.length > 0 && <p className="nota ambar">Sin equivalente para casa: {casa.sinOpcion.join(', ')}.</p>}
        {puede ? (
          <div className="pila g6"><Boton primario ancho onClick={empezar}>{!visita && s.fecha > f ? 'Adelantar a hoy' : 'Empezar entrenamiento'}</Boton>
            {!visita && s.fecha <= f && <MarcarHecha sesion={s} />}</div>
        ) : <p className="nota">Podrás registrarla a partir del {formatear(primerEntreno(datos), 'dia-mes')}. Mientras, mira la técnica de cada ejercicio.</p>}
        <details className="ficha"><summary>Ejercicios · {todos.length}</summary>
        {([['Calentamiento', ficha.calentamiento], ['Trabajo principal', ficha.principal], ['Vuelta a la calma (opcional)', ficha.calma]] as const).map(([t, xs]) => xs.length > 0 && (
          <section key={t} className="pila g6"><h2>{t}</h2><div className="ficha" style={{ paddingBlock: 4 }}>{xs.map((i) => <Fragment key={i.clave}>{rotuloBloque(xs, i) && <p className="rotulo bloque">{rotuloBloque(xs, i)}</p>}<button type="button" className={`item compacto${enBloque(xs, i) ? ' en-bloque' : ''}`} onClick={() => setVer(todos.indexOf(i))}><MiniFigura id={i.ejercicioId} /><strong>{ejercicioPorId[i.ejercicioId]!.nombre}</strong><Icono n="der" t={18} /></button></Fragment>)}</div></section>
        ))}
        </details>
      </main>
      <HojaFichas items={todos} abierta={ver} cerrar={() => { setVer(null); if (q.has('ficha')) setQ({}, { replace: true }) }} />
    </>
  )
}

const contenido = (s: SesionGuardada, ficha: VersionSesion): ContenidoEntreno => ({
  clase: s.contenido.clase, titulo: s.contenido.titulo, ficha,
  nombres: Object.fromEntries([...ficha.calentamiento, ...ficha.principal, ...ficha.calma].map((i) => [i.ejercicioId, ejercicioPorId[i.ejercicioId]!.nombre])),
})

function EnMarcha({ s, e }: { s: SesionGuardada; e: Entreno }) {
  const { datos, almacen, yo } = useFit()
  const ir = useNavigate()
  const t = useTemporizador(yo.id)
  const [ver, setVer] = useState<number | null>(null)
  const [cambio, setCambio] = useState<ItemSesion | null>(null)
  const [preguntar, setPreguntar] = useState<'fin' | 'borrar' | 'valorar' | null>(null)
  const visita = datos.visitas.find((v) => v.sesionId === s.id)
  const series = datos.series.filter((x) => x.entreno === e.id)
  const hecho = !!visita && e.estado === 'finalizado'
  const { ficha } = e.contenido
  const todos = [...ficha.calentamiento, ...ficha.principal, ...ficha.calma]
  const verItem = (i: ItemSesion) => { setLista(false); setVer(todos.indexOf(i)) }
  const [lista, setLista] = useState(false)
  const completadas = (i: ItemSesion) => series.filter(x => x.clave === i.clave && x.ejercicio === i.ejercicioId && x.hecha).length
  const toque = useRef<[number, number] | null>(null)
  const [indice, setIndice] = useState(() => Math.max(0, ficha.principal.findIndex(i => completadas(i) < i.series)))
  const textoPeso = (i: ItemSesion) => { const j = ejercicioPorId[i.ejercicioId], peso = j && pesoDeHoy(datos, i, j, e.id); return peso ? ` · ${pesoTexto(j, peso.kg)}` : '' }
  const mostrar = (k: number) => {
    setIndice(k)
    setLista(false)
    window.scrollTo(0, 0)
  }
  const fin = () => { almacen.finalizar(e.id); t.quitar(); setPreguntar('valorar'); window.scrollTo(0, 0) }
  const cambiar = (nuevo: Ejercicio) => {
    const i = cambio!
    const viejo = ejercicioPorId[i.ejercicioId]!
    const rango: [number, number] = nuevo.medida === viejo.medida ? [i.min, i.max] : nuevo.medida === 'segundos' ? [20, 30] : nuevo.medida === 'minutos' ? [5, 8] : [12, 15]
    const mapa = (xs: ItemSesion[]) => xs.map((x) => (x.clave === i.clave ? { ...(nuevo.medida === viejo.medida ? sinPeso(x) : sinReps(sinPeso(x))), ejercicioId: nuevo.id, min: rango[0], max: rango[1], series: nuevo.medida === 'minutos' ? 1 : x.series } : x))
    almacen.cambiarContenido(e.id, { ...e.contenido, ficha: { ...ficha, calentamiento: mapa(ficha.calentamiento), principal: mapa(ficha.principal), calma: mapa(ficha.calma) }, nombres: { ...e.contenido.nombres, [nuevo.id]: nuevo.nombre } })
    setCambio(null)
  }
  const alt = cambio && alternativasDe(cambio.ejercicioId, datos.confirmadas!.entreno, ejercicioPorId)
  const descansar = (seg: number) => { if (seg && datos.ajustes.descansoAutomatico !== false && e.estado === 'en-curso') t.iniciar(seg) }
  // Al marcar una serie: descanso. En una biserie se pasa al siguiente sin descansar y, al acabar la vuelta, se descansa y se vuelve al primero.
  const alMarcar = (i: ItemSesion, queda: boolean, eraLaActual: boolean) => {
    const g = grupoDe(ficha.principal, i), siguiente = g[g.indexOf(i) + 1]
    if (g.length < 2) { if (queda) descansar(i.descansoS); return }
    if (e.estado !== 'en-curso' || !eraLaActual) return
    if (siguiente) { mostrar(ficha.principal.indexOf(siguiente)); return }
    if (g.some((x) => completadas(x) + Number(x === i) < x.series)) { descansar(i.descansoS); mostrar(ficha.principal.indexOf(g[0]!)) }
  }
  return (
    <div className={t.estado ? 'con-temporizador' : ''}>
      <Cabecera titulo={e.contenido.titulo} color="entreno" volver="/hoy" sub={`${mayuscula(formatear(e.fecha, 'corto'))} · Versión ${e.version === 'corta' ? 'con prisa' : 'habitual'}, ${duracionVersion(ficha)}`} />
      <main className="contenido en-serie">
        {hecho && <section className="ficha fila" style={{ gap: 16 }}><span className="sello nuevo">HECHO<br />{formatear(visita.fecha, 'corto')}</span><div className="crece pila g6"><h2>Sesión hecha</h2><p className="peq suave">Puedes corregir cualquier serie: se guarda sola.</p></div></section>}
        {e.estado === 'finalizado' && !visita && <div className="nota ambar pila"><p>Las series están guardadas, pero la sesión no está marcada como hecha.</p><Boton chico style={{ justifySelf: 'start' }} onClick={() => almacen.marcarAsistencia(e.fecha, e.lugar, s.id)}>Marcar como hecha</Boton></div>}
        <section className="ejercicio-actual" aria-label="Trabajo principal" onTouchStart={(x) => { const t = x.touches[0]!; toque.current = [t.clientX, t.clientY] }} onTouchEnd={(x) => {
          // Deslizar hacia un lado pasa de ejercicio, como en las fichas. Un gesto corto o en diagonal no cuenta.
          const t = x.changedTouches[0]!, [x0, y0] = toque.current ?? [t.clientX, t.clientY], dx = t.clientX - x0, dy = t.clientY - y0
          toque.current = null
          if (Math.abs(dx) < 70 || Math.abs(dx) < 2 * Math.abs(dy)) return
          const k = indice + (dx < 0 ? 1 : -1)
          if (k >= 0 && k < ficha.principal.length) mostrar(k)
        }}>
          <div className="fila entre envuelve">
            <Boton chico onClick={() => setLista(true)}><svg width="20" height="18" viewBox="0 0 20 18" aria-hidden="true"><path d="M6 3H19M6 9H19M6 15H19M1 3H2M1 9H2M1 15H2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg>Lista completa</Boton>
            {ficha.calentamiento.length > 0 && <Boton chico texto onClick={() => setLista(true)}>Calentamiento</Boton>}
          </div>
          <div className="avance" aria-hidden="true">{ficha.principal.map((i,k) =>
            <span key={i.clave} className={k === indice ? 'actual' : completadas(i) >= i.series ? 'terminado' : ''}/>)}</div>
          {ficha.principal.map((i, k) => <div key={i.clave} hidden={indice !== k}>
            <Registro key={i.ejercicioId} i={i} n={k + 1} e={e} series={series} cambiar={() => setCambio(i)} alMarcar={(queda, actual) => alMarcar(i, queda, actual)} />
          </div>)}
          <div className="fila">
            <Boton aria-label="Ejercicio anterior" disabled={!indice} onClick={() => mostrar(indice - 1)}><Icono n="izq"/></Boton>
            {indice + 1 < ficha.principal.length
              ? <Boton primario className="crece" onClick={() => mostrar(indice + 1)}>Siguiente ejercicio <Icono n="der"/></Boton>
              : <Boton className="crece" onClick={() => setLista(true)}>{ficha.calma.length ? 'Vuelta a la calma' : 'Revisar ejercicios'}</Boton>}
          </div>
        </section>
        <Hoja titulo="Lista completa" abierta={lista} cerrar={() => setLista(false)}>
          {ficha.calentamiento.length > 0 && <Bloque titulo="Calentamiento" items={ficha.calentamiento} ver={verItem} abierto />}
          <section><h2>Trabajo principal</h2>
            {ficha.principal.map((i,k) => <Fragment key={i.clave}>{rotuloBloque(ficha.principal, i) && <p className="rotulo bloque">{rotuloBloque(ficha.principal, i)}</p>}<button className={`item elegir-movimiento${enBloque(ficha.principal, i) ? ' en-bloque' : ''}`} aria-current={k === indice ? 'step' : undefined} onClick={() => mostrar(k)}>
              <MiniFigura id={i.ejercicioId}/><span><strong>{e.contenido.nombres[i.ejercicioId]}</strong>{completadas(i)} de {i.series} series{textoPeso(i)}</span>
            </button></Fragment>)}
          </section>
          {ficha.calma.length > 0 && <Bloque titulo="Vuelta a la calma (opcional)" items={ficha.calma} ver={verItem} abierto />}
        </Hoja>
        {e.estado === 'en-curso' ? (
          <div className="pila g6"><Boton primario={indice + 1 >= ficha.principal.length} ancho onClick={() => (series.some((x) => x.hecha) ? fin() : setPreguntar('fin'))}>Finalizar entrenamiento</Boton>
            <Link className="boton ancho" to="/hoy">Seguir más tarde</Link><p className="peq suave">Lo que apuntas queda guardado aunque salgas.</p></div>
        ) : <div className="pila g6"><Link className="boton primario ancho" to="/hoy">Volver a Hoy</Link><Link className="boton ancho" to="/progreso">Ver mi progreso</Link></div>}
        <Boton texto peligro style={{ justifySelf: 'start' }} onClick={() => setPreguntar('borrar')}>Borrar entrenamiento</Boton>
      </main>
      {t.estado && <Temporizador t={t} />}
      <HojaFichas items={todos} abierta={ver} cerrar={() => setVer(null)} entreno={e.id} />
      <Hoja titulo="Cambiar ejercicio" abierta={!!cambio} cerrar={() => setCambio(null)}>
        {cambio && <p>En lugar de <strong>{ejercicioPorId[cambio.ejercicioId]!.nombre}</strong>. Lo que ya hayas apuntado se conserva.</p>}
        {alt && ([['Máquina ocupada: otra opción del gimnasio', alt.gimnasio], ['Con peso corporal o material de casa', alt.casa]] as const).map(([titulo, xs]) => xs.length > 0 && <div key={titulo}><h3>{titulo}</h3>{xs.map((x) => <button key={x.id} type="button" className="item" style={{ width: '100%', background: 'none', border: 0, borderTop: '1px solid var(--linea)', textAlign: 'left' }} onClick={() => cambiar(x)}><MiniFigura id={x.id} /><span><strong>{x.nombre}</strong><span className="peq suave">{x.equipoTexto}</span></span></button>)}</div>)}
        {alt && !alt.gimnasio.length && !alt.casa.length && <p>No hay otra opción en el catálogo compatible con lo que evitas. Puedes saltarte este ejercicio.</p>}
      </Hoja>
      {preguntar === 'valorar' && <Valorar e={e} cerrar={() => setPreguntar(null)} />}
      <Confirmar titulo="¿Terminar sin apuntar series?" abierta={preguntar === 'fin'} cerrar={() => setPreguntar(null)} si="Marcar como hecha y terminar" aceptar={fin}><p>La sesión cuenta igual y podrás añadir las series después.</p></Confirmar>
      <Confirmar titulo="Borrar entrenamiento" peligro abierta={preguntar === 'borrar'} cerrar={() => setPreguntar(null)} si="Borrar entrenamiento" aceptar={() => void almacen.hacer((b) => b.rpc('borrar_entreno', { p_id: e.id, p_con_visita: true }), 'Entrenamiento borrado.').then((ok) => { if (ok) { t.quitar(); void ir('/hoy') } else setPreguntar(null) })}>
        <p>Se borran las {series.length} series registradas y la visita de esta sesión. No se puede deshacer.</p><p className="suave">La sesión sigue en tu calendario como pendiente.</p></Confirmar>
    </div>
  )
}

function Bloque({ titulo, items, ver, abierto }: { titulo: string; items: ItemSesion[]; ver: (i: ItemSesion) => void; abierto: boolean }) {
  return <details className="ficha" open={abierto} style={{ paddingBlock: 6 }}><summary><h2 style={{ fontSize: '1.4rem' }}>{titulo}</h2></summary>{items.map((i) => { const e = ejercicioPorId[i.ejercicioId]!; return <button key={i.clave} type="button" className="item compacto" onClick={() => ver(i)}><MiniFigura id={e.id} /><span><strong>{e.nombre}</strong><span className="num">{dosisTexto(i, e)}</span></span></button> })}</details>
}

type Sugerida = Pick<SerieGuardada, 'cantidad' | 'cargaKg'>
const MOTIVO = { empezar: 'Para empezar. Si te sobra, sube; si no llegas, baja.', repetir: 'Como la última vez.', subir: 'Sube: la última vez llegaste a todas.', ajuste: 'Un poco más, como aceptaste.', propio: 'El que pusiste en tu perfil.' } as const
const UNIDAD = { repeticiones: 'Rep.', segundos: 'Seg.', minutos: 'Min' } as const

function Registro({ i, n, e, series, cambiar, alMarcar }: { i: ItemSesion; n: number; e: Entreno; series: SerieGuardada[]; cambiar: () => void; alMarcar: (queda: boolean, eraLaActual: boolean) => void }) {
  const { datos } = useFit()
  const j = ejercicioPorId[i.ejercicioId]
  const propias = series.filter((s) => s.clave === i.clave && s.ejercicio === i.ejercicioId).sort((a, b) => a.numero - b.numero)
  const otras = series.filter((s) => s.clave === i.clave && s.ejercicio !== i.ejercicioId && s.hecha)
  const [extra, setExtra] = useState(0)
  const filas = Math.max(i.series, extra, propias.at(-1)?.numero ?? 0)
  const actual = Array.from({length: filas}, (_,k) => k+1).find(n => !propias.some(s => s.numero === n && s.hecha))
  const ultima = ultimaComparable(datos.series, datos.entrenos, i.ejercicioId, e.id)
  if (!j) return <div className="ficha"><h3>{e.contenido.nombres[i.ejercicioId] ?? i.ejercicioId}</h3><p className="suave">Este ejercicio ya no está en el catálogo. Tus series se conservan.</p></div>
  const conCarga = llevaCarga(j)
  const peso = pesoDeHoy(datos, i, j, e.id)
  const kg = j.modoCarga === 'por-mano' ? 'por mano' : 'total'
  // Lo que se propone en cada serie: lo de la serie anterior de hoy; si no, lo de la última vez, salvo que toque subir.
  // Con repeticiones distintas en cada serie, cada vez que bajan se propone un salto más de peso.
  const mas = (desde: number, k: number, kg: number | null | undefined) => { if (kg == null) return kg; let p = kg; for (let n = subidas(i.reps, k) - subidas(i.reps, desde); n > 0; n--) p += salto(j, p); return p }
  const grupo = grupoDe(e.contenido.ficha.principal, i), otros = grupo.filter((x) => x !== i).map((x) => e.contenido.nombres[x.ejercicioId] ?? ejercicioPorId[x.ejercicioId]?.nombre)
  const sugerida = (k: number): Sugerida => {
    const hoy = propias.filter((s) => s.numero < k + 1).at(-1), antes = peso?.motivo === 'subir' || peso?.motivo === 'ajuste' || peso?.motivo === 'propio' ? undefined : ultima?.series[k] ?? ultima?.series.at(-1)
    // La cinta se apunta en kilómetros: lo de otras veces pudo ser en minutos, así que se propone lo que pide la ficha.
    return { cantidad: i.reps?.[k] ?? hoy?.cantidad ?? (i.km ? null : antes?.cantidad) ?? null, cargaKg: (hoy ? mas(hoy.numero - 1, k, hoy.cargaKg) : null) ?? antes?.cargaKg ?? mas(0, k, peso?.kg) ?? null }
  }
  return (
    <article className="registro" aria-label={j.nombre}>
      <div aria-live="polite">
        <p className="rotulo">Ejercicio {n} de {e.contenido.ficha.principal.length}</p>
        <h2>{j.nombre}</h2>
        {otros.length > 0 && <p className="peq aviso-bloque"><strong>{nombreBloque(grupo.length)}</strong> con {otros.join(' y ')}: seguidos, sin descanso.</p>}
      </div>
      <Video key={j.id} e={j} />
      <div className="fila entre envuelve"><strong>{dosisTexto(i, j)}</strong>
        {i.descansoS > 0 && <span className="fila peq"><Icono n="reloj" t={18}/>Descanso {i.descansoS} s</span>}
      </div>
      {peso && <p className="peso-hoy"><strong className="num">{pesoTexto(j, peso.kg)}</strong><span className="peq">{MOTIVO[peso.motivo]}</span></p>}
      {i.nota && <p className="peq">{i.nota}</p>}
      {ultima && <p className="nota num">Última vez ({formatear(ultima.fecha, 'corto')}): {ultima.series.map((s) => `${s.cargaKg ? `${s.cargaKg.toLocaleString('es-ES')} kg × ` : ''}${s.cantidad ?? '–'}`).join(' · ')}</p>}
      <div className="fila entre envuelve">
        <strong aria-live="polite">{actual ? `Serie ${actual} de ${filas}` : 'Series completas'}</strong>
        <Boton chico texto aria-label={`Cambiar ejercicio: ${j.nombre}`} onClick={cambiar}><Icono n="refrescar" t={18}/>Cambiar</Boton>
      </div>
      <table className="series">
        <thead><tr><th scope="col"><span className="solo-lector">Serie</span></th><th scope="col">{i.km ? 'Km' : UNIDAD[j.medida]}{j.porLado && <span className="sub"> por lado</span>}</th>{conCarga && <th scope="col">kg<span className="sub"> {kg}</span></th>}<th scope="col">Esfuerzo</th><th scope="col"><span className="solo-lector">Hecha</span></th></tr></thead>
        <tbody>{Array.from({ length: filas }, (_, k) => <FilaSerie key={k + 1} actual={actual === k+1} numero={k + 1} j={j} i={i} e={e} guardada={propias.find((s) => s.numero === k + 1)} previa={sugerida(k)} conCarga={conCarga} descansar={() => alMarcar(k + 1 < filas, actual === k + 1)} />)}</tbody>
      </table>
      <p className="peq suave">{j.equipoTexto}</p>
      {otras.length > 0 && <p className="peq suave">También apuntaste {otras.length} {otras.length === 1 ? 'serie' : 'series'} de {e.contenido.nombres[otras[0]!.ejercicio] ?? ejercicioPorId[otras[0]!.ejercicio]?.nombre}.</p>}
      {filas < 10 && j.medida !== 'minutos' && <Boton chico texto onClick={() => setExtra(filas + 1)}>+ Serie</Boton>}
    </article>
  )
}

const aNumero = (s: string): number | null | undefined => {
  if (!s.trim()) return null
  const v = Number(s.trim().replace(',', '.'))
  return Number.isFinite(v) ? v : undefined
}
const aTexto = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v).replace('.', ','))

function FilaSerie({ actual, numero, j, i, e, guardada, previa, conCarga, descansar }: { actual: boolean; numero: number; j: Ejercicio; i: ItemSesion; e: Entreno; guardada: SerieGuardada | undefined; previa: Sugerida; conCarga: boolean; descansar: () => void }) {
  const { almacen } = useFit()
  const [cantidad, setCantidad] = useState<string | null>(null)
  const [kg, setKg] = useState<string | null>(null)
  const vCantidad = cantidad ?? aTexto(guardada?.cantidad)
  const vKg = kg ?? aTexto(guardada?.cargaKg)
  const maximo = i.km ? 100 : j.medida === 'repeticiones' ? 200 : j.medida === 'segundos' ? 3600 : 300
  const unidad = i.km ? 'Km' : UNIDAD[j.medida]
  const nC = aNumero(vCantidad), nK = aNumero(vKg)
  const malC = nC === undefined || (nC !== null && (nC < 0 || nC > maximo || (j.medida === 'repeticiones' && !Number.isInteger(nC))))
  const malK = nK === undefined || (nK !== null && (nK < 0 || nK > 1000))
  const guardar = (x: Partial<SerieGuardada>) => {
    if (malC || malK) return
    const fila = { cantidad: nC ?? null, cargaKg: conCarga ? nK ?? null : null, esfuerzo: guardada?.esfuerzo ?? null, hecha: guardada?.hecha ?? false, ...x }
    if (!guardada && fila.cantidad === null && fila.cargaKg === null && fila.esfuerzo === null && !fila.hecha) return
    if (guardada && guardada.cantidad === fila.cantidad && guardada.cargaKg === fila.cargaKg && guardada.esfuerzo === fila.esfuerzo && guardada.hecha === fila.hecha) return
    almacen.guardarSerie({ entreno: e.id, clave: i.clave, ejercicio: j.id, numero, modoCarga: j.modoCarga, porLado: j.porLado, ...fila })
    setCantidad(null); setKg(null)
  }
  const hecha = guardada?.hecha ?? false
  const marcar = () => {
    // Al marcar sin escribir, vale lo sugerido: el peso indicado y, si no hay otra referencia, el extremo bajo del rango.
    const c = nC ?? (hecha ? null : previa.cantidad ?? i.km ?? i.min)
    const k = conCarga ? nK ?? (hecha ? null : previa.cargaKg ?? null) : null
    guardar({ hecha: !hecha, cantidad: c ?? null, cargaKg: k ?? null })
    if (!hecha) descansar()
  }
  const de = `serie ${numero} de ${j.nombre}`
  return (
    <>
      <tr aria-current={actual ? 'step' : undefined}>
        <td>{numero}</td>
        <td><input inputMode={j.medida === 'repeticiones' ? 'numeric' : 'decimal'} aria-label={`${unidad} ${de}`} aria-invalid={malC} placeholder={aTexto(previa.cantidad) || `${i.km ?? i.min}`} value={vCantidad} onChange={(x) => setCantidad(x.target.value)} onBlur={() => guardar({})} onFocus={(x) => x.target.select()} /></td>
        {conCarga && <td><input inputMode="decimal" aria-label={`Kilos ${de}`} aria-invalid={malK} placeholder={aTexto(previa.cargaKg) || '–'} value={vKg} onChange={(x) => setKg(x.target.value)} onBlur={() => guardar({})} onFocus={(x) => x.target.select()} /></td>}
        <td><select aria-label={`Esfuerzo, opcional, ${de}`} value={guardada?.esfuerzo ?? ''} onChange={(x) => guardar({ esfuerzo: x.target.value ? Number(x.target.value) : null })}><option value="">–</option>{[[3, 'Fácil'], [5, 'Medio'], [7, 'Alto'], [9, 'Muy alto']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></td>
        <td><button type="button" className="hecho" aria-pressed={hecha} aria-label={hecha ? `Desmarcar ${de}` : `Marcar hecha la ${de}`} disabled={malC || malK} onClick={marcar}><Icono n="ok" /></button></td>
      </tr>
      {(malC || malK) && <tr><td colSpan={5}><p className="error peq" role="alert">{malC ? `Escribe un número entre 0 y ${maximo}${j.medida === 'repeticiones' ? ', sin decimales' : ''}.` : 'Escribe los kilos entre 0 y 1000.'}</p></td></tr>}
    </>
  )
}
