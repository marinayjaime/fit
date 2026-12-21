import type { FormularioFit } from '../ui/borrador.ts'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { claveBorrador } from '../datos/cola.ts'
import { ES_DEMO, guardarLocal, hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { separarPeso, validarRespuestas } from '../dominio/cuestionario.ts'
import { generarSemana, NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diaSemana, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { aplicarDesde } from '../dominio/planificacion.ts'
import type { SesionGenerada } from '../dominio/tipos.ts'
import { Boton, Opciones } from '../ui/base.tsx'
import { MiniFigura } from '../ui/figura.tsx'
import { Letra } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { dosisTexto, duracionVersion, enBloque, mayuscula, previsualizarPlan, rotuloBloque, semanaTexto } from './comun.ts'

export function VistaPrevia() {
  const { almacen, datos, yo } = useFit()
  const ir = useNavigate()
  const borrador: FormularioFit | undefined = datos.borrador?.respuestas
  const pendiente = borrador?.entreno.sinElegir?.[0]
  const r = pendiente ? null : borrador ?? datos.confirmadas
  const dia = hoy()
  const porDefecto = dia < datos.hogar.inicio ? datos.hogar.inicio : aplicarDesde(dia)
  const [desde, setDesde] = useState(porDefecto)
  const [mantener, setMantener] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)
  // Se conserva entre reintentos: la base de datos reconoce la misma solicitud y no duplica.
  const [solicitud] = useState(uuidNuevo)

  const fallos = r ? validarRespuestas(r) : []
  const previa = useMemo(() => (r && !validarRespuestas(r).length ? previsualizarPlan(datos, yo.id, r, desde, new Set(mantener)) : null), [r, datos, yo.id, desde, mantener])
  if (!r) return <Navigate to={pendiente ? `/cuestionario?paso=${pendiente}` : '/cuestionario'} replace />
  if (!previa) return <Navigate to={`/cuestionario?paso=${fallos[0]?.paso ?? 'objetivo'}`} replace />

  const { plan, fusion } = previa
  const semana = lunesDe(desde)
  const primera = [...fusion.escribir, ...fusion.conservar].filter((s) => s.semana === semana).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const complicada = generarSemana({ usuarioId: yo.id, respuestas: r.entreno, semana, semanaBloque: 0, catalogo: ejercicioPorId, modo: 'complicada' })
  const esCambio = datos.sesiones.length > 0
  const cambian = datos.sesiones.filter((s) => s.fecha >= desde && (fusion.quitar.some((q) => q.id === s.id) || mantener.includes(s.id) || fusion.escribir.some((x) => x.id === s.id && (x.fecha !== s.fecha || JSON.stringify(x.contenido) !== JSON.stringify(s.contenido)))))
  // Se empieza el primer día elegido para entrenar, no el lunes de esa semana.
  const primerDia = (x: string) => { let f = x; while (!r.entreno.dias.includes(diaSemana(f))) f = sumarDias(f, 1); return f }
  const empieza = primerDia(porDefecto)
  const estaSemana = primerDia(dia) < porDefecto
  const opcionesDesde = [
    { id: porDefecto, nombre: `El ${formatear(empieza, 'largo')}`, efecto: 'La próxima semana.' },
    { id: dia, nombre: estaSemana ? `El ${formatear(primerDia(dia), 'largo')}` : 'Desde hoy', efecto: estaSemana ? 'Esta misma semana.' : `El primer entreno es el ${formatear(empieza, 'largo')}.` },
  ]
  const puedeElegir = dia > datos.hogar.inicio && dia < porDefecto
  const confirmar = async () => {
    setEnviando(true)
    const { respuestas, peso, pesoObjetivo } = separarPeso(r)
    const ok = await almacen.guardarPeso(dia, peso, pesoObjetivo) && await almacen.confirmarPlan({ solicitud, desde, respuestas, fusion }, 'Plan listo.')
    setEnviando(false)
    if (ok) { guardarLocal(claveBorrador(yo.id), null); void ir('/hoy', { replace: true }) }
  }

  return (
    <>
      <Cabecera titulo="Tu propuesta" volver="/cuestionario?paso=complicada" />
      <main className="contenido propuesta">
        <section className="pila" aria-labelledby="t1">
          <h2 id="t1">Primera semana de entreno</h2>
          <div className="resumen-plan">
            <div><strong>{primera.length} {primera.length === 1 ? 'sesión' : 'sesiones'}</strong>
            <p>{semanaTexto(semana)}</p></div>
            <img src={`${import.meta.env.BASE_URL}volumen/fuerza.png`} alt="" />
          </div>
          <details className="ficha"><summary>Cómo se adapta el plan</summary>
          <ul className="pila g6">{plan.explicaciones.map((x) => <li key={x}>{x}</li>)}</ul>
          </details>
          {plan.avisos.map((a) => <p key={a} className="nota ambar">{a}</p>)}
          {primera.map((s) => <ResumenSesion key={s.id} s={s} />)}
          {!primera.length && <p className="nota">Esta semana no hay sesiones a partir de la fecha elegida.</p>}
          <p className="peq suave">Son cuatro semanas, hasta el {formatear(sumarDias(plan.semanas.at(-1)!.semana, 6), 'corto')}.</p>
        </section>

        <details className="ficha"><summary>Si la semana se complica</summary>
          {complicada.sesiones.length === 0 ? <p className="nota">Semana de descanso. La siguiente retomas el plan normal.</p> : complicada.sesiones.map((s) => <ResumenSesion key={s.id} s={s} corta />)}
        </details>

        <section className="pila" aria-labelledby="t5">
          <h2 id="t5">{puedeElegir ? '¿Cuándo empiezas?' : `Empiezas el ${formatear(empieza, 'largo')}`}</h2>
          {puedeElegir && <Opciones etiqueta="Aplicar el plan" oculta valor={desde} opciones={opcionesDesde} cambiar={(v) => { setDesde(v); setMantener([]) }} />}
          {esCambio && cambian.length > 0 && (
            <details><summary>Elegir sesiones que no cambian ({cambian.length} afectadas)</summary>
              <div className="opciones">{cambian.map((s) => <label key={s.id} className="opcion"><input type="checkbox" checked={mantener.includes(s.id)} onChange={(e) => setMantener(e.target.checked ? [...mantener, s.id] : mantener.filter((x) => x !== s.id))} /><span><strong>{mayuscula(formatear(s.fecha, 'medio'))}</strong><span className="peq suave">Conservar {s.contenido.titulo.toLowerCase()}</span></span></label>)}</div>
            </details>
          )}
          {esCambio && <p className="peq suave">Se conservan tus registros, las sesiones empezadas y las que moviste a mano.</p>}
        </section>

        <div className="pila g6 confirmar-plan">
          <Boton primario ancho disabled={enviando} aria-busy={enviando} onClick={() => void confirmar()}>{enviando ? 'Guardando…' : 'Confirmar mi plan'}</Boton>
          <Link to="/cuestionario?paso=objetivo" className="boton ancho">Cambiar respuestas</Link>
        </div>
        {ES_DEMO && <p className="peq suave">Datos ficticios.</p>}
      </main>
    </>
  )
}

function ResumenSesion({ s, corta }: { s: SesionGenerada; corta?: boolean }) {
  const v = s.contenido.habitual
  return (
    <details className="ficha" style={{ padding: '10px 14px' }}>
      <summary style={{ gap: 12 }}><Letra clase={s.contenido.clase} mini /><span className="crece"><strong>{mayuscula(formatear(s.fecha, 'largo'))}</strong><br /><span className="peq suave">{s.contenido.titulo} · {duracionVersion(v)}</span></span></summary>
      <p className="peq suave">{NOMBRE_CLASE[s.contenido.clase]}{!corta && ` · Con prisa, ${s.contenido.corta.minutos} min`}</p>
      <ul className="pila g6">{v.principal.map((i) => <li className={`fila${enBloque(v.principal, i) ? ' en-bloque' : ''}`} key={i.clave}><MiniFigura id={i.ejercicioId} /><span>{rotuloBloque(v.principal, i) && <span className="rotulo bloque">{rotuloBloque(v.principal, i)}</span>}{ejercicioPorId[i.ejercicioId]!.nombre}<br /><span className="suave num">{dosisTexto(i, ejercicioPorId[i.ejercicioId]!)}</span></span></li>)}</ul>
    </details>
  )
}
