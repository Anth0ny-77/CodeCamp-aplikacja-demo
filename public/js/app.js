// x – dwie zakładki (mapa i pusta) i ekran konta demo, przełączanie przez adres #/… bez animacji.
import { initMap, resizeMap } from './map.js';
import { renderProfile, paintProfileButton } from './profile.js';

const VIEWS = ['map', 'empty', 'profile']; // „profile” nie ma zakładki – otwiera je kółko w prawym górnym rogu

function route() {
  const name = (location.hash.match(/^#\/(\w+)/) || [])[1];
  const current = VIEWS.includes(name) ? name : 'map';
  for (const v of VIEWS) document.getElementById(`view-${v}`).hidden = v !== current;
  for (const t of document.querySelectorAll('.tab')) {
    if (t.dataset.tab === current) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
  }
  if (current === 'map') resizeMap();
  if (current === 'profile') renderProfile(document.getElementById('view-profile'));
}

window.addEventListener('hashchange', route);
window.addEventListener('x:profile', paintProfileButton);
paintProfileButton();
initMap(document.getElementById('map'), document.getElementById('locateBtn'));
route();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
