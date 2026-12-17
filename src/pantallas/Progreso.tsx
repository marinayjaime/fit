import { useState } from 'react'
import { Link } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { leerKilos, pesoValido } from '../dominio/cuestionario.ts'
import { formatear, lunesDe } from '../dominio/fechas.ts'
import { contarVisitas, resumenSemana } from '../dominio/planificacion.ts'
import { cambioPeso, evolucion } from '../dominio/progreso.ts'
import { Boton, Campo, Icono } from '../ui/base.tsx'
import { GraficoLinea } from '../ui/grafico.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, VALORACIONES } from './comun.ts'
import { EtiquetaEstado } from './HojaDia.tsx'

export function Progreso() {
  const { datos } = useFit()
  const primera = lunesDe(datos.hogar.inicio)
  const actual = lunesDe(hoy())
  const total = contarVisitas(datos.visitas)
  const plan = datos.semanas.filter((s) => s.semana >= primera && s.semana <= actual).map((s) => resumenSemana(s.semana, datos.sesiones, datos.semanas, datos.visitas)).reduce((t, r) => ({ hechas: t.hechas + r.hechas, objetivo: t.objetivo + r.objetivo }), { hechas: 0, objetivo: 0 })
  return (
    <>
      <Cabecera titulo="Progreso" color="progreso" />
      <main className="contenido logros" style={{ ['--carton' as string]: 'var(--c-progreso)' }}>
        {actual >= primera && <section className="pila" aria-labelledby="tot"><h2 id="tot">Desde que empezaste</h2>
          <div className="resumen-plan logros-cab">
            <dl className="totales">
            <div><dt>Visitas al gimnasio</dt><dd className="num">{total.gimnasio}</dd></div>
            <div><dt>Entrenos en casa</dt><dd className="num">{total.casa}</dd></div>
            <div><dt>Plan cumplido</dt><dd className="num">{plan.hechas} de {plan.objetivo}</dd></div>
            </dl>
            <img src={`${import.meta.env.BASE_URL}volumen/medalla.png`} alt="" />
          </div>
          <details><summary>Cómo se cuentan las sesiones</summary><p className="peq suave">Incluye el plan hasta esta semana. Un entreno por tu cuenta suma asistencia, pero no cumple el plan. Una sesión en casa cumple el plan, pero no es una visita al gimnasio.</p></details></section>}
        <Peso />
        <Hechos />
        <Evolucion />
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
        const cuerpo = <><span className="crece">{mayuscula(formatear(fecha, 'largo'))}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{e?.contenido.titulo ?? s?.contenido.titulo ?? 'Por tu cuenta'}{(v ?? e)!.lugar === 'casa' && ', en casa'}{v?.extra && ', otra visita del día'}{e && `. Versión ${e.version === 'corta' ? 'con prisa' : 'habitual'}, ${n} ${n === 1 ? 'serie' : 'series'}`}{e?.contenido.valoracion && `. ${VALORACIONES.find(([v]) => v === e.contenido.valoracion)![1]}`}</span></span>{!v ? <EtiquetaEstado estado={e!.estado === 'en-curso' ? 'en-curso' : 'sin-registrar'} /> : s && <Icono n="der" />}</>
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

const kilos = (v: number) => `${v.toLocaleString('es-ES')} kg`

/** Actual y objetivo se escriben ahí mismo; debajo, lo que ha cambiado y en cuántos días. */
function Peso() {
  const { datos, almacen } = useFit()
  const pesos = datos.medidas.filter((m) => m.tipo === 'peso')
  const ultimo = pesos.at(-1)
  const cambio = cambioPeso(pesos)
  const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`
  return (
    <section className="pila" aria-labelledby="peso"><h2 id="peso">Peso</h2>
      <div className="ficha pila">
        <div className="peso-cab">
          <div><CampoKilos etiqueta="Actual" valor={ultimo?.valor ?? null} guardar={(v) => { if (v !== null) void almacen.guardarPeso(hoy(), v, undefined, 'Peso guardado.') }} />{ultimo && <p className="peq suave">{formatear(ultimo.fecha, 'corto')}</p>}</div>
          <div><CampoKilos etiqueta="Objetivo" valor={datos.ajustes.pesoObjetivo ?? null} guardar={(v) => void almacen.guardarPeso(hoy(), undefined, v, v === null ? 'Objetivo quitado.' : 'Objetivo guardado.')} /></div>
        </div>
        {cambio && <p className="peso-cambio"><strong className="num">De {kilos(cambio.total.de)} a {kilos(cambio.total.a)}</strong> en {dias(cambio.total.dias)}
          {cambio.tramo && <span className="peq suave">Último cambio: de {kilos(cambio.tramo.de)} a {kilos(cambio.tramo.a)} en {dias(cambio.tramo.dias)}</span>}</p>}
      </div>
    </section>
  )
}

/** Se guarda al salir del campo o al pulsar Intro. */
function CampoKilos({ etiqueta, valor, guardar }: { etiqueta: string; valor: number | null; guardar: (v: number | null) => void }) {
  const [texto, setTexto] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const salir = () => {
    if (texto === null) return
    const v = leerKilos(texto)
    if (!pesoValido(v)) { setError('Escribe los kilos, entre 30 y 300.'); return }
    setTexto(null)
    if (v !== valor) guardar(v)
  }
  return (
    <Campo etiqueta={etiqueta} error={error}>{(p) => <span className="campo-kg"><input {...p} inputMode="decimal" enterKeyHint="done" autoComplete="off" maxLength={6} placeholder="–" value={texto ?? (valor === null ? '' : String(valor).replace('.', ','))}
      onChange={(e) => { setTexto(e.target.value); setError(null) }} onBlur={salir} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /><span aria-hidden="true">kg</span></span>}</Campo>
  )
}
