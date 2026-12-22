import { createStage, voxels, ART, materials, roundDepth, floater, THREE } from './gl.js?v=studio-12';
import { preloader, smoothScroll, reveals, atmosphere, dialogs, fontsReady } from './site.js?v=studio-12';

/* Our team, Pricing and App demo share this script. */
const page = document.body.dataset.page;
const stage = createStage(document.querySelector('.tt-gl'));
if (stage) window.ticTicStage = stage; // read by the layout check that keeps 3D pieces off the copy
preloader([fontsReady()], { minimum: 650 });
smoothScroll();
reveals();
atmosphere();
dialogs();

if (stage) {
  const chrome = { '#': materials.chrome() };
  const make = {
    drop: () => voxels(ART.drop, chrome, { depth: roundDepth(ART.drop, 3) }),
    'drop-small': () => voxels(ART.drop, chrome, { depth: roundDepth(ART.drop, 2) }),
    shower: () => {
      const group = new THREE.Group();
      const head = voxels(ART.shower, chrome, { depth: (x, y) => y >= 4 ? 3 : 1 });
      const rain = voxels(ART.rain, chrome, { depth: 1, size: .9 });
      rain.position.y = -8.2; head.position.y = 1.5;
      group.add(head, rain);
      group.userData.extent = 17;
      return group;
    }
  };
  document.querySelectorAll('[data-gl]').forEach((anchor, i) => {
    const build = make[anchor.dataset.gl];
    if (!build) return;
    const actor = floater(stage, anchor, build(), { phase: i * 1.9 + .4, spin: .35 + (i % 3) * .07 });
    // Leave room inside each slot for the tilt and float, so pieces never reach the copy around them.
    actor.fill = .8;
  });
  stage.start();
}

/* Pricing: the spec labels repeat inside each cell on narrow screens. */
if (page === 'pricing') {
  const heads = [...document.querySelectorAll('.tt-table thead th')].map(th => th.textContent.trim());
  document.querySelectorAll('.tt-table tbody tr').forEach(tr => tr.querySelectorAll('td').forEach((td, i) => td.dataset.label = heads[i] || ''));
}

/* App demo: scale the phone frame only. The iframe keeps its 359 px layout. */
if (page === 'demo') {
  const fit = () => {
    const scale = Math.min(1, (innerWidth - 48) / 375, (innerHeight - 110) / 780);
    document.documentElement.style.setProperty('--phone', Math.max(.6, scale).toFixed(3));
  };
  fit();
  addEventListener('resize', fit, { passive: true });
}
