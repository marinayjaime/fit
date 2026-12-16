/** Genera los PNG de la aplicación a partir de public/icono.svg. Uso: npm run iconos */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/icono.svg', 'utf8')
// Android recorta el icono adaptable: fondo a sangre y dibujo dentro del 80 % central.
const interior = svg.replace(/^.*?<rect[^>]*\/>/s, '').replace('</svg>', '')
const sangre = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2a1630"/><g transform="translate(6.4 6.4) scale(.8)">${interior}</g></svg>`
const navegador = await chromium.launch()
for (const [nombre, lado, fuente] of [['icono-180', 180, sangre], ['icono-192', 192, svg], ['icono-512', 512, svg], ['icono-maskable-512', 512, sangre]] as const) {
  const p = await navegador.newPage({ viewport: { width: lado, height: lado } })
  await p.setContent(`<style>body{margin:0}svg{display:block;width:${lado}px;height:${lado}px}</style>${fuente}`)
  await p.screenshot({ path: `public/${nombre}.png`, omitBackground: true })
  await p.close()
}
await navegador.close()
