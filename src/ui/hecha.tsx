import { hoy } from '../datos/entorno.ts'
import { useFit } from '../datos/sesion.tsx'
import { formatear } from '../dominio/fechas.ts'
import type { SesionGuardada, Visita } from '../dominio/planificacion.ts'
import { Boton, Icono } from './base.tsx'

/** El gesto de dar una sesión por hecha: el mismo botón y las mismas palabras en toda la app. */
export function MarcarHecha({ sesion, lugar = 'gimnasio', despues }: { sesion: SesionGuardada; lugar?: Visita['lugar']; despues?: () => void }) {
  const { almacen } = useFit()
  return (
    <Boton ancho className="marcar" onClick={() => { almacen.marcarAsistencia(sesion.fecha, lugar, sesion.id); despues?.() }}>
      <span className="aro" aria-hidden="true"><Icono n="ok" t={15} /></span>Marcar como hecha{sesion.fecha < hoy() && ` el ${formatear(sesion.fecha, 'corto')}`}
    </Boton>
  )
}
