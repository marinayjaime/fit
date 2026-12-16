import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Ejercicio } from '../dominio/tipos.ts'
import { Icono } from './base.tsx'

const ruta = (archivo: string): string => `${import.meta.env.BASE_URL}videos/${archivo}`
export const rutaFoto = (id: string, n: 1 | 2): string => ruta(`${id}-${n}.webp`)

/**
 * El vídeo se descarga entero y se reproduce desde memoria: Safari pide los vídeos por trozos y el
 * service worker no sabe servirlos así, de modo que con la ruta directa no se verían sin conexión.
 */
const enMemoria = new Map<string, Promise<string>>()
function direccion(id: string): Promise<string> {
  const ya = enMemoria.get(id)
  if (ya) return ya
  const nueva = fetch(ruta(`${id}.mp4`)).then(async (r) => {
    if (!r.ok) throw new Error(`Vídeo ${r.status}`)
    return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' }))
  })
  enMemoria.set(id, nueva)
  nueva.catch(() => enMemoria.delete(id))
  return nueva
}

const prefiereQuieto = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** El movimiento en bucle y sin sonido. Solo carga y se mueve mientras está a la vista. */
export function Video({ e, children }: { e: Ejercicio; children?: ReactNode }) {
  const marco = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [visible, setVisible] = useState(false)
  const [quiere, setQuiere] = useState(() => !prefiereQuieto())
  const [lento, setLento] = useState(false)
  const [fallo, setFallo] = useState(false)

  useEffect(() => {
    const o = new IntersectionObserver((xs) => setVisible(xs.at(-1)!.isIntersecting), { threshold: 0.2 })
    o.observe(marco.current!)
    return () => o.disconnect()
  }, [])
  useEffect(() => {
    if (!visible || !quiere || src) return
    let vigente = true
    direccion(e.id).then((u) => { if (vigente) { setSrc(u); setFallo(false) } }, () => { if (vigente) { setFallo(true); setQuiere(false) } })
    return () => { vigente = false }
  }, [visible, quiere, src, e.id])
  useEffect(() => {
    const v = video.current
    if (!v || !src) return
    v.muted = true
    v.playbackRate = lento ? 0.5 : 1
    if (!visible || !quiere) { v.pause(); return }
    // En ahorro de batería el iPhone no arranca solo: queda la foto y el botón para verlo.
    v.play().catch((x: unknown) => { if (x instanceof DOMException && x.name === 'NotAllowedError') setQuiere(false) })
  }, [src, visible, quiere, lento])

  return (
    <div className="video" ref={marco}>
      <video ref={video} src={src ?? undefined} poster={rutaFoto(e.id, 1)} width={960} height={720} muted loop playsInline disablePictureInPicture preload="auto" role="img" aria-label={`Vídeo del movimiento. ${e.alt[0]} ${e.alt[1]}`} />
      <div className="video-mandos">
        <button type="button" aria-label={quiere ? 'Pausar vídeo' : 'Reproducir vídeo'} onClick={() => setQuiere(!quiere)}><Icono n={quiere ? 'pausa' : 'play'} lleno={!quiere} /></button>
        <button type="button" aria-pressed={lento} onClick={() => { setLento(!lento); setQuiere(true) }}>Lento</button>
        {children}
      </div>
      {fallo && <p className="video-aviso" role="status">Sin conexión: el vídeo se verá al recuperarla.</p>}
    </div>
  )
}

/** Vídeo y, debajo, las dos posiciones quietas para comparar. */
export function Figura({ e }: { e: Ejercicio }) {
  return (
    <div className="figura">
      <Video key={e.id} e={e} />
      <div className="figura-par">
        {([1, 2] as const).map((n) => <figure key={n}><img src={rutaFoto(e.id, n)} alt={e.alt[n - 1]} width={640} height={480} /><figcaption>{n === 1 ? '1. Inicio' : '2. Final'}</figcaption></figure>)}
      </div>
    </div>
  )
}

export const MiniFigura = ({ id }: { id: string }) => <img className="mini-fig" src={rutaFoto(id, 2)} alt="" width={92} height={69} loading="lazy" />
