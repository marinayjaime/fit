/** Genera google-apps-script.gs, el archivo que se pega en Apps Script. Uso: npm run servidor */
import { writeFileSync } from 'node:fs'
import { build } from 'vite'

const CABECERA = `/**
 * FIT: guarda los datos de la app en una hoja de cálculo de Google.
 *
 * INSTALACIÓN (paso a paso en docs/PUBLICAR.md):
 * 1. En script.google.com: Nuevo proyecto. Borra lo que haya y pega este archivo entero.
 * 2. Configuración del proyecto > Propiedades de la secuencia de comandos: HOJA_ID con el
 *    identificador de la hoja, lo que va entre /d/ y /edit en su dirección.
 * 3. Implementar > Nueva implementación > Aplicación web.
 *    Ejecutar como: Yo. Quién tiene acceso: Cualquier usuario.
 * 4. Copia la dirección que termina en /exec.
 *
 * Archivo generado con «npm run servidor» a partir de servidor/hoja.ts y src/datos/motor.ts: no lo edites aquí.
 */
`
export async function servidor(): Promise<string> {
  const x = await build({
    configFile: false, logLevel: 'silent', publicDir: false,
    build: { write: false, minify: false, target: 'es2019', lib: { entry: new URL('../servidor/hoja.ts', import.meta.url).pathname, formats: ['iife'], name: 'FIT', fileName: 'fit' } },
  })
  const salida = (Array.isArray(x) ? x[0]! : x) as { output: { type: string; code?: string }[] }
  return `${CABECERA}${salida.output.find((o) => o.type === 'chunk')!.code!.trim()}\nfunction doGet() { return FIT.doGet(); }\nfunction doPost(e) { return FIT.doPost(e); }\n`
}
if (process.argv[1] === new URL(import.meta.url).pathname) { writeFileSync(new URL('../google-apps-script.gs', import.meta.url), await servidor()); console.log('google-apps-script.gs actualizado.') }
