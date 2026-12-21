import { createStage, voxels, ART, materials, platform, appCards, loadDevice, loadShower, spray, roundDepth, floater as floaterAt, THREE } from './gl.js?v=studio-10';
import { preloader, smoothScroll, reveals, atmosphere, playWhenVisible, sectionProgress, reducedMotion, onFrame, fontsReady } from './site.js?v=studio-10';
import { annualReuse } from '../water-estimate.mjs';

const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => 1 - Math.pow(1 - clamp(t), 3);

const stage = createStage(q('.tt-gl:not(.tt-gl-soft)'));
// Out-of-focus layer: small chrome bits on a second canvas that CSS blurs, for a shallow depth of field.
const soft = stage && innerWidth > 640 && !reducedMotion.matches ? createStage(q('.tt-gl-soft'), { maxDpr: .75 }) : null;
if (!soft) q('.tt-gl-soft')?.remove();
else window.ticTicSoft = soft;
if (!stage) document.documentElement.classList.add('no-gl');
else window.ticTicStage = stage; // read by the layout check that keeps 3D pieces off the copy
const device = stage ? loadDevice().catch(error => { console.warn('Tic Tic device model unavailable', error); return null; }) : Promise.resolve(null);
// Two shower heads modelled and rendered in Blender (see /blender): a classic round head and a hand shower.
const showerFiles = ['site/models/shower-head.glb', 'site/models/hand-shower.glb'];
const showers = stage ? Promise.all(showerFiles.map(url => loadShower(url).catch(error => { console.warn('Shower model unavailable', url, error); return null; }))) : Promise.resolve([null, null]);
preloader([fontsReady(), device, showers]);
smoothScroll();
atmosphere();
reveals();
playWhenVisible(qa('video'));

/* If the stock film can't load (offline, or the host is blocked), a local still takes its place. */
const reelVideo = q('.tt-reel-video');
if (reelVideo) {
  const frame = reelVideo.closest('.tt-reel-frame');
  let started = false, timer = 0;
  const fallback = () => {
    if (started || frame.classList.contains('is-fallback')) return;
    frame.classList.add('is-fallback');
    reelVideo.pause();
    const caption = frame.querySelector('.tt-reel-caption');
    if (caption) caption.textContent = 'Reuse idea: a fresh start for laundry day.';
    const label = frame.querySelector('.tt-pill');
    if (label) label.textContent = 'Illustrative image';
  };
  reelVideo.addEventListener('playing', () => { started = true; clearTimeout(timer); });
  reelVideo.addEventListener('error', fallback, true);
  reelVideo.querySelector('source')?.addEventListener('error', fallback);
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && !started && !timer && !reducedMotion.matches) timer = setTimeout(fallback, 9000);
  }, { threshold: .15 }).observe(frame);
}

/* ---------- Hero ---------- */
const cue = q('.tt-scroll-cue');
addEventListener('scroll', () => cue?.classList.toggle('is-hidden', scrollY > 40), { passive: true });

// Size the headline so its longest line fills the width exactly, with whichever font loaded.
const heroTitle = q('.tt-hero-title');
function fitHeadline() {
  if (!heroTitle) return;
  heroTitle.style.fontSize = '';
  const size = parseFloat(getComputedStyle(heroTitle).fontSize);
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:nowrap;pointer-events:none';
  heroTitle.append(probe);
  const widest = Math.max(...qa('.tt-hero-title .line>span').map(line => { probe.textContent = line.textContent.trim(); return probe.getBoundingClientRect().width; }));
  probe.remove();
  if (widest > 0) heroTitle.style.fontSize = `${Math.min(size * heroTitle.clientWidth * .995 / widest, innerHeight * .22).toFixed(2)}px`;
}

const chrome = materials.chrome(), satin = materials.satin();
const palettes = {
  chrome: { '#': chrome },
  flower: { w: materials.gloss('#f7f8fc'), y: materials.gloss('#f3c234'), g: materials.gloss('#3fae6b') },
  thermo: { c: satin, w: materials.gloss('#f4f6fb'), r: materials.gloss('#ef4a3c') },
  bucket: { c: chrome, b: materials.gloss('#1d8ff0') },
  washer: { w: materials.gloss('#f6f7fb'), k: materials.gloss('#232036'), c: chrome, b: materials.glass('#5fb9ff') },
  leaf: { g: materials.gloss('#46b874') }
};

