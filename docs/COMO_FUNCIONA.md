# Cómo cada respuesta cambia el plan

La propuesta se calcula con reglas fijas, sin IA: las mismas respuestas, con el mismo contenido y la misma fecha, dan siempre el mismo resultado. Nada cambia hasta pulsar «Confirmar mi plan». Son seis preguntas, todas de ejercicio: objetivo, peso (opcional, ver Progreso), días, tiempo, experiencia y semana complicada. Hay dos casos completos en [EJEMPLOS.md](EJEMPLOS.md).

## Entrenamiento

### La rutina

El plan es una rutina de tres días que un entrenador personal preparó para Jaime. Él la tiene tal como está escrita. Marina hace la misma estructura con una variante más suave donde la rutina pide barra, colgarse, rueda o peso en una pierna. El perfil decide la variante; dentro de la sesión, «Cambiar» permite pasar de una a otra.

| Día | Rutina (Jaime) | Variante suave (Marina) |
| --- | --- | --- |
| A. Tren inferior | Sentadilla con barra 12-12-10-10; zancada hacia atrás con mancuernas 3 × 10 por lado; peso muerto rumano con mancuernas 3 × 15; empuje de cadera con barra 12-12-10-10; biserie de extensión de cuádriceps 12-12-10 y rodillas al pecho colgado 3 × 25 | Sentadilla con mancuerna al pecho; zancada hacia atrás sin peso; empuje de cadera con mancuerna; rodillas al pecho tumbada 3 × 15 |
| B. Tren superior | Jalón al pecho 15-15-12-10; press de hombros con mancuernas 3 × 12; face pull 3 × 15; remo sentado 12-12-10-10; press de pecho con mancuernas 3 × 12; rueda abdominal 3 × 15 | Plancha frontal 3 × 30 s en lugar de la rueda |
| C. Cuerpo completo | Biseries de subida al cajón y remo a una mano (3 × 10 por lado); sentadilla búlgara 3 × 12 por lado y fondos en banco 3 × 15; pullover y tríceps en polea 3 × 15; prensa 3 × 12 y curl femoral 3 × 15. Triserie de sit-up, giro ruso y elevación de piernas, 3 × 20 | Zancada hacia atrás en lugar de la búlgara; fondos 3 × 10; abdomen con 15, 16 y 12 repeticiones |

Lo que la rutina escribe como «3 × 20 (10/10)» se cuenta por lado: 10 con cada pierna o brazo.

- **Series con peso creciente.** «12-12-10-10» son las repeticiones de cada serie. Cuando bajan, la app propone un salto más de peso en esa serie y avisa: «Sube el peso cuando bajan las repeticiones».
- **Biseries y triseries.** Los ejercicios del bloque se hacen seguidos, sin descanso entre ellos, y se descansa al acabar la vuelta. En la sesión, al marcar una serie del primero se pasa sola al siguiente; al marcar la del último empieza el descanso y se vuelve al primero. Todos dan las mismas vueltas.

### 1. Objetivo

La rutina es la misma; el objetivo cambia cuánto se hace de cada cosa.

| Objetivo | Efecto |
| --- | --- |
| Perder peso de forma sostenible | Tal como está escrita, con 60 s de descanso y 6 km de cinta |
| Coger hábito | Una serie menos en cada ejercicio (mínimo dos), 75 s de descanso y 5 km de cinta |
| Ganar fuerza | Menos repeticiones (20→15, 15→12, 12→10, 10→8), para usar más peso, y 120 s de descanso en lo principal (90 s al empezar y en accesorios). 5 km de cinta |
| Mejorar la resistencia | Más repeticiones (10→12, 12→15, 15→20, 20→25), 45 s de descanso y 7 km de cinta |

El abdomen no cambia con el objetivo y siempre descansa 45 s. El segundo objetivo, opcional, solo influye en el orden de los días suaves. La adaptación por objetivo y la variante suave son criterio de este proyecto: el entrenador solo escribió la rutina. Ver [FUENTES.md](FUENTES.md).

Todos los entrenos de fuerza, también en la versión con prisa, acaban con la cinta: 5 km como mínimo (6 o 7 según el objetivo), caminando o corriendo. Es el último ejercicio antes de estirar, se mide en kilómetros y va aparte de los minutos de la ficha («50 min + 5 km»). Ya no hay otro tramo de cardio dentro de la sesión.

No existe forma de elegir de dónde se pierde grasa, así que la app no lo ofrece. Ver [FUENTES.md](FUENTES.md).

### 2. Días por semana

Primero se elige cuántos y después cuáles, en «Seleccionar días»: la app no marca ninguno por su cuenta.

