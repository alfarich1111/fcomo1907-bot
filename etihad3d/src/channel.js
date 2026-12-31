import { THREE, canvasTex, mesh, smooth, clamp, easeOut, F, fit } from '../../stadium3d/src/util.js';
import { CHANNEL as C } from './content.js';

// The year of the channel: a table on the South Stand roof, a chart of the months on the pitch, posts on the banners of the East Stand.
export const num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
export const comma = (v) => String(v).replace('.', ',');

/** Screen, 1280 x 992. s = seconds since the table appeared. */
export function drawTable(x, w, h, s, crest) {
  x.textBaseline = 'alphabetic'; crest(x, 'city', 122, 110, 166); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = F(112); x.fillText('Kanal yili', 230, 104); x.font = F(60, 600); x.fillStyle = '#ffd34d'; x.fillText(`${C.name}. ${C.since}`, 232, 170);
  C.rows.forEach(([name, v, note], i) => {
    const q = s - .15 - i * .17; if (q <= 0) return; const H = 109, y = 208 + i * H, d = (1 - easeOut(q / .5)) * 60;
    x.globalAlpha = smooth(0, .35, q); x.fillStyle = i % 2 ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.09)'; x.fillRect(28, y, w - 56, H);
    x.textAlign = 'left'; x.fillStyle = '#fff'; fit(x, name, 72, 500, 52 + d, y + 80, 600); x.textAlign = 'right'; x.font = F(98); x.fillText(num(v * easeOut(q / 1.1)), 878, y + 88);
    x.globalAlpha *= smooth(.6, 1, q); x.fillStyle = '#a9d2f2'; fit(x, note, 62, 338, w - 48, y + 79, 600); x.globalAlpha = 1;
  });
}

/** Months as columns across the pitch, seen from the South Stand; readable from behind as well. */
export function buildMonths(G, X) {
  const g = new THREE.Group(); g.position.set(X, 0, 0); g.visible = false; G.add(g);
  const P = 6.6, n = C.months.length, W = n * P + 1.2, H = 5.4, D = 2.6, max = Math.max(...C.months.map((m) => m[1])), K = 11.2 / max, u = 4096 / W;
  const [t, tb] = [0, 1].map((rear) => canvasTex(4096, Math.round(H * u), (x, w, h) => {
    x.fillStyle = '#14214a'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffd34d'; x.fillRect(0, 0, w, .12 * u); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    C.months.forEach(([m, v, p], i) => { const c = (.6 + ((rear ? n - 1 - i : i) + .5) * P) * u; if (v === max) { x.fillStyle = '#ffd34d'; x.fillRect(c - P / 2 * u + 8, .3 * u, P * u - 16, 3.14 * u); } x.fillStyle = v === max ? '#14214a' : '#fff'; fit(x, m, 1.75 * u, P * u - 50, c, 1.86 * u); x.fillStyle = v === max ? '#14214a' : '#a9d2f2'; x.font = F(1.28 * u, 600); x.fillText(`${p} post`, c, 3.12 * u); });
    x.fillStyle = '#fff'; x.font = F(1.5 * u, 600); x.fillText(C.monthsLine, w / 2, 4.86 * u);
  }));
  const side = new THREE.MeshLambertMaterial({ color: '#24478c' }), pl = mesh(new THREE.BoxGeometry(D, H, W), [new THREE.MeshBasicMaterial({ map: tb }), new THREE.MeshBasicMaterial({ map: t }), side, side, side, side], false, false); g.add(pl); pl.userData.solid = true;
  const col = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e }), M = [col('#e9f1fb', .24), col('#f0bb2c', .42)], bars = [], unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, .5, 0);
  C.months.forEach(([, v], i) => {
    const z = -n * P / 2 + (i + .5) * P, top = v === max, o = mesh(unit, M[+top], false, false); o.scale.set(1.9, .01, 3.1); o.position.set(0, H, z); g.add(o);
    const k = 96, size = 2.1, cw = Math.round(P * k), ch = Math.round(size * k), tx = canvasTex(cw, ch, (x) => { x.lineJoin = 'round'; x.strokeStyle = '#04173a'; x.lineWidth = ch * .15; x.fillStyle = top ? '#ffd34d' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(ch * .96); x.strokeText(comma(v), cw / 2, ch * .83); x.fillText(comma(v), cw / 2, ch * .83); }), l = new THREE.Mesh(new THREE.PlaneGeometry(P, size), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })), rear = new THREE.Mesh(l.geometry, l.material); l.rotation.y = -Math.PI / 2; l.position.set(-1.04, H, z); rear.rotation.y = Math.PI; rear.position.z = -2.08; l.add(rear); g.add(l); bars.push({ o, l, h: v * K, i, size });
  });
  return ({ c, b, free }) => {
    const s = free ? 60 : c[1], out = free ? 0 : Math.max(smooth(7.6, 8.8, s), b[6] > 0 ? 1 : 0); g.visible = s > 0 && out < 1; if (!g.visible) return;
    g.scale.setScalar(free ? .62 : 1); pl.position.y = H * (easeOut(s / .55) * (1 - out)) - H / 2;
    for (const q of bars) { const e = clamp((s - .15 - q.i * .13) / .85), h = Math.max(.01, q.h * easeOut(e) * (1 - out)); q.o.scale.y = h; q.o.visible = q.l.visible = e > 0 && out < .97; q.o.position.y = pl.position.y + H / 2; q.l.position.y = q.o.position.y + h + q.size * .56; q.l.material.opacity = smooth(.5, .9, e) * (1 - smooth(0, .3, out)); }
  };
}

/** One banner, 712 x 1088. */
export function drawPost(x, w, h, p, i) {
  const gold = i === 0, dark = i % 2 === 0 && !gold, ink = dark ? '#ffffff' : '#12204a', sub = gold ? '#4a3a06' : dark ? '#b7daf5' : '#12204a';
  x.fillStyle = gold ? '#f2bf30' : dark ? '#1c2c5b' : '#6cabdd'; x.fillRect(0, 0, w, h); x.fillStyle = dark ? '#6cabdd' : gold ? '#1c2c5b' : '#ffffff'; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = sub; fit(x, p.tag, 96, w - 70, w / 2, 138, 600); x.fillStyle = ink; fit(x, p.num, 330, w - 70, w / 2, 404); x.fillStyle = sub; fit(x, p.unit, 104, w - 70, w / 2, 508, 600);
  x.fillStyle = sub; x.fillRect(w / 2 - 70, 548, 140, 8); x.fillStyle = ink; const y = 800 - (p.text.length - 1) * 62; p.text.forEach((l, j) => fit(x, l, 126, w - 60, w / 2, y + j * 124)); x.fillStyle = sub; fit(x, p.when, 74, w - 70, w / 2, 1030, 600);
}
