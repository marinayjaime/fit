import { expect, test, type Page } from '@playwright/test'
import { abrir, cambiarFecha, confirmar, entrar, JAIME_FICTICIO, preparar, responder, sinDesborde } from './ayudas.ts'

type Fila = Record<string, unknown>
const tabla = (page: Page, t: string) => page.evaluate((k) => JSON.parse(localStorage.getItem(`fit-demo:tabla:${k}`) ?? '[]') as Record<string, unknown>[], t)
const sesionesDe = async (page: Page, quien: string) => (await tabla(page, 'sesiones')).filter((s) => s['persona'] === quien).sort((a, b) => String(a['fecha']).localeCompare(String(b['fecha'])))
const entreno = async (page: Page) => (await tabla(page, 'entrenos')).at(-1) as Fila
const pregunta = (page: Page) => page.getByRole('dialog', { name: '¿Qué tal ha ido el entreno?' })

test.describe('¿Qué tal ha ido el entreno?', () => {
  let antes: { jaime: Fila[]; marina: Fila[] }
  test.beforeEach(async ({ page }) => {
    await abrir(page, '2026-12-16')
    await preparar(page, 'marina')
    await page.goto('./#/ajustes')
    await page.getByRole('button', { name: 'Cambiar de persona' }).click()
    await entrar(page, 'jaime')
    // Con 82 kg, el siguiente peso es un aumento pequeño; sin peso corporal subirían las repeticiones.
    await responder(page, { ...JAIME_FICTICIO, entreno: { ...JAIME_FICTICIO.entreno, peso: 82 } })
    await confirmar(page)
    await cambiarFecha(page, '2026-12-21')
    await page.goto('./#/hoy')
    await expect.poll(async () => (await sesionesDe(page, 'jaime')).length).toBeGreaterThan(0)
    antes = { jaime: await sesionesDe(page, 'jaime'), marina: await sesionesDe(page, 'marina') }
    expect(antes.marina.length).toBeGreaterThan(0)
    await page.getByRole('link', { name: 'Empezar entrenamiento' }).click()
    await page.getByRole('button', { name: 'Empezar entrenamiento' }).click()
    await page.getByRole('button', { name: /^Marcar hecha la serie 1/ }).first().click()
    await page.getByRole('button', { name: 'Finalizar entrenamiento' }).click()
    await expect(pregunta(page)).toBeVisible()
  })
  const igual = async (page: Page) => {
    expect(await sesionesDe(page, 'jaime'), 'el plan sigue intacto').toEqual(antes.jaime)
    expect(await sesionesDe(page, 'marina'), 'el de Marina también').toEqual(antes.marina)
  }

  test('saltar: el entreno queda guardado y el plan intacto', async ({ page }) => {
    const opciones = pregunta(page).getByRole('button', { name: /^(Demasiado fácil|Justo|Demasiado exigente)$/ })
    await expect(opciones).toHaveCount(3)
    for (const o of await opciones.all()) { await expect(o).not.toBeFocused(); await expect(o).not.toHaveClass(/primario/) }
    await expect.poll(async () => (await entreno(page))['estado'], 'guardado antes de responder').toBe('finalizado')
    await sinDesborde(page)
    await pregunta(page).getByRole('button', { name: 'Saltar' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Sesión hecha' })).toBeVisible()
    expect((await entreno(page))['contenido']).not.toHaveProperty('valoracion')
    await igual(page)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Sesión hecha' })).toBeVisible()
    await expect(page.getByRole('dialog'), 'no se vuelve a preguntar').toHaveCount(0)
  })

  test('justo: se guarda y se sigue con el plan', async ({ page }) => {
    await pregunta(page).getByRole('button', { name: 'Justo' }).click()
    await expect(page.getByRole('dialog', { name: 'Seguimos con el plan previsto' })).toBeVisible()
    await page.getByRole('button', { name: 'Listo' }).click()
    await expect.poll(async () => (await entreno(page))['contenido']).toHaveProperty('valoracion', 'justo')
    await igual(page)
    await page.goto('./#/progreso')
    await expect(page.getByText(/Justo/).first()).toBeVisible()
  })

  test('mantener mi plan: se guarda la valoración y nada más', async ({ page }) => {
    for (const r of ['Demasiado fácil', 'Demasiado exigente']) {
      await pregunta(page).getByRole('button', { name: r }).click()
      await expect(page.getByRole('list', { name: 'Qué cambiaría' }).getByRole('listitem').first()).toContainText('en lugar de')
      await igual(page)
      if (r === 'Demasiado fácil') await page.getByRole('button', { name: 'Cambiar respuesta' }).click()
    }
    await page.getByRole('button', { name: 'Mantener mi plan' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect.poll(async () => (await entreno(page))['contenido']).toHaveProperty('valoracion', 'exigente')
    await igual(page)
  })

  for (const [respuesta, campo] of [['Demasiado fácil', 'pesoKg'], ['Demasiado exigente', 'series']] as const) {
    test(`aceptar dos veces cambia una vez y solo la siguiente sesión parecida de Jaime: ${respuesta}`, async ({ page }) => {
      await pregunta(page).getByRole('button', { name: respuesta }).click()
      const aceptar = page.getByRole('button', { name: 'Aceptar ajuste' })
      await expect(aceptar).toBeVisible()
      await sinDesborde(page)
      // Dos toques seguidos, antes de que la pantalla cambie.
      await aceptar.evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
      await expect(page.getByRole('dialog', { name: 'Ajuste aplicado' })).toBeVisible()
      await expect.poll(async () => JSON.stringify(await sesionesDe(page, 'jaime')) === JSON.stringify(antes.jaime)).toBe(false)
      const ahora = await sesionesDe(page, 'jaime')
      const cambiadas = ahora.filter((s, k) => JSON.stringify(s) !== JSON.stringify(antes.jaime[k]))
      // Tras el tren inferior, el tren superior no se parece: el ajuste va al cuerpo completo del sábado.
      expect(cambiadas.map((s) => s['fecha'])).toEqual(['2026-12-26'])
      expect(ahora.map((s) => [s['id'], s['fecha'], s['orden'], s['manual']])).toEqual(antes.jaime.map((s) => [s['id'], s['fecha'], s['orden'], s['manual']]))
      const items = (s: Fila) => (s['contenido'] as { habitual: { principal: Record<string, number>[] } }).habitual.principal
      const previa = items(antes.jaime.find((s) => s['id'] === cambiadas[0]!['id'])!)
      const distintos = items(cambiadas[0]!).flatMap((i, k) => (JSON.stringify(i) === JSON.stringify(previa[k]) ? [] : [[i, previa[k]!] as const]))
      // Con menos series bajan dos ejercicios y el compañero de biserie de uno de ellos.
      expect(distintos.length).toBe(campo === 'pesoKg' ? 1 : 3)
      for (const [i, p] of distintos) {
        if (campo === 'series') expect(i['series'], 'una serie menos, no dos').toBe(p['series']! - 1)
        else expect(i['pesoKg']).toBeGreaterThan(0)
      }
      expect(await sesionesDe(page, 'marina')).toEqual(antes.marina)

      await page.getByRole('button', { name: 'Listo' }).click()
      await page.reload()
      expect(await sesionesDe(page, 'jaime')).toEqual(ahora)
      // El día de esa sesión, el ajuste es lo que se entrena.
      await cambiarFecha(page, '2026-12-26')
      await page.goto(`./#/sesion/${String(cambiadas[0]!['id'])}`)
      await page.getByRole('button', { name: 'Empezar entrenamiento' }).click()
      if (campo === 'pesoKg') await expect(page.locator('.peso-hoy').filter({ hasText: 'como aceptaste' })).toHaveCount(1)
      await expect.poll(async () => ((await entreno(page))['contenido'] as { ficha: { principal: unknown } }).ficha.principal).toEqual(items(cambiadas[0]!))
    })
  }
})
