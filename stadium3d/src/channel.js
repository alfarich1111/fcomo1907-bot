import { THREE, canvasTex, mesh, smooth, clamp, easeOut, F, fit } from './util.js';
import { CHANNEL as C } from './content.js';

// The year of the channel: a table on the big screen, a chart of the months on the pitch, posts on the banners of the Distinti.
const num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ' ');
export const CHART_X = 24; // where it stands in the open stadium
const views = (v) => (v < 1e6 ? `${(v / 1e3).toFixed(1).replace('.', ',')} тыс.` : `${(v / 1e6).toFixed(2).replace('.', ',')} млн`);

/** Big screen, 1280 x 992. s = seconds since the table appeared; the 2026 column counts up from the 2025 value. */
export function drawTable(x, w, h, s, crest) {
  x.textBaseline = 'alphabetic'; crest(x, 'como', 122, 104, 156, 1); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = F(108); x.fillText('Год канала', 226, 98); x.font = F(58, 600); x.fillStyle = '#a9d2ff'; x.fillText('@FComo1907', 228, 162);
  const X = [812, 1042, 1238]; x.textAlign = 'right'; x.font = F(66, 600); x.fillStyle = '#a9d2ff'; x.fillText('2025', X[0], 162); x.fillStyle = '#fff'; x.font = F(66); x.fillText('2026', X[1], 162);
  C.rows.forEach(([name, a, b, diff, top], i) => {
    const q = s - .15 - i * .16; if (q <= 0) return; const y = 196 + i * 112, v = a + (b - a) * easeOut(q / 1.1), f = b > 1e5 ? views : num, d = (1 - easeOut(q / .5)) * 60;
    x.globalAlpha = smooth(0, .35, q); x.fillStyle = i % 2 ? 'rgba(255,255,255,0)' : 'rgba(255,255,255,.085)'; x.fillRect(28, y, w - 56, 112);
    x.textAlign = 'left'; x.fillStyle = '#fff'; fit(x, name, 70, 552, 52 + d, y + 81, 600); x.textAlign = 'right'; x.fillStyle = '#a9d2ff'; fit(x, f(a), 74, 214, X[0], y + 82, 600); x.fillStyle = '#fff'; fit(x, f(v), 86, 218, X[1], y + 86);
    const p = smooth(.6, 1, q); x.globalAlpha *= p; if (top) { x.fillStyle = '#fff'; x.beginPath(); x.roundRect(X[2] - 164, y + 14, 180, 84, 14); x.fill(); } x.fillStyle = top ? '#0b3f8c' : diff[0] === '−' ? '#ff9aa3' : '#8fd0ff'; x.textAlign = 'center'; fit(x, diff, 78, 160, X[2] - 74, y + 84); x.globalAlpha = 1;
  });
}

