import * as THREE from 'three';
import { STLLoader } from 'three/addons/STLLoader.js';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';

/* One fixed, transparent WebGL canvas for a page. Each 3D "actor" follows an
   invisible DOM anchor, so layout, sticky sections and scrolling stay in CSS
   while the objects render above the type. */

const tmp = new THREE.Vector3();

function environment(renderer) {
  // A soft studio sphere in the page's own colours. Chrome then reflects
  // periwinkle paper, white softboxes and a rose glow instead of a grey room.
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color('#ffffff') }, mid: { value: new THREE.Color('#9aa5c4') }, low: { value: new THREE.Color('#1b1f2c') } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 mid; uniform vec3 low; varying vec3 p; void main(){ float h = p.y; vec3 c = h > 0. ? mix(mid, top, smoothstep(0., .85, h)) : mix(mid, low, smoothstep(0., .9, -h)); gl_FragColor = vec4(c, 1.); }'
  }));
  scene.add(sky);
  const box = (w, h, x, y, z, color, intensity) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  box(26, 8, 0, 30, 12, '#ffffff', 3.4);
  box(9, 30, -32, 4, 10, '#ffffff', 2.4);
  box(8, 24, 30, 2, -8, '#f6c9da', 1.8);
  box(46, 26, 0, 4, 36, '#f4f6ff', 1.35);
  box(46, 6, 0, -13, 34, '#e7c9d8', 1.2);
  box(6, 6, 18, 20, 26, '#ffffff', 4.5);
  box(4, 34, 14, 0, 34, '#30364c', 1);
  box(4, 34, -16, 0, 32, '#30364c', 1);
  box(40, 3, 0, 12, 30, '#3a4058', 1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(scene, 0.035).texture;
  pmrem.dispose();
  return texture;
}

export function createStage(canvas, { maxDpr = 1.8 } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (error) {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 6, 8);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x8f99b8, .55));
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 200);
  const distance = 20;
  camera.position.set(0, 0, distance);
  const actors = [];
  let width = 1, height = 1, unit = 1, running = false, last = performance.now();
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  function resize() {
    width = innerWidth; height = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, width < 800 ? Math.min(1.6, maxDpr) : maxDpr));
    renderer.setSize(width, height, false);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    // World units per CSS pixel on the z = 0 plane.
    unit = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / height;
  }
  resize();
  addEventListener('resize', resize, { passive: true });
  addEventListener('pointermove', e => { pointer.tx = e.clientX / width * 2 - 1; pointer.ty = e.clientY / height * 2 - 1; }, { passive: true });

  function add(actor) {
    // actor: { object, anchor, size (world size that should fill the anchor), update?(state) }
    const holder = new THREE.Group();
    holder.add(actor.object);
    holder.visible = false;
    scene.add(holder);
    actor.holder = holder;
    actor.fill ??= 1;
    actors.push(actor);
    return actor;
  }

  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
    let any = false;
    for (const actor of actors) {
      const r = actor.anchor.getBoundingClientRect();
      const margin = Math.max(r.width, r.height) * .6;
      const seen = actor.enabled !== false && r.bottom > -margin && r.top < height + margin && r.right > -margin && r.left < width + margin && r.width > 0;
      actor.holder.visible = seen;
      if (!seen) continue;
      any = true;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      actor.holder.position.set((cx - width / 2) * unit, -(cy - height / 2) * unit, 0);
      const s = Math.min(r.width, r.height) * unit / actor.size * actor.fill;
      actor.holder.scale.setScalar(s);
      actor.update?.({ t: now / 1000, dt, rect: r, pointer, viewport: { width, height }, reduced: reduced.matches });
    }
    if (any) renderer.render(scene, camera);
    else renderer.clear();
  }
  /** Screen rectangles of every visible 3D piece, for layout checks. */
  function boxes() {
    const box = new THREE.Box3(), v = new THREE.Vector3();
    return actors.filter(a => a.holder.visible).map(a => {
      box.setFromObject(a.holder);
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        v.set(x, y, z).project(camera);
        const sx = (v.x + 1) / 2 * width, sy = (1 - v.y) / 2 * height;
        left = Math.min(left, sx); right = Math.max(right, sx); top = Math.min(top, sy); bottom = Math.max(bottom, sy);
      }
      return { name: a.name || a.anchor.dataset.gl || a.anchor.className, left, top, right, bottom };
    });
  }
  return {
    THREE, renderer, scene, camera, add, actors, pointer, boxes,
    start() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } },
    stop() { running = false; },
    unit: () => unit
  };
}

