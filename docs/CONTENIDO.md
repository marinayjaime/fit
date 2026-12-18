# Editar el contenido

El catálogo está en `src/contenido/`, en archivos TypeScript con tipos (`src/dominio/tipos.ts`). Si falta un campo o se cita algo que no existe, fallan los tipos o las pruebas.

**Regla de los identificadores:** un `id` ya publicado no se cambia, no se borra y no se reutiliza. El historial y los menús guardados apuntan a él. Para retirar algo, deja de usarlo en plantillas y menús, pero mantenlo en el catálogo.

Después de cualquier cambio:

```sh
npm run tipos && npm test && npm run ejemplos
```

## Ingredientes

`ingredientes.ts`. Cada uno tiene una sola unidad de compra (`g`, `ml` o `ud`), sección, grupo y alérgenos. `contiene` es lo propio del alimento; `porVerificar`, lo que depende de la marca o las trazas. Usa `notaPeso` si el peso es en seco, en crudo o escurrido.

No mezcles en un mismo ingrediente formatos distintos: el atún en lata y el atún fresco serían dos, porque no equivalen en peso.

El recetario no lleva legumbres (tampoco tofu, hummus ni guisantes) ni judías verdes. Una prueba falla si se cuela alguna.

## Recetas

`recetas-desayunos.ts`, `recetas-comidas.ts` y `recetas-cenas.ts`:

```ts
receta({
  id: 'sopa-ejemplo', nombre: 'Sopa de ejemplo', tipos: ['cena'],
  minutosActivos: 10, minutosTotales: 25, coste: 1, diasConserva: 2,
  ingredientes: [l('zanahoria', 200), l('atun-lata', 160, 'escurrido')],
  pasos: ['…', '…'],
  sustituciones: [s('atun-lata', 'sardinas-lata', 1)],
})
```

- Las cantidades son para **2 raciones**.
- `coste` es relativo: 1 bajo, 2 medio, 3 alto. No pongas precios.
- `diasConserva: 0` significa que no se prepara en lote.
- El factor de `s(de, a, factor)` convierte la cantidad a la unidad del ingrediente nuevo. Un huevo por 50 g de queso es `s('huevos', 'queso-light', 50)`.
- Si un producto existe en versión «sin gluten» (pan, pasta, avena), son dos ingredientes. El normal lleva `contiene: ['gluten']` y el otro `porVerificar: ['gluten']`, enlazados con una sustitución.
- Las etiquetas (vegetariana, pescado, rápida…) se calculan solas a partir de los ingredientes.

## Menús base

`menus.ts` tiene cuatro semanas de siete días, de lunes a domingo. Ningún plato se repite dentro de la semana, tampoco los desayunos. Para dejar de usar una receta o un ingrediente sin borrarlo, márcalo con `retirada: true` o `retirado: true`: deja de proponerse, de elegirse y de salir en la compra. Las semanas se repiten en ciclo a partir del 21-12-2026. Las pruebas comprueban las frecuencias orientativas de AESAN para pescado, carne, huevo, verdura y fruta.

Para cambiar un producto de la compra o añadir uno frecuente, edita `src/contenido/mercadona.ts` con el número, el nombre y la foto de su ficha. En la compra solo hay comida y bebida de ese archivo y los ingredientes del recetario: no se puede apuntar un texto libre. Lo que falte al buscar se añade a `BASICOS`. Sus datos nutricionales van en `src/contenido/nutricion.ts`, con el mismo número y su fuente; si no hay una fiable, no se pone ninguno y la ficha lo dice.

Cambiar un menú base no modifica las semanas ya publicadas.

## Fotos de los platos

Cada receta puede llevar una foto real en `public/platos/<id>.webp` (640 × 480 px, 4:3). Solo valen fotos con licencia CC0, de dominio público, CC BY o CC BY-SA, sin personas ni marcas, y que no muestren alimentos que en casa no se comen. Su autor, licencia y página van en `src/contenido/fotos.ts` y en la tabla de [FUENTES.md](FUENTES.md); una prueba comprueba que coinciden. Sin foto, la receta usa el dibujo de su familia (`src/ui/plato.tsx`).

## Ejercicios

`ejercicios.ts`. Cada movimiento necesita posiciones inicial y final, recorrido, de 2 a 4 instrucciones, errores frecuentes, alternativas y dos textos alternativos. Además, un vídeo propio y dos fotos: los pasos están en [scripts/videos/README.md](../scripts/videos/README.md).

Contrasta la técnica con una fuente fiable y apúntala en el inventario. Dieciséis movimientos siguen sin referencia externa y convendría que los revisara un profesional.

## Sesiones y progresión

`src/dominio/entreno.ts`:

- `PLANTILLAS`: los huecos de A, B, C y la sesión única, con el ejercicio preferido para cada nivel. El orden es la prioridad al recortar.
- `dosis`: series, repeticiones y descansos.
- `CONSEJOS`: el mensaje de cada semana del bloque.

El historial guarda una copia de cada ficha, así que los cambios no alteran lo ya entrenado.

## Semanas futuras

Desde la app, sin tocar código:

- **Entreno → «Añadir cuatro semanas más»:** con las respuestas actuales. En la última semana del plan sale a la vista; antes, en «Cambiar mi plan».
- **Menú → semana vacía:** «Hacer el menú de esta semana», o «Copiar otra semana» para editarla.
