import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'

// ───────────── Iconos (trazo propio) ─────────────
const TRAZOS = {
  hoy: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z',
  entreno: 'M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12',
  progreso: 'M4 20h16M6 16l4-5 3 3 5-7',
  papelera: 'M4 7h16M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3', lapiz: 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
  izq: 'm15 5-7 7 7 7', der: 'm9 5 7 7-7 7', cerrar: 'M6 6l12 12M18 6 6 18', ok: 'm5 12.500 4.500 4.500L19 7.500',
  aviso: 'M12 4 2.500 20h19L12 4ZM12 10v4M12 17h.010', red: 'M3 3l18 18M5 12a10 10 0 0 1 4-2.500M15 9.800a10 10 0 0 1 4 2.200M8.500 15.500a5 5 0 0 1 7 0M12 19h.010', refrescar: 'M20 5v5h-5M4 19v-5h5M19 10a7.500 7.500 0 0 0-13-3M5 14a7.500 7.500 0 0 0 13 3',
  reloj: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  calendario: 'M5 6h14v14H5zM5 10.500h14M9 3.500v4M15 3.500v4', saltar: 'M6 6l8 6-8 6V6ZM18 6v12',
  mas: 'M12 5v14M5 12h14', usuario: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.500 20.500c.7-4 3.700-6 7.500-6s6.800 2 7.500 6', pausa: 'M9 5v14M15 5v14', play: 'M8 5.500v13l10.500-6.500L8 5.500Z',
} as const
export type NombreIcono = keyof typeof TRAZOS
export function Icono({ n, t = 22, lleno = false }: { n: NombreIcono; t?: number; lleno?: boolean }) {
  return <svg width={t} height={t} viewBox="0 0 24 24" fill={lleno ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={n === 'ok' ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d={TRAZOS[n]} /></svg>
}

export function Boton({ primario, peligro, ancho, chico, texto, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { primario?: boolean; peligro?: boolean; ancho?: boolean; chico?: boolean; texto?: boolean }) {
  return <button type="button" {...p} className={claseBoton({ primario, peligro, ancho, chico, texto }, className)} />
}
export function claseBoton(x: { primario?: boolean | undefined; peligro?: boolean | undefined; ancho?: boolean | undefined; chico?: boolean | undefined; texto?: boolean | undefined }, extra = ''): string {
  return ['boton', ...Object.entries(x).filter(([, v]) => v).map(([k]) => k), extra].filter(Boolean).join(' ')
}

/** Diálogo modal nativo: atrapa el foco, cierra con Escape y devuelve el foco al abrir. */
export function Hoja({ titulo, abierta, cerrar, children }: { titulo: string; abierta: boolean; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titular = useRef<HTMLHeadingElement>(null)
  const id = useId()
  useEffect(() => {
    const d = ref.current
    if (!d) return
    // El foco va al título: si cayera en la X, el móvil le pintaría un recuadro alrededor.
    if (abierta && !d.open) { d.showModal(); titular.current?.focus() }
    if (!abierta && d.open) d.close()
  }, [abierta])
  if (!abierta) return null
  return (
    <dialog ref={ref} className="hoja" aria-labelledby={id} onCancel={(e) => { e.preventDefault(); cerrar() }} onClick={(e) => { if (e.target === ref.current) cerrar() }}>
      <div className="hoja-cab"><h2 id={id} ref={titular} tabIndex={-1}>{titulo}</h2><button type="button" onClick={cerrar} aria-label="Cerrar"><Icono n="cerrar" /></button></div>
      <div className="hoja-cuerpo">{children}</div>
    </dialog>
  )
}

export function Confirmar({ titulo, abierta, cerrar, aceptar, si, peligro, children }: { titulo: string; abierta: boolean; cerrar: () => void; aceptar: () => void; si: string; peligro?: boolean; children: ReactNode }) {
  return (
    <Hoja titulo={titulo} abierta={abierta} cerrar={cerrar}>
      <div className="pila">{children}</div>
      <div className="pila g6">
        <Boton primario peligro={!!peligro} ancho onClick={aceptar}>{si}</Boton>
        <Boton ancho onClick={cerrar}>Cancelar</Boton>
      </div>
    </Hoja>
  )
}

export function Contador({ valor, min, max, paso = 1, cambiar, etiqueta, texto }: { valor: number; min: number; max: number; paso?: number; cambiar: (n: number) => void; etiqueta: string; texto?: string }) {
  const poner = (n: number) => cambiar(Math.min(max, Math.max(min, Math.round(n * 100) / 100)))
  return (
    <div className="paso-num" role="group" aria-label={etiqueta}>
      <button type="button" aria-label={`Menos: ${etiqueta}`} disabled={valor <= min} onClick={() => poner(valor - paso)}>−</button>
      <output aria-live="polite">{valor < min ? '—' : texto ?? valor.toLocaleString('es-ES')}</output>
      <button type="button" aria-label={`Más: ${etiqueta}`} disabled={valor >= max} onClick={() => poner(valor + paso)}>+</button>
    </div>
  )
}

/** Un número grande con su barra: se arrastra o se ajusta con los botones. Hasta que se elige no hay valor, y la barra lo dice. */
export function Medidor({ etiqueta, valor, min, max, paso, inicio, unidad, cambiar }: { etiqueta: string; valor: number; min: number; max: number; paso: number; inicio: number; unidad: string; cambiar: (n: number) => void }) {
  const hay = valor >= min
  const poner = (v: number) => cambiar(Math.min(max, Math.max(min, v)))
  const mueve = (d: number) => poner(hay ? valor + d : inicio)
  // El navegador no avisa si se elige justo donde ya estaba la barra, en el mínimo.
  const elegirMinimo = (e: { currentTarget: HTMLInputElement }) => { if (!hay) poner(Number(e.currentTarget.value)) }
  const parte = hay ? ((valor - min) / Math.max(1, max - min)) * 100 : 0
  return (
    <div className="medidor" role="group" aria-label={etiqueta}>
      <div className="medidor-cab"><span aria-hidden="true">{etiqueta}</span><output aria-live="polite">{hay ? <>{valor} <small>{unidad}</small></> : <small>Elige los minutos</small>}</output></div>
      <div className={`medidor-barra${hay ? '' : ' sin-elegir'}`}>
        <button type="button" aria-label={`Menos: ${etiqueta}`} disabled={!hay || valor <= min} onClick={() => mueve(-paso)}>−</button>
        <input type="range" aria-label={`${etiqueta}, en minutos`} aria-valuetext={hay ? `${valor} ${unidad}` : 'Sin elegir'} min={min} max={max} step={paso} value={hay ? valor : min} style={{ ['--parte' as string]: `${parte}%` }} onChange={(e) => poner(Number(e.target.value))}
          onClick={elegirMinimo} onKeyUp={(e) => { if (/^(Arrow|Home|End|Page|Enter| )/.test(e.key)) elegirMinimo(e) }} />
        <button type="button" aria-label={`Más: ${etiqueta}`} disabled={hay && valor >= max} onClick={() => mueve(paso)}>+</button>
      </div>
    </div>
  )
}

/** Números grandes para elegir uno, siempre con el mismo tamaño. */
export function Numeros({ etiqueta, valor, opciones, cambiar }: { etiqueta: string; valor: number; opciones: { n: number; voz: string; texto?: string }[]; cambiar: (n: number) => void }) {
  const nombre = useId()
  // Que no quede un número solo en la última fila.
  const cuantos = opciones.filter((o) => !o.texto).length
  const columnas = cuantos === 5 ? 5 : cuantos === 6 ? 3 : 4
  return (
    <fieldset><legend className="solo-lector">{etiqueta}</legend>
      <div className="numeros" style={{ ['--col' as string]: columnas }}>{opciones.map((o) => <label key={o.n} className={o.texto ? 'largo' : ''}><input type="radio" name={nombre} aria-label={o.voz} checked={valor === o.n} onChange={() => cambiar(o.n)} /><span aria-hidden="true">{o.texto ?? o.n}</span></label>)}</div>
    </fieldset>
  )
}

export function Segmento<T extends string>({ etiqueta, valor, opciones, cambiar }: { etiqueta: string; valor: T; opciones: { id: T; nombre: ReactNode }[]; cambiar: (v: T) => void }) {
  const nombre = useId()
  return (
    <fieldset className="pila g6">
      <legend className="etq" style={{ marginBottom: 6 }}>{etiqueta}</legend>
      <div className="segmento">
        {opciones.map((o) => <label key={o.id}><input type="radio" name={nombre} checked={valor === o.id} onChange={() => cambiar(o.id)} /><span>{o.nombre}</span></label>)}
      </div>
    </fieldset>
  )
}

const volumen = (n: string) => `volumen/${n}.png`
const foto = (id: string) => `videos/${id}-2.webp`
const dibujoOpcion: Record<string, string> = {
  peso: foto('marcha-sitio'), habito: foto('caminar-cinta'), fuerza: volumen('fuerza'), resistencia: foto('bici-estatica'),
  empiezo: foto('sentadilla-banco'), retomando: foto('step-up'), 'a-veces': foto('prensa-piernas'), regular: foto('sentadilla-goblet'),
}

export function Opciones<T extends string>({ etiqueta, valor, opciones, cambiar, oculta }: { etiqueta: string; valor: T | null; opciones: { id: T; nombre: string; efecto?: string }[]; cambiar: (v: T) => void; oculta?: boolean }) {
  const nombre = useId()
  return (
    <fieldset>
      <legend className={oculta ? 'solo-lector' : 'etq'} style={{ marginBottom: 8 }}>{etiqueta}</legend>
      <div className="opciones">
        {opciones.map((o) => (
          <label key={o.id} className="opcion">
            <input type="radio" name={nombre} checked={valor === o.id} onChange={() => cambiar(o.id)} />
            {dibujoOpcion[o.id] && <img className="opcion-3d" alt="" src={`${import.meta.env.BASE_URL}${dibujoOpcion[o.id]}`}/>}
            <span><strong>{o.nombre}</strong>{o.efecto && !dibujoOpcion[o.id] && <span className="peq suave">{o.efecto}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Campo({ etiqueta, ayuda, error, children }: { etiqueta: string; ayuda?: ReactNode; error?: string | null; children: (p: { id: string; 'aria-describedby': string | undefined; 'aria-invalid': boolean }) => ReactNode }) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      {children({ id, 'aria-describedby': error ? `${id}-e` : ayuda ? `${id}-a` : undefined, 'aria-invalid': !!error })}
      {ayuda && <p className="ayuda" id={`${id}-a`}>{ayuda}</p>}
      {error && <p className="error" id={`${id}-e`} role="alert">{error}</p>}
    </div>
  )
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return <div className="ficha pila g6" style={{ borderStyle: 'dashed', boxShadow: 'none' }}><h3>{titulo}</h3>{children}</div>
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return <div className="cargando" role="status"><p className="titular" style={{ fontSize: '1.6rem', fontWeight: 800 }}>{texto}</p></div>
}

export function NavSemana({ texto, sub, antes, despues }: { texto: string; sub?: string; antes?: (() => void) | undefined; despues?: (() => void) | undefined }) {
  return (
    <div className="semana-nav">
      <button type="button" aria-label="Semana anterior" disabled={!antes} onClick={antes}><Icono n="izq" /></button>
      <div aria-live="polite"><h2 style={{ fontSize: '1.45rem' }}>{texto}</h2>{sub && <p className="peq suave">{sub}</p>}</div>
      <button type="button" aria-label="Semana siguiente" disabled={!despues} onClick={despues}><Icono n="der" /></button>
    </div>
  )
}
