import { Link } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { minutosPrevistos } from '../dominio/ajuste.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { formatear, sumarDias } from '../dominio/fechas.ts'
import { estadoSesion, type SesionGuardada } from '../dominio/planificacion.ts'
import { Icono, Vacio } from '../ui/base.tsx'
import { CambiarLugar, enLugar, MarcarHecha } from '../ui/hecha.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Agenda } from './Agenda.tsx'
import { entrenoDe, mayuscula } from './comun.ts'

/** Dos cosas: la próxima sesión y un calendario con lo que toca cada día. */
export function Hoy() {
  const { datos } = useFit()
  const f = hoy()
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const deHoy = datos.sesiones.find((s) => s.fecha === f)
  const abierta = datos.entrenos.find((e) => e.estado === 'en-curso' && e.sesionId && !datos.visitas.some((v) => v.sesionId === e.sesionId))
  const pendiente = (s: SesionGuardada) => ['planificada', 'en-curso'].includes(estadoSesion(s, f, datos.visitas, enCurso))
  const sesion = datos.sesiones.find((s) => s.id === abierta?.sesionId) ?? (deHoy?.estado === 'omitida' && !datos.visitas.some((v) => v.sesionId === deHoy.id) ? undefined : deHoy) ?? datos.sesiones.find((s) => s.fecha > f && pendiente(s))
  const estado = sesion && estadoSesion(sesion, f, datos.visitas, enCurso)
  const entreno = sesion && entrenoDe(datos, sesion.id)
  const hecha = sesion && datos.visitas.find((v) => v.sesionId === sesion.id)
  const siguiente = entreno && estado === 'en-curso' ? entreno.contenido.ficha.principal.find((i) => datos.series.filter((s) => s.entreno === entreno.id && s.clave === i.clave && s.hecha).length < i.series) : null

  return (
    <>
      <Cabecera destacado="Hoy" titulo={mayuscula(formatear(f, 'largo'))} />
      <main className="contenido inicio">
        {sesion ? (
          <section className="portada-dia" aria-labelledby="prox">
            <div className="resumen-dia">
              <div>
                <span className="rotulo">{estado === 'en-curso' ? 'En curso' : estado === 'realizada' ? 'Sesión de hoy' : 'Tu próxima sesión'}</span>
                <h2 id="prox">{sesion.contenido.titulo}</h2>
                {estado !== 'realizada' && <div className="peq">{estado === 'en-curso' ? `Empezada ${entreno!.fecha === f ? 'hoy' : `el ${formatear(entreno!.fecha, 'medio')}`}` : sesion.fecha === f ? 'Hoy' : sesion.fecha === sumarDias(f, 1) ? 'Mañana' : mayuscula(formatear(sesion.fecha, 'largo'))}</div>}
                <div className="fila peq"><Icono n="reloj" t={18}/>{entreno?.contenido.ficha.minutos ?? minutosPrevistos(sesion.contenido)} min</div>
              </div>
              <img className="pesa" alt="" src={`${import.meta.env.BASE_URL}volumen/fuerza.png`} />
            </div>
            {hecha && <div><p className="lograda"><span className="aro" aria-hidden="true"><Icono n="ok" t={17} /></span>Hecha {hecha.fecha === f ? 'hoy' : `el ${formatear(hecha.fecha, 'dia-mes')}`} {enLugar(hecha.lugar)}</p>{!entreno && <CambiarLugar v={hecha} />}</div>}
            {siguiente && <p>Sigue por <strong>{ejercicioPorId[siguiente.ejercicioId]?.nombre}</strong>.</p>}
            {estado === 'realizada' ? <Link className="boton" to={`/sesion/${sesion.id}`}>Ver lo registrado</Link> : (
              <>
                <Link className="boton primario" to={`/sesion/${sesion.id}`}>{(estado === 'en-curso' || sesion.fecha === f) && <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"><path d="M4 3Q4 1 6 2L18 9Q20 10 18 11L6 18Q4 19 4 17Z" fill="currentColor"/></svg>}{estado === 'en-curso' ? 'Seguir entrenando' : sesion.fecha === f ? 'Empezar entrenamiento' : 'Ver los ejercicios'}</Link>
                {sesion.fecha === f && estado !== 'en-curso' && <MarcarHecha sesion={sesion} />}
              </>
            )}
          </section>
        ) : (
          <Vacio titulo="No te quedan sesiones"><p>Prepara las próximas cuatro semanas.</p><Link className="boton" to="/entreno">Ir a Entreno</Link></Vacio>
        )}

        {datos.propuesta && <div className="nota verde pila g6"><p><strong>Falta guardar tu menú.</strong></p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Ver el menú propuesto</Link></div>}

        <Agenda conComidas />
      </main>
    </>
  )
}
