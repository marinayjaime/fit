import type { Datos } from '../datos/almacen.ts'
import { listaCompra, necesidades } from './compra.ts'
import { NOMBRE_TIPO, TIPOS_COMIDA } from './cuestionario.ts'
import { lunesDe, sumarDias } from './fechas.ts'
import { recetaDe, type Cocina } from './menu.ts'
import { csv } from './progreso.ts'
import type { Ejercicio, FechaCivil, Seccion } from './tipos.ts'

type Tabla = { archivo: string; texto: string }
/** Solo datos de la cuenta abierta. */
export function exportarPersonal(d: Datos, cat: Record<string, Ejercicio>): Tabla[] {
  const ent = new Map(d.entrenos.map((e) => [e.id, e]))
  return [
    { archivo: 'sesiones', texto: csv(['fecha_prevista', 'semana', 'sesion', 'titulo', 'tipo', 'estado', 'fecha_realizada'], d.sesiones.map((s) => { const v = d.visitas.find((x) => x.sesionId === s.id); return [s.fecha, s.semana, s.contenido.clase, s.contenido.titulo, s.tipo, v ? 'realizada' : s.estado, v?.fecha] })) },
    { archivo: 'asistencia', texto: csv(['fecha', 'lugar', 'completa_sesion', 'otra_visita_del_dia'], d.visitas.map((v) => [v.fecha, v.lugar, !!v.sesionId, v.extra])) },
    { archivo: 'series', texto: csv(['fecha', 'sesion', 'version', 'ejercicio', 'serie', 'cantidad', 'medida', 'por_lado', 'carga_kg', 'modo_carga', 'esfuerzo', 'hecha'], [...d.series].sort((a, b) => (ent.get(a.entreno)?.fecha ?? '').localeCompare(ent.get(b.entreno)?.fecha ?? '') || a.clave.localeCompare(b.clave) || a.numero - b.numero).map((s) => { const e = ent.get(s.entreno); return [e?.fecha, e?.contenido.titulo, e?.version, cat[s.ejercicio]?.nombre ?? e?.contenido.nombres[s.ejercicio] ?? s.ejercicio, s.numero, s.cantidad, cat[s.ejercicio]?.medida, s.porLado, s.cargaKg, s.modoCarga, s.esfuerzo, s.hecha] })) },
    { archivo: 'medidas', texto: csv(['fecha', 'tipo', 'valor', 'unidad'], d.medidas.map((m) => [m.fecha, m.tipo, m.valor, m.tipo === 'peso' ? 'kg' : 'cm']).concat(d.ajustes.pesoObjetivo == null ? [] : [['', 'peso objetivo', d.ajustes.pesoObjetivo, 'kg']])) },
    { archivo: 'revisiones', texto: csv(['semana', 'energia', 'dificultad', 'nota'], d.revisiones.map((r) => [r.semana, r.energia, r.dificultad, r.nota])) },
  ]
}

/** Menú y compra del hogar, aparte de lo personal. */
export function exportarHogar(d: Datos, cocina: Cocina, secciones: Record<Seccion, string>): Tabla[] {
  const quien = new Map<string, string>(d.miembros.map((m) => [m.id, m.nombre]))
  const menu = [...d.menu.comidas].sort((a, b) => a.fecha.localeCompare(b.fecha) || TIPOS_COMIDA.indexOf(a.tipo) - TIPOS_COMIDA.indexOf(b.tipo)).flatMap((c) => d.menu.asignaciones.filter((a) => a.comida === c.id).map((a) => {
    const p = d.menu.preparaciones.find((x) => x.id === a.preparacion)
    return [c.fecha, NOMBRE_TIPO[c.tipo], quien.get(a.para), a.come === 'casa' ? 'En casa' : 'Fuera', recetaDe(d.menu, a, cocina)?.nombre, a.come === 'casa' ? a.raciones : null, p?.fecha, a.sustituciones.map((s) => `${cocina.ingredientes[s.a]?.nombre} por ${cocina.ingredientes[s.de]?.nombre}`).join(', ')]
  }))
  const semanas = [...new Set([...d.menu.preparaciones.map((p) => lunesDe(p.fecha)), ...d.articulos.map((a) => a.semana)])].sort()
  return [
    { archivo: 'hogar-menu', texto: csv(['fecha', 'comida', 'persona', 'donde', 'receta', 'raciones', 'se_cocina', 'sustituciones'], menu) },
    { archivo: 'hogar-compra', texto: csv(['semana', 'seccion', 'articulo', 'cantidad', 'estado'], semanas.flatMap((s) => listaCompra(necesidades(d.menu, s, d.tiposCompra[s] ?? TIPOS_COMIDA, cocina), d.articulos, s).map((l) => [s, secciones[l.seccion], l.nombre, l.cantidad, l.falta ? `faltan ${l.falta}` : l.estado]))) },
  ]
}

/** Citas de día completo con las sesiones futuras. */
export function exportarIcs(d: Datos, hoy: FechaCivil, ahora: Date): string {
  const f = (x: string) => x.replaceAll('-', '')
  const sello = ahora.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const citas = d.sesiones.filter((s) => s.fecha >= hoy && s.estado === 'planificada' && !d.visitas.some((v) => v.sesionId === s.id)).flatMap((s) => ['BEGIN:VEVENT', `UID:${s.id}@fit`, `DTSTAMP:${sello}`, `DTSTART;VALUE=DATE:${f(s.fecha)}`, `DTEND;VALUE=DATE:${f(sumarDias(s.fecha, 1))}`, `SUMMARY:Entreno: ${s.contenido.titulo}`, `DESCRIPTION:${s.contenido.habitual.minutos} min\\, o ${s.contenido.corta.minutos} min con prisa`, 'TRANSP:TRANSPARENT', 'END:VEVENT'])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FIT//ES', 'CALSCALE:GREGORIAN', ...citas, 'END:VCALENDAR', ''].join('\r\n')
}
