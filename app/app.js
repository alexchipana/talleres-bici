(() => {
  const COLOR = { Taller: '#ea580c', Tienda: '#2563eb', Alquiler: '#16a34a', otro: '#6b7280' };
  const LPZ = ['La Paz', 'El Alto'];

  const $ = (s) => document.querySelector(s);
  const app = $('#app'), lista = $('#lista'), conteo = $('#conteo');
  const q = $('#q'), ciudadSel = $('#ciudad'), btnCerca = $('#cerca'), toggle = $('#toggle'), aviso = $('#aviso');
  const esCel = () => matchMedia('(max-width: 820px)').matches;

  const estado = { texto: '', ciudad: 'lpz', tipo: '', yo: null, activo: null };

  const ICON = {
    wa: '<svg viewBox="0 0 24 24"><path d="M3 21l1.6-4.7A8.5 8.5 0 1 1 7.7 19.4L3 21z"/></svg>',
    tel: '<svg viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
    ir: '<svg viewBox="0 0 24 24"><path d="M3 11l19-9-9 19-2-8-8-2z"/></svg>',
    web: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>',
  };

  // ---------- Utilidades ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const colorDe = (t) => COLOR[t.tipos[0]] || COLOR.otro;

  function tipoTexto(t) {
    if (!t.tipos.length) return 'Bicicletería';
    if (t.tipos.includes('Taller') && t.tipos.includes('Tienda')) return 'Taller y tienda';
    if (t.tipos.includes('Taller') && t.tipos.includes('Alquiler')) return 'Taller y alquiler';
    return t.tipos[0];
  }
  const lugarTexto = (t) => [t.ciudad === 'La Paz' && t.zona ? t.zona : '', t.ciudad].filter(Boolean).join(', ');

  function distKm(a, b) {
    const R = 6371, rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const distTexto = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`);

  function avisar(msg) {
    aviso.textContent = msg;
    aviso.classList.add('ver');
    clearTimeout(avisar.t);
    avisar.t = setTimeout(() => aviso.classList.remove('ver'), 3500);
  }

  function accionesHTML(t) {
    const out = [];
    const wa = t.tel.find((x) => x.wa);
    const fijo = t.tel.find((x) => !x.wa) || wa;
    if (wa) out.push(`<a class="acc wa" href="https://wa.me/${wa.tel.replace('+', '')}" target="_blank" rel="noopener">${ICON.wa}WhatsApp</a>`);
    if (fijo) out.push(`<a class="acc" href="tel:${fijo.tel}">${ICON.tel}Llamar</a>`);
    if (t.lat) out.push(`<a class="acc" href="https://www.google.com/maps/dir/?api=1&destination=${t.lat},${t.lng}" target="_blank" rel="noopener">${ICON.ir}Cómo llegar</a>`);
    else if (t.dir || t.nombre) {
      const qMaps = encodeURIComponent([t.nombre, t.dir, t.ciudad, 'Bolivia'].filter(Boolean).join(', '));
      out.push(`<a class="acc" href="https://www.google.com/maps/search/?api=1&query=${qMaps}" target="_blank" rel="noopener">${ICON.ir}Buscar en Maps</a>`);
    }
    if (t.web) out.push(`<a class="acc" href="${esc(t.web)}" target="_blank" rel="noopener">${ICON.web}Web</a>`);
    return out.length ? `<div class="acciones">${out.join('')}</div>` : '';
  }

  // ---------- Mapa ----------
  const mapa = L.map('mapa', { zoomControl: false, attributionControl: true }).setView([-16.51, -68.14], 12);
  L.control.zoom({ position: 'topright' }).addTo(mapa);
  // Mapa base: Esri (sin clave, funciona en cualquier página/iframe)
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Mapa &copy; <a href="https://www.esri.com" target="_blank">Esri</a>, &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>',
  }).addTo(mapa);

  let DATOS = [];

  function prepararDatos(lista) {
    if (mapa.closePopup) mapa.closePopup();
    DATOS = lista.map((t, i) => {
      t = { ...t, id: i };
      t.busca = norm([t.nombre, t.dir, t.zona, t.ciudad, t.enc, tipoTexto(t)].join(' '));
      if (t.lat) {
        t.marker = L.circleMarker([t.lat, t.lng], {
          radius: 8, weight: 2, color: '#fff', fillColor: colorDe(t), fillOpacity: 1,
        }).bindPopup(() => popupHTML(t), { closeButton: false, maxWidth: 380, autoPanPadding: [20, 80] });
        t.marker.on('click', () => marcarActivo(t.id, false));
      }
      return t;
    });
    estado.activo = null;
    actualizarCiudades();
  }

  // Opciones de ciudad según los datos (si aparece una ciudad nueva en la hoja, se agrega sola)
  function actualizarCiudades() {
    const otras = [...new Set(DATOS.map((t) => t.ciudad).filter((c) => c && !LPZ.includes(c)))].sort();
    const opciones = [['lpz', 'La Paz y El Alto'], ...otras.map((c) => [c, c]), ['todas', 'Todas las ciudades']];
    ciudadSel.innerHTML = opciones.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    if (!opciones.some(([v]) => v === estado.ciudad)) estado.ciudad = 'lpz';
    ciudadSel.value = estado.ciudad;
  }

  function popupHTML(t) {
    const d = estado.yo && t.lat ? ` · ${distTexto(distKm(estado.yo, t))}` : '';
    return `<p class="nombre">${esc(t.nombre)}</p>
      <div class="meta"><i class="dot" style="background:${colorDe(t)}"></i>${esc(tipoTexto(t))}${d}</div>
      ${t.dir ? `<p class="dir">${esc(t.dir)}</p>` : ''}
      ${accionesHTML(t)}`;
  }

  const capa = L.layerGroup().addTo(mapa);
  let yoMarker = null;

  // ---------- Filtro y render ----------
  function filtrados() {
    const palabras = norm(estado.texto).split(/\s+/).filter(Boolean);
    let r = DATOS.filter((t) => {
      if (estado.ciudad === 'lpz' && !LPZ.includes(t.ciudad)) return false;
      if (estado.ciudad !== 'lpz' && estado.ciudad !== 'todas' && t.ciudad !== estado.ciudad) return false;
      if (estado.tipo && !t.tipos.includes(estado.tipo)) return false;
      return palabras.every((p) => t.busca.includes(p));
    });
    if (estado.yo) {
      r.forEach((t) => (t.km = t.lat ? distKm(estado.yo, t) : Infinity));
      r.sort((a, b) => a.km - b.km);
    }
    return r;
  }

  function render(ajustarMapa = true) {
    const r = filtrados();
    const conUbic = r.filter((t) => t.lat);

    conteo.textContent = r.length === 1 ? '1 resultado' : `${r.length} resultados`;
    toggle.textContent = app.dataset.vista === 'mapa' ? `Ver lista (${r.length})` : 'Ver mapa';

    lista.innerHTML = r.length
      ? r.map((t) => `
        <li class="item${t.id === estado.activo ? ' activo' : ''}" data-id="${t.id}">
          <div class="item-top">
            <p class="nombre">${esc(t.nombre)}</p>
            ${estado.yo && t.lat ? `<span class="dist">${distTexto(t.km)}</span>` : ''}
          </div>
          <div class="meta"><i class="dot" style="background:${colorDe(t)}"></i>${esc(tipoTexto(t))}${lugarTexto(t) ? ' · ' + esc(lugarTexto(t)) : ''}</div>
          ${t.dir ? `<p class="dir">${esc(t.dir)}</p>` : ''}
          ${t.lat ? '' : '<div class="sin-ubic">Sin ubicación en el mapa</div>'}
          ${accionesHTML(t)}
        </li>`).join('')
      : '<li class="vacio">No encontramos resultados.<br>Prueba con otra búsqueda o ciudad.</li>';

    capa.clearLayers();
    conUbic.forEach((t) => capa.addLayer(t.marker));

    if (ajustarMapa && conUbic.length) {
      const pts = conUbic.map((t) => [t.lat, t.lng]);
      if (estado.yo) pts.splice(4), pts.push([estado.yo.lat, estado.yo.lng]);
      mapa.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
    }
  }

  function marcarActivo(id, abrir = true) {
    estado.activo = id;
    lista.querySelectorAll('.item').forEach((el) => el.classList.toggle('activo', +el.dataset.id === id));
    const t = DATOS[id];
    if (abrir && t.marker) {
      if (esCel()) cambiarVista('mapa');
      mapa.flyTo([t.lat, t.lng], Math.max(mapa.getZoom(), 16), { duration: 0.6 });
      setTimeout(() => t.marker.openPopup(), 650);
    }
    if (!abrir) {
      const el = lista.querySelector(`[data-id="${id}"]`);
      if (el && !esCel()) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }

  function cambiarVista(v) {
    app.dataset.vista = v;
    toggle.textContent = v === 'mapa' ? `Ver lista (${filtrados().length})` : 'Ver mapa';
    if (v === 'mapa') setTimeout(() => mapa.invalidateSize(), 50);
  }

  // ---------- Eventos ----------
  let tBusca;
  q.addEventListener('input', () => {
    clearTimeout(tBusca);
    tBusca = setTimeout(() => { estado.texto = q.value; render(); }, 150);
  });

  ciudadSel.addEventListener('change', () => { estado.ciudad = ciudadSel.value; render(); });

  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
    estado.tipo = b.dataset.tipo;
    render();
  });

  lista.addEventListener('click', (e) => {
    if (e.target.closest('a')) return; // botones de acción
    const li = e.target.closest('.item');
    if (!li) return;
    const t = DATOS[+li.dataset.id];
    if (!t.lat) { avisar('Este lugar todavía no tiene ubicación en el mapa'); return; }
    marcarActivo(t.id, true);
  });

  toggle.addEventListener('click', () => cambiarVista(app.dataset.vista === 'mapa' ? 'lista' : 'mapa'));

  btnCerca.addEventListener('click', () => {
    if (!navigator.geolocation) return avisar('Tu navegador no permite obtener la ubicación');
    btnCerca.classList.add('cargando');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        btnCerca.classList.remove('cargando');
        estado.yo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (yoMarker) yoMarker.remove();
        yoMarker = L.marker([estado.yo.lat, estado.yo.lng], {
          icon: L.divIcon({ className: '', html: '<div class="yo"></div>', iconSize: [16, 16], iconAnchor: [8, 8] }),
          interactive: false, zIndexOffset: 1000,
        }).addTo(mapa);
        estado.ciudad = 'todas';
        ciudadSel.value = 'todas';
        render();
        const cerca = filtrados()[0];
        if (cerca && cerca.km !== Infinity) avisar(`El más cercano: ${cerca.nombre} (${distTexto(cerca.km)})`);
      },
      (err) => {
        btnCerca.classList.remove('cargando');
        avisar(err.code === 1 ? 'Permite el acceso a tu ubicación para ver los más cercanos' : 'No pudimos obtener tu ubicación');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });

  window.addEventListener('resize', () => mapa.invalidateSize());

  // ---------- Datos: se muestran al instante y se actualizan desde la hoja ----------
  const firma = (l) => JSON.stringify(l.map((t) => [t.nombre, t.dir, t.lat, t.lng, t.tel.map((x) => x.n), t.tipos, t.ciudad, t.web]));
  let firmaActual = '';
  let ultimaCarga = 0;

  function usar(lista, ajustar) {
    const f = firma(lista);
    if (f === firmaActual) return;
    firmaActual = f;
    prepararDatos(lista);
    render(ajustar);
  }

  async function actualizarDesdeHoja(primera) {
    ultimaCarga = Date.now();
    const r = await Hoja.cargar();
    if (r) usar(r.lista, primera);
  }

  const inicial = Hoja.guardada() || { lista: typeof TALLERES !== 'undefined' ? TALLERES : [] };
  usar(inicial.lista, true);
  actualizarDesdeHoja(false);

  // Al volver a la app después de un rato, vuelve a revisar la hoja
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - ultimaCarga > 5 * 60 * 1000) actualizarDesdeHoja(false);
  });
})();
