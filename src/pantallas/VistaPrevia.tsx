import type { FormularioFit } from '../ui/borrador.ts'
import { AvisosPlatos, Criterios, SemanaPlatos } from '../ui/semana.tsx'
import { Plato } from '../ui/plato.tsx'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { claveBorrador } from '../datos/cola.ts'
import { ES_DEMO, guardarLocal, hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, separarPeso, TIPOS_COMIDA, validarRespuestas } from '../dominio/cuestionario.ts'
import { generarSemana, NOMBRE_CLASE } from '../dominio/entreno.ts'
import { diasDeSemana, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { uuidNuevo } from '../dominio/ids.ts'
import { conRaciones, ingredientesEvitados, num, recetaDe, type PreferenciasCocina } from '../dominio/menu.ts'
import { aplicarDesde } from '../dominio/planificacion.ts'
import type { SesionGenerada } from '../dominio/tipos.ts'
import { Boton, Contador, Opciones } from '../ui/base.tsx'
import { MiniFigura } from '../ui/figura.tsx'
import { Letra } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Acuerdo } from './Acuerdo.tsx'
import { acuerdoDe, dosisTexto, mayuscula, previsualizarMenu, previsualizarPlan, semanaTexto } from './comun.ts'

const SEMANAS_MENU = 4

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
  const [raciones, setRaciones] = useState<Record<string, number>>({})
  const [compartir, setCompartir] = useState(() => !!datos.cocina.find((c) => c.usuario === yo.id)?.evitar)
  const [elegido, setElegido] = useState<PreferenciasCocina | null>(null)
  const [provisional, setProvisional] = useState(false)
  const [enviando, setEnviando] = useState(false)
  // Se conserva entre reintentos: la base de datos reconoce la misma solicitud y no duplica.
  const [solicitud] = useState(uuidNuevo)
  const [idPropuesta] = useState(uuidNuevo)

  const fallos = r ? validarRespuestas(r) : []
  const previa = useMemo(() => (r && !validarRespuestas(r).length ? previsualizarPlan(datos, yo.id, r, desde, new Set(mantener)) : null), [r, datos, yo.id, desde, mantener])
  const pacto = r && acuerdoDe(datos, yo.id, r.nutricion)
  const acuerdo = pacto && (elegido ?? pacto.valor)
  const conAcuerdo = useMemo(() => ({ ...datos, acuerdo: acuerdo ?? datos.acuerdo }), [datos, acuerdo])
  const menu = useMemo(() => (r ? previsualizarMenu(conAcuerdo, yo.id, r.nutricion, desde, SEMANAS_MENU, provisional) : null), [r, conAcuerdo, yo.id, desde, provisional])
  if (!r) return <Navigate to={pendiente ? `/cuestionario?paso=${pendiente}` : '/cuestionario'} replace />
  if (!previa || !menu) return <Navigate to={`/cuestionario?paso=${fallos[0]?.paso ?? 'objetivo'}`} replace />

  const { plan, fusion } = previa
  const otra = datos.miembros.find((m) => m.id !== yo.id)
  const semana = lunesDe(desde)
  const primera = [...fusion.escribir, ...fusion.conservar].filter((s) => s.semana === semana).sort((a, b) => a.fecha.localeCompare(b.fecha))
  const complicada = generarSemana({ usuarioId: yo.id, respuestas: r.entreno, semana, semanaBloque: 0, catalogo: ejercicioPorId, modo: 'complicada' })
  const esCambio = datos.sesiones.length > 0
  const cambian = datos.sesiones.filter((s) => s.fecha >= desde && (fusion.quitar.some((q) => q.id === s.id) || mantener.includes(s.id) || fusion.escribir.some((x) => x.id === s.id && (x.fecha !== s.fecha || JSON.stringify(x.contenido) !== JSON.stringify(s.contenido)))))
  const opcionesDesde = [
    { id: porDefecto, nombre: `Desde el ${formatear(porDefecto, 'largo')}`, efecto: porDefecto === datos.hogar.inicio ? 'Inicio del programa.' : 'La próxima semana completa.' },
    ...(dia > datos.hogar.inicio && dia < porDefecto ? [{ id: dia, nombre: 'Desde hoy', efecto: 'También cambia lo pendiente de esta semana.' }] : []),
  ]
  const dias = diasDeSemana(semana).filter((f) => f >= desde)
  // Si solo cambia el entreno, el menú que ya hay se queda como está.
  const fechas = new Map(datos.menu.comidas.map((c) => [c.id, c.fecha]))
  const tieneMenu = datos.menu.asignaciones.some((a) => a.para === yo.id && fechas.get(a.comida)! >= desde)
  const cambiaMenu = !tieneMenu || !!datos.propuesta || JSON.stringify(r.nutricion) !== JSON.stringify(datos.confirmadas?.nutricion)
  const otraLista = datos.cocina.some((c) => c.usuario === otra?.id)
  const evitados = ingredientesEvitados(r.nutricion.restricciones, COCINA.ingredientes)

  const confirmar = async () => {
    setEnviando(true)
    const n = r.nutricion
    const { respuestas, peso, pesoObjetivo } = separarPeso(r)
    const ok = await almacen.guardarPeso(dia, peso, pesoObjetivo) && await almacen.guardarAcuerdo(cambiaMenu ? acuerdo : null) && await almacen.confirmarPlan({
      solicitud, desde, respuestas, fusion,
      cocina: { minutos: n.minutosCocina, presupuesto: n.presupuesto, modalidad: n.modalidad, evitar: compartir ? evitados : null },
      propuesta: cambiaMenu ? { id: idPropuesta, desde, contenido: { raciones, semanas: SEMANAS_MENU } } : null,
    }, cambiaMenu ? '' : undefined)
    // Una sola confirmación deja listo todo. Si falla solo el menú, queda guardado como propuesto y Hoy lo dice.
    if (ok && cambiaMenu) await almacen.aplicarMenu(conRaciones(menu.menu, yo.id, raciones), 'Todo listo: entreno, menú y compra.', idPropuesta)
    setEnviando(false)
    if (ok) { guardarLocal(claveBorrador(yo.id), null); void ir('/hoy', { replace: true }) }
  }

  return (
    <>
      <Cabecera titulo="Tu propuesta" volver="/cuestionario?paso=modalidad" />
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
          <p className="peq suave">Son cuatro semanas, del {formatear(desde, 'corto')} al {formatear(sumarDias(plan.semanas.at(-1)!.semana, 6), 'corto')}.</p>
        </section>

        <details className="ficha"><summary>Si la semana se complica</summary>
          {complicada.sesiones.length === 0 ? <p className="nota">Semana de descanso. La siguiente retomas el plan normal.</p> : complicada.sesiones.map((s) => <ResumenSesion key={s.id} s={s} corta />)}
        </details>

        {!cambiaMenu ? <p className="nota">Tu menú y la compra se quedan como están.</p> : <><section className="pila" aria-labelledby="t3">
          <h2 id="t3">Primera semana de menú</h2>
          <SemanaPlatos menu={menu.menu} semana={semana} usuario={yo.id}/>
          <AvisosPlatos menu={menu.menu} fechas={dias} usuario={yo.id}/>
          {tieneMenu && <p className="peq suave">Las comidas que cambiaste a mano se quedan como están.</p>}
          <Criterios textos={menu.criterios}/>
          {menu.avisos.map((a) => <p key={a} className="nota ambar">{a}</p>)}
          <details className="ficha"><summary>Ver platos y ajustar raciones</summary>
          <CargaCocina menu={menu.menu} semana={semana} yo={yo.id} />
          {dias.map((f) => (
            <details key={f}><summary>{mayuscula(formatear(f, 'largo'))}</summary>
              {TIPOS_COMIDA.map((t) => {
                const c = menu.menu.comidas.find((x) => x.fecha === f && x.tipo === t)
                const a = c && menu.menu.asignaciones.find((x) => x.comida === c.id && x.para === yo.id)
                if (!a || !c) return null
                const receta = recetaDe(menu.menu, a, COCINA)
                const prep = menu.menu.preparaciones.find((p) => p.id === a.preparacion)
                return (
                  <div key={t} className="pila g6" style={{ padding: '10px 0', borderBottom: '1px solid var(--linea)' }}>
                    <div className="resumen-plato">{receta && <Plato id={receta.id} />}<span className="peq suave">{NOMBRE_TIPO[t]}</span><br /><strong>{a.come === 'fuera' ? 'Comes fuera' : receta?.nombre ?? 'Sin opción compatible'}</strong></div>
                    {prep && prep.fecha !== f && <span className="peq">Aprovechas lo cocinado el {formatear(prep.fecha, 'medio')}.</span>}
                    {a.estado === 'por-verificar' && <span className="etiqueta ambar" style={{ justifySelf: 'start' }}>Por verificar: mira las etiquetas</span>}
                    {a.estado === 'revisar' && <span className="etiqueta roja" style={{ justifySelf: 'start' }}>Por revisar</span>}
                    {receta && <Contador etiqueta={`Raciones de ${receta.nombre}`} valor={raciones[c.id] ?? 1} min={0.5} max={4} paso={0.5} cambiar={(v) => setRaciones({ ...raciones, [c.id]: v })} texto={`${num(raciones[c.id] ?? 1)} ${(raciones[c.id] ?? 1) === 1 ? 'ración' : 'raciones'}`} />}
                  </div>
                )
              })}
            </details>
          ))}
          </details>
        </section>

        <section className="ficha pila" aria-labelledby="t4">
          <h2 id="t4">Menú con {otra?.nombre ?? 'la otra persona'}</h2>
          <p>Al confirmar, estos platos pasan al menú de casa y sus ingredientes a la compra.</p>
          {otra && !otraLista && <label className="opcion"><input type="checkbox" checked={provisional} onChange={(e) => setProvisional(e.target.checked)} /><span><strong>Contar también con {otra.nombre}</strong><span className="peq suave">Aún no ha respondido. Se compra también su parte.</span></span></label>}
          <details><summary>Qué verá {otra?.nombre ?? 'la otra persona'}</summary><p>Se comparten tus platos, raciones, sustituciones y los días que comes fuera. También tu tiempo de cocina, presupuesto y forma de cocinar, para poder acordarlos.</p>
          <p><strong>No se comparten</strong> tus respuestas de entreno, tus notas ni el motivo de ninguna restricción.</p></details>
          {evitados.length > 0 && <label className="opcion"><input type="checkbox" checked={compartir} onChange={(e) => setCompartir(e.target.checked)} /><span><strong>Compartir la lista de ingredientes que evito</strong><span className="peq suave">Solo los nombres, sin el motivo. Así las propuestas de {otra?.nombre ?? 'la otra persona'} también los evitan.</span></span></label>}
        </section>
        {pacto && <Acuerdo {...pacto} valor={acuerdo!} otra={otra!.nombre} elegir={setElegido} />}</>}

        <section className="pila" aria-labelledby="t5">
          <h2 id="t5">Cuándo empieza</h2>
          <Opciones etiqueta="Aplicar el plan" oculta valor={desde} opciones={opcionesDesde} cambiar={(v) => { setDesde(v); setMantener([]) }} />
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
        <p className="peq suave">Son pautas generales para personas adultas sanas. Si tienes una lesión, una enfermedad o dudas, consulta antes con un profesional sanitario.{ES_DEMO && ' Datos ficticios.'}</p>
      </main>
    </>
  )
}

