import { Component, type ReactNode } from 'react'
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { ProveedorAcceso, useAcceso, useFit } from './datos/sesion.tsx'
import { Boton, Cargando } from './ui/base.tsx'
import { Marco } from './ui/marco.tsx'
import { Portada } from './pantallas/Acceso.tsx'
import { Cuestionario } from './pantallas/Cuestionario.tsx'
import { VistaPrevia } from './pantallas/VistaPrevia.tsx'
import { Hoy } from './pantallas/Hoy.tsx'
import { PantallaEntreno } from './pantallas/Entreno.tsx'
import { Sesion } from './pantallas/Sesion.tsx'
import { FichaEjercicio } from './pantallas/Ejercicio.tsx'
import { PantallaMenu } from './pantallas/Menu.tsx'
import { PropuestaMenu } from './pantallas/PropuestaMenu.tsx'
import { FichaReceta, Recetas } from './pantallas/Recetas.tsx'
import { Compra } from './pantallas/Compra.tsx'
import { Progreso } from './pantallas/Progreso.tsx'
import { Ajustes } from './pantallas/Ajustes.tsx'

export function App() {
  return (
    <Limite>
      <ProveedorAcceso>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Portada />} />
            <Route element={<Privado />}>
              <Route path="/cuestionario" element={<Cuestionario />} />
              <Route path="/vista-previa" element={<VistaPrevia />} />
              <Route path="/ejercicio/:id" element={<FichaEjercicio />} />
              <Route path="/ajustes" element={<Ajustes />} />
              <Route element={<ConPlan />}>
                <Route path="/hoy" element={<Hoy />} />
                <Route path="/entreno" element={<PantallaEntreno />} />
                <Route path="/sesion/:id" element={<Sesion />} />
                <Route path="/menu" element={<PantallaMenu />} />
                <Route path="/menu/propuesta" element={<PropuestaMenu />} />
                <Route path="/recetas" element={<Recetas />} />
                <Route path="/receta/:id" element={<FichaReceta />} />
                <Route path="/compra" element={<Compra />} />
                <Route path="/progreso" element={<Progreso />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </ProveedorAcceso>
    </Limite>
  )
}

/** Ninguna pantalla se monta sin haber elegido quién entra. El enlace directo se recuerda para después. */
function Privado() {
  const { almacen, listo, recienSalido } = useAcceso()
  const { pathname, search } = useLocation()
  if (!listo) return <Cargando />
  if (!almacen) return <Navigate to="/" replace state={recienSalido ? null : { destino: pathname + search }} />
  return <Marco key={almacen.cuenta.id}><Datos /></Marco>
}

function Datos() {
  const { carga, error, almacen } = useFit()
  const { salir } = useAcceso()
  if (carga === 'cargando') return <Cargando texto="Cargando tus datos…" />
  if (carga === 'error') return <Fallo titulo="No hemos podido cargar tus datos" texto={error ?? ''} accion={() => void almacen.cargar()} cambiar={salir} />
  return <Outlet />
}

function ConPlan() {
  const { datos } = useFit()
  return datos.confirmadas ? <Outlet /> : <Navigate to="/cuestionario" replace />
}

function Fallo({ titulo, texto, accion, cambiar }: { titulo: string; texto: string; accion?: () => void; cambiar?: () => void }) {
  return (
    <main className="cargando" role="alert"><div className="pila" style={{ maxWidth: 420 }}>
      <h1 style={{ fontSize: '2rem' }}>{titulo}</h1><p>{texto}</p>
      <Boton primario onClick={accion ?? (() => location.reload())}>Volver a intentarlo</Boton>
      {cambiar && <Boton onClick={cambiar}>Cambiar de persona</Boton>}
    </div></main>
  )
}

class Limite extends Component<{ children: ReactNode }, { roto: boolean }> {
  override state = { roto: false }
  static getDerivedStateFromError() { return { roto: true } }
  override render() { return this.state.roto ? <Fallo titulo="Algo ha fallado en esta pantalla" texto="Tus registros guardados siguen a salvo. Recarga para continuar." /> : this.props.children }
}
