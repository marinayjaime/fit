import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { NOMBRE_SECCION } from '../contenido/ingredientes.ts'
import type { PreferenciasApp } from '../datos/almacen.ts'
import { claveBorrador } from '../datos/cola.ts'
import { ahora, ES_DEMO, guardarLocal, hoy } from '../datos/entorno.ts'
import { useAcceso, useFit } from '../datos/sesion.tsx'
import { EXPERIENCIAS, OBJETIVOS, separarPeso } from '../dominio/cuestionario.ts'
import { exportarHogar, exportarIcs, exportarPersonal } from '../dominio/exportar.ts'
import { formatear, listaDias } from '../dominio/fechas.ts'
import { Boton, Confirmar, Icono, Segmento } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { descargar, mayuscula } from './comun.ts'

interface EventoInstalar extends Event { prompt: () => Promise<void> }
let evento: EventoInstalar | null = null
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); evento = e as EventoInstalar })

const BORRADOS = {
  medidas: ['Borrar peso y medidas', 'Se borran todos tus registros de peso y medidas, y tu peso objetivo.'],
  entrenos: ['Borrar entrenos y visitas', 'Se borran tus visitas, entrenamientos, series y notas semanales. Tu plan y tus respuestas se quedan.'],
  todo: ['Borrar todos mis datos', 'Se borran tus respuestas, plan, sesiones, visitas, series, medidas, notas y preferencias, y vuelves a empezar por el cuestionario.'],
} as const

