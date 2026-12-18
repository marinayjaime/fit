# Cómo cada respuesta cambia el plan

La propuesta se calcula con reglas fijas, sin IA: las mismas respuestas, con el mismo contenido y la misma fecha, dan siempre el mismo resultado. Nada cambia hasta pulsar «Confirmar mi plan». Entonces quedan hechos el entreno y el menú. La lista de la compra empieza vacía: cada producto entra solo si alguien lo toca. Hay dos casos completos en [EJEMPLOS.md](EJEMPLOS.md).

## Entrenamiento

### 1. Objetivo

| Objetivo | Efecto |
| --- | --- |
| Perder peso de forma sostenible | 12-15 repeticiones y 60 s de descanso. Al empezar, 75 s. Si entrenas a veces o más, reserva 10 min de cardio en sesiones de 45 min o más; si no, lo añade cuando sobran al menos 6 |
| Coger hábito | 12-15 repeticiones. Quien empieza no tiene accesorios, para que la ficha sea corta |
| Ganar fuerza | 8-10 repeticiones y 120 s de descanso, con una serie más (máximo 5). Al empezar: 10-12 y 90 s |
| Mejorar la resistencia | 15-20 repeticiones y 45 s de descanso. Reserva 10 min de cardio en sesiones de 35 min o más |

El segundo objetivo, opcional, solo influye en si se ofrece cardio y en el orden de los días suaves.

No existe forma de elegir de dónde se pierde grasa, así que la app no lo ofrece. Ver [FUENTES.md](FUENTES.md).

### 2. Días por semana

| Días | Sesiones |
| --- | --- |
| 1 | Una sesión única con los patrones principales |
| 2 | A y B |
| 3 | A, B y C |
| 4 a 7 | Más fuerza cuanta más experiencia (tabla siguiente) y el resto, cardio o movilidad |

| Días de fuerza con | 4 días | 5 días | 6 días | 7 días |
| --- | --- | --- | --- | --- |
| Empiezo, Estoy retomándolo | 3 | 4 | 4 | 4 |
| Entreno a veces | 4 | 4 | 5 | 5 |
| Entreno con regularidad | 4 | 5 | 5 | 5 |

Con cuatro o cinco días de fuerza se alternan torso y pierna, para que cada zona descanse un día. Si se evita una zona entera, se queda en tres días de cuerpo completo. El cardio de quien ya entrena es por intervalos: 1 min fuerte y 2 min cómodos.

Al principio no hay ningún día elegido. Al tocar cuántos, la app pone los que mejor reparten el descanso y la persona los cambia si quiere. El número y los días van siempre a la par.

### 3. Tiempo

Cada ficha tiene versión habitual y versión con prisa, construidas desde los mismos ejercicios. La duración suma calentamiento, series, descansos y cambios de ejercicio.

Si no cabe todo, se recorta en este orden: accesorios, series a partir de la tercera (empezando por el ejercicio que más tiene), ejercicios del final, series restantes y calentamiento. Los descansos no se acortan. Si un patrón queda fuera, la vista previa lo dice.

El tiempo es un máximo. Una ficha puede durar menos si ya incluye todo lo necesario.

### 4. Experiencia

| Respuesta | Nivel | Series principales en las 4 semanas |
| --- | --- | --- |
| Empiezo, Estoy retomándolo | 1: máquinas y movimientos fáciles de aprender | 3, 3, 3, 3 |
| Entreno a veces | 2: máquinas y mancuernas | 3, 3, 4, 4 |
| Entreno con regularidad | 3: más peso libre | 4, 4, 5, 4 |

Accesorios y tronco llevan dos series al empezar y tres en los otros niveles, que además suman uno o dos ejercicios si queda tiempo.

**Peso de cada ejercicio.** Todo lo que lleva mancuernas, máquina o polea dice con cuánto hacerlo (`src/dominio/cargas.ts`):

- La primera vez es una parte del peso corporal, según el ejercicio y la experiencia, redondeada hacia abajo. Sin peso apuntado se cuenta con 60 kg. Son valores orientativos de este proyecto, sin validar por un profesional.
- Después, lo que se levantó la última vez.
- Si en todas las series se llegó al máximo de repeticiones, se propone el siguiente peso: 1 o 2 kg en mancuernas, 2,5 en polea y 5 en máquina.

