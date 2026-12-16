/**
 * Maniquí paramétrico en vista lateral. Las manos y los pies se colocan por
 * coordenadas y codos y rodillas se calculan con cinemática inversa, de modo
 * que las extremidades siempre tocan el agarre o el suelo.
 * Ángulos en grados, sentido matemático: 0 = derecha, 90 = arriba.
 */

export type P = [number, number]

export const COLOR = {
  fondo: '#FFFDFA',
  cuerpo: '#2E1A36',
  lejos: '#9C8BA3',
  resalte: '#D9401F',
  equipo: '#6F7F86',
  equipoClaro: '#C3CDD1',
  flecha: '#0B6E4F',
} as const

export const ANCHO = 320
export const ALTO = 220
export const SUELO = 200

/** Longitudes y radios a escala 1. */
const L = { torso: 46, cuello: 20, brazo: 27, antebrazo: 26, muslo: 38, pierna: 37 }

export type Musculo =
  | 'cuadriceps'
  | 'isquios'
  | 'gluteo'
  | 'gemelo'
  | 'pecho'
  | 'espalda'
  | 'lumbar'
  | 'abdomen'
  | 'hombro'
  | 'triceps'
  | 'antebrazo'
  | 'flexor'

export interface Pose {
  cadera: P
  torso: number
  /** Desplazamiento perpendicular del centro de la columna (positivo = hacia la espalda). */
  curva?: number
  /** Dirección del cuello. Por defecto, la del torso. */
  cabeza?: number
  /** Hacia dónde apunta la cara. Por defecto, cabeza − 90. */
  mira?: number
  manoC: P
  manoL?: P
  codoC?: 1 | -1
  codoL?: 1 | -1
  pieC: P
  pieL?: P
  puntaC?: number
  puntaL?: number
  rodillaC?: 1 | -1
  rodillaL?: 1 | -1
  /** Acortamientos por perspectiva [brazo, antebrazo] y [muslo, pierna]. */
  escBrazoC?: P
  escBrazoL?: P
  escPiernaC?: P
  escPiernaL?: P
  /** La cara mira a quien observa (vista frontal): ojos en vez de perfil. */
  deFrente?: boolean
}

export interface Articulaciones {
  cadera: P
  hombro: P
  cabeza: P
  codoC: P
  codoL: P
  manoC: P
  manoL: P
  rodillaC: P
  rodillaL: P
  pieC: P
  pieL: P
}

const n = (v: number) => String(Math.round(v * 10) / 10)
export const pt = (p: P) => `${n(p[0])} ${n(p[1])}`
export const mas = (p: P, dx: number, dy: number): P => [p[0] + dx, p[1] + dy]
export const polar = (p: P, ang: number, r: number): P => {
  const a = (ang * Math.PI) / 180
  return [p[0] + Math.cos(a) * r, p[1] - Math.sin(a) * r]
}
const angulo = (a: P, b: P) => (Math.atan2(a[1] - b[1], b[0] - a[0]) * 180) / Math.PI
const mezcla = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export const avisosIK: string[] = []

function articular(a: P, b: P, l1: number, l2: number, lado: number, quien: string): { medio: P; fin: P } {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const d0 = Math.hypot(dx, dy)
  const max = (l1 + l2) * 0.999
  if (d0 > max + 1) avisosIK.push(`${quien}: faltan ${n(d0 - max)} px`)
  const d = Math.min(Math.max(d0, Math.abs(l1 - l2) + 0.5), max)
  const ux = dx / d0
  const uy = dy / d0
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * lado
  // Perpendicular antihoraria en pantalla (y hacia abajo): (uy, -ux)
  return { medio: [a[0] + ux * x + uy * h, a[1] + uy * x - ux * h], fin: [a[0] + ux * d, a[1] + uy * d] }
}

