import { useState } from 'react'
import { COCINA } from '../contenido/cocina.ts'
import type { Producto } from '../contenido/mercadona.ts'
import { Icono } from './base.tsx'

/** Foto de Mercadona. Sin conexión, o si la retiran, el dibujo del ingrediente o un carro. */
export function FotoProducto({ p, ingrediente, t = 64 }: { p: Producto | undefined; ingrediente?: string | undefined; t?: number }) {
  const [falla, setFalla] = useState(false)
  if (p && !falla) return <img className="de-tienda" alt="" width={t} height={t} loading="lazy" decoding="async" referrerPolicy="no-referrer" src={p.foto} onError={() => setFalla(true)} />
  if (ingrediente && COCINA.ingredientes[ingrediente]) return <img alt="" width={t} height={t} loading="lazy" decoding="async" src={`${import.meta.env.BASE_URL}volumen/ing-${ingrediente}.png`} />
  return <Icono n="compra" t={t / 2} />
}
