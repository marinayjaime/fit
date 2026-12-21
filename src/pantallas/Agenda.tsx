import { useState } from 'react'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { festivo, formatear } from '../dominio/fechas.ts'
import { estadoSesion, type SesionGuardada } from '../dominio/planificacion.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Icono } from '../ui/base.tsx'
import { Calendario, mesDe, type Marca } from '../ui/calendario.tsx'
import { detalleVisita, duracion, mayuscula, nombreVisita } from './comun.ts'
import { EtiquetaEstado, HojaDia, sePuedeCambiar } from './HojaDia.tsx'

/** El mes y, debajo, lo que hay el día elegido. El mismo calendario en Hoy y en Entreno. */
export function Agenda({ conVacio = false }: { conVacio?: boolean }) {
  const { datos } = useFit()
  const f = hoy()
  // Antes de empezar, hoy no tiene nada: se abre por el primer día con entreno.
  const [dia, setDia] = useState(() => (f < datos.hogar.inicio ? datos.sesiones.map((s) => s.fecha).filter((d) => d >= f).sort()[0] : null) ?? f)
  const [mes, setMes] = useState(mesDe(dia))
  const [hoja, setHoja] = useState<'ver' | 'visita' | 'cambiar' | 'programar' | null>(null)
  const enCurso = new Set(datos.entrenos.filter((e) => e.estado === 'en-curso' && e.sesionId).map((e) => e.sesionId!))
  const sesionDe = (d: FechaCivil) => datos.sesiones.find((s) => s.fecha === d)
  const estadoDe = (s: SesionGuardada) => estadoSesion(s, f, datos.visitas, enCurso)
  const marca = (d: FechaCivil): Marca | null => {
    if (datos.visitas.some((v) => v.fecha === d)) return 'hecha'
    const s = sesionDe(d), e = s && estadoDe(s)
    // Hecha otro día: la marca va solo en el día en que se entrenó, no en el previsto.
    return !e || e === 'omitida' || e === 'realizada' ? null : e === 'sin-registrar' ? 'sin-marcar' : 'plan'
  }
  const describir = (d: FechaCivil) => {
    const s = sesionDe(d), m = marca(d), v = s && datos.visitas.find((x) => x.sesionId === s.id)
    return m === 'hecha' ? 'entreno hecho' : s ? `${s.contenido.titulo}${v ? `, hecha el ${formatear(v.fecha, 'medio')}` : m === 'sin-marcar' ? ', sin marcar' : m ? '' : ', omitida'}` : festivo(d) ?? 'sin entreno'
  }
  // De mes en mes, mientras haya algo que ver.
  const fechas = [f, ...datos.sesiones.map((s) => s.fecha), ...datos.visitas.map((v) => v.fecha)].sort()
  const elegir = (d: FechaCivil) => { setDia(d); setMes(mesDe(d)) }
  const cambiarMes = (m: string) => elegir(mesDe(f) === m ? f : datos.sesiones.map((s) => s.fecha).filter((d) => mesDe(d) === m).sort()[0] ?? `${m}-01`)

  const sesion = sesionDe(dia)
  const estado = sesion && estadoDe(sesion)
  const visitaSesion = sesion && datos.visitas.find((v) => v.sesionId === sesion.id)
  const otras = datos.visitas.filter((v) => v.fecha === dia && v.id !== visitaSesion?.id)
  const fiesta = festivo(dia)

  return (
    <section className="agenda" aria-labelledby="cal">
      <Calendario mes={mes} dia={dia} hoy={f} desde={mesDe(fechas[0]!)} hasta={mesDe(fechas.at(-1)!)} marca={marca} describir={describir} elegir={elegir} cambiarMes={cambiarMes} />
      <div className="agenda-dia">
        <h3 id="dia" aria-live="polite">{mayuscula(formatear(dia, 'largo'))}</h3>
        <ul className="eventos" aria-labelledby="dia">
          {fiesta && <li><div className="evento fiesta"><span><strong>{fiesta}</strong><span className="peq">Comprueba el horario del gimnasio</span></span></div></li>}
          {sesion && <li><button type="button" className={`evento entreno${estado === 'realizada' ? ' hecho' : ''}`} onClick={() => setHoja('ver')}><span><strong>{sesion.contenido.titulo}</strong><span className="peq">{visitaSesion && visitaSesion.fecha !== dia ? `Hecha el ${formatear(visitaSesion.fecha, 'largo')}` : duracion(sesion.contenido)}</span></span>{estado !== 'planificada' && <EtiquetaEstado estado={estado!} />}<Icono n="der" t={17} /></button></li>}
          {otras.map((v) => <li key={v.id}><button type="button" className="evento entreno hecho" onClick={() => setHoja('ver')}><span><strong>{nombreVisita(datos, v)}</strong>{!v.sesionId && detalleVisita(v) && <span className="peq num">{detalleVisita(v)}</span>}</span><EtiquetaEstado estado="realizada" /><Icono n="der" t={17} /></button></li>)}
        </ul>
        {conVacio && !fiesta && !sesion && !otras.length && <p className="suave">Nada previsto.</p>}
        <div className="dia-acciones">
          {sesion && sePuedeCambiar(datos, sesion, f) && <button type="button" className="boton chico texto" onClick={() => setHoja('cambiar')}><Icono n="refrescar" t={18} />Cambiar entreno</button>}
          {dia <= f && dia >= datos.hogar.inicio && <button type="button" className="boton chico texto" onClick={() => setHoja('visita')}><Icono n="mas" t={18} />Añadir entreno</button>}
          {dia >= f && !sesion && <button type="button" className="boton chico texto" onClick={() => setHoja('programar')}><Icono n="calendario" t={18} />Programar entreno</button>}
        </div>
      </div>
      <HojaDia key={hoja} fecha={hoja && dia} inicial={hoja ?? 'ver'} cerrar={() => setHoja(null)} />
    </section>
  )
}
