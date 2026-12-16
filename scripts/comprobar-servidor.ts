/**
 * Comprueba que el script de Google está listo para publicar: responde, abre su hoja y no está en modo de prueba.
 * Solo consulta el estado; no lee ni escribe datos.
 * Uso: npm run comprobar:servidor -- https://script.google.com/macros/s/…/exec
 */
import { fileURLToPath } from 'node:url'

/** Devuelve qué falta, o `null` si está listo. */
export function problemaDe(texto: string): string | null {
  let x: { ok?: boolean; app?: string; error?: string; fechaDePrueba?: string }
  try { x = JSON.parse(texto) as typeof x } catch { return 'La dirección no responde como el script de FIT. El acceso tiene que ser «Cualquier usuario».' }
  if (x?.app !== 'FIT') return 'La dirección no responde como el script de FIT.'
  if (!x.ok) return `El script no está listo: ${x.error ?? 'sin detalle'}`
  if (x.fechaDePrueba) return 'El script sigue en modo de prueba: pon en HOJA_ID la hoja definitiva y borra FECHA_DE_PRUEBA.'
  return null
}

async function principal(): Promise<void> {
  const url = process.argv[2] ?? process.env['VITE_FIT_SERVIDOR'] ?? ''
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) throw new Error('Falta la dirección del script, la que termina en /exec.')
  let problema: string | null = null
  for (let intento = 1; intento <= 3; intento++) {
    if (intento > 1) await new Promise((r) => setTimeout(r, 3000))
    try { problema = problemaDe(await (await fetch(url, { signal: AbortSignal.timeout(45_000) })).text()) } catch { problema = 'Google no responde. Prueba otra vez en unos minutos.' }
    if (!problema) break
  }
  if (problema) throw new Error(problema)
  console.log('El script responde, abre su hoja y no está en modo de prueba.')
}
if (process.argv[1] === fileURLToPath(import.meta.url)) principal().catch((e: unknown) => { console.error(e instanceof Error ? e.message : String(e)); process.exitCode = 1 })
