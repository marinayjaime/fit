import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { GoogleFalso } from '../datos/google-falso.ts'
import { abrirPasillos, confirmar, JAIME_FICTICIO, MARINA_FICTICIA, NOMBRE, abrirMenu, responder, type Perfil } from './ayudas.ts'

/** Compilación de producción contra el google-apps-script.gs real, con una hoja de cálculo simulada. */
interface Enviado { persona: string; tipo: string; nombre?: string }
class Red {
  readonly google = new GoogleFalso()
  readonly enviado: Enviado[] = []
  estado: 'bien' | 'cortada' | 'error-de-google' = 'bien'
  esperaMs = 0
  sinMenu = false
  fallos = 0
  async conectar(c: BrowserContext): Promise<void> {
    await c.route('https://script.google.com/**', async (r) => {
      if (this.estado === 'cortada') return r.abort('internetdisconnected')
      if (this.estado === 'error-de-google') this.fallos++
      if (this.estado === 'error-de-google') return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html>Se ha producido un error</html>' })
      const cuerpo = r.request().postData()!
      const { persona, peticion } = JSON.parse(cuerpo) as { persona: string; peticion: { tipo: string; nombre?: string } }
      if (this.sinMenu && peticion.nombre === 'aplicar_menu') return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html>Se ha producido un error</html>' })
      this.enviado.push({ persona, tipo: peticion.tipo, ...(peticion.nombre ? { nombre: peticion.nombre } : {}) })
      const texto = this.google.post(cuerpo)
      if (this.esperaMs) await new Promise((s) => setTimeout(s, this.esperaMs))
      return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: texto }).catch(() => undefined)
    })
  }
  marcas(): number { return this.enviado.filter((x) => x.nombre === 'marcar_asistencia').length }
}
async function movil(c: BrowserContext, red: Red, instante: string): Promise<Page> {
  red.google.ahora = instante
  const p = await c.newPage()
  await p.clock.setFixedTime(instante)
  return p
}
const entrar = async (p: Page, quien: Perfil) => { await p.goto('./'); await p.getByRole('button', { name: `Entrar con ${NOMBRE[quien]}` }).click() }
const visitaLibre = async (page: Page, dia: string) => {
  await page.getByRole('list', { name: 'Días de la semana' }).getByRole('button', { name: new RegExp(`${dia}:`, 'i') }).click()
  await page.getByRole('button', { name: 'Apuntar un entreno' }).click()
  await page.getByRole('button', { name: 'Guardar visita' }).click()
}
const ANTES = '2026-12-16T10:00:00Z', DIA = '2026-12-22T11:00:00Z'

test('al abrir no hay demo ni se llama a nadie hasta elegir persona', async ({ page }) => {
  const externas: string[] = []
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4174/')) externas.push(r.url()) })
  await page.goto('./#/progreso')
  await expect(page.getByRole('button', { name: 'Entrar con Marina' })).toBeVisible()
  await expect(page.getByText('DEMO')).toHaveCount(0)
  expect(externas).toEqual([])
})

test('dos móviles: cuestionario, plan, menú y compra compartidos, entreno y progreso en la hoja', async ({ browser }) => {
  test.setTimeout(150_000)
  const red = new Red()
  const [cm, cj] = [await browser.newContext({ viewport: { width: 360, height: 740 } }), await browser.newContext({ viewport: { width: 360, height: 740 } })]
  for (const c of [cm, cj]) await red.conectar(c)
  const m = await movil(cm, red, ANTES), j = await movil(cj, red, ANTES)
  await entrar(m, 'marina')
  await responder(m, MARINA_FICTICIA)
  await confirmar(m)
  await abrirMenu(m)
  await entrar(j, 'jaime')
  await expect(j.getByText('Pregunta 1 de 11'), 'cada persona empieza por sus preguntas').toBeVisible()
  await responder(j, JAIME_FICTICIO)
  await confirmar(j)
  await expect(j.getByText('0 de 3 sesiones')).toBeVisible()
  // La compra que sale del menú de Marina aparece en el móvil de Jaime, y lo que marca vuelve al de Marina.
  await j.goto('./#/compra')
  await abrirPasillos(j)
  const primero = j.getByRole('checkbox').first()
  const nombre = (await primero.innerText()).split('\n')[0]!
  await primero.click()
  await expect(j.getByRole('checkbox', { name: nombre, checked: true })).toBeVisible()
  await m.goto('./#/compra')
  await m.reload()
  await abrirPasillos(m)
  await expect(m.getByRole('checkbox', { name: nombre, checked: true })).toBeVisible()

  for (const [c, p] of [[m, 'marina']] as const) {
    red.google.ahora = DIA
    await c.clock.setFixedTime(DIA)
    await entrar(c, p)
  }
  await m.getByRole('link', { name: 'Empezar entrenamiento' }).click()
  await m.getByRole('button', { name: 'Empezar entrenamiento' }).click()
  await m.getByRole('button', { name: /^Marcar hecha la serie 1/ }).first().click()
  await m.getByRole('button', { name: 'Finalizar entrenamiento' }).click()
  await expect(m.getByRole('heading', { name: 'Asistencia marcada' })).toBeVisible()
  await expect(m.getByText(/Pendiente de sincronizar/)).toHaveCount(0)
  await expect.poll(() => ['entrenos', 'series', 'visitas'].map((t) => (red.google.hojas.get(t)?.getLastRow() ?? 0) - 1)).toEqual([1, 1, 1])
  expect(red.google.hojas.get('visitas')!.celdas[1]!.slice(1, 4)).toEqual(['marina', '2026-12-22', 'gimnasio'])

  // Móvil nuevo, sin nada guardado: todo vuelve desde la hoja.
  const cn = await browser.newContext({ viewport: { width: 360, height: 740 } })
  await red.conectar(cn)
  const n = await movil(cn, red, DIA)
  await entrar(n, 'marina')
  await expect(n.getByText('1 de 2 sesiones')).toBeVisible()
  await n.goto('./#/progreso')
  await expect(n.getByRole('region', { name: 'Entrenos hechos' }).locator('li')).toHaveCount(1)
  for (const c of [cm, cj, cn]) await c.close()
})

