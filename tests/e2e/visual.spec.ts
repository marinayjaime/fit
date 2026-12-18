import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { ejercicioPorId } from '../../src/contenido/ejercicios.ts'
import { recetaPorId } from '../../src/contenido/recetas.ts'
import { abrir, cambiarPersona, cambiarFecha, preparar, abrirMenu, sinDesborde } from './ayudas.ts'

/** Ruta, título de la pantalla y un texto que solo aparece en ella. */
const PANTALLAS: [ruta: string, titulo: string | RegExp, propio: string | RegExp][] = [
  ['hoy', 'Lunes, 21 de diciembre', 'Piernas y empuje'],
  ['entreno', 'Entreno', '21-27 de diciembre'],
  ['entreno?vista=mes', 'Entreno', 'Piernas y empuje'],
  ['entreno?vista=catalogo&grupo=pierna', 'Entreno', ejercicioPorId['prensa-piernas']!.nombre],
  ['ejercicio/prensa-piernas', ejercicioPorId['prensa-piernas']!.nombre, /Errores/],
  ['menu', 'Menú', 'Ver lista de la compra'],
  ['compra?vista=lista', 'Compra', 'Frigorífico'],
  ['compra?vista=super', 'Compra', 'El carrito está vacío'],
  ['recetas', 'Recetas', recetaPorId['guiso-pollo-patata']!.nombre],
  ['receta/guiso-pollo-patata', recetaPorId['guiso-pollo-patata']!.nombre, 'Preparación'],
  ['menu?semana=2026-12-21&dia=2026-12-22&comida=cena', 'Menú', 'Elegir otra receta'],
  ['progreso', 'Progreso', /2 series/],
  ['ajustes', 'Jaime', 'Borrar datos'],
  ['cuestionario?paso=peso', '¿Cuánto pesas y a cuánto quieres llegar?', 'Pregunta 2 de 11'],
  ['cuestionario?paso=evitar', '¿Hay algún movimiento que quieras evitar?', 'Pregunta 6 de 11'],
  ['cuestionario?paso=comidas', '¿Qué comidas planificamos?', 'Pregunta 8 de 11'],
  ['cuestionario?paso=restricciones', '¿Hay algo que no puedas comer?', 'Pregunta 9 de 11'],
  ['cuestionario?paso=cocina', '¿Cuánto tiempo y dinero queréis dedicar a cocinar?', 'Pregunta 10 de 11'],
  ['vista-previa', 'Tu propuesta', 'Confirmar mi plan'],
  ['menu/propuesta?semana=2027-01-25', 'Menú propuesto', 'Usar este menú'],
]

test('Criterio 11: sin desbordes ni fallos de accesibilidad', async ({ page }, info) => {
  test.setTimeout(150_000)
  const revisar = async (n: string) => {
    await page.waitForTimeout(350)
    await sinDesborde(page)
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()
    expect(r.violations.map((v) => `${n}: ${v.id} → ${v.nodes.slice(0, 3).map((x) => x.target.join(' ')).join(' | ')}`)).toEqual([])
    if (process.env['FOTOS']) await page.screenshot({ path: `${process.env['FOTOS']}/v-${info.project.name}-${n.replaceAll(/[/?=]/g, '_')}.png`, fullPage: true })
  }
  await abrir(page, '2026-12-16')
  await revisar('portada')
  await preparar(page, 'jaime')
  await abrirMenu(page)
  await cambiarFecha(page, '2026-12-21')
  await page.goto('./#/hoy')
  await page.getByRole('link', { name: 'Empezar entrenamiento' }).click()
  await page.getByRole('button', { name: 'Empezar entrenamiento' }).click()
  await page.getByRole('button', { name: /^Marcar hecha la serie 1/ }).first().click()
  await expect(page.getByText(/Pendiente de sincronizar/), 'con red, lo registrado sale enseguida').toHaveCount(0, { timeout: 4000 })
  await page.getByRole('button', { name: /^Marcar hecha la serie 2/ }).first().click()
  await page.waitForTimeout(1500)
  await expect(page.getByText(/Pendiente de sincronizar/)).toHaveCount(0)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(':cola:')))).toEqual([])
  await revisar('sesion')
  await page.getByRole('button', { name: 'Técnica' }).first().click()
  await revisar('tecnica')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const [ruta, titulo, propio] of PANTALLAS) {
    await page.goto(`./#/${ruta}`)
    // El título y algo que solo tiene esa pantalla: una redirección o un error también tienen su propio h1.
    await expect(page.getByRole('heading', { level: 1 }), ruta).toHaveText(titulo)
    if (ruta === 'recetas') {
      await expect(page.locator('.baldosa')).toHaveCount(8)
      await page.getByRole('button', { name: /^Ver las .* recetas/ }).click()
      await expect(page.locator('.baldosa')).toHaveCount(Object.values(recetaPorId).filter((r) => !r.retirada).length)
    }
    await expect(page.getByText(propio).filter({ visible: true }).first(), ruta).toBeVisible()
    expect(new URL(page.url()).hash, 'sin redirección').toBe(`#/${ruta}`)
    await revisar(ruta)
  }
  await page.goto('./#/ajustes')
  await page.getByText('Borrar datos', { exact: true }).click()
  await page.getByRole('button', { name: 'Borrar todos mis datos' }).click()
  await expect(page.getByRole('dialog', { name: 'Borrar todos mis datos' })).toBeVisible()
  await revisar('borrar-datos')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await cambiarPersona(page, 'marina')
  await expect(page.getByText('Pregunta 1 de 11')).toBeVisible()
  await revisar('cuestionario-marina')
})
