import { useEffect, useState } from 'react'
import { guardarLocal, leer, PREFIJO } from '../datos/entorno.ts'
import { tempIniciar, tempPausar, tempRestante, tempSeguir, type Temporizador as Estado } from '../dominio/progreso.ts'
import { Boton } from './base.tsx'

export interface ControlTemporizador { estado: Estado | null; iniciar: (s: number) => void; poner: (e: Estado) => void; quitar: () => void }

/** Se guarda la hora de fin, no los segundos: sobrevive a recargar, bloquear el móvil o cambiar de app. */
export function useTemporizador(usuario: string): ControlTemporizador {
  const clave = `${PREFIJO}:temporizador:${usuario}`
  const [estado, setEstado] = useState<Estado | null>(() => { const t = leer<Estado>(clave); return t && tempRestante(t, Date.now()) > 0 ? t : null })
  const poner = (e: Estado | null) => { guardarLocal(clave, e); setEstado(e) }
  return { estado, iniciar: (s) => poner(tempIniciar(s, Date.now())), poner, quitar: () => poner(null) }
}

export function Temporizador({ t }: { t: ControlTemporizador }) {
  const [ahora, setAhora] = useState(() => Date.now())
  const e = t.estado!
  const queda = tempRestante(e, ahora)
  useEffect(() => {
    const f = () => setAhora(Date.now())
    const id = window.setInterval(f, 250)
    document.addEventListener('visibilitychange', f)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', f) }
  }, [])
  const s = Math.ceil(queda / 1000)
  const texto = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  return (
    <section className="temporizador" aria-label="Descanso"><div>
      <div className="tiempo" role="timer">{queda > 0 ? texto : 'A por la siguiente'}</div>
      <span className="solo-lector" role="status">{queda === 0 ? 'Descanso terminado' : ''}</span>
      {queda > 0 && <Boton chico onClick={() => t.poner(e.finMs === null ? tempSeguir(e, Date.now()) : tempPausar(e, Date.now()))}>{e.finMs === null ? 'Seguir' : 'Pausa'}</Boton>}
      {queda > 0 && <Boton chico onClick={() => t.iniciar(e.total)}>Reiniciar</Boton>}
      <Boton chico onClick={t.quitar}>{queda > 0 ? 'Saltar' : 'Cerrar'}</Boton>
    </div></section>
  )
}
