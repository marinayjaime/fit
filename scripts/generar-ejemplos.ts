/**
 * Genera docs/EJEMPLOS.md con los motores reales y las dos personas ficticias de las pruebas.
 * Uso: npm run ejemplos. Una prueba avisa si el documento se queda atrás.
 */
import { writeFileSync } from 'node:fs'
import { COCINA } from '../src/contenido/cocina.ts'
import { ejercicioPorId } from '../src/contenido/ejercicios.ts'
import { NOMBRE_SECCION } from '../src/contenido/ingredientes.ts'
import { listaCompra, necesidades, ORDEN_SECCIONES } from '../src/dominio/compra.ts'
import { EXPERIENCIAS, MODALIDADES, NOMBRE_TIPO, OBJETIVOS, TIPOS_COMIDA } from '../src/dominio/cuestionario.ts'
import { generarPlan, generarSemana } from '../src/dominio/entreno.ts'
import { diasDeSemana, formatear, listaDias } from '../src/dominio/fechas.ts'
import { acuerdoSugerido, MENU_VACIO, num, proponerMenu, type Menu, type PreferenciasCocina } from '../src/dominio/menu.ts'
import type { Respuestas, VersionSesion } from '../src/dominio/tipos.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from '../tests/unidad/ejemplos.ts'

const LUNES = '2026-12-21'
const M = { id: 'marina-ficticia', nombre: 'Marina (ficticia)', r: MARINA_FICTICIA }
const J = { id: 'jaime-ficticio', nombre: 'Jaime (ficticio)', r: JAIME_FICTICIO }
type Persona = typeof M
const prefs = (r: Respuestas): PreferenciasCocina => ({ minutos: r.nutricion.minutosCocina, presupuesto: r.nutricion.presupuesto, modalidad: r.nutricion.modalidad })
const tabla = (cab: string[], filas: string[][]) => [cab, cab.map(() => '---'), ...filas].map((f) => `| ${f.join(' | ')} |`).join('\n')
const ejercicios = (v: VersionSesion) => v.principal.map((i) => `${ejercicioPorId[i.ejercicioId]!.nombre} ${i.series} × ${i.min === i.max ? i.max : `${i.min}-${i.max}`}`).join('; ')

function respuestas({ nombre, r: { entreno: e, nutricion: n } }: Persona): string {
  const fuera = TIPOS_COMIDA.filter((t) => n.fuera[t].length).map((t) => `${NOMBRE_TIPO[t].toLowerCase()} del ${listaDias(n.fuera[t])}`).join(', ')
  return `### Respuestas de ${nombre}\n\n${tabla(['Pregunta', 'Respuesta'], [
    ['1. Objetivo', [e.objetivo, e.objetivo2].filter((x) => x !== null).map((o) => OBJETIVOS.find((x) => x.id === o)!.nombre).join(' y, en segundo lugar, ')],
    ['2. Días', `${e.diasPorSemana}: ${listaDias(e.dias)}`],
    ['3. Tiempo', `${e.minutos} min, ${e.minutosPrisa} con prisa`],
    ['4. Experiencia', EXPERIENCIAS.find((x) => x.id === e.experiencia)!.nombre],
    ['5. Evitar', e.evitar.ejercicios.map((id) => ejercicioPorId[id]!.nombre).join(', ') || 'Nada'],
    ['6. Semana complicada', `${e.sesionesComplicada} ${e.sesionesComplicada === 1 ? 'sesión' : 'sesiones'}`],
    ['7. Comidas', `${TIPOS_COMIDA.filter((t) => n.comidas[t]).map((t) => NOMBRE_TIPO[t]).join(', ')}. Fuera: ${fuera}`],
    ['8. Restricciones', n.restricciones.estado === 'indicadas' ? 'Alergia a frutos de cáscara, más una nota privada' : 'Ninguna'],
    ['9. Cocina', `${n.minutosCocina} min. Presupuesto: ${n.presupuesto.estado === 'rango' ? `${n.presupuesto.min}-${n.presupuesto.max} € a la semana` : 'por decidir'}`],
    ['10. Modalidad', MODALIDADES.find((m) => m.id === n.modalidad)!.nombre],
  ])}`
}
function calendario({ id, nombre, r }: Persona): string {
  const plan = generarPlan({ usuarioId: id, respuestas: r.entreno, desde: LUNES, catalogo: ejercicioPorId })
  const primera = plan.sesiones.filter((s) => s.semana === LUNES)
  const dura = generarSemana({ usuarioId: id, respuestas: r.entreno, semana: LUNES, semanaBloque: 0, catalogo: ejercicioPorId, modo: 'complicada' })
  return `### Calendario de ${nombre}

${plan.sesiones.length} sesiones en cuatro semanas. Primera semana:

${tabla(['Día', 'Ficha', 'Habitual', 'Con prisa'], primera.map((s) => [formatear(s.fecha, 'largo'), `${s.contenido.clase}. ${s.contenido.titulo}`, `${s.contenido.habitual.minutos} min. ${ejercicios(s.contenido.habitual)}`, `${s.contenido.corta.minutos} min. ${ejercicios(s.contenido.corta)}`]))}

Por qué: ${plan.explicaciones.join(' ')}

Si marca esta semana como complicada: ${dura.sesiones.map((s) => `${formatear(s.fecha, 'largo')} (${s.contenido.habitual.minutos} min)`).join(' y ')}.`
}
function proponer(p: Persona, otro: Persona, actual: Menu, preferencias: PreferenciasCocina) {
  return proponerMenu({ hogar: 'hogar-ficticio', usuario: p.id, otros: [{ id: otro.id, evitar: null }], desde: LUNES, semanas: [LUNES], respuestas: p.r.nutricion, preferencias, actual, cocina: COCINA })
}
function filasMenu(m: Menu): string[][] {
  return diasDeSemana(LUNES).map((f) => [formatear(f, 'largo'), ...TIPOS_COMIDA.map((t) => {
    const c = m.comidas.find((x) => x.fecha === f && x.tipo === t)
    if (!c) return '–'
    return m.asignaciones.filter((a) => a.comida === c.id).map((a) => {
      const quien = a.para === M.id ? 'Marina' : 'Jaime'
      if (a.come === 'fuera') return `${quien}: fuera`
      const p = m.preparaciones.find((x) => x.id === a.preparacion)
      if (!p) return `${quien}: por revisar`
      const cambio = a.sustituciones.map((s) => `, con ${COCINA.ingredientes[s.a]!.nombre.toLowerCase()} en vez de ${COCINA.ingredientes[s.de]!.nombre.toLowerCase()}`).join('')
      return `${quien}: ${COCINA.recetas[p.receta]!.nombre}${cambio}${p.fecha !== f ? ` (cocinado el ${formatear(p.fecha, 'corto')})` : ''}${a.estado === 'por-verificar' ? ' · Por verificar' : ''}`
    }).join('<br>')
  })])
}

