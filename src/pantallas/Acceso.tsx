import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { Slug } from '../dominio/tipos.ts'
import { pendientesDe } from '../datos/cola.ts'
import { ES_DEMO, NOMBRES } from '../datos/entorno.ts'
import { useAcceso } from '../datos/sesion.tsx'
import { Icono } from '../ui/base.tsx'
import { BarraDemo } from '../ui/marco.tsx'

export function Portada() {
  const { almacen, entrar } = useAcceso()
  const ir = useNavigate()
  const { state } = useLocation() as { state: { destino?: string } | null }
  useEffect(() => {
    document.title = 'FIT'
    const tema = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!tema) return
    const anterior = tema.content
    tema.content = '#eef4ff'
    return () => { tema.content = anterior }
  }, [])
  const abrir = (p: Slug) => {
    if (almacen?.cuenta.id !== p) entrar(p)
    void ir(state?.destino ?? '/hoy')
  }
  return (
    <div className="movil bienvenida">
      {ES_DEMO && <BarraDemo />}
      <main className="portada">
        <h1 className="marca"><img src={`${import.meta.env.BASE_URL}volumen/fit.png`} width="900" height="650" alt="FIT" fetchPriority="high" /></h1>
        <div className="perfiles" role="group" aria-label="Perfiles">
          {(['marina', 'jaime'] as const).map((p) => (
            <button key={p} type="button" className={`entrar de-${p}`} onClick={() => abrir(p)}>
              <span className="nombre">{NOMBRES[p]}</span>
              <span className="flecha" aria-hidden="true"><Icono n="der" t={19} /></span>
            </button>
          ))}
          {(['marina', 'jaime'] as const).filter((p) => pendientesDe(p) > 0).map((p) => <p key={p} className="peq aviso-perfil">{NOMBRES[p]} tiene cambios sin enviar en este móvil. Se enviarán cuando entre con conexión.</p>)}
        </div>
      </main>
    </div>
  )
}
