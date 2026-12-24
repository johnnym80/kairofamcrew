# Kairo Familia · versión web para iPhone (PWA)

Se publica en https://johnnym80.github.io/kairofamcrew/ con GitHub Pages.
Usa el mismo Firebase que la app de Android (proyecto `kairo-familia`) y las mismas reglas de Firestore.
Sin compilar nada: HTML, CSS y JavaScript con el SDK de Firebase 13.4.0 cargado desde gstatic.

## Archivos

| Archivo | Qué es |
|---|---|
| `index.html` | Entrada de la app |
| `manifest.webmanifest` | Nombre, ícono y modo app al instalar en la pantalla de inicio |
| `sw.js` | Guarda la app para que abra sin internet. Al cambiar archivos se sube `VERSION` |
| `css/app.css` | Colores, modo oscuro y redondeo iguales a Android |
| `js/app.js` | Pantallas |
| `js/i18n.js` | Textos en es, en, de y zh |
| `js/firebase.js` | Conexión a Firebase con copia local de Firestore |
| `js/firebase-config.js` | Configuración de la app web de Firebase |
| `js/session.js` | Entrar a la familia y seguir la sesión (igual que Android) |
| `js/qr.js` | Lector de QR con la cámara |
| `vendor/jsQR.js` | Librería para leer QR (Apache 2.0) |
| `.github/workflows/pages.yml` | Publica `main` en la raíz y `development` en `/dev/` |
| `i18n/*.json` | Textos sacados de los `strings.xml` de Android (mismas claves) |
| `i18n/web.json` | Textos que solo existen en la versión web |
| `icons/` | Ícono de Kairo Familia (K blanca, punto amarillo) |

## Ramas y cómo se publica

| Rama | Dirección | Para qué |
|---|---|---|
| `main` | https://johnnym80.github.io/kairofamcrew/ | La que usa la familia. Protegida: solo cambia con un pull request |
| `development` | https://johnnym80.github.io/kairofamcrew/dev/ | Donde entra cada entrega para probarla. Sale con la etiqueta roja DEV y se instala como "Kairo Prueba" |

`.github/workflows/pages.yml` publica las dos ramas cada vez que hay un push. La copia de prueba tiene su propia sesión, su propia copia local y sus propios cachés, así que no se mezcla con la de la familia aunque se abran en el mismo navegador.

1. En GitHub Desktop deja siempre seleccionada la rama **development**. Ahí caen los archivos de cada entrega.
2. **Commit to development** → **Push origin**. En 1 o 2 minutos está en `/dev/`.
3. Ya probado: **Branch → Create pull request** → en el navegador **Create pull request** → **Merge pull request**. En 1 o 2 minutos está en la de la familia.

## Entregas

**Entrega 1 · 20 nov 2026 · Base.** Se instala en la pantalla de inicio (con instrucciones en iPhone), abre sin internet, aviso de versión nueva, idioma del teléfono y conexión a Firebase. Bienvenida con "Unirme a una familia".

**Entrega 2 · 27 nov 2026 · Entrar a la familia.** Unirse escaneando el QR con la cámara (jsQR, en `vendor/`, licencia Apache 2.0) o escribiendo el código; "¿Quién eres?" solo como hijo o hija, sin cuenta; espera a que un admin acepte o "Ahora no"; entrada directa con el QR de "Conectar otro teléfono" (si ese miembro entra con Google, la web lo explica); el teléfono queda registrado en "Teléfonos de …" como iPhone; pantalla de teléfono desconectado. Textos sacados otra vez de los `strings.xml` actuales (ya con la v2). Mismas colecciones y reglas que Android: `invites`, `joinRequests`, `access`, `devices`, `users`.

**Entrega 3 · 27 nov 2026 · Pantallas del hijo y avisos (secciones 3 y 4).** Barra de abajo (Inicio, Calendario, Tareas, Viajes) y ＋ que abre la captura rápida. Inicio Familia con accesos, Hoy en casa, Hoy se come, tus tareas, cómo va la familia, ranking y próximo viaje; Solo yo con prioridades (Enfoque) o tus tareas, meta, próximas citas y pedir algo. "¿Cómo quieres ver tu día?" y "Lo que quedó de ayer". Campana con "Ya voy". Tareas por franjas, Próximas, Sin horario y Hechas; detalle con pasos, reloj, equipo y "Quién ha ayudado". Reorganizar con la regla del hijo (lo que no puede mover lo pide a quien se la dio), Dividir en pasos con IA o plantillas, Ayúdame a empezar con primer paso de IA, captura rápida con IA. Calendario por mes con nueva cita por confirmar si tiene permiso. Pedir algo (súper, permiso, ride, comida) y Mis pedidos con aceptar, editar y cancelar. Menú de la semana, Mi salud, Mis vencimientos, Viajes con itinerario y maleta. Ajustes: foto, avisos por tipo, horas de silencio, Enfoque, tema e idioma, y "Activar avisos en este teléfono" (push web; necesita la llave de Cloud Messaging en `js/firebase-config.js`). Íconos Twemoji en `vendor/twemoji` (CC BY 4.0).

Archivos nuevos: `js/ui.js`, `js/data.js`, `js/logic.js`, `js/push.js` y `js/screens/` (home, tasks, calendar, notices, requests, more, focus, settings).

Pendiente: los recordatorios antes de una tarea o cita. Android los programa en el teléfono; un iPhone no puede hacerlo desde la web sin internet, así que hará falta una Function que los mande como push.