/* ---------- Materials ---------- */
export const materials = {
  chrome: () => new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: .07 }),
  satin: () => new THREE.MeshStandardMaterial({ color: '#eef1f7', metalness: .9, roughness: .22 }),
  gloss: color => new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: .34, clearcoat: 1, clearcoatRoughness: .14, envMapIntensity: .7 }),
  matte: color => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: .62 }),
  glass: color => new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: .06, transparent: true, opacity: .32, clearcoat: 1, depthWrite: false })
};

/* ---------- Pixel art to voxels ---------- */
/** rows: pixel art, top row first. palette: char -> material. depth: number or
 *  (x, y, char) => voxel depth; the solid is mirrored around z = 0.
 *  Only exposed faces are emitted, so neighbouring pixels read as one surface. */
export function voxels(rows, palette, { depth = 2, size = 1 } = {}) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const depthAt = typeof depth === 'function' ? depth : () => depth;
  const cells = new Map();
  const keyOf = (x, y, z) => `${x},${y},${z}`;
  let maxD = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = rows[y][x];
    if (!c || c === '.' || c === ' ' || !palette[c]) continue;
    const d = Math.max(1, Math.round(depthAt(x, y, c)));
    maxD = Math.max(maxD, d);
    // Depth d spans z = -d .. d-1, so 2d cells, centred.
    for (let z = -d; z < d; z++) cells.set(keyOf(x, h - 1 - y, z), c);
  }
  const groups = {};
  const faces = [
    [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
    [[-1, 0, 0], [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
    [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
    [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
    [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]
  ];
  for (const [k, c] of cells) {
    const [x, y, z] = k.split(',').map(Number);
    const g = groups[c] ??= { p: [], n: [] };
    for (const [n, quad] of faces) {
      if (cells.has(keyOf(x + n[0], y + n[1], z + n[2]))) continue;
      const v = quad.map(q => [(x + q[0] - w / 2) * size, (y + q[1] - h / 2) * size, (z + q[2]) * size]);
      for (const i of [0, 1, 2, 0, 2, 3]) { g.p.push(...v[i]); g.n.push(...n); }
    }
  }
  const object = new THREE.Group();
  for (const [c, g] of Object.entries(groups)) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3));
    object.add(new THREE.Mesh(geometry, palette[c]));
  }
  object.userData.extent = Math.max(w, h, maxD * 2) * size;
  return object;
}

/* Pixel art library. One character per pixel; '.' is empty. */
export const ART = {
  drop: [
    '....##....',
    '....##....',
    '...####...',
    '...####...',
    '..######..',
    '..######..',
    '.########.',
    '.########.',
    '##########',
    '##########',
    '##########',
    '.########.',
    '..######..'
  ],
  shower: [
    '..........#####',
    '.........##....',
    '.........#.....',
    '........##.....',
    '....#######....',
    '..###########..',
    '.#############.',
    '.#############.',
    '..#.#.#.#.#.#..'
  ],
  rain: [
    '..#.....#....#.',
    '...............',
    '.......#.......',
    '.#..........#..',
    '....#..........',
    '..........#....',
    '.#.............'
  ],
  thermo: [
    '...ccc...',
    '..cwwwc..',
    '..cwwwcc.',
    '..cwwwc..',
    '..cwrwcc.',
    '..cwrwc..',
    '..cwrwcc.',
    '..cwrwc..',
    '..cwrwcc.',
    '..cwrwc..',
    '..cwrwcc.',
    '..cwrwc..',
    '..cwrwc..',
    '.cwrrrwc.',
    'cwrrrrrwc',
    'crrrrrrrc',
    'crrrrrrrc',
    'cwrrrrrwc',
    '.ccrrrcc.',
    '...ccc...'
  ],
  flower: [
    '....www....',
    '..wwwwwww..',
    '.wwwwywwww.',
    'wwwwyyywwww',
    'wwwyyyyywww',
    'wwwwyyywwww',
    '.wwwwywwww.',
    '..wwwwwww..',
    '....wgw....',
    '.....g.....',
    '..gg.g..gg.',
    '.gggggggggg',
    '..gg.g.ggg.',
    '.....g.....',
    '.....g.....',
    '.....g.....'
  ],
  bucket: [
    '....cccccc....',
    '...c......c...',
    '..c........c..',
    '.cccccccccccc.',
    '.cbbbbbbbbbbc.',
    '.cccccccccccc.',
    '..cccccccccc..',
    '..cccccccccc..',
    '..cccccccccc..',
    '...cccccccc...',
    '...cccccccc...'
  ],
  washer: [
    'wwwwwwwwwwwww',
    'wkkkwwwwwcwcw',
    'wwwwwwwwwwwww',
    'wwwwccccccwww',
    'wwwccbbbbccww',
    'wwccbbbbbbccw',
    'wwcbbbbbbbbcw',
    'wwcbbbbbbbbcw',
    'wwccbbbbbbccw',
    'wwwccbbbbccww',
    'wwwwccccccwww',
    'wwwwwwwwwwwww',
    '.ww.......ww.'
  ],
  steps: [
    '..##..',
    '.####.',
    '######'
  ],
  cross: [
    '.##.',
    '####',
    '####',
    '.##.'
  ],
  leaf: [
    '...gg',
    '.gggg',
    'ggggg',
    'gggg.',
    'gg...'
  ],
  platform: [
    '......############......',
    '...################.....',
    '..####################..',
    '########################',
    '.######################.',
    '..####################..',
    '....################....',
    '.......##########.......'
  ]
};

/** Rounded silhouettes: deepest at the middle, one voxel at the rim. */
export const roundDepth = (rows, max = 3) => (x, y) => {
  const cells = [...rows[y]].map((c, i) => c !== '.' ? i : -1).filter(i => i >= 0);
  const a = cells[0], b = cells[cells.length - 1];
  const half = Math.max(1, (b - a + 1) / 2), mid = (a + b) / 2;
  return 1 + Math.round((max - 1) * Math.max(0, 1 - Math.abs(x - mid) / half));
};

export function platform(color = '#eef1f8') {
  const plate = voxels(ART.platform, { '#': materials.gloss(color) }, { depth: .5, size: 1 });
  plate.rotation.x = -Math.PI / 2;
  const holder = new THREE.Group();
  holder.add(plate);
  holder.userData.extent = 24;
  return holder;
}

/* ---------- App cards (Overview / Controls / Settings) ---------- */
function rounded(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function cardFace(label, detail, ink, accent) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.fillStyle = ink;
  g.font = '600 46px Inter, Arial, sans-serif';
  g.fillText(label, 44, 452);
  g.globalAlpha = .75;
  g.font = '500 28px Inter, Arial, sans-serif';
  g.fillText(detail, 44, 400);
  g.globalAlpha = 1;
  g.fillStyle = accent;
  g.beginPath(); g.arc(78, 82, 34, 0, Math.PI * 2); g.fill();
  g.fillStyle = ink; g.globalAlpha = .9;
  g.beginPath(); g.moveTo(78, 58); g.bezierCurveTo(66, 78, 60, 88, 60, 96); g.arc(78, 96, 18, Math.PI, 0, true); g.bezierCurveTo(96, 88, 90, 78, 78, 58); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function appCards() {
  const group = new THREE.Group();
  const specs = [
    ['Settings', 'Water price · People', '#f5f7fc', '#181520', '#c9d2e7'],
    ['Controls', 'Valve · Temperature', '#18b6a4', '#ffffff', 'rgba(255,255,255,.28)'],
    ['Overview', '10.00 L collected', '#0a7be0', '#ffffff', 'rgba(255,255,255,.28)']
  ];
  specs.forEach(([label, detail, color, ink, accent], i) => {
    const card = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ExtrudeGeometry(rounded(3, 3, .5), { depth: .16, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 4, curveSegments: 14 }), materials.gloss(color));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: cardFace(label, detail, ink, accent), transparent: true, toneMapped: false }));
    face.position.z = .22;
    card.add(body, face);
    card.rotation.x = -1.02;
    card.position.set(0, -1.1 + i * 1.05, i * .08);
    card.userData.base = card.position.y;
    group.add(card);
  });
  group.userData.extent = 4.9;
  return group;
}

