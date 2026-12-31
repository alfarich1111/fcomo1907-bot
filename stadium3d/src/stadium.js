import { THREE, env, rng, pairs, Soup, box, cyl, beam, merge, vcMat, mesh, canvasTex, paint, NOISE, smooth, lerp, F, fit } from './util.js';

const BLUE = '#1457b8', WHITE = '#f3f5f8', CONC = '#c9c5bb', CONC2 = '#aaa69c', RED = '#cf1f2e';
export const OVEST = { rows: 30, cols: 150, pitch: .5, x0: -60, dx: .78, dy: .46, y0: 1.7 };

/** Seat geometry facing +z, ~0.46 m wide. */
function seatGeo(low) {
  const pan = new THREE.BoxGeometry(.45, .07, .4); pan.translate(0, .42, .02);
  const back = new THREE.BoxGeometry(.45, .42, .06); back.rotateX(-.16); back.translate(0, .66, -.2);
  const L = [pan, back]; if (!low) { const leg = new THREE.BoxGeometry(.1, .4, .1); leg.translate(0, .2, -.05); L.push(leg); }
  return merge(L.map((g) => paint(g, '#ffffff')));
}

/** Terrace lofted between a front and a back poly-line (same number of points). */
function terrace(front, back, rows, y0, y1, o = {}) {
  const s = new Soup(), n = front.length, tread = new THREE.Color(o.tread || CONC), riser = new THREE.Color(o.riser || CONC2), seats = [];
  const P = (i, r) => { const t = r / rows; return [lerp(front[i][0], back[i][0], t), lerp(front[i][1], back[i][1], t)]; };
  const dy = (y1 - y0) / rows, flip = o.flip;
  const q = (a, b, c, d, col) => (flip ? s.quad(b, a, d, c, col) : s.quad(a, b, c, d, col));
  for (let r = 0; r < rows; r++) {
    const ya = r === 0 ? 0 : y0 + r * dy, yb = y0 + (r + 1) * dy; let u = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = P(i, r), b = P(i + 1, r), c = P(i + 1, r + 1), d = P(i, r + 1);
      q([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]], riser);
      q([a[0], yb, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], yb, d[1]], tread);
      if (o.seat) { // seats along the middle of the tread
        const m0 = [lerp(a[0], d[0], .55), lerp(a[1], d[1], .55)], m1 = [lerp(b[0], c[0], .55), lerp(b[1], c[1], .55)], l = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
        const fx = a[0] - d[0], fz = a[1] - d[1], ry = Math.atan2(fx, fz);
        for (let w = o.gap / 2; w < l; w += o.gap) { const e = o.seat(u + w, r, i); if (e) seats.push([lerp(m0[0], m1[0], w / l), yb, lerp(m0[1], m1[1], w / l), ry, e]); }
        u += l;
      }
    }
  }
  // sides and back
  for (const [i, f] of [[0, 1], [n - 1, 0]]) for (let r = 0; r < rows; r++) { const a = P(i, r), d = P(i, r + 1), y = y0 + (r + 1) * dy; const A = [a[0], 0, a[1]], D = [d[0], 0, d[1]], D2 = [d[0], y, d[1]], A2 = [a[0], y, a[1]]; (f ? !flip : flip) ? s.quad(D, A, A2, D2, CONC2) : s.quad(A, D, D2, A2, CONC2); }
  if (!o.open) for (let i = 0; i < n - 1; i++) { const a = back[i], b = back[i + 1]; q([b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], y1 + (o.lip || 0), a[1]], [b[0], y1 + (o.lip || 0), b[1]], CONC); if (o.lip) q([a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y1 + o.lip, b[1]], [a[0], y1 + o.lip, a[1]], CONC); }
  return { geo: s.geo(), seats };
}

