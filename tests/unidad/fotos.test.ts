// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { FOTOS } from '../../src/contenido/fotos.ts'
import { RECETAS } from '../../src/contenido/recetas.ts'

const carpeta = new URL('../../public/platos/', import.meta.url)

it('cada foto es de una receta en uso, pesa poco y cita autor, licencia libre y página, también en docs/FUENTES.md', () => {
  const enUso = new Set(RECETAS.filter((r) => !r.retirada).map((r) => r.id))
  const fuentes = readFileSync(new URL('../../docs/FUENTES.md', import.meta.url), 'utf8')
  for (const [id, [autor, licencia, pagina]] of Object.entries(FOTOS)) {
    expect(enUso.has(id), id).toBe(true)
    const archivo = new URL(`${id}.webp`, carpeta)
    expect(existsSync(archivo), id).toBe(true)
    expect(statSync(archivo).size, `${id}: cabe sin conexión`).toBeLessThan(120_000)
    expect(autor.trim(), id).not.toBe('')
    // Solo licencias que dejan usar y recortar la foto citando a quien la hizo: nada de «NC» ni «ND».
    expect(licencia, id).toMatch(/^(CC0 1\.0|Dominio público|CC BY(-SA)? [1-4]\.\d)$/)
    expect(pagina, id).toMatch(/^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|www\.flickr\.com\/photos\/)/)
    expect(fuentes, `${id}: falta en docs/FUENTES.md`).toContain(pagina)
  }
})

it('no hay fotos sueltas sin crédito', () => {
  const archivos = existsSync(carpeta) ? readdirSync(carpeta).sort() : []
  expect(archivos).toEqual(Object.keys(FOTOS).map((id) => `${id}.webp`).sort())
})
