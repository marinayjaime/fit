/** Genera los iconos de la aplicación a partir de la imagen original. Uso: npm run iconos */
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const foto = `data:image/png;base64,${readFileSync('diseno/iconos-fit/FIT-original.png').toString('base64')}`
const aSangre = `<img src="${foto}" style="position:absolute;inset:0;width:100%;height:100%">`
// Android recorta el icono adaptable en círculo: la mancuerna cabe en el 80 % central y el fondo se prolonga.
const adaptable = `<div style="position:absolute;inset:0;background:radial-gradient(circle at 100% 100%,#07016c,#07016c00 55%),radial-gradient(circle at 4% 4%,#14d7fd,#0687ff 22%,#0148fb 46%,#0119ea 72%,#000ccc)"></div>
<img src="${foto}" style="position:absolute;inset:8%;width:84%;height:84%;mask-image:linear-gradient(90deg,#0000,#000 9%,#000 91%,#0000),linear-gradient(#0000,#000 9%,#000 91%,#0000);mask-composite:intersect">`
const navegador = await chromium.launch()
for (const [nombre, lado, html] of [['icono-32', 32, aSangre], ['icono-48', 48, aSangre], ['icono-180', 180, aSangre], ['icono-192', 192, aSangre], ['icono-512', 512, aSangre], ['icono-maskable-512', 512, adaptable]] as const) {
  const p = await navegador.newPage({ viewport: { width: lado, height: lado } })
  await p.setContent(`<style>html,body{margin:0;height:100%;overflow:hidden;background:#0018d8;--l:${lado}px}</style>${html}`)
  await p.screenshot({ path: `public/${nombre}.png` })
  await p.close()
}
await navegador.close()
