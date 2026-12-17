import { useState } from 'react'
import { Link } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { diasDeSemana, diaSemana, festivo, formatear, LETRA_DIA, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { estadoVisto, recetaDe, revisarReceta } from '../dominio/menu.ts'
import { estadoSesion, resumenSemana, textoVisitas } from '../dominio/planificacion.ts'
import { Boton, Icono, Vacio } from '../ui/base.tsx'
import { FilaEnlace } from '../ui/fila.tsx'
import { CambiarLugar, enLugar, MarcarHecha } from '../ui/hecha.tsx'
import { letraDe } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Plato } from '../ui/plato.tsx'
import { compraDe, conCambios, entrenoDe, mayuscula } from './comun.ts'
import { HojaDia } from './HojaDia.tsx'

/** El punto de partida: qué toca hoy y el camino a cada sección. */
export function Hoy() {
  const { datos, yo, almacen } = useFit()
  const [dia, setDia] = useState<string | null>(null)
  const f = hoy()
  const antes = f < datos.hogar.inicio
  const semana = antes ? datos.hogar.inicio : lunesDe(f)
  const siguienteSemana = sumarDias(semana, 7)
  const res = resumenSemana(semana, datos.sesiones, datos.semanas, datos.visitas)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const deHoy = datos.sesiones.find((s) => s.fecha === f)
  const abierta = datos.entrenos.find((e) => e.estado === 'en-curso' && e.sesionId && !datos.visitas.some((v) => v.sesionId === e.sesionId))
  const pendiente = (s: (typeof datos.sesiones)[number]) => ['planificada', 'en-curso'].includes(estadoSesion(s, f, datos.visitas, enCurso))
  const sesion = datos.sesiones.find((s) => s.id === abierta?.sesionId) ?? (deHoy?.estado === 'omitida' && !datos.visitas.some((v) => v.sesionId === deHoy.id) ? undefined : deHoy) ?? datos.sesiones.find((s) => s.fecha > f && pendiente(s))
  const estado = sesion && estadoSesion(sesion, f, datos.visitas, enCurso)
  const entreno = sesion && entrenoDe(datos, sesion.id)
  const hecha = sesion && datos.visitas.find((v) => v.sesionId === sesion.id)
  const visitaHoy = datos.visitas.find((v) => v.fecha === f)
  const siguiente = entreno && estado === 'en-curso' ? entreno.contenido.ficha.principal.find((i) => datos.series.filter((s) => s.entreno === entreno.id && s.clave === i.clave && s.hecha).length < i.series) : null
  // La última de los días anteriores que se quedó sin marcar: se pregunta una vez y se resuelve aquí.
  const olvidada = datos.sesiones.filter((s) => s.fecha < f && s.fecha >= sumarDias(f, -6) && s.id !== sesion?.id && estadoSesion(s, f, datos.visitas, enCurso) === 'sin-registrar').sort((a, b) => b.fecha.localeCompare(a.fecha))[0]
  const restr = datos.confirmadas!.nutricion.restricciones
  const comidas = TIPOS_COMIDA.map((t) => {
    const c = datos.menu.comidas.find((x) => x.fecha === f && x.tipo === t)
    const a = c && datos.menu.asignaciones.find((x) => x.comida === c.id && x.para === yo.id)
    if (!a) return null
    const receta = recetaDe(datos.menu, a, COCINA)
    return { t, a, receta, estado: receta ? estadoVisto(a, receta, restr, COCINA.ingredientes) : a.estado, evito: receta ? revisarReceta(receta, a.sustituciones, restr, COCINA.ingredientes).conflictos : [] }
  }).filter((x) => x !== null)
  const compra = compraDe(datos, semana)
  const finde = !antes && diaSemana(f) >= 5
  const hayMenu = (s: string) => datos.menu.comidas.some((c) => c.fecha >= s && c.fecha <= sumarDias(s, 6) && datos.menu.asignaciones.some((a) => a.comida === c.id && a.para === yo.id))
  const hayPlan = datos.sesiones.some((s) => s.fecha >= siguienteSemana) || datos.semanas.some((s) => s.semana >= siguienteSemana)

  return (
    <>
      <Cabecera destacado="Hoy" titulo={mayuscula(formatear(f, 'largo'))} sub={festivo(f) ? `${festivo(f)}. Comprueba el horario del gimnasio.` : undefined} />
      <main className="contenido inicio">
        {sesion ? (
          <section className="portada-dia" aria-labelledby="prox">
            <div className="resumen-dia">
              <div>
                <span className="rotulo">{estado === 'en-curso' ? 'En curso' : sesion.fecha === f ? 'Hoy entrenas' : antes ? 'Primera sesión' : visitaHoy ? 'Hoy ya has entrenado' : 'Hoy descansas'}</span>
                <h2 id="prox">{sesion.contenido.titulo}</h2>
                {sesion.fecha > f && <div className="peq">{estado === 'en-curso' ? `Empezada ${entreno!.fecha === f ? 'hoy' : `el ${formatear(entreno!.fecha, 'medio')}`}` : `${antes ? '' : 'Próxima: '}${formatear(sesion.fecha, 'medio')}`}</div>}
                <div className="fila peq"><Icono n="reloj" t={18}/>{entreno?.contenido.ficha.minutos ?? sesion.contenido.habitual.minutos} min</div>
              </div>
              <img className="pesa" alt="" src={`${import.meta.env.BASE_URL}volumen/fuerza.png`} />
            </div>
            {hecha && <div><p className="lograda"><span className="aro" aria-hidden="true"><Icono n="ok" t={17} /></span>Hecha {hecha.fecha === f ? 'hoy' : `el ${formatear(hecha.fecha, 'dia-mes')}`} {enLugar(hecha.lugar)}</p>{!entreno && <CambiarLugar v={hecha} />}</div>}
            {siguiente && <p>Sigue por <strong>{ejercicioPorId[siguiente.ejercicioId]?.nombre}</strong>.</p>}
            {estado === 'realizada' ? <Link className="boton" to={`/sesion/${sesion.id}`}>Ver lo registrado</Link> : (
              <>
                <Link className="boton primario" to={`/sesion/${sesion.id}`}>{(estado === 'en-curso' || sesion.fecha === f) && <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z" fill="currentColor"/></svg>}{estado === 'en-curso' ? 'Seguir entrenando' : sesion.fecha === f ? 'Empezar entrenamiento' : 'Ver los ejercicios'}</Link>
                {sesion.fecha === f && estado !== 'en-curso' && <MarcarHecha sesion={sesion} />}
                {sesion.fecha > f && estado !== 'en-curso' && <p className="peq">Ese día podrás marcarla como hecha aquí mismo.</p>}
              </>
            )}
          </section>
        ) : (
          <Vacio titulo="No te quedan sesiones"><p>Prepara las próximas cuatro semanas.</p><Link className="boton" to="/entreno">Ir a Entreno</Link></Vacio>
        )}

        {olvidada && <section className="ficha pila g6 olvidada" aria-labelledby="olv">
          <span className="rotulo">{formatear(olvidada.fecha, 'largo')}</span>
          <h2 id="olv">¿Hiciste «{olvidada.contenido.titulo}»?</h2>
          <div className="fila"><Boton primario className="crece" onClick={() => { almacen.marcarAsistencia(olvidada.fecha, 'gimnasio', olvidada.id); almacen.avisar('Apuntada en el gimnasio. Si fue en casa, toca ese día en «Tu semana».') }}><Icono n="ok" t={18} />Sí, hecha</Boton>
            <Boton className="crece" onClick={() => void almacen.hacer((b) => b.rpc('omitir_sesion', { p_sesion: olvidada.id, p_omitir: true }), 'Sin problema: no hace falta recuperarla.')}>No la hice</Boton></div>
        </section>}

        {datos.propuesta && <div className="nota verde pila g6"><p><strong>Falta guardar tu menú.</strong></p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Ver el menú propuesto</Link></div>}

        {!antes && <section aria-labelledby="com">
          <div className="fila entre"><h2 id="com">Hoy comes</h2><Link className="paso peq" to="/menu">Ver la semana<Icono n="der" t={18}/></Link></div>
          {comidas.length > 0 ? <div className="comidas-hoy">{comidas.map(({ t, a, receta, estado, evito }) => receta
            ? <Link key={t} className="bocado" to={`/receta/${receta.id}?asignacion=${a.id}`}><Plato id={receta.id}/><span><span className="rotulo">{NOMBRE_TIPO[t]}</span><br />{receta.nombre}{a.sustituciones.length > 0 && <span className="peq"> {conCambios(a.sustituciones)}</span>}{estado === 'revisar' && <><br /><span className="etiqueta roja">{evito.length ? `Por revisar: lleva ${evito.map((i) => COCINA.ingredientes[i]!.nombre).join(', ')}` : 'Por revisar'}</span></>}{estado === 'por-verificar' && <><br /><span className="etiqueta ambar">Por verificar</span></>}</span><Icono n="der" t={17}/></Link>
            : <Link key={t} className="bocado sin-plato" to={`/menu?semana=${semana}&dia=${f}&comida=${t}`}><span><span className="rotulo">{NOMBRE_TIPO[t]}</span><br />{a.come === 'fuera' ? 'Comes fuera' : 'Elige un plato'}</span><Icono n="der" t={17}/></Link>)}</div>
            : !datos.propuesta && <p className="suave">No hay comidas para hoy en el menú.</p>}
        </section>}

        <section className="pila g6" aria-label={antes ? 'Antes de empezar' : 'La semana'}>
          {antes && <h2>Antes de empezar</h2>}
          <FilaEnlace a={`/compra?semana=${semana}`} icono="compra" titulo="Ver lista de la compra" sub={compra.texto} />
          {antes && <FilaEnlace a={`/menu?semana=${semana}`} icono="menu" titulo="Mirar el menú" sub="Cambia lo que no te apetezca" />}
          {finde && !datos.propuesta && !hayMenu(siguienteSemana) && <FilaEnlace a={`/menu/propuesta?semana=${siguienteSemana}`} icono="menu" titulo="Hacer el menú de la semana que viene" sub="Aún no tiene platos" />}
          {finde && sesion && !hayPlan && <FilaEnlace a="/entreno" icono="entreno" titulo="Preparar más semanas de entreno" sub="Tu plan acaba esta semana" />}
        </section>

        <section aria-labelledby="sem">
          <div className="fila entre"><h2 id="sem">{antes ? 'Tu primera semana' : 'Tu semana'}</h2><Link className="paso peq" aria-label={`Entreno, ${res.texto}`} to={`/entreno?semana=${semana}`}><strong>{res.texto}</strong><Icono n="der" t={18}/></Link></div>
          {res.gimnasio + res.casa > 0 && <p className="peq">{textoVisitas(res)}</p>}
          <div className="tira">
            {diasDeSemana(semana).map((d, i) => {
              const s = datos.sesiones.find((x) => x.fecha === d)
              const v = datos.visitas.find((x) => x.fecha === d)
              const hecha = s && datos.visitas.some((x) => x.sesionId === s.id)
              const texto = v ? 'asistencia registrada' : hecha ? 'sesión hecha otro día' : s?.estado === 'omitida' ? 'sesión omitida' : s ? (d < f ? 'sin registrar' : `sesión ${letraDe(s.contenido.clase)}`) : 'sin sesión'
              return <button type="button" key={d} aria-label={`${formatear(d, 'largo')}: ${texto}`} aria-current={d === f ? 'date' : undefined} className={d === f ? 'es-hoy' : ''} onClick={() => setDia(d)}><span aria-hidden="true">{LETRA_DIA[i]}</span>
                <span aria-hidden="true" className={`punto ${v?.sesionId || hecha ? 'hecha' : v ? 'visita' : s ? (d < f || s.estado === 'omitida' ? 'pasada' : 'plan') : ''}`}>{v ? <Icono n="ok" t={16} /> : s ? letraDe(s.contenido.clase) : '·'}</span></button>
            })}
          </div>
          {!antes && deHoy?.id !== sesion?.id && !visitaHoy && <Boton chico texto onClick={() => setDia(f)}>¿Has entrenado hoy? Apúntalo</Boton>}
        </section>
      </main>
      <HojaDia fecha={dia} cerrar={() => setDia(null)} />
    </>
  )
}
