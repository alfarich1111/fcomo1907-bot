import { THREE, clamp } from '../../stadium3d/src/util.js';
import { RIVER_Y } from './world.js';
import { CHART_X, SCORERS_X, NUM_Z } from './boards.js';

// Free walk: the camera stands on whatever is below it. Heights come from two top views of the scene rendered once.
const EYE = 1.7, RAD = Math.PI / 180, LIMIT = 1700;
const turn = (a, b) => ((b - a) % 360 + 540) % 360 - 180;

function topView({ renderer, scene }, half, n, thin) {
  const hidden = []; scene.traverse((o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (o.visible && (o.userData.ghost || o.isPoints || o.isInstancedMesh || (m && (m.transparent || m.isShaderMaterial)))) { o.visible = false; hidden.push(o); } });
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vec4 w=modelMatrix*vec4(position,1.); vY=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float vY; void main(){ float v=clamp((vY+60.)/1000.,0.,1.)*65535.; gl_FragColor=vec4(floor(v/256.)/255.,mod(floor(v),256.)/255.,0.,1.); }' });
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 1100); cam.position.set(0, 1000, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  const rt = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), px = new Uint8Array(n * n * 4), c = renderer.getClearColor(new THREE.Color()).clone(), al = renderer.getClearAlpha();
  scene.overrideMaterial = mat; renderer.setClearColor(0, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, n, n, px);
  renderer.setRenderTarget(null); renderer.setClearColor(c, al); scene.overrideMaterial = null; hidden.forEach((o) => { o.visible = true; }); rt.dispose(); mat.dispose();
  let h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = ((n - 1 - j) * n + i) * 4; h[j * n + i] = Math.max(RIVER_Y, (px[k] * 256 + px[k + 1]) / 65535 * 1000 - 60); }
  // close gaps nobody can fall into (max, min), then drop railings, masts and beams (min, max): anything thinner than about two metres is no floor
  for (const f of thin ? [Math.max, Math.min, Math.min, Math.max] : []) for (const [dx, dy] of [[1, 0], [0, n]]) { const s = dx + dy, o = h.slice(); for (let i = 2 * s; i < h.length - 2 * s; i++) o[i] = f(h[i - 2 * s], h[i - s], h[i], h[i + s], h[i + 2 * s]); h = o; }
  const cell = 2 * half / n;
  return (x, z) => { const u = clamp((x + half) / cell - .5, 0, n - 1.001), v = clamp((z + half) / cell - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b; };
}

/** name, x, z, height above the floor, yaw, pitch, zoom on tall screens */
const TYNE = ['Tyne daryosidan', -1236, 742, 15, 2, 5], SKY = ['Yuqoridan', -186, 158, 132, 50, -25];
export const SPOTS = [
  // the club's year
  ['Yil raqamlarda', 17, 0, 46, 90, 16], ['84 gol', -6, 0, 24, 270, -13], ['9-o‘rin', 0, 34, 36.5, 0, 17], ['G‘alabalar', 0, 20, 14, 0, 1, 1.3], ['Yil voqealari', 0, -1, 6, 180, -3], ['To‘purarlar', -3, 0, 4.5, 270, 3],
  // the channel's year
  ['Kanal yili', -17, 0, 26, 270, 16], ['Oylar bo‘yicha', -6, 0, 8, 90, -3], ['Eng yorqin postlar', 0, -20, 14, 180, 1, 1.3], ['Obunachilar', 6, 0, 24.5, 90, -8],
  ['Muxlis o‘rni', 80, 8, EYE, 266, -9], ['Maydon markazi', 9, 14, EYE, 320, 9], TYNE, SKY,
];

/** Things on the pitch nobody walks through: x, z, half sizes, height, chip of the spot that shows it. Too thin for the height map. */
const SOLID = [[CHART_X, 0, 1.4, 12, 10, 7], [SCORERS_X, 0, 1.6, 9, 9, 5], [0, NUM_Z, 14.2, 1.1, 7, 4]], solid = (x, z, m = 0) => SOLID.find(([a, b, p, q]) => Math.abs(x - a) < p + m && Math.abs(z - b) < q + m);

