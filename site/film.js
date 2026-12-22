/* The home film. It plays silently while it is on screen; one click starts it again with sound.
   Captions are page text, so they stay sharp and follow the site language. A chrome pixel coin
   follows the pointer over the picture and rests in the corner otherwise, clear of the film. */
import { reducedMotion, onFrame } from './site.js?v=studio-12';

/* Coin faces, 15 x 15: a raised rim, a flat field, and a play triangle or a speaker in ink. */
const SIZE = 15, triangle = [], speaker = [];
for (let y = 0; y < SIZE; y++) {
  let a = '', b = '';
  for (let x = 0; x < SIZE; x++) {
    const r = Math.hypot(x - 7, y - 7), dy = Math.abs(y - 7);
    const face = r > 7.4 ? '.' : r > 5.9 ? 'o' : '#';
    const tri = x >= 5 && x <= 10 && dy <= (10 - x) * .72 + .2;
    const horn = (x >= 3 && x <= 4 && dy <= 1) || (x >= 5 && x <= 7 && dy <= x - 4) || (x === 9 && dy <= 1) || (x === 11 && dy <= 3 && dy > 0);
    a += face !== '.' && tri ? 'k' : face;
    b += face !== '.' && horn ? 'k' : face;
  }
  triangle.push(a); speaker.push(b);
}

const WORDS = {
  listen: ['Watch with sound', '播放并开启声音'], mute: ['Turn sound off', '关闭声音'],
  pause: ['Pause film', '暂停视频'], resume: ['Play film', '播放视频']
};

/** Tips each pixel's face outward a little, so a flat coin catches the room like cut chrome. */
function mosaic(group) {
  group.children.forEach(({ geometry }) => {
    const p = geometry.getAttribute('position'), n = geometry.getAttribute('normal');
    for (let i = 0; i < p.count; i += 6) {
      if (Math.abs(n.getZ(i)) < .9) continue;
      let x = 0, y = 0;
      for (let j = i; j < i + 6; j++) { x += p.getX(j) / 6; y += p.getY(j) / 6; }
      const z = Math.sign(n.getZ(i)), tip = .062, wobble = Math.sin(x * 12.9 + y * 78.2) * .05;
      const l = Math.hypot(x * tip + wobble, y * tip - wobble, 1);
      for (let j = i; j < i + 6; j++) n.setXYZ(j, (x * tip + wobble) / l, (y * tip - wobble) / l, z / l);
    }
  });
}

