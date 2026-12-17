import { useRef } from 'react'
import { diasDeSemana, formatear, LETRA_DIA, mesVecino, semanasDelMes } from '../dominio/fechas.ts'
import type { FechaCivil } from '../dominio/tipos.ts'
import { Icono } from './base.tsx'

/** `sin-marcar`: ya pasó y nadie ha dicho si se hizo. */
export type Marca = 'plan' | 'hecha' | 'sin-marcar'
export const mesDe = (f: FechaCivil): string => f.slice(0, 7)

/** Un mes entero: hoy en rojo, el día elegido con un círculo y una marca en los días de entreno. */
export function Calendario({ mes, dia, hoy, desde, hasta, marca, describir, elegir, cambiarMes }: {
  mes: string; dia: FechaCivil; hoy: FechaCivil; desde: string; hasta: string
  marca: (f: FechaCivil) => Marca | null; describir: (f: FechaCivil) => string
  elegir: (f: FechaCivil) => void; cambiarMes: (mes: string) => void
}) {
  const [nombre, ano] = formatear(`${mes}-01`, 'mes').split(' de ') as [string, string]
  const ir = (n: number) => { const m = mesVecino(mes, n); if (m >= desde && m <= hasta) cambiarMes(m) }
  const toque = useRef<{ x: number; y: number } | null>(null)
  return (
    <div className="calendario" onTouchStart={(e) => { const t = e.touches[0]!; toque.current = { x: t.clientX, y: t.clientY } }}
      onTouchEnd={(e) => { const a = toque.current, b = e.changedTouches[0]!; toque.current = null; if (a && Math.abs(b.clientX - a.x) > 60 && Math.abs(b.clientX - a.x) > 2 * Math.abs(b.clientY - a.y)) ir(b.clientX < a.x ? 1 : -1) }}>
      <div className="cal-cabeza">
        <h2 id="cal" aria-live="polite"><span>{nombre}</span> <span className="ano">{ano}</span></h2>
        {(mes !== mesDe(hoy) || dia !== hoy) && <button type="button" className="cal-hoy" onClick={() => elegir(hoy)}>Hoy</button>}
        <button type="button" aria-label="Mes anterior" disabled={mes <= desde} onClick={() => ir(-1)}><Icono n="izq" t={22} /></button>
        <button type="button" aria-label="Mes siguiente" disabled={mes >= hasta} onClick={() => ir(1)}><Icono n="der" t={22} /></button>
      </div>
      <div className="cal-dias cal-letras" aria-hidden="true">{LETRA_DIA.map((l) => <span key={l}>{l}</span>)}</div>
      <div key={mes} className="cal-dias cal-mes" role="group" aria-labelledby="cal">
        {semanasDelMes(mes).flatMap(diasDeSemana).map((d) => {
          if (mesDe(d) !== mes) return <span key={d} />
          const m = marca(d)
          return <button key={d} type="button" aria-label={`${formatear(d, 'largo')}: ${describir(d)}`} aria-pressed={d === dia} aria-current={d === hoy ? 'date' : undefined} onClick={() => elegir(d)}>
            <span className="num">{Number(d.slice(8))}</span>
            <span className={`marca ${m ?? ''}`}>{m === 'hecha' && <Icono n="ok" t={13} />}</span>
          </button>
        })}
      </div>
    </div>
  )
}
