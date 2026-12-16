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
import { Letra, letraDe } from '../ui/letra.tsx'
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
      <Cabecera titulo={mayuscula(formatear(f, 'largo'))} sub={antes ? `El programa empieza el lunes 21: ${faltan === 1 ? 'falta 1 día' : `faltan ${faltan} días`}.` : festivo(f) ? `${festivo(f)}. Comprueba el horario del gimnasio.` : undefined} />
      <main className="contenido">
        {sesion ? (
          <section className="ficha carton pila" style={{ ['--carton' as string]: 'var(--c-entreno)' }} aria-labelledby="prox">
            <div className="fila" style={{ alignItems: 'flex-start', gap: 14 }}>
              <Letra clase={sesion.contenido.clase} />
              <div className="crece">
                <p className="peq">{estado === 'en-curso' ? 'Entreno a medias' : sesion.fecha === f ? 'Hoy te toca' : `Próxima sesión: ${formatear(sesion.fecha, 'largo')}`}</p>
                <h2 id="prox">{sesion.contenido.titulo}</h2>
                <p className="peq">{sesion.contenido.habitual.minutos} min, o {sesion.contenido.corta.minutos} con prisa</p>
              </div>
              {estado === 'realizada' && <span className="sello">HECHO<br />{formatear(datos.visitas.find((v) => v.sesionId === sesion.id)!.fecha, 'corto')}</span>}
            </div>
            {siguiente && <p>Sigue por <strong>{ejercicioPorId[siguiente.ejercicioId]?.nombre}</strong>.</p>}
            {estado === 'realizada' ? <Link className="boton" to={`/sesion/${sesion.id}`}>Ver lo registrado</Link> : (
              <>
                <Link className="boton primario" to={`/sesion/${sesion.id}`}>{estado === 'en-curso' ? 'Seguir entrenando' : sesion.fecha === f ? 'Empezar entrenamiento' : 'Ver la ficha'}</Link>
                {sesion.fecha === f && estado !== 'en-curso' && <Boton onClick={() => almacen.marcarAsistencia(f, 'gimnasio', sesion.id)}>Marcar asistencia</Boton>}
              </>
            )}
          </section>
        ) : (
          <Vacio titulo="No hay sesiones pendientes"><p>Planifica el siguiente bloque cuando quieras.</p><Link className="boton" to="/entreno">Ir a Entreno</Link></Vacio>
        )}

        <section className="pila" aria-labelledby="sem">
          <div className="fila entre"><h2 id="sem">{antes ? 'Tu primera semana' : 'Esta semana'}</h2><strong className="num">{res.texto}</strong></div>
          {res.gimnasio + res.casa > 0 && <p className="peq">{textoVisitas(res)}</p>}
          <div className="ficha" style={{ padding: 8 }}><div className="tira">
            {diasDeSemana(semana).map((d, i) => {
              const s = datos.sesiones.find((x) => x.fecha === d)
              const v = datos.visitas.find((x) => x.fecha === d)
              const hecha = s && datos.visitas.some((x) => x.sesionId === s.id)
              const texto = v ? 'asistencia registrada' : hecha ? 'sesión hecha otro día' : s ? (d < f ? 'sin registrar' : `sesión ${letraDe(s.contenido.clase)}`) : 'sin sesión'
              return <div key={d} className={d === f ? 'es-hoy' : ''}><span aria-hidden="true">{LETRA_DIA[i]}</span><span className="solo-lector">{formatear(d, 'largo')}: {texto}</span>
                <span aria-hidden="true" className={`punto ${v?.sesionId || hecha ? 'hecha' : v ? 'visita' : s ? (d < f ? 'pasada' : 'plan') : ''}`}>{v ? <Icono n="ok" t={16} /> : s ? letraDe(s.contenido.clase) : '·'}</span></div>
            })}
          </div></div>
          <div className="fila envuelve">
            <Link className="boton chico" to="/entreno">{antes ? 'Ver el programa' : 'Calendario'}</Link>
            {!antes && !deHoy && !visitaHoy && <Boton chico onClick={() => setDia(f)}>Añadir visita libre</Boton>}
            {visitaHoy && <Boton chico onClick={() => setDia(f)}>Visitas de hoy</Boton>}
          </div>
        </section>

        <section className="pila" aria-labelledby="com">
          <h2 id="com">{antes ? 'Menú' : 'Hoy comes'}</h2>
          {datos.propuesta && <div className="nota verde pila"><p><strong>Tu propuesta de menú está lista.</strong> Revísala y publícala para tener la lista de la compra.</p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Revisar propuesta</Link></div>}
          {comidas.length > 0 ? <div className="ficha" style={{ paddingBlock: 4 }}>{comidas.map(({ t, a, receta }) => receta
            ? <Link key={t} className="enlace-fila" to={`/receta/${receta.id}?asignacion=${a.id}`}><span><span className="peq suave">{NOMBRE_TIPO[t]}</span><br />{receta.nombre}{a.estado === 'revisar' && <><br /><span className="etiqueta roja">Por revisar</span></>}{a.estado === 'por-verificar' && <><br /><span className="etiqueta ambar">Por verificar</span></>}</span><Icono n="der" /></Link>
            : <div key={t} className="enlace-fila"><span><span className="peq suave">{NOMBRE_TIPO[t]}</span><br />{a.come === 'fuera' ? 'Comes fuera' : 'Sin plato: elígelo en el menú'}</span></div>)}</div>
            : !datos.propuesta && <p className="suave">{antes ? 'Puedes dejar lista la primera compra antes del lunes 21.' : 'No hay comidas planificadas para hoy.'}</p>}
          <div className="fila envuelve"><Link className="boton" to={`/compra?semana=${semana}`}><Icono n="compra" />{antes ? 'Preparar la primera compra' : 'Lista de la compra'}</Link><Link className="boton" to="/menu">Ver el menú</Link></div>
        </section>

        {finde && !antes && <section className="ficha pila"><h3>¿Cómo ha ido la semana?</h3><p>Anota en un minuto cómo te has sentido y deja lista la siguiente.</p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/progreso#revision">Revisar la semana</Link></section>}
        <p className="peq suave">Los días sin gimnasio, un paseo cómodo también suma. Es opcional.</p>
      </main>
      <HojaDia fecha={dia} cerrar={() => setDia(null)} />
    </>
  )
}
