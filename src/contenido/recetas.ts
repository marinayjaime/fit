import type { Receta } from '../dominio/tipos.ts'
import { CENAS } from './recetas-cenas.ts'
import { COMIDAS } from './recetas-comidas.ts'
import { DESAYUNOS } from './recetas-desayunos.ts'

export const RECETAS: Receta[] = [...DESAYUNOS, ...COMIDAS, ...CENAS]

export const recetaPorId: Record<string, Receta> = Object.fromEntries(RECETAS.map((r) => [r.id, r]))
