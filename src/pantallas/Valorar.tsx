import { useState } from 'react'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import type { Entreno } from '../datos/almacen.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { proponerAjuste, type Valoracion } from '../dominio/ajuste.ts'
import { formatear } from '../dominio/fechas.ts'
import { Boton, Hoja } from '../ui/base.tsx'
import { contextoDe, mayuscula, pesoDeHoy, VALORACIONES } from './comun.ts'

/**
 * Al terminar, una pregunta que se puede saltar. El entreno ya está guardado:
 * responder solo guarda la valoración, y la siguiente sesión no cambia hasta aceptar.
 */
export function Valorar({ e, cerrar }: { e: Entreno; cerrar: () => void }) {
  const { datos, almacen } = useFit()
  const [respuesta, setRespuesta] = useState<Valoracion | null>(null)
  const responder = (valoracion: Valoracion) => {
    setRespuesta(valoracion)
    if (e.contenido.valoracion !== valoracion) almacen.cambiarContenido(e.id, { ...e.contenido, valoracion })
  }
  const p = respuesta && proponerAjuste({
    valoracion: respuesta, entreno: e, sesiones: datos.sesiones.filter((s) => !s.cambiada), semanas: datos.semanas, contexto: contextoDe(datos),
    respuestas: datos.confirmadas!.entreno, hoy: hoy(), catalogo: ejercicioPorId, peso: (i, j) => pesoDeHoy(datos, i, j),
  })
  const otra = <Boton texto ancho onClick={() => setRespuesta(null)}>Cambiar respuesta</Boton>
  if (!p) return (
    <Hoja titulo="¿Qué tal ha ido el entreno?" abierta cerrar={cerrar}>
      <div className="pila g6">{VALORACIONES.map(([id, nombre]) => <Boton key={id} ancho onClick={() => responder(id)}>{nombre}</Boton>)}</div>
      <Boton texto ancho onClick={cerrar}>Saltar</Boton>
    </Hoja>
  )
  if (p.tipo !== 'ajuste') return (
    <Hoja titulo={p.tipo === 'aceptado' ? 'Ajuste aplicado' : 'Seguimos con el plan previsto'} abierta cerrar={cerrar}>
      {p.tipo === 'aceptado' ? <p>{mayuscula(formatear(p.sesion.fecha, 'largo'))}: {p.sesion.contenido.titulo}.</p> : p.motivo && <p>{p.motivo}</p>}
      <Boton primario ancho onClick={cerrar}>Listo</Boton>
      {p.tipo === 'igual' && otra}
    </Hoja>
  )
  return (
    <Hoja titulo="Un ajuste para la próxima" abierta cerrar={cerrar}>
      <div><h3>{p.sesion.contenido.titulo}</h3><p className="peq suave">{mayuscula(formatear(p.sesion.fecha, 'largo'))}</p></div>
      <ul className="nota pila g6" aria-label="Qué cambiaría">{p.cambios.map((c) => <li key={c}>{c.replace(/(\d) /g, '$1\u00a0').replace(/ (\d)/g, '\u00a0$1')}</li>)}</ul>
      <div className="pila g6">
        <Boton primario ancho onClick={() => void almacen.ajustarSesion(p.sesion, p.contenido)}>Aceptar ajuste</Boton>
        <Boton ancho onClick={cerrar}>Mantener mi plan</Boton>
      </div>
      {otra}
    </Hoja>
  )
}
