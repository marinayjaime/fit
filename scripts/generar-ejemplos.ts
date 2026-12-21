/**
 * Genera docs/EJEMPLOS.md con los motores reales y las dos personas ficticias de las pruebas.
 * Uso: npm run ejemplos. Una prueba avisa si el documento se queda atrás.
 */
import { writeFileSync } from 'node:fs'
import { ejercicioPorId } from '../src/contenido/ejercicios.ts'
import { EXPERIENCIAS, OBJETIVOS } from '../src/dominio/cuestionario.ts'
import { generarPlan, generarSemana } from '../src/dominio/entreno.ts'
import { formatear, listaDias } from '../src/dominio/fechas.ts'
import type { VersionSesion } from '../src/dominio/tipos.ts'
import { JAIME_FICTICIO, MARINA_FICTICIA } from '../tests/unidad/ejemplos.ts'

const LUNES = '2026-12-21'
// El perfil decide la variante de la rutina: la suave para Marina y la del entrenador para Jaime.
const M = { id: 'marina', nombre: 'Marina (ficticia)', r: MARINA_FICTICIA }
const J = { id: 'jaime', nombre: 'Jaime (ficticio)', r: JAIME_FICTICIO }
type Persona = typeof M
const tabla = (cab: string[], filas: string[][]) => [cab, cab.map(() => '---'), ...filas].map((f) => `| ${f.join(' | ')} |`).join('\n')
const ejercicios = (v: VersionSesion) => v.principal.map((i) => `${ejercicioPorId[i.ejercicioId]!.nombre} ${i.km ? `${i.km} km mínimo` : i.reps ? i.reps.join('-') : `${i.series} × ${i.min === i.max ? i.max : `${i.min}-${i.max}`}`}${i.bloque ? ` [${i.bloque}]` : ''}`).join('; ')

function respuestas({ nombre, r: { entreno: e } }: Persona): string {
  return `### Respuestas de ${nombre}\n\n${tabla(['Pregunta', 'Respuesta'], [
    ['1. Objetivo', [e.objetivo, e.objetivo2].filter((x) => x !== null).map((o) => OBJETIVOS.find((x) => x.id === o)!.nombre).join(' y, en segundo lugar, ')],
    ['2. Peso', 'Sin indicar'],
    ['3. Días', `${e.diasPorSemana}: ${listaDias(e.dias)}`],
    ['4. Tiempo', `${e.minutos} min, ${e.minutosPrisa} con prisa`],
    ['5. Experiencia', EXPERIENCIAS.find((x) => x.id === e.experiencia)!.nombre],
    ['6. Semana complicada', `${e.sesionesComplicada} ${e.sesionesComplicada === 1 ? 'sesión' : 'sesiones'}`],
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
export function ejemplos(): string {
  return `# Dos ejemplos ficticios, del cuestionario al calendario

<!-- Generado con \`npm run ejemplos\`. No lo edites a mano. -->

Son respuestas inventadas para las pruebas, no las de ninguna persona real. Todo lo que sigue lo ha calculado el motor de la aplicación. El efecto de cada pregunta se explica en [COMO_FUNCIONA.md](COMO_FUNCIONA.md).

## 1. Cuestionario

${respuestas(M)}

${respuestas(J)}

## 2. Calendario

${calendario(M)}

${calendario(J)}
`
}
if (process.argv[1]?.endsWith('generar-ejemplos.ts')) writeFileSync(new URL('../docs/EJEMPLOS.md', import.meta.url), ejemplos())
