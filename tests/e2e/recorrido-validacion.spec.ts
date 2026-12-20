import { expect, test, type Page } from '@playwright/test'
import { abrir, letraAncha, preparar, sinDesborde } from './ayudas.ts'

const hoja = (page: Page) => page.getByRole('dialog')

test('la sesión empezada cabe en 360 px con la letra al doble, en todos sus ejercicios y hojas', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  await page.goto('./#/hoy')
  await page.getByRole('link', { name: 'Empezar entrenamiento' }).click()
  const letra = (x: number) => page.evaluate((y) => { document.documentElement.style.fontSize = `${y}%` }, x)
  const cabe = async (donde: string) => {
    await sinDesborde(page)
    const mal = await page.evaluate(() => {
      const raiz = document.querySelector('dialog[open]') ?? document.body
      const visibles = [...raiz.querySelectorAll<HTMLElement>('button, a, input, select, .avance, .registro, .video')].filter((x) => x.offsetParent && !x.closest('.solo-lector, [inert]'))
      return visibles.filter((x) => { const r = x.getBoundingClientRect(); return r.right > document.documentElement.clientWidth + 0.5 || r.left < -0.5 || (x.matches('button, a') && x.scrollWidth > x.clientWidth + 1) })
        .map((x) => `${x.className || x.tagName}: ${x.textContent.slice(0, 30)}`)
    })
    // Ninguna palabra se sale de la pantalla ni de la ficha en la que está.
    const cortadas = await page.evaluate(() => [...(document.querySelector('dialog[open]') ?? document.body).querySelectorAll<HTMLElement>('h1, h2, h3, strong, p, span, dt, dd')].filter((x) => x.offsetParent && !x.closest('.solo-lector, [inert]')).filter((x) => {
      const r = document.createRange(); r.selectNodeContents(x)
      const limite = (x.closest('.ficha, .registro') ?? document.documentElement).getBoundingClientRect()
      return [...r.getClientRects()].some((y) => y.width > 0 && (y.right > limite.right + 0.5 || y.left < limite.left - 0.5))
    }).map((x) => x.textContent.slice(0, 30)))
    expect(cortadas, `texto cortado: ${donde}`).toEqual([])
    expect(mal, donde).toEqual([])
  }
  await letra(200)
  await cabe('antes de empezar')
  await page.getByRole('button', { name: 'Empezar entrenamiento' }).click()
  const lista = page.getByRole('button', { name: 'Lista completa' }), siguiente = page.getByRole('button', { name: 'Siguiente ejercicio' })
  await expect(lista).toBeVisible()
  for (const x of [100, 130, 150, 175, 200]) { await letra(x); await cabe(`al ${x} %`) }
  await letraAncha(page)
  for (const x of [100, 130, 150, 175, 200]) { await letra(x); await cabe(`letra ancha al ${x} %`) }
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Perfil' })).toBeVisible()
  for (const [boton, hojaDe] of [[lista, 'lista completa'], [page.getByRole('button', { name: /^Cambiar ejercicio/ }).first(), 'cambiar']] as const) {
    await boton.click()
    await expect(hoja(page)).toBeVisible()
    await cabe(hojaDe)
    await page.keyboard.press('Escape')
    await expect(hoja(page)).toHaveCount(0)
  }
  // Las fichas: la del calentamiento y, con la flecha, una con peso y descanso.
  await lista.click()
  await hoja(page).locator('.item.compacto').first().click()
  await cabe('ficha')
  for (let k = 2; k <= 4; k++) { await page.getByRole('button', { name: 'Ficha siguiente' }).click(); await expect(hoja(page).locator('.paso-fichas p')).toHaveText(new RegExp(`^${k} de`)) }
  // El número cambia a mitad del deslizamiento: se mide con la ficha ya quieta.
  await expect.poll(() => hoja(page).locator('.carrusel').evaluate((x) => Math.abs(x.scrollLeft - 3 * x.clientWidth))).toBeLessThan(1)
  await expect(hoja(page).locator('.lamina:not([inert])')).toHaveCount(1)
  await expect(hoja(page).locator('.lamina').nth(3)).not.toHaveAttribute('inert')
  await cabe('ficha con peso')
  await page.keyboard.press('Escape')
  await expect(hoja(page)).toHaveCount(0)
  let n = 1
  while (await siguiente.isVisible()) { await siguiente.click(); n++; await expect(page.getByText(`Ejercicio ${n} de`)).toBeVisible(); await cabe(`ejercicio ${n}`) }
  expect(n).toBeGreaterThan(3)
  await page.getByRole('button', { name: 'Ejercicio anterior' }).click()
  await page.getByRole('button', { name: /^Marcar hecha la serie 1/ }).locator('visible=true').first().click()
  await cabe('con el descanso en marcha')
})