/* ---------- Tic Tic device from the CAD parts ---------- */
const SCREEN = { center: [164.048, 249.1005, 207.5605], normal: [0, .429934, -.90286], right: [-1, 0, 0], up: [0, .90286, .429934], w: 57.6, h: 43.2 };
function engraving(geometry) {
  // Same rule as the 3D explorer: shade the recessed lettering and grooves.
  const p = geometry.getAttribute('position');
  const colours = new Float32Array(p.count * 3).fill(1);
  const ink = new THREE.Color('#656774'), groove = new THREE.Color('#c7c9d6');
  for (let i = 0; i < p.count; i += 3) {
    let lettering = true, recessed = false, face = true;
    for (let j = i; j < i + 3; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j);
      const up = y * SCREEN.up[1] + z * SCREEN.up[2], out = y * SCREEN.normal[1] + z * SCREEN.normal[2];
      face &&= x > 24 && x < 296 && up > 236 && up < 388 && (Math.abs(out + 82.4) < .02 || Math.abs(out + 85.4) < .02);
      recessed ||= out < -85;
      lettering &&= x > 142 && x < 183 && up > 348 && up < 359;
    }
    if (!face || !recessed) continue;
    const c = lettering ? ink : groove;
    for (let j = i; j < i + 3; j++) colours.set([c.r, c.g, c.b], j * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}
function screenTexture(litres) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 480); grad.addColorStop(0, '#0d2340'); grad.addColorStop(1, '#06121f');
  g.fillStyle = grad; g.fillRect(0, 0, 640, 480);
  g.fillStyle = '#7fd0ff'; g.font = '600 34px Inter, Arial, sans-serif'; g.fillText('COLLECTING', 48, 82);
  g.fillStyle = '#ffffff'; g.font = '600 170px Inter, Arial, sans-serif'; g.fillText(litres, 44, 300);
  g.font = '500 60px Inter, Arial, sans-serif'; g.fillText('L', 470, 300);
  g.fillStyle = 'rgba(127,208,255,.25)'; g.fillRect(48, 360, 544, 22);
  g.fillStyle = '#2fa8ff'; g.fillRect(48, 360, 544 * .7, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export async function loadDevice(base = 'product/models/assembly-2026-11/') {
  const loader = new STLLoader();
  const get = id => fetch(base + id + '.stl').then(r => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then(b => loader.parse(b));
  const [shell, cover, tank, side, top] = await Promise.all(['part-33', 'part-34', 'part-32', 'part-27', 'part-28'].map(get));
  const device = new THREE.Group();
  const body = new THREE.MeshPhysicalMaterial({ color: '#f8fafb', roughness: .42, metalness: .05, clearcoat: .6, clearcoatRoughness: .3, vertexColors: true });
  engraving(shell);
  shell.computeVertexNormals();
  device.add(new THREE.Mesh(shell, body));
  device.add(new THREE.Mesh(cover, new THREE.MeshPhysicalMaterial({ color: '#f3f5f9', roughness: .45, clearcoat: .5 })));
  const brass = new THREE.MeshStandardMaterial({ color: '#d9dde6', metalness: 1, roughness: .18 });
  device.add(new THREE.Mesh(side, brass), new THREE.Mesh(top, brass));
  // Glass drawer and the collected water inside it.
  const glass = new THREE.Mesh(tank, new THREE.MeshPhysicalMaterial({ color: '#d7ecff', roughness: .05, metalness: 0, transparent: true, opacity: .3, clearcoat: 1, depthWrite: false }));
  glass.renderOrder = 3;
  const water = new THREE.Mesh(new THREE.BoxGeometry(258, 1, 150), new THREE.MeshPhysicalMaterial({ color: '#1593ef', roughness: .1, metalness: .02, transparent: true, opacity: .72, clearcoat: 1, depthWrite: false }));
  water.position.set(159.9, 15, 205.9);
  water.renderOrder = 2;
  const level = v => { const h = Math.max(.5, 140 * v); water.scale.y = h; water.position.y = 15 + h / 2; };
  level(.62);
  device.add(water, glass);
  // Silver pull handle across the drawer front.
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(5, 96, 6, 16), new THREE.MeshStandardMaterial({ color: '#eef1f6', metalness: 1, roughness: .16 }));
  grip.rotation.z = Math.PI / 2; grip.position.set(159.9, 128, 117);
  device.add(grip);
  // Screen and the silver power switch on the sloping front panel.
  const v = a => new THREE.Vector3(...a);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ map: screenTexture('4.2'), toneMapped: false }));
  screen.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(SCREEN.right), v(SCREEN.up), v(SCREEN.normal)));
  screen.position.copy(v(SCREEN.center).addScaledVector(v(SCREEN.normal), .4));
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(8, 8.6, 7, 40), new THREE.MeshStandardMaterial({ color: '#eceff4', metalness: 1, roughness: .2 }));
  knob.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v(SCREEN.normal));
  knob.position.set(161.927, 211.9, 188.6);
  device.add(screen, knob);
  // Centre the CAD frame and face the front (source front is -Z) toward the camera.
  device.position.set(-159.914, -173.9265, -235);
  const posed = new THREE.Group();
  posed.add(device);
  posed.rotation.y = Math.PI;
  const holder = new THREE.Group();
  holder.add(posed);
  holder.scale.setScalar(.01);
  holder.userData.extent = 3.5;
  holder.userData.level = level;
  return holder;
}

