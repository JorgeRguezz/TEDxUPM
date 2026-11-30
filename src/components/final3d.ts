// Escenas 3D de la web final. Se carga solo en el navegador (import dinámico), nunca en el prerender.
// Reglas comunes (decisión del equipo): negro y grises con el rojo solo en la X; un único movimiento de cámara
// (deriva lenta de izquierda a derecha ligada al scroll); nada se mueve solo: si no haces scroll, todo queda quieto.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import artwork from '../assets/wordmark.json';
import { buildMachine } from './hall3d';

export type Explorable = 'hall' | 'aud';

const RED = 0xeb0028;
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => matchMedia('(max-width: 720px)').matches;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const ease = (t: number) => t * t * (3 - 2 * t);
const range = (p: number, a: number, b: number) => ease(clamp01((p - a) / (b - a)));

const mat = (color: number, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
function box(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
  return o;
}
// La X de la identidad: mismos vértices que el SVG de la coming soon.
const X_PTS: [number, number][] = [[4, 4], [32, 4], [50, 34], [68, 4], [96, 4], [66, 50], [96, 96], [68, 96], [50, 66], [32, 96], [4, 96], [34, 50]];
function shapeOf(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(...xy(x, y)) : s.moveTo(...xy(x, y))));
  return s;
}
const xy = (x: number, y: number): [number, number] => [(x - 50) / 100, (50 - y) / 100];

function renderer(canvas: HTMLCanvasElement) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !small() });
  r.setPixelRatio(Math.min(devicePixelRatio, small() ? 1.25 : 1.75));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = !small();
  return r;
}
// Un solo lenguaje de cámara para todos los renders.
function drift(cam: THREE.PerspectiveCamera, target: THREE.Vector3, r: number, h: number, p: number, a0 = -.3, a1 = .3) {
  const a = a0 + (a1 - a0) * ease(p);
  cam.position.set(target.x + Math.sin(a) * r, h, target.z + Math.cos(a) * r); cam.lookAt(target);
}
function fit(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, canvas: HTMLCanvasElement, fov: number) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  r.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? fov * 1.3 : fov; cam.updateProjectionMatrix();
}

/* ── Sala de la Máquina con la X que se convierte en la máquina (escultura fija: no se anima) ── */
type Hall = { scene: THREE.Scene; morph: (p: number) => void; bounds: Bounds; start: [THREE.Vector3, THREE.Vector3] };
type Bounds = { x: number; z: number; zMin?: number; block?: [number, number] };

