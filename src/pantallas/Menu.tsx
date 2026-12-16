import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { TENTEMPIES } from '../contenido/tentempies.ts'
import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import { Plato } from '../ui/plato.tsx'
import { LETRA_DIA, diasDeSemana, festivo, formatear, lunesDe, sumarDias } from '../dominio/fechas.ts'
import * as M from '../dominio/menu.ts'
import type { Receta, TipoComida } from '../dominio/tipos.ts'
import { formatearCantidad } from '../dominio/compra.ts'
import { Boton, Campo, Contador, Hoja, Icono, NavSemana, Segmento, Vacio } from '../ui/base.tsx'
import { Cabecera, useConexion } from '../ui/marco.tsx'
import { FilaEnlace } from '../ui/fila.tsx'
import { compraDe, mayuscula, semanaTexto } from './comun.ts'

export function PantallaMenu() {
  const { datos, yo, almacen } = useFit()
  const [q, setQ] = useSearchParams()
  const f = hoy()
  const inicial = lunesDe(f < datos.hogar.inicio ? datos.hogar.inicio : f)
  const semana = lunesDe(q.get('semana') ?? inicial)
  const ir = (s: string) => setQ({ semana: s }, { replace: true })
  const [duplicar, setDuplicar] = useState(false)
  const [todas, setTodas] = useState(false)
  const conexion = useConexion()
  const m = datos.menu
  const fin = sumarDias(semana, 6)
  const elegido = q.get('dia') ?? f
  const d = diasDeSemana(semana).includes(elegido) ? elegido : semana
  // La comida que se está cambiando va en la dirección: así se puede abrir desde Hoy y desde la receta.
  const cambiando = TIPOS_COMIDA.find((t) => t === q.get('comida'))
  const abrir = (tipo: TipoComida | null) => setQ({ semana, dia: d, ...(tipo ? { comida: tipo } : {}) }, { replace: true })
  const deSemana = m.comidas.filter((c) => c.fecha >= semana && c.fecha <= fin && m.asignaciones.some((a) => a.comida === c.id))
  const visibles = TIPOS_COMIDA.filter((t) => todas || deSemana.some((c) => c.tipo === t))
  const conf = M.conflictos(m, COCINA).filter((c) => deSemana.some((x) => x.id === c.comida))
  const pendientes = deSemana.filter(c => c.fecha !== d && m.asignaciones.some(a => a.comida === c.id && a.estado === 'por-verificar'))
  const mias = new Set(m.asignaciones.filter((a) => a.para === yo.id).map((a) => a.id))
  const preps = m.preparaciones.filter((p) => p.fecha >= semana && p.fecha <= fin).sort((a, b) => a.fecha.localeCompare(b.fecha) || TIPOS_COMIDA.indexOf(a.tipo) - TIPOS_COMIDA.indexOf(b.tipo))
  const lotes = preps.filter((p) => m.asignaciones.some((a) => a.preparacion === p.id && m.comidas.find((c) => c.id === a.comida)?.fecha !== p.fecha) || p.raciones !== M.consumo(m, p.id))
  return (
    <>
      <Cabecera titulo="Menú" color="menu" />
      <main className="contenido cocina-dia" style={{ ['--carton' as string]: 'var(--c-menu)' }}>
        {datos.propuesta && <div className="nota verde pila"><p><strong>Falta guardar tu menú.</strong> Hasta entonces, la compra no cambia.</p><Link className="boton chico" style={{ justifySelf: 'start' }} to="/menu/propuesta">Ver el menú propuesto</Link></div>}
        <NavSemana texto={semanaTexto(semana)} antes={() => ir(sumarDias(semana, -7))} despues={() => ir(sumarDias(semana, 7))} />
        {!conexion && <p className="nota ambar">Para cambiar el menú hace falta conexión.</p>}
        {conf.filter((c) => c.tipo !== 'revisar' || mias.has(c.asignacion ?? '')).length > 0 && <div className="nota roja"><p className="etq">Hay algo que ajustar</p><ul>{[...new Set(conf.filter((c) => c.tipo !== 'revisar' || mias.has(c.asignacion ?? '')).map((c) => { const x = m.comidas.find((y) => y.id === c.comida)!; return `${mayuscula(formatear(x.fecha, 'medio'))}, ${NOMBRE_TIPO[x.tipo].toLowerCase()}: ${c.texto}` }))].map((t) => <li key={t}>{t}</li>)}</ul></div>}
        {deSemana.length === 0 ? !datos.propuesta && (
          <Vacio titulo="Semana sin menú"><p>Te lo preparamos con vuestras respuestas, o copia otra semana.</p><div className="pila g6"><Link className="boton primario" to={`/menu/propuesta?semana=${semana}`}>Hacer el menú de esta semana</Link><Boton onClick={() => setDuplicar(true)}>Copiar otra semana</Boton></div></Vacio>
        ) : <>
          <div className="dias-menu" role="group" aria-label="Día del menú">
            {diasDeSemana(semana).map((dia,k) => <button key={dia} type="button" aria-label={formatear(dia,'largo')} aria-pressed={dia === d} aria-current={dia === f ? 'date' : undefined} onClick={() => setQ({ semana, dia }, { replace: true })}>
              {LETRA_DIA[k]}<b>{Number(dia.slice(-2))}</b>
            </button>)}
          </div>
          {pendientes.length > 0 && <p className="nota ambar">Por verificar · {[...new Set(pendientes.map(c => formatear(c.fecha, 'medio')))].join(', ')}</p>}
          <section key={d} className="dia-menu" aria-label={formatear(d, 'largo')}>
            {festivo(d) && <span className="etiqueta">{festivo(d)}</span>}
            {visibles.map((t) => <FilaComida key={t} fecha={d} tipo={t} abrir={() => abrir(t)} />)}
          </section>
        </>}
        {deSemana.length > 0 && visibles.length < 3 && <Boton onClick={() => setTodas(true)}>Añadir {TIPOS_COMIDA.filter((t) => !visibles.includes(t)).map((t) => `${NOMBRE_TIPO[t].toLowerCase()}s`).join(' y ')}</Boton>}
        {deSemana.length > 0 && <FilaEnlace a={`/compra?semana=${semana}`} icono="compra" titulo="Ver lista de la compra" sub={compraDe(datos, semana).texto} />}
        <FilaEnlace a="/recetas" icono="estrella" titulo="Todas las recetas" sub="Busca y guarda favoritas" />
        <details className="ficha"><summary>Organizar la semana</summary><div className="pila">
        {lotes.length > 0 && (
          <section className="pila" aria-labelledby="lotes"><h2 id="lotes">Se cocina de más</h2>
            {lotes.map((p) => {
              const r = COCINA.recetas[p.receta]!
              const sola = !m.asignaciones.some((a) => a.preparacion === p.id)
              const comida = M.idComida(datos.hogar.id, p.fecha, p.tipo)
              const para = m.asignaciones.filter((a) => a.preparacion === p.id).map((a) => ({ a, c: m.comidas.find((c) => c.id === a.comida)! })).filter((x) => x.c.fecha !== p.fecha)
              return <div key={p.id} className="ficha pila"><div><h3>{r.nombre}</h3><p className="peq suave">Se prepara el {formatear(p.fecha, 'largo')}.{para.length > 0 && ` Para otros días: ${[...new Set(para.map((x) => formatear(x.c.fecha, 'medio')))].join(', ')}.`}{r.diasConserva > 0 && ` Aguanta ${r.diasConserva} ${r.diasConserva === 1 ? 'día' : 'días'} en la nevera.`}</p></div>
                <div className="fila entre envuelve"><span>Raciones que se cocinan<br /><span className="peq suave">Asignadas: {M.num(M.consumo(m, p.id))}</span></span><Contador etiqueta={`Raciones totales de ${r.nombre}`} valor={p.raciones} min={0.5} max={20} paso={0.5} cambiar={(n) => void almacen.aplicarMenu(M.cambiarTotalCocinado(m, p.id, n), 'Raciones actualizadas.')} /></div>
                {sola && <><p className="nota ambar">Nadie tiene asignado este plato, pero sigue en la compra.</p><div className="fila envuelve">{m.comidas.some((c) => c.id === comida) && <Boton chico onClick={() => void almacen.aplicarMenu(M.revisarMias(M.usarSobras(m, comida, yo.id, p.id), yo.id, datos.confirmadas!.nutricion.restricciones, COCINA, m), 'Ración añadida.')}>Me apunto</Boton>}<Boton chico onClick={() => void almacen.aplicarMenu(M.quitarLote(m, p.id), 'Plato quitado del menú y de la compra.')}>Quitar plato</Boton></div></>}</div>
            })}
          </section>
        )}
        {deSemana.length > 0 && <div className="pila g6"><Boton onClick={() => setDuplicar(true)}>Copiar una semana</Boton><Link className="boton" to={`/menu/propuesta?semana=${semana}`}>Rehacer el menú de esta semana</Link></div>}
        <details className="ficha"><summary>Ideas de tentempié</summary><p className="peq suave">Opcionales, para una persona. No entran en la compra automática.</p><ul className="pila">{TENTEMPIES.map((t) => <li key={t.id}><strong>{t.nombre}</strong><br /><span className="peq suave">{t.ingredientes.map((l) => { const i = COCINA.ingredientes[l.ingrediente]!; return `${i.nombre} (${formatearCantidad(l.cantidad, i.unidad)})` }).join(', ')}</span></li>)}</ul></details>
        <p className="peq suave">Base mediterránea: verdura, fruta, pescado y huevo, sin legumbres ni judías verdes. Las cantidades son de cocina, no una pauta individual.</p>
      </div></details>
      </main>
      {cambiando && <HojaComida key={`${d}${cambiando}`} fecha={d} tipo={cambiando} cerrar={() => abrir(null)} />}
      {duplicar && <Duplicar semana={semana} cerrar={() => setDuplicar(false)} />}
    </>
  )
}