test('si al confirmar falla solo el menú, el plan queda hecho y el menú se guarda después', async ({ context }) => {
  const red = new Red()
  red.sinMenu = true
  await red.conectar(context)
  const p = await movil(context, red, ANTES)
  await entrar(p, 'marina')
  await responder(p, MARINA_FICTICIA)
  await confirmar(p)
  await expect(p.getByText('Falta guardar tu menú.')).toBeVisible()
  await expect(p.getByText('Aún no hay nada en la lista')).toBeVisible()
  red.sinMenu = false
  await p.getByRole('link', { name: 'Ver el menú propuesto' }).click()
  await p.getByRole('button', { name: 'Usar este menú' }).click()
  await expect(p.getByRole('article', { name: 'Comida' })).toBeVisible()
  await p.getByRole('link', { name: /^Ver lista de la compra/ }).click()
  await expect(p.getByText(/Faltan \d+ de \d+/)).toBeVisible()
})

test.describe('con el plan de Marina hecho', () => {
  let red: Red
  const preparar = async (c: BrowserContext): Promise<Page> => {
    red = new Red()
    await red.conectar(c)
    const p = await movil(c, red, DIA)
    red.google.post(JSON.stringify({ persona: 'marina', peticion: { tipo: 'guardar', tabla: 'cuestionarios', fila: { confirmadas: MARINA_FICTICIA } } }))
    await entrar(p, 'marina')
    await expect(p).toHaveURL(/#\/hoy$/)
    await expect(p.getByRole('heading', { level: 1 })).toBeVisible()
    await p.evaluate(() => navigator.serviceWorker.ready)
    return p
  }

  test('dos pestañas sin conexión: nada se pierde y se envía una sola vez', async ({ context }) => {
    const a = await preparar(context)
    const b = await movil(context, red, DIA)
    await entrar(b, 'marina')
    for (const p of [a, b]) { await p.goto('./#/entreno'); await p.reload(); await expect(p.getByRole('heading', { level: 1 })).toHaveText('Entreno') }
    red.estado = 'cortada'; await context.setOffline(true)
    await visitaLibre(a, 'lunes, 21 de diciembre')
    await visitaLibre(b, 'martes, 22 de diciembre')
    for (const p of [a, b]) await expect(p.getByText('2 visitas al gimnasio').first(), 'cada pestaña ve lo de la otra').toBeVisible()
    for (const p of [a, b]) { await p.reload(); await expect(p.getByText('Pendiente de sincronizar: 2 cambios')).toBeVisible() }
    expect(red.marcas()).toBe(0)
    red.estado = 'bien'; await context.setOffline(false)
    for (const p of [a, b]) await expect(p.getByText(/Pendiente de sincronizar/)).toHaveCount(0, { timeout: 20_000 })
    expect(red.marcas()).toBe(2)
    expect(red.google.hojas.get('visitas')!.celdas.slice(1, 3).map((f) => f[2]).sort()).toEqual(['2026-12-21', '2026-12-22'])
  })

  test('abrir en modo avión enseña lo guardado y deja registrar', async ({ context }) => {
    const a = await preparar(context)
    await a.goto('./#/entreno')
    await a.reload()
    await expect(a.getByRole('heading', { level: 1 })).toHaveText('Entreno')
    red.estado = 'cortada'; await context.setOffline(true)
    await a.close()
    const b = await movil(context, red, DIA)
    await entrar(b, 'marina')
    await expect(b).toHaveURL(/#\/hoy$/, { timeout: 4000 })
    await b.goto('./#/entreno')
    await visitaLibre(b, 'lunes, 21 de diciembre')
    await expect(b.getByText(/Pendiente de sincronizar/)).toBeVisible()
  })

  test('si Google falla se conserva lo registrado y se envía al volver', async ({ context }) => {
    const p = await preparar(context)
    await p.goto('./#/entreno')
    red.estado = 'error-de-google'
    await visitaLibre(p, 'lunes, 21 de diciembre')
    await expect(p.getByText('Pendiente de sincronizar: 1 cambio')).toBeVisible()
    expect(red.fallos).toBeGreaterThan(0)
    red.estado = 'bien'
    await p.getByRole('button', { name: 'Sincronizar' }).click()
    await expect(p.getByText(/Pendiente de sincronizar/)).toHaveCount(0)
    await expect.poll(() => red.google.hojas.get('visitas')?.getLastRow()).toBe(2)
  })

  test('aunque la hoja tarde, al volver a abrir se ve al momento lo último', async ({ context }) => {
    const p = await preparar(context)
    red.esperaMs = 3000
    await p.reload()
    await expect(p.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 2000 })
    await expect(p.getByText('Sin conexión.')).toHaveCount(0)
  })
})
