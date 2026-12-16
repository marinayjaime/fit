import type { Alergeno, GrupoAlimento, Ingrediente, Seccion, Unidad } from '../dominio/tipos.ts'

/**
 * Catálogo canónico de ingredientes. Cada uno tiene UNA unidad de compra.
 * El agua y la sal se dan por supuestas y no figuran en las recetas.
 * `contiene` recoge el alérgeno propio del alimento; `porVerificar`, lo que depende
 * de la etiqueta o de las trazas del producto concreto. Ninguna lista garantiza su ausencia.
 */

export const NOMBRE_ALERGENO: Record<Alergeno, string> = {
  gluten: 'Gluten',
  crustaceos: 'Crustáceos',
  huevo: 'Huevo',
  pescado: 'Pescado',
  cacahuete: 'Cacahuete',
  soja: 'Soja',
  lacteos: 'Lácteos',
  'frutos-cascara': 'Frutos de cáscara',
  apio: 'Apio',
  mostaza: 'Mostaza',
  sesamo: 'Sésamo',
  sulfitos: 'Sulfitos',
  altramuces: 'Altramuces',
  moluscos: 'Moluscos',
}

export const NOMBRE_SECCION: Record<Seccion, string> = {
  'fruta-verdura': 'Fruta y verdura',
  'legumbres-despensa': 'Legumbres y despensa',
  frigorifico: 'Frigorífico',
  'carne-pescado': 'Carnicería y pescado',
  congelados: 'Congelados',
  otros: 'Otros',
}

type Extra = Partial<Pick<Ingrediente, 'contiene' | 'porVerificar' | 'notaPeso' | 'envase' | 'basico'>>

const ing = (
  id: string,
  nombre: string,
  seccion: Seccion,
  grupo: GrupoAlimento,
  unidad: Unidad,
  extra: Extra = {},
): Ingrediente => ({ id, nombre, seccion, grupo, unidad, contiene: [], porVerificar: [], ...extra })

const FV: Seccion = 'fruta-verdura'
const DES: Seccion = 'legumbres-despensa'
const FRI: Seccion = 'frigorifico'
const CP: Seccion = 'carne-pescado'
const CON: Seccion = 'congelados'

const crudo = 'Peso en crudo, sin limpiar.'
const escurrido = 'Peso escurrido.'
const seco = 'Peso en seco.'

