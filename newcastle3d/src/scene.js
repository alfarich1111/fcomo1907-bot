import { THREE, env, smooth, lerp, clamp, F } from '../../stadium3d/src/util.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import data from './data.json';
import assets from './assets.json';
import { buildWorld } from './world.js';
import { buildStadium } from './stadium.js';
import { buildBoards } from './boards.js';
import { PLACES, CHANNEL } from './content.js';
import { LABELS } from './tour.js';

const image = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export async function createTour(canvas, { width, height, px = 1, samples = 4, shadow = 4096, bloom = true, preserve = false, refl = 640, woods = 3200, glow = 1 }) {
  await Promise.all(assets.fonts.map((f) => new FontFace('Sofia Sans Extra Condensed', `url(data:font/woff2;base64,${f.src})`, { weight: String(f.weight), unicodeRange: f.range }).load().then((x) => document.fonts.add(x))));
  const img = { crests: {}, cards: {} };
  await Promise.all(['crests', 'cards'].flatMap((g) => Object.entries(assets[g]).map(async ([k, v]) => { img[g][k] = await image(v); })));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: preserve });
  renderer.setPixelRatio(1); renderer.setSize(width, height, false); renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#ffffff', .00016);
  const camera = new THREE.PerspectiveCamera(45, width / height, 1, 24000); camera.layers.enable(1); camera.rotation.order = 'YXZ';

  const hemi = new THREE.HemisphereLight('#bcd6f5', '#8a7a62', 1.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffd2a0', 3.4); sun.position.copy(env.sun.value).multiplyScalar(420); sun.castShadow = true; sun.shadow.mapSize.set(shadow, shadow); Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 160, bottom: -160, near: 60, far: 900 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12; sun.shadow.radius = 2.5; scene.add(sun, sun.target);
  const floods = [[-50, 45, -40], [54, 45, -40], [-56, 28, 40], [54, 28, 40]].map(([x, y, z]) => { const l = new THREE.SpotLight('#eaf3ff', 0, 330, 1.05, .6, 0); l.position.set(x, y, z); l.target.position.set(-x * .25, 0, -z * .3); scene.add(l, l.target); return l; });

  const font = new Font(assets.face), world = buildWorld(scene, data, font, refl, woods), stadium = buildStadium(scene), boards = buildBoards(scene, stadium, font, img, world.gate);
  renderer.shadowMap.needsUpdate = true;

  const rt = new THREE.WebGLRenderTarget(width, height, { type: THREE.HalfFloatType, samples });
  const composer = new EffectComposer(renderer, rt); composer.setPixelRatio(1); composer.setSize(width, height); composer.addPass(new RenderPass(scene, camera));
  const bp = new UnrealBloomPass(new THREE.Vector2(width / 2, height / 2), .3, .6, 1.0); { const full = bp.setSize.bind(bp); bp.setSize = (w, h) => full(w * glow, h * glow); bp.setSize(width, height); } if (bloom) composer.addPass(bp); composer.addPass(new OutputPass());

  const setPose = ([x, y, z, yaw, pitch, fov], dyaw = 0, dpitch = 0, near = 1) => {
    camera.position.set(x, y, z); camera.rotation.set((pitch + dpitch) * Math.PI / 180, -(yaw + dyaw) * Math.PI / 180, 0);
    const a = camera.aspect, h = Math.tan(fov * Math.PI / 360) * .8; camera.near = near; camera.fov = a >= .8 ? fov : Math.atan(h / a) * 360 / Math.PI; camera.updateProjectionMatrix();
  };
  const c0 = new THREE.Color('#e9b98f'), c1 = new THREE.Color('#5a5266'), c2 = new THREE.Color('#0a1226');
  const update = (s) => {
    env.k.value = s.k; env.time.value = s.time; const k = s.k;
    s.px = height / 1350 * (camera.aspect < .8 ? .9 : 1) * px;
    sun.intensity = 3.3 * (1 - smooth(.18, .52, k)); sun.color.set('#ffd9ad').lerp(new THREE.Color('#ff8a55'), smooth(.1, .45, k));
    hemi.intensity = lerp(lerp(1.75, 1.35, smooth(0, .45, k)), .55, smooth(.45, .95, k)); hemi.color.set('#c4dcf7').lerp(new THREE.Color('#5f7fc0'), smooth(.1, .7, k)); hemi.groundColor.set('#96836a').lerp(new THREE.Color('#1c2540'), smooth(.2, .8, k));
    floods.forEach((l) => { l.intensity = s.flood * .82; });
    scene.fog.color.copy(c0).lerp(c1, smooth(.05, .5, k)).lerp(c2, smooth(.45, .95, k)); scene.fog.density = lerp(.00020, .00022, k);
    renderer.toneMappingExposure = lerp(1.0, 1.12, k);
    { const p = camera.position; world.water.visible = !(Math.abs(p.x) < 75 && Math.abs(p.z) < 70 && p.y < 62); } // nobody sees the river from inside the bowl: no second drawing for the mirror
    world.update(s); stadium.update(s); boards.update(s);
  };
  const render = () => { bp.strength = lerp(.12, .34, env.k.value); composer.render(); };
  const resize = (w, h) => { width = w; height = h; renderer.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  return { bloom: bp, renderer, scene, camera, world, stadium, setPose, update, render, resize, img };
}

/** 2D overlay of the film: place name and channel handle. */
export function drawHud(x, w, h, t) {
  const u = w / 1080; x.textBaseline = 'alphabetic';
  LABELS.forEach(([a, b], i) => {
    const v = smooth(a, a + .45, t) * (1 - smooth(b - .4, b, t)); if (v <= 0) return; const dx = (1 - v) * -46 * u;
    x.save(); x.globalAlpha = v; const g = x.createLinearGradient(0, 0, 0, 230 * u); const busy = [1, 4, 5, 7, 9].includes(i); /* a lit screen is behind the name */ g.addColorStop(0, `rgba(8,10,14,${busy ? .97 : .62})`); if (busy) g.addColorStop(.62, 'rgba(8,10,14,.93)'); g.addColorStop(1, 'rgba(8,10,14,0)'); x.fillStyle = g; x.fillRect(0, 0, w, 230 * u);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = F(86 * u); x.fillText(PLACES[i], 54 * u + dx, 122 * u); x.textAlign = 'right'; x.font = F(52 * u, 600); x.fillStyle = 'rgba(255,255,255,.82)'; x.fillText(`${i + 1} / ${PLACES.length}`, w - 54 * u, 122 * u); x.restore();
  });
  x.save(); x.globalAlpha = .85 * smooth(5, 6, t); x.fillStyle = '#fff'; x.textAlign = 'right'; x.shadowColor = 'rgba(0,10,30,.65)'; x.shadowBlur = 12 * u; x.font = F(42 * u, 600); x.fillText(CHANNEL.link, w - 50 * u, h - 46 * u); x.restore();
}