export function Ajustes() {
  const { datos, yo, almacen, pendientes } = useFit()
  const otra = datos.miembros.find((m) => m.id !== yo.id)!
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
  const pref = (x: PreferenciasApp, ok?: string) => void almacen.hacer((b) => b.guardar('ajustes', { preferencias: { ...datos.ajustes, ...x } }), ['ajustes'], ok)
  const marca = hoy()
  const bajar = (xs: { archivo: string; texto: string }[]) => xs.forEach((x, i) => window.setTimeout(() => descargar(`fit-${x.archivo}-${marca}.csv`, x.texto, 'text/csv;charset=utf-8'), i * 250))
  const fallidas = pendientes.filter((p) => p.error)
  const interruptor = (etiqueta: string, ayuda: string, valor: boolean, f: (v: boolean) => void) => <label className="opcion"><input type="checkbox" role="switch" checked={valor} onChange={(e) => f(e.target.checked)} /><span><strong>{etiqueta}</strong><span className="peq suave">{ayuda}</span></span></label>
  return (
    <>
      <Cabecera titulo={yo.nombre} volver={r ? '/hoy' : '/cuestionario'} sub="Ajustes del perfil" />
      <main className="contenido ajustes">
        {fallidas.length > 0 && <section className="nota roja pila"><h2>Cambios sin guardar</h2><ul>{[...new Set(fallidas.map((p) => p.error))].map((e) => <li key={e}>{e}</li>)}</ul><div className="fila envuelve"><Boton chico onClick={() => almacen.reintentarFallidas()}>Reintentar</Boton><Boton chico onClick={() => almacen.descartarFallidas()}>Descartar {fallidas.length}</Boton></div></section>}
        {r && (
          <details className="ficha ajuste"><summary><Icono n="progreso"/>Mi plan</summary><div className="pila">
            <dl className="pila g6"><div><dt className="solo-lector">Objetivo</dt><dd>{OBJETIVOS.find((o) => o.id === r.entreno.objetivo)!.nombre}</dd></div><div><dt className="solo-lector">Horario</dt><dd>{mayuscula(listaDias(r.entreno.dias))}. {r.entreno.minutos} min, o {r.entreno.minutosPrisa} con prisa.</dd></div><div><dt className="solo-lector">Experiencia</dt><dd>{EXPERIENCIAS.find((e) => e.id === r.entreno.experiencia)!.nombre}.</dd></div></dl>
            <Link className="boton primario" to="/cuestionario?paso=objetivo">Revisar mis respuestas</Link>
            <div className="fila envuelve"><Link className="boton chico" to="/cuestionario?paso=dias">Cambiar días</Link><Link className="boton chico" to="/cuestionario?paso=tiempo">Cambiar tiempos</Link><Link className="boton chico" to="/cuestionario?paso=restricciones">Alergias y alimentos</Link></div>
            <p className="peq suave">Genera una propuesta nueva. Nada cambia hasta que la confirmes.{datos.planes.length > 0 && ` Último plan: desde el ${formatear(datos.planes.filter((p) => p.activo).at(-1)!.desde, 'dia-mes')}.`}</p></div></details>
        )}
        <details className="ficha ajuste"><summary><Icono n="entreno"/>Durante el entreno</summary><div className="pila"><div className="opciones">
          {interruptor('Descanso automático', 'Empieza al marcar una serie.', datos.ajustes.descansoAutomatico !== false, (v) => pref({ descansoAutomatico: v }))}
          {interruptor('Vibrar al terminar el descanso', 'Si el móvil lo permite. iPhone no vibra desde la web.', datos.ajustes.vibracion !== false, (v) => pref({ vibracion: v }))}
          {interruptor('Sonido al terminar el descanso', 'Un tono breve.', datos.ajustes.sonido === true, (v) => pref({ sonido: v }))}</div></div></details>
        <details className="ficha ajuste"><summary><Icono n="ok"/>Privacidad</summary><div className="pila">
          <p>En el perfil de {otra.nombre} no aparecen tus respuestas, entrenos, notas ni medidas. Compartís el menú publicado, la compra y los criterios de cocina que aceptaste.</p>
          <p>FIT no tiene contraseñas: quien tenga el enlace puede entrar con los dos nombres. No lo compartas con nadie más.</p>
          {r && <div className="opciones">{interruptor('Mostrar peso y medidas', 'En Progreso. Ocultarlo no borra nada.', !datos.ajustes.ocultarMedidas, (v) => pref({ ocultarMedidas: !v }))}</div>}</div></details>
        <details className="ficha ajuste"><summary><Icono n="der"/>Exportar</summary><div className="pila">
          <Boton onClick={() => bajar(exportarPersonal(datos, ejercicioPorId))}>Mis datos (5 archivos CSV)</Boton>
          <Boton onClick={() => bajar(exportarHogar(datos, COCINA, NOMBRE_SECCION))}>Menú y compra de casa (2 archivos CSV)</Boton>
          <Boton onClick={() => descargar(`fit-sesiones-${marca}.ics`, exportarIcs(datos, marca, ahora()), 'text/calendar;charset=utf-8')} disabled={!datos.sesiones.some((s) => s.fecha >= marca)}>Próximas sesiones para el calendario (ICS)</Boton></div></details>
        <Instalar />
        <details className="ficha ajuste"><summary><Icono n="aviso"/>Borrar datos</summary><div className="pila"><div className="pila g6">{(Object.keys(BORRADOS) as (keyof typeof BORRADOS)[]).filter((k) => hay[k]).map((k) => <Boton key={k} peligro onClick={() => setBorra(k)}>{BORRADOS[k][0]}</Boton>)}</div><p className="peq suave">El menú y la compra de casa no se tocan.</p></div></details>
        <section className="pila"><Boton primario ancho onClick={() => { salir(); void ir('/', { replace: true }) }}>Cambiar de persona</Boton>{pendientes.length > 0 && <p className="peq suave">Lo que falta por enviar se queda en este móvil y se envía cuando {yo.nombre} vuelva a entrar.</p>}</section>
        {__FIT_DEMO__ && <Boton texto onClick={() => { salir(); for (const k of Object.keys(localStorage)) if (k.startsWith('fit-demo:')) localStorage.removeItem(k); location.hash = '#/'; location.reload() }}>Reiniciar la demo</Boton>}
        <p className="peq suave">FIT ofrece pautas generales, no consejo médico.{ES_DEMO && ' Esta es una demo con datos ficticios.'}</p>
      </main>
      <Confirmar titulo={borra ? BORRADOS[borra][0] : ''} peligro abierta={!!borra} cerrar={() => setBorra(null)} si="Borrar definitivamente" aceptar={() => void (async () => {
        if (ocupado) return
        setOcupado(true)
        await almacen.sincronizar()
        const cual = borra!
        const ok = await almacen.hacer(async (b) => {
          await b.rpc('borrar_mis_datos', { p_ambito: cual })
          if (cual !== 'medidas') return
          if (datos.ajustes.pesoObjetivo != null) await b.guardar('ajustes', { preferencias: { ...datos.ajustes, pesoObjetivo: null } })
          if (enBorrador) await b.guardar('cuestionarios', { borrador: enBorrador.respuestas, paso: datos.borrador!.paso })
          guardarLocal(claveBorrador(yo.id), null)
        }, ['medidas', 'entrenos', 'series', 'visitas', 'revisiones', 'sesiones', 'semanas', 'planes', 'propuesta', 'cuestionario', 'cocina', 'ajustes'], 'Datos borrados.')
        setOcupado(false); setBorra(null)
        if (ok && cual === 'todo') { guardarLocal(claveBorrador(yo.id), null); void ir('/cuestionario', { replace: true }) }
      })()}><p>{borra && BORRADOS[borra][1]}</p><p>No se puede deshacer. Si quieres una copia, exporta antes tus datos.</p></Confirmar>
    </>
  )
}

function Instalar() {
  const [puede, setPuede] = useState(!!evento)
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const instalada = matchMedia('(display-mode: standalone)').matches
  const [so, setSo] = useState<'ios' | 'android'>(ios ? 'ios' : 'android')
  useEffect(() => { const f = () => setPuede(true); window.addEventListener('beforeinstallprompt', f); return () => window.removeEventListener('beforeinstallprompt', f) }, [])
  if (instalada) return null
  return (
    <details className="ficha ajuste"><summary><Icono n="hoy"/>Tener FIT a mano</summary><div className="pila">
      {puede ? <Boton onClick={() => void evento?.prompt().then(() => { evento = null; setPuede(false) })}>Instalar FIT</Boton> : (
        <div><Segmento etiqueta="Tu móvil" valor={so} cambiar={setSo} opciones={[{ id: 'ios', nombre: 'iPhone' }, { id: 'android', nombre: 'Android' }]} />
          <p style={{ marginTop: 10 }}>{so === 'ios' ? 'En Safari, pulsa Compartir y elige «Añadir a pantalla de inicio».' : 'En Chrome, abre el menú de tres puntos y elige «Instalar aplicación» o «Añadir a pantalla de inicio».'}</p></div>)}
    </div></details>
  )
}
