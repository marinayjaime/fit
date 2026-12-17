# FIT

Aplicación web para Marina y Jaime: un plan de entrenamiento para cada persona, menú compartido, lista de la compra y progreso. Pensada para el móvil, en castellano y con inicio el lunes 21 de diciembre de 2026.

La aplicación da pautas generales para personas adultas. No sustituye a un profesional sanitario ni del ejercicio, y no promete resultados corporales.

| Quiero… | Documento |
| --- | --- |
| Entender las secciones y cómo se conectan | [docs/NAVEGACION.md](docs/NAVEGACION.md) |
| Publicarla con una hoja de Google | [docs/PUBLICAR.md](docs/PUBLICAR.md) |
| Saber qué cambia cada respuesta | [docs/COMO_FUNCIONA.md](docs/COMO_FUNCIONA.md) |
| Ver dos ejemplos del cuestionario a la compra | [docs/EJEMPLOS.md](docs/EJEMPLOS.md) |
| Editar recetas, ejercicios o semanas | [docs/CONTENIDO.md](docs/CONTENIDO.md) |
| Ver fuentes y licencias | [docs/FUENTES.md](docs/FUENTES.md) y [docs/INVENTARIO_VISUAL.md](docs/INVENTARIO_VISUAL.md) |
| Saber qué está comprobado y qué no | [docs/VERIFICACION.md](docs/VERIFICACION.md) |

## Probarla en local

Necesitas Node 24 LTS (`.nvmrc`). No hacen falta cuentas ni claves.

```sh
npm ci
npm run dev
```

Abre la dirección que aparece, que termina en `/fit/`. Es el **modo demo**: pulsa «Marina» o «Jaime».

La demo guarda todo en tu navegador, con las mismas reglas que la hoja de Google. La barra superior permite simular otra fecha. Para empezar de cero: Perfil → «Reiniciar la demo». La demo y la versión real usan claves de almacenamiento distintas, y la demo nunca entra en la compilación de producción.

## Comandos

| Comando | Para qué sirve |
| --- | --- |
| `npm run dev` | Demo con recarga automática |
| `npm run build:demo` y `npm run preview:demo` | Demo compilada, con uso sin conexión |
| `npm run dev:produccion` | Desarrollo contra tu hoja de Google |
| `npm run build` | Compilación de producción en `dist/`. Falla si falta la dirección del script |
| `npm run comprobar:dist` | Revisa `dist/`: rutas, iconos, vídeos, sin demo ni correos |
| `npm run verificar` | Lint, tipos, pruebas, demo compilada y recorridos en navegador |
| `npm test` | Reglas y script de Google, con una hoja simulada |
| `npm run test:e2e` | Recorridos en navegador. La primera vez: `npx playwright install chromium webkit` |
| `npm run ensayo -- <dirección>` | Prueba con Google y datos ficticios que una visita pasa de un móvil a otro |
| `npm run comprobar:servidor -- <dirección>` | Comprueba que el script está listo para publicar, sin leer datos |
| `npm run servidor` | Regenera `google-apps-script.gs` si cambian las reglas |
| `npm run ejemplos` | Regenera `docs/EJEMPLOS.md` |
| `npm run iconos` | Regenera los iconos de la app |

Los vídeos de los ejercicios se graban con Blender: los pasos están en [scripts/videos/README.md](scripts/videos/README.md).

## Cómo está hecha

- **Interfaz:** React, TypeScript y Vite. Sitio estático, con rutas `#/…` para poder recargar cualquier ficha en GitHub Pages.
- **Datos:** una hoja de cálculo de Google con un script (Apps Script), como la web de la boda. Cada tabla es una pestaña.
- **Reglas:** `src/dominio` contiene funciones puras y deterministas. Las mismas respuestas dan siempre la misma propuesta. No hay IA.

| Carpeta | Contenido |
| --- | --- |
| `src/dominio/` | Fechas, cuestionario, entreno, menú, compra, progreso |
| `src/contenido/` | Ejercicios, ingredientes, recetas y menús base |
| `src/datos/` | Reglas de los datos (`motor.ts`), conexión con Google, demo y cola sin conexión |
| `src/pantallas/`, `src/ui/` | Pantallas y componentes |
| `servidor/` | Lo que lee y escribe en la hoja |
| `google-apps-script.gs` | El archivo que se pega en Google. Se genera: no se edita |

## Datos y privacidad

**No hay contraseñas.** Al abrir FIT se elige «Marina» o «Jaime». Quien tenga la dirección puede entrar con los dos nombres, ver y cambiar todo, incluidos el peso, las medidas y las notas. Si el repositorio es público, la dirección del script también se puede encontrar en el código de la web. Para no correr ese riesgo, no apuntes ahí nada que no quieras que se vea.

| Dato | Dónde aparece |
| --- | --- |
| Respuestas, plan, entrenos, visitas, medidas, notas y borrador de menú | En el perfil de cada persona, que se puede abrir sin contraseña |
| Menú publicado, raciones, sustituciones, favoritas, compra y criterios de cocina compartidos | En los dos perfiles |

- El estado «Por verificar» de un plato sale en los dos perfiles, sin el motivo.
- En la hoja de Google está todo. La ve quien tenga acceso a ella.
- Cada móvil guarda una copia para abrir al momento y sin conexión, y los cambios pendientes de enviar.
- No hay analítica, anuncios ni fuentes remotas. La app habla con tu script de Google y carga las fotos de los productos desde `prod-mercadona.imgix.net`. Sin conexión, en su lugar sale un dibujo.

### Exportar

Perfil → Exportar:

- **Mis datos:** cuatro CSV (`sesiones`, `asistencia`, `series`, `medidas`).
- **Menú y compra de casa:** dos CSV (`hogar-menu`, `hogar-compra`).
- **Próximas sesiones:** un archivo ICS para el calendario.

Los CSV usan `;` y coma decimal, para abrirlos directamente en un Excel en español.

### Borrar

Perfil → Borrar datos: solo las medidas, los entrenos y visitas, o todo. Con «Borrar todos mis datos» se vuelve a empezar por el cuestionario. El menú, la compra y lo de la otra persona no se tocan.

Para recuperar algo borrado por error: en la hoja, Archivo → Historial de versiones.

## Sin conexión

Con la app ya abierta una vez, se pueden consultar el catálogo, las fichas, el plan, el menú y la compra guardados. También se puede entrenar, apuntar series y marcar asistencia: queda como «Pendiente de sincronizar» y se envía al recuperar la red, sin duplicar. Funciona igual con varias pestañas abiertas: cada una guarda lo suyo sin pisar a las demás.

Al cambiar de persona no se pierde nada: lo pendiente se queda en el móvil y se envía cuando esa persona vuelva a entrar con conexión.

Al volver a la app se cargan los cambios del otro móvil.

El menú, la compra y el plan también se cambian sin conexión. Si la otra persona cambió antes lo mismo, gana lo suyo: la app avisa y enseña la versión más reciente. Solo borrar datos espera a que la hoja lo confirme.

La hoja de Google tarda unos segundos en contestar. Por eso cada cambio se aplica primero en el móvil, con las mismas reglas que el script, y se envía después.

## Servicios externos y posible coste

| Servicio | Para qué | Coste |
| --- | --- | --- |
| GitHub Pages | Servir la app | Gratis con repositorio público. Con repositorio privado hace falta GitHub Pro |
| Google Sheets y Apps Script | Guardar los datos | Gratis con una cuenta de Google. Sus límites diarios quedan muy lejos del uso de dos personas |

No se ha contratado ni activado ninguno.