const floater = (anchor, object, options) => floaterAt(stage, anchor, object, options);
const pxPerMetre = holder => holder.scale.x / stage.unit() * stage.renderer.getPixelRatio();

if (stage) {
  const bigDrop = voxels(ART.drop, palettes.chrome, { depth: roundDepth(ART.drop, 3) });
  // Sits between the lines above and below it, inside the space line two leaves free.
  floater(q('[data-gl="hero-a"]'), bigDrop, { phase: .5, tilt: .18 }).fill = .66;
  showers.then(([head]) => {
    const anchor = q('[data-gl="hero-b"]');
    if (!head) {
      // Without the Blender model, the pixel shower stands in.
      const shower = new THREE.Group();
      const pixel = voxels(ART.shower, palettes.chrome, { depth: (x, y) => y >= 4 ? 3 : 1 });
      const rain = voxels(ART.rain, palettes.chrome, { depth: 1, size: .9 });
      rain.position.y = -8.2; pixel.position.y = 1.5;
      shower.add(pixel, rain);
      shower.userData.extent = 17;
      floater(anchor, shower, { phase: 2.1, spin: .28 });
      return;
    }
    // The classic head, angled so its face shows, with the water running.
    const water = spray(head.userData, { speed: .95, life: .2, drops: 3, jet: .4, radius: .00055, dropSize: .0011 });
    head.userData.model.add(water.object);
    water.flowing();
    const pose = new THREE.Group();
    pose.add(head);
    pose.position.y = head.userData.extent * .16;
    const holder = new THREE.Group();
    holder.add(pose);
    holder.userData.extent = head.userData.extent * 1.18;
    const actor = stage.add({
      object: holder, anchor, size: holder.userData.extent,
      update: s => {
        const t = s.reduced ? 0 : s.t;
        pose.rotation.set(-.34 + s.pointer.y * .08, -.95 + Math.sin(t * .3) * .16 + s.pointer.x * .22, Math.sin(t * .4) * .03);
        water.update(t, pxPerMetre(actor.holder));
      }
    });
    actor.name = 'hero-shower';
  });
}

/* ---------- Showcase: Collect, Switch, Track, Reuse ---------- */
const showcase = q('.tt-showcase');
const showStage = q('.tt-showcase-stage');
const scenes = qa('.tt-scene'), chapters = qa('.tt-chapter');
const COUNT = scenes.length, DWELL = .3, TRAVEL = .26;
const sceneActors = scenes.map(() => []);

// Where the out-of-focus bits sit depends on how wide each word is in the current language.
function measureWords() {
  scenes.forEach(scene => {
    const word = scene.querySelector('.tt-word');
    const size = parseFloat(getComputedStyle(word).fontSize) || 1;
    scene.style.setProperty('--wlen', (word.offsetWidth / size).toFixed(3));
  });
}

function sceneActor(index, actor, name) {
  actor.name = name;
  sceneActors[index].push(actor);
  return actor;
}

function idle(object, index, { base = 0, spin = .42, tilt = .14, bob = .015 } = {}) {
  return s => {
    const t = s.reduced ? 0 : s.t;
    object.rotation.y = base + Math.sin(t * .35 + index) * spin + s.pointer.x * .25;
    object.rotation.x = tilt + s.pointer.y * .1;
    object.position.y = Math.sin(t * .8 + index) * (object.userData.extent || 1) * bob;
  };
}

