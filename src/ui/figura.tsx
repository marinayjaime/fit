import { useState } from 'react'
import type { Ejercicio } from '../dominio/tipos.ts'
import { Boton } from './base.tsx'

export const rutaFigura = (id: string, n: 1 | 2): string => `${import.meta.env.BASE_URL}ilustraciones/${id}-${n}.svg`

/** Las dos posiciones, lado a lado o alternándose para ver el recorrido. */
export function Figura({ e }: { e: Ejercicio }) {
  const [mueve, setMueve] = useState(false)
  const reducido = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <div className="pila g6">
      <div className="figura">
        {mueve ? (
          <div className="figura-mov mueve"><img src={rutaFigura(e.id, 1)} alt={e.alt[0]} width={320} height={220} /><img src={rutaFigura(e.id, 2)} alt={e.alt[1]} width={320} height={220} /></div>
        ) : (
          <div className="figura-par">
            {([1, 2] as const).map((n) => <figure key={n}><img src={rutaFigura(e.id, n)} alt={e.alt[n - 1]} width={320} height={220} /><figcaption>{n === 1 ? '1. Inicio' : '2. Final'}</figcaption></figure>)}
          </div>
        )}
      </div>
      {!reducido && <Boton chico onClick={() => setMueve(!mueve)}>{mueve ? 'Ver las dos posiciones' : 'Ver el movimiento'}</Boton>}
    </div>
  )
}

export const MiniFigura = ({ id }: { id: string }) => <img className="mini-fig" src={`${import.meta.env.BASE_URL}volumen/ej-${id}.png`} alt="" width={92} height={63} loading="lazy" />
