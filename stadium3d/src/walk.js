import { THREE, clamp } from './util.js';
import { LAKE_Y } from './world.js';

// Free walk: the camera stands on whatever is below it. Heights come from two top views of the scene rendered once.
const EYE = 1.7, RAD = Math.PI / 180, LIMIT = 1300;
const turn = (a, b) => ((b - a) % 360 + 540) % 360 - 180;

function topView({ renderer, scene }, half, n, thin) {
  const hidden = []; scene.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o.visible && (o.userData.ghost || o.isPoints || o.isInstancedMesh || (m && (m.transparent || m.isShaderMaterial)))) { o.visible = false; hidden.push(o); } });
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vY; void main(){ float v=clamp((vY+20.)/1000.,0.,1.)*65535.; gl_FragColor=vec4(floor(v/256.)/255.,mod(floor(v),256.)/255.,0.,1.); }' });
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 1100); cam.position.set(0, 1000, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Uint8Array(n * n * 4), c = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha();
  scene.overrideMaterial = mat; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, n, n, px);
  renderer.setRenderTarget(null); renderer.setClearColor(c, al); scene.overrideMaterial = null; hidden.forEach((o) => { o.visible = true; }); rt.dispose(); mat.dispose();
  let h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = ((n - 1 - j) * n + i) * 4; h[j * n + i] = Math.max(LAKE_Y, (px[k] * 256 + px[k + 1]) / 65535 * 1000 - 20); }
  // drop railings, masts and beams: anything thinner than about two metres is no floor
  for (const f of thin ? [Math.min, Math.max] : []) for (const [dx, dy] of [[1, 0], [0, n]]) { const s = dx + dy, o = h.slice(); for (let i = 2 * s; i < h.length - 2 * s; i++) o[i] = f(h[i - 2 * s], h[i - s], h[i], h[i + s], h[i + 2 * s]); h = o; }
  const cell = 2 * half / n;
  return (x, z) => { const u = clamp((x + half) / cell - .5, 0, n - 1.001), v = clamp((z + half) / cell - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; };
}

/** name, x, z, height above the floor, yaw, pitch */
const LAKE = ['С озера', 30, -430, 5, 186, 5], SKY = ['С высоты', -190, 170, 105, 48, -22];
export const SPOTS = [
  ['Газон', 28, 0, EYE, 270, 7], ['11 метров', 41.5, 0, EYE, 90, 4], ['Скамейка', -13, 38.7, EYE, 4, 1], ['Curva Ovest', -78, 5, EYE, 92, -9], ['Distinti', -6, -54, EYE, 178, 2],
  ['Главная трибуна', 1, 51, EYE, 0, -8], ['Curva Monumento', 0, 0, EYE, 268, -6], LAKE, SKY,
];
export const CHANNEL_SPOTS = [['Год канала', 56, 0, 17.4, 90, 9.6], ['По месяцам', -46, 0, 20, 90, 0], ['Лучшие посты', -1, 28, 14, 0, -6], ['Подписчики', -4, 0, 20, 270, -2.2], ['График с газона', -30, 4, EYE, 90, 9], LAKE, SKY];

