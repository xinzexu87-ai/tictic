import { WaterJourney } from './water-journey.mjs?v=page-tank-3';

import './site-ui.js?v=price-6999';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const root = document.documentElement;
const hero = document.querySelector('.hero');
const cue = document.querySelector('.scroll-cue');
const reveals = [...document.querySelectorAll('[data-reveal]')];
const counts = [...document.querySelectorAll('[data-count]')];
const sections = [...document.querySelectorAll('.story-section')];
const scene = document.querySelector('.storage-section');
const journey = new WaterJourney({
  canvas: document.querySelector('.journey-canvas'), scene,
  head: document.querySelector('.shower-head'),
  tank: scene.querySelector('.tank-image'),
  track: document.querySelector('.storage-track'), hero,
  garden: document.querySelector('.life-section'),
  plants: [...document.querySelectorAll('[data-plant]')],
  caption: scene.querySelector('.scene-caption'),
  status: scene.querySelector('.tank-status')
});
let frame = 0;
let listening = false;
let revealObserver;
let countObserver;
let sectionBounds = [];
let pageTravel = 1;
const activeCounts = new Map();
const counted = new WeakSet();

function requestTick() { if (!frame) frame = requestAnimationFrame(tick); }
// The single passive scroll listener schedules work. All layout reads are batched.
function onScroll() { requestTick(); }
function measure() {
  const y = window.scrollY;
  journey.measure(y);
  sectionBounds = sections.map(element => {
    const bounds = element.getBoundingClientRect();
    return { element, top: bounds.top + y, height: bounds.height };
  });
  pageTravel = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  requestTick();
}
function tick(now) {
  frame = 0;
  const y = window.scrollY;
  const reduced = reducedMotion.matches;
  journey.render(y, now, reduced);
  if (!reduced) {
    root.style.setProperty('--reading-progress', String(Math.min(1, y / pageTravel)));
    for (const section of sectionBounds) {
      const p = Math.max(0, Math.min(1, (y + window.innerHeight * .85 - section.top) / (section.height + window.innerHeight * .35)));
      section.element.style.setProperty('--section-progress', String(p));
    }
    if (y > 8) cue.classList.add('is-dismissed');
  }
  for (const [element, animation] of activeCounts) {
    const p = Math.min(1, (now - animation.start) / 900);
    element.textContent = Math.round(animation.target * (1 - Math.pow(1 - p, 3))).toLocaleString('en-GB');
    if (p === 1) activeCounts.delete(element);
  }
  if (!reduced && (journey.introActive(now) || activeCounts.size)) requestTick();
}
function revealAll() {
  reveals.forEach(e => e.classList.add('is-revealed','reveal-complete'));
  activeCounts.clear();
  counts.forEach(e => { e.textContent = Number(e.dataset.count).toLocaleString('en-GB'); counted.add(e); });
}
function setupMotion() {
  revealObserver?.disconnect();
  countObserver?.disconnect();
  root.classList.toggle('motion-enabled', !reducedMotion.matches);
  root.classList.add('journey-ready');
  cue.classList.add('is-ready');
  if (reducedMotion.matches) {
    if (listening) window.removeEventListener('scroll', onScroll);
    listening = false;
    revealAll();
    root.style.removeProperty('--reading-progress');
  } else {
    if (!listening) window.addEventListener('scroll', onScroll, { passive: true });
    listening = true;
    if ('IntersectionObserver' in window) {
      revealObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= .2) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
          setTimeout(() => entry.target.classList.add('reveal-complete'), 1200);
        }
      }, { threshold: .2 });
      for (const group of reveals) {
        if (group.dataset.reveal === 'group') [...group.children].forEach((child, i) => child.style.setProperty('--reveal-delay', `${Math.min(i * .08,.4)}s`));
        if (!group.classList.contains('is-revealed')) revealObserver.observe(group);
      }
      countObserver = new IntersectionObserver((entries, observer) => {
        for (const entry of entries) if (entry.isIntersecting && entry.intersectionRatio >= .2 && !counted.has(entry.target)) {
          counted.add(entry.target); observer.unobserve(entry.target);
          activeCounts.set(entry.target, { target: Number(entry.target.dataset.count), start: performance.now() });
          requestTick();
        }
      }, { threshold: .2 });
      counts.forEach(e => { if (!counted.has(e)) countObserver.observe(e); });
    } else revealAll();
  }
  measure();
}
reducedMotion.addEventListener('change', setupMotion);
if ('ResizeObserver' in window) {
  const sizes = new ResizeObserver(measure);
  sizes.observe(document.querySelector('.page'));
  sizes.observe(hero);
  sizes.observe(scene);
  sizes.observe(scene.querySelector('.tank-image'));
}
window.addEventListener('resize', measure, { passive: true });
document.fonts?.ready.then(measure);
setupMotion();