/** A piece that floats at its anchor, turns with the pointer and drifts as it scrolls past. */
export function floater(stage, anchor, object, { phase = 0, spin = .35, tilt = .25, follow = .35, scroll = 1.2 } = {}) {
  return stage.add({
    object, anchor, size: object.userData.extent,
    update: s => {
      const t = s.reduced ? 0 : s.t;
      const away = (s.viewport.height / 2 - (s.rect.top + s.rect.height / 2)) / s.viewport.height;
      object.rotation.y = Math.sin(t * spin + phase) * .55 + s.pointer.x * follow + away * scroll;
      object.rotation.x = Math.sin(t * spin * .8 + phase * 2) * tilt + s.pointer.y * follow * .6;
      object.rotation.z = Math.sin(t * .3 + phase) * .08;
      object.position.y = Math.sin(t * .9 + phase) * object.userData.extent * .025;
    }
  });
}

/** Gentle idle motion shared by the floating pieces. */
export function bob(object, t, { amount = .12, speed = .7, phase = 0, spin = .25, tilt = .18 } = {}) {
  object.position.y = Math.sin(t * speed + phase) * amount;
  object.rotation.y = Math.sin(t * spin + phase) * .6 + phase;
  object.rotation.x = Math.sin(t * speed * .6 + phase) * tilt;
}
/* ---------- Shower heads modelled in Blender (see /blender) ---------- */
let gltfLoader;
/** Loads a shower head GLB, centres it and reads the nozzle positions the
 *  Blender script stored in the file (glTF extras: metres, Y up). */
