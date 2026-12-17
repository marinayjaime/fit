import { expect, test, type Page } from '@playwright/test'
import { elegirDelMenu, verCompra, MARINA_FICTICIA, responder } from './ayudas.ts'
import { Red, movil } from './red.ts'

/** La hoja real tarda entre 4 y 6 segundos en contestar: ningún botón puede esperarla. */
const YA = { timeout: 1000 }
const ANTES = '2026-12-16T10:00:00Z'

test('con Google lento, cada botón responde al momento y todo acaba guardado en orden', async ({ context }) => {
  test.setTimeout(120_000)
  const red = new Red()
  await red.conectar(context)
  const p: Page = await movil(context, red, ANTES)
  await p.goto('./')
  await p.getByRole('button', { name: 'Marina', exact: true }).click()
  await expect(p.getByText('Pregunta 1 de 11')).toBeVisible()
  red.esperaMs = 1500
  await responder(p, MARINA_FICTICIA)
  red.esperaMs = 5000
  await p.getByRole('button', { name: 'Confirmar mi plan' }).click()
  await expect(p).toHaveURL(/#\/hoy$/, YA)

  await p.goto('./#/compra')
  await elegirDelMenu(p, 5)
  await verCompra(p, 'Carrito')
  for (let k = 0; k < 3; k++) {
    const x = p.getByRole('checkbox', { checked: false }).first()
    const nombre = (await x.getAttribute('aria-label'))!
    await x.click()
    await expect(p.getByRole('checkbox', { name: nombre, checked: true })).toBeVisible(YA)
  }
  await verCompra(p, 'Productos')
  await p.getByRole('checkbox', { name: /^Ketchup/ }).click()
  await expect(p.getByRole('checkbox', { name: /^Ketchup/, checked: true })).toBeVisible(YA)

  await p.goto('./#/menu')
  await p.getByRole('button', { name: 'Cambiar cena' }).click()
  const marina = p.getByRole('region', { name: 'Marina' })
  for (const r of ['1,5', '2', '2,5']) {
    await marina.getByRole('button', { name: 'Más: Raciones de Marina' }).click()
    await expect(marina.locator('output')).toHaveText(r, YA)
  }
  await p.getByRole('button', { name: 'Elegir otra receta' }).click()
  await p.getByRole('dialog').locator('.enlace-fila').first().click()
  await expect(p.getByRole('button', { name: 'Elegir otra receta' })).toBeVisible(YA)

  // Cerrar a medias no pierde nada: al volver a abrir se ve igual y se termina de enviar.
  await p.goto('./#/compra')
  await p.reload()
  red.esperaMs = 0
  await verCompra(p, 'Carrito')
  // La cena nueva pide más cantidad: lo que ya no alcanza vuelve a la lista con su aviso.
  await expect.poll(async () => await p.getByRole('checkbox', { checked: true }).count() + await p.getByText('Ha subido').count()).toBe(3)
  await expect(p.getByRole('checkbox', { name: 'Ketchup' })).toBeVisible()
  await expect.poll(() => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':cola:')).length), { timeout: 40_000 }).toBe(0)
  expect((red.google.hojas.get('compra_articulos')?.getLastRow() ?? 0) - 1).toBe(6)
  await expect(p.getByText(/no se ha podido guardar|no se han podido guardar/)).toHaveCount(0)
})
