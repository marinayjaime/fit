/** Las familias son ilustrativas. La receta y sus avisos se leen en la ficha. */
const familias: [RegExp, string][] = [
  [/^(gachas|yogur|cuenco|avena|tortitas)/, 'avena'],
  [/^tostada/, 'tostada'],
  [/^salmon/, 'salmon'],
  [/^(merluza|bacalao)/, 'pescado'],
  [/^(pollo|pavo|cerdo)/, 'pollo'],
  [/^(ensalada|tacos)/, 'ensalada'],
  [/^(crema|sopa)/, 'crema'],
  [/^(tortilla|revuelto)/, 'tortilla'],
  [/^(arroz|quinoa|cuscus)/, 'arroz'],
  [/^pasta/, 'pasta'],
  [/^(lentejas|garbanzos|alubias|curry)/, 'guiso'],
]

export function Plato({ id }: { id: string }) {
  const tipo = familias.find(([patron]) => patron.test(id))?.[1] ?? 'verduras'
  return <img className="vajilla" src={`${import.meta.env.BASE_URL}volumen/${tipo}.png`} alt="" width="272" height="272" />
}