function makeHall(): Hall {
  const W = 20, L = 26, G = 3.2, FLOOR1 = 5.5, TOP = 10.5;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0); scene.fog = new THREE.Fog(0, 16, 46);
  const stone = mat(0x6d6b67), dark = mat(0x1a1a1a), wall = mat(0x2a2a2a);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, L), mat(0x3a3936, { roughness: .28, metalness: .1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  scene.add(box(W, TOP, .3, wall, 0, TOP / 2, -L / 2), box(.3, TOP, L, wall, -W / 2, TOP / 2, 0), box(.3, TOP, L, wall, W / 2, TOP / 2, 0), box(W, TOP - 4, .3, wall, 0, 4 + (TOP - 4) / 2, L / 2));
  const iw = W - 2 * G, il = L - 2 * G;
  for (const s of [-1, 1]) scene.add(box(G, .35, L, stone, s * (W / 2 - G / 2), FLOOR1, 0), box(.08, 1, il, dark, s * iw / 2, FLOOR1 + .65, 0), box(W, .35, G, stone, 0, FLOOR1, s * (L / 2 - G / 2)), box(iw, 1, .08, dark, 0, FLOOR1 + .65, s * il / 2));
  for (let i = 0; i <= 4; i++) for (const s of [-1, 1]) { const z = -il / 2 + (il / 4) * i; scene.add(box(.55, FLOOR1, .55, stone, s * iw / 2, FLOOR1 / 2, z), box(.45, TOP - FLOOR1, .45, stone, s * iw / 2, FLOOR1 + (TOP - FLOOR1) / 2, z)); }
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(iw / 2, iw / 2, il, 32, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: 0xdedede, emissive: 0x9a9a9a, emissiveIntensity: .5, side: THREE.DoubleSide, roughness: 1 }));
  vault.rotation.x = Math.PI / 2; vault.position.y = TOP; scene.add(vault);
  for (let i = 0; i <= 10; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(iw / 2 - .02, .06, 6, 32, Math.PI), dark); rib.position.set(0, TOP, -il / 2 + (il / 10) * i); scene.add(rib); }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, .45));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(3, 18, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 14, bottom: -14 }); scene.add(sun);
  const glow = new THREE.PointLight(RED, 9, 9, 2); glow.position.set(0, .5, 2.4); scene.add(glow);

  // La máquina (de hall3d.ts) con la bancada negra; la bancada es común a la X y a la máquina y nunca cambia.
  const { group: M } = buildMachine(0x141414);
  M.scale.setScalar(.7); M.position.x = -.7; scene.add(M); M.updateMatrixWorld(true);
  const base = M.children.slice(0, 3), body = M.children.slice(3);
  const bodyMeshes: THREE.Mesh[] = []; body.forEach(o => o.traverse(m => { if (m instanceof THREE.Mesh) bodyMeshes.push(m); }));
  
  // La X de pie sobre la bancada, en sus 5 piezas (4 brazos y el rombo central).
  const BASE_TOP = .8 * .7, XS = 4.2;
  const xMat = new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: .18, roughness: .45, metalness: .35 });
  const X = new THREE.Group(); X.position.set(0, BASE_TOP + .46 * XS, 0); X.scale.setScalar(XS); scene.add(X);
  const extrude = (pts: [number, number][]) => { const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: .12, bevelEnabled: false }); g.translate(0, 0, -.06); return g; };
  const PIECES: [number, number][][] = [[[4, 4], [32, 4], [50, 34], [34, 50]], [[68, 4], [96, 4], [66, 50], [50, 34]], [[66, 50], [96, 96], [68, 96], [50, 66]], [[34, 50], [50, 66], [32, 96], [4, 96]], [[50, 34], [66, 50], [50, 66], [34, 50]]];
  const pieces = PIECES.map(pts => {
    const g = extrude(pts), c = new THREE.Vector3(); g.computeBoundingBox(); g.boundingBox!.getCenter(c); g.translate(-c.x, -c.y, 0);
    const m = new THREE.Mesh(g, xMat); m.position.copy(c); m.userData.home = c.clone(); m.castShadow = true; X.add(m); return m;
  });

  // Despiece continuo: un solo movimiento, sin fases ni saltos. Cada pieza de la máquina sale del brazo de la X
  // que le corresponde y viaja en línea recta hasta su sitio mientras crece; el brazo mengua a la vez, al ritmo de
  // las piezas que le quedan. Tramos cortos y casi en fila (pocas piezas en vuelo a la vez), con curva suave.
  X.updateMatrixWorld(true);
  const armAt = pieces.map(m => M.worldToLocal(X.localToWorld((m.userData.home as THREE.Vector3).clone())));
  const mc = new THREE.Vector3(); new THREE.Box3().setFromObject(M).getCenter(mc); M.worldToLocal(mc);
  const smooth = (t: number) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // entrada y salida suaves
  const parts = body.map(o => {
    const pos = o.position.clone(), dx = pos.x - mc.x, dy = pos.y - mc.y;
    const arm = Math.abs(dx) < 1.2 && Math.abs(dy) < 1 ? 4 : dy >= 0 ? (dx < 0 ? 0 : 1) : (dx < 0 ? 3 : 2);
    return { o, pos, scl: o.scale.clone(), arm, from: armAt[arm].clone(), order: 0, t: 0 };
  });
  parts.sort((a, b) => a.pos.y - b.pos.y).forEach((pt, i, all) => { pt.order = i / all.length; });
  const byArm = [0, 1, 2, 3, 4].map(a => parts.filter(pt => pt.arm === a));
  const morph = (p: number) => {
    base.forEach(o => { o.visible = true; });
    for (const pt of parts) {
      const t = smooth(clamp01((p - .02 - pt.order * .72) / .26)); pt.t = t; pt.o.visible = t > .001;
      pt.o.position.lerpVectors(pt.from, pt.pos, t);
      pt.o.scale.copy(pt.scl).multiplyScalar(Math.max(.001, .25 + .75 * t));
    }
    pieces.forEach((m, i) => {
      const left = byArm[i].length ? 1 - byArm[i].reduce((a, pt) => a + pt.t, 0) / byArm[i].length : 1 - smooth(clamp01(p / .7));
      m.visible = left > .01; m.position.copy(m.userData.home as THREE.Vector3); m.scale.setScalar(Math.max(.001, left));
    });
  };
  return { scene, morph, bounds: { x: W / 2 - 1, z: L / 2 - 1, block: [5.2, 2.6] }, start: [new THREE.Vector3(0, 1.7, 11), new THREE.Vector3(0, 2.4, 0)] };
}

