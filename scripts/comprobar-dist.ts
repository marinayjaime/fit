/** Comprueba la compilación de producción antes de publicarla. Uso: npm run comprobar:dist [carpeta] */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { EJERCICIOS } from '../src/contenido/ejercicios.ts'

const dir = process.argv[2] ?? 'dist'
const base = process.env['FIT_BASE'] ?? '/fit/'
const fallos: string[] = []
const exigir = (ok: boolean, texto: string) => { if (!ok) fallos.push(texto) }
const local = (url: string) => join(dir, url.startsWith(base) ? url.slice(base.length) : url)

const html = readFileSync(join(dir, 'index.html'), 'utf8')
for (const [, u] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (/^(https?:)?\/\//.test(u!)) fallos.push(`index.html enlaza fuera del sitio: ${u}`)
  else { exigir(u!.startsWith(base), `Ruta fuera de ${base}: ${u}`); exigir(existsSync(local(u!)), `No existe ${u}`) }
}
const m = JSON.parse(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8')) as { start_url: string; scope: string; icons: { src: string }[] }
exigir(m.start_url === base && m.scope === base, `El manifest no apunta a ${base}`)
for (const i of m.icons) exigir(existsSync(local(i.src)), `Falta el icono ${i.src}`)
exigir(existsSync(join(dir, 'sw.js')), 'Falta el service worker')
const sw = existsSync(join(dir, 'sw.js')) ? readFileSync(join(dir, 'sw.js'), 'utf8') : ''
for (const e of EJERCICIOS) for (const f of [`${e.id}.mp4`, `${e.id}-1.webp`, `${e.id}-2.webp`]) {
  exigir(existsSync(join(dir, 'videos', f)), `Falta videos/${f}`)
  exigir(sw.includes(`videos/${f}`), `videos/${f} no se guarda para verlo sin conexión`)
}

const archivos = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => statSync(join(dir, f)).isFile())
for (const f of archivos) {
  exigir(!/\.map$/i.test(f), `No debería publicarse: ${f}`)
  if (!/\.(js|html|css|json|webmanifest|svg)$/.test(f)) continue
  const t = readFileSync(join(dir, f), 'utf8')
  const correo = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/.exec(t)
  exigir(!correo, `Parece haber una dirección de correo en ${f}`)
  exigir(!/datos ficticios|FIT_ANTES_INICIO/.test(t), `Código de la demo en ${f}`)
}
if (fallos.length) { console.error(`La compilación no está lista:\n- ${fallos.join('\n- ')}`); process.exit(1) }
console.log(`Compilación correcta: ${archivos.length} archivos bajo ${base}, ${EJERCICIOS.length} vídeos.`)
