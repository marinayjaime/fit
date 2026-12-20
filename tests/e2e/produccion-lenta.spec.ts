import { expect, test, type Page } from '@playwright/test'
import { MARINA_FICTICIA, poner, responder } from './ayudas.ts'
import { Red, movil } from './red.ts'

/** La hoja real tarda entre 4 y 6 segundos en contestar: ningún botón puede esperarla. */
const YA = { timeout: 1000 }
const DIA = '2026-12-22T11:00:00Z'

test('con Google lento, cada botón responde al momento y todo acaba guardado en orden', async ({ context }) => {
  test.setTimeout(120_000)
  const red = new Red()
  await red.conectar(context)
  const p: Page = await movil(context, red, DIA)
  await p.goto('./')
  await p.getByRole('button', { name: 'Marina', exact: true }).click()
  await expect(p.getByText('Pregunta 1 de 6')).toBeVisible()
  red.esperaMs = 1500
  await responder(p, MARINA_FICTICIA)
  await poner(p.getByRole('radio', { name: /Esta misma semana/ }))
  red.esperaMs = 5000
  await p.getByRole('button', { name: 'Confirmar mi plan' }).click()
  await expect(p).toHaveURL(/#\/hoy$/, YA)

  // El entreno de hoy, serie a serie, sin esperar a la hoja.
  await p.getByRole('link', { name: 'Empezar entrenamiento' }).click()
  await p.getByRole('button', { name: 'Empezar entrenamiento' }).click()
  const ejercicio = p.getByRole('article').first()
  for (const k of [1, 2]) {
    await ejercicio.getByRole('button', { name: new RegExp(`^Marcar hecha la serie ${k}`) }).click()
    await expect(ejercicio.getByRole('button', { name: new RegExp(`^Desmarcar serie ${k}`) })).toBeVisible(YA)
  }
  await p.getByRole('button', { name: 'Finalizar entrenamiento' }).click()
  await expect(p.getByRole('heading', { name: 'Sesión hecha' })).toBeVisible(YA)

  // Cerrar a medias no pierde nada: al volver a abrir se ve igual y se termina de enviar.
  await p.goto('./#/progreso')
  await p.reload()
  red.esperaMs = 0
  await expect(p.getByRole('region', { name: 'Entrenos hechos' }).locator('li')).toHaveCount(1)
  await expect.poll(() => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':cola:')).length), { timeout: 40_000 }).toBe(0)
  expect(['entrenos', 'series', 'visitas'].map((t) => (red.google.hojas.get(t)?.getLastRow() ?? 0) - 1)).toEqual([1, 2, 1])
  await expect(p.getByText(/no se ha podido guardar|no se han podido guardar/)).toHaveCount(0)
})