export function ejemplos(): string {
  const marina = proponer(M, J, MENU_VACIO, prefs(M.r))
  const acuerdo = acuerdoSugerido(prefs(M.r), prefs(J.r))
  const ambos = proponer(J, M, marina.menu, acuerdo)
  const lineas = listaCompra(necesidades(ambos.menu, LUNES, TIPOS_COMIDA, COCINA), [], LUNES)
  return `# Dos ejemplos ficticios, del cuestionario a la compra

<!-- Generado con \`npm run ejemplos\`. No lo edites a mano. -->

Son respuestas inventadas para las pruebas, no las de ninguna persona real. Todo lo que sigue lo han calculado los motores de la aplicación. El efecto de cada pregunta se explica en [COMO_FUNCIONA.md](COMO_FUNCIONA.md).

## 1. Cuestionario

${respuestas(M)}

${respuestas(J)}

## 2. Calendario

${calendario(M)}

${calendario(J)}

## 3. Menú de la semana del 21 de diciembre

Marina confirma primero y publica sus comidas. Después confirma Jaime, que se suma a los platos publicados cuando encajan con sus respuestas.

Sus criterios de cocina no coinciden, así que la vista previa propone un acuerdo: ${acuerdo.minutos} min, ${acuerdo.presupuesto.estado === 'rango' ? `${acuerdo.presupuesto.min}-${acuerdo.presupuesto.max} €` : 'presupuesto por decidir'} y «${MODALIDADES.find((x) => x.id === acuerdo.modalidad)!.nombre.toLowerCase()}». Se puede cambiar antes de aceptar.

Criterios aplicados a Marina: ${marina.criterios.join(' ')}

Criterios aplicados a Jaime: ${ambos.criterios.join(' ')}

${tabla(['Día', 'Desayuno', 'Comida', 'Cena'], filasMenu(ambos.menu))}

«Por verificar» aparece donde hay que mirar las etiquetas y trazas del producto concreto por la alergia de Marina. Jaime ve ese aviso en el plato, pero no el motivo ni la nota privada.

## 4. Compra compartida

Una sola lista para ${num(ambos.menu.preparaciones.reduce((s, p) => s + p.raciones, 0))} raciones cocinadas. Las sobras no se compran dos veces y la comida que Marina hace fuera no cuenta.

${ORDEN_SECCIONES.filter((s) => lineas.some((l) => l.seccion === s)).map((s) => `**${NOMBRE_SECCION[s]}**\n\n${lineas.filter((l) => l.seccion === s).map((l) => `- ${l.nombre}${l.cantidad ? `: ${l.cantidad}` : ''}`).join('\n')}`).join('\n\n')}
`
}
if (process.argv[1]?.endsWith('generar-ejemplos.ts')) writeFileSync(new URL('../docs/EJEMPLOS.md', import.meta.url), ejemplos())