/** Cápsula con radios distintos en cada extremo. */
function capsula(a: P, b: P, r1: number, r2: number, color: string, borde = true): string {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  const trazo = borde ? ` stroke="${COLOR.fondo}" stroke-width="1.6"` : ''
  if (d <= Math.abs(r1 - r2) + 0.01)
    return `<circle cx="${n(a[0])}" cy="${n(a[1])}" r="${n(Math.max(r1, r2))}" fill="${color}"${trazo}/>`
  const t = Math.atan2(b[1] - a[1], b[0] - a[0])
  const f = Math.acos((r1 - r2) / d)
  const q = (c: P, r: number, g: number): P => [c[0] + Math.cos(g) * r, c[1] + Math.sin(g) * r]
  const [a1, b1, b2, a2] = [q(a, r1, t + f), q(b, r2, t + f), q(b, r2, t - f), q(a, r1, t - f)]
  const grande1 = r1 > r2 ? 1 : 0
  return `<path d="M${pt(a1)}L${pt(b1)}A${n(r2)} ${n(r2)} 0 ${1 - grande1} 0 ${pt(b2)}L${pt(a2)}A${n(r1)} ${n(r1)} 0 ${grande1} 0 ${pt(a1)}Z" fill="${color}"${trazo}/>`
}

export interface Dibujo {
  lejos: string
  centro: string
  cerca: string
  j: Articulaciones
}