| Días | Sesiones |
| --- | --- |
| 1 | Cuerpo completo |
| 2 | Tren inferior y tren superior |
| 3 | Tren inferior, tren superior y cuerpo completo |
| 4 a 7 | Los tres de la rutina y el resto, cardio o movilidad |

El cardio de quien ya entrena es por intervalos: 1 min fuerte y 2 min cómodos.

Al principio no hay ningún día elegido. Al tocar cuántos, la app pone los que mejor reparten el descanso y la persona los cambia si quiere. El número y los días van siempre a la par.

### 3. Tiempo

Cada ficha tiene versión habitual y versión con prisa, construidas desde los mismos ejercicios. La duración suma calentamiento, series, descansos y cambios de ejercicio. La versión con prisa deja fuera los accesorios y no pasa de tres series.

Si no cabe todo, se recorta en este orden: accesorios, series a partir de la tercera (empezando por el ejercicio que más tiene), ejercicios del final, series restantes y calentamiento. Los descansos no se acortan. Al quitar una serie a un ejercicio con repeticiones propias se conservan la primera y la última. La ficha dice qué ejercicio de la rutina ha quedado fuera. El día de cuerpo completo, entero, pide algo más de una hora.

El tiempo es un máximo. Una ficha puede durar menos si ya incluye todo lo necesario.

### 4. Experiencia

| Respuesta | Nivel | Efecto |
| --- | --- | --- |
| Empiezo, Estoy retomándolo | 1 | Pesos de partida ligeros y tres series como mucho |
| Entreno a veces | 2 | Pesos de partida medios y todas las series |
| Entreno con regularidad | 3 | Pesos de partida exigentes y todas las series |

**Peso de cada ejercicio.** Todo lo que lleva barra, mancuernas, máquina o polea dice con cuánto hacerlo (`src/dominio/cargas.ts`):

- La primera vez es una parte del peso corporal, según el ejercicio y la experiencia, redondeada hacia abajo. Sin peso apuntado se cuenta con 60 kg. Con barra nunca es menos de 20 kg, lo que pesa la barra sola. Son valores orientativos de este proyecto, sin validar por un profesional.
- Después, lo que se levantó la última vez.
- Si en todas las series se llegó a las repeticiones pedidas, se propone el siguiente peso: 1 o 2 kg en mancuernas, 2,5 en polea o con barra y 5 en máquina. En las series con peso creciente la referencia es el peso de la primera.

Siempre se puede escribir otro. La referencia es cuánto cuesta: quien empieza acaba cada serie pudiendo hacer 2 o 3 repeticiones más; el resto, 1 o 2.

### 5. Semana complicada

Es el número de sesiones para una semana difícil, de 0 hasta los días habituales, con el tiempo de la versión con prisa. Se activa solo en la semana elegida. Con 0 y nada hecho, aparece «Semana de descanso». Si ya se ha hecho más de lo elegido, el objetivo sube hasta lo hecho.

Activada a mitad de semana, el objetivo es lo ya hecho más lo que todavía cabe desde hoy. Si los días habituales ya han pasado, se proponen otros. Si no caben todas, el objetivo baja y la app lo dice. Lo hecho y lo movido a mano no cambia.

### Después de cada entreno

Al finalizar se pregunta «¿Qué tal ha ido el entreno?». Se puede saltar: el entreno ya está guardado. La respuesta queda en el propio entreno y se ve en Progreso. Nada cambia hasta pulsar «Aceptar ajuste», y solo cambia una sesión de esa persona: la primera pendiente que repite algún movimiento del entreno de hoy. Tras el tren inferior, por ejemplo, el ajuste va al cuerpo completo y no al tren superior.

| Respuesta | Qué se propone |
|---|---|
| Demasiado fácil | En un ejercicio del mismo movimiento, el siguiente peso si sube como mucho un 15 %; si no, 2 repeticiones más, siempre que la sesión siga cabiendo en el tiempo elegido. Lo que ya iba a subir no sube dos veces |
| Justo | «Seguimos con el plan previsto» |
| Demasiado exigente | Una serie menos en uno o dos ejercicios del mismo movimiento, y en sus compañeros de biserie, sin bajar de dos series. Si no se puede, la versión con prisa |

El plan se queda como está si esa sesión se movió a mano, es de una semana complicada o ya lleva un ajuste, o si no queda ninguna que comparta movimientos con la de hoy (sin contar abdomen, accesorios, cardio ni movilidad). Volver a hacer el plan descarta el ajuste. Las reglas están en `src/dominio/ajuste.ts`.

## Lo que ya no se pregunta

