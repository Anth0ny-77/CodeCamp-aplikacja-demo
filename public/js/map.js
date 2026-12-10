// Mapa: MapLibre + darmowe kafelki OpenFreeMap (bez klucza API), przemalowane na odcienie szarości.
// Bez pinezek i bez danych – sama mapa i jednorazowe „pokaż moją okolicę” (pozycja nie jest nigdzie wysyłana).
/* global maplibregl */
const STYLE = 'https://tiles.openfreemap.org/styles/positron';
const CENTER = [22.5600, 51.2478]; // punkt startowy mapy (Lublin) – zmień tutaj
const ZOOM = 13.4;
const GRAY = { bg: '#f2f2f2', building: '#e2e2e2', buildingLine: '#d4d4d4', landuse: '#ededed', park: '#e6e6e6', water: '#d3d3d3', road: '#ffffff', roadCase: '#d9d9d9', minor: '#fafafa', rail: '#c8c8c8', label: '#555555', halo: '#f7f7f7' };

let map, meMarker;

export function initMap(el, locateBtn) {
  if (!window.maplibregl) { el.textContent = 'Nie udało się wczytać mapy.'; return; }
  maplibregl.setWorkerUrl('/vendor/maplibre/maplibre-gl-csp-worker.js');
  map = new maplibregl.Map({ container: el, style: STYLE, center: CENTER, zoom: ZOOM, attributionControl: { compact: true }, pitchWithRotate: false, dragRotate: false });
  map.touchZoomRotate.disableRotation();
  map.on('style.load', grayscale);
  locateBtn.addEventListener('click', locate);
}

export function resizeMap() { map?.resize(); }

function grayscale() {
  const c = GRAY;
  const set = (id, prop, v) => { try { map.setPaintProperty(id, prop, v); } catch { /* warstwa nie ma tej właściwości */ } };
  for (const l of map.getStyle().layers) {
    const id = l.id, sl = l['source-layer'] || '';
    if (l.type === 'background') set(id, 'background-color', c.bg);
    else if (l.type === 'fill') {
      if (sl === 'building' || /building/.test(id)) { set(id, 'fill-color', c.building); set(id, 'fill-outline-color', c.buildingLine); }
      else if (sl === 'water' || /water/.test(id)) set(id, 'fill-color', c.water);
      else if (sl === 'park' || /park|grass|garden|wood|forest/.test(id)) set(id, 'fill-color', c.park);
      else set(id, 'fill-color', c.landuse);
    } else if (l.type === 'line') {
      if (sl === 'water' || sl === 'waterway' || /water/.test(id)) set(id, 'line-color', c.water);
      else if (/rail/.test(id)) set(id, 'line-color', c.rail);
      else if (/casing|outline/.test(id)) set(id, 'line-color', c.roadCase);
      else if (/minor|service|path|track|pedestrian/.test(id)) set(id, 'line-color', c.minor);
      else if (sl === 'transportation' || /road|highway|street|bridge|tunnel/.test(id)) set(id, 'line-color', c.road);
      else set(id, 'line-color', c.roadCase);
    } else if (l.type === 'symbol') {
      if (l.layout && l.layout['text-field']) {
        try { map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:pl'], ['get', 'name'], ['get', 'name:latin']]); } catch { /* */ }
        set(id, 'text-color', c.label); set(id, 'text-halo-color', c.halo);
      }
      set(id, 'icon-opacity', 0); // bez kolorowych ikon (POI, tarcze dróg)
    }
  }
}

function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toast.timer); toast.timer = setTimeout(() => t.classList.remove('show'), 2800);
}

function locate() {
  if (!navigator.geolocation) return toast('Lokalizacja niedostępna.');
  navigator.geolocation.getCurrentPosition((pos) => {
    const ll = [pos.coords.longitude, pos.coords.latitude];
    if (!meMarker) { const dot = document.createElement('div'); dot.className = 'me-dot'; meMarker = new maplibregl.Marker({ element: dot }); }
    meMarker.setLngLat(ll).addTo(map);
    map.jumpTo({ center: ll, zoom: 15 });
  }, () => toast('Brak zgody na lokalizację.'), { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
}