const ESTADO: Record<M.EstadoAsignacion, [string, string] | null> = { confirmada: null, provisional: ['Provisional', ''], 'por-verificar': ['Por verificar', 'ambar'], revisar: ['Por revisar', 'roja'] }
const EtiquetaAsignacion = ({ a }: { a: M.Asignacion }) => (ESTADO[a.estado] ? <span className={`etiqueta ${ESTADO[a.estado]![1]}`}>{ESTADO[a.estado]![0]}</span> : null)

function FilaComida({ fecha, tipo, abrir }: { fecha: string; tipo: TipoComida; abrir: () => void }) {
  const { datos, yo } = useFit()
  const m = datos.menu
  const c = m.comidas.find((x) => x.fecha === fecha && x.tipo === tipo)
  const as = c ? datos.miembros.flatMap((p) => { const a = m.asignaciones.find((x) => x.comida === c.id && x.para === p.id); return a ? [{ p, a }] : [] }) : []
  const grupos = new Map<string, { texto: string; quienes: string[]; a: M.Asignacion[]; sobras: boolean }>()
  for (const { p, a } of as) {
    const prep = m.preparaciones.find((x) => x.id === a.preparacion)
    const texto = a.come === 'fuera' ? 'Come fuera' : prep ? COCINA.recetas[prep.receta]?.nombre ?? 'Receta retirada' : 'Sin plato'
    const g = grupos.get(texto) ?? { texto, quienes: [], a: [], sobras: !!prep && prep.fecha !== fecha }
    g.quienes.push(`${p.nombre}${a.come === 'casa' && a.raciones !== 1 ? ` ×${M.num(a.raciones)}` : ''}`); g.a.push(a)
    grupos.set(texto, g)
  }
  return (
    <article className="plato-dia" aria-label={NOMBRE_TIPO[tipo]}>
      <div className="fila entre"><h3 className="rotulo">{NOMBRE_TIPO[tipo]}</h3><Boton chico texto aria-label={`${grupos.size ? 'Cambiar' : 'Añadir'} ${NOMBRE_TIPO[tipo].toLowerCase()}`} onClick={abrir}>{grupos.size ? 'Cambiar' : 'Añadir'}</Boton></div>
      <div className="que">{[...grupos.values()].map((g) => {
        const receta = m.preparaciones.find((p) => p.id === g.a[0]?.preparacion)?.receta
        const minutos = receta && COCINA.recetas[receta]?.minutosTotales
        const a = g.a.find((x) => x.para === yo.id) ?? g.a[0]!
        const cuerpo = <>
          {receta && <Plato id={receta}/>}
          <span><b>{g.texto}</b><br /><span className="peq suave">{g.quienes.join(' y ')}{g.sobras ? ', de lo ya cocinado' : minutos ? ` · ${minutos} min` : ''}</span> {g.a.filter((a, i, xs) => xs.findIndex((y) => y.estado === a.estado) === i).map((a) => <EtiquetaAsignacion key={a.id} a={a} />)}</span>
        </>
        // Tocar un plato abre siempre su receta; para cambiarlo está el botón.
        return receta && COCINA.recetas[receta] ? <Link className="racion" key={g.texto} to={`/receta/${receta}?asignacion=${a.id}`}>{cuerpo}<Icono n="der" t={18} /></Link> : <div className="racion" key={g.texto}>{cuerpo}</div>
      })}</div>
    </article>
  )
}