export async function filmPlayer(frame, { stage, voxels, materials, THREE }) {
  if (!frame) return;
  const sticky = frame.closest('.tt-reel-sticky');
  const video = frame.querySelector('video'), hit = frame.querySelector('.tt-film-hit'), pause = frame.querySelector('.tt-film-pause');
  const caption = frame.querySelector('.tt-film-caption'), bar = frame.querySelector('.tt-film-bar i');
  const anchor = sticky.querySelector('.tt-film-anchor'), tag = sticky.querySelector('.tt-film-tag');
  let sound = false, visible = false, line = -1, lines = [];
  let held = reducedMotion.matches || !!navigator.connection?.saveData;   // wait for a click in these cases
  const word = key => WORDS[key][document.documentElement.lang.startsWith('zh') ? 1 : 0];

  function label() {
    tag.textContent = word(sound ? 'mute' : 'listen');
    hit.setAttribute('aria-label', tag.textContent);
    pause.setAttribute('aria-label', word(held ? 'resume' : 'pause'));
    sticky.classList.toggle('is-paused', held);
    sticky.classList.toggle('has-sound', sound);
    line = -2;                                            // redraw the caption in the current language
  }
  function quiet() { sound = false; video.muted = true; label(); }
  function run() {
    if (!visible || held) { video.pause(); return; }
    video.preload = 'auto';
    // If the browser refuses sound, carry on silently rather than stopping.
    video.play().catch(error => { if (sound && error.name === 'NotAllowedError') { quiet(); video.play().catch(() => {}); } });
  }
  hit.addEventListener('click', () => {
    if (sound) quiet();
    else { sound = true; held = false; video.muted = false; video.currentTime = 0; label(); }
    run();
  });
  pause.addEventListener('click', () => { held = !held; label(); run(); });
  addEventListener('tic-language-change', label);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible && sound) quiet();                       // sound never carries on off screen
    run();
  }, { threshold: .2 }).observe(frame);
  label();
  fetch('site/film/captions.json').then(r => r.ok ? r.json() : []).then(list => { lines = list; }, () => {});

  /* The coin trails the pointer over the picture; otherwise it rests small in the lower left. */
  const to = { x: 0, y: 0 }, at = { x: 0, y: 0, k: 0 }, lag = { x: 0, y: 0 };
  let over = false, first = true;
  sticky.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    over = !e.target.closest('.tt-film-pause');
    to.x = e.clientX; to.y = e.clientY;
  }, { passive: true });
  sticky.addEventListener('pointerleave', () => { over = false; });

  onFrame(() => {
    if (!visible && !first) return;
    const time = video.currentTime;
    if (video.duration) bar.style.transform = `scaleX(${(time / video.duration).toFixed(4)})`;
    const now = lines.findIndex(l => time >= l.from && time < l.to);
    if (now !== line) {
      line = now;
      caption.classList.toggle('is-on', now >= 0);
      if (now >= 0) caption.textContent = lines[now][document.documentElement.lang.startsWith('zh') ? 'zh' : 'en'];
    }
    const f = frame.getBoundingClientRect(), s = sticky.getBoundingClientRect();
    const size = anchor.offsetWidth, small = size * .27 + 22;
    // Measured from the pinned stage, so scrolling carries the coin along with the film.
    const inside = over && !sound && to.x > f.left && to.x < f.right && to.y > f.top && to.y < f.bottom;
    const goal = inside ? { x: to.x - s.left, y: to.y - s.top } : { x: f.left - s.left + small, y: f.bottom - s.top - small - 4 };
    const ease = first || reducedMotion.matches ? 1 : .13;
    first = false;
    lag.x = goal.x - at.x; lag.y = goal.y - at.y;
    at.x += lag.x * ease; at.y += lag.y * ease; at.k += ((inside ? 1 : 0) - at.k) * ease;
    const x = at.x, y = at.y, k = .54 + .46 * at.k;
    anchor.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) scale(${k.toFixed(3)})`;
    // The label sits beside the resting coin and under the travelling one.
    const dx = (size * .27 + 12) * (1 - at.k), dy = (size * .5 + 12) * at.k;
    tag.style.transform = `translate3d(${(x + dx).toFixed(1)}px,${(y + dy).toFixed(1)}px,0) translate(${(-50 * at.k).toFixed(1)}%,${(-50 * (1 - at.k)).toFixed(1)}%)`;
  });

  if (!stage) return;
  const skin = { '#': materials.chrome(), o: materials.chrome(), k: materials.gloss('#181520') };
  const coin = new THREE.Group();
  const faces = [triangle, speaker].map(art => voxels(art, skin, { depth: (x, y, c) => c === '#' ? 1 : 2 }));
  faces.forEach(mosaic);
  coin.add(...faces);
  let turn = 0;
  const actor = stage.add({
    object: coin, anchor, size: SIZE,
    update: s => {
      // The coin turns over to show its other face, and leans as it chases the pointer.
      turn += ((sound ? 1 : 0) - turn) * Math.min(1, s.dt * 6);
      faces[0].visible = turn < .5; faces[1].visible = turn >= .5;
      const live = s.reduced ? 0 : 1, lean = v => Math.max(-.7, Math.min(.7, v));
      coin.rotation.y = turn * Math.PI * 2 + live * (Math.sin(s.t * .9) * .3 + lean(lag.x / 160));
      coin.rotation.x = live * (Math.sin(s.t * .7) * .16 + lean(lag.y / 160));
    }
  });
  actor.name = 'film-coin';
  new IntersectionObserver(([entry]) => { actor.enabled = entry.isIntersecting; }).observe(frame);
}
