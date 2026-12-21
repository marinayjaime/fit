import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { apuntarLibre, confirmar, JAIME_FICTICIO, MARINA_FICTICIA, NOMBRE, responder, type Perfil } from './ayudas.ts'
import { movil, Red } from './red.ts'

const entrar = async (p: Page, quien: Perfil) => { await p.goto('./'); await p.getByRole('button', { name: NOMBRE[quien], exact: true }).click() }
const ANTES = '2026-12-16T10:00:00Z', DIA = '2026-12-22T11:00:00Z'

test('al abrir no hay demo ni se llama a nadie hasta elegir persona', async ({ page }) => {
  const externas: string[] = []
  page.on('request', (r) => { if (!r.url().startsWith('http://localhost:4174/')) externas.push(r.url()) })
  await page.goto('./#/progreso')
  await expect(page.getByRole('button', { name: 'Marina', exact: true })).toBeVisible()
  await expect(page.getByText('DEMO')).toHaveCount(0)
  expect(externas).toEqual([])
})

test('dos móviles: cada persona con su cuestionario y su plan, y el entreno y el progreso en la hoja', async ({ browser }) => {
  test.setTimeout(150_000)
  const red = new Red()
  const [cm, cj] = [await browser.newContext({ viewport: { width: 360, height: 740 } }), await browser.newContext({ viewport: { width: 360, height: 740 } })]
  for (const c of [cm, cj]) await red.conectar(c)
  const m = await movil(cm, red, ANTES), j = await movil(cj, red, ANTES)
  await entrar(m, 'marina')
  await responder(m, MARINA_FICTICIA)
  await confirmar(m)
  await entrar(j, 'jaime')
  await expect(j.getByText('Pregunta 1 de 6'), 'cada persona empieza por sus preguntas').toBeVisible()
  await responder(j, JAIME_FICTICIO)
  await confirmar(j)
  await expect(j.locator('.portada-dia')).toContainText('Lunes, 21 de diciembre')
  // Cada cual ve lo suyo, y la app no escribe nada de comida en la hoja.
  await m.reload()
  await expect(m.locator('.portada-dia')).toContainText('Martes, 22 de diciembre')
  for (const t of ['menu_comidas', 'preparaciones', 'asignaciones', 'compra_articulos', 'cocina_preferencias', 'propuestas_menu']) expect((red.google.hojas.get(t)?.getLastRow() ?? 1) - 1, t).toBeLessThanOrEqual(0)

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
    await apuntarLibre(a, 'lunes, 21 de diciembre')
    await apuntarLibre(b, 'martes, 22 de diciembre')
    for (const p of [a, b]) await expect(p.getByText('2 extras').first(), 'cada pestaña ve lo de la otra').toBeVisible()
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
    for (const p of [a, b]) { await p.reload(); await expect(p.getByText('2 extras').first()).toBeVisible() }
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
    for (const dia of ['lunes, 21 de diciembre', 'martes, 22 de diciembre']) { await apuntarLibre(p, dia); await p.waitForTimeout(1500) }
    await expect.poll(() => red.marcas(), { timeout: 20_000 }).toBe(2)
    await p.waitForTimeout(4500)
    expect(await vistos()).toEqual([])
    // Un cambio que no sale en mucho rato sí se cuenta, y se quita al guardarse.
    red.esperaMs = 24_000
    await p.getByRole('list', { name: 'Días de la semana' }).getByRole('button', { name: /lunes, 21 de diciembre:/i }).click()
    await p.getByRole('button', { name: 'Añadir otro entreno' }).click()
    await p.getByRole('dialog').getByRole('button', { name: 'Correr' }).click()
    await p.getByLabel('Distancia (km)').fill('4')
    await p.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(p.getByText('Enviando · queda 1 cambio')).toBeVisible({ timeout: 23_000 })
    await expect(p.locator('.aviso-red')).toHaveCount(0, { timeout: 15_000 })
  })

  test('un entreno programado se mueve y se elimina en la hoja, y sigue así al recargar', async ({ context }) => {
    const p = await preparar(context)
    const mes = p.getByRole('group', { name: 'diciembre 2026' })
    const dia = (d: string) => mes.getByRole('button', { name: new RegExp(`^${d}:`) })
    const programar = p.locator('.agenda-dia').getByRole('button', { name: 'Programar entreno' })
    const guardado = async () => { await expect(p.locator('.aviso-red')).toHaveCount(0, { timeout: 15_000 }); await expect(p.locator('.toast.error')).toHaveCount(0) }
    // El primer día libre que queda esta semana.
    let libre = ''
    for (const d of ['miércoles, 23', 'jueves, 24', 'viernes, 25', 'sábado, 26', 'domingo, 27'].map((x) => `${x} de diciembre`)) {
      await dia(d).click()
      if (await programar.count()) { libre = d; break }
    }
    expect(libre).not.toBe('')
    await programar.click()
    await p.getByRole('dialog', { name: 'Programar entreno' }).getByRole('button', { name: 'Correr' }).click()
    await p.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(dia(libre).locator('.marca.plan')).toHaveCount(1)
    await guardado()
    // Se mueve a otro día libre: en la hoja se quita y se vuelve a poner, sin quedar protegido.
    await p.locator('.eventos').getByRole('button', { name: /^Correr/ }).click()
    await p.getByRole('dialog').getByRole('button', { name: 'Mover sesión' }).click()
    const destino = p.getByRole('dialog', { name: 'Mover sesión' }).getByRole('button', { name: /\. Libre$/ }).last()
    const nuevo = ((await destino.getAttribute('aria-label')) ?? '').replace('. Libre', '').toLowerCase()
    await destino.click()
    await expect(dia(nuevo).locator('.marca.plan')).toHaveCount(1)
    await expect(dia(libre).locator('.marca.plan')).toHaveCount(0)
    await guardado()
    await p.reload()
    await expect(dia(nuevo).locator('.marca.plan')).toHaveCount(1)
    // Y se elimina de verdad.
    await dia(nuevo).click()
    await p.locator('.eventos').getByRole('button', { name: /^Correr/ }).click()
    await p.getByRole('dialog').getByRole('button', { name: 'Eliminar entreno' }).click()
    await p.getByRole('dialog', { name: 'Eliminar entreno' }).getByRole('button', { name: 'Eliminar entreno' }).click()
    await expect(dia(nuevo).locator('.marca.plan')).toHaveCount(0)
    await guardado()
    await p.reload()
    await expect(dia(nuevo).locator('.marca.plan')).toHaveCount(0)
    await dia(nuevo).click()
    await expect(programar, 'el día vuelve a estar libre').toBeVisible()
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
    await apuntarLibre(b, 'lunes, 21 de diciembre')
    await expect(b.getByText(/Pendiente de sincronizar/)).toBeVisible()
  })

  test('si Google falla se conserva lo registrado y se envía al volver', async ({ context }) => {
    const p = await preparar(context)
    await p.goto('./#/entreno')
    red.estado = 'error-de-google'
    await apuntarLibre(p, 'lunes, 21 de diciembre')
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