function HojaComida({ fecha, tipo, cerrar }: { fecha: string; tipo: TipoComida; cerrar: () => void }) {
  const { datos, yo, almacen } = useFit()
  const [elegir, setElegir] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const id = M.idComida(datos.hogar.id, fecha, tipo)
  const m: M.Menu = datos.menu.comidas.some((c) => c.id === id) ? datos.menu : { ...datos.menu, comidas: [...datos.menu.comidas, { id, fecha, tipo, manual: true, nota: '', rev: null }] }
  const restr = datos.confirmadas!.nutricion.restricciones
  const evita = (quien: string): string[] => (quien === yo.id ? M.ingredientesEvitados(restr, COCINA.ingredientes) : datos.cocina.find((c) => c.usuario === quien)?.evitar ?? [])
  const aplicar = async (nuevo: M.Menu, ok: string) => { setOcupado(true); const r = await almacen.aplicarMenu(M.revisarMias(nuevo, yo.id, restr, COCINA, datos.menu), ok); setOcupado(false); return r }
  const titulo = `${NOMBRE_TIPO[tipo]}, ${formatear(fecha, 'medio')}`
  const lotes = m.preparaciones.filter((p) => { const r = COCINA.recetas[p.receta]; return r && p.fecha < fecha && p.fecha >= sumarDias(fecha, -r.diasConserva) && r.tipos.includes(tipo) })
  const fuera = datos.miembros.filter((p) => m.asignaciones.some((a) => a.comida === id && a.para === p.id && a.come === 'fuera'))
  if (elegir) return <ElegirReceta tipo={tipo} fuera={fuera.map((p) => p.id)} cerrar={() => setElegir(false)} elegir={(receta, para) => void aplicar(M.cambiarReceta(m, datos.hogar.id, id, receta, para), 'Receta cambiada.').then((ok) => { if (ok) setElegir(false) })} />
  return (
    <Hoja titulo={titulo} abierta cerrar={cerrar}>
      <Boton primario ancho onClick={() => setElegir(true)}>Elegir otra receta</Boton>
      {datos.miembros.map((p) => {
        const a = m.asignaciones.find((x) => x.comida === id && x.para === p.id)
        const r = a && M.recetaDe(m, a, COCINA)
        const prep = a && m.preparaciones.find((x) => x.id === a.preparacion)
        const mia = p.id === yo.id
        const rev = mia && r ? M.revisarReceta(r, a.sustituciones, restr, COCINA.ingredientes) : null
        const nombres = (ids: string[]) => ids.map((x) => COCINA.ingredientes[x]!.nombre).join(', ')
        return (
          <section key={p.id} className="ficha pila" aria-label={p.nombre}>
            <div className="fila entre"><h3>{p.nombre}</h3>{a && <EtiquetaAsignacion a={a} />}</div>
            <Segmento etiqueta={`¿Dónde come ${p.nombre}?`} valor={!a ? 'nada' : a.come} opciones={[{ id: 'casa', nombre: 'En casa' }, { id: 'fuera', nombre: 'Fuera' }, ...(!a ? [{ id: 'nada' as const, nombre: 'Sin planificar' }] : [])]} cambiar={(v) => { if (v !== 'nada' && !ocupado) void aplicar(M.cambiarFuera(m, id, p.id, v === 'fuera'), v === 'fuera' ? 'Comida marcada fuera. No entra en la compra.' : 'Ración añadida.') }} />
            {a?.come === 'casa' && (r ? (
              <>
                <div><Link to={`/receta/${r.id}?asignacion=${a.id}`}><strong>{r.nombre}</strong></Link>{prep!.fecha !== fecha && <p className="peq suave">De lo cocinado el {formatear(prep!.fecha, 'largo')}.</p>}</div>
                <div className="fila entre envuelve"><span>Raciones</span><Contador etiqueta={`Raciones de ${p.nombre}`} valor={a.raciones} min={0.5} max={6} paso={0.5} cambiar={(n) => void aplicar(M.cambiarRaciones(m, a.id, n), 'Raciones actualizadas.')} /></div>
                {[...new Set(r.sustituciones.map((s) => s.de))].map((de) => <Campo key={de} etiqueta={`${mayuscula(COCINA.ingredientes[de]!.nombre)}, para ${p.nombre}`}>{(c) => (
                  <select {...c} value={a.sustituciones.find((s) => s.de === de)?.a ?? ''} onChange={(e) => void aplicar(M.cambiarSustitucion(m, a.id, de, e.target.value || null), 'Ingrediente actualizado en la compra.')}>
                    <option value="">Sin cambiar</option>
                    {r.sustituciones.filter((s) => s.de === de).map((s) => { const no = evita(p.id).includes(s.a); return <option key={s.a} value={s.a} disabled={no}>Cambiar por {COCINA.ingredientes[s.a]!.nombre}{no && ' (a evitar)'}</option> })}
                  </select>)}</Campo>)}
                {rev && rev.conflictos.length > 0 && <p className="nota roja">Lleva algo que evitas: {nombres(rev.conflictos)}. Elige una sustitución u otra receta. Este aviso solo sale en tu perfil.</p>}
                {rev && rev.verificar.length > 0 && <p className="nota ambar">Mira la etiqueta y las trazas de: {nombres(rev.verificar)}. Este aviso solo sale en tu perfil.</p>}
                {mia && a.estado !== 'confirmada' && !rev?.conflictos.length && <Boton onClick={() => void aplicarEstado(a)}>{a.estado === 'por-verificar' ? 'He comprobado las etiquetas' : 'Me va bien este plato'}</Boton>}
                {!mia && a.estado !== 'confirmada' && <p className="peq suave">{p.nombre} tiene que confirmarlo desde su perfil.</p>}
              </>
            ) : <p className="nota ambar">Falta elegir plato.</p>)}
            {a?.come === 'casa' && lotes.filter((l) => l.id !== a.preparacion).length > 0 && <details><summary>Usar algo ya cocinado</summary><div className="pila g6">{lotes.filter((l) => l.id !== a.preparacion).map((l) => <Boton key={l.id} chico onClick={() => void aplicar(M.usarSobras(m, id, p.id, l.id), 'Ración enlazada a ese lote.')}>{COCINA.recetas[l.receta]!.nombre} del {formatear(l.fecha, 'medio')}</Boton>)}</div></details>}
          </section>
        )
      })}
    </Hoja>
  )
  async function aplicarEstado(a: M.Asignacion) {
    setOcupado(true)
    await almacen.aplicarMenu({ ...m, asignaciones: m.asignaciones.map((x) => (x.id === a.id ? { ...x, estado: 'confirmada' } : x)) }, 'Plato confirmado.')
    setOcupado(false)
  }
}

