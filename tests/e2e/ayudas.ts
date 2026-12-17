import { expect, type Locator, type Page } from '@playwright/test'
import { ejercicioPorId } from '../../src/contenido/ejercicios.ts'
import { NOMBRE_DIA } from '../../src/dominio/fechas.ts'
import type { Respuestas } from '../../src/dominio/tipos.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from '../unidad/ejemplos.ts'

export { JAIME_FICTICIO, MARINA_FICTICIA }
export type Perfil = 'marina' | 'jaime'
export const NOMBRE = { marina: 'Marina', jaime: 'Jaime' } as const
export const RESPUESTAS = { marina: MARINA_FICTICIA, jaime: JAIME_FICTICIO } as const

/** Abre la demo en una fecha simulada, sin ningún dato. */
export async function abrir(page: Page, fecha: string): Promise<void> {
  await page.addInitScript((f) => { if (!localStorage.getItem('fit-demo:reloj')) localStorage.setItem('fit-demo:reloj', JSON.stringify(f)) }, fecha)
  await page.goto('./')
  await expect(page.getByRole('button', { name: 'Marina', exact: true })).toBeVisible({ timeout: 40_000 })
}
export async function cambiarFecha(page: Page, fecha: string): Promise<void> {
  await page.evaluate((f) => localStorage.setItem('fit-demo:reloj', JSON.stringify(f)), fecha)
  await page.reload()
}
export async function entrar(page: Page, quien: Perfil): Promise<void> {
  await page.getByRole('button', { name: NOMBRE[quien], exact: true }).click()
  await expect(page.getByRole('group', { name: 'Perfiles' })).toHaveCount(0)
  await expect(page.locator('h1')).toBeVisible()
}
export async function cambiarPersona(page: Page, a: Perfil): Promise<void> {
  await page.goto('./#/ajustes')
  await page.getByRole('button', { name: 'Cambiar de persona' }).click()
  await entrar(page, a)
}
/** Marca sin depender de qué haya encima: los controles nativos van bajo su etiqueta. */
export async function poner(l: Locator, estado = true): Promise<void> {
  if ((await l.isChecked()) !== estado) await l.dispatchEvent('click')
  await expect(l).toBeChecked({ checked: estado })
}
const siguiente = (page: Page) => page.getByRole('button', { name: 'Siguiente', exact: true }).click()
async function contador(page: Page, nombre: string, valor: string): Promise<void> {
  const g = page.getByRole('group', { name: nombre, exact: true })
  for (let i = 0; i < 45; i++) {
    const hay = Number.parseFloat((await g.locator('output').innerText()).replace(',', '.'))
    const quiero = Number.parseFloat(valor)
    if (hay === quiero) return
    await g.getByRole('button', { name: Number.isNaN(hay) || hay < quiero ? /^Más/ : /^Menos/ }).click()
  }
  throw new Error(`No se alcanza ${valor} en ${nombre}`)
}
async function marcarDias(page: Page, dias: readonly number[], prefijo = ''): Promise<void> {
  for (let d = 0; d < 7; d++) await poner(page.getByRole('checkbox', { name: `${prefijo}${NOMBRE_DIA[d]}`, exact: true }), dias.includes(d))
}
const abrirDetalle = async (d: Locator) => { if (!(await d.evaluate((x: HTMLDetailsElement) => x.open))) await d.locator('summary').click() }
const NIVEL = { empiezo: /Empiezo/, retomo: /Retomo|vuelvo/i, regular: /regular/i } as Record<string, RegExp>
const OBJ = { habito: /^Coger hábito/, fuerza: /^Ganar fuerza/, resistencia: /^Mejorar la resistencia/, peso: /^Perder peso/ } as Record<string, RegExp>
const MOD = { lotes: /varias raciones|lotes/i, diario: /diario/i, mixto: /mixt|combina/i } as Record<string, RegExp>

