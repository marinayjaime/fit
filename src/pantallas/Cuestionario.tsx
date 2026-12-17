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
import { Boton, Campo, Chips, Icono, Medidor, Numeros, Opciones } from '../ui/base.tsx'
import { formularioVacio, sinElegir, sinValoresAntiguos, type FormularioFit } from '../ui/borrador.ts'
import { rutaFoto } from '../ui/figura.tsx'
import { mayuscula } from './comun.ts'

type Dibujo = 'bascula' | 'calendario' | 'reloj' | 'luna' | { volumen: string }
const PREGUNTAS: Record<Paso, { titulo: string; ayuda?: string; bloque: 'Entreno' | 'Menú'; dibujo?: Dibujo }> = {
  objetivo: { titulo: '¿Cuál es tu objetivo?', bloque: 'Entreno', dibujo: { volumen: 'medalla' } },
  peso: { titulo: '¿Cuánto pesas y a cuánto quieres llegar?', ayuda: 'Puedes dejarlo en blanco. Solo lo ves tú.', bloque: 'Entreno', dibujo: 'bascula' },
  dias: { titulo: '¿Cuántos días a la semana quieres entrenar?', bloque: 'Entreno', dibujo: 'calendario' },
  tiempo: { titulo: '¿Cuánto tiempo tienes?', bloque: 'Entreno', dibujo: 'reloj' },
  experiencia: { titulo: '¿Cuánto has entrenado hasta ahora?', bloque: 'Entreno', dibujo: { volumen: 'fuerza' } },
  evitar: { titulo: '¿Hay algún movimiento que quieras evitar?', ayuda: 'Si no, sigue sin marcar nada.', bloque: 'Entreno' },
  complicada: { titulo: '¿Y en una semana complicada?', ayuda: 'Las sesiones que sí podrías hacer.', bloque: 'Entreno', dibujo: 'luna' },
  comidas: { titulo: '¿Qué comidas planificamos?', bloque: 'Menú', dibujo: { volumen: 'ensalada' } },
  restricciones: { titulo: '¿Hay algo que no puedas comer?', ayuda: 'Alergias, intolerancias o alimentos que evitas.', bloque: 'Menú', dibujo: { volumen: 'tostada' } },
  cocina: { titulo: '¿Cuánto tiempo y dinero queréis dedicar a cocinar?', bloque: 'Menú', dibujo: { volumen: 'guiso' } },
  modalidad: { titulo: '¿Cómo preferís cocinar?', bloque: 'Menú', dibujo: { volumen: 'pasta' } },
}

