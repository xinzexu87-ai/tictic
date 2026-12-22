/* The team, flying past. The headline stays pinned while five frosted portrait cards cross the
   screen from right to left, one after another; the glass blurs the words they pass over. */
import { reducedMotion, sectionProgress, onFrame } from './site.js?v=studio-12';

export function flyCards(section) {
  if (!section) return;
  const cards = [...section.querySelectorAll('.tt-fly-card')], stage = section.querySelector('.tt-fly-stage');
  const lift = [.02, -.05, .035, -.03, .015], roll = [-3.5, 2.5, -2, 3, -2.5];
  let shown = 0, px = 0, py = 0, tx = 0, ty = 0, last = performance.now(), still = null;
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });

  /** Distance between cards, and the whole crossing, in stage widths. */
  const plan = () => {
    const w = stage.clientWidth, card = cards[0].offsetWidth / w, gap = innerWidth > 900 ? card * 1.34 : card * 1.14;
    return { w, card, gap, travel: 1 + card * 1.5 + gap * (cards.length - 1) + card * .5 };
  };
  // A keyboard visitor who tabs to a card sees it: scroll to where that card is centred.
  cards.forEach((card, i) => card.querySelector('a')?.addEventListener('focus', () => {
    if (reducedMotion.matches || !card.querySelector('a').matches(':focus-visible')) return;
    const p = plan(), at = (.5 + p.card * .75 + p.gap * i) / p.travel;
    scrollTo(0, section.offsetTop + at * (section.offsetHeight - innerHeight));
  }));

  onFrame(() => {
    if (reducedMotion.matches !== still) {
      still = reducedMotion.matches;
      section.classList.toggle('is-still', still);
      if (still) cards.forEach(c => { c.style.transform = ''; c.style.visibility = ''; });
    }
    if (still) return;
    const r = section.getBoundingClientRect();
    if (r.bottom < -200 || r.top > innerHeight + 200) return;
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000); last = now;
    const goal = sectionProgress(section);
    shown += (goal - shown) * (1 - Math.exp(-dt * 9));
    px += (tx - px) * Math.min(1, dt * 4); py += (ty - py) * Math.min(1, dt * 4);
    const speed = Math.max(-1, Math.min(1, (goal - shown) * 14));
    const p = plan(), H = stage.clientHeight, tall = cards[0].offsetHeight;
    cards.forEach((card, i) => {
      // x: centre of the card in stage widths, from beyond the right edge to beyond the left.
      const x = 1 + p.card * .75 + p.gap * i - shown * p.travel;
      const seen = x > -p.card && x < 1 + p.card;
      card.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen) return;
      const q = x - .5;                                    // -.5 at the left edge, .5 at the right
      const wide = innerWidth > 900;                       // rides highest in the middle of the screen
      const y = H * ((wide ? .62 : .755) + q * q * (wide ? .42 : .1) + lift[i % 5] * (wide ? 1 : .6)) - tall / 2;
      const rz = roll[i % 5] - q * 7 + Math.sin(now / 1500 + i * 1.7) * .7;
      const ry = q * -26 + px * 10 + speed * -9, rx = py * -8 + 3;
      const z = -Math.abs(q) * 130;
      card.style.transform = `perspective(1500px) translate3d(${(x * p.w - card.offsetWidth / 2).toFixed(1)}px,${(y + Math.sin(now / 1300 + i * 2.1) * 5).toFixed(1)}px,${z.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
    });
  });
}
