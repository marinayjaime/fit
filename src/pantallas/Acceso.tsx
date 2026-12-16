import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Slug } from '../dominio/tipos.ts'
import { pendientesDe } from '../datos/cola.ts'
import { ES_DEMO, NOMBRES } from '../datos/entorno.ts'
import { useAcceso } from '../datos/sesion.tsx'
import { BarraDemo } from '../ui/marco.tsx'

export function Portada() {
  const { almacen, entrar } = useAcceso()
  const ir = useNavigate()
  const { state } = useLocation() as { state: { destino?: string } | null }
  useEffect(() => { document.title = 'FIT' }, [])
  const abrir = (p: Slug) => {
    if (almacen?.cuenta.id !== p) entrar(p)
    void ir(state?.destino ?? '/hoy')
  }
  return (
    <div className="movil bienvenida">
      {ES_DEMO && <BarraDemo />}
      <main className="portada">
        <h1 className="marca"><img src={`${import.meta.env.BASE_URL}volumen/fit.png`} width="900" height="650" alt="FIT" /></h1>
        <div className="perfiles">
          <h2>¿Quién entrena hoy?</h2>
          {(['marina', 'jaime'] as const).map((p) => (
            <button key={p} type="button" className="entrar" onClick={() => abrir(p)}>
              Entrar con {NOMBRES[p]}
            </button>
          ))}
        </div>
        {(['marina', 'jaime'] as const).filter((p) => pendientesDe(p) > 0).map((p) => <p key={p} className="peq suave">{NOMBRES[p]} tiene cambios sin enviar en este móvil. Se enviarán cuando entre con conexión.</p>)}
      </main>
    </div>
  )
}
