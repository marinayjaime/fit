import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { EJERCICIOS, NOMBRE_PATRON } from '../contenido/ejercicios.ts'
import { INGREDIENTES, NOMBRE_ALERGENO } from '../contenido/ingredientes.ts'
import { useFit } from '../datos/sesion.tsx'
import { claveBorrador } from '../datos/cola.ts'
import { guardarLocal, leer } from '../datos/entorno.ts'
import {
  EXPERIENCIAS, leerKilos, MODALIDADES, NOMBRE_TIPO, OBJETIVOS, PASOS, PATRONES_EVITABLES, proponerDias, sugerirPatrones, TIPOS_COMIDA, validarPaso, type Paso,
} from '../dominio/cuestionario.ts'
import { LETRA_DIA, listaDias, NOMBRE_DIA } from '../dominio/fechas.ts'
import type { Alergeno, DiaSemana, Objetivo, Patron, Respuestas, TipoComida } from '../dominio/tipos.ts'
import { Boton, Campo, Chips, Contador, Icono, Opciones } from '../ui/base.tsx'
import { formularioVacio, sinElegir, sinValoresAntiguos, type FormularioFit } from '../ui/borrador.ts'
import { rutaFoto } from '../ui/figura.tsx'
import { mayuscula } from './comun.ts'
import { Cabecera } from '../ui/marco.tsx'

const PREGUNTAS: Record<Paso, { titulo: string; bloque: 'Entreno' | 'Menú' }> = {
  objetivo: { titulo: '¿Cuál es tu objetivo?', bloque: 'Entreno' },
  peso: { titulo: '¿Cuánto pesas y cuál sería tu peso objetivo?', bloque: 'Entreno' },
  dias: { titulo: '¿Cuántos días a la semana quieres entrenar?', bloque: 'Entreno' },
  tiempo: { titulo: '¿Cuánto tiempo tienes?', bloque: 'Entreno' },
  experiencia: { titulo: '¿Qué experiencia tienes entrenando?', bloque: 'Entreno' },
  evitar: { titulo: '¿Prefieres evitar algún movimiento?', bloque: 'Entreno' },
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
  const [r, setR] = useState<FormularioFit>(() => datos.confirmadas
    ? leer<FormularioFit>(claveLocal) ?? datos.borrador?.respuestas ?? datos.confirmadas
    : sinValoresAntiguos(leer<FormularioFit>(claveLocal), datos.borrador?.paso) ?? sinValoresAntiguos(datos.borrador?.respuestas, datos.borrador?.paso) ?? formularioVacio())
  const [i, setI] = useState(() => Math.max(0, PASOS.indexOf((q.get('paso') ?? datos.borrador?.paso ?? 'objetivo') as Paso)))
  const [errores, setErrores] = useState<string[]>([])
  const [guardando, setGuardando] = useState(false)
  const cab = useRef<HTMLHeadingElement>(null)
  const paso = PASOS[i]!
  useEffect(() => { document.title = `Pregunta ${i + 1} de ${PASOS.length} · FIT` }, [i])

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
      <Cabecera titulo={deMenu ? 'Tu menú' : 'Tu entreno'} color={deMenu ? 'menu' : 'entreno'} sub={`Pregunta ${i + 1} de ${PASOS.length}`} {...(datos.confirmadas ? { volver: '/ajustes' } : {})}>
        <div className="progreso-pasos" aria-hidden="true">{PASOS.map((x, k) => <i key={x} className={k <= i ? 'hecho' : ''} />)}</div>
      </Cabecera>
      <main className="contenido preguntas" style={{ ['--carton' as string]: `var(--c-${deMenu ? 'menu' : 'entreno'})` }}>
        <h2 ref={cab} tabIndex={-1}>{p.titulo}</h2>
        <Pregunta paso={paso} r={r} e={e} n={n} />
        {errores.length > 0 && <div className="nota roja" role="alert">{errores.map((x) => <p key={x}>{x}</p>)}</div>}
        <div className={`fila avanzar${paso === 'evitar' || paso === 'comidas' ? ' fija' : ''}`}>
          {i > 0 && <Boton aria-label="Anterior" onClick={() => void mover(i - 1)}><Icono n="izq" /></Boton>}
          <Boton primario className="crece" disabled={guardando && i === PASOS.length - 1} onClick={() => void mover(i + 1)}>{i === PASOS.length - 1 ? 'Ver mi propuesta' : 'Siguiente'}</Boton>
        </div>
        <Boton texto onClick={() => void (async () => { if (await guardar(paso)) { almacen.avisar('Borrador guardado. Puedes seguir cuando quieras.'); void ir(datos.confirmadas ? '/ajustes' : '/') } })()}>Guardar y salir</Boton>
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
            <option value="">{t.objetivo2 ? 'Quitar' : 'Seleccionar'}</option>{OBJETIVOS.filter((o) => sinElegir(r, paso) || o.id !== t.objetivo).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>)}</Campo>
      </div>
    )
    case 'peso': return <Pesos r={r} e={e} />
    case 'dias': return <Dias r={r} e={e} />
    case 'tiempo': return (
      <div className="pila g28">
        <Minutos etiqueta="Día normal" valor={t.minutos} sugeridos={MINUTOS} min={15} max={120} cambiar={(v) => e({ minutos: v, minutosPrisa: Math.min(v, t.minutosPrisa) })} />
        <Minutos etiqueta="Día con prisa" valor={t.minutosPrisa} sugeridos={PRISA} min={10} max={t.minutos || 120} cambiar={(v) => e({ minutosPrisa: v })} />
      </div>
    )
    case 'experiencia': return <Opciones etiqueta="Experiencia" oculta valor={sinElegir(r, paso) ? null : t.experiencia} opciones={EXPERIENCIAS} cambiar={(v) => e({ experiencia: v })} />
    case 'evitar': return <Evitar r={r} e={e} />
    case 'complicada': return (
      <div className="pila g20">
        <Contador etiqueta="Sesiones en una semana complicada" valor={t.sesionesComplicada} min={0} max={t.diasPorSemana} cambiar={(v) => e({ sesionesComplicada: v })} texto={t.sesionesComplicada === 0 ? '0 (descanso)' : `${t.sesionesComplicada} de ${t.diasPorSemana}`} />
      </div>
    )
    case 'comidas': return (
      <div className="pila g20">
        {TIPOS_COMIDA.map((c: TipoComida) => (
          <div key={c} className="ficha pila">
            <label className="fila" style={{ minHeight: 44, fontWeight: 700, fontSize: '1.15rem', cursor: 'pointer' }}><input type="checkbox" style={{ width: 24, height: 24, accentColor: 'var(--azul)' }} checked={u.comidas[c]} onChange={(ev) => n({ comidas: { ...u.comidas, [c]: ev.target.checked } })} />{NOMBRE_TIPO[c]}<img className="comida-pregunta" width="56" alt="" src={`${import.meta.env.BASE_URL}volumen/${{desayuno:'avena',comida:'ensalada',cena:'pescado'}[c]}.png`} /></label>
            {u.comidas[c] && <SelectorDias etiqueta="Días que sueles comer fuera" nombre={`${NOMBRE_TIPO[c]} fuera`} dias={u.fuera[c]} cambiar={(d) => n({ fuera: { ...u.fuera, [c]: d } })} />}
          </div>
        ))}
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
        </div>
      </div>
    )
    case 'modalidad': return (
      <Opciones etiqueta="Forma de cocinar" oculta valor={sinElegir(r, paso) ? null : u.modalidad} opciones={MODALIDADES} cambiar={(v) => n({ modalidad: v })} />
    )
  }
}

