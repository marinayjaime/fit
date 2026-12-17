# Cómo se recorre FIT

## Qué se cambió y por qué (16-12-2026)

| Antes | Ahora |
| --- | --- |
| Se confirmaba el plan y el menú quedaba «sin publicar»: Menú y Compra salían vacíos | «Confirmar mi plan» deja hechos el entreno y el menú; la lista de la compra la hace cada casa |
| La compra estaba dentro de Menú | Tiene su pestaña |
| Entreno enseñaba la próxima sesión, el mes y la semana, cada uno con sus flechas | «Mi semana» es la vista principal, día a día. El mes va aparte |
| El historial estaba en Entreno | Lo ya hecho está en Progreso |
| Tocar un plato abría la receta en Hoy y un formulario en Menú | Siempre abre la receta. Para cambiarlo está «Cambiar» |
| «Visita libre», «bloque», «publicar», «propuesta» | «Apuntar un entreno», «cuatro semanas más», «usar este menú» |

## Cambios del 17-12-2026

| Antes | Ahora |
| --- | --- |
| «Marcar asistencia», pequeño y solo en Hoy o dentro del día | «Marcar como hecha»: botón grande en Hoy, en la ficha y en el día, y un círculo en cada sesión de «Mi semana». Si una se queda sin marcar, Hoy pregunta «¿Hiciste…?» |
| La inicial y «Ajustes», arriba a la derecha | «Perfil», en la barra de abajo. Sin «Privacidad»; mostrar u ocultar el peso está en Progreso |
| El cuestionario mezclaba controles distintos y juntos | Una pregunta por pantalla, los mismos controles en todas, barra de avance y «Siguiente» siempre abajo. Sin la barra de secciones mientras se contesta |

## Las seis secciones

| Sección | Responde a | Lleva a |
| --- | --- | --- |
| Hoy | ¿Qué me toca hoy? | La sesión, cada receta, la compra y la semana |
| Entreno | ¿Qué entreno esta semana? | La ficha de cada día y cambiar el plan |
| Menú | ¿Qué comemos? | La receta, cambiar un plato y la compra |
| Compra | ¿Qué hace falta? | «Hacer la lista» enseña todos los productos, ninguno marcado, y se tocan los necesarios (lo que pide el menú lleva la etiqueta «Menú»); «En el súper» solo los elegidos |
| Progreso | ¿Cómo voy? | Los entrenos hechos y el peso |
| Perfil | ¿Y lo mío? | Cambiar respuestas, opciones del entreno, exportar, borrar y cambiar de persona |

## Reglas para cambios futuros

- Cada cosa tiene un solo sitio. Desde los demás se enlaza, no se repite.
- El mismo gesto hace lo mismo en todas partes: un plato abre su receta; un día abre lo que se puede hacer con él.
- Los caminos a otra sección usan `FilaEnlace`.
- Hoy avisa de lo que falta cuando toca: menú sin guardar, semana siguiente vacía y fin del plan.
