import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { EJERCICIOS, NOMBRE_PATRON } from '../contenido/ejercicios.ts'
import { INGREDIENTES, NOMBRE_ALERGENO } from '../contenido/ingredientes.ts'
import { useFit } from '../datos/sesion.tsx'
import { claveBorrador } from '../datos/cola.ts'
import { guardarLocal, leer } from '../datos/entorno.ts'
import {
  EXPERIENCIAS, MODALIDADES, NOMBRE_TIPO, OBJETIVOS, PASOS, PATRONES_EVITABLES, proponerDias, sugerirPatrones, TIPOS_COMIDA, validarPaso, type Paso,
} from '../dominio/cuestionario.ts'
import { LETRA_DIA, listaDias, NOMBRE_DIA } from '../dominio/fechas.ts'
import type { Alergeno, DiaSemana, Objetivo, Respuestas, TipoComida } from '../dominio/tipos.ts'
import { Boton, Campo, Chips, Contador, Opciones } from '../ui/base.tsx'
import { formularioVacio, sinElegir, type FormularioFit } from '../ui/borrador.ts'
import { Cabecera } from '../ui/marco.tsx'

const PREGUNTAS: Record<Paso, { titulo: string; bloque: 'Entreno' | 'Menú' }> = {
  objetivo: { titulo: '¿Cuál es tu objetivo?', bloque: 'Entreno' },
  dias: { titulo: '¿Qué días quieres entrenar?', bloque: 'Entreno' },
  tiempo: { titulo: '¿Cuánto tiempo tienes?', bloque: 'Entreno' },
  experiencia: { titulo: '¿Qué experiencia tienes entrenando?', bloque: 'Entreno' },
  evitar: { titulo: '¿Qué movimientos prefieres evitar?', bloque: 'Entreno' },
  complicada: { titulo: 'En una semana complicada, ¿cuántas sesiones puedes mantener?', bloque: 'Entreno' },
  comidas: { titulo: '¿Qué comidas planificamos?', bloque: 'Menú' },
  restricciones: { titulo: '¿Tienes alergias, intolerancias o alimentos que necesitas evitar?', bloque: 'Menú' },
  cocina: { titulo: '¿Cuánto tiempo y dinero queréis dedicar a cocinar?', bloque: 'Menú' },
  modalidad: { titulo: '¿Cómo preferís cocinar?', bloque: 'Menú' },
}

/** Cada enlace a una pregunta concreta abre esa pregunta, también desde otra. */
export function Cuestionario() {
  const [q] = useSearchParams()
  return <Formulario key={q.get('paso') ?? ''} />
}

