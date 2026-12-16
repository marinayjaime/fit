# Publicar FIT

Son los mismos pasos que en la web de la boda: una hoja de Google con un script, y la web en GitHub Pages. Los nombres de los menús pueden cambiar.

## 1. Crear la hoja de pruebas y el script

Usa la cuenta de Google personal en la que quieras guardar los datos, no una de trabajo.

1. En Google Drive, crea una hoja de cálculo llamada «FIT pruebas». Déjala vacía: las pestañas se crean solas.
2. Copia su identificador: en la dirección, lo que va entre `/d/` y `/edit`.
3. En [script.google.com](https://script.google.com), **Nuevo proyecto**. Borra lo que haya, pega el archivo `google-apps-script.gs` entero y guarda.
4. **Configuración del proyecto → Propiedades de la secuencia de comandos**, y añade:

| Propiedad | Valor |
| --- | --- |
| `HOJA_ID` | El identificador de la hoja |
| `FECHA_DE_PRUEBA` | `2026-12-22`, solo para el ensayo |

5. **Implementar → Nueva implementación → Aplicación web.** Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**.
6. Acepta los permisos. Google avisa de que no ha verificado la aplicación porque es tuya: **Configuración avanzada → Ir a (nombre del proyecto)**.
7. Copia la dirección que termina en `/exec`.

**Resultado esperado:** al abrir esa dirección sale `{"ok":true,"app":"FIT","fechaDePrueba":"2026-12-22"}`. Si algo falta, el mensaje dice qué es.

## 2. Ensayo con datos ficticios

```bash
npm run ensayo -- https://script.google.com/macros/s/…/exec
```

Abre dos navegadores separados, como si fueran dos móviles. En el primero, Marina guarda una visita; en el segundo se entra con Marina y tiene que aparecer. Al acabar borra los datos ficticios. Con `FIT_VER=si` delante se ve en pantalla.

Si falta `FECHA_DE_PRUEBA` o la hoja tiene datos, se detiene sin escribir nada.

**Para pasar a la hoja real:** crea otra hoja vacía, «FIT», pon su identificador en `HOJA_ID` y **borra `FECHA_DE_PRUEBA`**. La dirección `/exec` no cambia y no hay que volver a implementar. Al abrirla ya no debe salir `fechaDePrueba`.

## 3. Publicar la web

1. El proyecto está en el repositorio privado `marinayjaime/fit`. `PROMPT_CLAUDE_CODE_FIT.md`, `archivo/` y los archivos `.env` no se suben. Con una cuenta gratuita, para usar Pages hay que hacerlo público: **Settings → General → Danger Zone → Change visibility**.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → Variables:**

| Variable | Valor |
| --- | --- |
| `VITE_FIT_SERVIDOR` | La dirección que termina en `/exec` |
| `FIT_PUBLICAR` | `si`, solo si quieres publicar cada actualización de `main` automáticamente |

4. **Actions → Publicar en GitHub Pages → Run workflow.**

**Resultado esperado:** los cuatro trabajos terminan en verde. Si falla una prueba, o si el script sigue con `FECHA_DE_PRUEBA`, no se publica nada. Para comprobar el script antes: `npm run comprobar:servidor -- <dirección>`.

| Repositorio | Coste | Qué se ve |
| --- | --- | --- |
| Público | Gratis | El código y la web |
| Privado con GitHub Pro | Suscripción | Solo la web, no el código |

En los dos casos la web es pública y lleva dentro la dirección del script. Como FIT no tiene contraseñas, quien encuentre esa dirección puede ver y cambiar los datos. La web pide a los buscadores que no la muestren, pero eso no es una protección.

## 4. Comprobar en los móviles

1. Abre la web: se ven los dos botones. Entra cada persona con el suyo.
2. Publica el menú en un móvil, vuelve a la app en el otro y comprueba que el menú y la compra coinciden.
3. Activa el modo avión, marca una serie, recupera la red y confirma que desaparece «Pendiente de sincronizar».
4. Añade FIT a la pantalla de inicio: en iPhone, Safari → Compartir → Añadir a pantalla de inicio; en Android, menú de Chrome → Instalar aplicación.

## Mantenimiento

**Actualizar el script.** Si cambia `google-apps-script.gs`, pégalo de nuevo y ve a **Implementar → Gestionar implementaciones → Editar → Versión: Nueva versión → Implementar**. Así la dirección no cambia. Con «Nueva implementación» sí cambiaría, y habría que publicar la web otra vez.

**Copias.** Google guarda el historial: Archivo → Historial de versiones. Para una copia aparte: Archivo → Hacer una copia.

**Ver o analizar los datos.** Puedes mirar la hoja cuando quieras. Para ordenar, filtrar o hacer cálculos, trabaja sobre una copia. No cambies los títulos ni el nombre de las pestañas: si FIT no entiende una, avisa y no escribe en ella.

**Volver a una versión anterior de la web.** Actions → Publicar en GitHub Pages → Run workflow, con la etiqueta o el commit en `ref`.

## Si algo falla

| Qué se ve | Qué mirar |
| --- | --- |
| «La hoja de Google no ha respondido» siempre | Abre la dirección `/exec` en una ventana privada. Si pide iniciar sesión, «Quién tiene acceso» no es «Cualquier usuario» |
| «La primera fila de la pestaña… no es la que espera FIT» | Alguien ha cambiado los títulos. Recupera la pestaña desde el historial de versiones |
| «Falta HOJA_ID» o «no se puede abrir la hoja» | El identificador en las propiedades del script, y que la hoja sea de la misma cuenta |
| FIT rechaza fechas o va en otro día | `FECHA_DE_PRUEBA` sigue puesta en las propiedades del script |
| La compilación dice que falta `VITE_FIT_SERVIDOR` | La variable no está o no termina en `/exec` |
| Un cambio del script no se nota | Falta publicar la versión nueva en «Gestionar implementaciones» |
