import { describe, expect, it } from 'vitest'
import { ejercicioPorId as CAT } from '../../src/contenido/ejercicios.ts'
import type { ContenidoSesion, DiaSemana, ItemSesion, Objetivo, Patron, RespuestasEntreno, SesionGenerada } from '../../src/dominio/tipos.ts'
import { alternativasDe, conSeries, generarPlan, generarSemana, kmCinta, minutosVersion, versionEnCasa } from '../../src/dominio/entreno.ts'
import { anotarVisita, contarVisitas, apuntadoEnId, fusionar, idConNombre, nombreEnId, resumenSemana, aplicarDesde, type SesionGuardada, type Visita } from '../../src/dominio/planificacion.ts'
import { ajustarSemana } from '../../src/dominio/semana.ts'
import { PASOS, proponerDias, sugerirPatrones, validarRespuestas, respuestasIniciales, normalizarRespuestas } from '../../src/dominio/cuestionario.ts'
import { diaSemana, esFechaCivil, fechaEnMadrid, lunesDe, semanasDelMes, sumarDias } from '../../src/dominio/fechas.ts'
import { uuidDe } from '../../src/dominio/ids.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from './ejemplos.ts'

const LUN = '2026-12-21'
const plan = (r: RespuestasEntreno, usuarioId = 'u', desde = LUN) => generarPlan({ usuarioId, respuestas: r, desde, catalogo: CAT })
const con = (x: Partial<RespuestasEntreno>): RespuestasEntreno => ({ ...JAIME_FICTICIO.entreno, evitar: { ejercicios: [], patrones: [], texto: '', textoRevisado: false }, ...x })
const patrones = (c: ContenidoSesion, v: 'habitual' | 'corta' = 'habitual') => c[v].principal.map((i) => CAT[i.ejercicioId]!.patron)
const inferior = (p: Patron[]) => p.includes('rodilla') || p.includes('bisagra')
const superior = (p: Patron[]) => p.some((x) => x.startsWith('empuje') || x.startsWith('traccion'))
const semana1 = (s: SesionGenerada[]) => s.filter((x) => x.semana === LUN)
/** Lo que la rutina pide con barra, colgado, con rueda o con peso en una pierna: Marina hace su variante suave. */
const DURAS = ['sentadilla-barra', 'zancada-mancuernas', 'hip-thrust-barra', 'rodillas-pecho-colgado', 'rueda-abdominal', 'sentadilla-bulgara']

