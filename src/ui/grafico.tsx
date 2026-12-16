import { useId, useState } from 'react'
import { diasEntre, formatear } from '../dominio/fechas.ts'
import type { Punto } from '../dominio/progreso.ts'

const W = 340, H = 190, M = { i: 40, d: 14, s: 30, b: 26 }

/** Línea de una sola serie con eje temporal real: los huecos se ven como distancia, nunca como ceros. */
export function GraficoLinea({ puntos, tendencia, unidad, titulo }: { puntos: Punto[]; tendencia?: Punto[] | null; unidad: string; titulo: string }) {
  const id = useId()
  const [foco, setFoco] = useState<number | null>(null)
  if (puntos.length < 2) return null
  const f0 = puntos[0]!.fecha
  const total = Math.max(1, diasEntre(f0, puntos[puntos.length - 1]!.fecha))
  const vs = puntos.map((p) => p.valor)
  const min = Math.min(...vs), max = Math.max(...vs)
  const margen = (max - min) * 0.25 || Math.max(1, max * 0.05)
  const y0 = Math.max(0, min - margen), y1 = max + margen
  const x = (f: string) => M.i + (diasEntre(f0, f) / total) * (W - M.i - M.d)
  const y = (v: number) => M.s + (1 - (v - y0) / (y1 - y0)) * (H - M.s - M.b)
  const trazo = (ps: Punto[]) => ps.map((p, i) => `${i ? 'L' : 'M'}${x(p.fecha).toFixed(1)} ${y(p.valor).toFixed(1)}`).join('')
  const n = (v: number) => v.toLocaleString('es-ES', { maximumFractionDigits: 1 })
  const cercano = (clientX: number, r: DOMRect) => {
    const px = ((clientX - r.left) / r.width) * W
    return puntos.reduce((m, p, i) => (Math.abs(x(p.fecha) - px) < Math.abs(x(puntos[m]!.fecha) - px) ? i : m), 0)
  }
  const p = foco === null ? null : puntos[foco]!
  return (
    <div className="pila g6">
      <div className="grafico">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={id} onPointerMove={(e) => setFoco(cercano(e.clientX, e.currentTarget.getBoundingClientRect()))} onPointerDown={(e) => setFoco(cercano(e.clientX, e.currentTarget.getBoundingClientRect()))} onPointerLeave={() => setFoco(null)}>
          <title id={id}>{`${titulo}: de ${n(puntos[0]!.valor)} a ${n(puntos[puntos.length - 1]!.valor)} ${unidad} entre el ${formatear(f0, 'corto')} y el ${formatear(puntos[puntos.length - 1]!.fecha, 'corto')}`}</title>
          {[y1 - (y1 - y0) * 0.1, (y0 + y1) / 2, y0 + (y1 - y0) * 0.1].map((v) => <g key={v}><line x1={M.i} x2={W - M.d} y1={y(v)} y2={y(v)} stroke="#e2e8f2" /><text x={M.i - 6} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#526179">{n(v)}</text></g>)}
          <text x={M.i} y={H - 6} fontSize="12" fill="#526179">{formatear(f0, 'corto')}</text>
          <text x={W - M.d} y={H - 6} fontSize="12" fill="#526179" textAnchor="end">{formatear(puntos[puntos.length - 1]!.fecha, 'corto')}</text>
          {p && <line x1={x(p.fecha)} x2={x(p.fecha)} y1={M.s} y2={H - M.b} stroke="#526179" strokeDasharray="3 3" />}
          <path d={trazo(puntos)} fill="none" stroke="#c2371a" strokeWidth="2" strokeLinejoin="round" opacity={tendencia ? 0.35 : 1} />
          {tendencia && <path d={trazo(tendencia)} fill="none" stroke="#121b30" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
          {puntos.map((q, i) => <circle key={q.fecha} cx={x(q.fecha)} cy={y(q.valor)} r={foco === i ? 6 : 4.5} fill="#c2371a" stroke="#fffdfa" strokeWidth="2" />)}
        </svg>
        {p && <div className="globo" style={{ left: `${Math.min(78, Math.max(22, (x(p.fecha) / W) * 100))}%` }}>{formatear(p.fecha, 'corto')}: {p.etiqueta || `${n(p.valor)} ${unidad}`}</div>}
      </div>
      {tendencia && <p className="peq suave">Línea oscura: media de las últimas 4 mediciones. Puntos: cada registro.</p>}
      <details><summary>Ver los datos en tabla</summary>
        <table className="tabla"><thead><tr><th scope="col">Fecha</th><th scope="col" className="der">Valor</th></tr></thead>
          <tbody>{[...puntos].reverse().map((q) => <tr key={q.fecha}><td>{formatear(q.fecha, 'medio')}</td><td className="der num">{q.etiqueta || `${n(q.valor)} ${unidad}`}</td></tr>)}</tbody></table>
      </details>
    </div>
  )
}
