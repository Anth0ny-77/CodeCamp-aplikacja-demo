import { toast } from "./ui.js";
let map, meMarker;
export function destroyMap() {
  map?.remove();
  map = null;
  meMarker = null;
}
export function initMap(el, locateBtn, facilities = []) {
  if (!window.maplibregl) {
    el.textContent = "Mapa jest niedostępna. Skorzystaj z listy obok.";
    return;
  }
  maplibregl.setWorkerUrl("/vendor/maplibre/maplibre-gl-csp-worker.js");
  try {
    map = new maplibregl.Map({
      container: el,
      style: "https://tiles.openfreemap.org/styles/positron",
      center: [22.557, 51.229],
      zoom: 11.5,
      attributionControl: { compact: true },
      pitchWithRotate: false,
      dragRotate: false,
    });
    map.touchZoomRotate.disableRotation();
    facilities.forEach((f) => {
      const pin = document.createElement("a");
      pin.className = "map-marker";
      pin.href = "#/obiekt/" + f.id;
      pin.textContent = f.price ? f.price + " zł" : "0 zł";
      pin.setAttribute("aria-label", f.name + ", sprawdź terminy");
      new maplibregl.Marker({ element: pin }).setLngLat(f.coords).addTo(map);
    });
    map.on("error", () => {
      if (!document.getElementById("mapFallback")) {
        const note = document.createElement("p");
        note.id = "mapFallback";
        note.className = "notice";
        note.style =
          "position:absolute;top:10px;left:10px;right:10px;z-index:2";
        note.textContent =
          "Problem z kafelkami mapy. Obiekty są dostępne na liście.";
        el.parentElement.append(note);
      }
    });
    locateBtn.onclick = () => {
      if (!navigator.geolocation) return toast("Lokalizacja niedostępna.");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!map) return;
          const ll = [pos.coords.longitude, pos.coords.latitude];
          if (!meMarker) meMarker = new maplibregl.Marker({ color: "#739246" });
          meMarker.setLngLat(ll).addTo(map);
          map.flyTo({ center: ll, zoom: 13 });
        },
        () =>
          toast("Brak dostępu do lokalizacji. Możesz wybrać obiekt ręcznie."),
        { timeout: 10000, maximumAge: 60000 },
      );
    };
  } catch {
    el.textContent = "Mapa wymaga obsługi WebGL. Skorzystaj z listy obiektów.";
  }
}