function Pesos({ r, e }: { r: Respuestas; e: Cambio<Respuestas['entreno']> }) {
  const { datos } = useFit()
  const inicial = (v: number | null | undefined, guardado: number | null | undefined) => { const x = v === undefined ? guardado : v; return x == null || x < 0 ? '' : String(x).replace('.', ',') }
  const [peso, setPeso] = useState(() => inicial(r.entreno.peso, datos.medidas.filter((m) => m.tipo === 'peso').at(-1)?.valor))
  const [objetivo, setObjetivo] = useState(() => inicial(r.entreno.pesoObjetivo, datos.ajustes.pesoObjetivo))
  const campo = (etiqueta: string, valor: string, cambiar: (v: string) => void) => (
    <Campo etiqueta={etiqueta}>{(p) => <span className="kilos"><input {...p} inputMode="decimal" autoComplete="off" maxLength={6} value={valor} onChange={(ev) => cambiar(ev.target.value)} /><span aria-hidden="true">kg</span></span>}</Campo>
  )
  return (
    <div className="pila g20">
      {campo('Peso actual, en kilos', peso, (v) => { setPeso(v); e({ peso: leerKilos(v) }) })}
      {campo('Peso objetivo, en kilos', objetivo, (v) => { setObjetivo(v); e({ pesoObjetivo: leerKilos(v) }) })}
      <p className="peq suave">Puedes dejarlos en blanco. Solo se ven en tu perfil.</p>
    </div>
  )
}