export async function loadShower(url) {
  gltfLoader ??= new GLTFLoader();
  const gltf = await gltfLoader.loadAsync(url);
  const model = gltf.scene;
  let meta = null;
  model.traverse(o => { if (!meta && o.userData && o.userData.nozzles) meta = o.userData; });
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  model.position.sub(box.getCenter(new THREE.Vector3()));
  const holder = new THREE.Group();
  holder.add(model);
  holder.userData = { extent: Math.max(size.x, size.y, size.z), model, nozzles: meta?.nozzles || [], spray: meta?.spray || [0, -1, 0] };
  return holder;
}

const SPRAY_VERT = `
uniform float uTime, uLife, uSize, uStart, uStop;
uniform vec3 uGravity;
attribute vec3 aOrigin, aVelocity;
attribute float aPhase;
varying float vAlpha;
void main() {
  float k = fract(uTime / uLife + aPhase);
  float age = k * uLife;
  float born = uTime - age;
  vec3 p = aOrigin + aVelocity * age + .5 * uGravity * age * age;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  vAlpha = step(uStart, born) * step(born, uStop) * smoothstep(0., .1, k) * (1. - smoothstep(.68, 1., k));
  gl_PointSize = uSize * (.65 + .7 * fract(aPhase * 13.7));
}`;
const SPRAY_FRAG = `
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord * 2. - 1.;
  float r = dot(c, c);
  if (r > 1. || vAlpha < .01) discard;
  // A drop: clear core, a darker refracting rim and one highlight.
  vec3 col = mix(vec3(.96, .985, 1.), vec3(.38, .48, .64), smoothstep(.3, 1., r));
  col = mix(col, vec3(1.), smoothstep(.16, 0., length(c - vec2(-.3, -.3))));
  gl_FragColor = vec4(col, vAlpha * .92 * (1. - smoothstep(.8, 1., r)));
}`;
const JET_VERT = `
attribute float aV, aSeed;
varying float vV, vSeed;
varying vec3 vN, vView;
void main() {
  vV = aV; vSeed = aSeed;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vN = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const JET_FRAG = `