function Formulario() {
  const { almacen, datos, yo } = useFit()
  const ir = useNavigate()
  const [q] = useSearchParams()
  const claveLocal = claveBorrador(yo.id)
  const [r, setR] = useState<FormularioFit>(() => leer<FormularioFit>(claveLocal) ?? datos.borrador?.respuestas ?? datos.confirmadas ?? formularioVacio())
  const [i, setI] = useState(() => Math.max(0, PASOS.indexOf((q.get('paso') ?? datos.borrador?.paso ?? 'objetivo') as Paso)))
  const [errores, setErrores] = useState<string[]>([])
  const [guardando, setGuardando] = useState(false)
  const cab = useRef<HTMLHeadingElement>(null)
  const paso = PASOS[i]!
  useEffect(() => { document.title = `Pregunta ${i + 1} de 10 · FIT` }, [i])

  const cambiar = (x: FormularioFit, elegido: boolean) => {
    if (elegido && x.entreno.sinElegir) {
      const pendientes = x.entreno.sinElegir.filter((k) => k !== paso)
      x.entreno = { ...x.entreno, sinElegir: pendientes }
      if (!pendientes.length) delete x.entreno.sinElegir
    }
    setR(x)
    setErrores([])
    guardarLocal(claveLocal, x)
  }
  const e = (x: Partial<Respuestas['entreno']>) => cambiar({ ...r, entreno: { ...r.entreno, ...x } }, 'objetivo' in x || 'experiencia' in x)
  const n = (x: Partial<Respuestas['nutricion']>) => cambiar({ ...r, nutricion: { ...r.nutricion, ...x } }, 'presupuesto' in x || 'restricciones' in x || 'modalidad' in x)

  /** Guarda en la hoja; si no hay red, el borrador sigue en este móvil. */
  const guardar = async (destino: Paso) => {
    setGuardando(true)
    const ok = await almacen.guardarBorrador(r, destino)
    if (ok) guardarLocal(claveLocal, null)
    setGuardando(false)
    return ok
  }
  const mover = async (a: number) => {
    if (a > i) {
      const fallos = validarPaso(paso, r)
      if (sinElegir(r, paso)) fallos.push(paso === 'objetivo' ? 'Elige un objetivo principal.' : 'Elige una opción para continuar.')
      if (fallos.length) { setErrores(fallos); return }
    }
    if (a < 0) return
    if (a >= PASOS.length) { if (await guardar(paso)) void ir('/vista-previa'); return }
    setI(a); setErrores([])
    window.scrollTo(0, 0)
    window.setTimeout(() => cab.current?.focus({ preventScroll: true }))
    void guardar(PASOS[a]!)
  }
  const p = PREGUNTAS[paso]
  const deMenu = p.bloque === 'Menú'
  return (
    <>
      <Cabecera titulo={deMenu ? 'Tu menú' : 'Tu entreno'} color={deMenu ? 'menu' : 'entreno'} sub={`Pregunta ${i + 1} de 10`} {...(datos.confirmadas ? { volver: '/ajustes' } : {})}>
        <div className="progreso-pasos" aria-hidden="true">{PASOS.map((x, k) => <i key={x} className={k <= i ? 'hecho' : ''} />)}</div>
      </Cabecera>
      <main className="contenido preguntas" style={{ ['--carton' as string]: `var(--c-${deMenu ? 'menu' : 'entreno'})` }}>
        <h2 ref={cab} tabIndex={-1}>{p.titulo}</h2>
        <Pregunta paso={paso} r={r} e={e} n={n} />
        {errores.length > 0 && <div className="nota roja" role="alert">{errores.map((x) => <p key={x}>{x}</p>)}</div>}
        <div className="pila g6">
          <Boton primario ancho disabled={guardando && i === PASOS.length - 1} onClick={() => void mover(i + 1)}>{i === PASOS.length - 1 ? 'Ver mi propuesta' : 'Siguiente'}</Boton>
          <div className="fila">
            {i > 0 && <Boton className="crece" onClick={() => void mover(i - 1)}>Anterior</Boton>}
            <Boton className="crece" texto onClick={() => void (async () => { if (await guardar(paso)) { almacen.avisar('Borrador guardado. Puedes seguir cuando quieras.'); void ir(datos.confirmadas ? '/ajustes' : '/') } })()}>Guardar y salir</Boton>
          </div>
        </div>
        <p className="peq suave">Nada cambia en tu plan hasta que lo confirmes.</p>
      </main>
    </>
  )
}

function SelectorDias({ dias, cambiar, etiqueta, nombre }: { dias: DiaSemana[]; cambiar: (d: DiaSemana[]) => void; etiqueta: string; nombre?: string }) {
  return (
    <fieldset>
      <legend className="etq" style={{ marginBottom: 6 }}>{etiqueta}</legend>
      <div className="dias">
        {LETRA_DIA.map((l, d) => <label key={l}><input type="checkbox" aria-label={`${nombre ? `${nombre}: ` : ''}${NOMBRE_DIA[d]}`} checked={dias.includes(d as DiaSemana)} onChange={(ev) => cambiar((ev.target.checked ? [...dias, d as DiaSemana] : dias.filter((x) => x !== d)).sort((a, b) => a - b))} />{l}</label>)}
      </div>
    </fieldset>
  )
}

