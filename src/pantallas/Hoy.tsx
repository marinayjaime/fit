import { useState } from 'react'
import { Link } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { diasDeSemana, diaSemana, diasEntre, festivo, formatear, LETRA_DIA, lunesDe } from '../dominio/fechas.ts'
import { recetaDe } from '../dominio/menu.ts'
import { estadoSesion, resumenSemana, textoVisitas } from '../dominio/planificacion.ts'
import { Boton, Icono, Vacio } from '../ui/base.tsx'
import { Plato } from '../ui/plato.tsx'
import { letraDe } from '../ui/letra.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { entrenoDe, mayuscula } from './comun.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { HojaDia } from './HojaDia.tsx'

export function Hoy() {
  const { datos, yo, almacen } = useFit()
  const [dia, setDia] = useState<string | null>(null)
  const f = hoy()
  const faltan = diasEntre(f, datos.hogar.inicio)
  const antes = faltan > 0
  const semana = antes ? datos.hogar.inicio : lunesDe(f)
  const res = resumenSemana(semana, datos.sesiones, datos.semanas, datos.visitas)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const deHoy = datos.sesiones.find((s) => s.fecha === f)
  const abierta = datos.entrenos.find((e) => e.estado === 'en-curso' && e.sesionId && !datos.visitas.some((v) => v.sesionId === e.sesionId))
  const pendiente = (s: (typeof datos.sesiones)[number]) => ['planificada', 'en-curso'].includes(estadoSesion(s, f, datos.visitas, enCurso))
  const sesion = datos.sesiones.find((s) => s.id === abierta?.sesionId) ?? deHoy ?? datos.sesiones.find((s) => s.fecha > f && pendiente(s))
  const estado = sesion && estadoSesion(sesion, f, datos.visitas, enCurso)
  const entreno = sesion && entrenoDe(datos, sesion.id)
  const visitaHoy = datos.visitas.find((v) => v.fecha === f)
  const siguiente = entreno && estado === 'en-curso' ? entreno.contenido.ficha.principal.find((i) => datos.series.filter((s) => s.entreno === entreno.id && s.clave === i.clave && s.hecha).length < i.series) : null
  const comidas = TIPOS_COMIDA.map((t) => {
    const c = datos.menu.comidas.find((x) => x.fecha === f && x.tipo === t)
    const a = c && datos.menu.asignaciones.find((x) => x.comida === c.id && x.para === yo.id)
    return a ? { t, a, receta: recetaDe(datos.menu, a, COCINA) } : null
  }).filter((x) => x !== null)
  const finde = diaSemana(f) === 6 && !datos.revisiones.some((r) => r.semana === semana)

  return (
    <>
      <Cabecera destacado="Hoy" titulo={mayuscula(formatear(f, 'largo'))} sub={antes ? `El programa empieza el lunes 21: ${faltan === 1 ? 'falta 1 día' : `faltan ${faltan} días`}.` : festivo(f) ? `${festivo(f)}. Comprueba el horario del gimnasio.` : undefined} />
      <main className="contenido inicio">
        {sesion ? (
          <section className="portada-dia" aria-labelledby="prox">
            <div className="resumen-dia">
              <div>
                <span className="rotulo">{estado === 'en-curso' ? 'En curso' : sesion.fecha === f ? 'Entreno' : formatear(sesion.fecha, 'medio')} · {letraDe(sesion.contenido.clase)}</span>
                <h2 id="prox">{sesion.contenido.titulo}</h2>
                <div className="fila peq"><Icono n="reloj" t={18}/>{entreno?.contenido.ficha.minutos ?? sesion.contenido.habitual.minutos} min</div>
              </div>
              <img className="pesa" alt="" src={`${import.meta.env.BASE_URL}volumen/fuerza.png`} />
            </div>
            {estado === 'realizada' && <strong>Hecho · {formatear(datos.visitas.find((v) => v.sesionId === sesion.id)!.fecha, 'corto')}</strong>}
            {siguiente && <p>Sigue por <strong>{ejercicioPorId[siguiente.ejercicioId]?.nombre}</strong>.</p>}
            {estado === 'realizada' ? <Link className="boton" to={`/sesion/${sesion.id}`}>Ver lo registrado</Link> : (
              <>
                <Link className="boton primario" to={`/sesion/${sesion.id}`}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z" fill="currentColor"/></svg>{estado === 'en-curso' ? 'Seguir entrenando' : sesion.fecha === f ? 'Empezar entrenamiento' : 'Ver la ficha'}</Link>
                {sesion.fecha === f && estado !== 'en-curso' && <Boton texto chico onClick={() => almacen.marcarAsistencia(f, 'gimnasio', sesion.id)}>Marcar asistencia</Boton>}
              </>
            )}
          </section>
        ) : (
          <Vacio titulo="No hay sesiones pendientes"><p>Planifica el siguiente bloque cuando quieras.</p><Link className="boton" to="/entreno">Ir a Entreno</Link></Vacio>
        )}

        <section aria-labelledby="sem">
          <div className="fila entre"><h2 id="sem">{antes ? 'Tu primera semana' : 'Esta semana'}</h2><Link className="paso peq" aria-label={`Calendario, ${res.texto}`} to="/entreno"><strong>{res.texto}</strong><Icono n="der" t={18}/></Link></div>
          {res.gimnasio + res.casa > 0 && <p className="peq">{textoVisitas(res)}</p>}
          <div><div className="tira">
            {diasDeSemana(semana).map((d, i) => {
              const s = datos.sesiones.find((x) => x.fecha === d)
              const v = datos.visitas.find((x) => x.fecha === d)
              const hecha = s && datos.visitas.some((x) => x.sesionId === s.id)
              const texto = v ? 'asistencia registrada' : hecha ? 'sesión hecha otro día' : s ? (d < f ? 'sin registrar' : `sesión ${letraDe(s.contenido.clase)}`) : 'sin sesión'
              return <div key={d} role="img" aria-label={`${formatear(d, 'largo')}: ${texto}`} className={d === f ? 'es-hoy' : ''}><span aria-hidden="true">{LETRA_DIA[i]}</span>
                <span aria-hidden="true" className={`punto ${v?.sesionId || hecha ? 'hecha' : v ? 'visita' : s ? (d < f ? 'pasada' : 'plan') : ''}`}>{v ? <Icono n="ok" t={16} /> : s ? letraDe(s.contenido.clase) : '·'}</span></div>
            })}
          </div></div>
          <div className="fila envuelve">
            {!antes && !deHoy && !visitaHoy && <Boton chico onClick={() => setDia(f)}>Añadir visita libre</Boton>}
            {visitaHoy && <Boton chico onClick={() => setDia(f)}>Visitas de hoy</Boton>}
          </div>
        </section>

        <section aria-labelledby="com">
          <div className="fila entre"><h2 id="com">{antes ? 'Menú' : 'Hoy comes'}</h2><Link className="paso peq" to="/menu">Ver el menú<Icono n="der" t={18}/></Link></div>
          {datos.propuesta && <div className="nota verde pila"><p><strong>Menú pendiente de publicar.</strong></p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Revisar propuesta</Link></div>}
          {comidas.length > 0 ? <div className="comidas-hoy">{comidas.slice().sort((x,y) => Number(x.t === 'desayuno') - Number(y.t === 'desayuno')).map(({ t, a, receta }) => receta
            ? <Link key={t} className="bocado" to={`/receta/${receta.id}?asignacion=${a.id}`}><Plato id={receta.id}/><span><span className="rotulo">{NOMBRE_TIPO[t]}</span><br />{receta.nombre}{a.estado === 'revisar' && <><br /><span className="etiqueta roja">Por revisar</span></>}{a.estado === 'por-verificar' && <><br /><span className="etiqueta ambar">Por verificar</span></>}</span><Icono n="der" t={17}/></Link>
            : <div key={t} className="bocado"><span><span className="peq suave">{NOMBRE_TIPO[t]}</span><br />{a.come === 'fuera' ? 'Comes fuera' : 'Sin plato: elígelo en el menú'}</span></div>)}</div>
            : !datos.propuesta && <p className="suave">{antes ? 'Puedes dejar lista la primera compra antes del lunes 21.' : 'No hay comidas planificadas para hoy.'}</p>}
          <div className="fila envuelve"><Link className="boton" to={`/compra?semana=${semana}`}><Icono n="compra" />{antes ? 'Preparar la primera compra' : 'Lista de la compra'}</Link></div>
        </section>

        {finde && !antes && <section className="ficha pila"><h3>¿Cómo ha ido la semana?</h3><p>Anota en un minuto cómo te has sentido y deja lista la siguiente.</p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/progreso#revision">Revisar la semana</Link></section>}
      </main>
      <HojaDia fecha={dia} cerrar={() => setDia(null)} />
    </>
  )
}