function ElegirReceta({ tipo, fuera, cerrar, elegir }: { tipo: TipoComida; fuera: string[]; cerrar: () => void; elegir: (receta: string, para: string[]) => void }) {
  const { datos, yo } = useFit()
  const otra = datos.miembros.find((p) => p.id !== yo.id)
  const [para, setPara] = useState<'yo' | 'ambos'>(otra && fuera.length < 2 ? 'ambos' : 'yo')
  const [texto, setTexto] = useState('')
  const [fav, setFav] = useState(false)
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const restr = datos.confirmadas!.nutricion.restricciones
  const deOtra = datos.cocina.find((c) => c.usuario === otra?.id)?.evitar ?? []
  // Lo mío se adapta solo con una sustitución del recetario; lo que evita la otra persona solo se señala.
  const juicio = (r: Receta): 'bien' | 'sustitucion' | 'mal' => {
    if (para === 'ambos' && r.ingredientes.some((l) => deOtra.includes(l.ingrediente))) return 'mal'
    const c = M.resolverConSustituciones(r, restr, COCINA.ingredientes)
    return !c ? 'mal' : c.length ? 'sustitucion' : 'bien'
  }
  const xs = Object.values(COCINA.recetas).filter((r) => r.tipos.includes(tipo) && (!fav || datos.favoritas.includes(r.id)) && norm(r.nombre).includes(norm(texto))).map((r) => { const j = juicio(r); return { r, j, malo: j === 'mal' } }).sort((a, b) => Number(a.malo) - Number(b.malo) || Number(datos.favoritas.includes(b.r.id)) - Number(datos.favoritas.includes(a.r.id)) || a.r.nombre.localeCompare(b.r.nombre, 'es'))
  return (
    <Hoja titulo="Elegir receta" abierta cerrar={cerrar}>
      {otra && <Segmento etiqueta="¿Para quién?" valor={para} cambiar={setPara} opciones={[...(fuera.length < 2 ? [{ id: 'ambos' as const, nombre: 'Los dos' }] : []), { id: 'yo', nombre: 'Solo para mí' }]} />}
      {para === 'ambos' && fuera.length > 0 && <p className="nota">{fuera[0] === yo.id ? 'Tú comes' : `${otra!.nombre} come`} fuera: sigue así y su ración no entra en la compra.</p>}
      {para === 'yo' && fuera.includes(yo.id) && <p className="nota">Tenías esta comida fuera. Si eliges receta, pasas a comer en casa.</p>}
      <Campo etiqueta="Buscar">{(p) => <input {...p} type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />}</Campo>
      <label className="chip" style={{ justifySelf: 'start' }}><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />Solo favoritas</label>
      <div>{xs.map(({ r, j }) => <button key={r.id} type="button" className="enlace-fila" onClick={() => elegir(r.id, para === 'ambos' ? datos.miembros.map((p) => p.id) : [yo.id])}><span>{r.nombre}<br /><span className="peq suave" style={{ fontWeight: 400 }}>{r.minutosActivos} min activos, coste {['bajo', 'medio', 'alto'][r.coste - 1]}</span></span>{j === 'mal' && <span className="etiqueta roja">Lleva algo a evitar</span>}{j === 'sustitucion' && <span className="etiqueta ambar">Con sustitución</span>}</button>)}{!xs.length && <p>No hay recetas con ese filtro.</p>}</div>
      <Boton onClick={cerrar}>Volver</Boton>
    </Hoja>
  )
}

