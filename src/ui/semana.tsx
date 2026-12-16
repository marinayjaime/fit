import { useState } from 'react'
import { NOMBRE_TIPO, TIPOS_COMIDA } from '../dominio/cuestionario.ts'
import type { TipoComida } from '../dominio/tipos.ts'
import { COCINA } from '../contenido/cocina.ts'
import { diasDeSemana, formatear, LETRA_DIA } from '../dominio/fechas.ts'
import { recetaDe, type Menu } from '../dominio/menu.ts'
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

export function AvisosPlatos({ menu, fechas, usuario }: { menu: Menu; fechas: string[]; usuario: string }) {
  const ids = new Set(menu.comidas.filter(c => fechas.includes(c.fecha)).map(c => c.id))
  const asignaciones = menu.asignaciones.filter(a => a.para === usuario && ids.has(a.comida))
  return <>
    {asignaciones.some(a => a.estado === 'por-verificar') && <p className="nota ambar">Por verificar · Revisa etiquetas y trazas antes de cocinar.</p>}
    {asignaciones.some(a => a.estado === 'revisar') && <p className="nota roja">Hay platos por revisar en esta semana.</p>}
  </>
}

export function Criterios({ textos }: { textos: string[] }) {
  const aviso = (x: string) => /etiqueta|restricci|alerg|verificar|trazas/i.test(x)
  return <>
    {textos.filter(aviso).map(x => <p key={x} className="nota ambar">{x}</p>)}
    <details className="ficha"><summary>Criterios de cocina</summary>
      <ul className="pila g6">{textos.filter(x => !aviso(x)).map(x => <li key={x}>{x}</li>)}</ul>
    </details>
  </>
}