const MINUTOS = [20, 30, 35, 45, 50, 60, 75, 90]
const PRISA = [10, 15, 20, 25, 30, 40]

function Minutos({ etiqueta, valor, sugeridos, min, max, cambiar }: { etiqueta: string; valor: number; sugeridos: number[]; min: number; max: number; cambiar: (n: number) => void }) {
  return (
    <div className="pila g6">
      <div className="fila entre envuelve"><span className="etq">{etiqueta}</span><Contador etiqueta={etiqueta} valor={valor} min={min} max={max} paso={5} cambiar={cambiar} texto={`${valor} min`} /></div>
      <div className="chips" role="group" aria-label={`${etiqueta}: valores habituales`}>{sugeridos.filter((x) => x >= min && x <= max).map((x) => <Boton key={x} chico aria-pressed={x === valor} primario={x === valor} style={{ minHeight: 44, fontSize: '1rem' }} onClick={() => cambiar(x)}>{x}</Boton>)}</div>
    </div>
  )
}

type Cambio<T> = (x: Partial<T>) => void
function Pregunta({ paso, r, e, n }: { paso: Paso; r: Respuestas; e: Cambio<Respuestas['entreno']>; n: Cambio<Respuestas['nutricion']> }) {
  const t = r.entreno
  const u = r.nutricion
  switch (paso) {
    case 'objetivo': return (
      <div className="pila g20">
        <Opciones etiqueta="Objetivo principal" oculta valor={sinElegir(r, paso) ? null : t.objetivo} opciones={OBJETIVOS} cambiar={(v) => e({ objetivo: v, ...(t.objetivo2 === v ? { objetivo2: null } : {}) })} />
        <Campo etiqueta="Segundo objetivo (opcional)">{(p) => (
          <select {...p} value={t.objetivo2 ?? ''} onChange={(ev) => e({ objetivo2: (ev.target.value || null) as Objetivo | null })}>
            <option value="">{t.objetivo2 ? 'Quitar segundo objetivo' : 'Seleccionar (opcional)'}</option>{OBJETIVOS.filter((o) => sinElegir(r, paso) || o.id !== t.objetivo).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>)}</Campo>
        <details><summary>Cómo influye en el plan</summary><p>El ejercicio no reduce grasa de una zona concreta ni garantiza un cambio en un plazo.</p></details>
      </div>
    )
    case 'dias': return <Dias r={r} e={e} />
    case 'tiempo': return (
      <div className="pila g28">
        <Minutos etiqueta="Día normal" valor={t.minutos} sugeridos={MINUTOS} min={15} max={120} cambiar={(v) => e({ minutos: v, minutosPrisa: Math.min(v, t.minutosPrisa) })} />
        <Minutos etiqueta="Día con prisa" valor={t.minutosPrisa} sugeridos={PRISA} min={10} max={t.minutos || 120} cambiar={(v) => e({ minutosPrisa: v })} />
        <p className="peq suave">Incluye calentamiento, descansos y cambios de máquina. La versión con prisa quita accesorios y series, no descansos.</p>
      </div>
    )
    case 'experiencia': return <Opciones etiqueta="Experiencia" oculta valor={sinElegir(r, paso) ? null : t.experiencia} opciones={EXPERIENCIAS} cambiar={(v) => e({ experiencia: v })} />
    case 'evitar': return <Evitar r={r} e={e} />
    case 'complicada': return (
      <div className="pila g20">
        <Contador etiqueta="Sesiones en una semana complicada" valor={t.sesionesComplicada} min={0} max={t.diasPorSemana} cambiar={(v) => e({ sesionesComplicada: v })} texto={t.sesionesComplicada === 0 ? '0 (descanso)' : `${t.sesionesComplicada} de ${t.diasPorSemana}`} />
        {t.sesionesComplicada >= 0 && <p>{t.sesionesComplicada === 0 ? 'Esa semana descansas y la siguiente retomas el plan normal. Es una opción tan válida como las demás.' : `Esa semana harías ${t.sesionesComplicada === 1 ? 'una sesión' : `${t.sesionesComplicada} sesiones`} de hasta ${t.minutosPrisa} min.`}</p>}
        <p className="peq suave">Solo se activa en la semana que elijas, y siempre con vista previa.</p>
      </div>
    )
    case 'comidas': return (
      <div className="pila g20">
        {TIPOS_COMIDA.map((c: TipoComida) => (
          <div key={c} className="ficha pila">
            <label className="fila" style={{ minHeight: 44, fontWeight: 700, fontSize: '1.15rem', cursor: 'pointer' }}><input type="checkbox" style={{ width: 24, height: 24, accentColor: 'var(--tinta)' }} checked={u.comidas[c]} onChange={(ev) => n({ comidas: { ...u.comidas, [c]: ev.target.checked } })} />{NOMBRE_TIPO[c]}<img className="comida-pregunta" width="56" alt="" src={`${import.meta.env.BASE_URL}volumen/${{desayuno:'avena',comida:'ensalada',cena:'pescado'}[c]}.png`} /></label>
            {u.comidas[c] && <SelectorDias etiqueta="Días que sueles comer fuera" nombre={`${NOMBRE_TIPO[c]} fuera`} dias={u.fuera[c]} cambiar={(d) => n({ fuera: { ...u.fuera, [c]: d } })} />}
          </div>
        ))}
        <p className="peq suave">Podrás cambiar una fecha concreta desde el menú. Los tentempiés quedan como ideas opcionales.</p>
      </div>
    )
    case 'restricciones': return <Restricciones r={r} n={n} />
    case 'cocina': return (
      <div className="pila g28">
        <Minutos etiqueta="Tiempo máximo por receta" valor={u.minutosCocina} sugeridos={[10, 15, 20, 30, 45, 60]} min={10} max={180} cambiar={(v) => n({ minutosCocina: v })} />
        <div className="pila">
          <Opciones etiqueta="Presupuesto semanal del hogar" valor={sinElegir(r, paso) ? null : u.presupuesto.estado} opciones={[{ id: 'por-decidir', nombre: 'Por decidir' }, { id: 'rango', nombre: 'Tengo un rango en mente' }]} cambiar={(v) => n({ presupuesto: v === 'rango' ? { estado: 'rango', min: -1, max: -1 } : { estado: 'por-decidir' } })} />
          {u.presupuesto.estado === 'rango' && (
            <div className="fila">
              {(['min', 'max'] as const).map((k) => <div key={k} className="crece"><Campo etiqueta={k === 'min' ? 'Desde (€)' : 'Hasta (€)'}>{(p) => <input {...p} type="number" inputMode="numeric" min={0} max={2000} value={u.presupuesto.estado === 'rango' && u.presupuesto[k] >= 0 ? u.presupuesto[k] : ''} onChange={(ev) => n({ presupuesto: { ...(u.presupuesto as { estado: 'rango'; min: number; max: number }), [k]: ev.target.value === '' ? -1 : Math.round(Number(ev.target.value)) } })} />}</Campo></div>)}
            </div>
          )}
          <p className="peq suave">Sirve para ordenar recetas por coste relativo: hasta 70 € prioriza las básicas y hasta 120 €, las de coste bajo y medio. No calculamos precios de ninguna tienda.</p>
        </div>
      </div>
    )
    case 'modalidad': return (
      <div className="pila"><Opciones etiqueta="Forma de cocinar" oculta valor={sinElegir(r, paso) ? null : u.modalidad} opciones={MODALIDADES} cambiar={(v) => n({ modalidad: v })} />
        <p className="peq suave">Si en casa respondéis distinto, lo acordáis en el menú antes de aplicarlo.</p></div>
    )
  }
}

function Dias({ r, e }: { r: Respuestas; e: Cambio<Respuestas['entreno']> }) {
  const t = r.entreno
  const p = t.diasPorSemana ? proponerDias(t.diasPorSemana, t.dias) : null
  return (
    <div className="pila g20">
      <div className="fila entre envuelve"><span className="etq">Días por semana</span><Contador etiqueta="Días por semana" valor={t.diasPorSemana} min={1} max={7} cambiar={(v) => e({ diasPorSemana: v, sesionesComplicada: Math.min(v, t.sesionesComplicada) })} /></div>
      <SelectorDias etiqueta="Días que prefieres" dias={t.dias} cambiar={(d) => e({ dias: d })} />
      {!p && t.dias.length > 0 && <Boton onClick={() => e({ diasPorSemana: t.dias.length })}>Entrenar {t.dias.length} {t.dias.length === 1 ? 'día' : 'días'}</Boton>}
      {p && !p.coincide && (
        <div className="nota ambar pila"><p>Quieres {t.diasPorSemana} {t.diasPorSemana === 1 ? 'día' : 'días'} y has marcado {t.dias.length}. Te proponemos <strong>{listaDias(p.dias)}</strong>.</p>
          <div className="fila envuelve"><Boton chico onClick={() => e({ dias: p.dias })}>Usar estos días</Boton>{t.dias.length > 0 && <Boton chico onClick={() => e({ diasPorSemana: t.dias.length, sesionesComplicada: Math.min(t.dias.length, t.sesionesComplicada) })}>Entrenar {t.dias.length} {t.dias.length === 1 ? 'día' : 'días'}</Boton>}</div></div>
      )}
      {p?.coincide && p.alternativa && (
        <div className="nota pila"><p>Son días seguidos. Con <strong>{listaDias(p.alternativa)}</strong> descansarías más entre sesiones. Tú decides.</p>
          <Boton chico style={{ justifySelf: 'start' }} onClick={() => e({ dias: p.alternativa! })}>Probar esos días</Boton></div>
      )}
      <p className="peq suave">{t.diasPorSemana >= 4 ? 'Tres serán de fuerza y el resto, movilidad o cardio suave, para que recuperes bien.' : 'Cada sesión trabaja todo el cuerpo.'}</p>
    </div>
  )
}

function Evitar({ r, e }: { r: Respuestas; e: Cambio<Respuestas['entreno']> }) {
  const x = r.entreno.evitar
  const poner = (c: Partial<typeof x>) => e({ evitar: { ...x, ...c } })
  const sugeridos = sugerirPatrones(x.texto).filter((p) => !x.patrones.includes(p))
  return (
    <div className="pila g20">
      <p className="suave">Opcional. Pondremos alternativas cuando las haya.</p>
      <Chips etiqueta="Tipos de movimiento" valores={x.patrones} opciones={PATRONES_EVITABLES.map((p) => ({ id: p, nombre: NOMBRE_PATRON[p] }))} cambiar={(patrones) => poner({ patrones })} />
      <details open={x.ejercicios.length > 0}><summary>Ejercicios concretos{x.ejercicios.length > 0 && ` (${x.ejercicios.length})`}</summary>
        <Chips etiqueta="Marca los que no quieras" valores={x.ejercicios} opciones={EJERCICIOS.map((j) => ({ id: j.id, nombre: j.nombre }))} cambiar={(ejercicios) => poner({ ejercicios })} />
      </details>
      <Campo etiqueta="Aclaración (opcional)" ayuda="No escribas diagnósticos: basta con el movimiento que te incomoda.">{(p) => <textarea {...p} maxLength={300} value={x.texto} onChange={(ev) => poner({ texto: ev.target.value, textoRevisado: false })} />}</Campo>
      {x.texto.trim() && (
        <div className="nota ambar pila">
          <p>{sugeridos.length ? <>Por tu texto, quizá quieras evitar: <strong>{sugeridos.map((s) => NOMBRE_PATRON[s]).join(', ')}</strong>.</> : 'No convertimos el texto en cambios automáticos. Comprueba que lo que quieres evitar está marcado arriba.'}</p>
          {sugeridos.length > 0 && <Boton chico style={{ justifySelf: 'start' }} onClick={() => poner({ patrones: [...x.patrones, ...sugeridos] })}>Marcar como evitado</Boton>}
          <label className="fila" style={{ minHeight: 44, cursor: 'pointer' }}><input type="checkbox" style={{ width: 22, height: 22, flex: 'none' }} checked={x.textoRevisado} onChange={(ev) => poner({ textoRevisado: ev.target.checked })} />He revisado lo que está marcado</label>
        </div>
      )}
      <p className="peq suave">Si un movimiento te duele, para. Y si el dolor sigue, consúltalo con un profesional sanitario.</p>
    </div>
  )
}

function Restricciones({ r, n }: { r: Respuestas; n: Cambio<Respuestas['nutricion']> }) {
  const x = r.nutricion.restricciones
  const poner = (c: Partial<typeof x>) => n({ restricciones: { ...x, ...c } })
  const [busca, setBusca] = useState('')
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const hallados = busca.trim().length > 1 ? INGREDIENTES.filter((i) => norm(i.nombre).includes(norm(busca.trim())) && !x.evitar.includes(i.id)).slice(0, 8) : []
  return (
    <div className="pila g20">
      <Opciones etiqueta="Restricciones" oculta valor={sinElegir(r, 'restricciones') ? null : x.estado} opciones={[
        { id: 'ninguna', nombre: 'Ninguna' }, { id: 'indicadas', nombre: 'Sí, quiero indicarlas' }, { id: 'pendiente', nombre: 'Prefiero revisarlo más tarde', efecto: 'Los platos quedarán marcados «Por verificar».' },
      ]} cambiar={(estado) => poner({ estado })} />
      {x.estado === 'indicadas' && (
        <>
          <Chips etiqueta="Alergias o intolerancias" ayuda="Quitamos las recetas que los contienen y avisamos de los productos que hay que comprobar." valores={x.alergenos} opciones={(Object.keys(NOMBRE_ALERGENO) as Alergeno[]).map((a) => ({ id: a, nombre: NOMBRE_ALERGENO[a] }))} cambiar={(alergenos) => poner({ alergenos })} />
          <div className="pila g6">
            <Campo etiqueta="Ingredientes que prefieres evitar" ayuda="Busca y pulsa para añadir.">{(p) => <input {...p} type="search" value={busca} placeholder="Por ejemplo, atún" onChange={(ev) => setBusca(ev.target.value)} />}</Campo>
            {hallados.length > 0 && <div className="chips">{hallados.map((i) => <Boton chico key={i.id} onClick={() => { poner({ evitar: [...x.evitar, i.id] }); setBusca('') }}>+ {i.nombre}</Boton>)}</div>}
            {busca.trim().length > 1 && !hallados.length && <p className="peq">No está en el recetario, así que no aparecerá en el menú.</p>}
            {x.evitar.length > 0 && <div className="chips" aria-label="Ingredientes evitados" role="group">{x.evitar.map((id) => { const nom = INGREDIENTES.find((i) => i.id === id)?.nombre ?? id; return <Boton chico key={id} primario style={{ minHeight: 44, fontSize: '1rem' }} aria-label={`Quitar ${nom}`} onClick={() => poner({ evitar: x.evitar.filter((y) => y !== id) })}>{nom} ×</Boton> })}</div>}
          </div>
          <Campo etiqueta="Nota para ti (opcional)" ayuda="Nunca se copia al menú compartido.">{(p) => <textarea {...p} maxLength={300} value={x.texto} onChange={(ev) => poner({ texto: ev.target.value })} />}</Campo>
        </>
      )}
      <p className="peq suave">FIT trabaja con ingredientes genéricos: no sustituye a leer la etiqueta ni las trazas de cada producto.</p>
    </div>
  )
}