/** Dibujos propios, con el mismo azul y el mismo volumen que el resto. */
function Ilustracion({ d }: { d: Dibujo }) {
  if (typeof d === 'object') return <img className="ilustracion" alt="" width="112" height="112" src={`${import.meta.env.BASE_URL}volumen/${d.volumen}.png`} />
  return (
    <svg className="ilustracion" viewBox="0 0 112 112" width="112" height="112" aria-hidden="true">
      <defs><linearGradient id="q-azul" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#6fa8ff" /><stop offset="1" stopColor="#1247b8" /></linearGradient><linearGradient id="q-claro" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" /><stop offset="1" stopColor="#dbe7fb" /></linearGradient></defs>
      {d === 'bascula' && <><rect x="14" y="18" width="84" height="80" rx="22" fill="url(#q-azul)" /><path d="M30 52a26 26 0 0 1 52 0c0 4-3 6-6 6H36c-3 0-6-2-6-6Z" fill="url(#q-claro)" /><path d="m56 54 11-17" stroke="#ef6a3c" strokeWidth="5" strokeLinecap="round" /><path d="M38 78h36" stroke="#ffffff80" strokeWidth="6" strokeLinecap="round" /></>}
      {d === 'calendario' && <><rect x="14" y="20" width="84" height="78" rx="20" fill="url(#q-claro)" /><path d="M14 46v-6a20 20 0 0 1 20-20h44a20 20 0 0 1 20 20v6Z" fill="url(#q-azul)" /><path d="M36 13v15M76 13v15" stroke="#123887" strokeWidth="7" strokeLinecap="round" />{[33, 56, 79].map((x) => <circle key={x} cx={x} cy="62" r="6.500" fill={x === 56 ? '#b5c8ea' : '#2b68e0'} />)}{[33, 56, 79].map((x) => <circle key={x} cx={x} cy="82" r="6.500" fill={x === 56 ? '#ef6a3c' : '#b5c8ea'} />)}</>}
      {d === 'reloj' && <><rect x="48" y="7" width="16" height="14" rx="5" fill="#123887" /><circle cx="56" cy="61" r="42" fill="url(#q-azul)" /><circle cx="56" cy="61" r="31" fill="url(#q-claro)" /><path d="M56 61V42M56 61l13 9" stroke="#123887" strokeWidth="6" strokeLinecap="round" /><circle cx="56" cy="61" r="5" fill="#ef6a3c" /></>}
      {d === 'luna' && <><path d="M70 14a44 44 0 1 0 28 60A37 37 0 0 1 70 14Z" fill="url(#q-azul)" /><circle cx="84" cy="34" r="5" fill="#ffb84d" /><circle cx="98" cy="52" r="3.500" fill="#ffb84d" /></>}
    </svg>
  )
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
  const [atras, setAtras] = useState(false)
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
    setAtras(a < i); setI(a); setErrores([])
    window.scrollTo(0, 0)
    window.setTimeout(() => cab.current?.focus({ preventScroll: true }))
    void guardar(PASOS[a]!)
  }
  const p = PREGUNTAS[paso]
  const ultima = i === PASOS.length - 1
  const salir = async () => { if (await guardar(paso)) { almacen.avisar('Guardado. Puedes seguir cuando quieras.'); void ir(datos.confirmadas ? '/ajustes' : '/') } }
  return (
    <div className={`cuestionario ${p.bloque === 'Menú' ? 'de-menu' : ''}`}>
      <header className="cab-pregunta">
        {i > 0 ? <button type="button" className="redondo" aria-label="Anterior" onClick={() => void mover(i - 1)}><Icono n="izq" /></button> : <span />}
        <p>Pregunta {i + 1} de {PASOS.length}</p>
        <button type="button" className="salir" aria-label="Guardar y salir" onClick={() => void salir()}>Salir</button>
        <div className="recorrido" aria-hidden="true"><i style={{ width: `${((i + 1) / PASOS.length) * 100}%` }} /></div>
      </header>
      <main className="preguntas">
        <div key={paso} className={`pregunta${atras ? ' atras' : ''}`}>
          {p.dibujo && <Ilustracion d={p.dibujo} />}
          <div className="enunciado"><h1 ref={cab} tabIndex={-1}>{p.titulo}</h1>{p.ayuda && <p>{p.ayuda}</p>}</div>
          <Pregunta paso={paso} r={r} e={e} n={n} />
        </div>
      </main>
      <div className="pie-pregunta">
        {errores.length > 0 && <div className="nota roja" role="alert">{errores.map((x) => <p key={x}>{x}</p>)}</div>}
        <Boton primario ancho disabled={guardando && ultima} onClick={() => void mover(i + 1)}>{ultima ? 'Ver mi propuesta' : 'Siguiente'}</Boton>
      </div>
    </div>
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

type Cambio<T> = (x: Partial<T>) => void
function Pregunta({ paso, r, e, n }: { paso: Paso; r: Respuestas; e: Cambio<Respuestas['entreno']>; n: Cambio<Respuestas['nutricion']> }) {
  const t = r.entreno
  const u = r.nutricion
  switch (paso) {
    case 'objetivo': return (
      <div className="pila g20">
        <Opciones etiqueta="Objetivo principal" oculta valor={sinElegir(r, paso) ? null : t.objetivo} opciones={OBJETIVOS} cambiar={(v) => e({ objetivo: v, ...(t.objetivo2 === v ? { objetivo2: null } : {}) })} />
        {!sinElegir(r, paso) && <Campo etiqueta="Segundo objetivo (opcional)">{(p) => (
          <select {...p} value={t.objetivo2 ?? ''} onChange={(ev) => e({ objetivo2: (ev.target.value || null) as Objetivo | null })}>
            <option value="">{t.objetivo2 ? 'Quitar' : 'Seleccionar'}</option>{OBJETIVOS.filter((o) => o.id !== t.objetivo).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>)}</Campo>}
      </div>
    )
    case 'peso': return <Pesos r={r} e={e} />
    case 'dias': return <Dias r={r} e={e} />
    case 'tiempo': return (
      <div className="pila g20">
        <Medidor etiqueta="Día normal" unidad="min" valor={t.minutos} inicio={60} min={15} max={120} paso={5} cambiar={(v) => e({ minutos: v, minutosPrisa: Math.min(v, t.minutosPrisa) })} />
        <Medidor etiqueta="Día con prisa" unidad="min" valor={t.minutosPrisa} inicio={Math.min(30, t.minutos || 30)} min={10} max={t.minutos || 120} paso={5} cambiar={(v) => e({ minutosPrisa: v })} />
      </div>
    )
    case 'experiencia': return <Opciones etiqueta="Experiencia" oculta valor={sinElegir(r, paso) ? null : t.experiencia} opciones={EXPERIENCIAS} cambiar={(v) => e({ experiencia: v })} />
    case 'evitar': return <Evitar r={r} e={e} />
    case 'complicada': return <Numeros etiqueta="Sesiones en una semana complicada" valor={t.sesionesComplicada} cambiar={(v) => e({ sesionesComplicada: v })}
      opciones={Array.from({ length: t.diasPorSemana + 1 }, (_, k) => k ? { n: k, voz: `${k} ${k === 1 ? 'sesión' : 'sesiones'}` } : { n: 0, voz: 'Ninguna, descanso', texto: 'Ninguna' })} />
    case 'comidas': return (
      <div className="pila g20">
        {TIPOS_COMIDA.map((c: TipoComida) => (
          <div key={c} className="comida-elegir">
            <label><img alt="" width="64" height="64" src={`${import.meta.env.BASE_URL}volumen/${{ desayuno: 'avena', comida: 'ensalada', cena: 'pescado' }[c]}.png`} /><strong>{NOMBRE_TIPO[c]}</strong><input type="checkbox" checked={u.comidas[c]} onChange={(ev) => n({ comidas: { ...u.comidas, [c]: ev.target.checked } })} /></label>
            {u.comidas[c] && <details open={u.fuera[c].length > 0}><summary>¿Comes fuera algún día?</summary><SelectorDias etiqueta="Días que comes fuera" nombre={`${NOMBRE_TIPO[c]} fuera`} dias={u.fuera[c]} cambiar={(d) => n({ fuera: { ...u.fuera, [c]: d } })} /></details>}
          </div>
        ))}
      </div>
    )
    case 'restricciones': return <Restricciones r={r} n={n} />
    case 'cocina': return (
      <div className="pila g28">
        <Medidor etiqueta="Tiempo máximo por receta" unidad="min" valor={u.minutosCocina} inicio={30} paso={5} min={10} max={90} cambiar={(v) => n({ minutosCocina: v })} />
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
    <Campo etiqueta={etiqueta}>{(p) => <span className="kilos"><input {...p} aria-label={`${etiqueta}, en kilos`} placeholder="0" inputMode="decimal" autoComplete="off" maxLength={6} value={valor} onChange={(ev) => cambiar(ev.target.value)} /><span aria-hidden="true">kg</span></span>}</Campo>
  )
  return (
    <div className="pesos">
      {campo('Peso actual', peso, (v) => { setPeso(v); e({ peso: leerKilos(v) }) })}
      {campo('Peso objetivo', objetivo, (v) => { setObjetivo(v); e({ pesoObjetivo: leerKilos(v) }) })}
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
      <Numeros etiqueta="Días por semana" valor={t.diasPorSemana} opciones={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ n, voz: `${n} ${n === 1 ? 'día' : 'días'} por semana` }))} cambiar={(n) => { setConcretos(true); poner(proponerDias(n, t.dias).dias) }} />
      {concretos && <details className="suave-caja"><summary>{t.dias.length ? mayuscula(listaDias(t.dias)) : 'Elegir los días'}</summary><SelectorDias etiqueta="Cambiar los días" dias={t.dias} cambiar={poner} /></details>}
    </div>
  )
}