/** Bitmap of a text for the seat mosaics: 2 = white, 3 = red, 1 = blue. */
export function bitmap(cols, rows, draw) {
  const k = 4, c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#00f'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); draw(x, cols, rows);
  const d = x.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { let R = 0, G = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const p = ((r * k + a) * cols * k + i * k + b) * 4; R += d[p]; G += d[p + 1]; } R /= k * k * 255; G /= k * k * 255; out[r * cols + i] = G > .5 ? 2 : R > .5 ? 3 : 1; }
  return out;
}
const big = (x, s, cx, cy, px, sx = 1, w = 900) => { x.save(); x.translate(cx, cy); x.scale(sx, 1); x.font = F(px, w); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(s, 0, 0); x.restore(); };

export function buildStadium(scene, data) {
  const G = new THREE.Group(); scene.add(G); const upd = [], R = rng(12), conc = vcMat(), solid = [];
  const seatMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const addSeats = (list, colorOf) => {
    const im = new THREE.InstancedMesh(seatGeo(true), seatMat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((s, i) => { o.position.set(s[0], s[1], s[2]); o.rotation.y = s[3]; o.updateMatrix(); im.setMatrixAt(i, o.matrix); c.set(colorOf(s[4])).multiplyScalar(.93 + R() * .12); im.setColorAt(i, c); });
    im.receiveShadow = true; im.layers.set(1); G.add(im); return im;
  };

  // ---- pitch
  {
    const W = 116, H = 78, S = 34, t = canvasTex(W * S, H * S, (x) => {
      x.scale(S, S); x.fillStyle = '#3d7d2a'; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 20; i++) { x.fillStyle = i % 2 ? '#47902f' : '#38772a'; x.fillRect(5.5 + i * 5.25, 0, 5.25, H); }
      x.fillStyle = '#38772a'; x.fillRect(0, 0, 5.5, H); x.fillRect(W - 5.5, 0, 5.5, H);
      x.translate(W / 2, H / 2); x.strokeStyle = '#fbfff8'; x.fillStyle = '#fbfff8'; x.lineWidth = .15; const r = (a, b, c, d) => x.strokeRect(a, b, c, d);
      r(-52.5, -34, 105, 68); x.beginPath(); x.moveTo(0, -34); x.lineTo(0, 34); x.stroke(); x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke();
      const dot = (a, b) => { x.beginPath(); x.arc(a, b, .22, 0, 7); x.fill(); }; dot(0, 0);
      for (const s of [-1, 1]) { r(s > 0 ? 36 : -52.5, -20.16, 16.5, 40.32); r(s > 0 ? 47 : -52.5, -9.16, 5.5, 18.32); dot(s * 41.5, 0); x.beginPath(); const a = Math.acos(5.5 / 9.15); s > 0 ? x.arc(41.5, 0, 9.15, Math.PI - a, Math.PI + a) : x.arc(-41.5, 0, 9.15, -a, a); x.stroke(); for (const q of [-1, 1]) { x.beginPath(); x.arc(s * 52.5, q * 34, 1, 0, 7); x.save(); x.clip(); x.beginPath(); x.arc(s * 52.5, q * 34, .95, s > 0 ? (q > 0 ? Math.PI : Math.PI / 2) : (q > 0 ? -Math.PI / 2 : 0), s > 0 ? (q > 0 ? 1.5 * Math.PI : Math.PI) : (q > 0 ? 0 : Math.PI / 2)); x.stroke(); x.restore(); } }
    });
    t.anisotropy = 16;
    const m = new THREE.MeshLambertMaterial({ map: t }); m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${NOISE}`).replace('#include <map_fragment>', '#include <map_fragment>\nfloat dd=distance(vW,cameraPosition); float g=vn(vW.xz*vec2(16.,22.))*.6+vn(vW.xz*vec2(41.,37.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*g,smoothstep(60.,6.,dd)); diffuseColor.rgb*=.90+.2*vn(vW.xz*.32);');
    };
    const p = mesh(new THREE.PlaneGeometry(W, H), m, false, true); p.rotation.x = -Math.PI / 2; p.position.y = .02; G.add(p);
    solid.push(box(4, .04, 78, -59.8, .02, 0, '#7c7f83'), box(116, .04, 4, 0, .02, 40.6, '#7c7f83'), box(40, .04, 78, 77, .02, 0, '#8f8d86'));
  }

  // ---- goals and nets
  {
    const nt = canvasTex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 256); x.moveTo(0, i * 16); x.lineTo(256, i * 16); x.stroke(); } }); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
    const nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, color: '#dfe6ee' });
    for (const s of [-1, 1]) {
      const x = s * 52.5; for (const z of [-3.66, 3.66]) solid.push(cyl(.07, .07, 2.44, x, 1.22, z, '#ffffff', 8), beam([x + s * 2, 0, z], [x + s * 1.2, 2.44, z], .03, '#dddddd'));
      solid.push(beam([x, 2.44, -3.72], [x, 2.44, 3.72], .07, '#ffffff', 8));
      const f = (w, h, px, py, pz, rx, ry) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * h / 2); const m = new THREE.Mesh(g, nm); m.position.set(px, py, pz); m.rotation.set(rx, ry, 0, 'YXZ'); m.layers.set(1); G.add(m); };
      f(7.32, 2.56, x + s * 1.6, 1.22, 0, s * .32 * -s, s * Math.PI / 2); f(7.32, 1.2, x + s * .6, 2.44, 0, Math.PI / 2, Math.PI / 2); for (const z of [-3.66, 3.66]) f(1.7, 2.44, x + s * .85, 1.22, z, 0, 0);
    }
  }

  // ---- Curva Ovest: one steep concrete stand whose seats flip to a second picture
  const { rows, cols, pitch, x0, dx, dy, y0 } = OVEST, zW = cols * pitch / 2, ovest = {}; {
    const xb = x0 - rows * dx, yT = y0 + rows * dy;
    const pics = [
      bitmap(cols, rows, (x, w, h) => { x.fillStyle = '#fff'; const s = 1.72; big(x, '1', 18, 25.5, 29, s); big(x, '9', 44, 25.5, 29, s); big(x, '0', 106, 25.5, 29, s); big(x, '7', 132, 25.5, 29, s); x.fillStyle = '#f00'; x.fillRect(61, 3, 28, 24); x.fillStyle = '#fff'; x.fillRect(72, 3, 6, 24); x.fillRect(61, 13, 28, 4); }),
      bitmap(cols, rows, (x, w, h) => { x.fillStyle = '#fff'; big(x, '77', w / 2, 28.4, 38, 1.95); }),
      bitmap(cols, rows, (x, w, h) => { x.fillStyle = '#fff'; ['1', '5', '0', '9'].forEach((d, i) => big(x, d, w / 2 + [-29, -10.5, 9, 28.5][i], 26.5, 31, 1.2)); }),
      bitmap(cols, rows, (x) => { x.fillStyle = '#fff'; big(x, '7', 14.5, 27.4, 34, 1.5); big(x, '7', 44.5, 27.4, 34, 1.5); ['1', '5', '0', '9'].forEach((d, i) => big(x, d, 105 + [-29, -10.5, 9, 28.5][i], 26.5, 31, 1.2)); }), // the open stadium: points of the club and subscribers of the channel
    ];
    const seat = (u, r, i) => { const c = Math.min(cols - 1, Math.floor(u / pitch)), a = c % 30; if (a === 0 || a === 29) return 0; if (r > 2 && r < 7 && (Math.abs(c - 30) < 4 || Math.abs(c - 60) < 4 || Math.abs(c - 90) < 4 || Math.abs(c - 120) < 4)) return 0; return { c, r }; };
    const t = terrace([[x0, zW], [x0, -zW]], [[xb, zW], [xb, -zW]], rows, y0, yT, { seat, gap: pitch, lip: 1.5, tread: '#d8d6cf', riser: '#bdbab2' });
    G.add(mesh(t.geo, conc));
    for (const c of [30, 60, 90, 120]) { const z = zW - c * pitch; solid.push(box(3.2, 2.1, 3.6, x0 - 3.9, y0 + 2.2, z, '#dad8d1')); solid.push(box(.1, 1.7, 2.6, x0 - 2.26, y0 + 2.2, z, '#23262b')); }
    const n = t.seats.length, g = seatGeo(true), cA = new Float32Array(n * 3), cB = new Float32Array(n * 3), cC = new Float32Array(n * 3), cD = new Float32Array(n * 3), dl = new Float32Array(n), C = new THREE.Color(), pal = { 1: '#1457b8', 2: '#ffffff', 3: '#d81f30' };
    const im = new THREE.InstancedMesh(g, null, n), o = new THREE.Object3D();
    t.seats.forEach((s, i) => { const { c, r } = s[4], k = (rows - 1 - r) * cols + c, f = .94 + R() * .1; o.position.set(s[0], s[1], s[2]); o.rotation.y = s[3]; o.updateMatrix(); im.setMatrixAt(i, o.matrix); C.set(pal[pics[0][k]]).multiplyScalar(f).toArray(cA, i * 3); C.set(pal[pics[1][k]]).multiplyScalar(f).toArray(cB, i * 3); C.set(pal[pics[2][k]]).multiplyScalar(f).toArray(cC, i * 3); C.set(pal[pics[3][k]]).multiplyScalar(f).toArray(cD, i * 3); dl[i] = c / cols * .62 + r / rows * .16 + R() * .06; });
    g.setAttribute('cA', new THREE.InstancedBufferAttribute(cA, 3)); const at = [cB, cC, cD].map((v) => new THREE.InstancedBufferAttribute(v, 3)); g.setAttribute('cB', at[0]); ovest.picture = (i) => { if (g.attributes.cB !== at[i]) g.setAttribute('cB', at[i]); }; g.setAttribute('dl', new THREE.InstancedBufferAttribute(dl, 1));
    ovest.flip = { value: 0 }; ovest.glow = { value: 0 };
    const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = (s) => {
      s.uniforms.uFlip = ovest.flip; s.uniforms.uGlow = ovest.glow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cA,cB; attribute float dl; uniform float uFlip; varying vec3 vS; varying float vP;')
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nfloat pr=clamp((uFlip-dl)/.16,0.,1.); vS=mix(cA,cB,step(.5,pr)); vP=sin(pr*3.14159); float an=pr*6.28318; mat2 rt=mat2(cos(an),-sin(an),sin(an),cos(an)); objectNormal.yz=rt*objectNormal.yz;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat pr2=clamp((uFlip-dl)/.16,0.,1.); float an2=pr2*6.28318; mat2 r2=mat2(cos(an2),-sin(an2),sin(an2),cos(an2)); transformed.yz=r2*(transformed.yz-vec2(.5,-.1))+vec2(.5,-.1); transformed.y+=sin(pr2*3.14159)*.35;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vS; varying float vP; uniform float uGlow;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vS;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vS*(uGlow*.42+vP*.35);');
    };
    im.material = m; im.receiveShadow = true; im.layers.set(1); G.add(im); ovest.top = yT; ovest.xb = xb; ovest.zW = zW;
    for (let i = 0; i <= 75; i++) { const z = -zW + i; if (i % 3 === 0) solid.push(box(.05, 1.1, .05, xb + .1, yT + 2, z, '#8a8f96')); } solid.push(box(.05, .05, 75, xb + .1, yT + 2.5, 0, '#8a8f96'));
  }

  // ---- Distinti: two tiers, C O + M O
  const distinti = {}; {
    const xa = -55, xe = 53, L = xe - xa, blocks = 6, bw = L / blocks;
    const cu = Math.floor(L / .5), pic = bitmap(cu, 15, (x, w, h) => { const b = w / blocks, s = 1.55; x.fillStyle = '#fff'; ['C', 'O', 0, 'M', 'O'].forEach((ch, i) => { if (ch) big(x, ch, b * (i + .5 + .0) , 13.1, 16, s); }); x.fillStyle = '#f00'; x.fillRect(b * 2.5 - 9, 2, 18, 11); x.fillStyle = '#fff'; x.fillRect(b * 2.5 - 2, 2, 4, 11); x.fillRect(b * 2.5 - 9, 6, 18, 3); });
    const lower = terrace([[xa, -39.5], [xe, -39.5]], [[xa, -47], [xe, -47]], 10, 1.2, 5, { gap: .5, open: true, flip: true, seat: (u) => { const a = u % bw; return a < .6 || a > bw - .6 ? 0 : '#1b62c6'; } });
    const upper = terrace([[xa, -48.4], [xe, -48.4]], [[xa, -59.6], [xe, -59.6]], 15, 5.6, 12.4, { gap: .5, open: true, flip: true, seat: (u, r) => { const a = u % bw; if (a < .6 || a > bw - .6) return 0; const v = pic[(14 - r) * cu + Math.min(cu - 1, Math.floor(u / .5))]; return v === 2 ? '#ffffff' : v === 3 ? '#d81f30' : '#1457b8'; } });
    G.add(mesh(lower.geo, conc), mesh(upper.geo, conc)); addSeats(lower.seats, (c) => c); addSeats(upper.seats, (c) => c);
    solid.push(box(L, .3, 1.6, (xa + xe) / 2, 4.9, -47.7, '#b8b5ac'));
    for (let i = 0; i <= 27; i++) { const x = xa + i * L / 27; solid.push(beam([x, 0, -59.8], [x, 13.8, -59.8], .07, '#9aa0a6'), beam([x, 0, -54], [x, 9, -54], .06, '#9aa0a6')); if (i < 27) solid.push(beam([x, 0, -59.8], [x + 4, 5.5, -59.8], .05, '#9aa0a6'), beam([x + 4, 5.5, -59.8], [x, 11.5, -59.8], .05, '#9aa0a6')); }
    for (const y of [5.5, 11.5, 13.8]) solid.push(beam([xa, y, -59.8], [xe, y, -59.8], .06, '#9aa0a6'));
    Object.assign(distinti, { xa, xe, L, z0: -39.5, z1: -59.6, y0: 1.6, y1: 13 });
  }

  // ---- Curva Monumento: the old concrete horseshoe
  const monu = {}; {
    const P = pairs(data.named['186395398']); const outer = P.slice(0, 20), inner = P.slice(20).reverse(); // both south -> north
    const resample = (A, n) => { const d = [0]; for (let i = 1; i < A.length; i++) d.push(d[i - 1] + Math.hypot(A[i][0] - A[i - 1][0], A[i][1] - A[i - 1][1])); const out = []; for (let i = 0; i < n; i++) { const t = d[d.length - 1] * i / (n - 1); let j = 1; while (j < d.length - 1 && d[j] < t) j++; const f = (t - d[j - 1]) / (d[j] - d[j - 1] || 1); out.push([lerp(A[j - 1][0], A[j][0], f), lerp(A[j - 1][1], A[j][1], f)]); } return out; };
    const sm = (A) => { for (let k = 0; k < 6; k++) A = A.map((p, i) => (i === 0 || i === A.length - 1 ? p : [(A[i - 1][0] + p[0] * 2 + A[i + 1][0]) / 4, (A[i - 1][1] + p[1] * 2 + A[i + 1][1]) / 4])); return A; };
    const n = 49, I = sm(resample(inner, n)), O = sm(resample(outer, n));
    const t = terrace(I, O, 13, 2.2, 9.2, { gap: .52, open: true, flip: true, tread: '#d5cfc1', riser: '#a59f91', seat: (u, r, i) => (r < 1 || r > 11 || i % 8 === 0 || (i > 6 && i < 42) ? 0 : (i % 16 < 8 ? '#f2f4f7' : '#2a69c4')) });
    G.add(mesh(t.geo, conc)); addSeats(t.seats, (c) => c);
    const s = new Soup(), bt = canvasTex(4096, 96, (x, w, h) => { x.fillStyle = '#0a2a5c'; x.fillRect(0, 0, w, h); x.fillStyle = '#eef3fb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 54px "Times New Roman", Tinos, serif`; for (let i = 0; i < 4; i++) x.fillText('IN ITALIA, IN EUROPA, NEL MONDO', w * (i + .5) / 4, h / 2 + 3, w / 4 - 70); });
    const pos = [], uv = [], a = []; let u = 0; const len = O.reduce((q, p, i) => (i ? q + Math.hypot(p[0] - O[i - 1][0], p[1] - O[i - 1][1]) : 0), 0);
    for (let i = 0; i < n - 1; i++) {
      const p = O[i], q = O[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (const f of [0, 1]) { const A = f ? q : p, B = f ? p : q, ua = (f ? u + l : u) / len, ub = (f ? u : u + l) / len; const U = f ? [1 - ua, 1 - ub] : [ua, ub]; pos.push(A[0], 9.2, A[1], B[0], 9.2, B[1], B[0], 11.2, B[1], A[0], 9.2, A[1], B[0], 11.2, B[1], A[0], 11.2, A[1]); uv.push(U[0], 0, U[1], 0, U[1], 1, U[0], 0, U[1], 1, U[0], 1); }
      u += l; if (i % 2 === 0) { solid.push(box(1, 8, .8, p[0], 4, p[1], '#bdb6a6', 0)); solid.push(cyl(.05, .05, 4.2, p[0], 11.2, p[1], '#7d838b', 5)); }
      s.quad([q[0], 6.6, q[1]], [p[0], 6.6, p[1]], [p[0], 9.2, p[1]], [q[0], 9.2, q[1]], '#cfc8b9');
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    G.add(mesh(g, new THREE.MeshLambertMaterial({ map: bt, emissive: '#fff', emissiveMap: bt, emissiveIntensity: .12, side: THREE.FrontSide })), mesh(s.geo(), conc)); Object.assign(monu, { I, O, n });
  }

  // ---- main stand with the white roof
  const trib = {}; {
    const xa = -38, xe = 40, t = terrace([[xe, 42], [xa, 42]], [[xe, 56], [xa, 56]], 17, 1.5, 9.4, { gap: .52, flip: true, open: true, seat: (u, r) => { const a = u % 13; return a < .7 || a > 12.3 ? 0 : (r > 8 && Math.abs(u - 39) < 13 ? '#e9eef5' : '#1b5cc0'); } });
    G.add(mesh(t.geo, conc)); addSeats(t.seats, (c) => c);
    const e = terrace([[80, 48], [xe + 1, 48]], [[80, 59], [xe + 1, 59]], 11, 1.4, 6, { gap: .52, flip: true, seat: (u) => (u % 13 < .7 ? 0 : '#2a69c4') }); G.add(mesh(e.geo, conc)); addSeats(e.seats, (c) => c);
    const brick = '#a8452f', w = '#ecebe6'; solid.push(box(78, 9, 16, 1, 4.5, 66, brick), box(40, 6, 14, 60, 3, 66, brick), box(78, .5, 18, 1, 9.2, 65, w), box(40, .4, 15, 60, 6.1, 66, '#8b8a86'));
    for (let i = 0; i < 13; i++) solid.push(box(3.6, 1.6, .12, -35 + i * 6, 6.4, 74.05, '#2b3640'), box(3.6, 1.8, .12, -35 + i * 6, 2.6, 74.05, '#2b3640'));
    solid.push(box(30, 12, 2.2, 1, 6, 75, w)); for (let i = 0; i < 6; i++) solid.push(box(2.4, 6.5, .2, -10.5 + i * 4.6, 3.6, 76.15, '#2c3138'));
    const nm = canvasTex(1536, 160, (x, W, H) => { x.fillStyle = '#ecebe6'; x.fillRect(0, 0, W, H); x.fillStyle = '#23364f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '20px'; fit(x, 'STADIO SINIGAGLIA', 130, W - 80, W / 2, H / 2 + 8); }); const np = mesh(new THREE.PlaneGeometry(27, 2.8), new THREE.MeshLambertMaterial({ map: nm, emissive: '#fff', emissiveMap: nm, emissiveIntensity: .25 }), false); np.position.set(1, 9.4, 76.15); G.add(np);
    // roof: slightly sloped, ribbed, carried by trusses
    const s = new Soup(), n = 13; for (let i = 0; i < n * 3; i++) { const a = xa - 1 + i * 80 / (n * 3), b = a + 80 / (n * 3), c = i % 3 ? '#f6f7f6' : '#e3e5e4'; s.quad([a, 14.6, 41], [b, 14.6, 41], [b, 12, 62], [a, 12, 62], '#d9dcdc'); s.quad([b, 14.95, 41], [a, 14.95, 41], [a, 12.35, 62], [b, 12.35, 62], c); s.quad([b, 14.6, 41], [a, 14.6, 41], [a, 14.95, 41], [b, 14.95, 41], '#ffffff'); }
    for (const x of [xa - 1, xe + 1]) { s.quad([x, 14.6, 41], [x, 12, 62], [x, 12.35, 62], [x, 14.95, 41], '#ffffff'); s.quad([x, 12, 62], [x, 14.6, 41], [x, 14.95, 41], [x, 12.35, 62], '#ffffff'); }
    const roof = mesh(s.geo(), vcMat()); roof.userData.ghost = true; G.add(roof);
    for (let i = 0; i < 9; i++) { const x = xa + 2 + i * 9.25; solid.push(cyl(.16, .16, 12, x, 6.2, 57, '#dfe3e6', 8), beam([x, 9.5, 57], [x, 14.4, 42.5], .1, '#dfe3e6'), beam([x, 12.6, 57.6], [x, 14.4, 42.5], .1, '#dfe3e6')); for (let j = 1; j < 5; j++) { const f = j / 5; solid.push(beam([x, lerp(9.5, 14.4, f), lerp(57, 42.5, f)], [x, lerp(12.6, 14.4, f - .1), lerp(57.6, 42.5, f - .1)], .06, '#dfe3e6')); } }
    // dug-outs
    for (const c of [-13, 13]) { solid.push(box(11, .3, 2.2, c, .2, 39.6, '#33404e')); const d = new THREE.CylinderGeometry(1.75, 1.75, 11, 20, 1, true, 0, 1.75); d.rotateZ(Math.PI / 2); const m = mesh(d, new THREE.MeshLambertMaterial({ color: '#9cc4ee', transparent: true, opacity: .42, side: THREE.DoubleSide }), false); m.position.set(c, .5, 39.2); m.rotation.x = -1.35; G.add(m); for (let i = 0; i < 12; i++) solid.push(box(.62, .75, .55, c - 5 + i * .91, .75, 39.9, '#0f3f86')); }
    Object.assign(trib, { xa, xe, roofY: 14.95 });
  }

  // ---- supporters' flags on the top rail of Curva Ovest
  {
    const mk = (d) => canvasTex(256, 176, d), T = [mk((x, w, h) => { x.fillStyle = '#1457b8'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h * .4, w, h * .2); }), mk((x, w, h) => { x.fillStyle = '#d3202f'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(w * .4, 0, w * .2, h); x.fillRect(0, h * .36, w, h * .28); }), mk((x, w, h) => { x.fillStyle = '#f4f6fa'; x.fillRect(0, 0, w, h); x.fillStyle = '#1457b8'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(120); x.fillText('1907', w / 2, h / 2 + 8); })];
    ovest.flags = []; [-35, -30.5, -26, 26, 30.5, 35].forEach((z, i) => {
      const m = new THREE.MeshLambertMaterial({ map: T[i % 3], side: THREE.DoubleSide }), ph = i * 1.7; m.onBeforeCompile = (s) => { s.uniforms.uT = env.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; float fx=position.x/4.2; transformed.z+=sin(position.x*1.5-uT*5.+${ph.toFixed(1)})*.42*fx+sin(position.x*.7+position.y-uT*3.2)*.25*fx; transformed.y-=fx*fx*.5;`); };
      const g = new THREE.PlaneGeometry(4.2, 2.9, 14, 4); g.translate(2.1, 0, 0); const f = new THREE.Mesh(g, m); f.position.set(ovest.xb, ovest.top + 6.6, z); f.rotation.y = 1.3 + (i % 2) * .3; G.add(f); ovest.flags.push(f); solid.push(cyl(.06, .07, 7, ovest.xb, ovest.top + 4.6, z, '#dfe3e6', 6));
    });
  }

  // ---- LED boards round the pitch
  {
    const lt = canvasTex(4096, 64, (x, w, h) => { x.fillStyle = '#06265a'; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.font = F(50); const parts = ['COMO 1907', 'ИТОГИ ГОДА', '2026', '@FCOMO1907']; let p = 20, i = 0; while (p < w - 200) { x.fillStyle = i % 2 ? '#8fd0ff' : '#ffffff'; const s = parts[i % 4]; if (p + x.measureText(s).width > w) break; x.fillText(s, p, h / 2 + 3); p += x.measureText(s).width + 62; x.fillStyle = '#e0283a'; x.fillRect(p - 40, 27, 16, 5); x.fillRect(p - 34.5, 21.5, 5, 16); i++; } }); lt.wrapS = THREE.RepeatWrapping;
    const m = new THREE.MeshBasicMaterial({ map: lt }); const B = [[0, -37.6, 106, 0], [-26, 37.6, 26, Math.PI], [0, 37.6, 12, Math.PI], [36, 37.6, 32, Math.PI], [-56.8, 0, 70, Math.PI / 2], [56.8, 0, 70, -Math.PI / 2]];
    for (const [x, z, w, ry] of B) { const g = new THREE.PlaneGeometry(w, .95), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 61); const p = new THREE.Mesh(g, m); p.position.set(x, .55, z); p.rotation.y = ry; G.add(p); solid.push(box(w, 1, .16, x - Math.sin(ry) * .1, .52, z - Math.cos(ry) * .1, '#1b1e24', ry)); }
    upd.push(({ time, k }) => { lt.offset.x = (time * .012) % 1; m.color.setScalar(lerp(.95, 1.25, k)); });
  }

  // ---- floodlight masts
  const lamps = []; {
    const mast = (x, z, h, red) => {
      if (red) for (let i = 0; i < 9; i++) solid.push(cyl(.42 - i * .02, .44 - i * .02, h / 9, x, h / 18 + i * h / 9, z, i % 2 ? '#f4f4f2' : RED, 12));
      else { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) solid.push(beam([x + a * .9, 0, z + b * .9], [x + a * .45, h, z + b * .45], .09, '#9aa1a8')); for (let i = 0; i < 16; i++) { const y = i * h / 16, y2 = y + h / 16; for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) solid.push(beam([x + a * .75, y, z + b * .75], [x + c * .7, y2, z + d * .7], .04, '#9aa1a8')); } }
      const ry = Math.atan2(-x, -z), s = Math.sin(ry), c = Math.cos(ry); for (let r = 0; r < 4; r++) { solid.push(box(5.4, .16, .3, x, h - .6 + r * 1.05, z, '#6b7178', ry)); for (let i = 0; i < 5; i++) { const u = -2.2 + i * 1.1; solid.push(box(.85, .75, .3, x + c * u + s * .3, h - .15 + r * 1.05, z - s * u + c * .3, '#454b52', ry)); lamps.push([x + c * u + s * .62, h - .15 + r * 1.05, z - s * u + c * .62]); } }
    };
    mast(-62, -47, 34, 1); mast(-64, 47, 34, 1); mast(66, 50, 32, 0); mast(68, -55, 32, 0);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flat(), 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uL: { value: 0 }, uPx: { value: 1 } }, vertexShader: 'uniform float uPx; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*2600./-v.z,3.*uPx,70.*uPx); }', fragmentShader: 'uniform float uL; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(.42,.22,d)*3.2+pow(max(1.-d,0.),3.)*.5; gl_FragColor=vec4(vec3(.92,.97,1.)*c*uL,1.); }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; G.add(pt); upd.push(({ flood, px }) => { m.uniforms.uL.value = flood; m.uniforms.uPx.value = px; });
  }
  G.add(mesh(merge(solid), conc));
  return { G, ovest, distinti, monu, trib, update: (s) => upd.forEach((f) => f(s)) };
}