export function dibujar(p: Pose, k: number, musculos: Musculo[], quien: string): Dibujo {
  const hombro = polar(p.cadera, p.torso, L.torso * k)
  const angCuello = p.cabeza ?? p.torso
  const cabeza = polar(hombro, angCuello, L.cuello * k)
  const manoLObj = p.manoL ?? mas(p.manoC, 5 * k, -2 * k)
  const pieLObj = p.pieL ?? mas(p.pieC, 6 * k, 0)
  const hombroL = mas(hombro, 2 * k, -k)
  const caderaL = mas(p.cadera, 2 * k, -k)

  const brazo = (raiz: P, mano: P, codo: number, esc: P, q: string) =>
    articular(raiz, mano, L.brazo * k * esc[0], L.antebrazo * k * esc[1], codo, `${quien} ${q}`)
  const pierna = (raiz: P, pie: P, rod: number, esc: P, q: string) =>
    articular(raiz, pie, L.muslo * k * esc[0], L.pierna * k * esc[1], rod, `${quien} ${q}`)

  const bC = brazo(hombro, p.manoC, p.codoC ?? -1, p.escBrazoC ?? [1, 1], 'brazo cercano')
  const bL = brazo(hombroL, manoLObj, p.codoL ?? p.codoC ?? -1, p.escBrazoL ?? p.escBrazoC ?? [1, 1], 'brazo lejano')
  const gC = pierna(p.cadera, p.pieC, p.rodillaC ?? 1, p.escPiernaC ?? [1, 1], 'pierna cercana')
  const gL = pierna(caderaL, pieLObj, p.rodillaL ?? p.rodillaC ?? 1, p.escPiernaL ?? p.escPiernaC ?? [1, 1], 'pierna lejana')

  const pie = (tobillo: P, punta: number, color: string) => {
    const base = polar(tobillo, punta - 90, 2.2 * k)
    return capsula(polar(base, punta + 180, 3.5 * k), polar(base, punta, 13 * k), 3.4 * k, 2.4 * k, color)
  }
  const miembroBrazo = (r: P, b: { medio: P; fin: P }, c: string) =>
    capsula(r, b.medio, 5.8 * k, 4.6 * k, c) +
    capsula(b.medio, b.fin, 4.7 * k, 3.5 * k, c) +
    `<circle cx="${n(b.fin[0])}" cy="${n(b.fin[1])}" r="${n(4 * k)}" fill="${c}"/>`
  const miembroPierna = (r: P, g: { medio: P; fin: P }, punta: number, c: string) =>
    pie(g.fin, punta, c) +
    capsula(g.medio, g.fin, 6 * k, 3.8 * k, c) +
    capsula(r, g.medio, 9.2 * k, 6.2 * k, c)

  // Torso, cuello y cabeza
  const espalda = p.torso + 90
  let torso: string
  if (p.curva) {
    const c = polar(mezcla(p.cadera, hombro, 0.5), espalda, p.curva * 2)
    const d = `M${pt(p.cadera)}Q${pt(c)} ${pt(hombro)}`
    const trazo = (color: string, w: number) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round"/>`
    torso = trazo(COLOR.fondo, 21 * k + 2) + trazo(COLOR.cuerpo, 21 * k)
  } else {
    torso = capsula(p.cadera, hombro, 9.6 * k, 10.6 * k, COLOR.cuerpo)
  }
  const mira = p.mira ?? angCuello - 90
  const nariz = polar(cabeza, mira, 10.4 * k)
  const centro =
    capsula(hombro, cabeza, 5 * k, 4.6 * k, COLOR.cuerpo, false) +
    torso +
    `<circle cx="${n(cabeza[0])}" cy="${n(cabeza[1])}" r="${n(10.6 * k)}" fill="${COLOR.cuerpo}"/>` +
    (p.deFrente
      ? [35, -35].map((g) => polar(cabeza, angCuello + g, 4.6 * k)).map((o) => `<circle cx="${n(o[0])}" cy="${n(o[1])}" r="${n(1.5 * k)}" fill="${COLOR.fondo}"/>`).join('')
      : `<circle cx="${n(nariz[0])}" cy="${n(nariz[1])}" r="${n(2.4 * k)}" fill="${COLOR.cuerpo}"/>`)

  // Músculos destacados
  const banda = (a: P, b: P, t0: number, t1: number, normal: number, sep: number, r: number) => {
    const q0 = polar(mezcla(a, b, t0), normal, sep * k)
    const q1 = polar(mezcla(a, b, t1), normal, sep * k)
    return capsula(q0, q1, r * k, r * k, COLOR.resalte, false)
  }
  const frenteTorso = p.torso - 90
  const aMuslo = angulo(p.cadera, gC.medio)
  const aPierna = angulo(gC.medio, gC.fin)
  const aBrazo = angulo(hombro, bC.medio)
  const ladoCodo = p.codoC ?? -1
  let enTorso = ''
  let enPierna = ''
  let enBrazo = ''
  for (const m of musculos) {
    if (m === 'pecho') enTorso += banda(p.cadera, hombro, 0.72, 0.98, frenteTorso, 5.6, 4.2)
    if (m === 'abdomen') enTorso += banda(p.cadera, hombro, 0.16, 0.66, frenteTorso, 5.2, 3.6)
    if (m === 'espalda') enTorso += banda(p.cadera, hombro, 0.5, 0.96, espalda, 5.8, 4)
    if (m === 'lumbar') {
      const q = p.curva ?? 0
      enTorso += banda(p.cadera, hombro, 0.22, 0.78, espalda, 5.5 + q * 0.85, 3.6)
    }
    if (m === 'cuadriceps') enPierna += banda(p.cadera, gC.medio, 0.25, 0.85, aMuslo + 90, 3.4, 3.4)
    if (m === 'flexor') enPierna += banda(p.cadera, gC.medio, -0.05, 0.4, aMuslo + 90, 4.6, 3.6)
    if (m === 'isquios') enPierna += banda(p.cadera, gC.medio, 0.28, 0.88, aMuslo - 90, 3.4, 3.4)
    if (m === 'gluteo') {
      const q = polar(p.cadera, (espalda + aMuslo - 90 + (Math.abs(espalda - (aMuslo - 90)) > 180 ? 360 : 0)) / 2, 4.2 * k)
      enPierna += `<circle cx="${n(q[0])}" cy="${n(q[1])}" r="${n(6 * k)}" fill="${COLOR.resalte}"/>`
    }
    if (m === 'gemelo') enPierna += banda(gC.medio, gC.fin, 0.12, 0.55, aPierna - 90, 2.6, 3.2)
    if (m === 'hombro') enBrazo += `<circle cx="${n(hombro[0])}" cy="${n(hombro[1])}" r="${n(5 * k)}" fill="${COLOR.resalte}"/>`
    if (m === 'triceps') enBrazo += banda(hombro, bC.medio, 0.3, 0.85, aBrazo + 90 * ladoCodo, 1.8, 2.6)
    if (m === 'antebrazo') enBrazo += banda(bC.medio, bC.fin, 0.1, 0.7, 0, 0, 2.6)
  }

  return {
    lejos: miembroBrazo(hombroL, bL, COLOR.lejos) + miembroPierna(caderaL, gL, p.puntaL ?? p.puntaC ?? 0, COLOR.lejos),
    centro: centro + enTorso,
    cerca:
      miembroPierna(p.cadera, gC, p.puntaC ?? 0, COLOR.cuerpo) + enPierna + '\u0000' + miembroBrazo(hombro, bC, COLOR.cuerpo) + enBrazo,
    j: {
      cadera: p.cadera,
      hombro,
      cabeza,
      codoC: bC.medio,
      codoL: bL.medio,
      manoC: bC.fin,
      manoL: bL.fin,
      rodillaC: gC.medio,
      rodillaL: gL.medio,
      pieC: gC.fin,
      pieL: gL.fin,
    },
  }
}

