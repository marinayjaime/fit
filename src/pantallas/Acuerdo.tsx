import { useState } from 'react'
import { MODALIDADES } from '../dominio/cuestionario.ts'
import * as M from '../dominio/menu.ts'
import type { Modalidad } from '../dominio/tipos.ts'
import { Boton, Contador, Opciones } from '../ui/base.tsx'

const modalidadTexto = (m: Modalidad) => MODALIDADES.find((x) => x.id === m)!.nombre.toLowerCase()

/** Cuando las dos personas respondieron distinto: se parte de un punto medio y se puede cambiar. */
export function Acuerdo({ valor, mias, suyas, otra, elegir }: { valor: M.PreferenciasCocina; mias: M.PreferenciasCocina; suyas: M.PreferenciasCocina; otra: string; elegir: (x: M.PreferenciasCocina) => void }) {
  const [x, setX] = useState(valor)
  const [abierto, setAbierto] = useState(false)
  const dif = M.divergencias(mias, suyas)
  return (
    <section className="ficha pila" aria-labelledby="acuerdo">
      <div><h2 id="acuerdo">Punto medio con {otra}</h2><p>{valor.minutos} min por receta, {modalidadTexto(valor.modalidad)}.</p></div>
      {!abierto ? <Boton chico style={{ justifySelf: 'start' }} onClick={() => { setX(valor); setAbierto(true) }}>Cambiar</Boton> : <>
        {dif.minutos && <div className="pila g6"><span><strong>Tiempo por receta.</strong> Tú: {mias.minutos} min. {otra}: {suyas.minutos} min.</span><Contador etiqueta="Tiempo acordado" valor={x.minutos} min={10} max={180} paso={5} texto={`${x.minutos} min`} cambiar={(minutos) => setX({ ...x, minutos })} /></div>}
        {dif.modalidad && <Opciones<Modalidad> etiqueta={`Forma de cocinar. Tú: ${modalidadTexto(mias.modalidad)}. ${otra}: ${modalidadTexto(suyas.modalidad)}.`} valor={x.modalidad} opciones={MODALIDADES} cambiar={(modalidad) => setX({ ...x, modalidad })} />}
        <Boton onClick={() => { elegir(x); setAbierto(false) }}>Usar estos criterios</Boton></>}
    </section>
  )
}
