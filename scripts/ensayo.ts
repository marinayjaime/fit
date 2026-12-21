/**
 * Ensayo con Google de verdad y datos ficticios: una visita guardada en un móvil aparece en otro al entrar en el mismo perfil.
 * Uso: npm run ensayo -- https://script.google.com/macros/s/…/exec
 *
 * Solo funciona si el script tiene FECHA_DE_PRUEBA y la hoja está vacía: así no puede tocar los datos reales.
 * Con FIT_VER=si se ven los dos móviles en pantalla.
 */
import { build, preview } from 'vite'
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'
import { formatear } from '../src/dominio/fechas.ts'
import { TABLAS, type Fila, type Persona, type Peticion } from '../src/datos/motor.ts'
import { MARINA_FICTICIA } from '../tests/unidad/ejemplos.ts'

interface Opciones {
  navegador: Browser; app: string; servidor: string
  avisar: (paso: string) => void
  /** Para las pruebas: prepara la red de cada móvil. */
  preparar?: (c: BrowserContext) => Promise<void>
}
const exigir: (ok: boolean, texto: string) => asserts ok = (ok, texto) => { if (!ok) throw new Error(texto) }

export async function ensayar({ navegador, app, servidor, avisar, preparar }: Opciones): Promise<number> {
  let pasos = 0
  const hecho = (t: string) => avisar(`${++pasos}. ${t}`)
  const contextos: BrowserContext[] = []
  const movil = async (fecha: string | null): Promise<Page> => {
    const c = await navegador.newContext({ viewport: { width: 360, height: 740 }, locale: 'es-ES', timezoneId: 'Europe/Madrid' })
    contextos.push(c)
    await preparar?.(c)
    const p = await c.newPage()
    p.setDefaultTimeout(60_000)
    if (fecha) await p.clock.setFixedTime(`${fecha}T11:00:00Z`)
    await p.goto(app)
    return p
  }
  const pedir = (p: Page, persona: Persona | null, peticion?: Peticion) => p.evaluate(async ({ url, cuerpo }) => {
    const r = await fetch(url, cuerpo === null ? {} : { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo })
    return JSON.parse(await r.text()) as { ok: boolean; error?: string; fechaDePrueba?: string; tablas?: Record<string, Fila[]> }
  }, { url: servidor, cuerpo: persona ? JSON.stringify({ persona, peticion }) : null })
    .catch(() => { throw new Error('La dirección no responde como el script de FIT. Comprueba que acaba en /exec y que el acceso es «Cualquier usuario».') })
  const tablas = async (p: Page, persona: Persona) => {
    const x = await pedir(p, persona, { tipo: 'leer', tablas: Object.keys(TABLAS) })
    exigir(x.ok, `No se puede leer la hoja: ${x.error}`)
    return x.tablas!
  }
  const conDatos = (t: Record<string, Fila[]>) => Object.entries(t).filter(([, filas]) => filas.length).map(([n]) => n)
  const entrar = async (p: Page, nombre: string) => { await p.getByRole('button', { name: nombre, exact: true }).click(); await p.locator('h1').waitFor() }

  let limpiar: (() => Promise<void>) | null = null
  try {
    const aux = await movil(null)
    const estado = await pedir(aux, null)
    exigir(estado.ok, `El script responde, pero no está listo: ${estado.error}`)
    const fecha = estado.fechaDePrueba
    exigir(!!fecha, 'Falta FECHA_DE_PRUEBA en las propiedades del script. No se ha escrito nada: podría ser la hoja real.')
    hecho('El script responde y abre la hoja por su identificador')
    for (const p of ['marina', 'jaime'] as const) {
      const hay = conDatos(await tablas(aux, p))
      exigir(!hay.length, `La hoja no está vacía (${hay.join(', ')}). No se ha escrito nada: usa una hoja de pruebas nueva.`)
    }
    hecho('La hoja de pruebas está vacía')

    limpiar = async () => { const x = await pedir(aux, 'marina', { tipo: 'rpc', nombre: 'borrar_mis_datos', args: { p_ambito: 'todo' } }); exigir(x.ok, `No se han podido borrar los datos ficticios: ${x.error}`) }
    const listo = await pedir(aux, 'marina', { tipo: 'guardar', tabla: 'cuestionarios', fila: { confirmadas: MARINA_FICTICIA } })
    exigir(listo.ok, `No se puede escribir en la hoja: ${listo.error}`)

    const uno = await movil(fecha)
    await entrar(uno, 'Marina')
    await uno.getByRole('link', { name: 'Entreno', exact: true }).click()
    await uno.locator('.segmento label').filter({ hasText: 'Mes' }).click()
    await uno.getByRole('button', { name: new RegExp(`^${formatear(fecha, 'largo')}:`, 'i') }).click()
    await uno.getByRole('button', { name: 'Añadir entreno' }).click()
    await uno.getByRole('dialog').getByRole('button', { name: 'Caminar' }).click()
    await uno.getByLabel('Distancia (km)').fill('3')
    await uno.getByRole('button', { name: 'Guardar', exact: true }).click()
    await uno.locator('.segmento label').filter({ hasText: 'Mi semana' }).click()
    await uno.getByText('1 extra').first().waitFor()
    const limite = Date.now() + 60_000
    let visitas: Fila[] = []
    while (!visitas.length && Date.now() < limite) { visitas = (await tablas(aux, 'marina'))['visitas']!; if (!visitas.length) await aux.waitForTimeout(1500) }
    exigir(visitas.length === 1 && visitas[0]!['fecha'] === fecha, 'La visita guardada en el primer móvil no ha llegado a la hoja.')
    hecho('Primer móvil: Marina guarda una visita y llega a la hoja')

    const dos = await movil(fecha)
    const inicio = Date.now()
    await entrar(dos, 'Marina')
    await dos.getByRole('link', { name: 'Entreno', exact: true }).click()
    await dos.getByText('1 extra').first().waitFor()
    hecho(`Segundo móvil: al entrar con Marina aparece la visita (${((Date.now() - inicio) / 1000).toFixed(1)} s)`)
    exigir(!(await tablas(aux, 'jaime'))['visitas']!.length, 'La visita de Marina sale también en el perfil de Jaime.')
    hecho('En el perfil de Jaime no aparece')

    await limpiar()
    limpiar = null
    const quedan = conDatos(await tablas(aux, 'marina'))
    exigir(!quedan.length, `Quedan datos ficticios en: ${quedan.join(', ')}`)
    hecho('Datos ficticios borrados')
    return pasos
  } finally {
    await limpiar?.().catch(() => avisar('Aviso: pueden quedar datos ficticios en la hoja de pruebas.'))
    for (const c of contextos) await c.close()
  }
}

async function principal(): Promise<void> {
  const servidor = process.argv[2] ?? ''
  exigir(/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(servidor), 'Uso: npm run ensayo -- https://script.google.com/macros/s/…/exec')
  process.env['VITE_FIT_SERVIDOR'] = servidor
  const outDir = 'dist-prueba/ensayo'
  await build({ mode: 'produccion', logLevel: 'error', build: { outDir, emptyOutDir: true } })
  const web = await preview({ mode: 'produccion', logLevel: 'error', build: { outDir }, preview: { port: 4180, strictPort: true } })
  const navegador = await chromium.launch({ headless: process.env['FIT_VER'] !== 'si' })
  try {
    const n = await ensayar({ navegador, app: web.resolvedUrls!.local[0]!, servidor, avisar: (t) => console.log(t) })
    console.log(`\nEnsayo completo: ${n} pasos correctos.`)
  } finally { await navegador.close(); await web.close() }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch((e: unknown) => { console.error(`\nEl ensayo se ha detenido. ${e instanceof Error ? e.message.split('\n')[0] : String(e)}`); process.exitCode = 1 })