function ResumenSesion({ s, corta }: { s: SesionGenerada; corta?: boolean }) {
  const v = s.contenido.habitual
  return (
    <details className="ficha" style={{ padding: '10px 14px' }}>
      <summary style={{ gap: 12 }}><Letra clase={s.contenido.clase} mini /><span className="crece"><strong>{mayuscula(formatear(s.fecha, 'largo'))}</strong><br /><span className="peq suave">{s.contenido.titulo} · {v.minutos} min</span></span></summary>
      <p className="peq suave">{NOMBRE_CLASE[s.contenido.clase]}{!corta && ` · Con prisa, ${s.contenido.corta.minutos} min`}</p>
      <ul className="pila g6">{v.principal.map((i) => <li className="fila" key={i.clave}><MiniFigura id={i.ejercicioId} /><span>{ejercicioPorId[i.ejercicioId]!.nombre}<br /><span className="suave num">{dosisTexto(i, ejercicioPorId[i.ejercicioId]!)}</span></span></li>)}</ul>
    </details>
  )
}

export function CargaCocina({ menu, semana, yo }: { menu: import('../dominio/menu.ts').Menu; semana: string; yo?: string }) {
  const fin = sumarDias(semana, 6)
  const preps = menu.preparaciones.filter((p) => p.fecha >= semana && p.fecha <= fin && p.tipo !== 'desayuno' && (!yo || menu.asignaciones.some((a) => a.preparacion === p.id && a.para === yo)))
  if (!preps.length) return null
  const dias = new Set(preps.map((p) => p.fecha)).size
  const min = preps.reduce((s, p) => s + (COCINA.recetas[p.receta]?.minutosActivos ?? 0), 0)
  return <p className="nota verde">Carga de cocina orientativa: {preps.length} preparaciones en {dias} {dias === 1 ? 'día' : 'días'}, unos {min} min de trabajo en la semana, sin contar desayunos.</p>
}
