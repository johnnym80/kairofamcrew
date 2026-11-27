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
| `i18n/*.json` | Textos sacados de los `strings.xml` de Android (mismas claves) |
| `i18n/web.json` | Textos que solo existen en la versión web |
| `icons/` | Ícono de Kairo Familia (K blanca, punto amarillo) |

## Subir cambios

GitHub Desktop → escribe un resumen → **Commit to main** → **Push origin**. GitHub Pages se actualiza en 1 o 2 minutos.

## Entregas

**Entrega 1 · 20 nov 2026 · Base.** Se instala en la pantalla de inicio (con instrucciones en iPhone), abre sin internet, aviso de versión nueva, idioma del teléfono y conexión a Firebase. Bienvenida con "Unirme a una familia".