Siempre se puede escribir otro. La referencia es cuánto cuesta: quien empieza acaba cada serie pudiendo hacer 2 o 3 repeticiones más; el resto, 1 o 2.

### 5. Movimientos a evitar

Los ejercicios y patrones marcados no aparecen en las fichas, el calentamiento ni las alternativas. En su lugar entra otro del mismo patrón y de un nivel igual o inferior. Si no queda ninguno, se prueba un patrón parecido (por ejemplo, jalón en vez de remo) y se avisa. Si tampoco hay, la ficha va sin él y también se avisa.

El texto libre solo **sugiere** patrones a partir de palabras como «rodilla» u «hombro». La persona tiene que revisarlo y confirmarlo.

### 6. Semana complicada

Es el número de sesiones para una semana difícil, de 0 hasta los días habituales, con el tiempo de la versión con prisa. Se activa solo en la semana elegida. Con 0 y nada hecho, aparece «Semana de descanso». Si ya se ha hecho más de lo elegido, el objetivo sube hasta lo hecho.

Activada a mitad de semana, el objetivo es lo ya hecho más lo que todavía cabe desde hoy. Si los días habituales ya han pasado, se proponen otros. Si no caben todas, el objetivo baja y la app lo dice. Lo hecho y lo movido a mano no cambia.

### Después de cada entreno

Al finalizar se pregunta «¿Qué tal ha ido el entreno?». Se puede saltar: el entreno ya está guardado. La respuesta queda en el propio entreno y se ve en Progreso. Nada cambia hasta pulsar «Aceptar ajuste», y solo cambia la siguiente sesión pendiente de esa persona.

| Respuesta | Qué se propone |
|---|---|
| Demasiado fácil | En un ejercicio del mismo movimiento, el siguiente peso si sube como mucho un 15 %; si no, 2 repeticiones más, siempre que la sesión siga cabiendo en el tiempo elegido. Lo que ya iba a subir no sube dos veces |
| Justo | «Seguimos con el plan previsto» |
| Demasiado exigente | Una serie menos en uno o dos ejercicios del mismo movimiento, sin bajar de dos series. Si no se puede, la versión con prisa |

El plan se queda como está si la siguiente sesión se movió a mano o es de una semana complicada, si no comparte movimientos con la de hoy (sin contar abdomen, accesorios, cardio ni movilidad) o si ya lleva un ajuste. Volver a hacer el plan descarta el ajuste. Las reglas están en `src/dominio/ajuste.ts`.

## Nutrición

### 7. Comidas

Solo se planifican las comidas marcadas. Los días que se come fuera no cuentan para la compra, y la ración de la otra persona se mantiene. Cambiar la receta para los dos no devuelve a casa a quien come fuera.

### 8. Restricciones

- **Alérgeno o ingrediente marcado:** se descartan las recetas que lo contienen. Si hay una sustitución válida, se propone.
- **Gluten y avena:** la avena convencional cuenta como gluten, porque suele estar contaminada y la normativa la incluye entre los cereales con gluten. Con el gluten marcado se propone la etiquetada «sin gluten», que queda «Por verificar»: algunas personas celíacas tampoco toleran esa.
- **Puede llevarlo según la marca o las trazas:** queda «Por verificar» hasta que la persona mire la etiqueta.
- **Sin contestar:** no se puede seguir. Hay que elegir «Ninguna» o «Sí, quiero indicarlas».
- **Sin opción compatible:** la comida queda «Por revisar» en vez de inventar un plato.
- **Plato que ya estaba, también los puestos a mano:** se vuelve a revisar al cambiar las restricciones. No se cambia solo, pero la propuesta dice qué comida revisar y qué lleva.

La app nunca declara una receta apta. El texto libre es una nota para ti: no se interpreta ni pasa al menú compartido.

### 9. Tiempo de cocina y presupuesto

El tiempo filtra por minutos de trabajo activo. Si ninguna receta compatible cabe, propone la más rápida y avisa.

El presupuesto solo ordena recetas por coste relativo. No calcula precios.

| Máximo semanal de casa | Prioridad |
| --- | --- |
| Hasta 70 € | Recetas de coste bajo |
| De 71 a 120 € | Coste bajo y medio |
| Más, o por decidir | Sin filtro |