let handWater = null;
if (stage) {
  scenes.forEach((scene, i) => {
    // A pedestal for every scene, seen from above like a floating platform.
    const base = platform('#eef1f8');
    sceneActor(i, stage.add({
      object: base, anchor: scene.querySelector('.tt-scene-base'), size: 24,
      update: s => {
        base.rotation.x = .5;
        base.rotation.y = s.reduced ? .35 : .35 + Math.sin(s.t * .25 + i) * .12;
      }
    }), `scene-${i}-base`);
    // Two chrome bits, out of focus, near the ends of the word.
    if (soft) {
      const art = [[ART.steps, ART.drop], [ART.drop, ART.steps], [ART.cross, ART.drop], [ART.steps, ART.cross]][i];
      const softChrome = { '#': materials.chrome() };
      ['l', 'r'].forEach((side, j) => {
        const shape = art[j];
        const bit = voxels(shape, softChrome, { depth: shape === ART.drop ? roundDepth(ART.drop, 2) : 1 });
        const actor = soft.add({
          object: bit, anchor: scene.querySelector(`.tt-scene-bit.${side}`), size: bit.userData.extent,
          update: s => {
            const t = s.reduced ? 0 : s.t;
            bit.rotation.set(Math.sin(t * .4 + i + j) * .35 + .3, Math.sin(t * .3 + i * 2 + j) * .7 + (j ? -.5 : .5), Math.sin(t * .25 + j) * .12);
          }
        });
        sceneActors[i].push(actor);
      });
    }
  });
  const object = i => scenes[i].querySelector('.tt-scene-object');

  device.then(model => {
    const piece = model || voxels(ART.washer, palettes.washer, { depth: 3 });  // a pixel tank if the CAD parts are missing
    sceneActor(0, stage.add({ object: piece, anchor: object(0), size: piece.userData.extent, update: idle(piece, 0, { tilt: .2 }) }), 'scene-0-device');
  });

  showers.then(([, hand]) => {
    if (!hand) {
      const thermo = voxels(ART.thermo, palettes.thermo, { depth: (x, y, c) => c === 'r' && y > 12 ? 3 : 2 });
      sceneActor(1, stage.add({ object: thermo, anchor: object(1), size: thermo.userData.extent, update: idle(thermo, 1) }), 'scene-1-thermo');
      return;
    }
    // The hand shower leans across the word like a wand and sprays when its chapter arrives.
    handWater = spray(hand.userData, { speed: 1.15, life: .19, drops: 4, jet: .42, radius: .0006, dropSize: .0012 });
    hand.userData.model.add(handWater.object);
    handWater.set(shown === 1);
    const turn = new THREE.Group();
    turn.add(hand);
    const piece = new THREE.Group();
    piece.add(turn);
    piece.rotation.z = .2;
    piece.userData.extent = hand.userData.extent * .82;
    const actor = sceneActor(1, stage.add({
      object: piece, anchor: object(1), size: piece.userData.extent,
      update: s => {
        const t = s.reduced ? 0 : s.t;
        turn.rotation.y = -.72 + Math.sin(t * .4) * .22 + s.pointer.x * .25;
        turn.rotation.x = s.pointer.y * .08;
        piece.position.y = Math.sin(t * .8 + 1) * piece.userData.extent * .012;
        handWater.update(t, pxPerMetre(actor.holder));
      }
    }), 'scene-1-hand-shower');
  });

  const cards = appCards();
  sceneActor(2, stage.add({ object: cards, anchor: object(2), size: cards.userData.extent, update: idle(cards, 2, { spin: .3, tilt: .05 }) }), 'scene-2-cards');
  const flower = voxels(ART.flower, palettes.flower, { depth: (x, y, c) => c === 'g' ? 1 : c === 'y' ? 3 : 2 });
  sceneActor(3, stage.add({ object: flower, anchor: object(3), size: flower.userData.extent, update: idle(flower, 3) }), 'scene-3-flower');
  stage.start();
  soft?.start();
}

/* Scene motion for a chapter-local offset u (0 = at rest): a slow drift while it is the current
   chapter, then it speeds out through the bottom while the next one arrives from the top. */
function sceneMotion(u) {
  const a = Math.abs(u);
  if (a <= DWELL) return { y: u * .1, scale: 1 };
  const k = Math.min(1, (a - DWELL) / TRAVEL), e = k * k;
  return u > 0 ? { y: DWELL * .1 + e * 1.2, scale: 1 + e * .18 } : { y: -DWELL * .1 - e * 1.2, scale: 1 - e * .1 };
}

let shown = -1;
function updateShowcase() {
  if (!showcase) return;
  const p = sectionProgress(showcase);
  const c = -.2 + p * (COUNT - 1 + .4);
  const H = showStage.clientHeight;
  scenes.forEach((scene, i) => {
    const u = c - i;
    const live = reducedMotion.matches ? Math.abs(u) < .5 : Math.abs(u) < DWELL + TRAVEL;
    sceneActors[i].forEach(actor => { actor.enabled = live; });
    scene.classList.toggle('is-live', live);
    if (!live) return;
    if (reducedMotion.matches) { scene.style.transform = ''; return; }
    const m = sceneMotion(u);
    scene.style.transform = `translate3d(0,${(m.y * H).toFixed(1)}px,0) scale(${m.scale.toFixed(4)})`;
  });
  let current = -1;
  chapters.forEach((chapter, i) => {
    const o = reducedMotion.matches ? (Math.abs(c - i) < .5 ? 1 : 0) : clamp((DWELL - .02 - Math.abs(c - i)) / .08);
    chapter.style.opacity = o.toFixed(3);
    // The notes drift with their scene, so the pedestal never closes in on them.
    if (!reducedMotion.matches) chapter.style.transform = `translate3d(0,${(clamp(c - i, -DWELL, DWELL) * .1 * H).toFixed(1)}px,0)`;
    const on = o > .5;
    chapter.classList.toggle('is-active', o > .01);
    chapter.inert = !on;
    if (on) current = i;
  });
  // The hand shower turns on when its chapter settles, and off when it leaves.
  if (current !== shown) { shown = current; handWater?.set(current === 1); }
}