function Dias({ r, e }: { r: Respuestas; e: Cambio<Respuestas['entreno']> }) {
  const t = r.entreno
  const [concretos, setConcretos] = useState(t.dias.length > 0)
  // El número y los días van siempre a la par: al elegir uno se ajusta el otro.
  const poner = (dias: DiaSemana[]) => e({ dias, diasPorSemana: dias.length, sesionesComplicada: Math.min(dias.length, t.sesionesComplicada) })
  return (
    <div className="pila g20">
      <fieldset><legend className="solo-lector">Días por semana</legend>
        <div className="dias">{[1, 2, 3, 4, 5, 6, 7].map((n) => <label key={n}><input type="radio" name="dias-semana" aria-label={`${n} ${n === 1 ? 'día' : 'días'} por semana`} checked={t.diasPorSemana === n} onChange={() => { setConcretos(true); poner(proponerDias(n, t.dias).dias) }} />{n}</label>)}</div>
      </fieldset>
      {concretos && <details><summary>{t.dias.length ? mayuscula(listaDias(t.dias)) : 'Elegir los días'}</summary><SelectorDias etiqueta="Cambiar los días" dias={t.dias} cambiar={poner} /></details>}
    </div>
  )
}

const FOTO_PATRON: Partial<Record<Patron, string>> = { rodilla: 'sentadilla-goblet', bisagra: 'peso-muerto-mancuernas', 'empuje-horizontal': 'press-mancuernas-banco', 'empuje-vertical': 'press-hombro-mancuernas', 'traccion-horizontal': 'remo-mancuerna', 'traccion-vertical': 'jalon-pecho', tronco: 'plancha-frontal' }

/** Casillas con la foto del movimiento: se reconocen sin leer. */
function Fotos<T extends string>({ etiqueta, valores, opciones, cambiar }: { etiqueta: string; valores: readonly T[]; opciones: { id: T; nombre: string; foto: string }[]; cambiar: (v: T[]) => void }) {
  return (
    <fieldset className="campo"><legend style={{ marginBottom: 6 }}>{etiqueta}</legend>
      <div className="fotos">{opciones.map((o) => <label key={o.id}><input type="checkbox" checked={valores.includes(o.id)} onChange={(ev) => cambiar(ev.target.checked ? [...valores, o.id] : valores.filter((x) => x !== o.id))} /><img src={rutaFoto(o.foto, 2)} alt="" width={640} height={480} loading="lazy" /><span>{o.nombre}</span></label>)}</div>
    </fieldset>
  )
}

function Evitar({ r, e }: { r: Respuestas; e: Cambio<Respuestas['entreno']> }) {
  const x = r.entreno.evitar
  const poner = (c: Partial<typeof x>) => e({ evitar: { ...x, ...c } })
  const sugeridos = sugerirPatrones(x.texto).filter((p) => !x.patrones.includes(p))
  return (
    <div className="pila g20">
      <Fotos etiqueta="Tipos de movimiento" valores={x.patrones} opciones={PATRONES_EVITABLES.map((p) => ({ id: p, nombre: NOMBRE_PATRON[p], foto: FOTO_PATRON[p] ?? 'plancha-frontal' }))} cambiar={(patrones) => poner({ patrones })} />
      <details open={x.ejercicios.length > 0}><summary>Ejercicios concretos{x.ejercicios.length > 0 && ` (${x.ejercicios.length})`}</summary>
        <Fotos etiqueta="Marca los que no quieras" valores={x.ejercicios} opciones={EJERCICIOS.map((j) => ({ id: j.id, nombre: j.nombre, foto: j.id }))} cambiar={(ejercicios) => poner({ ejercicios })} />
      </details>
      <details open={!!x.texto}><summary>Añadir una aclaración</summary><Campo etiqueta="Aclaración (opcional)" ayuda="No escribas diagnósticos: basta con el movimiento que te incomoda.">{(p) => <textarea {...p} maxLength={300} value={x.texto} onChange={(ev) => poner({ texto: ev.target.value, textoRevisado: false })} />}</Campo></details>
      {x.texto.trim() && (
        <div className="nota ambar pila">
          <p>{sugeridos.length ? <>Por tu texto, quizá quieras evitar: <strong>{sugeridos.map((s) => NOMBRE_PATRON[s]).join(', ')}</strong>.</> : 'No convertimos el texto en cambios automáticos. Comprueba que lo que quieres evitar está marcado arriba.'}</p>
          {sugeridos.length > 0 && <Boton chico style={{ justifySelf: 'start' }} onClick={() => poner({ patrones: [...x.patrones, ...sugeridos] })}>Marcar como evitado</Boton>}
          <label className="fila" style={{ minHeight: 44, cursor: 'pointer' }}><input type="checkbox" style={{ width: 22, height: 22, flex: 'none' }} checked={x.textoRevisado} onChange={(ev) => poner({ textoRevisado: ev.target.checked })} />He revisado lo que está marcado</label>
        </div>
      )}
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
      <p className="peq suave">Comprueba siempre la etiqueta y las trazas de cada producto.</p>
    </div>
  )
}