export const INGREDIENTES: Ingrediente[] = [
  // Hortalizas y tubérculos
  ing('tomate', 'tomates', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('tomate-cherry', 'tomates cherry', FV, 'hortaliza', 'g', { envase: 'tarrina de 250 g' }),
  ing('cebolla', 'cebollas', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('ajo', 'ajo (dientes)', FV, 'hortaliza', 'ud', { notaPeso: 'Se cuenta por dientes.', envase: 'una cabeza tiene unos 10 dientes', basico: true }),
  ing('puerro', 'puerros', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('pimiento-rojo', 'pimientos rojos', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('pimiento-verde', 'pimientos verdes', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('calabacin', 'calabacines', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('berenjena', 'berenjenas', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('zanahoria', 'zanahorias', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('brocoli', 'brócoli', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('coliflor', 'coliflor', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('calabaza', 'calabaza', FV, 'hortaliza', 'g', { notaPeso: 'Peso pelada y sin semillas.' }),
  ing('espinacas', 'espinacas frescas', FV, 'hortaliza', 'g', { envase: 'bolsa de 300 g' }),
  ing('hojas-ensalada', 'mezcla de hojas para ensalada', FV, 'hortaliza', 'g', { envase: 'bolsa de 150-200 g' }),
  ing('pepino', 'pepinos', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('champinones', 'champiñones', FV, 'hortaliza', 'g', { envase: 'bandeja de 250-300 g' }),
  ing('lombarda', 'col lombarda', FV, 'hortaliza', 'g', { notaPeso: crudo }),
  ing('patata', 'patatas', FV, 'tuberculo', 'g', { notaPeso: crudo }),
  ing('boniato', 'boniatos', FV, 'tuberculo', 'g', { notaPeso: crudo }),
  // Fruta
  ing('aguacate', 'aguacates', FV, 'grasa', 'ud', { notaPeso: 'Pieza mediana.' }),
  ing('limon', 'limones', FV, 'fruta', 'ud', { notaPeso: 'Pieza mediana.' }),
  ing('naranja', 'naranjas', FV, 'fruta', 'g', { notaPeso: crudo }),
  ing('mandarina', 'mandarinas', FV, 'fruta', 'g', { notaPeso: crudo }),
  ing('manzana', 'manzanas', FV, 'fruta', 'g', { notaPeso: crudo }),
  ing('pera', 'peras', FV, 'fruta', 'g', { notaPeso: crudo }),
  ing('platano', 'plátanos', FV, 'fruta', 'g', { notaPeso: 'Peso con piel.' }),
  ing('kiwi', 'kiwis', FV, 'fruta', 'g', { notaPeso: crudo }),
  // Legumbres
  ing('garbanzos-bote', 'garbanzos cocidos en bote', DES, 'legumbre', 'g', { notaPeso: escurrido, envase: 'bote de unos 400 g escurridos', porVerificar: ['sulfitos'] }),
  ing('lentejas-bote', 'lentejas cocidas en bote', DES, 'legumbre', 'g', { notaPeso: escurrido, envase: 'bote de unos 400 g escurridos', porVerificar: ['gluten', 'sulfitos'] }),
  ing('alubias-bote', 'alubias blancas cocidas en bote', DES, 'legumbre', 'g', { notaPeso: escurrido, envase: 'bote de unos 400 g escurridos', porVerificar: ['sulfitos'] }),
  ing('lentejas-secas', 'lentejas pardinas secas', DES, 'legumbre', 'g', { notaPeso: seco, envase: 'paquete de 1 kg', porVerificar: ['gluten'] }),
  ing('harina-garbanzo', 'harina de garbanzo', DES, 'legumbre', 'g', { porVerificar: ['gluten'] }),
  ing('hummus', 'hummus', FRI, 'legumbre', 'g', { contiene: ['sesamo'], porVerificar: ['sulfitos', 'lacteos'], envase: 'tarrina de 200-240 g' }),
  ing('tofu', 'tofu firme', FRI, 'legumbre', 'g', { contiene: ['soja'], notaPeso: escurrido, envase: 'bloque de 250-400 g' }),
  // Cereales. La avena cuenta como cereal con gluten (anexo II del Reglamento UE 1169/2011) salvo que el envase diga «sin gluten».
  ing('avena', 'avena integral en copos', DES, 'cereal', 'g', { contiene: ['gluten'], notaPeso: seco, envase: 'paquete de 500 g' }),
  ing('avena-sin-gluten', 'avena en copos etiquetada «sin gluten»', DES, 'cereal', 'g', { porVerificar: ['gluten'], notaPeso: `${seco} Hay personas celíacas que tampoco toleran la avena sin gluten.`, envase: 'paquete de 350-500 g' }),
  ing('pan-integral', 'pan integral', DES, 'cereal', 'g', { contiene: ['gluten'], porVerificar: ['sesamo', 'soja', 'lacteos', 'frutos-cascara'] }),
  ing('pan-sin-gluten', 'pan sin gluten', DES, 'cereal', 'g', { porVerificar: ['gluten', 'huevo', 'lacteos', 'soja', 'sesamo', 'altramuces'] }),
  ing('arroz-largo', 'arroz largo', DES, 'cereal', 'g', { notaPeso: seco, envase: 'paquete de 1 kg' }),
  ing('arroz-integral', 'arroz integral', DES, 'cereal', 'g', { notaPeso: seco, envase: 'paquete de 1 kg' }),
  ing('pasta-integral', 'pasta integral', DES, 'cereal', 'g', { contiene: ['gluten'], porVerificar: ['huevo', 'soja', 'mostaza'], notaPeso: seco, envase: 'paquete de 500 g' }),
  ing('pasta-sin-gluten', 'pasta sin gluten', DES, 'cereal', 'g', { porVerificar: ['gluten', 'huevo', 'soja', 'altramuces'], notaPeso: seco, envase: 'paquete de 400-500 g' }),
  ing('cuscus-integral', 'cuscús integral', DES, 'cereal', 'g', { contiene: ['gluten'], notaPeso: seco, envase: 'paquete de 500 g' }),
  ing('quinoa', 'quinoa', DES, 'cereal', 'g', { porVerificar: ['gluten'], notaPeso: seco, envase: 'paquete de 250-500 g' }),
  ing('tortillas-maiz', 'tortillas de maíz', DES, 'cereal', 'ud', { porVerificar: ['gluten', 'sulfitos'], notaPeso: 'Tortilla de unos 25 g.', envase: 'paquete de 8-12 unidades' }),
  // Frutos secos y semillas
  ing('nueces', 'nueces peladas sin sal', DES, 'fruto-seco', 'g', { contiene: ['frutos-cascara'], porVerificar: ['cacahuete', 'sesamo'], envase: 'bolsa de 150-200 g' }),
  ing('almendras', 'almendras sin sal', DES, 'fruto-seco', 'g', { contiene: ['frutos-cascara'], porVerificar: ['cacahuete', 'sesamo'], envase: 'bolsa de 150-200 g' }),
  ing('crema-cacahuete', 'crema de cacahuete 100 %', DES, 'fruto-seco', 'g', { contiene: ['cacahuete'], porVerificar: ['frutos-cascara', 'sesamo', 'soja'], envase: 'bote de 350-500 g' }),
  ing('pipas-calabaza', 'pipas de calabaza peladas sin sal', DES, 'grasa', 'g', { porVerificar: ['frutos-cascara', 'cacahuete', 'sesamo'], envase: 'bolsa de 100-200 g' }),
  // Conservas y despensa
  ing('tomate-triturado', 'tomate triturado en conserva', DES, 'hortaliza', 'g', { porVerificar: ['sulfitos'], envase: 'lata de 400 g' }),
  ing('atun-lata', 'atún en conserva al natural', DES, 'pescado', 'g', { contiene: ['pescado'], porVerificar: ['soja'], notaPeso: escurrido, envase: 'lata de 50-60 g escurridos' }),
  ing('sardinas-lata', 'sardinas en aceite de oliva en conserva', DES, 'pescado', 'g', { contiene: ['pescado'], porVerificar: ['soja', 'moluscos', 'crustaceos'], notaPeso: escurrido, envase: 'lata de 80-90 g escurridos' }),
  ing('aceitunas', 'aceitunas sin hueso', DES, 'grasa', 'g', { porVerificar: ['sulfitos', 'pescado'], notaPeso: escurrido }),
  ing('leche-coco', 'leche de coco en lata', DES, 'grasa', 'ml', { porVerificar: ['sulfitos'], envase: 'lata de 400 ml' }),
  ing('pasas', 'uvas pasas', DES, 'fruta', 'g', { porVerificar: ['sulfitos', 'frutos-cascara'] }),
  ing('caldo-verduras', 'caldo de verduras bajo en sal', DES, 'condimento', 'ml', { porVerificar: ['apio', 'gluten', 'soja', 'lacteos', 'mostaza'], envase: 'brik de 1 l' }),
  ing('salsa-soja', 'salsa de soja baja en sal', DES, 'condimento', 'ml', { contiene: ['soja', 'gluten'], porVerificar: ['sulfitos'], basico: true }),
  ing('aceite-oliva', 'aceite de oliva virgen extra', DES, 'grasa', 'ml', { basico: true, notaPeso: '10 ml equivalen a una cucharada sopera.' }),
  ing('vinagre-vino', 'vinagre de vino', DES, 'condimento', 'ml', { contiene: ['sulfitos'], basico: true }),
  ing('pimenton', 'pimentón dulce', DES, 'condimento', 'g', { porVerificar: ['mostaza', 'apio'], basico: true }),
  ing('comino', 'comino molido', DES, 'condimento', 'g', { porVerificar: ['mostaza', 'apio'], basico: true }),
  ing('oregano', 'orégano seco', DES, 'condimento', 'g', { porVerificar: ['mostaza', 'apio'], basico: true }),
  ing('curry', 'curry suave en polvo', DES, 'condimento', 'g', { porVerificar: ['mostaza', 'apio', 'gluten'], basico: true }),
  ing('canela', 'canela molida', DES, 'condimento', 'g', { porVerificar: ['sulfitos'], basico: true }),
  // Frigorífico
  ing('leche', 'leche', FRI, 'lacteo', 'ml', { contiene: ['lacteos'], envase: 'brik de 1 l' }),
  ing('bebida-avena', 'bebida de avena sin azúcar', DES, 'condimento', 'ml', { contiene: ['gluten'], porVerificar: ['soja', 'frutos-cascara'], envase: 'brik de 1 l' }),
  ing('bebida-avena-sin-gluten', 'bebida de avena sin azúcar etiquetada «sin gluten»', DES, 'condimento', 'ml', { porVerificar: ['gluten', 'soja', 'frutos-cascara'], envase: 'brik de 1 l' }),
  ing('bebida-soja', 'bebida de soja sin azúcar', DES, 'condimento', 'ml', { contiene: ['soja'], porVerificar: ['gluten', 'frutos-cascara'], envase: 'brik de 1 l' }),
  ing('yogur-natural', 'yogur natural', FRI, 'lacteo', 'g', { contiene: ['lacteos'], envase: 'unidades de 125 g' }),
  ing('yogur-soja', 'yogur de soja natural', FRI, 'condimento', 'g', { contiene: ['soja'], porVerificar: ['frutos-cascara'], envase: 'unidades de 125 g' }),
  ing('queso-fresco', 'queso fresco', FRI, 'lacteo', 'g', { contiene: ['lacteos'], envase: 'tarrinas de 60-250 g' }),
  ing('queso-feta', 'queso tipo feta', FRI, 'lacteo', 'g', { contiene: ['lacteos'], envase: 'bloque de 150-200 g' }),
  ing('huevos', 'huevos medianos', FRI, 'huevo', 'ud', { contiene: ['huevo'], envase: 'media docena o docena' }),
  // Carnicería y pescado
  ing('pechuga-pollo', 'pechuga de pollo', CP, 'carne-blanca', 'g', { notaPeso: 'Peso en crudo.' }),
  ing('contramuslo-pollo', 'contramuslos de pollo deshuesados', CP, 'carne-blanca', 'g', { notaPeso: 'Peso en crudo, sin hueso.' }),
  ing('pavo-picado', 'carne picada de pavo', CP, 'carne-blanca', 'g', { porVerificar: ['sulfitos', 'gluten', 'soja', 'lacteos'], notaPeso: 'Peso en crudo.' }),
  ing('lomo-cerdo', 'lomo de cerdo en filetes', CP, 'carne-roja', 'g', { notaPeso: 'Peso en crudo, sin adobar.' }),
  ing('salmon', 'lomos de salmón', CP, 'pescado', 'g', { contiene: ['pescado'], notaPeso: 'Peso en crudo.' }),
  // Congelados
  ing('merluza-congelada', 'filetes de merluza congelados', CON, 'pescado', 'g', { contiene: ['pescado'], porVerificar: ['crustaceos', 'moluscos', 'sulfitos'], notaPeso: 'Peso descongelado y escurrido.' }),
  ing('bacalao-congelado', 'lomos de bacalao congelados (no salado)', CON, 'pescado', 'g', { contiene: ['pescado'], porVerificar: ['crustaceos', 'moluscos', 'sulfitos'], notaPeso: 'Peso descongelado y escurrido.' }),
  ing('gambas-congeladas', 'gambas peladas congeladas', CON, 'pescado', 'g', { contiene: ['crustaceos'], porVerificar: ['sulfitos', 'pescado', 'moluscos'], notaPeso: 'Peso descongelado y escurrido.' }),
  ing('judias-verdes', 'judías verdes congeladas', CON, 'hortaliza', 'g', { envase: 'bolsa de 400-1000 g' }),
  ing('guisantes', 'guisantes congelados', CON, 'hortaliza', 'g', { envase: 'bolsa de 400-1000 g' }),
  ing('verdura-congelada', 'verdura congelada para menestra', CON, 'hortaliza', 'g', { porVerificar: ['apio'], envase: 'bolsa de 400-1000 g' }),
  ing('frutos-rojos', 'frutos rojos congelados', CON, 'fruta', 'g', { envase: 'bolsa de 300-400 g' }),
]

export const ingredientePorId: Record<string, Ingrediente> = Object.fromEntries(INGREDIENTES.map((i) => [i.id, i]))
