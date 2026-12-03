# 🚲 Talleres de bici – Bolivia

Mapa sencillo de talleres, tiendas y alquiler de bicicletas en La Paz, El Alto,
Cochabamba y Santa Cruz. Funciona en celular y computadora.

**Los datos se leen en vivo desde una hoja de Google:** al editar la hoja, la app se
actualiza sola, sin volver a publicar.

## Funciones
- Mapa con colores por tipo (taller, tienda, alquiler)
- Buscador por nombre, zona o dirección
- Filtro por ciudad y tipo
- **Cerca de mí**: ordena por distancia usando el GPS
- Botones de **WhatsApp**, **Llamar** y **Cómo llegar** (Google Maps)
- Abre al instante y funciona sin internet con la última versión guardada

---

## Publicar en GitHub Pages (gratis)

### Opción A – desde la página de GitHub (sin instalar nada)
1. Crea un repositorio nuevo en https://github.com/new (por ejemplo `talleres-bici`), público.
2. En el repositorio vacío: **"uploading an existing file"** → arrastra **todo el contenido**
   de esta carpeta (incluida la carpeta `.github`) → **Commit changes**.
   > Si tu computadora oculta la carpeta `.github`, usa la Opción B o créala a mano en GitHub:
   > **Add file → Create new file**, nombre `.github/workflows/publicar.yml`, y pega el contenido.
3. Ve a **Settings → Pages** y en **Source** elige **GitHub Actions**.
4. En la pestaña **Actions** espera a que termine "Publicar en GitHub Pages" (≈1 minuto).
5. Tu app queda en: `https://TU-USUARIO.github.io/talleres-bici/`

### Opción B – con Git (terminal)
```bash
cd talleres-bici
git init -b main
git add .
git commit -m "Primera versión del mapa de talleres"
git remote add origin https://github.com/TU-USUARIO/talleres-bici.git
git push -u origin main
```
Después haz los pasos 3 a 5 de la Opción A.

Cada vez que subas cambios a `main`, la app se vuelve a publicar sola.

---

## La hoja de Google
- Debe estar compartida como **"Cualquier persona con el enlace – Lector"**.
- El ID de la hoja está en `app/hoja.js` (`HOJA_ID` y `HOJA_GID`). Cámbialo si usas otra hoja.

### Columnas que usa la app
| Columna | Uso |
|---|---|
| `Tipo` | Taller, Tienda, Puesto, Renta/Alquiler (se pueden combinar: "Taller/Tienda") |
| `Encargado` | Si no hay nombre, se muestra "Taller de (Encargado)" |
| `NombreTaller` | Nombre del lugar |
| `Zona` | El Alto, La Paz Sur/Centro/Norte, CBBA, SantaCruz… (una ciudad nueva aparece sola) |
| `Direccion` | Dirección |
| `Celular` | Uno o varios números separados por espacio (6xxxxxxx / 7xxxxxxx → WhatsApp) |
| `Pagina Web o Ubicacion en el mapa` | Enlace de Google Maps, Facebook o página web |
| `Coordenadas` | `-16.5101, -68.1702` (tiene prioridad sobre el enlace) |

### Coordenadas automáticas (recomendado)
Los enlaces cortos de Google Maps (`maps.app.goo.gl/...`) no se pueden leer desde el
navegador. El script `hoja-google/apps_script_coordenadas.gs` los convierte dentro de la hoja:

1. Abre la hoja → **Extensiones → Apps Script**.
2. Borra el contenido, pega todo `apps_script_coordenadas.gs` y guarda.
3. Elige la función **`instalar`** y presiona **Ejecutar**. Acepta los permisos.

La columna **Coordenadas** se llena sola al editar la hoja (y cada hora). También aparece el
menú **🚲 Talleres → Completar coordenadas ahora**.

Antes de instalarlo, pega `hoja-google/coordenadas_para_pegar.txt` en la columna **K**
desde la celda **K1** (son las ubicaciones ya calculadas, incluidas las de what3words).

Si una fila queda sin ubicación: en Google Maps, clic derecho sobre el lugar → copia los
números → pégalos en la columna `Coordenadas`.

---

## Estructura
```
app/                     ← la aplicación (es lo que se publica)
  index.html, styles.css, app.js
  hoja.js                ← lee y limpia la hoja de Google
  data.js                ← copia de respaldo (si la hoja no se puede leer)
  _redirects             ← solo para Netlify (opcional)
  vendor/                ← Leaflet (librería del mapa)
hoja-google/
  apps_script_coordenadas.gs
  coordenadas_para_pegar.txt
herramientas/
  servidor.py            ← servidor para probar en tu computadora
  csv_a_data.py          ← regenera app/data.js desde datos/talleres_limpio.csv
datos/
  talleres_limpio.csv    ← copia limpia de la lista
.github/workflows/publicar.yml  ← publica app/ en GitHub Pages
```

## Probar en tu computadora
Necesitas Python 3.
```bash
python3 herramientas/servidor.py
```
Abre http://localhost:8080

> Si abres `index.html` con doble clic, el mapa funciona pero usa la copia de respaldo
> (`data.js`) en vez de la hoja en vivo. Con el servidor o publicada, lee la hoja.

## Otras formas de publicar
- **Netlify**: arrastra la carpeta `app/` a https://app.netlify.com/drop
- **Cloudflare Pages**: conecta el repositorio y usa `app` como carpeta de salida.

## Créditos
Mapa: © Esri, © colaboradores de OpenStreetMap · Librería: [Leaflet](https://leafletjs.com)
