import type { BrowserContext, Page } from '@playwright/test'
import { GoogleFalso } from '../datos/google-falso.ts'

/** Compilación de producción contra el google-apps-script.gs real, con una hoja de cálculo simulada. */
interface Enviado { persona: string; tipo: string; nombre?: string }
export class Red {
  readonly google = new GoogleFalso()
  readonly enviado: Enviado[] = []
  estado: 'bien' | 'cortada' | 'error-de-google' = 'bien'
  esperaMs = 0
  sinMenu = false
  fallos = 0
  async conectar(c: BrowserContext): Promise<void> {
    await c.route('https://script.google.com/**', async (r) => {
      if (this.estado === 'cortada') return r.abort('internetdisconnected')
      if (this.estado === 'error-de-google') this.fallos++
      if (this.estado === 'error-de-google') return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html>Se ha producido un error</html>' })
      const cuerpo = r.request().postData()!
      const { persona, peticion } = JSON.parse(cuerpo) as { persona: string; peticion: { tipo: string; nombre?: string } }
      if (this.sinMenu && peticion.nombre === 'aplicar_menu') return r.fulfill({ status: 200, contentType: 'text/html', headers: { 'access-control-allow-origin': '*' }, body: '<html>Se ha producido un error</html>' })
      this.enviado.push({ persona, tipo: peticion.tipo, ...(peticion.nombre ? { nombre: peticion.nombre } : {}) })
      const texto = this.google.post(cuerpo)
      if (this.esperaMs) await new Promise((s) => setTimeout(s, this.esperaMs))
      return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: texto }).catch(() => undefined)
    })
  }
  marcas(): number { return this.enviado.filter((x) => x.nombre === 'marcar_asistencia').length }
}
export async function movil(c: BrowserContext, red: Red, instante: string): Promise<Page> {
  red.google.ahora = instante
  const p = await c.newPage()
  await p.clock.setFixedTime(instante)
  return p
}
