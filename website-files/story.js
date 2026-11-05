import { annualReuse } from './water-estimate.mjs';
import { OnceFilm } from './once-film.mjs?v=2';

const litres = document.querySelector('#litres-input');
const showers = document.querySelector('#showers-input');
const annual = document.querySelector('#annual-water');
const result = document.querySelector('.impact-result');
const announcement = document.querySelector('#estimate-announcement');
const number = new Intl.NumberFormat('en-GB');
function updateEstimate(announce = false) {
  const total = annualReuse(litres.value, showers.value);
  document.querySelector('#litres-value').value = `${litres.value} L`;
  document.querySelector('#showers-value').value = showers.value;
  annual.value = number.format(total);
  document.querySelector('#impact-formula').textContent = `${litres.value} L × ${showers.value} showers × 365 days`;
  result.style.setProperty('--water-level', String(.17 + .65 * Math.sqrt(total / 43800)));
  if (announce) announcement.textContent = `Illustrative yearly reuse: ${number.format(total)} litres.`;
}
for (const input of [litres, showers]) {
  input.addEventListener('input', () => updateEstimate());
  input.addEventListener('change', () => updateEstimate(true));
}
updateEstimate();

const cinema = document.querySelector('.reuse-cinema');
const tabs = [...document.querySelectorAll('[data-reuse]')];
const panels = [...document.querySelectorAll('.reuse-panel')];
const films = panels.map(panel => panel.querySelector('video'));
// Reuse ideas may be films or lightweight still images (the laundry concept).
const vignettes = films.map(film => film ? new OnceFilm(film) : null);
let activeIndex = 0;
let inView = false;
function syncPlayback() {
  vignettes.forEach((film, index) => film?.setVisible(index === activeIndex && inView));
}
function selectFilm(index, focus = false) {
  activeIndex = index;
  tabs.forEach((tab, i) => {
    const selected = i === index;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panels[i].hidden = !selected;
  });
  const error = cinema.querySelector('.film-error');
  error.hidden = !films[index]?.error;
  error.querySelector('a').href = index === 0
    ? 'https://www.pexels.com/video/video-of-person-watering-the-plants-4725528/'
    : 'https://www.pexels.com/video/floor-being-mopped-6195524/';
  if (focus) tabs[index].focus();
  syncPlayback();
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectFilm(index));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next !== undefined) { event.preventDefault(); selectFilm(next, true); }
  });
});
films.forEach(film => {
  if (!film) return;
  film.addEventListener('error', () => {
    if (film === films[activeIndex]) cinema.querySelector('.film-error').hidden = false;
  });
});
if ('IntersectionObserver' in window) {
  new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting && entries[0].intersectionRatio >= .25;
    syncPlayback();
  }, { threshold: [0, .25] }).observe(cinema);
}
else { inView = true; syncPlayback(); }
// Without JavaScript or with reduced motion, each poster remains a static illustration.
