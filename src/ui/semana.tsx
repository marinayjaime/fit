import { useState } from 'react'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import type { TipoComida } from '../dominio/tipos.ts'
import { COCINA } from '../contenido/cocina.ts'
import { diasDeSemana, formatear, LETRA_DIA } from '../dominio/fechas.ts'
import { SIN_EVITADOS, recetaDe, type Choque, type Menu } from '../dominio/menu.ts'
import { Plato } from './plato.tsx'

export function SemanaPlatos({ menu, semana, usuario }: { menu: Menu; semana: string; usuario: string }) {
  const [preferido, setPreferido] = useState<TipoComida>('comida')
  const dias = diasDeSemana(semana)
  const asignadas = menu.comidas.filter(c => dias.includes(c.fecha)).flatMap(c => {
    const a = menu.asignaciones.find(x => x.comida === c.id && x.para === usuario)
    return a ? [{ c, a }] : []
  })
  const tipos = TIPOS_COMIDA.filter(t => asignadas.some(({ c }) => c.tipo === t))
  const tipo = tipos.includes(preferido) ? preferido : tipos[0]
  if (!tipo) return null
  return <div className="vista-platos">
    <div role="group" aria-label="Comidas de la semana" className="fila envuelve">
      {tipos.map(t => <button key={t} type="button" aria-pressed={t === tipo} onClick={() => setPreferido(t)}>{NOMBRE_TIPO[t]}</button>)}
    </div>
    <div className="semana-platos">
      {dias.map((dia,i) => {
        const a = asignadas.find(({ c }) => c.fecha === dia && c.tipo === tipo)?.a
        const plato = a && recetaDe(menu,a,COCINA)
        const texto = a?.come === 'fuera' ? 'Fuera' : '–'
        return <div key={dia} role="img" aria-label={`${formatear(dia,'largo')}, ${plato?.nombre ?? (a?.come === 'fuera' ? 'fuera' : 'sin plato')}`}>
          {LETRA_DIA[i]}
          {plato ? <Plato id={plato.id} /> : <span>{texto}</span>}
        </div>
      })}
    </div>
  </div>
}

/** Si ya se dice qué comida hay que revisar, no hace falta repetir que hay alguna. */
export function AvisosPlatos({ menu, fechas, usuario, choques }: { menu: Menu; fechas: string[]; usuario: string; choques: readonly Choque[] }) {
  const ids = new Set(menu.comidas.filter(c => fechas.includes(c.fecha)).map(c => c.id))
  const asignaciones = menu.asignaciones.filter(a => a.para === usuario && ids.has(a.comida))
  return <>
    {asignaciones.some(a => a.estado === 'por-verificar') && <p className="nota ambar">Por verificar · Revisa etiquetas y trazas antes de cocinar.</p>}
    {!choques.length && asignaciones.some(a => a.estado === 'revisar') && <p className="nota roja">Hay platos por revisar en esta semana.</p>}
  </>
}

/** De cómo se ha hecho el menú solo se enseña lo que hay que vigilar: alergias, etiquetas y trazas. */
export function Cuidados({ textos, choques }: { textos: string[]; choques: readonly Choque[] }) {
  const cuidado = textos.filter((x) => (x === SIN_EVITADOS ? !choques.length : /etiqueta|restricci|alerg|verificar|trazas/i.test(x)))
  return <>
    {choques.length > 0 && <div className="nota roja">{choques.map((c) => <p key={c.fecha + c.tipo}><strong>Revisa {c.tipo === 'desayuno' ? 'el' : 'la'} {NOMBRE_TIPO[c.tipo].toLowerCase()} del {formatear(c.fecha, 'largo')}.</strong> Lleva {c.ingredientes.map((i) => COCINA.ingredientes[i]!.nombre).join(', ')}.</p>)}</div>}
    {cuidado.length > 0 && <p className="nota ambar">{cuidado.join(' ')}</p>}
  </>
}
