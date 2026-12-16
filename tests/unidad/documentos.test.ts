// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ejemplos } from '../../scripts/generar-ejemplos.ts'

it('docs/EJEMPLOS.md coincide con lo que calculan los motores (npm run ejemplos)', () => {
  expect(readFileSync(new URL('../../docs/EJEMPLOS.md', import.meta.url), 'utf8')).toBe(ejemplos())
})

describe('publicación en Pages', () => {
  const leer = (n: string) => readFileSync(new URL(`../../.github/workflows/${n}.yml`, import.meta.url), 'utf8')
  /** Trozo de cada trabajo: la clave con dos espacios y todo lo que cuelga de ella. */
  const trabajos = (y: string) => Object.fromEntries(y.slice(y.indexOf('\njobs:\n') + 7).split(/\n(?= {2}[a-z]+:\n)/).flatMap((t) => { const n = /^ {2}([a-z]+):/.exec(t)?.[1]; return n ? [[n, t]] : [] }))
  it('nada se compila ni se despliega sin comprobar antes ese mismo commit', () => {
    const t = trabajos(leer('pages'))
    expect(Object.keys(t)).toEqual(['version', 'comprobar', 'compilar', 'publicar'])
    expect(t['version']).toContain('sha: ${{ steps.commit.outputs.sha }}')
    expect(t['comprobar']).toMatch(/needs: version\n {4}uses: \.\/\.github\/workflows\/ci\.yml\n {4}with:\n {6}ref: \$\{\{ needs\.version\.outputs\.sha \}\}/)
    expect(t['compilar']).toContain('needs: [version, comprobar]')
    expect(t['compilar']).toContain('ref: ${{ needs.version.outputs.sha }}')
    expect(t['publicar']).toContain('needs: compilar')
    // `always()` o `continue-on-error` dejarían pasar un fallo.
    expect(leer('pages') + leer('ci')).not.toMatch(/always\(\)|continue-on-error|!cancelled/)
  })
  it('las comprobaciones usan el commit recibido e incluyen reglas, compilación y navegador', () => {
    const ci = leer('ci')
    expect(ci).toContain('workflow_call:')
    expect(ci).toContain('ref: ${{ inputs.ref || github.sha }}')
    for (const orden of ['npm run lint', 'npm run tipos', 'npm test', 'npm run comprobar:dist', 'npm run test:e2e']) expect(ci).toContain(orden)
  })
})