/* ── Salón de actos de la ETSII, según fotos: paredes de lamas de madera clara, gradas en abanico con butacas granate
   y brazos de madera, suelo claro, escenario bajo de madera con postes dorados y cordón rojo, mesa presidencial, atril,
   banderas, pantalla grande, techo blanco con bandas de luz curvas y cabina al fondo. Medidas: estimadas.
   Montaje TEDx encima: alfombra roja redonda y las letras TEDx de escenario. ── */
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d')!;
  g.fillStyle = '#4c4c4c'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) { g.fillStyle = `rgba(${y % 64 ? '255,255,255' : '0,0,0'},.06)`; g.fillRect(0, y, 512, 32); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y, 512, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function makeAud(name: [string, string]) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020202); scene.fog = new THREE.Fog(0x020202, 20, 44);
  const W = 24, D = 26, H = 10, sz = -D / 2 + 4.2; // sz: centro del escenario
  const woodTex = woodTexture();
  const wallTex = (rx: number, ry: number) => { const t = woodTex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; };
  const wall = (w: number, h: number) => new THREE.MeshStandardMaterial({ map: wallTex(w / 4, h / 4), roughness: .7 });
  const floorM = mat(0x3a3a3a, { roughness: .35 }), stageM = new THREE.MeshStandardMaterial({ map: wallTex(4, 2), color: 0x808080, roughness: .45 });
  // Sin color (como la sala de la máquina y la ETSII): grises; el rojo solo en las letras TEDx y la alfombra.
  const seatM = mat(0x333333, { roughness: .9 }), armM = mat(0x555555, { roughness: .6 }), white = mat(0x555555, { roughness: .95 }), gold = mat(0x8a8a8a, { roughness: .3, metalness: .8 }), darkWood = mat(0x1e1e1e, { roughness: .5 });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorM); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  // Paredes de madera y techo blanco con bandas de luz curvas
  scene.add(box(W, H, .3, wall(W, H), 0, H / 2, -D / 2), box(.3, H, D, wall(D, H), -W / 2, H / 2, 0), box(.3, H, D, wall(D, H), W / 2, H / 2, 0), box(W, H, .3, wall(W, H), 0, H / 2, D / 2));
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), white); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; scene.add(ceil);
  const lightM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .35 });
  for (let i = 0; i < 6; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(10 + i * 2.2, .08, 6, 48, 1.2), lightM); band.rotation.x = Math.PI / 2; band.rotation.z = Math.PI / 2 - .6; band.position.set(0, H - .15, sz); scene.add(band); }
  // Cabina de control al fondo, en alto
  scene.add(box(10, 2.2, .2, mat(0x101010, { roughness: .2, metalness: .3 }), 0, H - 2.6, D / 2 - .2), box(10.4, .2, 1.6, white, 0, H - 3.8, D / 2 - .9));
  // Escenario bajo de madera, con su peldaño claro
  scene.add(box(16, .55, 6.6, stageM, 0, .275, sz), box(16, .25, .6, floorM, 0, .125, sz + 3.6));
  // Postes dorados con cordón rojo delante del escenario
  const ropeM = mat(0x3a3a3a, { roughness: .8 });
  for (let i = 0; i <= 8; i++) { const x = -7.5 + i * 1.875; const post = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 10), gold); post.position.set(x, .5, sz + 4.3); scene.add(post); const ball = new THREE.Mesh(new THREE.SphereGeometry(.08, 10, 8), gold); ball.position.set(x, 1.02, sz + 4.3); scene.add(ball);
    if (i < 8) { const rope = new THREE.Mesh(new THREE.TorusGeometry(.94, .02, 5, 16, Math.PI), ropeM); rope.rotation.z = Math.PI; rope.position.set(x + .94, .98, sz + 4.3); scene.add(rope); } }
  // Mesa presidencial, atril, banderas y pantalla grande (lo que hay en el salón real)
  scene.add(box(5, .75, 1, darkWood, 4.2, .55 + .375, sz - 1.6), box(.6, 1.2, .5, darkWood, 6.9, .55 + .6, sz - .2));
  for (const [x, c] of [[7.6, 0x4a4a4a], [7.9, 0x5a5a5a], [8.2, 0x3a3a3a]] as [number, number][]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 2.6, 6), gold); pole.position.set(x, .55 + 1.3, sz - 2.4); scene.add(pole); scene.add(box(.04, 1.1, .7, mat(c, { roughness: .9 }), x, .55 + 1.95, sz - 2.05)); }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 4.2), new THREE.MeshStandardMaterial({ color: 0x777777, emissive: 0xffffff, emissiveIntensity: .08 }));
  screen.position.set(-5.2, 6.2, -D / 2 + .2); scene.add(screen);
  // Montaje TEDx: alfombra roja redonda y las letras de escenario (logotipo real extruido) con el nombre en blanco
  const carpet = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, .03, 48), mat(RED, { roughness: .95 })); carpet.position.set(-1.2, .57, sz); carpet.receiveShadow = true; scene.add(carpet);
  const paths = artwork.letters.filter(l => l.red).map((l, i) => `<path d="${l.d}"${i === 3 ? ' transform="translate(132.75 -9.1) scale(.58)"' : ''}/>`).join('');
  const shapes = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${paths}</svg>`).paths.flatMap(pa => SVGLoader.createShapes(pa));
  const tg = new THREE.ExtrudeGeometry(shapes, { depth: 14, bevelEnabled: false }); tg.scale(1, -1, 1); tg.computeVertexNormals(); tg.center();
  const tedx = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: .3, roughness: .45, side: THREE.DoubleSide }));
  tedx.scale.setScalar(.014); tedx.position.set(-3.4, 1.6, sz - 2.7); tedx.castShadow = true; scene.add(tedx);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const c2 = cv.getContext('2d')!;
  const nameTex = new THREE.CanvasTexture(cv); nameTex.colorSpace = THREE.SRGBColorSpace;
  const draw = () => { c2.clearRect(0, 0, 1024, 256); c2.fillStyle = '#fff'; c2.font = '600 92px Inter, Arial, sans-serif'; c2.textBaseline = 'middle'; c2.fillText(name[0], 8, 72); c2.fillText(name[1], 8, 184); nameTex.needsUpdate = true; };
  draw(); document.fonts.ready.then(draw);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(3.8, .95), new THREE.MeshBasicMaterial({ map: nameTex, transparent: true })); label.position.set(.6, 1.6, sz - 2.6); scene.add(label);
  // Gradas en abanico: butacas granate con brazos de madera (instanciadas) sobre peldaños; pasillo con escalones a la izquierda
  const rows = 11, per = 26, cz = sz + 1.5;
  const seatG = mergeGeometries([new THREE.BoxGeometry(.5, .14, .46).translate(0, -.02, 0), new THREE.BoxGeometry(.5, .66, .1).translate(0, .28, -.22)]);
  const armG = mergeGeometries([new THREE.BoxGeometry(.06, .42, .46).translate(-.28, -.15, 0), new THREE.BoxGeometry(.06, .42, .46).translate(.28, -.15, 0)]);
  const seats = new THREE.InstancedMesh(seatG, seatM, rows * per), arms = new THREE.InstancedMesh(armG, armM, rows * per), o = new THREE.Object3D(); let k = 0;
  const stepM = mat(0x353535, { roughness: .5 });
  for (let r = 0; r < rows; r++) {
    const rad = 7.2 + r * .9, y = .42 + r * .34;
    for (let i = 0; i < per; i++) {
      const a = -.72 + (1.44 * i) / (per - 1), aisle = Math.abs(a + .5) < .04;
      o.position.set(Math.sin(a) * rad, aisle ? -10 : y, cz + Math.cos(a) * rad); o.lookAt(0, y, cz); o.updateMatrix();
      seats.setMatrixAt(k, o.matrix); arms.setMatrixAt(k++, o.matrix);
    }
    if (r) {
      const ri = rad - .45, ro = ri + .9, sh = new THREE.Shape(), A = .78;
      for (let i = 0; i <= 28; i++) { const a = -A + (2 * A * i) / 28, p: [number, number] = [Math.sin(a) * ro, -Math.cos(a) * ro]; i ? sh.lineTo(...p) : sh.moveTo(...p); }
      for (let i = 28; i >= 0; i--) { const a = -A + (2 * A * i) / 28; sh.lineTo(Math.sin(a) * ri, -Math.cos(a) * ri); }
      const step = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .34 * r, bevelEnabled: false }), stepM); step.rotation.x = -Math.PI / 2; step.position.z = cz; step.receiveShadow = true; scene.add(step);
    }
  }
  seats.castShadow = seats.receiveShadow = arms.castShadow = true; scene.add(seats, arms);
  scene.add(box(W, 3.8, 4, stepM, 0, 1.9, D / 2 - 2)); // pasillo trasero, por donde se camina al recorrer
  // Luz cálida de sala + foco sobre la alfombra
  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, .8));
  const fill = new THREE.DirectionalLight(0xffffff, .95); fill.position.set(-6, 14, 12); fill.castShadow = !small(); scene.add(fill);
  const spot = new THREE.SpotLight(0xffffff, 320, 30, .36, .5, 2); spot.position.set(-1.2, H - .4, sz + 6); spot.target = carpet; scene.add(spot);
  const back = new THREE.PointLight(RED, 8, 9, 2); back.position.set(-3.4, 1.2, sz - 1.8); scene.add(back);
  return { scene, target: new THREE.Vector3(0, 1.6, sz - .5), bounds: { x: W / 2 - 1, z: D / 2 - .6, zMin: D / 2 - 3.8 } as Bounds, start: [new THREE.Vector3(0, 5.5, D / 2 - 2), new THREE.Vector3(-1, 1.4, sz)] as [THREE.Vector3, THREE.Vector3] };
}

/* ── Exterior de la ETSII como maqueta blanca (Palacio de las Artes y la Industria). Según fotos y vista aérea:
   edificio alargado, pabellones altos en los extremos (el de la ETSII con ventanal semicircular), cuerpo bajo con
   cubiertas a dos aguas, cúpula facetada de 22,3 m sobre tambor con ventanas y linterna. Medidas: ESTIMADAS. ── */
function makeEtsii() {
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0); scene.fog = new THREE.Fog(0, 260, 560);
  const white = mat(0xe9e7e2, { roughness: .92 }), shade = mat(0xc9c6bf, { roughness: .9 }), voidM = mat(0x161616, { roughness: 1 }), glassM = mat(0x2a2d30, { roughness: .25, metalness: .4 });
  const add = (...os: THREE.Mesh[]) => os.forEach(x => { x.castShadow = x.receiveShadow = true; scene.add(x); });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), mat(0x0a0a0a)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const LEN = 240, DEP = 60, FZ = DEP / 2, H = 13;
  const gable = (len: number, w: number, h: number, x: number, y: number, z: number) => { const sh = new THREE.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(0, h); sh.lineTo(w / 2, 0); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); const o = new THREE.Mesh(g, shade); o.rotation.y = Math.PI / 2; o.position.set(x, y, z); add(o); };
  const hip = (w: number, d: number, h: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), shade); o.scale.set(w, h, d); o.position.set(x, y + h / 2, z); add(o); };
  const arch = (r: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-r, 0); s.lineTo(-r, h); s.absarc(0, h, r, Math.PI, 0, true); s.lineTo(r, 0); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: .4, bevelEnabled: false }); };
  const archG = arch(1.5, 3.2);
  add(box(LEN + 2, 1.6, DEP + 2, shade, 0, .8, 0));
  add(box(LEN - 56, H, 14, white, 0, 1.6 + H / 2, FZ - 7)); gable(LEN - 56, 14, 4, 0, 1.6 + H, FZ - 7);
  for (const z of [FZ - 24, FZ - 40]) { add(box(LEN - 56, H - 2, 16, white, 0, 1.6 + (H - 2) / 2, z), box(LEN - 60, 1.2, 3, glassM, 0, 1.6 + H - 2 + 4.6, z)); gable(LEN - 56, 16, 5, 0, 1.6 + H - 2, z); }
  add(box(LEN - 56, .7, 14.6, shade, 0, 1.6 + H - .2, FZ - 7), box(LEN - 56, .4, .6, shade, 0, 1.6 + H * .5, FZ + .1));
  const span = LEN - 64;
  for (let i = 0; i < 26; i++) {
    const x = -span / 2 + (span / 25) * i; if (Math.abs(x + 30) < 14) continue;
    const a = new THREE.Mesh(archG, voidM); a.position.set(x, 2.2, FZ - .2); scene.add(a);
    const w = new THREE.Mesh(archG, voidM); w.scale.set(.7, .8, 1); w.position.set(x, 1.6 + H * .56, FZ - .2); scene.add(w);
  }
  for (const sgn of [-1, 1]) {
    const x = sgn * (LEN / 2 - 14), PH = 22;
    add(box(28, PH, DEP, white, x, 1.6 + PH / 2, 0), box(29, .9, DEP + 1, shade, x, 1.6 + PH + .45, 0)); hip(28, DEP, 7, x, 1.6 + PH + .9, 0);
    for (const dx of [-12.5, 12.5]) add(box(2.2, PH, 1.2, shade, x + dx, 1.6 + PH / 2, FZ + .4));
    const lun = new THREE.Shape(); lun.moveTo(-6, 0); lun.absarc(0, 0, 6, Math.PI, 0, true); lun.closePath();
    const L1 = new THREE.Mesh(new THREE.ExtrudeGeometry(lun, { depth: .5, bevelEnabled: false }), glassM); L1.position.set(x, 1.6 + PH * .55, FZ - .3); scene.add(L1);
    const D1 = new THREE.Mesh(arch(3, 4.5), voidM); D1.position.set(x, 1.6, FZ - .3); scene.add(D1);
    for (const dx of [-8, 8]) { const w = new THREE.Mesh(archG, voidM); w.scale.set(.8, 1.1, 1); w.position.set(x + dx, 1.6 + PH * .5, FZ - .2); scene.add(w); }
  }
  const CX = -30, CZ = FZ - 26, R = 22.3 / 2, bY = 1.6 + H + 2;
  add(box(30, H + 4, 30, white, CX, 1.6 + (H + 4) / 2, CZ));
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(R + .8, R + .8, 7, 16), white); drum.position.set(CX, bY + 3.5, CZ); add(drum);
  for (let i = 0; i < 16; i++) { const a = (i + .5) * Math.PI * 2 / 16, w = new THREE.Mesh(archG, voidM); w.scale.set(.55, .7, 1); w.position.set(CX + Math.sin(a) * (R + .75), bY + 1.6, CZ + Math.cos(a) * (R + .75)); w.rotation.y = a; scene.add(w); }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 1.4, R + 1.4, .8, 16), shade); ring.position.set(CX, bY + 7.4, CZ); add(ring);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R + .8, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xd6d3cc, { roughness: .6, flatShading: true })); dome.scale.y = 1.25; dome.position.set(CX, bY + 7.8, CZ); add(dome);
  const lan = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 4.5, 8), white); lan.position.set(CX, bY + 7.8 + (R + .8) * 1.25 + 1.6, CZ); add(lan);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), shade); cap.position.set(CX, lan.position.y + 2.2, CZ); add(cap);
  const sky = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 22, 20, 1, false, Math.PI / 2, Math.PI), glassM); sky.rotation.x = Math.PI / 2; sky.position.set(28, 1.6 + H + .5, FZ - 32); scene.add(sky);
  const treeM = mat(0x5f5d59, { roughness: 1 });
  for (let i = 0; i < 60; i++) { const x = -150 + (300 * ((i * 37) % 60)) / 60 + (i % 3) * 3, z = FZ + 18 + ((i * 53) % 40); if (Math.abs(x - (LEN / 2 - 14)) < 10) continue; const t = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2 + (i % 4) * .35, 2), treeM); t.position.set(x, 4.5, z); add(t); }
  const X = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(X_PTS), { depth: .8, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: RED, emissive: RED, emissiveIntensity: .15, roughness: .5 }));
  X.geometry.center(); X.scale.setScalar(9); X.position.set(LEN / 2 - 14, 6.1, FZ + 12); add(X);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x222222, .55));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-140, 160, 170); sun.castShadow = !small(); sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, far: 600 }); scene.add(sun);
  return { scene, target: new THREE.Vector3(8, 13, 4) };
}

/* ── Montajes ── */
const progressOf = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return clamp01(-b.top / (b.height - innerHeight)); };
const inViewOf = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return clamp01((innerHeight - b.top) / (innerHeight + b.height)); };

// Bucle que solo dibuja mientras el elemento está en pantalla.
function loop(el: Element, frame: (dt: number) => void) {
  let visible = false, last = performance.now(), id = 0;
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; }); io.observe(el);
  const tick = (now: number) => { const dt = Math.min((now - last) / 1000, .1); last = now; if (visible) frame(dt); id = requestAnimationFrame(tick); };
  id = requestAnimationFrame(tick);
  return () => { cancelAnimationFrame(id); io.disconnect(); };
}

// Portada: sala fijada mientras se hace scroll; la X se transforma (0–72 %) y el plano final se queda quieto un tramo.
export function mountHero(canvas: HTMLCanvasElement, section: HTMLElement, onStep: (step: 0 | 1 | -1) => void) {
  const r = renderer(canvas), cam = new THREE.PerspectiveCamera(50, 1, .1, 120), hall = makeHall(), target = new THREE.Vector3(0, 2.4, 0);
  // En vertical la máquina no cabe a lo ancho: el campo de visión se abre a medida que se monta (alejar la cámara
  // la sacaría de la sala, detrás de la pared) y el encuadre sube un poco para dejar el texto debajo.
  let tall = false, fov = 50;
  const resize = () => {
    fit(r, cam, canvas, 50); fov = cam.fov; tall = canvas.clientHeight > canvas.clientWidth;
    if (tall) cam.setViewOffset(canvas.clientWidth, canvas.clientHeight, 0, canvas.clientHeight * .1, canvas.clientWidth, canvas.clientHeight); else cam.clearViewOffset();
  };
  addEventListener('resize', resize); resize();
  let shown = -1, lastStep = 9;
  const stop = loop(section, dt => {
    const goal = still() ? 1 : progressOf(section);
    shown = shown < 0 ? goal : shown + (goal - shown) * (1 - Math.exp(-dt * 7)); // scroll suavizado: no avanza a saltos
    if (Math.abs(goal - shown) < .0005) shown = goal;
    const p = shown, c = range(p, 0, .78);
    drift(cam, target, 16 - 4 * c, 2.2 + 1.2 * c, p, -.05, .42);
    if (tall) { cam.fov = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * (1 + .5 * c)) * 180 / Math.PI; cam.updateProjectionMatrix(); }
    hall.morph(clamp01(p / .72));
    // Sin tramo vacío: el texto de la sala sustituye al de la portada mientras la máquina se monta.
    // Con «reducir movimiento» la máquina sale ya montada, pero el texto sigue al scroll: si no, la portada abriría sin título.
    const step = (still() ? progressOf(section) : p) < .4 ? 0 : 1; if (step !== lastStep) { lastStep = step; onStep(step); }
    r.render(hall.scene, cam);
  });
  return () => { stop(); removeEventListener('resize', resize); r.dispose(); };
}

// Ventanas a media anchura (salón de actos, ETSII): misma deriva, según cuánto se ve la ventana.
export function mountWindow(canvas: HTMLCanvasElement, which: 'aud' | 'etsii', name: [string, string]) {
  const r = renderer(canvas), cam = new THREE.PerspectiveCamera(which === 'aud' ? 50 : 32, 1, .1, 1500);
  const w = which === 'aud' ? makeAud(name) : makeEtsii();
  const [radius, height] = which === 'aud' ? [21, 7.2] : [245, 70];
  const resize = () => fit(r, cam, canvas, which === 'aud' ? 50 : 32); addEventListener('resize', resize); resize();
  const stop = loop(canvas, () => { drift(cam, w.target, radius, height, still() ? .5 : inViewOf(canvas)); r.render(w.scene, cam); });
  return () => { stop(); removeEventListener('resize', resize); r.dispose(); };
}

// Recorrido libre a pantalla completa: arrastrar para mirar, WASD/flechas (o botones en táctil) para moverse.
export function mountExplore(container: HTMLElement, which: Explorable, name: [string, string]) {
  const world = which === 'aud' ? makeAud(name) : makeHall();
  if ('morph' in world) world.morph(1); // en el recorrido la máquina está montada
  const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
  container.appendChild(r.domElement);
  const cam = new THREE.PerspectiveCamera(70, 1, .1, 200), controls = new OrbitControls(cam, r.domElement);
  controls.enablePan = false; controls.enableZoom = false; controls.enableDamping = true; controls.rotateSpeed = -.35;
  const [pos, look] = world.start; cam.position.copy(pos); controls.target.copy(pos).addScaledVector(look.clone().sub(pos).normalize(), .01); controls.update();
  const resize = () => { const { clientWidth: w, clientHeight: h } = container; r.setSize(w, h); cam.aspect = w / h; cam.fov = w < h ? 85 : 70; cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(container); resize();
  const MOVE: Record<string, [number, number]> = { ArrowUp: [1, 0], w: [1, 0], ArrowDown: [-1, 0], s: [-1, 0], ArrowLeft: [0, 1], a: [0, 1], ArrowRight: [0, -1], d: [0, -1] };
  const held = new Set<string>(), key = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  const down = (e: KeyboardEvent) => { if (MOVE[key(e)]) { e.preventDefault(); held.add(key(e)); } }, up = (e: KeyboardEvent) => held.delete(key(e)), blur = () => held.clear();
  addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
  const b = world.bounds, free = (x: number, z: number) => Math.abs(x) < b.x && Math.abs(z) < b.z && !(b.zMin !== undefined && z < b.zMin) && !(b.block && Math.abs(x) < b.block[0] && Math.abs(z) < b.block[1]);
  const fwd = new THREE.Vector3(), lk = new THREE.Vector3(); let speed = 0, spin = 0, last = performance.now();
  r.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .1); last = now;
    let move = 0, turn = 0; held.forEach(k => { move += MOVE[k][0]; turn += MOVE[k][1]; });
    const e = 1 - Math.exp(-dt * 12); speed += (Math.sign(move) * 3.2 - speed) * e; spin += (Math.sign(turn) * 1.3 - spin) * e;
    if (Math.abs(speed) > .01 || Math.abs(spin) > .005) {
      lk.subVectors(controls.target, cam.position); if (spin) lk.applyAxisAngle(THREE.Object3D.DEFAULT_UP, spin * dt);
      if (speed) { fwd.set(lk.x, 0, lk.z).normalize(); const p = cam.position, nx = p.x + fwd.x * speed * dt, nz = p.z + fwd.z * speed * dt; if (free(nx, p.z)) p.x = nx; if (free(p.x, nz)) p.z = nz; }
      controls.target.copy(cam.position).add(lk);
    }
    controls.update(); r.render(world.scene, cam);
  });
  return {
    press: (k: string, on: boolean) => (on ? held.add(k) : held.delete(k)),
    dispose: () => { r.setAnimationLoop(null); ro.disconnect(); controls.dispose(); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); r.dispose(); r.domElement.remove(); },
  };
}
