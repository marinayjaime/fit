# Editar el contenido

El catálogo está en `src/contenido/`, en archivos TypeScript con tipos (`src/dominio/tipos.ts`). Si falta un campo o se cita algo que no existe, fallan los tipos o las pruebas.

**Regla de los identificadores:** un `id` ya publicado no se cambia, no se borra y no se reutiliza. El historial guardado apunta a él. Para retirar algo, deja de usarlo en las plantillas, pero mantenlo en el catálogo.

Después de cualquier cambio:

```sh
npm run tipos && npm test && npm run ejemplos
```

## Ejercicios

`ejercicios.ts`. Cada movimiento necesita posiciones inicial y final, recorrido, de 2 a 4 instrucciones, errores frecuentes, alternativas y dos textos alternativos. Además, un vídeo propio y dos fotos: los pasos están en [scripts/videos/README.md](../scripts/videos/README.md).

La app enseña de cada ejercicio solo el vídeo; las posiciones, las instrucciones y los errores se conservan en el catálogo y describen el vídeo a quien no lo ve (`alt`), pero no salen en la ficha.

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