describe('fechas civiles', () => {
  it('no se desplazan con el cambio de año ni de hora', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01')
    expect(sumarDias('2027-03-27', 2)).toBe('2027-03-29')
    expect(sumarDias('2027-10-30', 2)).toBe('2027-11-01')
    expect(lunesDe('2027-01-03')).toBe('2026-12-28')
    expect(diaSemana('2026-12-21')).toBe(0)
  })
  it('«hoy» es el día de Madrid, no el de UTC', () => {
    expect(fechaEnMadrid(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01')
    expect(fechaEnMadrid(new Date('2027-07-01T22:30:00Z'))).toBe('2027-07-02')
    expect(fechaEnMadrid(new Date('2026-12-21T22:59:00Z'))).toBe('2026-12-21')
  })
  it('valida y agrupa', () => {
    expect(esFechaCivil('2026-02-30')).toBe(false)
    expect(semanasDelMes('2027-01')).toEqual(['2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'])
    expect(uuidDe('a')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(new Set(Array.from({ length: 5000 }, (_, i) => uuidDe(`x|${i}`))).size).toBe(5000)
  })
})

describe('dos respuestas distintas producen planes distintos', () => {
  const m = plan(MARINA_FICTICIA.entreno, 'marina')
  const j = plan(JAIME_FICTICIO.entreno, 'jaime')

  it('Marina: dos sesiones el 22 y el 26 dentro de 35/20 min', () => {
    const s = semana1(m.sesiones)
    expect(s.map((x) => x.fecha)).toEqual(['2026-12-22', '2026-12-26'])
    expect(m.semanas[0]).toMatchObject({ objetivo: 2 })
    for (const x of m.sesiones) {
      expect(x.contenido.habitual.minutos).toBeLessThanOrEqual(35)
      expect(x.contenido.corta.minutos).toBeLessThanOrEqual(20)
      expect(x.contenido.habitual.minutos).toBeGreaterThan(20)
      for (const i of x.contenido.habitual.principal) expect(DURAS, i.ejercicioId).not.toContain(i.ejercicioId)
      expect(Math.max(...x.contenido.habitual.principal.map((i) => i.series)), 'quien empieza no pasa de tres series').toBeLessThanOrEqual(3)
    }
  })
  it('Jaime: tres el 21, 23 y 26 dentro de 50/25 min, sin el ejercicio excluido', () => {
    expect(semana1(j.sesiones).map((x) => [x.fecha, x.contenido.clase])).toEqual([['2026-12-21', 'A'], ['2026-12-23', 'B'], ['2026-12-26', 'C']])
    for (const x of j.sesiones) {
      expect(x.contenido.habitual.minutos).toBeLessThanOrEqual(50)
      expect(x.contenido.corta.minutos).toBeLessThanOrEqual(25)
    }
    // El cuestionario ya no lo pregunta, pero el motor sigue sabiendo dejar fuera un ejercicio.
    const fuera = j.sesiones[0]!.contenido.habitual.principal[0]!.ejercicioId
    const sin = plan({ ...JAIME_FICTICIO.entreno, evitar: { ...JAIME_FICTICIO.entreno.evitar, ejercicios: [fuera] } }, 'jaime')
    expect(JSON.stringify(sin.sesiones)).not.toContain(`"${fuera}"`)
  })
  it('el contenido se adapta y es determinista', () => {
    const ids = (s: SesionGenerada) => s.contenido.habitual.principal.map((i) => i.ejercicioId)
    expect(ids(m.sesiones[0]!)).not.toEqual(ids(j.sesiones[0]!))
    expect(plan(MARINA_FICTICIA.entreno, 'marina')).toEqual(m)
  })
  it('entrega 12 sesiones en las cuatro semanas base', () => {
    expect(j.sesiones).toHaveLength(12)
    expect([...new Set(j.sesiones.map((s) => s.semana))]).toEqual(['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'])
    expect(new Set(j.sesiones.map((s) => s.id)).size).toBe(12)
  })
})

describe('cobertura y límites', () => {
  const objetivos: Objetivo[] = ['peso', 'habito', 'fuerza', 'resistencia']
  it.each(objetivos.flatMap((o) => (['empiezo', 'a-veces', 'regular'] as const).map((e) => [o, e] as const)))('con 45 min, %s/%s cubre todos los patrones en la semana', (objetivo, experiencia) => {
    for (const [n, dias] of [[2, [1, 4]], [3, [0, 2, 5]]] as [number, DiaSemana[]][]) {
      const s = semana1(plan(con({ objetivo, objetivo2: null, experiencia, diasPorSemana: n, dias, minutos: 45, minutosPrisa: 25 })).sesiones)
      const todos = s.flatMap((x) => patrones(x.contenido))
      expect(todos).toContain('rodilla')
      expect(todos).toContain('bisagra')
      expect(todos).toContain('tronco')
      expect(todos.some((p) => p.startsWith('empuje'))).toBe(true)
      expect(todos.some((p) => p.startsWith('traccion'))).toBe(true)
      // Tren inferior, tren superior y, con tres días, cuerpo completo: también con prisa.
      expect(s.map((x) => x.contenido.titulo)).toEqual(['Tren inferior', 'Tren superior', 'Cuerpo completo'].slice(0, n))
      for (const v of ['habitual', 'corta'] as const) expect(s.map((x) => [inferior(patrones(x.contenido, v)), superior(patrones(x.contenido, v))])).toEqual([[true, false], [false, true], [true, true]].slice(0, n))
    }
  })

  it('ninguna ficha supera el tiempo pedido, en ninguna combinación', () => {
    for (const objetivo of objetivos) for (const experiencia of ['empiezo', 'a-veces', 'regular'] as const) for (const minutos of [15, 20, 30, 45, 60, 90]) for (const n of [1, 2, 3, 4, 7]) {
      const prisa = Math.min(minutos, n % 2 ? 10 : 15)
      const p = plan(con({ objetivo, objetivo2: 'peso', experiencia, minutos, minutosPrisa: prisa, diasPorSemana: n, dias: ([0, 1, 2, 3, 4, 5, 6] as DiaSemana[]).slice(0, n) }))
      for (const s of p.sesiones) {
        const c = s.contenido
        expect(c.habitual.minutos, `${objetivo} ${experiencia} ${minutos} ${n}`).toBeLessThanOrEqual(minutos)
        expect(c.corta.minutos).toBeLessThanOrEqual(prisa)
        expect(c.habitual.minutos).toBe(minutosVersion(c.habitual, CAT))
        expect(c.corta.principal.length).toBeGreaterThan(0)
        const ids = [...c.habitual.calentamiento, ...c.habitual.principal].map((i) => i.ejercicioId)
        expect(ids.every((i) => CAT[i])).toBe(true)
        expect(new Set(c.habitual.principal.map((i) => i.ejercicioId)).size).toBe(c.habitual.principal.length)
      }
    }
  })

  it('un día: una sesión con todo lo esencial', () => {
    const s = semana1(plan(con({ diasPorSemana: 1, dias: [3] })).sesiones)
    expect(s).toHaveLength(1)
    expect([s[0]!.contenido.clase, s[0]!.contenido.titulo]).toEqual(['U', 'Cuerpo completo'])
    expect(patrones(s[0]!.contenido)).toEqual(expect.arrayContaining(['rodilla', 'bisagra', 'traccion-horizontal', 'traccion-vertical', 'tronco']))
  })

  it.each([
    ['empiezo', 4, 3], ['empiezo', 7, 3], ['a-veces', 6, 3], ['regular', 4, 3], ['regular', 5, 3], ['regular', 7, 3],
  ] as const)('%s, %i días: los %i de la rutina y el resto complementarias', (experiencia, n, fuerza) => {
    const s = semana1(plan(con({ experiencia, diasPorSemana: n, dias: ([0, 1, 2, 3, 4, 5, 6] as DiaSemana[]).slice(0, n) })).sesiones)
    expect(s).toHaveLength(n)
    expect(s.filter((x) => x.tipo === 'fuerza')).toHaveLength(fuerza)
    for (const x of s.filter((y) => y.tipo === 'complementaria')) expect(x.contenido.habitual.principal.every((i) => ['movilidad', 'cardio'].includes(CAT[i.ejercicioId]!.patron))).toBe(true)
  })

  it('todos los entrenos de fuerza acaban con la cinta, de 5 km o más, que no cuenta en los minutos', () => {
    for (const r of [con({}), con({ objetivo: 'fuerza', objetivo2: null, experiencia: 'regular' }), con({ objetivo: 'habito', experiencia: 'empiezo', diasPorSemana: 1, dias: [2] }), con({ diasPorSemana: 5, dias: [0, 1, 2, 3, 4] })]) {
      const sesiones = plan(r).sesiones
      for (const s of sesiones.filter((x) => x.tipo === 'fuerza')) for (const v of [s.contenido.habitual, s.contenido.corta]) {
        const ultimo = v.principal.at(-1)!
        expect([ultimo.ejercicioId, ultimo.km, ultimo.clave]).toEqual(['caminar-cinta', kmCinta(r), 'cinta'])
        expect(v.principal.filter((i) => i.km)).toHaveLength(1)
        expect(v.principal.filter((i) => CAT[i.ejercicioId]!.patron === 'cardio'), 'sin otro tramo de cardio además de la cinta').toHaveLength(1)
        expect(v.minutos).toBe(minutosVersion({ ...v, principal: v.principal.slice(0, -1) }, CAT))
        expect(v.minutos).toBeLessThanOrEqual(v === s.contenido.corta ? r.minutosPrisa : r.minutos)
      }
      for (const s of sesiones.filter((x) => x.tipo === 'complementaria')) expect(s.contenido.habitual.principal.some((i) => i.km)).toBe(false)
    }
  })

  it('el objetivo cambia la ficha', () => {
    const ficha = (objetivo: Objetivo) => plan(con({ objetivo, objetivo2: null })).sesiones[0]!.contenido.habitual
    expect(ficha('resistencia').principal[0]!.max).toBeGreaterThan(ficha('fuerza').principal[0]!.max)
    expect(ficha('fuerza').principal[0]!.descansoS).toBeGreaterThan(ficha('resistencia').principal[0]!.descansoS)
  })

  it('con cada uno de los cuatro objetivos sale un entreno distinto, para Marina y para Jaime', () => {
    for (const quien of ['marina', 'jaime']) for (const experiencia of ['empiezo', 'a-veces', 'regular'] as const) {
      const fichas = objetivos.map((objetivo) => JSON.stringify(semana1(plan(con({ objetivo, objetivo2: null, experiencia, minutos: 90 }), quien).sesiones).map((s) => s.contenido.habitual.principal)))
      expect(new Set(fichas).size, `${quien} ${experiencia}`).toBe(4)
    }
    const de = (objetivo: Objetivo) => semana1(plan(con({ objetivo, objetivo2: null, minutos: 90 }), 'jaime').sesiones)[0]!.contenido.habitual.principal
    const [peso, habito, fuerza, resistencia] = objetivos.map(de) as [ItemSesion[], ItemSesion[], ItemSesion[], ItemSesion[]]
    // Perder peso: como está escrita, con descansos cortos y más cinta. Hábito: una serie menos. Fuerza: menos repeticiones y más descanso. Resistencia: más repeticiones y más cinta.
    expect([peso[0]!.reps, peso[0]!.descansoS, peso.at(-1)!.km]).toEqual([[12, 12, 10, 10], 60, 6])
    expect([habito[0]!.reps, habito[2]!.series, habito.at(-1)!.km]).toEqual([[12, 10, 10], 2, 5])
    expect([fuerza[0]!.reps, fuerza[0]!.descansoS, fuerza.at(-1)!.km]).toEqual([[10, 10, 8, 8], 120, 5])
    expect([resistencia[0]!.reps, resistencia[0]!.descansoS, resistencia.at(-1)!.km]).toEqual([[15, 15, 12, 12], 45, 7])
    expect([kmCinta({ objetivo: 'peso' }), kmCinta({ objetivo: 'habito' }), kmCinta({ objetivo: 'fuerza' }), kmCinta({ objetivo: 'resistencia' })]).toEqual([6, 5, 5, 7])
  })

  describe('la rutina del entrenador', () => {
    const tal = con({ objetivo: 'peso', objetivo2: null, experiencia: 'regular', minutos: 90, minutosPrisa: 30 })
    const dia = (quien: string, k: number, r = tal) => semana1(plan(r, quien).sesiones)[k]!.contenido.habitual.principal.slice(0, -1)
    const resumen = (xs: ItemSesion[]) => xs.map((i) => `${i.ejercicioId} ${i.reps ? i.reps.join('-') : `${i.series}x${i.max}`}${i.bloque ? ` ${i.bloque}` : ''}`)

    it('Jaime, con tiempo, la tiene tal como está escrita', () => {
      expect(resumen(dia('jaime', 0))).toEqual([
        'sentadilla-barra 12-12-10-10', 'zancada-mancuernas 3x10', 'peso-muerto-mancuernas 3x15', 'hip-thrust-barra 12-12-10-10',
        'extension-cuadriceps 12-12-10 a', 'rodillas-pecho-colgado 3x25 a',
      ])
      expect(resumen(dia('jaime', 1))).toEqual([
        'jalon-pecho 15-15-12-10', 'press-hombro-mancuernas 3x12', 'face-pull 3x15', 'remo-polea 12-12-10-10', 'press-mancuernas-banco 3x12', 'rueda-abdominal 3x15',
      ])
      expect(resumen(dia('jaime', 2))).toEqual([
        'step-up 3x10 a', 'remo-mancuerna 3x10 a', 'sentadilla-bulgara 3x12 b', 'fondos-banco 3x15 b', 'pullover-mancuerna 3x15 c', 'triceps-polea 3x15 c',
        'prensa-piernas 3x12 d', 'curl-femoral-maquina 3x15 d', 'sit-up 3x20 e', 'giro-ruso 3x20 e', 'elevacion-piernas-tumbado 3x20 e',
      ])
      // Lo que va por lado se cuenta por lado: 3 × 20 (10/10) son 10 por lado.
      for (const id of ['zancada-mancuernas', 'step-up', 'remo-mancuerna', 'sentadilla-bulgara']) expect(CAT[id]!.porLado, id).toBe(true)
    })

    it('Marina hace la misma estructura con variantes más suaves', () => {
      for (const k of [0, 1, 2]) {
        const j = dia('jaime', k), m = dia('marina', k)
        expect(m.map((i) => [i.clave, i.bloque])).toEqual(j.map((i) => [i.clave, i.bloque]))
        for (const i of m) expect(DURAS, i.ejercicioId).not.toContain(i.ejercicioId)
      }
      const cambia = (k: number) => dia('marina', k).filter((i, n) => i.ejercicioId !== dia('jaime', k)[n]!.ejercicioId).map((i) => i.ejercicioId)
      expect(cambia(0)).toEqual(['sentadilla-goblet', 'zancada-atras', 'hip-thrust', 'rodillas-pecho-tumbado'])
      expect(cambia(1)).toEqual(['plancha-frontal'])
      expect(cambia(2)).toEqual(['zancada-atras'])
      expect(dia('marina', 1).at(-1)).toMatchObject({ series: 3, min: 30, max: 30 })
      // Cada variante se puede cambiar por la otra dentro de la sesión.
      for (const [dura, suave] of [['sentadilla-barra', 'sentadilla-goblet'], ['zancada-mancuernas', 'zancada-atras'], ['hip-thrust-barra', 'hip-thrust'], ['rodillas-pecho-colgado', 'rodillas-pecho-tumbado'], ['rueda-abdominal', 'plancha-frontal'], ['sentadilla-bulgara', 'zancada-atras']] as const) {
        const de = (id: string) => { const a = alternativasDe(id, tal, CAT); return [...a.gimnasio, ...a.casa].map((e) => e.id) }
        expect(de(dura), dura).toContain(suave)
        expect(de(suave), suave).toContain(dura)
      }
    })

    it('en una biserie o triserie solo se descansa al acabar la vuelta', () => {
      for (const quien of ['marina', 'jaime']) for (const objetivo of objetivos) for (const minutos of [30, 45, 60, 90]) for (const s of plan(con({ objetivo, objetivo2: null, minutos, minutosPrisa: 20 }), quien).sesiones) for (const v of [s.contenido.habitual, s.contenido.corta]) {
        const xs = v.principal
        xs.forEach((i, k) => {
          if (!i.bloque) return
          const grupo = xs.filter((x) => x.bloque === i.bloque)
          expect(grupo.length, 'un bloque de uno no es una biserie').toBeGreaterThan(1)
          expect(xs.indexOf(grupo.at(-1)!) - xs.indexOf(grupo[0]!), 'van seguidos').toBe(grupo.length - 1)
          expect(new Set(grupo.map((x) => x.series)).size, 'las mismas vueltas').toBe(1)
          expect(i.descansoS > 0).toBe(xs[k + 1]?.bloque !== i.bloque)
        })
        for (const i of xs.filter((x) => !x.bloque && !x.km)) expect(i.descansoS).toBeGreaterThan(0)
      }
    })

    it('las series con repeticiones propias cuadran con el resto de la ficha', () => {
      for (const quien of ['marina', 'jaime']) for (const objetivo of objetivos) for (const experiencia of ['empiezo', 'regular'] as const) for (const minutos of [25, 45, 90]) for (const s of plan(con({ objetivo, objetivo2: null, experiencia, minutos, minutosPrisa: 15 }), quien).sesiones) for (const v of [s.contenido.habitual, s.contenido.corta]) for (const i of v.principal) {
        if (!i.reps) { expect(i.nota ?? '').not.toContain('Sube el peso'); continue }
        expect(i.reps).toHaveLength(i.series)
        expect([Math.min(...i.reps), Math.max(...i.reps)]).toEqual([i.min, i.max])
        expect(i.min).toBeLessThan(i.max)
        expect([...i.reps].sort((a, b) => b - a), 'nunca suben').toEqual(i.reps)
        expect(i.nota).toContain('Sube el peso cuando bajan las repeticiones.')
      }
      expect(conSeries({ clave: 'x', ejercicioId: 'jalon-pecho', series: 4, min: 10, max: 15, descansoS: 60, reps: [15, 15, 12, 10] }, 3)).toMatchObject({ series: 3, reps: [15, 12, 10], min: 10, max: 15 })
      expect(conSeries({ clave: 'x', ejercicioId: 'jalon-pecho', series: 4, min: 10, max: 15, descansoS: 60, reps: [15, 15, 12, 10] }, 1)).toEqual({ clave: 'x', ejercicioId: 'jalon-pecho', series: 1, min: 15, max: 15, descansoS: 60 })
    })

    it('si no cabe en el tiempo, dice qué ejercicio queda fuera', () => {
      const c = semana1(plan(con({ objetivo: 'peso', objetivo2: null, minutos: 60 }), 'jaime').sesiones)[2]!.contenido.habitual
      expect(c.minutos).toBeLessThanOrEqual(60)
      expect(c.avisos).toEqual(['En 60 min no cabe todo. Queda fuera: Extensión de tríceps en polea.'])
    })
  })

  it('evita ejercicios y patrones, y avisa si un patrón se queda sin opciones', () => {
    const sinPrensa = plan(con({ experiencia: 'empiezo', evitar: { ejercicios: ['prensa-piernas'], patrones: [], texto: '', textoRevisado: false } }))
    expect(JSON.stringify(sinPrensa.sesiones)).not.toContain('prensa-piernas')
    expect(sinPrensa.sesiones[0]!.contenido.habitual.principal.map((i) => CAT[i.ejercicioId]!.patron)).toContain('rodilla')
    const sinRodilla = plan(con({ evitar: { ejercicios: [], patrones: ['rodilla'], texto: '', textoRevisado: false } }))
    expect(sinRodilla.sesiones.flatMap((s) => patrones(s.contenido))).not.toContain('rodilla')
    expect(sinRodilla.avisos.join()).toContain('piernas (rodilla)')
    const alt = alternativasDe('press-pecho-maquina', con({ evitar: { ejercicios: ['flexion-inclinada'], patrones: [], texto: '', textoRevisado: false } }), CAT)
    expect([...alt.gimnasio, ...alt.casa].map((e) => e.id)).not.toContain('flexion-inclinada')
  })

  it('si el tiempo no da para todo, dice qué prioriza', () => {
    const c = plan(con({ minutos: 45, minutosPrisa: 15 })).sesiones[0]!.contenido.corta
    expect(c.avisos[0]).toMatch(/^En 15 min priorizamos .+ Queda fuera: .+\.$/)
  })

  it('la versión en casa solo usa movimientos de casa', () => {
    for (const s of plan(con({ experiencia: 'empiezo' })).sesiones.slice(0, 3)) {
      const { version } = versionEnCasa(s.contenido.habitual, con({ experiencia: 'empiezo' }), CAT)
      expect(version.principal.length).toBeGreaterThanOrEqual(3)
      // Los kilómetros del final se quedan: en casa se hacen en la calle.
      expect([...version.calentamiento, ...version.principal].every((i) => CAT[i.ejercicioId]!.casa || i.km === 5)).toBe(true)
    }
  })
})

describe('cuestionario', () => {
  it('resuelve número y días que no coinciden', () => {
    expect(proponerDias(3, [0, 2, 5])).toEqual({ dias: [0, 2, 5], coincide: true, alternativa: null })
    expect(proponerDias(2, [0, 1, 4])).toMatchObject({ dias: [0, 4], coincide: false })
    expect(proponerDias(3, [1]).dias).toHaveLength(3)
    expect(proponerDias(3, [1]).dias).toContain(1)
    expect(proponerDias(3, [0, 1, 2]).alternativa).not.toBeNull()
  })
  it('valida otra vez antes de confirmar', () => {
    const r = respuestasIniciales()
    expect(validarRespuestas(r)).toEqual([])
    expect(validarRespuestas({ ...r, entreno: { ...r.entreno, minutosPrisa: 60 } }).map((x) => x.paso)).toContain('tiempo')
    expect(validarRespuestas({ ...r, entreno: { ...r.entreno, dias: [1] } }).map((x) => x.paso)).toContain('dias')
    expect(validarRespuestas({ ...r, entreno: { ...r.entreno, dias: [1] } })[0]!.errores).toEqual(['Selecciona los 3 días de entreno.'])
    // Solo se pregunta por el entreno, y lo que un borrador antiguo traiga de comida se deja atrás.
    expect(PASOS).toEqual(['objetivo', 'peso', 'dias', 'tiempo', 'experiencia', 'complicada'])
    expect(Object.keys(normalizarRespuestas({ entreno: r.entreno, nutricion: { modalidad: 'lotes' } }))).toEqual(['entreno'])
  })
  it('sugiere patrones desde el texto y completa borradores antiguos', () => {
    expect(sugerirPatrones('Me molesta la rodilla al bajar')).toEqual(['rodilla'])
    expect(normalizarRespuestas({ entreno: { minutos: 30 } }).entreno).toMatchObject({ minutos: 30, diasPorSemana: 3 })
    expect(normalizarRespuestas(null)).toEqual(respuestasIniciales())
  })
})

describe('cambios posteriores', () => {
  const guardar = (s: SesionGenerada[], x: Partial<SesionGuardada> = {}): SesionGuardada[] => s.map((y) => ({ ...y, estado: 'planificada', manual: false, ...x }))
  const nada = { conVisita: new Set<string>(), conEntreno: new Set<string>() }
  const antes = plan(JAIME_FICTICIO.entreno, 'j')
  const existentes = guardar(antes.sesiones)
  const semanas = antes.semanas.map((s) => ({ ...s, manual: false }))

  it('conserva lo hecho, lo empezado y lo movido a mano', () => {
    const [a, b, c] = existentes
    const propuesta = plan(con({ diasPorSemana: 3, dias: [1, 3, 6] }), 'j')
    const f = fusionar({ usuarioId: 'j', desde: LUN, existentes: existentes.map((s) => (s.id === c!.id ? { ...s, manual: true } : s)), semanasExistentes: semanas, propuesta, contexto: { conVisita: new Set([a!.id]), conEntreno: new Set([b!.id]) } })
    expect(f.conservar.map((s) => s.id)).toEqual([a!.id, b!.id, c!.id])
    expect(f.escribir.filter((s) => s.semana === LUN)).toEqual([])
    expect(f.escribir.filter((s) => s.semana === '2026-12-28').map((s) => s.fecha)).toEqual(['2026-12-29', '2026-12-31', '2027-01-03'])
    expect(f.quitar).toEqual([])
  })

  it('aplicar lo mismo dos veces produce las mismas identidades', () => {
    const f = fusionar({ usuarioId: 'j', desde: LUN, existentes, semanasExistentes: semanas, propuesta: antes, contexto: nada })
    expect(f.escribir.map((s) => s.id).sort()).toEqual(existentes.map((s) => s.id).sort())
    expect(f.quitar).toEqual([])
  })

  it('semana complicada: conserva lo hecho y ajusta el objetivo', () => {
    const r = { ...JAIME_FICTICIO.entreno, sesionesComplicada: 1 }
    const g = generarSemana({ usuarioId: 'j', respuestas: r, semana: LUN, semanaBloque: 0, catalogo: CAT, modo: 'complicada' })
    const f = fusionar({ usuarioId: 'j', desde: '2026-12-24', existentes, semanasExistentes: semanas, propuesta: { semanas: [{ semana: LUN, modo: 'complicada', objetivo: 1 }], sesiones: g.sesiones }, contexto: { ...nada, conVisita: new Set([existentes[0]!.id, existentes[1]!.id]) }, forzarSemana: true })
    expect(f.conservar).toHaveLength(2)
    expect(f.semanas[0]!.objetivo).toBeGreaterThanOrEqual(2)
    expect(g.sesiones[0]!.contenido.habitual.minutos).toBeLessThanOrEqual(25)
  })

  it('a mitad de semana, la complicada baja el objetivo y no cuenta lo perdido', () => {
    const g = generarSemana({ usuarioId: 'j', respuestas: { ...JAIME_FICTICIO.entreno, sesionesComplicada: 1 }, semana: LUN, semanaBloque: 0, catalogo: CAT, modo: 'complicada' })
    const propuesta = { semanas: [{ semana: LUN, modo: 'complicada' as const, objetivo: 1 }], sesiones: g.sesiones.map((s) => ({ ...s, fecha: '2026-12-23' })) }
    const base = { usuarioId: 'j', desde: '2026-12-22', existentes, semanasExistentes: semanas, propuesta, forzarSemana: true }
    const hecha = fusionar({ ...base, contexto: { ...nada, conVisita: new Set([existentes[0]!.id]) } })
    expect(hecha.semanas[0]!.objetivo).toBe(1)
    expect(hecha.escribir).toHaveLength(0)
    const perdida = fusionar({ ...base, contexto: nada })
    expect(perdida.semanas[0]!.objetivo).toBe(1)
    expect(perdida.escribir.map((s) => s.fecha)).toEqual(['2026-12-23'])
  })

  it('semana complicada con cero sesiones es una semana de descanso', () => {
    const g = generarSemana({ usuarioId: 'j', respuestas: { ...JAIME_FICTICIO.entreno, sesionesComplicada: 0 }, semana: LUN, semanaBloque: 0, catalogo: CAT, modo: 'complicada' })
    const f = fusionar({ usuarioId: 'j', desde: LUN, existentes, semanasExistentes: semanas, propuesta: { semanas: [g], sesiones: g.sesiones }, contexto: nada, forzarSemana: true })
    expect(f.quitar).toHaveLength(3)
    expect(f.semanas[0]!.objetivo).toBe(0)
    expect(resumenSemana(LUN, [], [{ ...f.semanas[0]!, manual: true }], []).texto).toBe('Semana de descanso')
  })

  it('una semana ajustada a mano no la cambia un plan nuevo', () => {
    const f = fusionar({ usuarioId: 'j', desde: LUN, existentes, semanasExistentes: semanas.map((s, i) => ({ ...s, manual: i === 0 })), propuesta: plan(con({ diasPorSemana: 1, dias: [4] }), 'j'), contexto: nada })
    expect(f.escribir.some((s) => s.semana === LUN)).toBe(false)
    expect(f.quitar.some((s) => s.semana === LUN)).toBe(false)
  })

  describe('ajustar la semana en curso', () => {
    const ajustar = (hoy: string, x: { sesiones?: number; modo?: 'habitual' | 'complicada'; hechas?: string[]; existentes?: SesionGuardada[]; visitadas?: string[] } = {}) => ajustarSemana({
      usuarioId: 'j', respuestas: JAIME_FICTICIO.entreno, semana: LUN, semanaBloque: 0, catalogo: CAT, modo: x.modo ?? 'complicada', sesiones: x.sesiones ?? 2, hoy,
      existentes: x.existentes ?? existentes, semanasExistentes: semanas, contexto: { ...nada, conVisita: new Set(x.hechas ?? []) }, diasConVisita: new Set(x.visitadas ?? []),
    })
    const propias = existentes.filter((s) => s.semana === LUN)
    const total = (f: ReturnType<typeof ajustar>, hechas: string[], hoy: string) => new Set([...f.conservar.filter((s) => hechas.includes(s.id) || (s.manual && s.fecha >= hoy)), ...f.escribir].map((s) => s.fecha)).size

    it('el objetivo siempre se puede cumplir, sea cual sea el día, lo hecho y lo pedido', () => {
      for (let d = 0; d < 7; d++) for (let n = 0; n <= 3; n++) for (const modo of ['complicada', 'habitual'] as const) for (let h = 0; h <= propias.filter((s) => s.fecha <= sumarDias(LUN, d)).length; h++) {
        const hoy = sumarDias(LUN, d)
        const hechas = propias.slice(0, h).map((s) => s.id)
        const f = ajustar(hoy, { sesiones: n, modo, hechas, visitadas: propias.slice(0, h).map((s) => s.fecha) })
        const caso = `${hoy} ${modo} n=${n} hechas=${h}`
        expect(f.semanas[0]!.objetivo, caso).toBe(total(f, hechas, hoy))
        expect(f.semanas[0]!.objetivo, caso).toBeGreaterThanOrEqual(h)
        expect(f.escribir.every((s) => s.fecha >= hoy && s.fecha <= '2026-12-27'), caso).toBe(true)
        if (modo === 'complicada') expect(f.semanas[0]!.objetivo, caso).toBe(Math.max(h, Math.min(n, h + (7 - d) - (propias.slice(0, h).some((s) => s.fecha === hoy) ? 1 : 0))))
        for (const s of propias.filter((y) => y.fecha < hoy)) expect(f.quitar.includes(s), caso).toBe(false)
      }
    })
    it('el domingo, sin nada hecho, no pide dos sesiones: cabe una', () => {
      const f = ajustar('2026-12-27')
      expect([f.semanas[0]!.objetivo, f.escribir.map((s) => s.fecha)]).toEqual([1, ['2026-12-27']])
    })
    it('si tus días ya han pasado usa los que quedan, sin repetir la ficha hecha', () => {
      const f = ajustar('2026-12-25', { hechas: [propias[0]!.id], visitadas: ['2026-12-21'], existentes: propias.filter((s) => s.fecha < '2026-12-25') })
      expect(f.semanas[0]!.objetivo).toBe(2)
      expect(f.escribir[0]!.contenido.clase).not.toBe(propias[0]!.contenido.clase)
    })
    it('respeta lo movido a mano y lo omitido', () => {
      const mano = propias.map((s, i) => (i === 2 ? { ...s, manual: true } : s))
      const f = ajustar('2026-12-22', { sesiones: 1, existentes: mano })
      expect(f.conservar).toContain(mano[2])
      expect([f.semanas[0]!.objetivo, f.escribir]).toEqual([1, []])
      const omitida = propias.map((s, i) => (i === 2 ? { ...s, estado: 'omitida' as const } : s))
      expect(ajustar('2026-12-22', { sesiones: 1, existentes: omitida }).conservar).toContain(omitida[2])
    })
    it('una semana que aún no ha empezado queda como antes', () => {
      const f = ajustar(LUN, { modo: 'habitual', sesiones: 3 })
      expect(f.escribir.map((s) => [s.id, s.fecha, s.contenido])).toEqual(propias.map((s) => [s.id, s.fecha, s.contenido]))
    })
  })

  it('el resumen separa plan, visitas al gimnasio y entrenos en casa', () => {
    const v: Visita[] = [{ id: '1', fecha: '2026-12-21', lugar: 'gimnasio', sesionId: existentes[0]!.id, extra: false }, { id: '2', fecha: '2026-12-22', lugar: 'casa', sesionId: null, extra: false }, { id: '3', fecha: '2026-12-21', lugar: 'gimnasio', sesionId: null, extra: true }]
    expect(resumenSemana(LUN, existentes, semanas, v)).toMatchObject({ texto: '1 de 3 sesiones', gimnasio: 2, casa: 1 })
  })

  it('un entreno añadido a mano lleva su nombre en el identificador, y cabe en la hoja', () => {
    const id = idConNombre('3f2a9c1e-0b7d-4e55-9a10-6c1d2e3f4a5b', 'Caminar')
    expect(nombreEnId(id)).toBe('Caminar')
    expect(nombreEnId('3f2a9c1e-0b7d-4e55-9a10-6c1d2e3f4a5b'), 'una visita normal no tiene nombre').toBeNull()
    expect(nombreEnId(idConNombre('x', 'Cadera: y espalda'))).toBe('Cadera: y espalda')
    expect(idConNombre('3f2a9c1e-0b7d-4e55-9a10-6c1d2e3f4a5b', 'x'.repeat(200), 123.456, 9999.4).length, 'el identificador admite 80 caracteres').toBeLessThanOrEqual(80)
    // Con distancia y tiempo: «…:Correr|5.2|31».
    const conDatos = idConNombre('3f2a9c1e-0b7d-4e55-9a10-6c1d2e3f4a5b', 'Correr', 5.2, 31)
    expect(conDatos).toBe('3f2a9c1e-0b7d-4e55-9a10-6c1d2e3f4a5b:Correr|5.2|31')
    expect(apuntadoEnId(conDatos)).toEqual({ nombre: 'Correr', km: 5.2, min: 31 })
    expect(apuntadoEnId(idConNombre('x', 'Nadar', null, 40))).toEqual({ nombre: 'Nadar', km: null, min: 40 })
    expect(apuntadoEnId(idConNombre('x', 'Caminar'))).toEqual({ nombre: 'Caminar', km: null, min: null })
    expect(apuntadoEnId(idConNombre('x', 'Correr', 0, -3)), 'ni ceros ni negativos').toEqual({ nombre: 'Correr', km: null, min: null })
  })

  it('cada visita al gimnasio cuenta una vez, se marque como se marque', () => {
    const v = (id: string, x: Partial<Visita> = {}): Visita => ({ id, fecha: '2026-12-21', lugar: 'gimnasio', sesionId: null, extra: false, ...x })
    const tras = (...xs: Visita[]) => contarVisitas(xs.reduce<Visita[]>(anotarVisita, []))
    expect(tras(v('1'), v('1'), v('2'))).toEqual({ gimnasio: 1, casa: 0 })
    expect(tras(v('1'), v('2', { sesionId: 's' }), v('3', { sesionId: 's' }))).toEqual({ gimnasio: 1, casa: 0 })
    expect(tras(v('1', { sesionId: 's' }), v('2', { sesionId: 't' }))).toEqual({ gimnasio: 1, casa: 0 })
    expect(tras(v('1'), v('2', { extra: true }), v('2', { extra: true }))).toEqual({ gimnasio: 2, casa: 0 })
    expect(tras(v('1'), v('2', { lugar: 'casa' }), v('3', { fecha: '2026-12-22' }))).toEqual({ gimnasio: 2, casa: 1 })
  })

  it('fecha de aplicación por defecto', () => {
    expect(aplicarDesde('2026-12-16')).toBe(LUN)
    expect(aplicarDesde('2026-12-23')).toBe('2026-12-28')
    expect(aplicarDesde('2026-12-28')).toBe('2026-12-28')
  })
})
