/**
 * Qué cambia en la preparación con cada sustitución: [lo que dice la receta, lo que hay que hacer].
 * Vacío quita ese paso. Lo que no aparece aquí se prepara igual y se llama igual (pan, avena o pasta).
 * Hay pruebas: cada texto existe una sola vez y ningún paso nombra lo que se ha quitado.
 */
export type Retoque = readonly [busca: string, pone: string]

const PASAS: Retoque[] = [['las nueces', 'las pasas']]
const bebida = (nombre: string): Retoque[] => [['la leche', nombre]]
const reposada = (nombre: string): Retoque[] => [['la bebida de soja', nombre]]

export const PASOS_VARIANTE: Record<string, Record<string, Retoque[]>> = {
  'gachas-manzana-nueces': {
    'leche>bebida-avena': bebida('la bebida de avena'), 'leche>bebida-avena-sin-gluten': bebida('la bebida de avena'), 'leche>bebida-soja': bebida('la bebida de soja'),
    'nueces>pasas': PASAS,
  },
  'yogur-kiwi-avena': { 'kefir>yogur-soja': [['el kéfir', 'el yogur de soja']], 'nueces>pasas': [['las nueces troceadas', 'las pasas']] },
  'tostada-huevo-espinacas': {
    'huevos>queso-light': [
      ['Tuesta el pan y aliña el tomate con la mitad del aceite.', 'Tuesta el pan y aliña el tomate con el aceite.'],
      ['Cuaja los huevos en una sartén con el resto del aceite, hasta que la clara y la yema estén hechas.', ''],
      ['y el huevo', 'y las lonchas de queso'],
    ],
  },
  'tostada-queso-pera': { 'queso-light>crema-cacahuete': [['Pon las lonchas de queso.', 'Unta la crema de cacahuete.']] },
  'avena-reposada-frutos-rojos': {
    'bebida-soja>bebida-avena': reposada('la bebida de avena'), 'bebida-soja>bebida-avena-sin-gluten': reposada('la bebida de avena'), 'bebida-soja>leche': reposada('la leche'),
  },
  'tortitas-avena-platano': {
    'leche>bebida-avena': bebida('la bebida de avena'), 'leche>bebida-avena-sin-gluten': bebida('la bebida de avena'), 'leche>bebida-soja': bebida('la bebida de soja'),
  },
  'tostada-cacahuete-platano': { 'crema-cacahuete>queso-light': [['Unta la crema de cacahuete.', 'Pon las lonchas de queso.']] },
  'cuenco-fruta-almendras': { 'yogur-soja>kefir': [['el yogur', 'el kéfir']], 'almendras>pasas': [['Trocea las almendras y ponlas por encima.', 'Reparte las pasas por encima.']] },
  'tostada-queso-pepino': { 'queso-light>aguacate': [['las lonchas de queso', 'el aguacate en láminas']] },
  'merluza-horno-patata': {
    'lubina>bacalao-congelado': [['la lubina con la piel hacia abajo,', 'el bacalao, descongelado,']],
    'lubina>pechuga-pollo': [
      ['Calienta el horno a 200 °C.', 'Calienta el horno a 200 °C y corta el pollo en filetes finos.'], ['la lubina con la piel hacia abajo,', 'el pollo,'],
      ['Hornea de 10 a 12 minutos, hasta que el pescado esté opaco y se separe en lascas.', 'Hornea unos 18 minutos, hasta que el pollo no quede rosado por dentro.'],
    ],
  },
  'salmon-quinoa': {
    'salmon>pechuga-pollo': [
      ['Cocina el salmón en la sartén con un poco de aceite, unos 4 minutos por lado, hasta que esté opaco en el centro.', 'Corta el pollo en filetes finos y cocínalo en la sartén con un poco de aceite, de 3 a 4 minutos por lado, hasta que no quede rosado por dentro.'],
      ['con el salmón', 'con el pollo'],
    ],
  },
  'bacalao-tomate': {
    'bacalao-congelado>lubina': [['Descongela el bacalao en la nevera desde la noche anterior. Cuece', 'Cuece'], ['Pon el bacalao', 'Pon la lubina en trozos'], ['unos 7 minutos', 'unos 6 minutos']],
    'bacalao-congelado>pechuga-pollo': [
      ['Descongela el bacalao en la nevera desde la noche anterior.', 'Corta el pollo en tiras.'],
      ['Pon el bacalao sobre la salsa, tapa y cuece unos 7 minutos, hasta que se separe en lascas.', 'Pon el pollo en la salsa, tapa y cuece unos 10 minutos, removiendo a mitad, hasta que no quede rosado por dentro.'],
    ],
  },
  'arroz-gambas-calabacin': {
    'gambas-congeladas>merluza-congelada': [['Añade las gambas y cuece de 5 a 6 minutos más, hasta que las gambas estén opacas.', 'Añade la merluza, descongelada y en dados, y cuece de 5 a 6 minutos más, hasta que esté opaca y se separe en lascas.']],
    'gambas-congeladas>pechuga-pollo': [
      ['Rehoga el pimiento, el calabacín y el ajo con el aceite 6 minutos.', 'Dora el pollo en dados con el aceite 6 minutos. Añade el pimiento, el calabacín y el ajo y rehoga 6 minutos.'],
      ['Añade las gambas y cuece de 5 a 6 minutos más, hasta que las gambas estén opacas.', 'Cuece de 5 a 6 minutos más y comprueba que el pollo no quede rosado por dentro.'],
    ],
  },
  'cerdo-pimientos-patata': {
    'lomo-cerdo>pechuga-pollo': [
      ['Haz el lomo en una sartén caliente unos 3 minutos por lado, hasta que esté hecho por dentro.', 'Haz el pollo, en filetes finos, en una sartén caliente de 3 a 4 minutos por lado, hasta que no quede rosado por dentro.'],
      ['la carne', 'el pollo'],
    ],
  },
  'pollo-lombarda-manzana': {
    'contramuslo-pollo>salmon': [
      ['Hornea la patata en gajos y el pollo con la mitad del aceite unos 35 minutos.', 'Hornea la patata en gajos con la mitad del aceite unos 35 minutos y añade el salmón en los últimos 12.'],
      ['Comprueba que el pollo no tenga partes rosadas junto al centro; si', 'Comprueba que el salmón esté opaco en el centro; si'],
    ],
    'nueces>pasas': PASAS,
  },
  'guiso-pollo-patata': {
    'contramuslo-pollo>lomo-cerdo': [
      ['Dora el pollo con la mitad del aceite 6 minutos y resérvalo. No laves el pollo crudo y limpia bien la tabla y el cuchillo.', 'Dora la carne en dados con la mitad del aceite 6 minutos y resérvala. Limpia bien la tabla y el cuchillo.'],
      ['Devuelve el pollo', 'Devuelve la carne'], ['el pollo no tenga partes rosadas', 'la carne esté hecha por dentro'],
    ],
  },
  'pasta-berenjena-queso': { 'queso-feta>nueces': [['el queso desmenuzado', 'las nueces troceadas']] },
  'pasta-bolonesa-pavo': {
    'pavo-picado>atun-lata': [['Añade la carne y desmenúzala 6 minutos, hasta que no quede rosada.', ''], ['cuece 12 minutos a fuego suave.', 'cuece 12 minutos a fuego suave. Añade el atún escurrido al final.']],
  },
  'cuscus-verduras-almendras': {
    'cuscus-integral>arroz-largo': [['Hidrata el cuscús con la misma cantidad de agua hirviendo, tapado, 5 minutos. Suéltalo con un tenedor.', 'Cuece el arroz unos 15 minutos y escúrrelo.']],
    'almendras>aceitunas': [['las almendras troceadas', 'las aceitunas']],
  },
  'ensalada-arroz-atun': {
    'vinagre-vino>limon': [['el vinagre', 'el zumo de limón']],
    'atun-lata>huevos': [['enfríalo con agua fría.', 'enfríalo con agua fría. En otro cazo, cuece los huevos 10 minutos y enfríalos en agua.'], ['el atún', 'el huevo troceado']],
  },
  'ensalada-quinoa-aguacate': { 'nueces>pasas': PASAS },
  'arroz-setas-almendras': { 'almendras>pasas': [['Dora las almendras y los ajos', 'Dora los ajos'], ['removiendo de vez en cuando.', 'removiendo de vez en cuando. Añade las pasas al final.']] },
  'crema-calabacin-huevo': { 'huevos>queso-light': [['Mientras, cuece los huevos 10 minutos y enfríalos en agua.', ''], ['el huevo troceado', 'el queso en tiras']] },
  'merluza-brocoli-patata': {
    'lubina>bacalao-congelado': [['Seca bien la lubina con papel de cocina.', 'Descongela el bacalao en la nevera desde la noche anterior y sécalo.'], ['Haz la lubina a la plancha, primero por la piel, unos 4 minutos y 2 más por el otro lado,', 'Haz el bacalao a la plancha unos 3 minutos por lado,']],
    'lubina>pechuga-pollo': [
      ['Seca bien la lubina con papel de cocina.', 'Corta el pollo en filetes finos.'],
      ['Haz la lubina a la plancha, primero por la piel, unos 4 minutos y 2 más por el otro lado, hasta que esté opaca y se separe en lascas.', 'Haz el pollo a la plancha de 3 a 4 minutos por lado, hasta que no quede rosado por dentro.'],
    ],
  },

  'tostada-sardinas-ensalada': { 'sardinas-lata>queso-light': [['las sardinas', 'las lonchas de queso']] },
  'ensalada-pollo-aguacate': {
    'pechuga-pollo>atun-lata': [['Haz el pollo a la plancha de 3 a 4 minutos por lado, hasta que no quede rosado por dentro.', ''], ['Trocea el pollo con una tabla limpia, mézclalo', 'Escurre el atún, mézclalo']],
  },
  'salteado-gambas-brocoli': {
    'gambas-congeladas>pechuga-pollo': [['Añade el ajo y las gambas secas y cocina de 3 a 4 minutos, hasta que estén opacas.', 'Añade el ajo y el pollo en tiras finas y cocina de 6 a 8 minutos, hasta que no quede rosado por dentro.']],
  },
  'salmon-brocoli-boniato': {
    'salmon>lubina': [['el salmón con el resto', 'la lubina con el resto'], ['el salmón esté opaco en el centro', 'la lubina esté opaca y se separe en lascas']],
    'salmon>contramuslo-pollo': [
      ['hornea la patata con la mitad del aceite 15 minutos', 'hornea el pollo y la patata con la mitad del aceite 20 minutos'], ['y el salmón con el resto', 'con el resto'],
      ['Hornea unos 14 minutos, hasta que el salmón esté opaco en el centro.', 'Hornea unos 15 minutos más, hasta que el pollo no tenga partes rosadas junto al centro.'],
    ],
  },
  'ensalada-patata-atun': { 'atun-lata>huevos': [['Cuece la patata en dados unos 15 minutos.', 'Cuece la patata en dados unos 15 minutos. En otro cazo, cuece los huevos 10 minutos y enfríalos en agua.'], ['el atún', 'el huevo troceado']] },
  'salmon-naranja-verduras': {
    'salmon>lubina': [['Coloca el salmón encima', 'Coloca la lubina encima'], ['el salmón esté opaco en el centro', 'la lubina esté opaca y se separe en lascas']],
    'salmon>contramuslo-pollo': [
      ['Hornea la patata con', 'Hornea el pollo y la patata con'], ['Coloca el salmón encima con rodajas de naranja', 'Coloca encima las rodajas de naranja'],
      ['el salmón esté opaco en el centro', 'el pollo no tenga partes rosadas junto al centro'],
    ],
  },
  'crema-calabaza-gambas': {
    'gambas-congeladas>merluza-congelada': [['Saltea las gambas con el ajo de 3 a 4 minutos, hasta que estén opacas.', 'Saltea la merluza, descongelada y en dados, con el ajo de 4 a 5 minutos, hasta que esté opaca y se separe en lascas.'], ['las gambas encima', 'la merluza encima']],
    'gambas-congeladas>pechuga-pollo': [['Saltea las gambas con el ajo de 3 a 4 minutos, hasta que estén opacas.', 'Saltea el pollo en tiras finas con el ajo de 6 a 8 minutos, hasta que no quede rosado por dentro.'], ['las gambas encima', 'el pollo encima']],
  },
  'crema-calabaza-queso': { 'queso-light>huevos': [['cuece 20 minutos y tritura.', 'cuece 20 minutos y tritura. Mientras, cuece los huevos 10 minutos en otro cazo.'], ['el queso y', 'el huevo troceado y']] },
  'sopa-verduras-arroz': {
    'huevos>pechuga-pollo': [
      ['Agrega el caldo, la zanahoria, el calabacín y el arroz y cuece 18 minutos.', 'Agrega el caldo, el pollo en tiras finas, la zanahoria, el calabacín y el arroz y cuece 18 minutos.'],
      ['Mientras, cuece los huevos 10 minutos. Sirve la sopa con el huevo troceado.', 'Comprueba que el pollo no quede rosado por dentro y sirve la sopa.'],
    ],
  },
  'berenjenas-pavo': {
    'pavo-picado>queso-feta': [['Dora la cebolla, el ajo y la carne con el resto del aceite 8 minutos, hasta que no quede rosada.', 'Dora la cebolla y el ajo con el resto del aceite 8 minutos.'], ['mézclala con la salsa.', 'mézclala con la salsa y el queso desmenuzado.']],
  },
  'tacos-pollo-aguacate': {
    'pechuga-pollo>atun-lata': [['Dora el pollo con el aceite y el comino de 6 a 8 minutos, hasta que no quede rosado por dentro.', 'Escurre el atún y mézclalo con el aceite y el comino.'], ['con el pollo', 'con el atún']],
  },

  'salteado-pollo-champinones': { 'salsa-soja>limon': [['la salsa de soja', 'el zumo de limón con un poco de sal']] },
  'coliflor-asada-yogur': { 'kefir>yogur-soja': [['el kéfir', 'el yogur de soja']], 'nueces>pasas': PASAS },
  'hamburguesa-ensalada': { 'queso-light>aguacate': [['Pon una loncha de queso encima en el último minuto. Tuesta', 'Tuesta'], ['la cebolla y la hamburguesa.', 'la cebolla, la hamburguesa y el aguacate en láminas.']] },
  'wraps-atun': { 'tortillas-integrales>tortillas-maiz': [['unos 20 segundos por lado', 'unos 30 segundos por lado']], 'queso-light>aguacate': [['la mezcla de atún y el queso', 'la mezcla de atún y el aguacate']] },
}