Desde el 20-12-2026 FIT es solo de ejercicio: no hay menú, recetas, compra ni preguntas de comida. Tampoco se pregunta por movimientos a evitar. El motor de entreno sigue sabiendo dejar fuera un ejercicio o un patrón (`evitar`, en `src/dominio/entreno.ts`, con sus pruebas), pero la app no ofrece dónde indicarlo.

## Cambiar de opinión más tarde

Al confirmar unas respuestas nuevas se conserva:

- todo lo anterior a la fecha elegida;
- las sesiones hechas, empezadas u omitidas;
- las sesiones movidas a mano y las semanas ajustadas a mano;
- el plan de la otra persona.

Una sesión que no se hizo no se acumula para la semana siguiente. Confirmar dos veces lo mismo no duplica nada.

## Progreso

**Evolución de un ejercicio.** Un punto por día con la mejor serie: mayor carga y, a igual carga, más repeticiones. Si el ejercicio no lleva carga, cuenta las repeticiones o los segundos. Solo compara el mismo ejercicio, no sus variantes.

**Peso actual y objetivo.** Se preguntan en el cuestionario y se pueden dejar en blanco. Se cambian en Progreso, escribiendo encima. Al cambiar el actual se ve de cuánto a cuánto se ha pasado y en cuántos días, desde el primero apuntado y desde el anterior. Hay un peso por día: otro el mismo día corrige el que había. «Borrar mi peso» quita los dos. Solo influye en el peso con el que empezar cada ejercicio; no cambia las raciones, y la app no calcula plazos.

**Entrenos hechos.** Progreso cuenta todo lo que se ha hecho, desde el principio y esta semana: las sesiones del plan y lo añadido a mano. La cuenta del plan («2 de 3 sesiones») está en Entreno, con lo añadido aparte («1 extra»).

«Marcar como hecha» y finalizar el entrenamiento son el mismo entreno. «Añadir entreno», en un día que ya ha llegado, ofrece los entrenos del plan y otros (caminar, correr, bicicleta, nadar u otro deporte). Uno del plan que sigue pendiente esa semana queda hecho con la fecha real; cualquier otro suma con su nombre. Ese nombre va en el identificador de la visita («…:Caminar»): la hoja no tiene otra columna y así es un solo cambio. Ya no se pregunta dónde: siempre es en el gimnasio.

«Programar entreno», en un día libre posterior a hoy, crea una sesión más esa semana: la ficha de uno de los entrenos del plan, o cardio (5 km de cinta, o 30-45 min de bicicleta). El objetivo de la semana sube en uno. Volver a hacer el plan rehace el calendario desde ese día, como con cualquier otra sesión no empezada.

**Mis pesos.** En el perfil, cada persona puede fijar los kilos de los ejercicios con carga. Se guardan en sus ajustes con el momento en que se pusieron. Ese peso manda en la ficha («El que pusiste en tu perfil.») hasta que se entrena con ese ejercicio después; desde entonces vuelve la regla de siempre (repetir lo levantado, o subir si se llegó a todas las series). Escribirlo otra vez en el perfil vuelve a mandar; vaciarlo lo deja en manos de la app.

**Eliminar un entreno del calendario.** Vale para cualquiera, del plan o programado. Si la hoja lo deja (no ha pasado ni se movió a mano), la fila se borra. Si no, queda allí como omitida y la app deja de enseñarla: su día se ve libre. Esa fila sigue ocupando el día en la hoja, así que al programar en él se recupera con la ficha nueva (guardada aparte, en los ajustes de la persona), al mover otro entreno a ese día se intercambian, y al rehacer el plan se cuenta con ella. El objetivo de la semana baja en uno.

Lo programado a mano lleva una marca en su ficha (`anadida`). Para que la hoja siga dejando borrarlo después de moverlo o intercambiarlo, no pasa por «mover» (que lo dejaría protegido como «movido por ti»): se quita y se vuelve a poner en el día nuevo. Si ya pasó, al moverlo se retira y en el día nuevo se pone otro igual.

«Cambiar entreno» también deja un día en caminar, correr o bicicleta. La sesión del plan no se toca: el cambio se guarda aparte, en los ajustes de la persona, con los kilómetros o los minutos previstos, y al leer se enseña la ficha de cardio en su lugar; quitarlo devuelve el entreno que tocaba. «Editar» cambia esos kilómetros, también los de un cardio programado y cuando ya está marcado como hecho. El ajuste que se propone al valorar se salta esos días.

Los kilómetros de Progreso son los hechos a pie: la distancia apuntada al añadir caminar o correr (va, con el tiempo, en el identificador de esa visita: «…:Correr|5.2|31») y la cinta de cada sesión hecha, que se registra en kilómetros; de una sesión solo marcada como hecha cuentan los que pedía su ficha. Editar un entreno añadido lo sustituye por otro con los datos nuevos.
