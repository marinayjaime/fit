import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Medida } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { leerKilos, pesoValido } from '../dominio/cuestionario.ts'
import { formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { contarVisitas, resumenSemana, textoVisitas } from '../dominio/planificacion.ts'
import { evolucion, MINIMO_TENDENCIA, tendencia } from '../dominio/progreso.ts'
import { Boton, Campo, Confirmar, Icono, Segmento, Vacio } from '../ui/base.tsx'
import { GraficoLinea } from '../ui/grafico.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, semanaTexto } from './comun.ts'
import { EtiquetaEstado } from './HojaDia.tsx'

export function Progreso() {
  const { datos, almacen } = useFit()
  const { hash } = useLocation()
  const f = hoy()
  const primera = lunesDe(datos.hogar.inicio)
  const actual = lunesDe(f)
  const semanas: string[] = []
  for (let s = actual; s >= primera && semanas.length < 12; s = sumarDias(s, -7)) semanas.push(s)
  const total = contarVisitas(datos.visitas)
  const plan = datos.semanas.filter((s) => s.semana >= primera && s.semana <= actual).map((s) => resumenSemana(s.semana, datos.sesiones, datos.semanas, datos.visitas)).reduce((t, r) => ({ hechas: t.hechas + r.hechas, objetivo: t.objetivo + r.objetivo }), { hechas: 0, objetivo: 0 })
  return (
    <>
      <Cabecera titulo="Progreso" color="progreso" />
      <main className="contenido logros" style={{ ['--carton' as string]: 'var(--c-progreso)' }}>
        {semanas.length > 0 && <section className="pila" aria-labelledby="tot"><h2 id="tot">Desde que empezaste</h2>
          <div className="resumen-plan logros-cab">
            <dl className="totales">
            <div><dt>Visitas al gimnasio</dt><dd className="num">{total.gimnasio}</dd></div>
            <div><dt>Entrenos en casa</dt><dd className="num">{total.casa}</dd></div>
            <div><dt>Plan cumplido</dt><dd className="num">{plan.hechas} de {plan.objetivo}</dd></div>
            </dl>
            <img src={`${import.meta.env.BASE_URL}volumen/medalla.png`} alt="" />
          </div>
          <details><summary>Cómo se cuentan las sesiones</summary><p className="peq suave">Incluye el plan hasta esta semana. Un entreno por tu cuenta suma asistencia, pero no cumple el plan. Una sesión en casa cumple el plan, pero no es una visita al gimnasio.</p></details></section>}
        {datos.ajustes.ocultarMedidas ? <Boton chico texto style={{ justifySelf: 'start' }} onClick={() => void almacen.hacer((b) => b.guardar('ajustes', { preferencias: { ...datos.ajustes, ocultarMedidas: false } }))}>Mostrar peso y medidas</Boton> : <Peso />}
        <section className="pila" aria-labelledby="sem"><h2 id="sem">Semanas</h2>
          {semanas.length === 0 ? <Vacio titulo="Empieza el 21 de diciembre"><p>Aquí verás cada semana con sus sesiones y visitas.</p></Vacio> : (
            <div className="ficha pila">{semanas.map((s) => {
              const r = resumenSemana(s, datos.sesiones, datos.semanas, datos.visitas)
              return <div key={s} className="pila g6"><div className="fila entre envuelve"><strong>{semanaTexto(s)}</strong><span className="num">{datos.semanas.some((x) => x.semana === s) ? r.texto : 'Sin planificar'}</span></div>{r.gimnasio + r.casa > 0 && <p className="peq suave">{textoVisitas(r)}</p>}{r.objetivo > 0 && <div className="barra-sem" aria-hidden="true"><i style={{ width: `${Math.min(100, (r.hechas / r.objetivo) * 100)}%` }} /></div>}</div>
            })}</div>)}
        </section>
        <Hechos />
        <Evolucion />
        <details className="ficha" open={hash === '#revision'}><summary>Revisión de la semana</summary>
          <Revision semana={f < primera ? primera : actual} />
        </details>
      </main>
    </>
  )
}

/** Lo ya hecho, de lo último a lo primero. */
function Hechos() {
  const { datos } = useFit()
  const [todos, setTodos] = useState(false)
  const filas = [...datos.visitas.map((v) => ({ fecha: v.fecha, v, e: datos.entrenos.find((x) => v.sesionId && x.sesionId === v.sesionId) })),
    ...datos.entrenos.filter((e) => !datos.visitas.some((v) => v.sesionId && v.sesionId === e.sesionId)).map((e) => ({ fecha: e.fecha, v: null, e }))].sort((a, b) => b.fecha.localeCompare(a.fecha))
  return (
    <section className="pila" aria-labelledby="hechos"><h2 id="hechos">Entrenos hechos</h2>
      {!filas.length ? <p className="peq suave">Cuando termines el primero, aparecerá aquí.</p> : <ul className="ficha" style={{ paddingBlock: 4 }}>{(todos ? filas : filas.slice(0, 5)).map(({ fecha, v, e }) => {
        const s = datos.sesiones.find((x) => x.id === (v?.sesionId ?? e?.sesionId))
        const n = e ? datos.series.filter((x) => x.entreno === e.id && x.hecha).length : 0
        const cuerpo = <><span className="crece">{mayuscula(formatear(fecha, 'largo'))}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{e?.contenido.titulo ?? s?.contenido.titulo ?? 'Por tu cuenta'}{(v ?? e)!.lugar === 'casa' && ', en casa'}{v?.extra && ', otra visita del día'}{e && `. Versión ${e.version === 'corta' ? 'con prisa' : 'habitual'}, ${n} ${n === 1 ? 'serie' : 'series'}`}</span></span>{!v ? <EtiquetaEstado estado={e!.estado === 'en-curso' ? 'en-curso' : 'sin-registrar'} /> : s && <Icono n="der" />}</>
        return <li key={v?.id ?? e!.id}>{s ? <Link className="enlace-fila" to={`/sesion/${s.id}`}>{cuerpo}</Link> : <div className="enlace-fila">{cuerpo}</div>}</li>
      })}</ul>}
      {!todos && filas.length > 5 && <Boton onClick={() => setTodos(true)}>Ver los {filas.length}</Boton>}
    </section>
  )
}

function Evolucion() {
  const { datos } = useFit()
  const fecha = new Map(datos.entrenos.map((e) => [e.id, e.fecha]))
  const ids = [...new Set(datos.series.filter((s) => s.hecha).map((s) => s.ejercicio))]
  const [elegido, setElegido] = useState<string | null>(null)
  const id = elegido ?? ids.sort((a, b) => datos.series.filter((s) => s.ejercicio === b).length - datos.series.filter((s) => s.ejercicio === a).length)[0]
  const nombre = (x: string) => ejercicioPorId[x]?.nombre ?? datos.entrenos.map((e) => e.contenido.nombres[x]).find(Boolean) ?? x
  if (!id) return <section className="pila" aria-labelledby="evo"><h2 id="evo">Tu evolución</h2><p className="peq suave">Registra una serie para ver tu evolución.</p></section>
  const e = evolucion(datos.series, (x) => fecha.get(x), id)
  const j = ejercicioPorId[id]
  const unidad = e.medida === 'carga' ? (j?.modoCarga === 'por-mano' ? 'kg por mano' : 'kg') : j?.medida === 'segundos' ? 's' : j?.medida === 'minutos' ? 'min' : 'rep.'
  return (
    <section className="pila" aria-labelledby="evo"><h2 id="evo">Tu evolución</h2>
      <div className="ficha pila">
        <Campo etiqueta="Ejercicio">{(p) => <select {...p} value={id} onChange={(x) => setElegido(x.target.value)}>{[...ids].sort((a, b) => nombre(a).localeCompare(nombre(b), 'es')).map((x) => <option key={x} value={x}>{nombre(x)}</option>)}</select>}</Campo>
        {e.puntos.length >= 2 ? <GraficoLinea key={id} puntos={e.puntos} unidad={unidad} titulo={nombre(id)} /> : e.puntos[0] && <p>Un registro: <strong className="num">{e.puntos[0].etiqueta}{e.medida === 'cantidad' && ` ${unidad}`}</strong>, el {formatear(e.puntos[0].fecha, 'largo')}. Con dos verás la evolución.</p>}
        <p className="peq suave">Mejor serie de cada día, solo del mismo ejercicio. Los días sin registro no cuentan como cero.</p>
      </div>
    </section>
  )
}

function Revision({ semana }: { semana: string }) {
  const { datos, almacen } = useFit()
  const previa = datos.revisiones.find((r) => r.semana === semana)
  const [x, setX] = useState({ energia: previa?.energia ?? null, dificultad: previa?.dificultad ?? null, nota: previa?.nota ?? '' })
  const opciones = (etqs: [string, string, string]) => [{ id: '1', nombre: etqs[0] }, { id: '3', nombre: etqs[1] }, { id: '5', nombre: etqs[2] }]
  return (
    <section className="pila" id="revision" aria-label="Revisión de la semana"><p className="peq suave">Opcional. {semanaTexto(semana)}.</p>
      <Segmento etiqueta="Energía" valor={String(x.energia ?? '')} opciones={opciones(['Baja', 'Normal', 'Alta'])} cambiar={(v) => setX({ ...x, energia: Number(v) })} />
      <Segmento etiqueta="Los entrenos han sido" valor={String(x.dificultad ?? '')} opciones={opciones(['Fáciles', 'Justos', 'Duros'])} cambiar={(v) => setX({ ...x, dificultad: Number(v) })} />
      <Campo etiqueta="Qué conviene ajustar">{(p) => <textarea {...p} maxLength={500} value={x.nota} onChange={(e) => setX({ ...x, nota: e.target.value })} />}</Campo>
      <Boton onClick={() => void almacen.hacer((b) => b.guardar('revisiones', { semana, ...x }), 'Revisión guardada.')}>Guardar revisión</Boton>
      <div className="fila envuelve"><Link className="boton chico" to="/entreno">Ajustar los próximos días</Link><Link className="boton chico" to={`/menu?semana=${sumarDias(semana, 7)}`}>Ver el menú siguiente</Link></div>
    </section>
  )
}

const TIPOS: Record<Medida['tipo'], [string, string]> = { peso: ['Peso', 'kg'], cintura: ['Cintura', 'cm'], cadera: ['Cadera', 'cm'], pecho: ['Pecho', 'cm'], brazo: ['Brazo', 'cm'], muslo: ['Muslo', 'cm'] }

/** Peso actual y objetivo a la vista; el resto de medidas, dentro. */
function Peso() {
  const { datos, almacen } = useFit()
  const ultimo = datos.medidas.filter((m) => m.tipo === 'peso').at(-1)
  const objetivo = datos.ajustes.pesoObjetivo
  const [cambia, setCambia] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const kg = (v: number | null | undefined) => v == null ? '—' : `${v.toLocaleString('es-ES')} kg`
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    const v = leerKilos(cambia ?? '')
    if (!pesoValido(v)) { setError('Escribe los kilos, entre 30 y 300.'); return }
    void almacen.guardarPeso(hoy(), undefined, v, 'Peso objetivo guardado.').then((ok) => { if (ok) setCambia(null) })
  }
  return (
    <section className="pila" aria-labelledby="peso"><h2 id="peso">Peso</h2>
      <div className="ficha pila">
        <dl className="peso-cab">
          <div><dt>Actual</dt><dd className="num">{kg(ultimo?.valor)}</dd>{ultimo && <dd className="peq suave">{formatear(ultimo.fecha, 'corto')}</dd>}</div>
          <div><dt>Objetivo</dt><dd className="num">{kg(objetivo)}</dd></div>
        </dl>
        {cambia === null ? <Boton chico texto style={{ justifySelf: 'start' }} onClick={() => { setError(null); setCambia(objetivo == null ? '' : String(objetivo).replace('.', ',')) }}>{objetivo == null ? 'Poner un objetivo' : 'Cambiar el objetivo'}</Boton> : (
          <form className="pila" onSubmit={guardar} noValidate>
            <Campo etiqueta="Peso objetivo, en kilos" error={error}>{(p) => <input {...p} inputMode="decimal" autoComplete="off" maxLength={6} value={cambia} onChange={(e) => { setCambia(e.target.value); setError(null) }} />}</Campo>
            <div className="fila"><Boton type="submit" className="crece">Guardar objetivo</Boton><Boton texto onClick={() => setCambia(null)}>Cancelar</Boton></div>
          </form>)}
      </div>
      <details className="ficha"><summary>Apuntar peso o medidas</summary><Medidas /></details>
    </section>
  )
}

