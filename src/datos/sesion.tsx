import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Slug } from '../dominio/tipos.ts'
import { Almacen, cuentaDe, type Cuenta, type Vista } from './almacen.ts'
import type { Backend } from './backend.ts'
import { BackendDemo } from './demo.ts'
import { esSlug, PREFIJO } from './entorno.ts'
import { BackendGoogle } from './google.ts'

const DENTRO = `${PREFIJO}:dentro`
const crearBackend = (persona: Slug): Backend => (__FIT_DEMO__ ? new BackendDemo(persona) : new BackendGoogle(import.meta.env.VITE_FIT_SERVIDOR!, persona))

interface Acceso {
  almacen: Almacen | null
  listo: boolean
  entrar: (persona: Slug) => void
  /** Vuelve a la portada. No borra nada del móvil. */
  salir: () => void
  /** Se acaba de salir a propósito: no hay enlace directo que recordar. */
  recienSalido: boolean
}
const Ctx = createContext<Acceso | null>(null)
export const useAcceso = (): Acceso => useContext(Ctx)!

/** Sin cuentas ni contraseñas: entrar es elegir de quién son los datos que se abren. */
export function ProveedorAcceso({ children }: { children: ReactNode }) {
  const [almacen, setAlmacen] = useState<Almacen | null>(null)
  const [listo, setListo] = useState(false)
  const [recienSalido, setRecienSalido] = useState(false)
  const abierto = useRef<Almacen | null>(null)
  const poner = useCallback((a: Almacen | null) => { abierto.current?.desconectar(); abierto.current = a; setAlmacen(a) }, [])

  const entrar = useCallback((persona: Slug) => {
    sessionStorage.setItem(DENTRO, persona)
    const a = new Almacen(crearBackend(persona), cuentaDe(persona))
    setRecienSalido(false)
    poner(a)
    void a.cargar().then(() => a.sincronizar()).catch(() => undefined)
  }, [poner])
  const salir = useCallback(() => { sessionStorage.removeItem(DENTRO); setRecienSalido(true); poner(null) }, [poner])

  // Recargar la misma pestaña no obliga a volver a la portada.
  useEffect(() => {
    let vivo = true
    queueMicrotask(() => {
      if (!vivo) return
      const dentro = sessionStorage.getItem(DENTRO)
      if (esSlug(dentro)) entrar(dentro)
      setListo(true)
    })
    return () => { vivo = false; poner(null) }
  }, [entrar, poner])

  const valor = useMemo<Acceso>(() => ({ almacen, listo, recienSalido, entrar, salir }), [almacen, listo, recienSalido, entrar, salir])
  return <Ctx value={valor}>{children}</Ctx>
}

/** Datos de quien ha entrado. Solo se usa dentro de las pantallas de una persona. */
export function useFit(): Vista & { almacen: Almacen; yo: Cuenta } {
  const { almacen } = useAcceso()
  if (!almacen) throw new Error('Pantalla sin persona elegida')
  const vista = useSyncExternalStore(almacen.suscribir, almacen.leer)
  return { ...vista, almacen, yo: almacen.cuenta }
}
