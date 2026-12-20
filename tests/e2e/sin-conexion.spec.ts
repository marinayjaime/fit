import { expect, test } from '@playwright/test'
import { abrir, cambiarFecha, entrar, preparar } from './ayudas.ts'

test.describe('Criterio 10: subdirectorio y uso sin conexión', () => {
  test('manifest, iconos y recarga de una ficha en /fit/', async ({ page, request }) => {
    const m = await request.get('./manifest.webmanifest')
    expect(m.ok()).toBe(true)
    const j = await m.json() as { start_url: string; scope: string; icons: { src: string }[] }
    expect(j.start_url).toBe('/fit/'); expect(j.scope).toBe('/fit/')
    for (const i of j.icons) { const r = await request.get(new URL(i.src, m.url()).href); expect(r.headers()['content-type']).toContain('image/png') }
    await abrir(page, '2026-12-16')
    await preparar(page, 'marina')
    await page.goto('./#/ejercicio/prensa-piernas')
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prensa de piernas sentada')
    await page.goto('./#/ejercicio/no-existe')
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Prensa de piernas sentada')
  })

  test('sin red se consulta, se registra como pendiente y se sincroniza una sola vez', async ({ page, context }) => {
    await abrir(page, '2026-12-16')
    await preparar(page, 'jaime')
    await cambiarFecha(page, '2026-12-21')
    await expect(page.getByRole('link', { name: 'Empezar entrenamiento' })).toBeVisible()
    await page.evaluate(() => navigator.serviceWorker.ready)
    await page.waitForFunction(async () => { for (const k of await caches.keys()) { const xs = await (await caches.open(k)).keys(); if (xs.length > 90 && xs.some((r) => r.url.includes('videos/prensa-piernas.mp4'))) return true } return false })
    // Solo archivos propios en la caché: ninguna respuesta de la hoja.
    const ajenos = await page.evaluate(async () => { const x: string[] = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (!new URL(r.url).pathname.startsWith('/fit/')) x.push(r.url); return x })
    expect(ajenos).toEqual([])

    await context.setOffline(true)
    await expect(page.getByText('Sin conexión.')).toBeVisible()
    await page.goto('./#/entreno?vista=catalogo')
    await page.getByRole('heading', { name: 'Piernas y glúteos' }).click()
    // Las fotos están en la lista; la ficha lleva solo el vídeo.
    const foto = page.locator('main .item img').first()
    await expect(foto).toBeVisible()
    expect(await foto.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0)
    await page.locator('main .item').first().click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Prensa de piernas sentada')
    await expect(page.locator('main img'), 'la ficha no lleva fotos').toHaveCount(0)
    await expect.poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime), 'el vídeo también se ve sin red').toBeGreaterThan(0.2)
    await page.goto('./#/hoy')
    await page.getByRole('link', { name: 'Empezar entrenamiento' }).click()
    await page.getByRole('button', { name: 'Empezar entrenamiento' }).click()
    await page.getByRole('button', { name: /^Marcar hecha la serie 1/ }).first().click()
    await page.getByRole('button', { name: 'Finalizar entrenamiento' }).click()
    await expect(page.getByText(/Pendiente de sincronizar: \d+ cambios/)).toBeVisible()
    // Cambiar de persona no pierde nada: se queda en el móvil y la portada lo dice.
    await page.goto('./#/ajustes')
    await page.getByRole('button', { name: 'Cambiar de persona' }).click()
    await page.getByRole('button', { name: 'Marina', exact: true }).click()
    await expect(page.getByRole('alert'), 'sin red y sin nada guardado aquí').toContainText('No hemos podido cargar tus datos')
    await page.getByRole('button', { name: 'Cambiar de persona' }).click()
    await expect(page.getByText('Jaime tiene cambios sin enviar en este móvil.')).toBeVisible()
    await entrar(page, 'jaime')

    await context.setOffline(false)
    await expect(page.getByText(/Pendiente de sincronizar/)).toHaveCount(0, { timeout: 20_000 })
    await page.reload()
    await page.goto('./#/progreso')
    await expect(page.getByRole('region', { name: 'Entrenos hechos' }).locator('li')).toHaveCount(1)
  })
})
