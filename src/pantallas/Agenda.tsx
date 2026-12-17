import { useState } from 'react'
import { Link } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { minutosPrevistos } from '../dominio/ajuste.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { festivo, formatear, lunesDe } from '../dominio/fechas.ts'
import { estadoVisto, recetaDe, revisarReceta } from '../dominio/menu.ts'
import { estadoSesion, type SesionGuardada } from '../dominio/planificacion.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Icono } from '../ui/base.tsx'
import { Calendario, mesDe, type Marca } from '../ui/calendario.tsx'
import { enLugar } from '../ui/hecha.tsx'
import { conCambios, mayuscula } from './comun.ts'
import { EtiquetaEstado, HojaDia } from './HojaDia.tsx'

/** El mes y, debajo, lo que hay el día elegido. El mismo calendario en Hoy, con las comidas, y en Entreno. */
export function Agenda({ conComidas = false }: { conComidas?: boolean }) {
  const { datos, yo } = useFit()
  const f = hoy()
  // Antes de empezar, hoy no tiene nada: se abre por el primer día con entreno.
  const [dia, setDia] = useState(() => (f < datos.hogar.inicio ? datos.sesiones.map((s) => s.fecha).filter((d) => d >= f).sort()[0] : null) ?? f)
  const [mes, setMes] = useState(mesDe(dia))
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
  const comidas = !conComidas ? [] : TIPOS_COMIDA.flatMap((t) => {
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
          {sesion && <li><button type="button" className={`evento entreno${estado === 'realizada' ? ' hecho' : ''}`} onClick={() => setHoja('ver')}><span><strong>{sesion.contenido.titulo}</strong><span className="peq">{visitaSesion && visitaSesion.fecha !== dia ? `Hecha el ${formatear(visitaSesion.fecha, 'largo')}` : `${minutosPrevistos(sesion.contenido)} min`}</span></span>{estado !== 'planificada' && <EtiquetaEstado estado={estado!} />}<Icono n="der" t={17} /></button></li>}
          {otras.map((v) => <li key={v.id}><button type="button" className="evento entreno hecho" onClick={() => setHoja('ver')}><span><strong>{datos.sesiones.find((s) => s.id === v.sesionId)?.contenido.titulo ?? 'Entreno por tu cuenta'}</strong><span className="peq">{mayuscula(enLugar(v.lugar))}</span></span><EtiquetaEstado estado="realizada" /><Icono n="der" t={17} /></button></li>)}
          {comidas.map(({ t, a, receta, estado, evito }) => <li key={t}>{receta
            ? <Link className="evento comida" to={`/receta/${receta.id}?asignacion=${a.id}`}><span><span className="peq">{NOMBRE_TIPO[t]}</span><strong>{receta.nombre}{a.sustituciones.length > 0 && <span className="peq"> {conCambios(a.sustituciones)}</span>}</strong>{estado === 'revisar' && <span className="etiqueta roja">{evito.length ? `Por revisar: lleva ${evito.map((i) => COCINA.ingredientes[i]!.nombre).join(', ')}` : 'Por revisar'}</span>}{estado === 'por-verificar' && <span className="etiqueta ambar">Por verificar</span>}</span><Icono n="der" t={17} /></Link>
            : <Link className="evento comida" to={`/menu?semana=${lunesDe(dia)}&dia=${dia}&comida=${t}`}><span><span className="peq">{NOMBRE_TIPO[t]}</span><strong>{a.come === 'fuera' ? 'Comes fuera' : 'Elige un plato'}</strong></span><Icono n="der" t={17} /></Link>}</li>)}
        </ul>
        {conComidas && !fiesta && !sesion && !otras.length && !comidas.length && <p className="suave">Nada previsto.</p>}
      </div>
      <HojaDia key={hoja} fecha={hoja && dia} inicial={hoja ?? 'ver'} cerrar={() => setHoja(null)} />
    </section>
  )
}
