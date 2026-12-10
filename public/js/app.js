// x – dwie zakładki (mapa i pusta), przełączanie przez adres #/… bez animacji.
import { initMap, resizeMap } from './map.js';

const VIEWS = ['map', 'empty'];

function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1];
  const current = VIEWS.includes(name) ? name : 'map';
  for (const v of VIEWS) document.getElementById(`view-${v}`).hidden = v !== current;
  for (const t of document.querySelectorAll('.tab')) {
    if (t.dataset.tab === current) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  }
  if (current === 'map') resizeMap();
}

window.addEventListener('hashchange', route);
initMap(document.getElementById('map'), document.getElementById('locateBtn'));
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
