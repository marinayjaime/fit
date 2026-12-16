import { describe, expect, it } from 'vitest'
import { problemaDe } from '../../scripts/comprobar-servidor.ts'
import { GoogleFalso } from '../datos/google-falso.ts'

describe('antes de publicar', () => {
  it('acepta el script con la hoja definitiva', () => { expect(problemaDe(new GoogleFalso().get())).toBeNull() })
  it('frena con la fecha de prueba, sin hoja o si responde otra cosa', () => {
    const g = new GoogleFalso()
    g.propiedades = { ...g.propiedades, FECHA_DE_PRUEBA: '2026-12-22' }
    expect(problemaDe(g.get())).toContain('modo de prueba')
    g.propiedades = {}
    expect(problemaDe(g.get())).toContain('falta HOJA_ID')
    expect(problemaDe('<html>Inicia sesión</html>')).toContain('Cualquier usuario')
    expect(problemaDe('{"ok":true}')).toContain('no responde como el script')
  })
})
