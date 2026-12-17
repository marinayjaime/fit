import { expect, test, type Locator, type Page } from '@playwright/test'
import { abrir, cenaDelLunes, letraAncha, preparar, sinDesborde, verCompra } from './ayudas.ts'

/** Los tres casos de la validación previa a publicar. Al llamarse «recorrido» se ejecutan también en WebKit. */
const hoja = (page: Page) => page.getByRole('dialog')
const cerrar = (page: Page) => page.getByRole('button', { name: 'Cerrar', exact: true }).click()
/** El número y la unidad van unidos por un espacio que no se parte. */
/** Lo que pide el menú está en las ficha de cada tarjeta. */
const cantidades = async (page: Page, l: Locator) => {
  await l.locator('..').getByRole('button', { name: /^Ver/ }).click()
  const t = await hoja(page).locator('p .num').allInnerTexts()
  await cerrar(page)
  return t.map((x) => x.replace(/\s+/g, ' ').trim())
}
/** La casilla es el círculo; los avisos y las unidades están en la tarjeta. */
const tarjeta = (l: Locator) => l.locator('..')
const cantidad = async (page: Page, l: Locator) => (await cantidades(page, l))[0]!
const TORTILLAS = /tortillas.*maíz/i

/** Deja 2 tortillas pendientes y las que pedía el menú, ya mantenidas, ya cogidas. */
async function pendientesYCompradas(page: Page): Promise<string> {
  await cenaDelLunes(page, 'tortillas de maíz', /Tortillas de maíz con pollo/, null)
  const casilla = page.getByRole('checkbox', { name: TORTILLAS })
  await page.goto('./#/compra?vista=lista')
  await page.getByLabel('Buscar').fill('tortillas maíz')
  const pedidas = await cantidad(page, casilla)
  await casilla.click()
  await verCompra(page, 'Carrito')
  await casilla.click()
  await verCompra(page, 'Productos')
  await page.getByRole('button', { name: /^Ver .*tortillas/i }).click()
  for (let k = 0; k < 2; k++) await hoja(page).getByRole('button', { name: /^Más: Además del menú/ }).click()
  await cerrar(page)
  await cenaDelLunes(page, 'revuelto', /Revuelto de champiñones/, null)
  await page.goto('./#/compra?vista=super')
  await page.getByRole('button', { name: /^Ver .*tortillas.*, ya cogido$/i }).click()
  await page.getByRole('button', { name: 'Mantener en el carrito' }).click()
  await cerrar(page)
  await expect(casilla).toHaveCount(2)
  return pedidas
}

test('«Quitar del carrito» quita lo pendiente y deja lo ya cogido', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  const pedidas = await pendientesYCompradas(page)
  const casilla = page.getByRole('checkbox', { name: TORTILLAS })
  const carro = page.getByRole('region', { name: 'Ya cogido' }).getByRole('checkbox', { name: TORTILLAS })
  await page.getByRole('button', { name: /^Ver .*tortillas.*, por coger$/i }).click()
  // La hoja habla solo de la tarjeta que se ha abierto.
  await expect(hoja(page).locator('p .num')).toHaveText(['2 ud'])
  await page.getByRole('button', { name: 'Quitar del carrito' }).click()
  const quedan = async () => {
    await expect(casilla).toHaveCount(1)
    expect(await cantidades(page, carro)).toEqual([pedidas])
    await expect(carro).toHaveAttribute('aria-checked', 'true')
    await expect(page.locator('.barra-compra')).toContainText('Carrito 0')
  }
  await quedan()
  await page.reload()
  await quedan()
  // Si el plato vuelve al menú, las compradas cuentan: no falta ninguna.
  await cenaDelLunes(page, 'tortillas de maíz', /Tortillas de maíz con pollo/, null)
  await page.goto('./#/compra?vista=super')
  await quedan()
  await expect(tarjeta(carro)).not.toContainText('faltan')
})

