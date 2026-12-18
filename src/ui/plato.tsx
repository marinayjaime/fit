import { FOTOS } from '../contenido/fotos.ts'

/** Sin foto, un dibujo de la familia del plato. La receta y sus avisos se leen en la ficha. */
const familias: [RegExp, string][] = [
  [/^(gachas|yogur|cuenco|avena|tortitas)/, 'avena'],
  [/^tostada/, 'tostada'],
  [/^salmon/, 'salmon'],
  [/^(merluza|bacalao)/, 'pescado'],
  [/^(pollo|pavo|cerdo)/, 'pollo'],
  [/^(ensalada|tacos|wraps)/, 'ensalada'],
  [/^(crema|sopa)/, 'crema'],
  [/^(tortilla|revuelto)/, 'tortilla'],
  [/^(arroz|quinoa|cuscus)/, 'arroz'],
  [/^pasta/, 'pasta'],
  [/^guiso/, 'guiso'],
  [/^pisto/, 'pisto'],
]

export const tieneFoto = (id: string): boolean => id in FOTOS

export function Plato({ id }: { id: string }) {
  if (tieneFoto(id)) return <img className="vajilla foto" src={`${import.meta.env.BASE_URL}platos/${id}.webp`} alt="" width="640" height="480" loading="lazy" decoding="async" />
  const tipo = familias.find(([patron]) => patron.test(id))?.[1] ?? 'verduras'
  return <img className="vajilla" src={`${import.meta.env.BASE_URL}volumen/${tipo}.png`} alt="" width="272" height="272" />
}

/** Quién hizo la foto y con qué licencia se usa. */
export function CreditoFoto({ id }: { id: string }) {
  const f = FOTOS[id]
  return f ? <p className="peq suave credito">Foto: <a href={f[2]} target="_blank" rel="noreferrer">{f[0]}</a>, {f[1]}, recortada.</p> : null
}