/** Months as pairs of columns across the pitch, seen from the west. In the open stadium the chart is smaller, stays for good and can be read from behind as well. */
export function buildMonths(G) {
  const g = new THREE.Group(); g.position.set(34, 0, 0); g.visible = false; G.add(g);
  const P = 4.4, n = 12, W = n * P + 1.2, H = 5.7, D = 3, K = 17 / 151.7, max = Math.max(...C.months.map((m) => m[2]));
  const [t, tb] = [0, 1].map((rear) => canvasTex(4096, Math.round(4096 * H / W), (x, w, h) => {
    const u = w / W; x.fillStyle = '#072a60'; x.fillRect(0, 0, w, h); x.fillStyle = '#1457b8'; x.fillRect(0, 0, w, .12 * u); x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    C.months.forEach(([m, a, b, d], i) => { const c = (.6 + ((rear ? n - 1 - i : i) + .5) * P) * u; if (b === max) { x.fillStyle = '#c81d2c'; x.fillRect(c - P / 2 * u + 6, .12 * u, P * u - 12, 3.9 * u); } x.fillStyle = '#fff'; x.font = F(2.0 * u); x.fillText(m, c, 1.86 * u); x.fillStyle = b === max ? '#fff' : d[0] === '−' ? '#ff9aa3' : '#8fd0ff'; x.font = F(1.7 * u); x.fillText(d, c, 3.52 * u); });
    // legend
    x.textAlign = 'left'; x.font = F(1.32 * u, 600); const L = [['2025', '#4d86d0'], ['2026', '#ffffff']], tail = 'тысяч просмотров, внизу изменение за год', q = 1.1 * u, wd = L.reduce((s, [l]) => s + q + .4 * u + x.measureText(l).width + 1.1 * u, 0) + x.measureText(tail).width; let c = (w - wd) / 2;
    for (const [l, col] of L) { x.fillStyle = col; x.fillRect(c, 4.36 * u, q, q); c += q + .4 * u; x.fillStyle = '#fff'; x.fillText(l, c, 5.32 * u); c += x.measureText(l).width + 1.1 * u; } x.fillStyle = '#a9d2ff'; x.fillText(tail, c, 5.32 * u);
  }));
  const side = new THREE.MeshLambertMaterial({ color: '#0c3f8e' }), fm = new THREE.MeshBasicMaterial({ map: t }), bm = new THREE.MeshBasicMaterial({ map: tb }), pl = mesh(new THREE.BoxGeometry(D, H, W), [side, fm, side, side, side, side], false, false); g.add(pl); pl.userData.solid = true;
  const col = (c, e) => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: e }), M = [col('#3f78c4', .3), col('#e9f1fb', .22), col('#d81f30', .5)], bars = [];
  const label = (s, size, c) => { const k = 96, cw = Math.ceil(size * 2.1 * k), ch = Math.ceil(size * k), tx = canvasTex(cw, ch, (x) => { x.fillStyle = c; x.strokeStyle = '#05193a'; x.lineJoin = 'round'; x.lineWidth = ch * .16; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(ch * .98); x.strokeText(s, cw / 2, ch * .84); x.fillText(s, cw / 2, ch * .84); }), o = new THREE.Mesh(new THREE.PlaneGeometry(cw / k, ch / k), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); o.rotation.y = -Math.PI / 2; g.add(o); const rear = new THREE.Mesh(o.geometry, o.material); rear.rotation.y = Math.PI; rear.position.z = -(D * .7 + .16); o.add(rear); o.userData.rear = rear; return o; };
  const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, .5, 0);
  C.months.forEach(([, a, b], i) => {
    const z = -n * P / 2 + (i + .5) * P;
    for (const [v, w, dz, m, size] of [[a, 1.6, -1.2, 0, 1.7], [b, 2.0, .7, b === max ? 2 : 1, 2.5]]) { const o = mesh(unit, M[m], false, false); o.scale.set(D * .7, .01, w); o.position.set(0, H, z + dz); g.add(o); const l = label(String(Math.round(v)), size, m ? '#ffffff' : '#a9d2ff'); l.position.set(-D * .35 - .08, H, z + dz); bars.push({ o, l, h: v * K, i, size, late: m ? .22 : 0 }); }
  });
  return ({ c, b, free }) => {
    const s = free ? 60 : c[1], out = free ? 0 : Math.max(smooth(7.4, 8.6, s), b[6] > 0 ? 1 : 0); g.visible = s > 0 && out < 1; if (!g.visible) return;
    g.position.x = free ? CHART_X : 34; g.scale.set(1, free ? .7 : 1, free ? .7 : 1); pl.material[0] = free ? bm : side;
    pl.position.y = H * (easeOut(s / .55) * (1 - out)) - H / 2;
    for (const q of bars) { const e = clamp((s - .12 - q.i * .075 - q.late) / .8), h = Math.max(.01, q.h * easeOut(e) * (1 - out)); q.o.scale.y = h; q.o.visible = q.l.visible = e > 0 && out < .97; q.o.position.y = pl.position.y + H / 2; q.l.position.y = q.o.position.y + h + q.size * .56; q.l.userData.rear.visible = !!free; q.l.material.opacity = smooth(.5, .9, e) * (1 - smooth(0, .3, out)); }
  };
}

/** One banner, 712 x 1088. */
export function drawPost(x, w, h, p, i) {
  const dark = i % 2 === 0, red = i === 0, ink = dark ? '#ffffff' : '#0b2f6b', sub = red ? '#ffd9dc' : dark ? '#b9dcff' : '#3c5f95';
  x.fillStyle = red ? '#c81d2c' : dark ? '#0d4aa3' : '#f4f6fa'; x.fillRect(0, 0, w, h); x.fillStyle = dark ? '#f4f6fa' : '#0d4aa3'; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26);
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = sub; fit(x, p.tag, 92, w - 70, w / 2, 136, 600); x.fillStyle = ink; fit(x, p.num, 330, w - 70, w / 2, 402); x.fillStyle = sub; fit(x, p.unit, 100, w - 70, w / 2, 506, 600);
  x.fillStyle = sub; x.fillRect(w / 2 - 70, 548, 140, 8); x.fillStyle = ink; const y = 800 - (p.text.length - 1) * 62; p.text.forEach((l, j) => fit(x, l, 126, w - 60, w / 2, y + j * 124)); x.fillStyle = sub; fit(x, p.when, 72, w - 70, w / 2, 1030, 600);
}