test('«Quitar del carrito» en lo ya cogido deja lo pendiente; en «Productos» quita el producto entero', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  await pendientesYCompradas(page)
  const casilla = page.getByRole('checkbox', { name: TORTILLAS })
  const opciones = (cual: string) => page.getByRole('button', { name: new RegExp(`^Ver .*tortillas.*, ${cual}$`, 'i') })
  // Bajar a cero lo pendiente y volver a subirlo no toca lo comprado.
  await opciones('por coger').click()
  for (let k = 0; k < 2; k++) await hoja(page).getByRole('button', { name: /^Menos: Además/ }).click()
  await expect(page.getByRole('button', { name: 'Quitar del carrito' })).toHaveCount(0)
  for (let k = 0; k < 2; k++) await hoja(page).getByRole('button', { name: /^Más: Además/ }).click()
  await cerrar(page)
  await expect(casilla).toHaveCount(2)
  await opciones('ya cogido').click()
  await page.getByRole('button', { name: 'Quitar del carrito' }).click()
  await expect(casilla).toHaveCount(1)
  await page.reload()
  await expect(casilla).toHaveAttribute('aria-checked', 'false')
  await expect(tarjeta(casilla).locator('.num')).toHaveText('2 ud')
  await verCompra(page, 'Productos')
  await page.getByLabel('Buscar').fill('tortillas maíz')
  await page.getByRole('button', { name: /^Ver .*tortillas/i }).click()
  await page.getByRole('button', { name: 'Quitar del carrito' }).click()
  await expect(casilla).toHaveAttribute('aria-checked', 'false')
  await verCompra(page, 'Carrito')
  await expect(page.getByText('El carrito está vacío').first()).toBeVisible()
})

test('«Mantener» conserva lo comprado y lo pendiente, cada uno con su cantidad', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  await cenaDelLunes(page, 'tortillas de maíz', /Tortillas de maíz con pollo/, null)
  const casilla = page.getByRole('checkbox', { name: TORTILLAS })
  const carro = page.getByRole('region', { name: 'Ya cogido' }).getByRole('checkbox', { name: TORTILLAS })
  const opciones = page.getByRole('button', { name: /^Ver .*tortillas.*maíz/i })
  await page.goto('./#/compra?vista=lista')
  await page.getByLabel('Buscar').fill('tortillas maíz')
  await casilla.click()
  await verCompra(page, 'Carrito')
  const pedidas = await cantidad(page, casilla)
  expect(pedidas).toMatch(/^\d+ ud$/)
  expect(pedidas).not.toBe('2 ud')
  await casilla.click()
  await expect(carro).toBeVisible()
  // Dos más, que aún no se han cogido.
  await verCompra(page, 'Productos')
  await opciones.click()
  for (let k = 0; k < 2; k++) await hoja(page).getByRole('button', { name: /^Más: Además del menú/ }).click()
  await cerrar(page)
  await cenaDelLunes(page, 'revuelto', /Revuelto de champiñones/, null)
  await page.goto('./#/compra?vista=super')
  const pendiente = page.getByRole('checkbox', { name: TORTILLAS, checked: false })
  const comprobar = async () => {
    await expect(casilla).toHaveCount(2)
    await expect(tarjeta(pendiente).locator('.num')).toHaveText('2 ud')
    expect(await cantidades(page, carro)).toEqual([pedidas])
    await expect(page.locator('.barra-compra')).toContainText('Carrito 1')
  }
  await comprobar()
  await expect(tarjeta(carro)).toContainText('Ya no lo pide el menú')
  await page.getByRole('button', { name: /^Ver .*tortillas.*, ya cogido$/i }).click()
  // Dos toques seguidos valen por uno.
  await page.getByRole('button', { name: 'Mantener en el carrito' }).dblclick()
  await expect(page.getByRole('button', { name: 'Se queda en el carrito' })).toBeDisabled()
  await cerrar(page)
  await expect(page.getByText('Ya no lo pide el menú')).toHaveCount(0)
  await comprobar()
  await page.reload()
  await comprobar()
  // Comprar lo que faltaba lo junta todo, sin perder cantidades.
  await pendiente.click()
  await expect(casilla).toHaveCount(1)
  expect((await cantidades(page, carro)).sort()).toEqual(['2 ud', pedidas].sort())
  // Si el menú vuelve a pedirlas, son las mismas: ya están cogidas.
  await cenaDelLunes(page, 'tortillas de maíz', /Tortillas de maíz con pollo/, null)
  await page.goto('./#/compra?vista=super')
  await expect(casilla).toHaveCount(1)
  await expect(tarjeta(carro)).not.toContainText('faltan')
})