function Medidas() {
  const { datos, almacen } = useFit()
  const [tipo, setTipo] = useState<Medida['tipo']>('peso')
  const [fecha, setFecha] = useState(hoy())
  const [valor, setValor] = useState('')
  const [edita, setEdita] = useState<Medida | null>(null)
  const [borra, setBorra] = useState<Medida | null>(null)
  const [error, setError] = useState<string | null>(null)
  const xs = datos.medidas.filter((m) => m.tipo === tipo)
  const puntos = xs.map((m) => ({ fecha: m.fecha, valor: m.valor, etiqueta: '' }))
  const u = TIPOS[tipo][1]
  const guardar = (e: FormEvent) => {
    e.preventDefault()
    const v = Number(valor.trim().replace(',', '.'))
    if (!valor.trim() || !Number.isFinite(v) || v <= 0 || v >= 500) { setError(`Escribe un número válido en ${u}.`); return }
    // Una medida por tipo y día: repetir la fecha corrige la que había.
    const id = edita?.id ?? xs.find((m) => m.fecha === fecha)?.id ?? uuidNuevo()
    void almacen.hacer((b) => b.guardar('medidas', { id, fecha, tipo, valor: Math.round(v * 10) / 10 }), 'Medida guardada.').then((ok) => { if (ok) { setValor(''); setEdita(null); setFecha(hoy()) } })
  }
  return (
    <section className="pila" aria-label="Peso y medidas"><div className="fila entre envuelve"><Boton chico texto onClick={() => void almacen.hacer((b) => b.guardar('ajustes', { preferencias: { ...datos.ajustes, ocultarMedidas: true } }), 'Peso y medidas ocultos. No se borra nada.')}>Ocultar</Boton></div>
      <form className="pila" onSubmit={guardar} noValidate>
        <Campo etiqueta="Medida">{(p) => <select {...p} value={tipo} disabled={!!edita} onChange={(e) => setTipo(e.target.value as Medida['tipo'])}>{(Object.keys(TIPOS) as Medida['tipo'][]).map((t) => <option key={t} value={t}>{TIPOS[t][0]}</option>)}</select>}</Campo>
        <div className="fila" style={{ alignItems: 'start' }}><div className="crece"><Campo etiqueta="Fecha">{(p) => <input {...p} type="date" max={hoy()} value={fecha} onChange={(e) => setFecha(e.target.value || hoy())} />}</Campo></div><div className="crece"><Campo etiqueta={`Valor (${u})`} error={error}>{(p) => <input {...p} inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); setError(null) }} />}</Campo></div></div>
        <div className="fila"><Boton type="submit" className="crece">{edita ? 'Guardar cambio' : 'Guardar'}</Boton>{edita && <Boton texto onClick={() => { setEdita(null); setValor('') }}>Cancelar</Boton>}</div>
      </form>
      {puntos.length >= 2 && <GraficoLinea key={tipo} puntos={puntos} tendencia={tendencia(puntos)} unidad={u} titulo={TIPOS[tipo][0]} />}
      {puntos.length > 0 && puntos.length < MINIMO_TENDENCIA && <p className="peq suave">La tendencia aparece a partir de {MINIMO_TENDENCIA} registros.</p>}
      {xs.length > 0 && <details><summary>Editar registros ({xs.length})</summary><ul>{[...xs].reverse().map((m) => <li key={m.id} className="fila entre" style={{ borderBottom: '1px solid var(--linea)', minHeight: 52 }}><span className="num">{formatear(m.fecha, 'corto')}: <strong>{m.valor.toLocaleString('es-ES')} {u}</strong></span><span><Boton chico texto aria-label={`Editar el registro del ${formatear(m.fecha, 'largo')}`} onClick={() => { setEdita(m); setFecha(m.fecha); setValor(String(m.valor).replace('.', ',')) }}>Editar</Boton><Boton chico texto aria-label={`Borrar el registro del ${formatear(m.fecha, 'largo')}`} onClick={() => setBorra(m)}>Borrar</Boton></span></li>)}</ul></details>}
      <Confirmar titulo="Borrar medida" peligro abierta={!!borra} cerrar={() => setBorra(null)} si="Borrar" aceptar={() => void almacen.hacer((b) => b.borrar('medidas', { id: borra!.id }), 'Medida borrada.').then(() => setBorra(null))}><p>Se borra el registro del {borra && formatear(borra.fecha, 'largo')}.</p></Confirmar>
    </section>
  )
}