export function createWalk(T, calm) {
  const fine = topView(T, 220, 1100, true), wide = topView(T, 1720, 1200, false), floor = (x, z) => {
    if (Math.max(Math.abs(x), Math.abs(z)) > 215) return wide(x, z); const h = Math.max(fine(x, z), solid(x, z)?.[4] ?? 0);
    const w = z < 0 ? (-46.2 - z) / 18.4 : (z - 46.2) / 18.4; return Math.abs(x) < 50.5 && w > 0 && w < 1 ? Math.max(h, 7.7 + w * 13.8) : h; // on top of the banners
  };
  const w = { x: 0, y: 30, z: 0, yaw: 0, pitch: 0, floor, moved: false }, v = [0, 0, 0]; let trip = null, down = false;
  const ring = new THREE.Mesh(new THREE.RingGeometry(.75, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.visible = false; T.scene.add(ring);
  w.set = ([x, y, z, yaw, pitch]) => { Object.assign(w, { x, y, z, yaw: ((yaw % 360) + 360) % 360, pitch }); v.fill(0); down = false; trip = null; };
  w.fly = (x, y, z, yaw, pitch, mark) => {
    const d = Math.hypot(x - w.x, y - w.y, z - w.z); down = false; v.fill(0);
    trip = { a: [w.x, w.y, w.z, w.yaw, w.pitch], b: [x, y, z, w.yaw + turn(w.yaw, yaw), pitch], q: 0, d: calm ? .001 : clamp(.7 + d / 75, .9, 4), up: d > 25 ? Math.min(38, d * .13) : 0, land: y - floor(x, z) < 3 };
    if (mark) { ring.position.set(x, floor(x, z) + .1, z); ring.visible = true; }
  };
  w.spot = (spot) => { const [, x, z, h, yaw, pitch] = spot; w.fly(x, floor(x, z) + h, z, yaw, pitch); };
  /** Fly to the point under the finger; in the stands turn to face the pitch, as from that seat. */
  w.tap = (nx, ny) => {
    const o = T.camera.position, d = new THREE.Vector3(nx, ny, .5).unproject(T.camera).sub(o).normalize(); let t = 2;
    for (let n = 0; n < 900 && t < 1500; n++) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t, g = y - floor(x, z); if (g < .15) { if (Math.hypot(x, z) > LIMIT) return false; const f = floor(x, z), thing = solid(x, z, .3); if (thing) { w.spot(SPOTS[thing[5]]); return true; } const stand = f > 1.3 && f < 38 && Math.abs(x) < 106 && Math.abs(z) < 89; const yaw = stand ? Math.atan2(-x, z) / RAD : w.yaw, p = stand ? -Math.atan2(f + EYE - 1, Math.hypot(x, z) * .8) / RAD : clamp(w.pitch, -6, 8); w.fly(x, f + EYE, z, yaw, p, true); return true; } t += Math.max(.12, g * (d.y < -.5 ? .6 : .35)); }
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
    // look a little ahead as well, or a wall is climbed bit by bit
    const ok = (x, z, up) => Math.hypot(x, z) < LIMIT && floor(x, z) + EYE < w.y + up, free = (x, z) => { const l = Math.hypot(x - w.x, z - w.z) || 1, ex = (x - w.x) / l * .6, ez = (z - w.z) / l * .6; if (down && floor(x + ex, z + ez) < floor(w.x, w.z) - 2.4) return false; /* a walker does not step off an edge; one who flies may */ return ok(x, z, 3.4) && ok(x + (x - w.x) / l * .6, z + (z - w.z) / l * .6, 3.7); }; let x = w.x + v[0] * dt, z = w.z + v[2] * dt;
    if (!free(x, z)) { if (free(x, w.z)) z = w.z; else if (free(w.x, z)) x = w.x; else { x = w.x; z = w.z; v[0] = v[2] = 0; } }
    w.x = x; w.z = z; w.y = Math.min(420, w.y + v[1] * dt); const g = floor(x, z) + EYE;
    if (down || w.y < g) { w.y += (g - w.y) * (1 - Math.exp(-dt * 13)); if (up <= 0) down = true; }
  };
  w.busy = () => !!trip; w.fov = () => (T.camera.aspect < .8 ? 54 : 60);
  return w;
}
