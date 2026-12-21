import { useState } from 'react'
import { useFit } from '../datos/sesion.tsx'
import { EJERCICIOS } from '../contenido/ejercicios.ts'
import { llevaCarga } from '../dominio/cargas.ts'
import type { Ejercicio, ItemSesion } from '../dominio/tipos.ts'
import { GRUPOS, pesoDeHoy } from './comun.ts'

/** Sin una ficha a mano, las series y repeticiones de un ejercicio de fuerza cualquiera: solo cuentan para saber si toca subir. */
const SUELTO: ItemSesion = { clave: 'suelto', ejercicioId: '', series: 3, min: 8, max: 12, descansoS: 0 }

const DONDE = (e: Ejercicio): string => (e.equipo.includes('mancuernas') ? 'Cada mancuerna' : e.equipo.includes('polea') ? 'En la polea' : 'En la máquina')

/**
 * Los kilos de cada ejercicio con carga. De entrada, lo que la app propondría hoy; lo que la persona escriba
 * manda desde ese momento, y después sigue subiendo con las series que registre.
 */
export function MisPesos() {
  const { datos } = useFit()
  const conCarga = EJERCICIOS.filter(llevaCarga)
  // La dosis de cada uno, de la primera ficha en que salga.
  const item = (id: string): ItemSesion => datos.sesiones.flatMap((s) => s.contenido.habitual.principal).find((i) => i.ejercicioId === id) ?? { ...SUELTO, ejercicioId: id }
  return (
    <div className="pila mis-pesos">
      {GRUPOS.map((g) => ({ g, xs: conCarga.filter(g.tiene) })).filter(({ xs }) => xs.length).map(({ g, xs }) => (
        <section key={g.id} className="pila g6" aria-label={g.nombre}>
          <h3 className="etq">{g.nombre}</h3>
          <ul>{xs.map((e) => <Fila key={`${e.id}:${pesoDeHoy(datos, item(e.id), e)?.kg ?? ''}`} e={e} kg={pesoDeHoy(datos, item(e.id), e)?.kg ?? null} />)}</ul>
        </section>
      ))}
    </div>
  )
}

function Fila({ e, kg }: { e: Ejercicio; kg: number | null }) {
  const { almacen, datos } = useFit()
  const escrito = (v: number | null) => (v === null ? '' : String(v).replace('.', ','))
  const [texto, setTexto] = useState(escrito(kg))
  const [error, setError] = useState(false)
  const salir = () => {
    const t = texto.trim().replace(',', '.')
    if (t === escrito(kg).replace(',', '.')) return
    // Vacío: vuelve a decidir la app.
    if (!t) { if (datos.ajustes.pesos?.[e.id]) void almacen.fijarPeso(e.id, null); else setTexto(escrito(kg)); return }
    const v = Number(t)
    if (!Number.isFinite(v) || v < 0.5 || v > 500) { setError(true); return }
    void almacen.fijarPeso(e.id, Math.round(v * 2) / 2)
  }
  const id = `peso-${e.id}`
  return (
    <li>
      <label htmlFor={id}><strong>{e.nombre}</strong><span className="peq suave">{DONDE(e)}</span></label>
      <span className="campo-kg"><input id={id} inputMode="decimal" enterKeyHint="done" autoComplete="off" maxLength={6} placeholder="–" value={texto} aria-invalid={error} aria-describedby={error ? `${id}-e` : undefined}
        onChange={(x) => { setTexto(x.target.value); setError(false) }} onBlur={salir} onKeyDown={(x) => { if (x.key === 'Enter') x.currentTarget.blur() }} /><span aria-hidden="true">kg</span></span>
      {error && <p className="error" id={`${id}-e`} role="alert">Entre 0,5 y 500 kg.</p>}
    </li>
  )
}
