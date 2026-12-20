# Plan de implementación de FIT

**Objetivo:** aplicación web para dos personas con plan de entrenamiento, menú compartido, compra y progreso, lista para el lunes 2026-12-21 (`Europe/Madrid`).

> **Nota del 20-12-2026:** la app es ya solo de ejercicio. Lo que este plan dice de menú, recetas y compra se construyó y después se retiró; queda aquí como historia.

**Arquitectura:** frontend estático (React + TypeScript + Vite) en GitHub Pages bajo `/fit/`. Toda regla de negocio vive en `src/dominio` como funciones puras y deterministas. Toda regla sobre los datos guardados vive en `src/datos/motor.ts`.

**Decisión del 16-12-2026:** sin cuentas, correo ni permisos. Se entra con uno de los dos botones y los datos van a una hoja de Google con Apps Script. El mismo motor se ejecuta en el script, en la demo y en las pruebas.

## Restricciones globales

- Node 24 LTS; `es-ES`; kg y unidades métricas; semanas de lunes a domingo; fechas civiles `YYYY-MM-DD`; instantes en UTC.
- Textos exactos: «Marina», «Jaime», «Empezar entrenamiento», «Marcar como hecha» (antes «Marcar asistencia»), «Ver lista de la compra», «Confirmar mi plan», «Revisar mis respuestas», «Cambiar de persona».
- Sin datos reales, precios, IA externa, analítica ni promesas de resultados corporales.
- En el cliente solo la dirección del script de Google.

## Estructura

| Ruta | Responsabilidad |
| --- | --- |
| `src/dominio/` | Fechas, cuestionario, motor de entreno, motor de menú, compra, progreso, fusión de planes |
| `src/contenido/` | Catálogo de ejercicios, ingredientes, recetas, menús base |
| `src/datos/` | Reglas de los datos, conexión con Google, demo, cola sin conexión, estado |
| `src/pantallas/`, `src/ui/` | Pantallas y componentes |
| `servidor/` | Lectura y escritura en la hoja. Genera `google-apps-script.gs` |
| `scripts/` | Vídeos, iconos, comprobación del sitio compilado |
| `tests/unidad`, `tests/datos`, `tests/e2e` | Reglas puras, datos y script de Google, flujos en móvil |

## Tareas

1. Andamiaje y tipos. Prueba: `npm run tipos`.
2. Catálogo de ejercicios con vídeo y fotos de dos posiciones. Prueba: cada movimiento tiene ficha completa, un vídeo y dos fotos propios.
3. Ingredientes, recetas y cuatro menús base. Prueba: referencias válidas, etiquetas calculables y frecuencias de AESAN.
4. Fechas y motor de entrenamiento. Prueba: casos del criterio 3 (martes y sábado, 35/20; lunes, miércoles y sábado, 50/25), 1, 4-7 y 0 sesiones.
5. Motor de datos y script de Google. Prueba: criterio 9, reintentos y conflictos.
6. Motor de menú y compra. Prueba: criterios 7 y 8.
7. Entrada con dos botones, cuestionario, vista previa y confirmación.
8. Hoy, Entreno, ficha, temporizador, calendario.
9. Menú, recetas, compra.
10. Progreso, ajustes, exportación, borrado.
11. PWA y cola sin conexión.
12. CI, Pages, README, verificación en `/fit/`.

## Riesgos que deben tener prueba propia

- Google tarda, falla a medias o responde con una página de error.
- Doble toque o reintento al confirmar, marcar o finalizar.
- Cambio de año, cambio de hora y cierre del entreno después de medianoche.
- El lote de origen se reduce o se borra cuando ya hay sobras asignadas.
- Cambio de persona con operaciones pendientes de sincronizar.
