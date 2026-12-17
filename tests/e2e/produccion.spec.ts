import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { elegirDelMenu, verCompra, confirmar, JAIME_FICTICIO, MARINA_FICTICIA, NOMBRE, abrirMenu, responder, type Perfil } from './ayudas.ts'
import { movil, Red } from './red.ts'

const entrar = async (p: Page, quien: Perfil) => { await p.goto('./'); await p.getByRole('button', { name: NOMBRE[quien], exact: true }).click() }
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
  await expect(page.getByRole('button', { name: 'Marina', exact: true })).toBeVisible()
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
  await expect(j.locator('.portada-dia')).toContainText('Lunes, 21 de diciembre')
  // La compra que sale del menú de Marina aparece en el móvil de Jaime, y lo que marca vuelve al de Marina.
  await j.goto('./#/compra')
  await elegirDelMenu(j, 1)
  await verCompra(j, 'En el súper')
  const primero = j.getByRole('checkbox').first()
  const nombre = (await primero.innerText()).split('\n')[0]!
  await primero.click()
  await expect(j.getByRole('checkbox', { name: nombre, checked: true })).toBeVisible()
  await m.goto('./#/compra')
  await m.reload()
  await verCompra(m, 'En el súper')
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
  await expect(m.getByRole('heading', { name: 'Sesión hecha' })).toBeVisible()
  await expect(m.getByText(/Pendiente de sincronizar/)).toHaveCount(0)
  await expect.poll(() => ['entrenos', 'series', 'visitas'].map((t) => (red.google.hojas.get(t)?.getLastRow() ?? 0) - 1)).toEqual([1, 1, 1])
  expect(red.google.hojas.get('visitas')!.celdas[1]!.slice(1, 4)).toEqual(['marina', '2026-12-22', 'gimnasio'])

  // Móvil nuevo, sin nada guardado: todo vuelve desde la hoja.
  const cn = await browser.newContext({ viewport: { width: 360, height: 740 } })
  await red.conectar(cn)
  const n = await movil(cn, red, DIA)
  await entrar(n, 'marina')
  await expect(n.locator('.portada-dia')).toContainText('Hecha hoy')
  await n.goto('./#/progreso')
  await expect(n.getByRole('region', { name: 'Entrenos hechos' }).locator('li')).toHaveCount(1)
  for (const c of [cm, cj, cn]) await c.close()
})

test('si al confirmar falla solo el menú, se ve igualmente y se guarda después', async ({ context }) => {
  const red = new Red()
  red.sinMenu = true
  await red.conectar(context)
  const p = await movil(context, red, ANTES)
  await entrar(p, 'marina')
  await responder(p, MARINA_FICTICIA)
  await confirmar(p)
  await expect(p.getByText(/Pendiente de sincronizar: 1 cambio/)).toBeVisible()
  await expect(p.locator('.evento.comida').first(), 'los platos se ven aunque falte guardarlos').toBeVisible()
  expect(red.google.hojas.get('asignaciones')?.getLastRow() ?? 0).toBeLessThan(2)
  red.sinMenu = false
  await p.getByRole('button', { name: 'Sincronizar' }).click()
  await expect(p.getByText(/Pendiente de sincronizar/)).toHaveCount(0)
  await expect.poll(() => red.google.hojas.get('asignaciones')?.getLastRow() ?? 0).toBeGreaterThan(2)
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
    // Con la hoja lenta, el aviso sigue hasta que contesta: cuando desaparece, ya están las dos.
    red.esperaMs = 900
    red.estado = 'bien'; await context.setOffline(false)
    const aviso = (p: Page) => p.getByText(/Pendiente de sincronizar|Enviando · queda/)
    await expect(a.getByText(/Enviando · queda/)).toBeVisible()
    await expect(aviso(a)).toHaveCount(0, { timeout: 20_000 })
    expect(red.marcas(), 'al quitar el aviso no queda nada por enviar').toBe(2)
    await expect(aviso(b)).toHaveCount(0, { timeout: 20_000 })
    expect(red.marcas()).toBe(2)
    for (const p of [a, b]) { await p.reload(); await expect(p.getByText('2 visitas al gimnasio').first()).toBeVisible() }
    expect(red.marcas(), 'recargar no las repite').toBe(2)
    expect(red.google.hojas.get('visitas')!.celdas.slice(1, 3).map((f) => f[2]).sort()).toEqual(['2026-12-21', '2026-12-22'])
  })

  test('con red, hacer cambios seguidos no enseña ningún aviso; solo si la hoja se atasca', async ({ context }) => {
    test.setTimeout(90_000)
    const p = await preparar(context)
    // Cada vez que sale un aviso, aunque sea un momento, queda apuntado.
    await p.evaluate(() => {
      const vistos: string[] = []
      Object.assign(window, { vistos })
      new MutationObserver(() => document.querySelectorAll('.aviso-red').forEach((x) => vistos.push(x.textContent))).observe(document.body, { childList: true, subtree: true, characterData: true })
    })
    const vistos = () => p.evaluate(() => (window as unknown as { vistos: string[] }).vistos)
    await p.evaluate(() => { location.hash = '#/entreno' })
    // Google tarda unos segundos en cada cambio: es lo normal.
    red.esperaMs = 4000
    for (const dia of ['lunes, 21 de diciembre', 'martes, 22 de diciembre']) { await visitaLibre(p, dia); await p.waitForTimeout(1500) }
    await expect.poll(() => red.marcas(), { timeout: 20_000 }).toBe(2)
    await p.waitForTimeout(4500)
    expect(await vistos()).toEqual([])
    // Un cambio que no sale en mucho rato sí se cuenta, y se quita al guardarse.
    red.esperaMs = 24_000
    await p.getByRole('list', { name: 'Días de la semana' }).getByRole('button', { name: /lunes, 21 de diciembre:/i }).click()
    await p.getByRole('button', { name: 'Apuntar otro entreno' }).click()
    await p.getByRole('button', { name: /^Guardar (otra )?visita$/ }).click()
    await expect(p.getByText('Enviando · queda 1 cambio')).toBeVisible({ timeout: 23_000 })
    await expect(p.locator('.aviso-red')).toHaveCount(0, { timeout: 15_000 })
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
