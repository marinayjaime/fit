import { CreditoFoto, Plato, tieneFoto } from '../ui/plato.tsx'
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'
import { COCINA } from '../contenido/cocina.ts'
import { NOMBRE_ALERGENO } from '../contenido/ingredientes.ts'
import { useFit } from '../datos/sesion.tsx'
import { formatearCantidad } from '../dominio/compra.ts'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import * as M from '../dominio/menu.ts'
import { formatear, lunesDe } from '../dominio/fechas.ts'
import type { TipoComida } from '../dominio/tipos.ts'
import { Boton, Campo, Contador, Icono, Segmento, Vacio } from '../ui/base.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { conCambios, mayuscula, textoCambios } from './comun.ts'

const COSTE = ['Coste bajo', 'Coste medio', 'Coste alto']
export const ETIQUETA = { vegetariana: 'Vegetariana', vegana: 'Vegana', pescado: 'Pescado', carne: 'Carne', rapida: 'Rápida', festiva: 'Festiva' } as const
export const horas = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`)

export function Recetas() {
  const { datos } = useFit()
  const [tipo, setTipo] = useState<TipoComida | ''>('')
  const [fav, setFav] = useState(false)
  const [ampliado, setAmpliado] = useState(false)
  const [texto, setTexto] = useState('')
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const xs = Object.values(COCINA.recetas).filter((r) => !r.retirada && (!tipo || r.tipos.includes(tipo)) && (!fav || datos.favoritas.includes(r.id)) && norm(`${r.nombre} ${r.ingredientes.map((l) => COCINA.ingredientes[l.ingrediente]!.nombre).join(' ')}`).includes(norm(texto))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return (
    <>
      <Cabecera titulo="Recetas" color="menu" volver="/menu" />
      <main className="contenido" style={{ ['--carton' as string]: 'var(--c-menu)' }}>
        <Campo etiqueta="Buscar por nombre o ingrediente">{(p) => <input {...p} type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />}</Campo>
        <div className="fila envuelve"><div className="crece"><Campo etiqueta="Comida">{(p) => <select {...p} value={tipo} onChange={(e) => setTipo(e.target.value as TipoComida | '')}><option value="">Todas</option>{TIPOS_COMIDA.map((t) => <option key={t} value={t}>{NOMBRE_TIPO[t]}</option>)}</select>}</Campo></div>
          <label className="chip" style={{ alignSelf: 'end', minHeight: 48 }}><input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />Favoritas</label></div>
        {xs.length ? <div className="mosaico">{(ampliado ? xs : xs.slice(0, 8)).map(r =>
          <Link key={r.id} className="enlace-fila baldosa" to={`/receta/${r.id}`}>
            <Plato id={r.id} />
            <strong>{r.nombre}</strong>
            <span className="fila peq suave"><Icono n="reloj" t={16}/>{horas(r.minutosTotales)}
              {datos.favoritas.includes(r.id) && <><Icono n="estrella" lleno t={18}/><span className="solo-lector">Favorita</span></>}
            </span>
          </Link>)}</div>
          : <Vacio titulo={fav ? 'Aún no hay favoritas aquí' : 'Nada con esos filtros'}><p>{fav ? 'Abre una receta y pulsa «Guardar en favoritas».' : 'Prueba con otra palabra.'}</p></Vacio>}
        {!ampliado && xs.length > 8 && <Boton onClick={() => setAmpliado(true)}>Ver las {xs.length} recetas</Boton>}
      </main>
    </>
  )
}

export function FichaReceta() {
  const { id = '' } = useParams()
  return <RecetaConPasos key={id} id={id} />
}

function RecetaConPasos({ id }: { id: string }) {
  const [q] = useSearchParams()
  const { datos, yo, almacen } = useFit()
  const r = COCINA.recetas[id]
  const a = datos.menu.asignaciones.find((x) => x.id === q.get('asignacion'))
  const prep = a && datos.menu.preparaciones.find((p) => p.id === a.preparacion && p.receta === id)
  const comida = prep && datos.menu.comidas.find((c) => c.id === a.comida)
  const [paso, setPaso] = useState(0)
  const [elegida, setElegida] = useState<string | null>(null)
  const [raciones, setRaciones] = useState(() => prep?.raciones ?? r?.racionesBase ?? 2)
  if (!r) return <Navigate to="/recetas" replace />
  const cambios = a?.sustituciones ?? []
  // Si cada ración lleva lo suyo, los ingredientes son la suma de todas, como en la compra; los pasos y los alérgenos van por separado.
  const variantes = prep ? M.variantesDe(datos.menu, prep.id) : [{ para: [], raciones, cambios }]
  const mixto = variantes.length > 1
  const lineas: M.LineaPreparada[] = prep ? M.lineasDePreparacion(datos.menu, prep.id, COCINA, raciones) : M.lineasDe(r, raciones, cambios).map((l) => ({ ...l, para: null }))
  const nombresDe = (ids: readonly string[]) => datos.miembros.filter((p) => ids.includes(p.id)).map((p) => p.nombre).join(' y ') || 'la ración de más'
  const clave = (v: M.Variante) => JSON.stringify(v.cambios)
  const vista = variantes.find((v) => clave(v) === elegida) ?? variantes.find((v) => v.cambios.length === cambios.length && cambios.every((c) => v.cambios.some((x) => x.de === c.de && x.a === c.a))) ?? variantes[0]!
  const pasos = M.pasosDe(r, vista.cambios)
  const mia = prep && a.para !== yo.id ? datos.menu.asignaciones.find((x) => x.preparacion === prep.id && x.para === yo.id) : undefined
  const rev = M.revisarReceta(r, mia?.sustituciones ?? cambios, datos.confirmadas!.nutricion.restricciones, COCINA.ingredientes)
  const fav = datos.favoritas.includes(id)
  const nombres = (ids: string[]) => ids.map((x) => COCINA.ingredientes[x]!.nombre).join(', ')
  return (
    <>
      <Cabecera titulo={r.nombre} color="menu" volver sub={`${horas(r.minutosActivos)} de trabajo${r.minutosTotales !== r.minutosActivos ? `, ${horas(r.minutosTotales)} en total` : ''}. ${COSTE[r.coste - 1]}.`} />
      <main className="contenido">
        <div className={tieneFoto(id) ? 'receta-cab con-foto' : 'receta-cab'}><Plato id={id} /><CreditoFoto id={id} /><div className="chips">{(cambios.length || mixto ? [] : r.etiquetas).map((e) => <span key={e} className="etiqueta verde">{ETIQUETA[e]}</span>)}{r.tipos.map((t) => <span key={t} className="etiqueta">{NOMBRE_TIPO[t]}</span>)}</div></div>
        {comida && <div className="ficha fila entre"><span><strong>{NOMBRE_TIPO[comida.tipo]}, {formatear(comida.fecha, 'medio')}</strong><br /><span className="peq suave">{datos.miembros.filter((p) => datos.menu.asignaciones.some((x) => x.preparacion === prep.id && x.comida === comida.id && x.para === p.id)).map((p) => p.nombre).join(' y ')}</span></span><Link className="boton chico" to={`/menu?semana=${lunesDe(comida.fecha)}&dia=${comida.fecha}&comida=${comida.tipo}`}>Cambiar plato</Link></div>}
        {rev.conflictos.length > 0 && <p className="nota roja">Lleva algo que evitas: {nombres(rev.conflictos)}.</p>}
        {rev.verificar.length > 0 && <p className="nota ambar">Por verificar para ti: {nombres(rev.verificar)}. Mira etiquetas y trazas.</p>}
        {prep && a.para === yo.id && a.estado === 'por-verificar' && !rev.conflictos.length && <Boton onClick={() => void almacen.aplicarMenu({ ...datos.menu, asignaciones: datos.menu.asignaciones.map((x) => (x.id === a.id ? { ...x, estado: 'confirmada' } : x)) }, 'Plato confirmado.')}>He comprobado las etiquetas</Boton>}
        <section className="pila" aria-labelledby="ing">
          <div className="fila entre envuelve"><h2 id="ing">Ingredientes</h2><Contador etiqueta="Raciones" valor={raciones} min={0.5} max={12} paso={0.5} cambiar={setRaciones} texto={`${M.num(raciones)} ${raciones === 1 ? 'ración' : 'raciones'}`} /></div>
          {prep && <p className="peq suave">En el menú se cocinan {M.num(prep.raciones)} raciones. Cambiarlas aquí solo recalcula la receta.</p>}
          {mixto ? <div className="nota">{variantes.map((v) => <p key={clave(v)}><strong>{mayuscula(nombresDe(v.para))}:</strong> {textoCambios(v.cambios) || 'como la receta'}.</p>)}</div> : cambios.length > 0 && <p className="nota">{mayuscula(textoCambios(cambios))}.</p>}
          <table className="tabla"><tbody>{lineas.map((l) => { const i = COCINA.ingredientes[l.ingrediente]!; return <tr key={l.ingrediente}><td><img width="38" height="38" src={`${import.meta.env.BASE_URL}volumen/ing-${l.ingrediente}.png`} alt="" /></td><td>{mayuscula(i.nombre)}{(l.para || l.nota || i.notaPeso) && <><br /><span className="peq suave">{[l.para && `Para ${nombresDe(l.para)}`, l.nota, i.notaPeso].filter(Boolean).join('. ')}</span></>}</td><td className="der num">{i.unidad === 'ud' ? `${M.num(l.cantidad)} ud` : formatearCantidad(l.cantidad, i.unidad)}</td></tr> })}</tbody></table>
        </section>
        <section className="ficha pila cocina-pasos" aria-labelledby="pasos">
          <div className="fila entre"><h2 id="pasos">Preparación</h2><strong>{paso+1} de {pasos.length}</strong></div>
          {mixto && <Segmento etiqueta="Ración" valor={clave(vista)} opciones={variantes.map((v) => ({ id: clave(v), nombre: `${mayuscula(nombresDe(v.para))}${v.cambios.length ? `, ${conCambios(v.cambios)}` : ''}` }))} cambiar={(v) => { setElegida(v); setPaso(0) }} />}
          <progress aria-label="Paso actual" value={paso+1} max={pasos.length}/>
          <p aria-live="polite">{pasos[paso]}</p>
          <div className="fila">
            <Boton aria-label="Paso anterior" disabled={!paso} onClick={() => setPaso(paso-1)}><Icono n="izq"/></Boton>
            <Boton className="crece" primario onClick={() => setPaso((paso+1)%pasos.length)}>{paso+1 < pasos.length ? 'Siguiente paso' : 'Volver al inicio'}</Boton>
          </div>
          <details><summary>Todos los pasos</summary><ol className="lista-pasos">{pasos.map((p) => <li key={p}><span>{p}</span></li>)}</ol></details>
        </section>
        {r.aprovechamiento && <p className="nota verde">{r.aprovechamiento}</p>}
        <section className="ficha pila g6" aria-labelledby="alg"><h2 id="alg">Alérgenos</h2>
          {variantes.map((v) => { const al = M.alergenosDe(r, v.cambios, COCINA.ingredientes); return <div key={clave(v)}>
            {mixto && <h3>{mayuscula(nombresDe(v.para))}</h3>}
            <p><strong>Contiene:</strong> {al.contiene.length ? al.contiene.map((x) => NOMBRE_ALERGENO[x]).join(', ') : 'ningún alérgeno declarado según sus ingredientes genéricos'}.</p>
            {al.porVerificar.length > 0 && <p><strong>Por verificar en el producto:</strong> {al.porVerificar.map((x) => NOMBRE_ALERGENO[x]).join(', ')}.</p>}
          </div> })}
          <p className="peq suave">Comprueba siempre la etiqueta y las trazas de lo que compres. Esta ficha no garantiza que sea apta para una alergia.</p></section>
        {r.sustituciones.length > 0 && <details className="ficha"><summary>Sustituciones</summary><ul className="pila g6">{r.sustituciones.map((s) => <li key={s.de + s.a}>{COCINA.ingredientes[s.de]!.nombre} → <strong>{COCINA.ingredientes[s.a]!.nombre}</strong>{s.nota && <span className="peq suave">. {s.nota}</span>}</li>)}</ul><p className="peq suave">Para aplicarlas a tu ración y a la compra, pulsa «Cambiar plato» desde el menú.</p></details>}
        <Boton aria-pressed={fav} onClick={() => void almacen.hacer((b) => (fav ? b.borrar('recetas_favoritas', { receta_id: id }) : b.guardar('recetas_favoritas', { receta_id: id })), fav ? 'Quitada de favoritas.' : 'Guardada en favoritas.')}><Icono n="estrella" lleno={fav} />{fav ? 'Quitar de favoritas' : 'Guardar en favoritas'}</Boton>
        <p className="peq suave">Las favoritas son de casa.</p>
      </main>
    </>
  )
}
