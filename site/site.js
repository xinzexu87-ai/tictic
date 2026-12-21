/* Shared behaviour for the Tic Tic studio pages. */
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('js');

/* Preloader: a 7 × 9 pixel drop fills in while real work finishes. */
const DROP = ['...#...', '..###..', '..###..', '.#####.', '.#####.', '#######', '#######', '.#####.', '..###..'];
export function preloader(tasks, { minimum = 900 } = {}) {
  const loader = document.querySelector('.tt-loader');
  const finish = () => { loader?.classList.add('is-done'); document.body.classList.add('is-ready'); document.body.classList.remove('tt-loading'); };
  if (!loader) { finish(); return Promise.resolve(); }
  const svg = loader.querySelector('.tt-loader-drop');
  const count = loader.querySelector('.tt-loader-count');
  const cells = [];
  DROP.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', 1.02); r.setAttribute('height', 1.02);
    svg.append(r); cells.push(r);
  }));
  // Fill from the bottom, like water.
  cells.sort((a, b) => b.getAttribute('y') - a.getAttribute('y') || a.getAttribute('x') - b.getAttribute('x'));
  let done = 0, shown = 0;
  const total = tasks.length + 1;
  const started = performance.now();
  const ready = Promise.all([...tasks.map(p => Promise.resolve(p).catch(() => null).finally(() => done++)), new Promise(r => setTimeout(r, reducedMotion.matches ? 0 : minimum)).finally(() => done++)]);
  return new Promise(resolve => {
    const tick = () => {
      const goal = done / total * 100, elapsed = performance.now() - started;
      shown += (Math.min(goal, 100) - shown) * .12 + (goal > shown ? .4 : 0);
      shown = Math.min(shown, goal);
      count.textContent = String(Math.round(shown)).padStart(3, '0');
      const lit = Math.round(shown / 100 * cells.length);
      cells.forEach((c, i) => c.classList.toggle('on', i < lit));
      if (done >= total && shown >= 99.5) { setTimeout(() => { finish(); resolve(); }, 180); return; }
      if (elapsed > 6000) { finish(); resolve(); return; }
      requestAnimationFrame(tick);
    };
    // Finish on a timer too, so a throttled or hidden tab never keeps the cover up.
    ready.then(() => { done = total; setTimeout(() => { if (!loader.classList.contains('is-done')) { finish(); resolve(); } }, 700); });
    tick();
  });
}

/* Web fonts load without blocking the page. Wait for them briefly so the
   first view uses the right type, but never longer than the timeout: where
   the font host is unreachable, the page continues with fallback fonts. */
export function fontsReady(timeout = 2500) {
  const link = document.querySelector('link[data-fonts]');
  const sheet = link && !link.sheet ? new Promise(r => { link.addEventListener('load', r, { once: true }); link.addEventListener('error', r, { once: true }); }) : Promise.resolve();
  const fonts = sheet.then(() => document.fonts?.ready);
  return Promise.race([fonts, new Promise(r => setTimeout(r, timeout))]);
}

/* Smooth wheel scrolling on pointer devices. Native scrolling stays the
   source of truth, so sticky sections, keyboard and scrollbar keep working. */
export function smoothScroll() {
  if (reducedMotion.matches || matchMedia('(pointer: coarse)').matches) return { to: y => scrollTo(0, y) };
  let target = scrollY, current = scrollY, active = false, last = 0;
  const max = () => document.documentElement.scrollHeight - innerHeight;
  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    current += (target - current) * (1 - Math.exp(-dt * 9.5));
    if (Math.abs(target - current) < .4) { current = target; active = false; }
    scrollTo(0, current);
    if (active) requestAnimationFrame(step);
  }
  function run() { if (!active) { active = true; last = performance.now(); requestAnimationFrame(step); } }
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || document.documentElement.classList.contains('tt-menu-open')) return;
    if (e.target.closest?.('[data-native-scroll],dialog[open],iframe')) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    e.preventDefault();
    if (!active) target = current = scrollY;
    target = Math.max(0, Math.min(max(), target + dy));
    run();
  }, { passive: false });
  addEventListener('scroll', () => { if (!active) target = current = scrollY; }, { passive: true });
  const to = y => { target = Math.max(0, Math.min(max(), y)); if (!active) current = scrollY; run(); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href') === '#') return;
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    to(el.getBoundingClientRect().top + scrollY - 20);
    history.replaceState(null, '', a.getAttribute('href'));
  });
  return { to };
}

/* Blocks marked data-rise come up once as they enter. */
export function reveals(root = document) {
  const items = [...root.querySelectorAll('[data-rise]')];
  if (reducedMotion.matches || !('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('is-in')); return; }
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  items.forEach(i => io.observe(i));
}

/* The page light drifts slightly with scroll. */
export function atmosphere() {
  if (reducedMotion.matches) return;
  let frame = 0;
  const set = () => { frame = 0; const max = Math.max(1, document.documentElement.scrollHeight - innerHeight); document.documentElement.style.setProperty('--tt-atmos', (scrollY / max).toFixed(4)); };
  addEventListener('scroll', () => { if (!frame) frame = requestAnimationFrame(set); }, { passive: true });
  set();
}

/* Muted films play only while on screen. */
export function playWhenVisible(videos) {
  if (!('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    const v = e.target;
    if (e.isIntersecting && !reducedMotion.matches && !navigator.connection?.saveData) { v.preload = 'auto'; v.play().catch(() => {}); }
    else v.pause();
  }), { threshold: .15 });
  videos.forEach(v => io.observe(v));
}

/* <button data-open="id"> opens <dialog id>; clicks outside or Close shut it. */
export function dialogs() {
  document.addEventListener('click', e => {
    const opener = e.target.closest('[data-open]');
    if (opener) {
      const d = document.getElementById(opener.dataset.open);
      if (d) { opener.dataset.title && d.querySelector('[data-title]') && (d.querySelector('[data-title]').textContent = opener.dataset.title); d.showModal(); }
    }
    if (e.target.closest('[data-close]')) e.target.closest('dialog')?.close();
    if (e.target.tagName === 'DIALOG') {
      const r = e.target.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close();
    }
  });
}

/** Progress of a tall section through the viewport: 0 at its top, 1 when its end leaves. */
export function sectionProgress(el) {
  const r = el.getBoundingClientRect();
  return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight)));
}

export function onFrame(fn) {
  let id = 0;
  const loop = () => { id = requestAnimationFrame(loop); fn(); };
  loop();
  return () => cancelAnimationFrame(id);
}