test('«Mantener» lo pendiente no lo da por comprado', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  await cenaDelLunes(page, 'tortillas de maíz', /Tortillas de maíz con pollo/, null)
  const casilla = page.getByRole('checkbox', { name: TORTILLAS })
  await page.goto('./#/compra?vista=lista')
  await page.getByLabel('Buscar').fill('tortillas maíz')
  const pedidas = await cantidad(page, casilla)
  await casilla.click()
  await cenaDelLunes(page, 'revuelto', /Revuelto de champiñones/, null)
  await page.goto('./#/compra?vista=super')
  await page.getByRole('button', { name: /^Ver .*tortillas/i }).click()
  await page.getByRole('button', { name: 'Mantener en el carrito' }).click()
  await cerrar(page)
  await expect(page.getByText('Ya no lo pide el menú')).toHaveCount(0)
  await page.reload()
  await expect(casilla).toHaveAttribute('aria-checked', 'false')
  expect(await cantidades(page, casilla)).toEqual([pedidas])
  // Quitarlo de la lista lo quita del todo.
  await page.getByRole('button', { name: /^Ver .*tortillas/i }).click()
  await page.getByRole('button', { name: 'Quitar del carrito' }).click()
  await expect(casilla).toHaveCount(0)
})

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
      const visibles = [...raiz.querySelectorAll<HTMLElement>('button, a, input, select, .avance, .registro, .video')].filter((x) => x.offsetParent && !x.closest('.solo-lector'))
      return visibles.filter((x) => { const r = x.getBoundingClientRect(); return r.right > document.documentElement.clientWidth + 0.5 || r.left < -0.5 || (x.matches('button, a') && x.scrollWidth > x.clientWidth + 1) })
        .map((x) => `${x.className || x.tagName}: ${x.textContent.slice(0, 30)}`)
    })
    // Ninguna palabra se sale de la pantalla ni de la ficha en la que está.
    const cortadas = await page.evaluate(() => [...(document.querySelector('dialog[open]') ?? document.body).querySelectorAll<HTMLElement>('h1, h2, h3, strong, p, span')].filter((x) => x.offsetParent && !x.closest('.solo-lector')).filter((x) => {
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
  for (const [boton, hojaDe] of [[lista, 'lista completa'], [page.getByRole('button', { name: /^Ver técnica/ }).first(), 'técnica'], [page.getByRole('button', { name: /^Cambiar ejercicio/ }).first(), 'cambiar']] as const) {
    await boton.click()
    await expect(hoja(page)).toBeVisible()
    await cabe(hojaDe)
    await page.keyboard.press('Escape')
    await expect(hoja(page)).toHaveCount(0)
  }
  let n = 1
  while (await siguiente.isVisible()) { await siguiente.click(); n++; await expect(page.getByText(`Ejercicio ${n} de`)).toBeVisible(); await cabe(`ejercicio ${n}`) }
  expect(n).toBeGreaterThan(3)
  await page.getByRole('button', { name: 'Ejercicio anterior' }).click()
  await page.getByRole('button', { name: /^Marcar hecha la serie 1/ }).locator('visible=true').first().click()
  await cabe('con el descanso en marcha')
})

test('la compra solo admite comida y bebida del catálogo', async ({ page }) => {
  await abrir(page, '2026-12-21')
  await preparar(page, 'jaime')
  await page.goto('./#/compra?vista=lista')
  const buscar = page.getByLabel('Buscar')
  await buscar.fill('detergente')
  await expect(page.getByText('No está entre los productos')).toBeVisible()
  await expect(page.getByRole('button', { name: /apuntar/i })).toHaveCount(0)
  await expect(page.locator('.compra').getByRole('checkbox')).toHaveCount(0)
  await page.getByRole('button', { name: 'Ver todos' }).click()
  await expect(buscar).toHaveValue('')
  // Los básicos que faltaban tienen su ficha.
  await buscar.fill('café')
  await page.getByRole('checkbox', { name: /^Café molido/ }).click()
  await page.getByRole('button', { name: /^Ver Café molido/ }).click()
  await expect(hoja(page).getByRole('link', { name: 'Ver precio en Mercadona' })).toHaveAttribute('href', 'https://tienda.mercadona.es/product/11172/cafe-molido-natural-hacendado-paquete')
  await cerrar(page)
  await buscar.fill('xyz')
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(buscar).toHaveValue('')
})
