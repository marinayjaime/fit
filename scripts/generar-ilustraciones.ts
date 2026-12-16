/** Genera `public/ilustraciones/<id>-1.svg` y `-2.svg`. Uso: npm run ilustraciones */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { componerSvg } from '../src/contenido/figuras/componer.ts'
import { avisosIK } from '../src/contenido/figuras/maniqui.ts'
import { FIGURAS } from '../src/contenido/figuras/poses.ts'

const destino = fileURLToPath(new URL('../public/ilustraciones/', import.meta.url))
mkdirSync(destino, { recursive: true })
for (const f of readdirSync(destino)) if (f.endsWith('.svg')) rmSync(destino + f)

const ids = Object.keys(FIGURAS)
for (const id of ids) {
  const [a, b] = componerSvg(id)
  writeFileSync(`${destino}${id}-1.svg`, a)
  writeFileSync(`${destino}${id}-2.svg`, b)
}
console.log(`${ids.length} ejercicios, ${ids.length * 2} ilustraciones`)
if (avisosIK.length) {
  console.error('Extremidades que no alcanzan su apoyo:\n' + avisosIK.join('\n'))
  process.exitCode = 1
}