uniform float uTime, uStart, uStop, uJet;
varying float vV, vSeed;
varying vec3 vN, vView;
void main() {
  float born = uTime - vV * uJet;
  float alive = step(uStart, born) * step(born, uStop);
  float f = 1. - abs(dot(normalize(vN), normalize(vView)));
  float flow = .8 + .2 * sin(vV * 18. - uTime * 30. + vSeed * 6.283);
  float a = alive * (.24 + .66 * f * f) * flow * (1. - smoothstep(.6, 1., vV));
  if (a < .01) discard;
  gl_FragColor = vec4(mix(vec3(.78, .86, .97), vec3(1.), f), a);
}`;

/** Water leaving every nozzle: a short thread, then drops that fall under
 *  gravity. Turning it on starts the water at the nozzles; turning it off
 *  lets the last drops fall away. Units are the model's (metres). */
export function spray(meta, { speed = 1.2, life = .18, drops = 3, jet = .42, radius = .0006, dropSize = .0013, spread = .05 } = {}) {
  const nz = meta.nozzles || [];
  const dir = new THREE.Vector3().fromArray(meta.spray || [0, -1, 0]).normalize();
  const count = Math.floor(nz.length / 3);
  const g = new THREE.Vector3(0, -9.81, 0);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const group = new THREE.Group();
  const box = new THREE.Box3();
  const o = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Vector3(), jitter = new THREE.Vector3();

  // Drops
  const n = count * drops;
  const origin = new Float32Array(n * 3), velocity = new Float32Array(n * 3), phase = new Float32Array(n), ends = new Float32Array(n * 3);
  for (let i = 0; i < count; i++) {
    o.fromArray(nz, i * 3);
    for (let j = 0; j < drops; j++) {
      const k = i * drops + j;
      jitter.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(spread * 2);
      v.copy(dir).add(jitter).normalize().multiplyScalar(speed * (.88 + rnd() * .24));
      o.toArray(origin, k * 3); v.toArray(velocity, k * 3);
      phase[k] = (j + rnd() * .8) / drops;
      e.copy(o).addScaledVector(v, life).addScaledVector(g, .5 * life * life);
      e.toArray(ends, k * 3);
      box.expandByPoint(o); box.expandByPoint(e);
    }
  }
  const dropGeometry = new THREE.BufferGeometry();
  dropGeometry.setAttribute('position', new THREE.BufferAttribute(ends, 3));
  dropGeometry.setAttribute('aOrigin', new THREE.BufferAttribute(origin, 3));
  dropGeometry.setAttribute('aVelocity', new THREE.BufferAttribute(velocity, 3));
  dropGeometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  dropGeometry.boundingBox = box.clone();
  dropGeometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const dropUniforms = { uTime: { value: 0 }, uLife: { value: life }, uSize: { value: 4 }, uStart: { value: -1e6 }, uStop: { value: -1e6 }, uGravity: { value: g } };
  const dropsMesh = new THREE.Points(dropGeometry, new THREE.ShaderMaterial({ uniforms: dropUniforms, vertexShader: SPRAY_VERT, fragmentShader: SPRAY_FRAG, transparent: true, depthWrite: false }));
  dropsMesh.renderOrder = 5;

  // Threads: the first stretch of each path, before the water breaks into drops.
  const sides = 5, segs = 8, T = life * jet;
  const pos = [], nor = [], av = [], as = [], index = [];
  const p = new THREE.Vector3(), tan = new THREE.Vector3(), nrm = new THREE.Vector3(), bin = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    o.fromArray(nz, i * 3);
    v.copy(dir).multiplyScalar(speed);
    const base = pos.length / 3, s0 = rnd();
    let first = true;
    for (let s = 0; s <= segs; s++) {
      const t = T * s / segs;
      p.copy(o).addScaledVector(v, t).addScaledVector(g, .5 * t * t);
      tan.copy(v).addScaledVector(g, t).normalize();
      if (first) { nrm.set(0, 1, 0); if (Math.abs(tan.y) > .9) nrm.set(1, 0, 0); first = false; }
      nrm.addScaledVector(tan, -nrm.dot(tan)).normalize();
      bin.crossVectors(tan, nrm);
      const r = radius * (1 - .35 * s / segs);
      for (let a = 0; a < sides; a++) {
        const ang = a / sides * Math.PI * 2;
        d.copy(nrm).multiplyScalar(Math.cos(ang)).addScaledVector(bin, Math.sin(ang));
        pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r);
        nor.push(d.x, d.y, d.z); av.push(s / segs); as.push(s0);
      }
      box.expandByPoint(p);
    }
    for (let s = 0; s < segs; s++) for (let a = 0; a < sides; a++) {
      const i0 = base + s * sides + a, i1 = base + s * sides + (a + 1) % sides;
      index.push(i0, i0 + sides, i1, i1, i0 + sides, i1 + sides);
    }
  }
  const jetGeometry = new THREE.BufferGeometry();
  jetGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  jetGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  jetGeometry.setAttribute('aV', new THREE.Float32BufferAttribute(av, 1));
  jetGeometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(as, 1));
  jetGeometry.setIndex(index);
  const jetUniforms = { uTime: { value: 0 }, uStart: { value: -1e6 }, uStop: { value: -1e6 }, uJet: { value: T } };
  const jets = new THREE.Mesh(jetGeometry, new THREE.ShaderMaterial({ uniforms: jetUniforms, vertexShader: JET_VERT, fragmentShader: JET_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  jets.renderOrder = 4;
  group.add(jets, dropsMesh);
  group.userData.box = box;

  let on = false, now = 0;
  return {
    object: group,
    /** t: seconds; pxPerMetre: on-screen pixels per model metre (device pixels). */
    update(t, pxPerMetre) {
      now = t;
      dropUniforms.uTime.value = jetUniforms.uTime.value = t;
      dropUniforms.uSize.value = Math.max(1.5, dropSize * 2 * pxPerMetre);
    },
    set(next) {
      if (next === on) return;
      on = next;
      if (on) { dropUniforms.uStart.value = jetUniforms.uStart.value = now; dropUniforms.uStop.value = jetUniforms.uStop.value = 1e9; }
      else { dropUniforms.uStop.value = jetUniforms.uStop.value = now; }
    },
    /** Water already running when the page opens. */
    flowing() { on = true; dropUniforms.uStart.value = jetUniforms.uStart.value = -1e6; dropUniforms.uStop.value = jetUniforms.uStop.value = 1e9; }
  };
}

export { THREE };