export async function responder(page: Page, r: Respuestas): Promise<void> {
  const e = r.entreno, n = r.nutricion
  const paso = (k: number) => expect(page.getByText(`Pregunta ${k} de 11`)).toBeVisible()
  await paso(1)
  await poner(page.getByRole('radio', { name: OBJ[e.objetivo]! }))
  if (e.objetivo2) await page.getByLabel(/Segundo objetivo/).selectOption(e.objetivo2)
  await siguiente(page); await paso(2)
  if (e.peso != null) await page.getByLabel('Peso actual, en kilos').fill(String(e.peso).replace('.', ','))
  if (e.pesoObjetivo != null) await page.getByLabel('Peso objetivo, en kilos').fill(String(e.pesoObjetivo).replace('.', ','))
  await siguiente(page); await paso(3)
  await poner(page.getByRole('radio', { name: `${e.diasPorSemana} ${e.diasPorSemana === 1 ? 'día' : 'días'} por semana` }))
  await page.locator('main details summary').click()
  await marcarDias(page, e.dias)
  await siguiente(page); await paso(4)
  await contador(page, 'Día normal', String(e.minutos))
  await contador(page, 'Día con prisa', String(e.minutosPrisa))
  await siguiente(page); await paso(5)
  await poner(page.getByRole('radio', { name: NIVEL[e.experiencia]! }))
  await siguiente(page); await paso(6)
  if (e.evitar.ejercicios.length) {
    await abrirDetalle(page.locator('details').filter({ hasText: 'Ejercicios concretos' }))
    for (const id of e.evitar.ejercicios) await poner(page.getByRole('checkbox', { name: ejercicioPorId[id]!.nombre, exact: true }).first())
  }
  await siguiente(page); await paso(7)
  await poner(page.getByRole('radio', { name: e.sesionesComplicada ? `${e.sesionesComplicada} ${e.sesionesComplicada === 1 ? 'sesión' : 'sesiones'}` : 'Ninguna, descanso', exact: true }))
  await siguiente(page); await paso(8)
  for (const [t, nombre] of [['desayuno', 'Desayuno'], ['comida', 'Comida'], ['cena', 'Cena']] as const) {
    await poner(page.getByRole('checkbox', { name: nombre, exact: true }), n.comidas[t])
    if (n.comidas[t] && n.fuera[t].length) await abrirDetalle(page.locator('.comida-elegir').filter({ hasText: nombre }).locator('details'))
    if (n.comidas[t] && n.fuera[t].length) await marcarDias(page, n.fuera[t], `${nombre} fuera: `)
  }
  await siguiente(page); await paso(9)
  await poner(page.getByRole('radio', { name: n.restricciones.estado === 'ninguna' ? 'Ninguna' : /quiero indicarlas/ }))
  if (n.restricciones.alergenos.includes('frutos-cascara')) await poner(page.getByRole('checkbox', { name: /frutos de cáscara/i }))
  if (n.restricciones.texto) await page.getByLabel(/Nota para ti/).fill(n.restricciones.texto)
  await siguiente(page); await paso(10)
  await contador(page, 'Tiempo máximo por receta', String(n.minutosCocina))
  if (n.presupuesto.estado === 'rango') {
    await poner(page.getByRole('radio', { name: /Tengo un rango/ }))
    await page.getByLabel('Desde (€)').fill(String(n.presupuesto.min))
    await page.getByLabel('Hasta (€)').fill(String(n.presupuesto.max))
  } else await poner(page.getByRole('radio', { name: 'Por decidir' }))
  await siguiente(page); await paso(11)
  await poner(page.getByRole('radio', { name: MOD[n.modalidad]! }).first())
  await page.getByRole('button', { name: 'Ver mi propuesta' }).click()
  await expect(page.getByRole('heading', { name: 'Tu propuesta', level: 1 })).toBeVisible()
}
export async function confirmar(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Confirmar mi plan' }).click()
  await expect(page).toHaveURL(/#\/hoy$/)
}
export async function preparar(page: Page, quien: Perfil): Promise<void> {
  await entrar(page, quien)
  await responder(page, RESPUESTAS[quien])
  await confirmar(page)
}
/** Confirmar el plan ya deja puesto el menú: solo hay que abrirlo. */
export async function abrirMenu(page: Page): Promise<void> {
  await page.goto('./#/menu')
  await expect(page.getByRole('article', { name: 'Comida' })).toBeVisible()
}
/** Ningún elemento puede ensanchar la página. */
export async function sinDesborde(page: Page): Promise<void> {
  const x = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(x, `desborde horizontal en ${page.url()}`).toBeLessThanOrEqual(0)
}

/** Pone en la lista los primeros productos que pide el menú: nada viene marcado. */
export async function elegirDelMenu(page: Page, cuantos: number): Promise<string[]> {
  await verCompra(page, 'Hacer la lista')
  const nombres: string[] = []
  for (let i = 0; i < cuantos; i++) {
    const x = page.locator('[data-menu]').getByRole('checkbox', { checked: false }).first()
    nombres.push(await x.locator('.nom').innerText())
    await x.click()
    await expect(page.getByRole('checkbox', { name: nombres[i]!, checked: true })).toBeVisible()
  }
  return nombres
}
/** Las dos pestañas de la compra. */
export async function verCompra(page: Page, cual: 'Hacer la lista' | 'En el súper'): Promise<void> {
  await page.locator('.barra-compra label').filter({ hasText: cual }).click()
  await expect(page.locator('.barra-compra').getByRole('radio', { name: cual })).toBeChecked()
  if (cual === 'Hacer la lista') await desplegar(page)
}
/** Las secciones de la lista empiezan plegadas: las abre todas. */
export async function desplegar(page: Page): Promise<void> {
  const cerradas = page.locator('.pasillo details:not([open]) > summary')
  await expect(page.getByLabel('Buscar')).toBeVisible()
  while (await cerradas.count()) await cerradas.first().click()
}
/** Un entreno por tu cuenta un día sin sesión: se apunta desde el calendario, porque la semana solo enseña los días de entreno. */
export async function apuntarLibre(page: Page, dia: string): Promise<void> {
  await poner(page.getByRole('radio', { name: 'Mes', exact: true }))
  await page.getByRole('button', { name: new RegExp(`^${dia}:`) }).click()
  await page.getByRole('button', { name: 'Apuntar un entreno' }).click()
  await page.getByRole('button', { name: 'Guardar visita' }).click()
  await poner(page.getByRole('radio', { name: 'Mi semana' }))
}
/** Cambia las restricciones de una persona volviendo a pasar por el cuestionario, y confirma. */
export async function cambiarRestricciones(page: Page, r: Respuestas, alergia: RegExp): Promise<void> {
  await page.goto('./#/cuestionario?paso=objetivo')
  await responder(page, r)
  await page.goto('./#/cuestionario?paso=restricciones')
  await poner(page.getByRole('radio', { name: /quiero indicarlas/ }))
  await poner(page.getByRole('checkbox', { name: alergia }))
  for (const k of [10, 11]) { await siguiente(page); await expect(page.getByText(`Pregunta ${k} de 11`)).toBeVisible() }
  await page.getByRole('button', { name: 'Ver mi propuesta' }).click()
  await expect(page.getByRole('heading', { name: 'Tu propuesta', level: 1 })).toBeVisible()
}
/** Pone un plato concreto en la cena del lunes 21. */
export async function cenaDelLunes(page: Page, texto: string, nombre: RegExp, para: 'Los dos' | 'Solo para mí' | null): Promise<void> {
  await page.goto('./#/menu?semana=2026-12-21&dia=2026-12-21&comida=cena')
  await page.getByRole('dialog').getByRole('button', { name: 'Elegir otra receta' }).click()
  if (para) await poner(page.getByRole('dialog').getByRole('radio', { name: para }))
  await page.getByRole('dialog').getByLabel('Buscar').fill(texto)
  await page.getByRole('dialog').getByRole('button', { name: nombre }).click()
  await expect(page.getByText('Receta cambiada.')).toBeVisible()
}
/** Un móvil con una letra de sistema más ancha que la de este ordenador. */
export async function letraAncha(page: Page): Promise<void> {
  await page.evaluate(() => {
    if (document.getElementById('letra-ancha')) return
    const x = Object.assign(document.createElement('style'), { id: 'letra-ancha', textContent: '* { font-family: Verdana, "DejaVu Sans", sans-serif !important }' })
    document.head.append(x)
  })
}
/** Hoy solo enseña la próxima sesión y el calendario: la cuenta de la semana está en Entreno. Vuelve a Hoy. */
export async function semanaEnEntreno(page: Page, texto: string): Promise<void> {
  await page.goto('./#/entreno')
  await expect(page.getByText(texto).first()).toBeVisible()
  await page.goto('./#/hoy')
}
