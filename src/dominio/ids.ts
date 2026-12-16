/** Identificadores deterministas con forma de UUID: la misma clave da siempre el mismo id, también al reintentar. */
export function uuidDe(clave: string): string {
  const h = [0x811c9dc5, 0x1000193, 0xdeadbeef, 0x9e3779b9].map((semilla) => mezclar(clave, semilla))
  const hex = h.map((n) => n.toString(16).padStart(8, '0')).join('')
  const variante = ((parseInt(hex[16]!, 16) & 0x3) | 0x8).toString(16)
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-${variante}${hex.slice(17, 20)}-${hex.slice(20, 32)}`
}

function mezclar(s: string, semilla: number): number {
  let h1 = semilla ^ s.length
  for (let i = 0; i < s.length; i++) {
    h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x5bd1e995)
    h1 ^= h1 >>> 13
    h1 = Math.imul(h1, 0xc2b2ae35)
    h1 ^= h1 >>> 16
  }
  h1 = Math.imul(h1 ^ (h1 >>> 15), 0x85ebca6b)
  return (h1 ^ (h1 >>> 13)) >>> 0
}

export const uuidNuevo = (): string => crypto.randomUUID()