/* ---------- Scroll-driven pieces ---------- */
const reel = q('.tt-reel'), reelFrame = q('.tt-reel-frame');
const cards = qa('.tt-card');
const team = q('.tt-cards');
onFrame(() => {
  updateShowcase();
  if (reel && !reducedMotion.matches) {
    const r = reel.getBoundingClientRect();
    const k = ease((innerHeight - r.top) / (innerHeight * 1.25));
    reelFrame.style.setProperty('--reel', (.62 + .38 * k).toFixed(4));
  }
  if (team && !reducedMotion.matches && innerWidth > 900) {
    const r = team.getBoundingClientRect();
    const k = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
    cards.forEach((card, i) => card.style.setProperty('--fy', `${(k * (60 + i * 38) * (i % 2 ? -1 : 1)).toFixed(1)}px`));
  }
});

/* ---------- Word wall ---------- */
if (stage) {
  floater(q('[data-gl="wall-flower"]'), voxels(ART.flower, palettes.flower, { depth: (x, y, c) => c === 'g' ? 1 : 2 }), { phase: 1, follow: .2 });
  floater(q('[data-gl="wall-bucket"]'), voxels(ART.bucket, palettes.bucket, { depth: (x, y) => y < 3 ? 1 : 3 }), { phase: 2.5, follow: .2 });
  floater(q('[data-gl="wall-washer"]'), voxels(ART.washer, palettes.washer, { depth: (x, y, c) => c === 'b' ? 2 : 3 }), { phase: 3.6, follow: .2 });
  // Chrome debris drifts in the outer margins only, clear of the words. Phones skip it.
  const wall = q('.tt-wall');
  const spots = innerWidth > 900 ? [[3.5, 10, 3.4], [96.5, 18, 3], [4, 44, 2.6], [96, 52, 3.6], [3, 78, 3], [97, 86, 2.6]] : [];
  spots.forEach(([x, y, size], i) => {
    const a = document.createElement('div');
    a.className = 'gl-anchor';
    a.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:${size}vw;height:${size}vw;translate:-50% -50%`;
    wall.append(a);
    const art = i % 3 === 2 ? ART.leaf : ART.drop;
    const obj = voxels(art, i % 3 === 2 ? palettes.leaf : palettes.chrome, { depth: art === ART.drop ? roundDepth(ART.drop, 2) : 1 });
    floater(a, obj, { phase: i * 1.7, spin: .45, tilt: .5, follow: .4, scroll: 2.4 });
  });
}

/* Fit the type now, again when the web font arrives, and whenever the size or language changes. */
function fitType() { fitHeadline(); measureWords(); }
fitType();
fontsReady().then(fitType);
addEventListener('resize', fitType, { passive: true });
addEventListener('tic-language-change', () => requestAnimationFrame(fitType));

/* ---------- Calculator ---------- */
const form = q('#estimate-form'), litres = q('#litres-input'), out = q('#annual-water');
const formula = q('#impact-formula'), announce = q('#estimate-announcement');
const fmt = new Intl.NumberFormat('en-GB');
function estimate(say = false) {
  const l = clamp(parseFloat(litres.value) || 0, 0, 15);
  const s = Number(form.elements.showers.value || 0);
  const total = annualReuse(l, s);
  out.value = fmt.format(total);
  formula.textContent = `${l} L × ${s} showers × 365 days`;
  if (say) announce.textContent = `Illustrative yearly reuse: ${fmt.format(total)} litres.`;
}
form.addEventListener('input', () => estimate());
form.addEventListener('change', () => estimate(true));
form.addEventListener('submit', e => e.preventDefault());
litres.addEventListener('blur', () => { const l = clamp(parseFloat(litres.value) || 1, 1, 15); litres.value = String(Math.round(l * 2) / 2); estimate(); });
estimate();
