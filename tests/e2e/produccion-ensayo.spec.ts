import { expect, test } from '@playwright/test'
import { ensayar } from '../../scripts/ensayo.ts'
import { GoogleFalso } from '../datos/google-falso.ts'

/** `npm run ensayo` contra la hoja simulada: que funcione, y que no escriba donde no debe. */
const correr = async (navegador: import('@playwright/test').Browser, google: GoogleFalso) => {
  const pasos: string[] = []
  const r = await ensayar({
    navegador, app: 'http://localhost:4174/fit/', servidor: 'https://script.google.com/macros/s/PRUEBA/exec', avisar: (p) => pasos.push(p),
    preparar: (c) => c.route('https://script.google.com/**', (x) => x.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: x.request().method() === 'GET' ? google.get() : google.post(x.request().postData()!) })).then(() => undefined),
  }).then(() => 'bien', (e: Error) => e.message)
  return { r, pasos }
}
const dePruebas = () => { const g = new GoogleFalso(); g.ahora = '2026-12-16T10:00:00Z'; g.propiedades = { ...g.propiedades, FECHA_DE_PRUEBA: '2026-12-22' }; return g }

test('una visita guardada en un móvil aparece en el otro y al final no quedan datos', async ({ browser }) => {
  const g = dePruebas()
  const { r, pasos } = await correr(browser, g)
  expect([r, pasos.length]).toEqual(['bien', 6])
  expect([...g.hojas.values()].map((h) => h.getLastRow())).toEqual([...g.hojas.values()].map(() => 1))
})
test('sin fecha de prueba o con datos en la hoja se detiene antes de escribir', async ({ browser }) => {
  const real = new GoogleFalso()
  expect((await correr(browser, real)).r).toContain('Falta FECHA_DE_PRUEBA')
  const usada = dePruebas()
  usada.post(JSON.stringify({ persona: 'jaime', peticion: { tipo: 'guardar', tabla: 'ajustes', fila: { preferencias: {} } } }))
  const antes = usada.escrituras
  expect((await correr(browser, usada)).r).toContain('La hoja no está vacía (ajustes)')
  expect([real.escrituras, usada.escrituras]).toEqual([0, antes])
})
