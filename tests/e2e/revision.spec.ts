import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { abrir, cambiarFecha, confirmar, entrar, JAIME_FICTICIO, letraAncha, preparar, responder, sinDesborde } from './ayudas.ts'

/** Los fallos de la revisión del 17 de diciembre de 2026, con el número con el que se describieron. */
const dia = (page: Page, d: string) => page.getByRole('list', { name: 'Días de la semana' }).getByRole('button', { name: new RegExp(`${d}:`, 'i') })
/** Los estados nuevos, con las mismas reglas que las pantallas de siempre. */
async function accesible(page: Page): Promise<void> {
  await page.waitForTimeout(350)
  await sinDesborde(page)
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
  expect(r.violations.map((v) => `${v.id} → ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`)).toEqual([])
}
test('F6 · una sesión omitida deja de ser lo de hoy y se recupera desde Entreno', async ({ page }) => {
  await abrir(page, '2026-12-16')
  await preparar(page, 'jaime')
  await cambiarFecha(page, '2026-12-21')
  await page.goto('./#/entreno')
  await dia(page, 'lunes, 21 de diciembre').click()
  await page.getByRole('button', { name: 'Omitir esta sesión' }).click()
  await page.goto('./#/hoy')
  const portada = page.locator('.portada-dia')
  await expect(portada).toContainText('Tu próxima sesión')
  await expect(portada).toContainText('Miércoles, 23 de diciembre')
  await expect(portada.getByRole('button', { name: /Marcar como hecha/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^lunes, 21 de diciembre: .*, omitida$/ })).toBeVisible()
  await page.goto('./#/entreno')
  await dia(page, 'lunes, 21 de diciembre').click()
  await page.getByRole('button', { name: 'Recuperar la sesión' }).click()
  await page.goto('./#/hoy')
  await expect(portada.getByRole('link', { name: 'Empezar entrenamiento' })).toBeVisible()
})

test('F8 · el primer día es el elegido en todas partes, y adelantar una sesión no habla de futuro', async ({ page }) => {
  await abrir(page, '2026-12-17')
  await entrar(page, 'jaime')
  await responder(page, { ...JAIME_FICTICIO, entreno: { ...JAIME_FICTICIO.entreno, dias: [1, 3, 5] } })
  await confirmar(page)
  await page.goto('./#/hoy')
  await expect(page.locator('.portada-dia')).toContainText('Martes, 22 de diciembre')
  // En el perfil, solo las respuestas: sin explicaciones ni alergias, que ya no se preguntan.
  await page.goto('./#/ajustes')
  await page.getByText('Mi plan', { exact: true }).click()
  await expect(page.getByRole('link', { name: 'Cambiar tiempos' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Alergias y alimentos' })).toHaveCount(0)
  await expect(page.getByText(/propuesta nueva|Primer entreno/)).toHaveCount(0)
  await page.getByText('Borrar datos', { exact: true }).click()
  await expect(page.getByText('no se tocan')).toHaveCount(0)
  await cambiarFecha(page, '2026-12-21')
  await page.goto('./#/hoy')
  await page.getByRole('link', { name: 'Ver los ejercicios' }).click()
  await page.getByRole('button', { name: 'Adelantar a hoy' }).click()
  await page.goto('./#/hoy')
  const portada = page.locator('.portada-dia')
  await expect(portada).toContainText('En curso')
  await expect(portada).toContainText('Empezada hoy')
  await expect(portada).not.toContainText(/Próxima|Ese día/)
})

test('F11 y F15 · el peso tiene un solo límite y nadie promete que sea secreto', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await entrar(page, 'jaime')
  await page.goto('./#/cuestionario?paso=peso')
  await expect(page.getByText('Opcional. Se guarda en este perfil.')).toBeVisible()
  await page.goto('./#/cuestionario?paso=objetivo')
  await responder(page, JAIME_FICTICIO)
  await expect(page.locator('body')).not.toContainText(/solo lo ves|no se comparten/i)
  await confirmar(page)
  await page.goto('./#/progreso')
  const peso = page.getByRole('region', { name: 'Peso', exact: true })
  await peso.getByLabel('Actual').fill('8')
  await peso.getByLabel('Actual').press('Enter')
  await expect(peso.getByRole('alert')).toContainText('entre 30 y 300')
  await peso.getByLabel('Actual').fill('80,5')
  await peso.getByLabel('Actual').press('Enter')
  await expect(page.getByText('Peso guardado.')).toBeVisible()
  await page.reload()
  await expect(peso.getByLabel('Actual')).toHaveValue('80,5')
})

test('F13 · los minutos empiezan sin elegir: menos no hace de más, y el mínimo se puede elegir', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await entrar(page, 'jaime')
  await page.goto('./#/cuestionario?paso=tiempo')
  const normal = page.getByRole('group', { name: 'Día normal' }), prisa = page.getByRole('group', { name: 'Día con prisa' })
  await expect(normal.locator('output')).toHaveText('Elige los minutos')
  await expect(normal.getByRole('button', { name: /^Menos/ })).toBeDisabled()
  await accesible(page)
  // Pasar con el tabulador no elige nada.
  await normal.getByRole('slider').focus()
  await page.keyboard.press('Tab')
  await expect(normal.locator('output')).toHaveText('Elige los minutos')
  await normal.getByRole('slider').focus()
  await page.keyboard.press('Home')
  await expect(normal.locator('output')).toHaveText('15 min')
  await normal.getByRole('button', { name: /^Más/ }).click()
  await expect(normal.locator('output')).toHaveText('20 min')
  await prisa.getByRole('slider').click({ position: { x: 4, y: 22 } })
  await expect(prisa.locator('output')).toHaveText('10 min')
})

test('F14 · con la letra al doble, la barra enseña los nombres enteros y nada se sale', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  // La letra del sistema cambia de un móvil a otro: también con una más ancha.
  for (const ancha of [false, true]) for (const letra of [100, 112, 125, 150, 200]) for (const ruta of ['hoy', 'entreno', 'progreso', 'ajustes']) {
    await page.goto(`./#/${ruta}`)
    if (ancha) await letraAncha(page)
    await page.evaluate((x) => { document.documentElement.style.fontSize = `${x}%` }, letra)
    const nav = page.getByRole('navigation', { name: 'Principal' })
    await expect(nav.getByRole('link')).toHaveCount(4)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${ruta} al ${letra} %${ancha ? ', letra ancha' : ''}`).toBeLessThanOrEqual(360)
    const partidos = await nav.getByRole('link').evaluateAll((xs) => xs.filter((a) => { const r = document.createRange(); r.selectNodeContents([...a.childNodes].find((n) => n.nodeType === 3)!); return r.getClientRects().length > 1 }).map((a) => a.textContent))
    expect(partidos, `${ruta} al ${letra} %${ancha ? ', letra ancha' : ''}`).toEqual([])
    // Lo último de la página no queda debajo de la barra.
    await expect.poll(() => page.evaluate(() => Number.parseFloat(getComputedStyle(document.querySelector('.app')!).paddingBottom) - document.querySelector<HTMLElement>('.nav')!.offsetHeight)).toBeGreaterThan(12)
  }
})