function Duplicar({ semana, cerrar }: { semana: string; cerrar: () => void }) {
  const { datos, almacen } = useFit()
  const con = [...new Set(datos.menu.comidas.map((c) => lunesDe(c.fecha)))].sort()
  const vacia = !con.includes(semana)
  const ultima = con.at(-1) ?? semana
  const [origen, setOrigen] = useState(vacia ? ultima : semana)
  const destino = vacia ? semana : sumarDias(ultima, 7)
  return (
    <Hoja titulo="Copiar semana" abierta cerrar={cerrar}>
      {con.length === 0 ? <p>Aún no hay ninguna semana con menú para copiar.</p> : <>
        <Campo etiqueta="Semana que se copia">{(p) => <select {...p} value={origen} onChange={(e) => setOrigen(e.target.value)}>{con.map((s) => <option key={s} value={s}>{semanaTexto(s)}</option>)}</select>}</Campo>
        <p>Se copia a la semana del <strong>{semanaTexto(destino)}</strong>, que está vacía, con las mismas raciones y lotes. Después podréis editarla.</p>
        <Boton primario ancho onClick={() => void almacen.aplicarMenu(M.duplicarSemana(datos.menu, datos.hogar.id, origen, destino), 'Semana copiada.').then((ok) => { if (ok) cerrar() })}>Copiar semana</Boton></>}
    </Hoja>
  )
}
