/**
 * Talleres de bici – Coordenadas automáticas
 *
 * Llena la columna "Coordenadas" a partir del enlace de Google Maps de cada fila
 * (incluye enlaces cortos maps.app.goo.gl / goo.gl/maps).
 *
 * Instalación (una sola vez):
 *   1. En la hoja: Extensiones > Apps Script
 *   2. Borra lo que haya, pega este archivo completo y guarda (icono de disquete)
 *   3. Arriba elige la función "instalar" y presiona "Ejecutar". Acepta los permisos.
 * Listo: cada vez que alguien edite la hoja (y además cada hora) se completan las
 * coordenadas que falten. También aparece el menú "🚲 Talleres" en la hoja.
 */

const NOMBRE_COLUMNA = 'Coordenadas';

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚲 Talleres')
    .addItem('Completar coordenadas ahora', 'completarCoordenadas')
    .addToUi();
}

function instalar() {
  const ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('completarCoordenadas').forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger('completarCoordenadas').timeBased().everyHours(1).create();
  completarCoordenadas();
}

function completarCoordenadas() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return; // ya se está ejecutando
  try {
    const hoja = SpreadsheetApp.getActive().getSheets()[0];
    const datos = hoja.getDataRange().getDisplayValues();
    const cab = datos[0].map((h) => String(h).trim());

    let colCoord = cab.findIndex((h) => h.toLowerCase() === NOMBRE_COLUMNA.toLowerCase());
    if (colCoord < 0) {
      colCoord = cab.length;
      hoja.getRange(1, colCoord + 1).setValue(NOMBRE_COLUMNA).setFontWeight('bold');
    }
    const colLink = cab.findIndex((h) => /pagina web|ubicacion en el mapa/i.test(h));
    const colW3w = cab.findIndex((h) => /what3words/i.test(h));

    for (let i = 1; i < datos.length; i++) {
      const fila = datos[i];
      if (String(fila[colCoord] || '').trim()) continue; // ya tiene coordenadas
      for (const c of [colLink, colW3w]) {
        if (c < 0) continue;
        const coord = coordenadasDe(String(fila[c] || '').trim());
        if (coord) {
          hoja.getRange(i + 1, colCoord + 1).setValue(coord[0].toFixed(6) + ', ' + coord[1].toFixed(6));
          break;
        }
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function coordenadasDe(texto) {
  if (!texto) return null;
  let c = buscarEnTexto(texto);
  if (c) return c;
  // Enlaces cortos de Google Maps: seguir las redirecciones y leer la dirección final
  if (/goo\.gl|maps\.app/i.test(texto)) {
    let url = texto.match(/https?:\/\/\S+/) ? texto.match(/https?:\/\/\S+/)[0] : texto;
    for (let paso = 0; paso < 5 && url; paso++) {
      try {
        const r = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true });
        const h = r.getHeaders();
        const sig = h.Location || h.location;
        if (!sig) break;
        c = buscarEnTexto(decodeURIComponent(sig));
        if (c) return c;
        url = sig;
      } catch (e) {
        break;
      }
    }
  }
  return null;
}

function buscarEnTexto(s) {
  const pats = [
    /3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
    /[?&](?:q|ll|query|destination)=(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/,
    /search\/(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/,
    /@(-?\d+\.\d+),(-?\d+\.\d+)/,
  ];
  for (const p of pats) {
    const m = s.match(p);
    if (m) return [parseFloat(m[1]), parseFloat(m[2])];
  }
  const g = s.match(/(\d+)°\s*(\d+)'\s*([\d.]+)"*\s*([NS])\s*(\d+)°\s*(\d+)'\s*([\d.]+)"*\s*([EWO])/i);
  if (g) {
    let lat = +g[1] + g[2] / 60 + g[3] / 3600;
    let lng = +g[5] + g[6] / 60 + g[7] / 3600;
    if (/s/i.test(g[4])) lat = -lat;
    if (/[wo]/i.test(g[8])) lng = -lng;
    return [lat, lng];
  }
  return null;
}
