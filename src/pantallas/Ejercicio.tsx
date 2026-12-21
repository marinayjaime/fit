import { useEffect, useRef, useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { ejercicioPorId } from '../contenido/ejercicios.ts'
import { useFit } from '../datos/sesion.tsx'
import { pesoTexto } from '../dominio/cargas.ts'
import type { Ejercicio, ItemSesion } from '../dominio/tipos.ts'
import { Hoja, Icono } from '../ui/base.tsx'
import { Video } from '../ui/figura.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { dosisTexto, pesoDeHoy } from './comun.ts'

/** Lo que toca hacer en un ejercicio de la sesión: cuánto, con qué peso y cuánto se descansa. */
export function DatosItem({ i, e, entreno }: { i: ItemSesion; e: Ejercicio; entreno?: string | undefined }) {
  const { datos } = useFit()
  const peso = pesoDeHoy(datos, i, e, entreno)
  return (
    <dl className="datos-ficha">
      <div><dt>{i.km ? 'Distancia' : e.medida === 'repeticiones' ? 'Repeticiones' : 'Tiempo'}</dt><dd className="num">{dosisTexto(i, e).replace(' rep.', '')}</dd></div>
      {peso && <div><dt>Peso</dt><dd className="num">{pesoTexto(e, peso.kg)}</dd></div>}
      {i.descansoS > 0 && <div><dt>Descanso</dt><dd className="num">{i.descansoS} s</dd></div>}
    </dl>
  )
}

/** Las fichas de una sesión, una al lado de otra: se pasa a la siguiente deslizando o con las flechas. */
export function HojaFichas({ items, abierta, cerrar, entreno }: { items: ItemSesion[]; abierta: number | null; cerrar: () => void; entreno?: string | undefined }) {
  return abierta === null || !items.length ? null : <Fichas key={abierta} items={items} inicial={Math.min(abierta, items.length - 1)} cerrar={cerrar} entreno={entreno} />
}

function Fichas({ items, inicial, cerrar, entreno }: { items: ItemSesion[]; inicial: number; cerrar: () => void; entreno: string | undefined }) {
  const [k, setK] = useState(inicial)
  // La ficha quieta: las demás quedan fuera del foco y del lector, pero solo al acabar el gesto, para no cortarlo a medias.
  const [quieta, setQuieta] = useState(inicial)
  const espera = useRef(0)
  const pista = useRef<HTMLDivElement>(null)
  useEffect(() => () => clearTimeout(espera.current), [])
  // La hoja ya está abierta cuando corre este efecto: se coloca en la ficha pedida, sin animación.
  useEffect(() => { const p = pista.current; if (p) p.scrollLeft = inicial * p.clientWidth }, [inicial])
  const ir = (n: number) => { const p = pista.current; if (p) p.scrollTo({ left: n * p.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }) }
  const actual = items[k] ?? items[0]!
  return (
    <Hoja titulo={ejercicioPorId[actual.ejercicioId]?.nombre ?? ''} abierta cerrar={cerrar}>
      <div className="carrusel" ref={pista} onScroll={(x) => {
        const p = x.currentTarget, n = Math.round(p.scrollLeft / (p.clientWidth || 1))
        if (!items[n]) return
        if (n !== k) setK(n)
        clearTimeout(espera.current)
        espera.current = window.setTimeout(() => setQuieta(n), 150)
      }}>
        {items.map((i, n) => { const e = ejercicioPorId[i.ejercicioId]; return (
          <section key={i.clave} className="lamina" aria-label={e?.nombre ?? i.ejercicioId} inert={n !== quieta}>
            {e && <><Video e={e} /><DatosItem i={i} e={e} entreno={entreno} /></>}
          </section>) })}
      </div>
      {items.length > 1 && <div className="paso-fichas">
        <button type="button" aria-label="Ficha anterior" disabled={!k} onClick={() => ir(k - 1)}><Icono n="izq" /></button>
        <p className="num" aria-live="polite"><strong>{k + 1}</strong> de {items.length}</p>
        <button type="button" aria-label="Ficha siguiente" disabled={k + 1 >= items.length} onClick={() => ir(k + 1)}><Icono n="der" /></button>
      </div>}
    </Hoja>
  )
}

/** La ficha del catálogo: solo el vídeo. */
export function FichaEjercicio() {
  const { id = '' } = useParams()
  const e = ejercicioPorId[id]
  if (!e) return <Navigate to="/entreno?vista=catalogo" replace />
  return (
    <>
      <Cabecera titulo={e.nombre} color="entreno" volver />
      <main className="contenido"><Video key={e.id} e={e} /></main>
    </>
  )
}
