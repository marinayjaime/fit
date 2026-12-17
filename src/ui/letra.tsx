import type { ClasePlantilla } from '../dominio/tipos.ts'
const CORTA: Record<ClasePlantilla, string> = { A: 'A', B: 'B', C: 'C', D: 'D', E: 'E', U: '1', MOV: 'Mov', CAR: 'Car' }
export const Letra = ({ clase, mini }: { clase: ClasePlantilla; mini?: boolean }) => <span className={`letra${mini ? ' mini' : ''}${CORTA[clase].length > 1 ? ' larga' : ''}`} aria-hidden="true">{CORTA[clase]}</span>
export const letraDe = (c: ClasePlantilla): string => CORTA[c]
