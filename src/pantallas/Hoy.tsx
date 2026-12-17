import { useState } from 'react'
import { Link } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { festivo, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import { estadoVisto, recetaDe, revisarReceta } from '../dominio/menu.ts'
import { estadoSesion, type SesionGuardada } from '../dominio/planificacion.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Icono, Vacio } from '../ui/base.tsx'
import { Calendario, mesDe, type Marca } from '../ui/calendario.tsx'
import { CambiarLugar, enLugar, MarcarHecha } from '../ui/hecha.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { Plato } from '../ui/plato.tsx'
import { conCambios, entrenoDe, mayuscula } from './comun.ts'
import { EtiquetaEstado, HojaDia } from './HojaDia.tsx'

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
              </>
            )}
          </section>
        ) : (
          <Vacio titulo="No te quedan sesiones"><p>Prepara las próximas cuatro semanas.</p><Link className="boton" to="/entreno">Ir a Entreno</Link></Vacio>
        )}

        {datos.propuesta && <div className="nota verde pila g6"><p><strong>Falta guardar tu menú.</strong></p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Ver el menú propuesto</Link></div>}

        {/* Antes de empezar, hoy no tiene nada: se abre por el primer día con algo. */}
        <Agenda inicial={f < datos.hogar.inicio && sesion ? sesion.fecha : f} />
      </main>
    </>
  )
}

function Agenda({ inicial }: { inicial: FechaCivil }) {
  const { datos, yo } = useFit()
  const f = hoy()
  const [dia, setDia] = useState(inicial)
  const [mes, setMes] = useState(mesDe(inicial))
  const [hoja, setHoja] = useState<'ver' | 'visita' | null>(null)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const sesionDe = (d: FechaCivil) => datos.sesiones.find((s) => s.fecha === d)
  const estadoDe = (s: SesionGuardada) => estadoSesion(s, f, datos.visitas, enCurso)
  const marca = (d: FechaCivil): Marca | null => {
    if (datos.visitas.some((v) => v.fecha === d)) return 'hecha'
    const s = sesionDe(d), e = s && estadoDe(s)
    return !e || e === 'omitida' ? null : e === 'realizada' ? 'hecha' : e === 'sin-registrar' ? 'sin-marcar' : 'plan'
  }
  const describir = (d: FechaCivil) => { const s = sesionDe(d), m = marca(d); return m === 'hecha' ? 'entreno hecho' : s ? `${s.contenido.titulo}${m === 'sin-marcar' ? ', sin marcar' : m ? '' : ', omitida'}` : festivo(d) ?? 'sin entreno' }
  // De mes en mes, mientras haya algo que ver.
  const fechas = [f, ...datos.sesiones.map((s) => s.fecha), ...datos.visitas.map((v) => v.fecha)].sort()
  const elegir = (d: FechaCivil) => { setDia(d); setMes(mesDe(d)) }
  const cambiarMes = (m: string) => elegir(mesDe(f) === m ? f : datos.sesiones.map((s) => s.fecha).filter((d) => mesDe(d) === m).sort()[0] ?? `${m}-01`)

  const sesion = sesionDe(dia)
  const estado = sesion && estadoDe(sesion)
  const visitaSesion = sesion && datos.visitas.find((v) => v.sesionId === sesion.id)
  const otras = datos.visitas.filter((v) => v.fecha === dia && v.id !== visitaSesion?.id)
  const restr = datos.confirmadas!.nutricion.restricciones
  const comidas = TIPOS_COMIDA.flatMap((t) => {
    const c = datos.menu.comidas.find((x) => x.fecha === dia && x.tipo === t)
    const a = c && datos.menu.asignaciones.find((x) => x.comida === c.id && x.para === yo.id)
    if (!a) return []
    const receta = recetaDe(datos.menu, a, COCINA)
    return [{ t, a, receta, estado: receta ? estadoVisto(a, receta, restr, COCINA.ingredientes) : a.estado, evito: receta ? revisarReceta(receta, a.sustituciones, restr, COCINA.ingredientes).conflictos : [] }]
  })
  const fiesta = festivo(dia)

  return (
    <section className="agenda" aria-labelledby="cal">
      <Calendario mes={mes} dia={dia} hoy={f} desde={mesDe(fechas[0]!)} hasta={mesDe(fechas.at(-1)!)} marca={marca} describir={describir} elegir={elegir} cambiarMes={cambiarMes} />
      <div className="agenda-dia">
        <div className="fila entre"><h3 id="dia" aria-live="polite">{mayuscula(formatear(dia, 'largo'))}</h3>
          {dia <= f && dia >= datos.hogar.inicio && <button type="button" className="apuntar" aria-label="Apuntar un entreno" onClick={() => setHoja('visita')}><Icono n="mas" t={22} /></button>}</div>
        <ul className="eventos" aria-labelledby="dia">
          {fiesta && <li><div className="evento fiesta"><span><strong>{fiesta}</strong><span className="peq">Comprueba el horario del gimnasio</span></span></div></li>}
          {sesion && <li><button type="button" className={`evento entreno${estado === 'realizada' ? ' hecho' : ''}`} onClick={() => setHoja('ver')}><span><strong>{sesion.contenido.titulo}</strong><span className="peq">{visitaSesion && visitaSesion.fecha !== dia ? `Hecha el ${formatear(visitaSesion.fecha, 'largo')}` : `${sesion.contenido.habitual.minutos} min`}</span></span>{estado !== 'planificada' && <EtiquetaEstado estado={estado!} />}<Icono n="der" t={17} /></button></li>}
          {otras.map((v) => <li key={v.id}><button type="button" className="evento entreno hecho" onClick={() => setHoja('ver')}><span><strong>{datos.sesiones.find((s) => s.id === v.sesionId)?.contenido.titulo ?? 'Entreno por tu cuenta'}</strong><span className="peq">{mayuscula(enLugar(v.lugar))}</span></span><EtiquetaEstado estado="realizada" /><Icono n="der" t={17} /></button></li>)}
          {comidas.map(({ t, a, receta, estado, evito }) => <li key={t}>{receta
            ? <Link className="evento comida" to={`/receta/${receta.id}?asignacion=${a.id}`}><span><span className="peq">{NOMBRE_TIPO[t]}</span><strong>{receta.nombre}{a.sustituciones.length > 0 && <span className="peq"> {conCambios(a.sustituciones)}</span>}</strong>{estado === 'revisar' && <span className="etiqueta roja">{evito.length ? `Por revisar: lleva ${evito.map((i) => COCINA.ingredientes[i]!.nombre).join(', ')}` : 'Por revisar'}</span>}{estado === 'por-verificar' && <span className="etiqueta ambar">Por verificar</span>}</span><Plato id={receta.id} /></Link>
            : <Link className="evento comida" to={`/menu?semana=${lunesDe(dia)}&dia=${dia}&comida=${t}`}><span><span className="peq">{NOMBRE_TIPO[t]}</span><strong>{a.come === 'fuera' ? 'Comes fuera' : 'Elige un plato'}</strong></span><Icono n="der" t={17} /></Link>}</li>)}
        </ul>
        {!fiesta && !sesion && !otras.length && !comidas.length && <p className="suave">Nada previsto.</p>}
      </div>
      <HojaDia key={hoja} fecha={hoja && dia} inicial={hoja ?? 'ver'} cerrar={() => setHoja(null)} />
    </section>
  )
}