// ───────────────────────────── Equipo ─────────────────────────────

const G = COLOR.equipo
const GC = COLOR.equipoClaro

export const linea = (a: P, b: P, w = 5, color: string = G) =>
  `<path d="M${pt(a)}L${pt(b)}" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round" fill="none"/>`
export const trazo = (puntos: P[], w = 5, color: string = G) =>
  `<path d="M${puntos.map(pt).join('L')}" stroke="${color}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`
export const caja = (x: number, y: number, w: number, h: number, color: string = GC, r = 4) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${r}" fill="${color}"/>`
export const disco = (c: P, r: number, color: string = G) =>
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="${color}"/>`
export const aro = (c: P, r: number, w = 3, color: string = G) =>
  `<circle cx="${n(c[0])}" cy="${n(c[1])}" r="${n(r)}" fill="none" stroke="${color}" stroke-width="${w}"/>`
export const suelo = (x0 = 12, x1 = 308) => linea([x0, SUELO + 1.5], [x1, SUELO + 1.5], 3, GC)
export const polea = (c: P) => disco(c, 7) + disco(c, 2.5, COLOR.fondo)
export const cable = (a: P, b: P) => linea(a, b, 2)
export const bandaElastica = (a: P, b: P) => linea(a, b, 4, '#B8860B')

/** Mancuerna: `h` horizontal, `v` vertical, `o` vista por el extremo. */
export function mancuerna(c: P, modo: 'h' | 'v' | 'o', k = 1): string {
  if (modo === 'o') return disco(c, 9 * k) + disco(c, 5.5 * k, GC) + disco(c, 2.4 * k)
  const t = 12 * k
  if (modo === 'h')
    return linea(mas(c, -t, 0), mas(c, t, 0), 3.5 * k) + caja(c[0] - t - 4 * k, c[1] - 7 * k, 8 * k, 14 * k, G, 2) + caja(c[0] + t - 4 * k, c[1] - 7 * k, 8 * k, 14 * k, G, 2)
  return linea(mas(c, 0, -t), mas(c, 0, t), 3.5 * k) + caja(c[0] - 8 * k, c[1] - t - 4 * k, 16 * k, 8 * k, G, 2) + caja(c[0] - 8 * k, c[1] + t - 4 * k, 16 * k, 8 * k, G, 2)
}

/** Flecha curva de recorrido de `a` a `b` con punto de control `c`. */
export function flecha(a: P, c: P, b: P): string {
  const ang = (Math.atan2(b[1] - c[1], b[0] - c[0]) * 180) / Math.PI
  const punta = `<path d="M-1 -6.5L10 0L-1 6.5Z" transform="translate(${pt(b)})rotate(${n(ang)})" fill="${COLOR.flecha}" stroke="${COLOR.fondo}" stroke-width="1.2"/>`
  const d = `M${pt(a)}Q${pt(c)} ${pt(b)}`
  return (
    `<path d="${d}" fill="none" stroke="${COLOR.fondo}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="${d}" fill="none" stroke="${COLOR.flecha}" stroke-width="3.6" stroke-linecap="round"/>` +
    punta
  )
}
export const flechaRecta = (a: P, b: P) => flecha(a, mezcla(a, b, 0.5), b)
