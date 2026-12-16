import type { Cocina } from '../dominio/menu.ts'
import { ingredientePorId } from './ingredientes.ts'
import { MENUS_BASE } from './menus.ts'
import { recetaPorId } from './recetas.ts'

export const COCINA: Cocina = { ingredientes: ingredientePorId, recetas: recetaPorId, menus: MENUS_BASE }
