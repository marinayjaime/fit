import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { PreferenciasApp } from '../datos/almacen.ts'
import { claveBorrador } from '../datos/cola.ts'
import { ES_DEMO, guardarLocal } from '../datos/entorno.ts'
import { useAcceso, useFit } from '../datos/sesion.tsx'
import { EXPERIENCIAS, OBJETIVOS, separarPeso } from '../dominio/cuestionario.ts'
import { formatear, listaDias } from '../dominio/fechas.ts'
import { Boton, Confirmar, Icono } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { mayuscula, primerEntreno } from './comun.ts'

const BORRADOS = {
  medidas: ['Borrar mi peso', 'Se borran tus registros de peso y tu peso objetivo.'],
  entrenos: ['Borrar entrenos y visitas', 'Se borran tus visitas, entrenamientos, series y notas semanales. Tu plan y tus respuestas se quedan.'],
  todo: ['Borrar todos mis datos', 'Se borran tus respuestas, plan, sesiones, visitas, series, peso, notas y preferencias, y vuelves a empezar por el cuestionario.'],
} as const

export function Ajustes() {
  const { datos, yo, almacen, pendientes } = useFit()
  const { salir } = useAcceso()
  const ir = useNavigate()
  const [borra, setBorra] = useState<keyof typeof BORRADOS | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const r = datos.confirmadas
  const enBorrador = datos.borrador && separarPeso(datos.borrador.respuestas)
  // Solo se ofrece borrar lo que existe.
  const hay: Record<keyof typeof BORRADOS, boolean> = {
    medidas: datos.medidas.length > 0 || datos.ajustes.pesoObjetivo != null || enBorrador?.peso != null || enBorrador?.pesoObjetivo != null,
    entrenos: datos.visitas.length + datos.entrenos.length + datos.revisiones.length > 0,
    todo: true,
  }
  const pref = (x: PreferenciasApp, ok?: string) => void almacen.hacer((b) => b.guardar('ajustes', { preferencias: { ...datos.ajustes, ...x } }), ok)
  const fallidas = pendientes.filter((p) => p.error)
  const interruptor = (etiqueta: string, ayuda: string, valor: boolean, f: (v: boolean) => void) => <label className="opcion"><input type="checkbox" role="switch" checked={valor} onChange={(e) => f(e.target.checked)} /><span><strong>{etiqueta}</strong><span className="peq suave">{ayuda}</span></span></label>
  return (
    <>
      <Cabecera titulo={yo.nombre} {...(r ? {} : { volver: '/cuestionario' })} />
      <main className="contenido ajustes">
        {fallidas.length > 0 && <section className="nota roja pila"><h2>Cambios sin guardar</h2><ul>{[...new Set(fallidas.map((p) => p.error))].map((e) => <li key={e}>{e}</li>)}</ul><div className="fila envuelve"><Boton chico onClick={() => almacen.reintentarFallidas()}>Reintentar</Boton><Boton chico onClick={() => almacen.descartarFallidas()}>Descartar {fallidas.length}</Boton></div></section>}
        {r && (
          <details className="ficha ajuste"><summary><Icono n="progreso"/>Mi plan</summary><div className="pila">
            <dl className="pila g6"><div><dt className="solo-lector">Objetivo</dt><dd>{OBJETIVOS.find((o) => o.id === r.entreno.objetivo)!.nombre}</dd></div><div><dt className="solo-lector">Horario</dt><dd>{mayuscula(listaDias(r.entreno.dias))}. {r.entreno.minutos} min, o {r.entreno.minutosPrisa} con prisa.</dd></div><div><dt className="solo-lector">Experiencia</dt><dd>{EXPERIENCIAS.find((e) => e.id === r.entreno.experiencia)!.nombre}.</dd></div></dl>
            <Link className="boton primario" to="/cuestionario?paso=objetivo">Revisar mis respuestas</Link>
            <div className="fila envuelve"><Link className="boton chico" to="/cuestionario?paso=dias">Cambiar días</Link><Link className="boton chico" to="/cuestionario?paso=tiempo">Cambiar tiempos</Link><Link className="boton chico" to="/cuestionario?paso=restricciones">Alergias y alimentos</Link></div>
            <p className="peq suave">Genera una propuesta nueva. Nada cambia hasta que la confirmes.{datos.planes.length > 0 && ` Primer entreno del plan: ${formatear(primerEntreno(datos, datos.planes.filter((p) => p.activo).at(-1)!.desde), 'largo')}.`}</p></div></details>
        )}
        <details className="ficha ajuste"><summary><Icono n="entreno"/>Durante el entreno</summary><div className="pila"><div className="opciones">
          {interruptor('Descanso automático', 'Empieza al marcar una serie.', datos.ajustes.descansoAutomatico !== false, (v) => pref({ descansoAutomatico: v }))}</div></div></details>
        <details className="ficha ajuste"><summary><Icono n="aviso"/>Borrar datos</summary><div className="pila"><div className="pila g6">{(Object.keys(BORRADOS) as (keyof typeof BORRADOS)[]).filter((k) => hay[k]).map((k) => <Boton key={k} peligro onClick={() => setBorra(k)}>{BORRADOS[k][0]}</Boton>)}</div><p className="peq suave">El menú y la compra de casa no se tocan.</p></div></details>
        <section className="pila"><Boton primario ancho onClick={() => { salir(); void ir('/', { replace: true }) }}>Cambiar de persona</Boton>{pendientes.length > 0 && <p className="peq suave">Lo que falta por enviar se queda en este móvil y se envía cuando {yo.nombre} vuelva a entrar.</p>}</section>
        {__FIT_DEMO__ && <Boton texto onClick={() => { salir(); for (const k of Object.keys(localStorage)) if (k.startsWith('fit-demo:')) localStorage.removeItem(k); location.hash = '#/'; location.reload() }}>Reiniciar la demo</Boton>}
        {ES_DEMO && <p className="peq suave">Esta es una demo con datos ficticios.</p>}
      </main>
      <Confirmar titulo={borra ? BORRADOS[borra][0] : ''} peligro abierta={!!borra} cerrar={() => setBorra(null)} si={ocupado ? 'Borrando…' : 'Borrar definitivamente'} aceptar={() => void (async () => {
        if (ocupado) return
        setOcupado(true)
        const cual = borra!
        const ok = await almacen.hacerEnLaHoja(async (b) => {
          await b.rpc('borrar_mis_datos', { p_ambito: cual })
          if (cual !== 'medidas') return
          if (datos.ajustes.pesoObjetivo != null) await b.guardar('ajustes', { preferencias: { ...datos.ajustes, pesoObjetivo: null } })
          if (enBorrador) await b.guardar('cuestionarios', { borrador: enBorrador.respuestas, paso: datos.borrador!.paso })
          guardarLocal(claveBorrador(yo.id), null)
        }, 'Datos borrados.')
        setOcupado(false); setBorra(null)
        if (ok && cual === 'todo') { guardarLocal(claveBorrador(yo.id), null); void ir('/cuestionario', { replace: true }) }
      })()}><p>{borra && BORRADOS[borra][1]}</p><p>No se puede deshacer.</p></Confirmar>
    </>
  )
}
