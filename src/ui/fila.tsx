import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icono, type NombreIcono } from './base.tsx'

/** Enlace a otra sección: siempre con el mismo aspecto, para que se reconozca como camino. */
export function FilaEnlace({ a, icono, titulo, sub }: { a: string; icono: NombreIcono; titulo: string; sub?: ReactNode }) {
  return <Link className="fila-enlace" to={a}><span className="redondo"><Icono n={icono} /></span><span className="crece"><strong>{titulo}</strong>{sub && <span className="peq suave">{sub}</span>}</span><Icono n="der" t={18} /></Link>
}
