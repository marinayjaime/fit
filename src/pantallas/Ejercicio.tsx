import { Link, Navigate, useParams } from 'react-router'
import { ejercicioPorId, NOMBRE_PATRON } from '../contenido/ejercicios.ts'
import { useFit } from '../datos/sesion.tsx'
import { alternativasDe } from '../dominio/entreno.ts'
import type { Ejercicio } from '../dominio/tipos.ts'
import { Figura, MiniFigura } from '../ui/figura.tsx'
import { Cabecera } from '../ui/marco.tsx'
import { respuestasIniciales } from '../dominio/cuestionario.ts'

const CARGA: Record<Ejercicio['modoCarga'], string> = {
  total: 'Anota el peso total de la máquina o del conjunto.', 'por-mano': 'Anota el peso de cada mancuerna, no la suma.', corporal: 'Con tu peso corporal: no hace falta anotar kilos.',
  banda: 'Con banda: anota solo las repeticiones.', tiempo: 'Se registra el tiempo.',
}

export function DetalleEjercicio({ e }: { e: Ejercicio }) {
  return (
    <div className="pila g20">
      <Figura e={e} />
      <div className="chips"><span className="etiqueta">{NOMBRE_PATRON[e.patron]}</span><span className="etiqueta">{e.equipoTexto}</span>{e.musculos.map((m) => <span key={m} className="etiqueta">{m}</span>)}</div>
      <ol className="lista-pasos">{e.instrucciones.map((x) => <li key={x}><span>{x}</span></li>)}</ol>
      <details className="ficha"><summary>Posición y respiración</summary><dl className="pila"><div><dt className="etq">Inicio</dt><dd>{e.posicionInicial}</dd></div><div><dt className="etq">Final</dt><dd>{e.posicionFinal}</dd></div><div><dt className="etq">Recorrido</dt><dd>{e.recorrido}</dd></div>{e.respiracion && <div><dt className="etq">Respiración</dt><dd>{e.respiracion}</dd></div>}</dl></details>
      <div className="nota ambar"><p className="etq">Errores frecuentes</p><ul className="pila g6">{e.errores.map((x) => <li key={x}>{x}</li>)}</ul></div>
      <p className="peq suave">{CARGA[e.modoCarga]}{e.porLado && ' Las repeticiones son por lado.'} El peso lo decides tú: sube solo cuando controles todas las repeticiones. Para si notas dolor agudo, mareo o malestar, y consulta con un profesional si se repite.</p>
    </div>
  )
}

export function FichaEjercicio() {
  const { id = '' } = useParams()
  const { datos } = useFit()
  const e = ejercicioPorId[id]
  if (!e) return <Navigate to="/entreno?vista=catalogo" replace />
  const alt = alternativasDe(id, (datos.confirmadas ?? respuestasIniciales()).entreno, ejercicioPorId)
  return (
    <>
      <Cabecera titulo={e.nombre} color="entreno" volver />
      <main className="contenido">
        <DetalleEjercicio e={e} />
        {[['Si la máquina está ocupada', alt.gimnasio], ['Para hacer en casa', alt.casa]].map(([t, xs]) => (xs as Ejercicio[]).length > 0 && (
          <section key={t as string} className="pila g6"><h2>{t as string}</h2><div className="ficha" style={{ paddingBlock: 4 }}>{(xs as Ejercicio[]).slice(0, 4).map((x) => <Link key={x.id} className="item" to={`/ejercicio/${x.id}`}><MiniFigura id={x.id} /><span><strong>{x.nombre}</strong><span className="peq suave">{x.equipoTexto}</span></span></Link>)}</div></section>
        ))}
      </main>
    </>
  )
}
