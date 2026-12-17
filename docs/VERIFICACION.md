# Qué está comprobado

Última ejecución completa: 17-12-2026, en macOS con Node 24.24 y una copia limpia del proyecto. Para repetirla: `npm run verificar`.

| Comprobación | Resultado |
| --- | --- |
| Lint y tipos | Sin errores |
| Pruebas de reglas, datos y script de Google | 296 de 296. Las de datos se ejecutan dos veces: con las reglas en memoria y con el `google-apps-script.gs` que se pega en Google, sobre una hoja simulada |
| Recorridos en navegador | 71 de 71: Chromium a 360 × 740 y 1280 × 900, y WebKit con perfil de iPhone. Los vídeos se reproducen en ambos y, en Chromium, también sin conexión. Diez usan la compilación de producción; salvo el de la portada, responde el `google-apps-script.gs` real sobre la hoja simulada |
| Compilación de producción | Correcta. Falla con un mensaje claro si falta la dirección del script |
| Contenido de `dist/` | Rutas bajo `/fit/`, 38 vídeos y 76 fotos, sin demo ni correos |
| Ensayo con Google Sheets real | 6 de 6 pasos, el 16-12-2026 con datos ficticios: la visita pasó de un navegador a otro y la hoja quedó limpia |
| Web publicada | Desplegada el 16-12-2026. En Chromium y en WebKit con perfil de iPhone salen los dos botones y, al entrar con Marina, el cuestionario. No se guardó nada |
| `npm audit` | 0 avisos en lo que llega al navegador. 4 moderados en herramientas de compilación |

## Criterios de aceptación

El acceso por correo y la privacidad entre cuentas del encargo original se sustituyeron el 16-12-2026 por dos botones sin contraseña.

| Criterio | Dónde se prueba |
| --- | --- |
| 1. Dos botones, cambio de persona y enlace directo | `tests/e2e/acceso.spec.ts`, `tests/e2e/produccion.spec.ts` |
| 2. Cuestionario, borrador, vista previa y confirmación propios | `tests/e2e/acceso.spec.ts` |
| 3. Dos respuestas, dos planes; 1, 4-7 y 0 sesiones; cambio de año y de hora | `tests/unidad/entreno.test.ts`, `tests/e2e/acceso.spec.ts` |
| 4. Cambiar el plan conserva lo hecho y el del otro perfil | `tests/unidad/entreno.test.ts`, `tests/datos/motor.test.ts`, `tests/e2e/acceso.spec.ts` |
| 5. Asistencia, mover, intercambiar, ayer, futuro y visita libre | `tests/datos/motor.test.ts`, `tests/e2e/entreno.spec.ts` |
| 6. Versión corta, cambio de ejercicio, temporizador, historial, vídeos | `tests/e2e/entreno.spec.ts`, `tests/unidad/progreso.test.ts` |
| 7. Comer fuera, raciones distintas, sustitución, criterios que cambian la propuesta | `tests/unidad/menu.test.ts`, `tests/e2e/hogar.spec.ts` |
| 8. Sumas, sobras, aumento de cantidad y cambios desde dos móviles | `tests/unidad/menu.test.ts`, `tests/datos/motor.test.ts`, `tests/e2e/produccion.spec.ts` |
| 9. Lo personal solo sale en su perfil | `tests/datos/motor.test.ts`, `tests/e2e/hogar.spec.ts` |
| 10. `/fit/`, recarga, sin conexión y una sola sincronización | `tests/e2e/sin-conexion.spec.ts`, `tests/e2e/produccion.spec.ts`, `tests/unidad/cola.test.ts` |
| 11. 360 px, sin desbordes, accesibilidad automática WCAG 2 A/AA | `tests/e2e/visual.spec.ts` |
| La hoja: textos raros, filas quitadas, pestañas cambiadas a mano, fallos de Google a medias | `tests/datos/hoja.test.ts` |
| Hoja abierta por `HOJA_ID`, sin hoja asociada al script | `tests/datos/hoja.test.ts` |
| El ensayo con Google no escribe en una hoja con datos | `tests/e2e/produccion-ensayo.spec.ts`, con la hoja simulada |
| Ningún botón espera a la hoja, aunque tarde 5 segundos | `tests/e2e/produccion-lenta.spec.ts`, `tests/unidad/cola.test.ts` |
| Los 15 fallos de la revisión del 17-12-2026 | `tests/unidad/revision.test.ts`, `tests/e2e/revision.spec.ts` y, para el aviso de envío, `tests/e2e/produccion.spec.ts` |
| Los tres casos de la validación previa a publicar | `tests/e2e/recorrido-validacion.spec.ts`, en Chromium y WebKit, `tests/unidad/revision.test.ts` y `tests/datos/motor.test.ts` |
| Pages solo publica el commit comprobado | `tests/unidad/documentos.test.ts`, que revisa los flujos sin ejecutarlos |

## Qué no está comprobado

- **Uso diario con Google.** El ensayo real cubre guardar y leer una visita. El resto (menú, compra, entreno) solo se ha probado con la hoja simulada.
- **Móviles reales.** Faltan la instalación en la pantalla de inicio, la vibración, el sonido y el paso real a segundo plano.
- **Lector de pantalla.** Solo hay comprobaciones automáticas.
- **Técnica de los ejercicios.** Ningún profesional la ha validado y 16 de 38 movimientos no tienen referencia externa abierta.
