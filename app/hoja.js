// Lee la hoja de Google y la convierte en la lista de talleres que usa la app.
const HOJAS = [
  { id: '1ziqQWNeLw-texObHZDVQu2LSrySLC_DMt3x6emGkopo', gid: '1006291434', fallback: 'hoja.csv' },
];

const Hoja = (() => {
  const CLAVE_CACHE = 'talleres-hoja-v3';

  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

  // ---------- CSV ----------
  function parseCSV(txt) {
    const filas = [];
    let fila = [], campo = '', comillas = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (comillas) {
        if (c === '"' && txt[i + 1] === '"') { campo += '"'; i++; }
        else if (c === '"') comillas = false;
        else campo += c;
      } else if (c === '"') comillas = true;
      else if (c === ',') { fila.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && txt[i + 1] === '\n') i++;
        fila.push(campo); filas.push(fila); fila = []; campo = '';
      } else campo += c;
    }
    if (campo || fila.length) { fila.push(campo); filas.push(fila); }
    return filas;
  }

  // ---------- Limpieza de datos ----------
  function columnas(cab) {
    const h = cab.map(norm);
    const buscar = (...pats) => h.findIndex((x) => pats.some((p) => p.test(x)));
    return {
      tipo: buscar(/^tipo/),
      enc: buscar(/encargad/),
      nombre: buscar(/nombre/),
      zona: buscar(/^zona|ciudad/),
      dir: buscar(/direcc/),
      cel: buscar(/celular|telef|whatsapp/),
      w3w: buscar(/what3words/),
      link: buscar(/pagina web|ubicacion en el mapa|enlace|link/),
      coord: buscar(/coordenad|lat.*lng|lat.*long/),
      // columnas sin título (p. ej. una web suelta al final)
      extra: h.map((x, i) => (x === '' ? i : -1)).filter((i) => i >= 0),
    };
  }

  function tipos(t) {
    t = norm(t);
    const out = [];
    if (t.includes('taller')) out.push('Taller');
    if (t.includes('tienda') || t.includes('puesto') || t.includes('venta')) out.push('Tienda');
    if (t.includes('renta') || t.includes('alquiler')) out.push('Alquiler');
    return out;
  }

  function ciudadZona(z) {
    const n = norm(z);
    if (!n) return ['', ''];
    if (n.includes('alto')) return ['El Alto', ''];
    if (n.includes('cbba') || n.includes('cochabamba')) return ['Cochabamba', ''];
    if (n.includes('santa')) return ['Santa Cruz', ''];
    if (n.includes('la paz') || n === 'lpz') {
      if (n.includes('sur')) return ['La Paz', 'Zona Sur'];
      if (n.includes('centro')) return ['La Paz', 'Centro'];
      if (n.includes('norte')) return ['La Paz', 'Zona Norte'];
      if (n.includes('miraflores')) return ['La Paz', 'Miraflores'];
      return ['La Paz', ''];
    }
    // ciudad nueva: se muestra tal cual
    return [z.trim().replace(/^\w/, (c) => c.toUpperCase()), ''];
  }

  function telefonos(s) {
    return (String(s).match(/\d[\d-]{5,}\d/g) || []).map((x) => x.replace(/-/g, '')).flatMap((n) => {
      if (n.length === 8 && /^[67]/.test(n)) return [{ n, wa: true, tel: '+591' + n }];
      if (n.length === 7) return [{ n: '2-' + n, wa: false, tel: '+5912' + n }];
      if (n.length === 11 && n.startsWith('591')) return [{ n: n.slice(3), wa: /^[67]/.test(n.slice(3)), tel: '+' + n }];
      return n.length >= 7 ? [{ n, wa: false, tel: '+591' + n }] : [];
    });
  }

  const enRango = (lat, lng) => lat < -9 && lat > -23.5 && lng < -57 && lng > -70; // Bolivia

  function coordsDe(s) {
    s = String(s || '');
    const pats = [
      /3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,
      /[?&](?:q|ll|query|destination|mlat)=(-?\d+\.\d+)[,&]+(?:mlon=)?\+?(-?\d+\.\d+)/,
      /search\/(-?\d+\.\d+),\s*\+?(-?\d+\.\d+)/,
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/,
      /^\s*(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)\s*$/, // "-16.5, -68.1"
    ];
    for (const p of pats) {
      const m = s.match(p);
      if (m && enRango(+m[1], +m[2])) return [+m[1], +m[2]];
    }
    // Grados, minutos y segundos: 16° 29' 25.8" S 68° 12' 20.8" W
    const g = s.match(/(\d+)°\s*(\d+)'\s*([\d.]+)"*\s*([NS])\s*(\d+)°\s*(\d+)'\s*([\d.]+)"*\s*([EWO])/i);
    if (g) {
      let lat = +g[1] + g[2] / 60 + g[3] / 3600, lng = +g[5] + g[6] / 60 + g[7] / 3600;
      if (/s/i.test(g[4])) lat = -lat;
      if (/[wo]/i.test(g[8])) lng = -lng;
      if (enRango(lat, lng)) return [lat, lng];
    }
    return null;
  }

  function webDe(...vals) {
    for (let v of vals) {
      v = String(v || '').trim();
      if (!v || /goo\.gl|google\.[a-z.]+\/maps|openstreetmap\.org|what3words|w3w\.co|°/i.test(v)) continue;
      if (/^www\./i.test(v)) v = 'https://' + v;
      if (/^https?:\/\//i.test(v)) return v;
    }
    return '';
  }

  const limpiar = (v) => (/^(no disp\.?|\(no encontrado\)|no encontrado|n\/a|-)$/i.test(v) ? '' : v);

  // Coordenadas conocidas (de la versión incluida en data.js) para filas cuyo enlace no se puede leer
  const conocidas = new Map();
  (typeof TALLERES !== 'undefined' ? TALLERES : []).forEach((t) => {
    if (t.lat) {
      conocidas.set(norm(t.nombre) + '|' + norm(t.dir), [t.lat, t.lng]);
      conocidas.set(norm(t.nombre) + '|' + norm(t.ciudad), [t.lat, t.lng]);
    }
  });

  function parsear(csv) {
    const filas = parseCSV(csv);
    const i0 = filas.findIndex((f) => f.some((c) => /nombre/i.test(c)));
    if (i0 < 0) throw new Error('La hoja no tiene la columna NombreTaller');
    const C = columnas(filas[i0]);
    const val = (f, i) => (i >= 0 ? limpiar(String(f[i] ?? '').trim()) : '');

    const lista = [];
    for (const f of filas.slice(i0 + 1)) {
      const enc = val(f, C.enc), dir = val(f, C.dir), cel = val(f, C.cel);
      let nombre = val(f, C.nombre);
      if (!nombre && !cel && !dir) continue; // fila vacía
      if (!nombre) nombre = enc ? `Taller de ${enc}` : 'Taller sin nombre';

      const [ciudad, zona] = ciudadZona(val(f, C.zona));
      const c = coordsDe(val(f, C.coord)) || coordsDe(val(f, C.link)) || coordsDe(val(f, C.w3w))
        || conocidas.get(norm(nombre) + '|' + norm(dir))
        || conocidas.get(norm(nombre) + '|' + norm(ciudad)) || null;

      lista.push({
        nombre, enc, dir, ciudad, zona,
        tipos: tipos(val(f, C.tipo)),
        tel: telefonos(cel),
        web: webDe(val(f, C.link), ...C.extra.map((i) => val(f, i))),
        lat: c ? +(+c[0]).toFixed(6) : null,
        lng: c ? +(+c[1]).toFixed(6) : null,
      });
    }
    return lista;
  }

  function finalizar(lista) {
    // Primero los que tienen ubicación (se mantiene el orden de las hojas)
    return unirDuplicados(lista).sort((a, b) => (a.lat ? 0 : 1) - (b.lat ? 0 : 1));
  }

  function convertir(csv) {
    return finalizar(parsear(csv));
  }

  // Une filas repetidas: mismo nombre y (a menos de 50 m, o misma ciudad y dirección parecida)
  function unirDuplicados(lista) {
    const out = [];
    const clave = (s) => norm(s).replace(/[^a-z0-9]/g, '').replace(/(.)\1+/g, '$1');
    const palabras = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
    const parecidas = (a, b) => { const A = palabras(a); let n = 0; palabras(b).forEach((w) => A.has(w) && n++); return n >= 2; };
    for (const t of lista) {
      const dup = out.find((o) => {
        if (clave(o.nombre) !== clave(t.nombre)) return false;
        if (o.lat && t.lat) return Math.abs(o.lat - t.lat) < 0.0005 && Math.abs(o.lng - t.lng) < 0.0005;
        return o.ciudad === t.ciudad && parecidas(o.dir, t.dir);
      });
      if (dup) {
        t.tel.forEach((x) => { if (!dup.tel.some((y) => y.tel === x.tel)) dup.tel.push(x); });
        if (!dup.web) dup.web = t.web;
        if (!dup.lat && t.lat) { dup.lat = t.lat; dup.lng = t.lng; }
        if (!dup.tipos.length) dup.tipos = t.tipos;
      } else out.push(t);
    }
    return out;
  }

  // ---------- Carga ----------
  async function traer(url) {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), 10000);
    try {
      const sep = url.includes('?') ? '&' : '?';
      const r = await fetch(url + sep + '_=' + Date.now(), { signal: ctrl.signal, cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = await r.text();
      if (/^\s*</.test(txt)) throw new Error('No es CSV (¿la hoja es pública?)');
      return txt;
    } finally { clearTimeout(to); }
  }

  async function cargarHoja(h) {
    const urls = [`https://docs.google.com/spreadsheets/d/${h.id}/export?format=csv&gid=${h.gid || '0'}`];
    if (h.fallback) urls.push(h.fallback);
    for (const url of urls) {
      try {
        return parsear(await traer(url));
      } catch (e) {
        console.warn('No se pudo leer', url, e.message);
      }
    }
    return [];
  }

  async function cargar() {
    const partes = await Promise.all(HOJAS.map(cargarHoja));
    const lista = finalizar(partes.flat());
    if (lista.length) {
      try { localStorage.setItem(CLAVE_CACHE, JSON.stringify({ fecha: Date.now(), lista })); } catch (e) {}
      return { lista, origen: 'hoja', fecha: Date.now() };
    }
    return null;
  }

  function guardada() {
    try {
      const c = JSON.parse(localStorage.getItem(CLAVE_CACHE));
      if (c && c.lista && c.lista.length) return { lista: c.lista, origen: 'cache', fecha: c.fecha };
    } catch (e) {}
    return null;
  }

  return { cargar, guardada, convertir };
})();
