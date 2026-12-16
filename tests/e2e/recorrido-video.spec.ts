import { expect, test } from '@playwright/test'
import { abrir, preparar } from './ayudas.ts'

test('el vídeo del ejercicio arranca solo, se pausa y va más lento', async ({ page }) => {
  await abrir(page, '2026-12-16')
  await preparar(page, 'marina')
  await page.goto('./#/ejercicio/sentadilla-goblet')
  const video = page.locator('video')
  const instante = () => video.evaluate((v: HTMLVideoElement) => v.currentTime)
  await expect.poll(instante).toBeGreaterThan(0.2)
  await page.getByRole('button', { name: 'Lento' }).click()
  expect(await video.evaluate((v: HTMLVideoElement) => v.playbackRate)).toBeLessThan(1)
  await page.getByRole('button', { name: 'Pausar vídeo' }).click()
  const quieto = await instante()
  await page.waitForTimeout(500)
  expect(await instante()).toBe(quieto)
  await page.getByRole('button', { name: 'Reproducir vídeo' }).click()
  await expect.poll(instante).not.toBe(quieto)
})