export function createWalk(T, calm) {
  const fine = topView(T, 220, 1100, true), wide = topView(T, 1500, 1024, false), floor = (x, z) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > 215) return wide(x, z); const h = fine(x, z);
    return Math.abs(x + 1) < 54 && z < -38.9 && z > -60 ? Math.max(h, 3.25 + (-38.9 - z) / 21.1 * 11.75) : h; // on top of the banners
  };
  { const { I, O } = T.stadium.monu, s = SPOTS.find((q) => q[0] === 'Curva Monumento'), m = (c) => I[30][c] + (O[30][c] - I[30][c]) * .6; s[1] = m(0); s[2] = m(1); s[4] = Math.atan2(-s[1], s[2]) / RAD; }
  const w = { x: 0, y: 30, z: 0, yaw: 0, pitch: 0, floor, moved: false }, v = [0, 0, 0]; let trip = null, down = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; T.scene.add(ring);
  w.set = ([x, y, z, yaw, pitch]) => { Object.assign(w, { x, y, z, yaw: ((yaw % 360) + 360) % 360, pitch }); v.fill(0); down = false; trip = null; };
  w.fly = (x, y, z, yaw, pitch, mark) => {
    const d = Math.hypot(x - w.x, y - w.y, z - w.z); down = false; v.fill(0);
    trip = { a: [w.x, w.y, w.z, w.yaw, w.pitch], b: [x, y, z, w.yaw + turn(w.yaw, yaw), pitch], q: 0, d: calm ? .001 : clamp(.7 + d / 75, .9, 4), up: d > 25 ? Math.min(38, d * .13) : 0, land: y - floor(x, z) < 3 };
    if (mark) { ring.position.set(x, floor(x, z) + .1, z); ring.visible = true; }
  };
  w.spot = (spot, night) => { let [n, x, z, h, yaw, pitch] = spot; if (night && n === 'С озера') { z = -1060; pitch = 10; } // far enough to have "2027" over the stadium
    w.fly(x, floor(x, z) + h, z, yaw, pitch); };
  /** Fly to the point under the finger; in the stands turn to face the pitch, as from that seat. */
  w.tap = (nx, ny) => {
    const o = T.camera.position, d = new THREE.Vector3(nx, ny, .5).unproject(T.camera).sub(o).normalize(); let t = 2;
    for (let n = 0; n < 900 && t < 1500; n++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = y - floor(x, z); if (g < .15) { if (Math.hypot(x, z) > LIMIT) return false; const f = floor(x, z), stand = f > 1.3 && f < 24 && Math.abs(x) < 105 && Math.abs(z) < 62; const yaw = stand ? Math.atan2(-x, z) / RAD : w.yaw, p = stand ? -Math.atan2(f + EYE - 1, Math.hypot(x, z) * .8) / RAD : clamp(w.pitch, -6, 8); w.fly(x, f + EYE, z, yaw, p, true); return true; } t += Math.max(.12, g * (d.y < -.5 ? .6 : .35)); }
    return false;
  };
  w.look = (dy, dp) => { if (trip) { trip.b[3] += dy; trip.b[4] = clamp(trip.b[4] + dp, -80, 80); } else { w.yaw += dy; w.pitch = clamp(w.pitch + dp, -80, 80); } };
  w.step = (dt, { fwd = 0, side = 0, up = 0, fast = false }) => {
    if (trip && (Math.abs(fwd) + Math.abs(side) + Math.abs(up) > .2) && trip.q > .15) { trip = null; ring.visible = false; }
    if (trip) {
      trip.q = Math.min(1, trip.q + dt / trip.d); const { a, b, q, up: h } = trip, e = q * q * q * (q * (6 * q - 15) + 10), L = (i) => a[i] + (b[i] - a[i]) * e;
      w.x = L(0); w.z = L(2); w.y = Math.max(L(1) + Math.sin(Math.PI * e) * h, floor(w.x, w.z) + 1.2); w.yaw = L(3); w.pitch = L(4); ring.scale.setScalar(1 + .5 * Math.sin(q * 20)); ring.material.opacity = 1 - e;
      if (q >= 1) { down = trip.land; trip = null; ring.visible = false; } return;
    }
    const alt = w.y - floor(w.x, w.z) - EYE, sp = clamp(5.5 + alt * .8, 5.5, 85) * (fast ? 2.4 : 1), c = Math.cos(w.yaw * RAD), s = Math.sin(w.yaw * RAD), f = 1 - Math.exp(-dt * 7);
    const T0 = [(s * fwd + c * side) * sp, up * Math.max(6, sp * .7) + (alt > 5 ? Math.sin(w.pitch * RAD) * fwd * sp : 0), (-c * fwd + s * side) * sp]; for (let i = 0; i < 3; i++) v[i] += (T0[i] - v[i]) * f;
    if (up > 0) down = false; if (Math.hypot(...T0) > .5) w.moved = true;
    const free = (x, z) => Math.hypot(x, z) < LIMIT && floor(x, z) + EYE < w.y + 3.4; let x = w.x + v[0] * dt, z = w.z + v[2] * dt;
    if (!free(x, z)) { if (free(x, w.z)) z = w.z; else if (free(w.x, z)) x = w.x; else { x = w.x; z = w.z; v[0] = v[2] = 0; } }
    w.x = x; w.z = z; w.y = Math.min(420, w.y + v[1] * dt); const g = floor(x, z) + EYE;
    if (down || w.y < g) { w.y += (g - w.y) * (1 - Math.exp(-dt * 13)); if (up <= 0) down = true; }
  };
  w.busy = () => !!trip; w.fov = () => (T.camera.aspect < .8 ? 54 : 60);
  return w;
}
