import type { Tentempie } from '../dominio/tipos.ts'
import { l } from './crear-receta.ts'

/** Ideas opcionales para una persona. No entran en la compra salvo que se añadan a mano. */
export const TENTEMPIES: Tentempie[] = [
  { id: 'fruta-nueces', nombre: 'Manzana con un puñado de nueces', ingredientes: [l('manzana', 150), l('nueces', 20)] },
  { id: 'yogur-fruta', nombre: 'Kéfir con pera', ingredientes: [l('kefir', 125), l('pera', 150)] },
  { id: 'zanahoria-yogur', nombre: 'Bastones de zanahoria con salsa de kéfir y limón', ingredientes: [l('zanahoria', 120), l('kefir', 80), l('limon', 0.25)] },
  { id: 'mandarinas-almendras', nombre: 'Mandarinas con almendras', ingredientes: [l('mandarina', 150), l('almendras', 20)] },
  { id: 'tostada-tomate', nombre: 'Media tostada con tomate', ingredientes: [l('pan-integral', 40), l('tomate', 80), l('aceite-oliva', 5)] },
  { id: 'platano', nombre: 'Un plátano', ingredientes: [l('platano', 130)], nota: 'Cómodo para llevar al gimnasio.' },
  { id: 'queso-cherry', nombre: 'Queso con tomates cherry', ingredientes: [l('queso-light', 50), l('tomate-cherry', 100)] },
  { id: 'fruta-soja', nombre: 'Yogur de soja con mandarina', ingredientes: [l('yogur-soja', 125), l('mandarina', 130)] },
]