**Entrega 4 · 27 nov 2026 · Recordatorios.** Los teléfonos web se registran con `appVersion: "web-5"`. En el proyecto Android, `firebase/functions/webreminders.js` (Function `webReminders`, cada 2 minutos) manda por push los recordatorios de tareas y citas con las mismas reglas que Android (1 h, 5 min y a la hora; franjas; un día antes). En Ajustes se elige el estilo. `sendPush` ahora manda los avisos web con prioridad alta.

**Entrega 5 · 6 dic 2026 · Rediseño moderno (3.0.0).** La web toma el mismo diseño nuevo de Android:
* Letra Plus Jakarta Sans, guardada en `fonts/`.
* Nuevos colores: fondo `#F4F6F5`, verde `#0B6E6B` y amarillo `#F2B33D`.
* Tarjetas de 20 px, botones de 54 px, títulos de 28 en negrita y secciones de 17.
* La barra de abajo es una píldora oscura flotante con íconos de línea: Inicio, Agenda, Tareas y Viajes. El + amarillo al centro abre la captura rápida.
* En Inicio del hijo hay una tarjeta azul con sus puntos, su lugar en la familia y la meta. Las tareas hechas salen en verde con "+N ganados".
* Los accesos llevan íconos de línea en cuadros de color.
* Hay un aviso para girar el teléfono si se pone de lado.
* Los textos se sacaron otra vez de los `strings.xml` de la 3.0.0.
* `sw.js` se subió a `kairo-web-15`.

**Entrega 6 · 7 dic 2026 · Hojas que suben y botón de atrás.**
* El + de la barra ya no abre una pantalla nueva. Abre la captura rápida en una hoja que sube desde abajo, encima de la pantalla actual.
* La pantalla de atrás se oscurece y se pone borrosa.
* Todas las hojas usan la misma animación. Al cerrarlas bajan deslizándose y la pantalla de atrás se aclara.
* Una hoja se cierra al tocar afuera, al arrastrar la manija hacia abajo, con su botón o al cambiar de pantalla.
* El botón de atrás regresa a la pantalla anterior, no a Inicio.
* `sw.js` se subió a `kairo-web-16`.

**Entrega 7 · 11 dic 2026 · Pantallas del mockup (parte 1).**
* **Ayúdame a empezar:** pantalla verde oscura con una sola tarea y su primer paso en una tarjeta blanca. Abajo la energía (opcional) y los botones Empezar, Solo 5 minutos y Ver otra tarea.
* **Pedir algo:** los tipos van en cuadros con ícono y los datos en una tarjeta blanca. Para elegir a quién se lo pides hay tres botones (el elegido en azul oscuro), y abajo el botón azul «Enviar pedido».
* Textos nuevos sacados de Android.
* `sw.js` se subió a `kairo-web-18`.

**Entrega 8 · 11 dic 2026 · Nota de la cita.**
* **Cuándo sale:** desde el día de la cita, en su detalle aparece «Notas de la cita» con «Agregar nota» (para las personas de la cita). El aviso «¿Cómo fue …?» abre la cita con la hoja de la nota (`#/cita/id/fecha/nota`).
* **Qué lleva la nota:**
  * Texto y hasta 6 fotos (se achican a 1600 px).
  * A dónde va: Salud o solo la cita.
  * La próxima cita, que en el teléfono del hijo queda por confirmar.
* **Dónde se ve:** en la cita y en Mi salud.
* **Archivo nuevo:** `js/notes.js`. Las notas se escuchan en `state.apptNotes`.
* `sw.js` se subió a `kairo-web-19`.

**Entrega 9 · 11 dic 2026 · Modo oscuro del hijo.**
* Pedir algo (kidform): fondo, campos, etiquetas, hora y botones ya usan colores del tema. Antes las etiquetas eran gris oscuro sobre fondo oscuro.
* Con el modo oscuro del sistema (sin elegirlo en Ajustes) ahora también cambian el fondo de Pedir, los campos, las tareas hechas y el botón principal; antes solo cambiaban si se elegía «Oscuro» en Ajustes.
* Variables nuevas en `css/app.css`: --kidbg, --kidfield, --kidline, --kidlabel, --kidsoft, --kidtime, --kidpick, --okbg, --donebg.
* `sw.js` se subió a `kairo-web-20`.

**Entrega 10 · 15 dic 2026 · Súper «Se necesita ya».**
* Pedir algo, Súper: interruptor «Se necesita ya». Va en el pedido (`urgent`). Cuando un papá lo aprueba, lo del súper entra urgente y les llega el aviso a los papás.
* Lista del súper: lo urgente va arriba, en una tarjeta con borde naranja.
* El aviso `shop_urgent` (refType `shopping`) abre `#/super`.
* `sw.js` se subió a `kairo-web-21`.

**Entrega 11 · 23 dic 2026 · Recetas en su idioma (3.0.3).**
* Se escuchan las recetas de la familia en `state.recipes`. Ahora la familia las puede leer y solo los papás las escriben.
* En Menú de la semana, la comida que tiene recetas se puede tocar y abre una hoja con la receta en el idioma de la app. La traducción está en `tr.<idioma>` y la hace la función `translateRecipe`. La hoja tiene el botón «Ver original».
* Si la comida tiene varias recetas, se cambian con chips arriba.
* `sw.js` se subió a `kairo-web-22`.
* **Repetir (3.0.3):** `occursOn` entiende ahora `bimonthly` y las personalizadas (`custom:week:2:1,3,5`). `sw.js` se subió a `kairo-web-23`.