Estos umbrales son una decisión del proyecto, no un dato de mercado. Se cambian en `nivelPresupuesto` (`src/dominio/menu.ts`).

### 10. Cómo se cocina

| Respuesta | Efecto |
| --- | --- |
| Cocinar a diario | Cada comida es una preparación. Prefiere recetas de hasta 20 min |
| Preparar varias raciones | Los platos que se conservan se cocinan dobles y se comen otra vez a los dos días, uno al día como mucho |
| Combinar ambas | Sigue el menú base: un plato distinto en cada comida, sin limitarse a los rápidos |

### Cómo se elige cada plato

Entre las recetas compatibles y que caben en el tiempo, se ordena por: no repetir un plato del día anterior o del siguiente; no repetir ningún plato dentro de la semana (solo se repite lo que se cocina doble a propósito, por lotes); coste dentro del presupuesto; no repetir carne o pescado el mismo día; no pasar de tres raciones de carne a la semana; no repetir un plato de los dos días anteriores; si se cocina por lotes, no abrir otro lote del mismo plato esa semana y que se conserve; no usarlo más de dos veces en la semana; mantener el tipo de plato del menú base. A igualdad total decide el identificador, para que el resultado sea estable.

### Cuando una ración lleva otro ingrediente

La receta y la compra suman lo de cada ración por separado: salmón para una, lubina para la otra. Los pasos y los alérgenos se ven por ración. Los pasos de cada sustitución están en `src/contenido/pasos-variantes.ts`.

### Cuando las dos personas no coinciden

Quien confirma primero pone su menú sin esperar. Si quiere, cuenta ya con la ración de la otra persona. La segunda persona se suma a los mismos platos si son compatibles, con una sustitución si hace falta, o recibe otro plato.

Para los criterios de cocina, la app propone un punto de acuerdo: el menor tiempo, el rango de presupuesto que encaja con ambos y «Combinar ambas». Se ve antes de confirmar y se puede cambiar.

«Rehacer el menú», en Menú, vuelve a pensar los platos de las dos personas en las semanas que ya tenían menú. No toca lo cambiado a mano ni a quien come fuera, se revisa antes de guardar y la otra persona confirma lo suyo.

## Cambiar de opinión más tarde

Al confirmar unas respuestas nuevas se conserva:

- todo lo anterior a la fecha elegida;
- las sesiones hechas, empezadas u omitidas;
- las sesiones movidas a mano y las semanas ajustadas a mano;
- el plan de la otra persona;
- el menú y la compra, si las respuestas de comidas son las mismas. Si cambian, se rehace el menú menos lo que se cambió a mano.

Una sesión que no se hizo no se acumula para la semana siguiente. Confirmar dos veces lo mismo no duplica nada.

## Progreso

**Evolución de un ejercicio.** Un punto por día con la mejor serie: mayor carga y, a igual carga, más repeticiones. Si el ejercicio no lleva carga, cuenta las repeticiones o los segundos. Solo compara el mismo ejercicio, no sus variantes.

**Peso actual y objetivo.** Se preguntan en el cuestionario y se pueden dejar en blanco. Se cambian en Progreso, escribiendo encima. Al cambiar el actual se ve de cuánto a cuánto se ha pasado y en cuántos días, desde el primero apuntado y desde el anterior. Hay un peso por día: otro el mismo día corrige el que había. «Borrar mi peso» quita los dos. Solo influye en el peso con el que empezar cada ejercicio; no cambia las raciones, y la app no calcula plazos.

**Sesiones y visitas.** Son tres cuentas separadas:

| Cuenta | Qué suma |
| --- | --- |
| Plan («2 de 3 sesiones») | Sesiones del plan completadas, en el gimnasio o en casa. Cada una, una vez |
| Visitas al gimnasio | Veces que se ha ido, con sesión o libres |
| Entrenos en casa | Asistencias marcadas en casa |

«Marcar como hecha» y finalizar el entrenamiento son la misma visita. También lo son los reintentos y dos sesiones hechas el mismo día en el mismo sitio. Si de verdad se fue dos veces, se suma con «Apuntar otro entreno» o «Fui dos veces».