const FOTO_PATRON: Partial<Record<Patron, string>> = { rodilla: 'sentadilla-goblet', bisagra: 'peso-muerto-mancuernas', 'empuje-horizontal': 'press-mancuernas-banco', 'empuje-vertical': 'press-hombro-mancuernas', 'traccion-horizontal': 'remo-mancuerna', 'traccion-vertical': 'jalon-pecho', tronco: 'plancha-frontal' }

/** Casillas con la foto del movimiento: se reconocen sin leer. */
function Fotos<T extends string>({ etiqueta, valores, opciones, cambiar }: { etiqueta: string; valores: readonly T[]; opciones: { id: T; nombre: string; foto: string }[]; cambiar: (v: T[]) => void }) {
  return (
    <fieldset className="campo"><legend className="solo-lector">{etiqueta}</legend>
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
      <details className="suave-caja" open={x.ejercicios.length > 0}><summary>Ejercicios concretos{x.ejercicios.length > 0 && ` (${x.ejercicios.length})`}</summary>
        <Fotos etiqueta="Marca los que no quieras" valores={x.ejercicios} opciones={EJERCICIOS.map((j) => ({ id: j.id, nombre: j.nombre, foto: j.id }))} cambiar={(ejercicios) => poner({ ejercicios })} />
      </details>
      <details className="suave-caja" open={!!x.texto}><summary>Añadir una aclaración</summary><Campo etiqueta="Aclaración (opcional)" ayuda="No escribas diagnósticos: basta con el movimiento que te incomoda.">{(p) => <textarea {...p} maxLength={300} value={x.texto} onChange={(ev) => poner({ texto: ev.target.value, textoRevisado: false })} />}</Campo></details>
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
