import { THREE, env, Soup, box, cyl, beam, merge, vcMat, mesh, canvasTex, NOISE, smooth, lerp, clamp, F, fit } from '../../stadium3d/src/util.js';

// St James' Park. +x Leazes End, -x Gallowgate End, -z Milburn Stand, +z East Stand.
// Milburn and Leazes: two tiers with a row of boxes between them under one glass roof, hung 64 m out from the back without a single post.
// The other two sides are low: one tier, a flat roof with a pale fascia, and the town looking in over the top.
const BLACK = '#15171b', WHITE = '#f5f6f7', CONC = '#c3c5c6', RISER = '#999da1', STEEL = '#565b61', DARK = '#33373d', CREAM = '#e9e5da';
export const PITCH = .5; // seats, m
const PAL = { white: [248, 249, 250], black: [18, 19, 23], light: [150, 155, 162], dark: [44, 47, 55], pale: [128, 133, 141] };

/** One picture in seats, drawn big and sampled once per seat: white (red channel) on black. */
function picture(cols, rows, draw) {
  const k = 5, c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.fillStyle = '#f00'; draw(x, cols, rows);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  return canvasTex(cols, rows, (y) => { const o = y.createImageData(cols, rows); for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { let R = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) R += d[((r * k + a) * cols * k + i * k + b) * 4]; const q = R > 122 * k * k ? PAL.white : PAL.black, p = (r * cols + i) * 4; o.data[p] = q[0]; o.data[p + 1] = q[1]; o.data[p + 2] = q[2]; o.data[p + 3] = 255; } y.putImageData(o, 0, 0); });
}
/** Letters for a tier of 13 rows, seat by seat: a font drawn this small is unreadable. Every letter stands in a block of ten seats, two of them stairs. */
const GLYPH = { '5': '###### ##.... ##.... #####. ....## ....## ....## ....## ##..## .####.', '1': '..##.. .###.. ####.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ######', 'O‘': '.###..## ##.##.## ##.##.#. ##.##... ##.##... ##.##... ##.##... ##.##... ##.##... .###....', 'O': '.####. ##..## ##..## ##..## ##..## ##..## ##..## ##..## ##..## .####.', 'Y': '##..## ##..## ##..## ##..## .####. ..##.. ..##.. ..##.. ..##.. ..##..', 'I': '..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##.. ..##..', 'N': '##..## ###.## ###.## ###### ##.### ##.### ##..## ##..## ##..## ##..##', 'D': '#####. ##..## ##..## ##..## ##..## ##..## ##..## ##..## ##..## #####.', 'A': '.####. ##..## ##..## ##..## ##..## ###### ##..## ##..## ##..## ##..##', 'B': '#####. ##..## ##..## ##..## #####. ##..## ##..## ##..## ##..## #####.', 'U': '##..## ##..## ##..## ##..## ##..## ##..## ##..## ##..## ##..## .####.', 'C': '.####. ##..## ##.... ##.... ##.... ##.... ##.... ##.... ##..## .####.', 'H': '##..## ##..## ##..## ##..## ###### ##..## ##..## ##..## ##..## ##..##' };
const letters = (cols, rows, L, top) => canvasTex(cols, rows, (y) => { y.fillStyle = `rgb(${PAL.black})`; y.fillRect(0, 0, cols, rows); y.fillStyle = `rgb(${PAL.white})`; L.forEach((ch, i) => { const g = GLYPH[ch]?.split(' '); if (!g) return; const x0 = cols / 2 + (i - (L.length - 1) / 2) * 10 - g[0].length / 2; g.forEach((line, r) => [...line].forEach((q, j) => { if (q === '#') y.fillRect(x0 + j, top + r, 1, 1); })); }); });
/** The seats as they are: a colour for every row, counted from the front. */
const plainSeats = (rows, colour) => canvasTex(4, rows, (y) => { for (let r = 0; r < rows; r++) { y.fillStyle = `rgb(${PAL[colour(r)]})`; y.fillRect(0, rows - 1 - r, 4, 1); } });
/** Letters at equal steps, so that the stairways pass between them: base line in rows from the top, step in seats. */
const word = (x, L, cx, base, px, sx, step) => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(px); L.forEach((ch, i) => { x.save(); x.translate(cx + (i - (L.length - 1) / 2) * step, base); x.scale(sx, 1); x.fillText(ch, 0, 0); x.restore(); }); };

function seatMaterial(cols, rows, block, A, B, shift = 0) {
  const nearest = (t) => { if (t) { t.magFilter = THREE.NearestFilter; t.anisotropy = 8; } return t; };
  const u = { uA: { value: nearest(A) }, uB: { value: nearest(B || A) }, uFlip: { value: 0 }, uGlow: { value: 0 }, uN: { value: new THREE.Vector4(cols, rows, block, PITCH) }, uO: { value: shift * block } }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; uniform sampler2D uA,uB; uniform float uFlip,uGlow,uO; uniform vec4 uN; ${NOISE}`)
      .replace('#include <color_fragment>', `
        float su=vA.x/uN.w, id=floor(su), f=fract(su), fw=fwidth(su); vec2 sm=vec2(su/uN.x+.5,(vA.z+.5)/uN.y), cell=vec2((id+.5)/uN.x+.5,sm.y), gx=dFdx(sm), gy=dFdy(sm);
        float bl=mod(vA.x-uO,uN.z); if(bl<.62||bl>uN.z-.62) discard; if(fw<.45&&(f<.07||f>.93)) discard;
        float pr=clamp((uFlip-(cell.x*.62+cell.y*.16+h21(vec2(id,vA.z))*.06))/.16,0.,1.), sq=abs(cos(pr*3.14159)); if(vA.w>.5&&abs(vA.y-.5)*2.>sq) discard;
        vec3 st=mix(textureGrad(uA,cell,gx,gy).rgb,textureGrad(uB,cell,gx,gy).rgb,step(.5,pr))*(.9+.16*h21(vec2(id,vA.z+3.))); st*=mix(1.,.80,smoothstep(.45,.15,fw)*smoothstep(.75,1.,vA.y)*vA.w); diffuseColor.rgb*=st;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=st*(uGlow*.42+sin(pr*3.14159)*.3);');
  };
  return { m, u };
}

/** A tier between a front and a back line, both given from left to right as seen from the pitch. Steps, stairways, and rows of seats as strips cut into seats by the shader. */
export function tier(front, back, rows, y0, y1, o = {}) {
  const s = new Soup(), q = new Soup(), n = front.length, tread = new THREE.Color(o.tread || CONC), riser = new THREE.Color(o.riser || RISER), nose = new THREE.Color('#e9edf0'), W = new THREE.Color('#fff'), bl = o.block || 9, sh = o.shift || 0, dy = (y1 - y0) / rows;
  const P = (i, t) => [lerp(front[i][0], back[i][0], t), lerp(front[i][1], back[i][1], t)];
  for (let r = 0; r < rows; r++) {
    const ya = r ? y0 + r * dy : o.base ?? 0, yb = y0 + (r + 1) * dy; let len = 0; const L = []; for (let i = 0; i < n - 1; i++) { const a = P(i, (r + .6) / rows), b = P(i + 1, (r + .6) / rows), l = Math.hypot(b[0] - a[0], b[1] - a[1]); L.push(l); len += l; } let u = -len / 2;
    for (let i = 0; i < n - 1; i++) {
      const a = P(i, r / rows), b = P(i + 1, r / rows), c = P(i + 1, (r + 1) / rows), d = P(i, (r + 1) / rows), at = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
      s.quad([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]], riser); s.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], yb, d[1]], tread);
      const e = u + L[i], m0 = at(a, d, .34), m1 = at(b, c, .34), p0 = at(a, d, .74), p1 = at(b, c, .74), k0 = at(a, d, .84), k1 = at(b, c, .84);
      q.quad([m0[0], yb + .43, m0[1]], [m1[0], yb + .43, m1[1]], [p1[0], yb + .40, p1[1]], [p0[0], yb + .40, p0[1]], W, [[u, 0, r, 0], [e, 0, r, 0], [e, 1, r, 0], [u, 1, r, 0]]);
      q.quad([p0[0], yb + .36, p0[1]], [p1[0], yb + .36, p1[1]], [k1[0], yb + .86, k1[1]], [k0[0], yb + .86, k0[1]], W, [[u, 0, r, 1], [e, 0, r, 1], [e, 1, r, 1], [u, 1, r, 1]]);
      // the stairs: a light nose on every step
      for (let g = (Math.ceil((u - .5) / bl - sh) + sh) * bl; g < e + .5; g += bl) { const g0 = Math.max(0, (g - .5 - u) / L[i]), g1 = Math.min(1, (g + .5 - u) / L[i]); if (g1 <= g0) continue; const A = at(a, b, g0), B = at(a, b, g1), D = at(d, c, g0), E = at(d, c, g1), M0 = at(A, D, .45), M1 = at(B, E, .45), up = yb - dy / 2; s.quad([A[0], yb + .012, A[1]], [B[0], yb + .012, B[1]], [M1[0], yb + .012, M1[1]], [M0[0], yb + .012, M0[1]], nose); if (r) s.quad([A[0], ya, A[1]], [B[0], ya, B[1]], [B[0], up + .02, B[1]], [A[0], up + .02, A[1]], nose); }
      u = e;
    }
  }
  const wall = new THREE.Color(o.wall || '#8a9099'), low = o.floor ?? 0;
  for (const i of [0, n - 1]) for (let r = 0; r < rows; r++) { const a = P(i, r / rows), d = P(i, (r + 1) / rows), y = y0 + (r + 1) * dy; s.quad([a[0], low, a[1]], [d[0], low, d[1]], [d[0], y, d[1]], [a[0], y, a[1]], wall); }
  for (let i = 0; i < n - 1; i++) { const a = back[i], b = back[i + 1], y = y1 + (o.lip || 0); s.quad([b[0], low, b[1]], [a[0], low, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], wall); }
  return { geo: s.geo(), seats: q.geo(), rows };
}

// ---- the roofs. Stations go round the ground: f = point on the edge over the pitch, b = point at the back, y = heights at the edge, in the middle and at the back
const along = (n, a, b) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));
const HI = [47, 43.6, 40], I0 = [58, -41.5];
const HIGH = [
  ...along(14, -58, 58).map((x) => ({ f: [x, -41.5], b: [x, -103] })),
  ...[[69, -103], [80, -102], [91, -97], [101, -89], [110, -79], [118, -68], [124, -56]].map((b) => ({ f: I0, b })),
  ...along(10, -41.5, 41).map((z) => ({ f: [58, z], b: [128, z] })),
].map((s) => ({ ...s, y: HI }));
const LOWR = [
  ...[[-59, -82, 0], [-71, -82, .2], [-81, -77, .4], [-90, -69, .6], [-98, -57, .8]].map(([x, z, k]) => ({ f: [-59, -41.5], b: [x, z], y: [26.2, lerp(28, 31.5, k), lerp(26, 28, k)] })),
  ...along(10, -41.5, 41.5).map((z) => ({ f: [-59, z], b: [-106, z], y: [26.2, 31.5, 28] })),
  ...[[-98, 48, .2], [-91, 55, .4], [-82, 62, .65], [-71, 67, .85]].map(([x, z, k]) => ({ f: [-59, 41.5], b: [x, z], y: [26.2, lerp(31.5, 26.9, k), lerp(28, 27.2, k)] })),
  ...along(14, -59, 58).map((x) => ({ f: [x, 41.5], b: [x, 69], y: [26.2, 26.9, 27.2] })),
  ...[[68, 67.5], [77, 63], [84, 56], [88, 48], [90, 42]].map(([x, z]) => ({ f: [58, 41.5], b: [x, z], y: [26.2, 26.9, 27.2] })),
];
const at3 = (s, t, d = 0) => [lerp(s.f[0], s.b[0], t), (t < .5 ? lerp(s.y[0], s.y[1], t * 2) : lerp(s.y[1], s.y[2], t * 2 - 1)) + d, lerp(s.f[1], s.b[1], t)];
/** Points of light on the two high edges and the two low ones. */
const EDGES = { milburn: [[-57, -41.5], [57, -41.5]], leazes: [[58, -40], [58, 40]], gallowgate: [[-59, -40], [-59, 40]], east: [[-57, 41.5], [57, 41.5]] };

export function buildStadium(scene) {
  const G = new THREE.Group(); scene.add(G); const upd = [], conc = vcMat({ side: THREE.DoubleSide }), solid = [], glows = [], glass = [], skin = new Soup();
  const add = (front, back, rows, y0, y1, o = {}) => { const t = tier(front, back, rows, y0, y1, o); G.add(mesh(t.geo, conc)); const cols = o.cols || 200, { m, u } = seatMaterial(cols, rows, o.block || 8, o.a, o.b, o.shift), p = new THREE.Mesh(t.seats, m); p.receiveShadow = true; p.layers.set(1); p.userData.ghost = true; G.add(p); glows.push(u); return u; };
  /** an upright band along a line of points */
  const band = (P, y0, y1, c, s = skin) => { const k = new THREE.Color(c); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1]; s.quad([a, y0, b], [d, y0, e], [d, y1, e], [a, y1, b], k); } };
  const shelf = (P, Q, y, c, y2 = y) => { const k = new THREE.Color(c); for (let i = 0; i < P.length - 1; i++) skin.quad([P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]], [Q[i + 1][0], y2, Q[i + 1][1]], [Q[i][0], y2, Q[i][1]], k); };

  // ---- pitch and its surround
  {
    const W = 114, H = 78, S = 34, t = canvasTex(W * S, H * S, (x) => {
      x.scale(S, S); x.fillStyle = '#3a7a2b'; x.fillRect(0, 0, W, H); const n = 18, a = 105 / n; for (let i = -1; i <= n; i++) { x.fillStyle = i % 2 ? '#4a9433' : '#387a2b'; x.fillRect(4.5 + i * a, 0, a, H); }
      x.translate(W / 2, H / 2); x.strokeStyle = '#fbfff8'; x.fillStyle = '#fbfff8'; x.lineWidth = .15; const r = (a, b, c, d) => x.strokeRect(a, b, c, d), X = 52.5, Z = 34;
      r(-X, -Z, 2 * X, 2 * Z); x.beginPath(); x.moveTo(0, -Z); x.lineTo(0, Z); x.stroke(); x.beginPath(); x.arc(0, 0, 9.15, 0, 7); x.stroke(); const dot = (a, b) => { x.beginPath(); x.arc(a, b, .22, 0, 7); x.fill(); }; dot(0, 0);
      for (const s of [-1, 1]) { r(s > 0 ? X - 16.5 : -X, -20.16, 16.5, 40.32); r(s > 0 ? X - 5.5 : -X, -9.16, 5.5, 18.32); dot(s * (X - 11), 0); x.beginPath(); const a = Math.acos(5.5 / 9.15); s > 0 ? x.arc(X - 11, 0, 9.15, Math.PI - a, Math.PI + a) : x.arc(-X + 11, 0, 9.15, -a, a); x.stroke(); for (const q of [-1, 1]) { x.save(); x.beginPath(); x.rect(-X, -Z, 2 * X, 2 * Z); x.clip(); x.beginPath(); x.arc(s * X, q * Z, 1, 0, 7); x.stroke(); x.restore(); } }
    });
    const m = new THREE.MeshLambertMaterial({ map: t }); m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${NOISE}`).replace('#include <map_fragment>', '#include <map_fragment>\nfloat dd=distance(vW,cameraPosition); float g=vn(vW.xz*vec2(16.,22.))*.6+vn(vW.xz*vec2(41.,37.))*.4; diffuseColor.rgb*=mix(1.,.62+.76*g,smoothstep(60.,6.,dd)); diffuseColor.rgb*=.90+.2*vn(vW.xz*.32);');
    };
    const p = mesh(new THREE.PlaneGeometry(W, H), m, false, true); p.rotation.x = -Math.PI / 2; p.position.y = .03; G.add(p); for (const s of [-1, 1]) solid.push(box(2.4, .04, 82, s * 57.8, 0, 0, '#5b7f57'), box(113.2, .04, 2.4, 0, 0, s * 39.8, '#5b7f57'));
  }
  { // goals and nets
    const nt = canvasTex(256, 256, (x) => { x.clearRect(0, 0, 256, 256); x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, 256); x.moveTo(0, i * 16); x.lineTo(256, i * 16); x.stroke(); } }); nt.wrapS = nt.wrapT = THREE.RepeatWrapping;
    const nm = new THREE.MeshBasicMaterial({ map: nt, transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false, color: '#dfe6ee' });
    for (const s of [-1, 1]) {
      const x = s * 52.5; for (const z of [-3.66, 3.66]) solid.push(cyl(.07, .07, 2.44, x, 1.22, z, '#ffffff', 8), beam([x + s * 2, 0, z], [x + s * 1.2, 2.44, z], .03, '#dddddd')); solid.push(beam([x, 2.44, -3.72], [x, 2.44, 3.72], .07, '#ffffff', 8));
      const f = (w, h, px, py, pz, rx, ry) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * h / 2); const m = new THREE.Mesh(g, nm); m.position.set(px, py, pz); m.rotation.set(rx, ry, 0, 'YXZ'); m.layers.set(1); G.add(m); };
      f(7.32, 2.56, x + s * 1.6, 1.22, 0, -.32, s * Math.PI / 2); f(7.32, 1.2, x + s * .6, 2.44, 0, Math.PI / 2, Math.PI / 2); for (const z of [-3.66, 3.66]) f(1.7, 2.44, x + s * .85, 1.22, z, 0, 0);
    }
  }

  // ---- the bowl: a front part of light seats, a passage, a long rake of dark seats with light ones on top; the corners are filled
  const XW = 50, ZW = 32, st = { south: {}, north: {} }, C = 128, low = plainSeats(13, (r) => (r < 9 ? 'light' : 'dark')), rake = plainSeats(33, (r) => (r < 18 ? 'dark' : 'pale')), dark = plainSeats(33, (r) => (r < 5 ? 'light' : 'dark')), eastS = plainSeats(25, (r) => (r < 3 ? 'light' : 'dark')), upS = plainSeats(18, () => 'pale');
  const LOW = [1.1, 6.6], MID = [7.7, 21.8], arc = (sx, sz, x1, z1, n = 11) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * Math.PI / 2; return [sx * (XW + (x1 - XW) * Math.sin(a)), sz * (ZW + (z1 - ZW) * Math.cos(a))]; }); // from the side round to the end
  const side = (z) => (z < 0 ? [[-XW, z], [XW, z]] : [[XW, z], [-XW, z]]), end = (x) => (x > 0 ? [[x, -ZW], [x, ZW]] : [[x, ZW], [x, -ZW]]), M = { base: 6.7, floor: 5.8, block: 8 };
  {
    const text = (rows, L, base, px, sx, step) => picture(C, rows, (x) => word(x, L, C / 2, base, px, sx, step));
    add(side(-39.2), side(-48.8), 13, ...LOW, { a: low, block: 100 / 13 }); add(side(-49.6), side(-73.4), 33, ...MID, { ...M, a: rake, block: 100 / 13 });
    add(side(39.2), side(48.8), 13, ...LOW, { a: low, block: 100 / 13 }); add(side(49.6), side(67.6), 25, 7.7, 18.4, { ...M, a: eastS, block: 100 / 13, lip: 6 });
    st.south.low = add(end(-56.8), end(-66.4), 13, ...LOW, { a: low, cols: C, block: 5, shift: .5, b: letters(C, 13, ['5', '1', '', 'O‘', 'Y', 'I', 'N', 'D', 'A'], 2) });
    st.south.mid = add(end(-67.2), end(-91), 33, ...MID, { ...M, a: dark, cols: C, b: text(33, ['8', '4', '', 'G', 'O', 'L'], 29.6, 38, .86, 16) });
    st.north.low = add(end(56.8), end(66.4), 13, ...LOW, { a: low, cols: C, block: 5, b: letters(C, 13, [...'OBUNACHI'], 2) });
    st.north.mid = add(end(67.2), end(91), 33, ...MID, { ...M, a: rake, cols: C, shift: .5 }); st.subs = (n) => { const L = [...String(n)], t = text(33, L, 29.6, 38, L.length > 3 ? 1.1 : 1.24, L.length > 3 ? 24 : 32); t.magFilter = THREE.NearestFilter; st.north.mid.uB.value = t; };
    for (const [sx, sz, z1, a, y1] of [[1, -1, 73.4, rake, 21.8], [-1, -1, 73.4, dark, 21.8], [1, 1, 67.6, dark, 20.1], [-1, 1, 67.6, dark, 20.1]]) { const flip = sx * sz > 0, f = (P) => (flip ? P.reverse() : P); add(f(arc(sx, sz, 56.8, 39.2)), f(arc(sx, sz, 66.4, 48.8)), 13, ...LOW, { a: low, block: 7.4 }); add(f(arc(sx, sz, 67.2, 49.6)), f(arc(sx, sz, 91, z1)), 33, MID[0], y1, { ...M, a, lip: sz > 0 || sx < 0 ? 4 : 0 }); }
    // white rail in front of the passage, mouths of the stairways
    const ring = (x, z) => [[-XW, -z], [XW, -z], ...arc(1, -1, x, z), [x, ZW], ...arc(1, 1, x, z).reverse(), [-XW, z], ...arc(-1, 1, x, z), [-x, -ZW], ...arc(-1, -1, x, z).reverse()];
    for (const y of [7.1, 7.7]) { const P = ring(66.9, 49.3); for (let i = 0; i < P.length - 1; i++) if (Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]) > .1) solid.push(beam([P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]], .07, '#eef0f2', 5)); }
    const mouth = (x, y, z, ry) => solid.push(box(3.4, 1.7, 3, x, y, z, '#dfe1e2', ry), box(2.3, 1.5, .2, x - Math.sin(ry) * -1.46, y - .1, z + Math.cos(ry) * 1.46, '#1a1d22', ry)); for (const x of [-38.5, -23.1, -7.7, 7.7, 23.1, 38.5]) { mouth(x, 13.2, -58.6, 0); mouth(x, 12.4, 57.4, Math.PI); } for (const x of [-1, 1]) for (const z of [-28, 28]) mouth(x * 76.4, 13, z, -x * Math.PI / 2);
  }

  // ---- Milburn and Leazes: boxes, then the upper tier bending round the corner
  const bend = (x1, z1, n = 13) => arc(1, -1, x1, z1, n), upF = [[-56, -72.6], ...bend(90.2, 72.6), [90.2, 41]], upB = [[-56, -87.4], ...bend(104.8, 87.4), [104.8, 41]], boxP = [[-56, -75.2], ...bend(92.8, 75.2), [92.8, 41]];
  {
    const cols = 128, b = picture(cols, 18, (x) => word(x, [...'KANALDA'], cols / 2, 15.6, 20, 1.36, 14)), o = { base: 27.2, floor: 26.2, lip: 1.2, wall: '#6d7278' }, Y = [28, 37];
    add([[-56, -72.6], [50, -72.6]], [[-56, -87.4], [50, -87.4]], 18, ...Y, { ...o, a: upS, block: 106 / 14 }); add(bend(90.2, 72.6), bend(104.8, 87.4), 18, ...Y, { ...o, a: upS, block: 7.6 }); st.north.up = add(end(90.2), end(104.8), 18, ...Y, { ...o, a: upS, cols, block: 7, b, shift: .5 }); add([[90.2, 32], [90.2, 41]], [[104.8, 32], [104.8, 41]], 18, ...Y, { ...o, a: upS, block: 9 });
    band(upF.map(([x, z]) => [x - (x > 60 ? .1 : 0), z + .1]), 25.7, 28.2, WHITE); shelf([[-56, -73.4], ...bend(91, 73.4), [91, 41]], boxP, 21.8, '#a9adb0'); shelf(upF, boxP, 25.75, '#d5d8da'); shelf(upB, HIGH.length ? [[-56, -103], ...bend(127.6, 103), [127.6, 41]] : upB, 37.4, '#8e9397');
    for (let i = 0; i < boxP.length - 1; i++) { const [a, c] = boxP[i], [d, e] = boxP[i + 1], l = Math.hypot(d - a, e - c), ry = -Math.atan2(e - c, d - a), n = Math.max(1, Math.round(l / 4)); glass.push([l, 3.4, (a + d) / 2, 23.8, (c + e) / 2, ry]); for (let k = 0; k <= n; k++) solid.push(box(.2, 3.9, .3, lerp(a, d, k / n), 23.7, lerp(c, e, k / n) + (ry ? 0 : .1), '#e6e9eb', ry)); }
    glass.push([60, 2.2, -92.4, 23.6, 0, Math.PI / 2]); solid.push(box(1.8, .3, 62, -92, 22.2, 0, '#d9dcde'), box(.3, .4, 62, -92.2, 24.8, 0, '#e6e9eb')); // the boxes on top of the Gallowgate End
  }

  // ---- the great roof: dark ribs, white slats and glass between them, a lattice along the edge, lattice walls at both ends
  const halo = [], lamp = []; {
    const pane = new Soup(), ribs = new Soup(), L = [], W = '#eef0f1', dk = new THREE.Color('#474c53'), N = HIGH.length;
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 8; j++) { const a = HIGH[i], b = HIGH[i + 1], t = j / 8, u = (j + 1) / 8, lab = 62; const q = [at3(a, t), at3(b, t), at3(b, u), at3(a, u)]; pane.quad(...q, '#dfe8ee', [[i, t * lab, 0, 0], [i + 1, t * lab, 0, 0], [i + 1, u * lab, 0, 0], [i, u * lab, 0, 0]]); }
    for (let i = 0; i < N; i++) { const s = HIGH[i], dx = s.b[0] - s.f[0], dz = s.b[1] - s.f[1], l = Math.hypot(dx, dz), nx = -dz / l * .34, nz = dx / l * .34; for (let j = 0; j < 6; j++) { const t = .02 + j / 6 * .97, u = .02 + (j + 1) / 6 * .97, a = at3(s, t), b = at3(s, u), da = lerp(.9, 2.6, t), db = lerp(.9, 2.6, u); for (const k of [-1, 1]) ribs.quad([a[0] + nx * k, a[1], a[2] + nz * k], [b[0] + nx * k, b[1], b[2] + nz * k], [b[0] + nx * k, b[1] - db, b[2] + nz * k], [a[0] + nx * k, a[1] - da, a[2] + nz * k], dk); ribs.quad([a[0] - nx, a[1] - da, a[2] - nz], [a[0] + nx, a[1] - da, a[2] + nz], [b[0] + nx, b[1] - db, b[2] + nz], [b[0] - nx, b[1] - db, b[2] - nz], dk); } }
    for (let j = 1; j <= 9; j++) for (let i = 0; i < N - 1; i++) { const t = j / 9; L.push(beam(at3(HIGH[i], t, -.35), at3(HIGH[i + 1], t, -.35), j === 9 ? .4 : .13, W, 4)); }
    // the lattice over the edge: a three-sided girder of white tubes
    for (const [[ax, az], [bx, bz]] of [EDGES.milburn, EDGES.leazes].map(([a, b], i) => (i ? [I0, [58, 41]] : [[-58, -41.5], I0]))) { const n = 34, side = bx === ax, off = (t, d, y) => [lerp(ax, bx, t) + (side ? d : 0), y, lerp(az, bz, t) - (side ? 0 : d)]; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, m = (t + u) / 2; L.push(beam(off(t, 0, 47.1), off(u, 0, 47.1), .3, W, 6), beam(off(t, 3.2, 46.9), off(u, 3.2, 46.9), .24, W, 5), beam(off(t, 1.5, 50), off(u, 1.5, 50), .26, W, 5)); for (const d of [0, 3.2]) L.push(beam(off(t, d, 47), off(m, 1.5, 50), .11, W, 4), beam(off(m, 1.5, 50), off(u, d, 47), .11, W, 4)); L.push(beam(off(t, 0, 47.1), off(t, 3.2, 46.9), .1, W, 4)); lamp.push(off(m, .4, 46.2)); halo.push(beam(off(t, -.25, 46.7), off(u, -.25, 46.7), .16, '#ffffff', 4)); } }
    // lattice walls: glass above, plain below where the building stands
    const pn = new Soup(); for (const [s, dir] of [[HIGH[0], [0, 1]], [HIGH[N - 1], [1, 0]]]) {
      const P = (t, y) => { const q = at3(s, t); return [q[0] + (dir[1] ? -.4 : 0), y, q[2] + (dir[0] ? .4 : 0)]; }, topY = (t) => at3(s, t)[1] - .4, lowY = (t) => (t < .5 ? 26.4 : lerp(27.5, 38.4, clamp((t - .5) / .26))), n = 13; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, a = [lowY(t), topY(t)], b = [lowY(u), topY(u)], h = (y0, y1, k) => lerp(y0, y1, k); pn.quad(P(t, a[0]), P(u, b[0]), P(u, b[1]), P(t, a[1]), '#cfe0ea'); L.push(beam(P(t, a[0]), P(t, a[1]), .16, W, 5)); const m = Math.max(1, Math.round((a[1] - a[0]) / 4.6)); for (let k = 0; k <= m; k++) L.push(beam(P(t, h(...a, k / m)), P(u, h(...b, k / m)), .12, W, 4)); for (let k = 0; k < m; k++) L.push(beam(P(t, h(...a, k / m)), P(u, h(...b, (k + 1) / m)), .08, W, 4), beam(P(u, h(...b, k / m)), P(t, h(...a, (k + 1) / m)), .08, W, 4)); if (t > .49) skin.quad(P(t, 0), P(u, 0), P(u, b[0]), P(t, a[0]), new THREE.Color('#8b9095')); }
      for (const d of [0, 2.4]) L.push(beam(P(d / 62, 24), P(d / 62, 49), .3, W, 6)); for (let y = 25; y < 47; y += 2.4) L.push(beam(P(0, y), P(2.4 / 62, y + 1.2), .1, W, 4), beam(P(2.4 / 62, y + 1.2), P(0, y + 2.4), .1, W, 4));
    }
    const pm = vcMat({ side: THREE.DoubleSide, transparent: true, depthWrite: false }); pm.onBeforeCompile = (s) => { s.uniforms.uK = env.k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vA; uniform float uK;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat sl=mix(.55,step(.42,fract(vA.y*.62)),clamp(1.15-fwidth(vA.y*.62)*3.2,0.,1.)), rw=max(.05,fwidth(vA.x)*.8), rb=smoothstep(.5-rw,.5-rw*.4,abs(fract(vA.x)-.5)); diffuseColor.rgb*=mix(.55,1.05,sl)*(1.-.72*rb); diffuseColor.a=mix(mix(.26,.86,sl),.96,rb);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.52,.62,.74)*mix(.35,1.,sl)*(1.-.7*rb)*smoothstep(.3,.85,uK)*(1.-.45*smoothstep(10.,62.,vA.y));'); };
    const gm = vcMat({ side: THREE.DoubleSide, transparent: true, opacity: .2, depthWrite: false, emissive: '#9fc4e6', emissiveIntensity: 0 }); upd.push(({ k }) => { gm.emissiveIntensity = .55 * smooth(.3, .85, k); });
    const a = mesh(pane.geo(), pm, false, false), b = mesh(ribs.geo(), conc, true, false), c = mesh(merge(L), vcMat({ emissive: '#ffffff', emissiveIntensity: 0 }), true, false), d = mesh(pn.geo(), gm, false, false); upd.push(({ k }) => { c.material.emissiveIntensity = .16 * smooth(.3, .85, k); }); for (const o of [a, b, c, d]) { o.userData.ghost = true; G.add(o); }
  }

  // ---- the low roofs of the Gallowgate End and the East Stand: pale on top, dark underneath, a cream fascia
  const FRONT = [[-59, -41.5], [-59, 41.5], [58, 41.5]]; {
    const top = new Soup(), L = [], c1 = new THREE.Color('#c6cacc'), c2 = new THREE.Color('#bcc0c3'), un = new THREE.Color('#33363b'), n = LOWR.length;
    for (let i = 0; i < n - 1; i++) for (const [t, u] of [[0, .25], [.25, .5], [.5, .75], [.75, 1]]) { const a = LOWR[i], b = LOWR[i + 1]; top.quad(at3(a, t), at3(b, t), at3(b, u), at3(a, u), i % 2 ? c1 : c2); top.quad(at3(a, t, -1.1), at3(a, u, -1.1), at3(b, u, -1.1), at3(b, t, -1.1), un); }
    for (let i = 0; i < n; i++) { const s = LOWR[i]; L.push(beam(at3(s, 0, -2.2), at3(s, .5, -1.7), .3, '#43474d', 4), beam(at3(s, .5, -1.7), at3(s, 1, -1.6), .3, '#43474d', 4)); }
    band(FRONT, 23.4, 26.4, CREAM); band(FRONT.map(([x, z]) => [x + (x < 0 ? .02 : 0), z - .02]), 23.1, 23.5, DARK); shelf(FRONT, FRONT.map(([x, z]) => [x - (x < 0 ? .8 : 0), z + .8]), 26.4, CREAM);
    // black girder on top of the Gallowgate roof
    for (let i = 0; i < 14; i++) { const z = -45.5 + i * 6.5, y0 = 31.6, y1 = 36.6, x = -82.5; L.push(beam([x, y1, z], [x, y1, z + 6.5], .28, '#24272c', 5), beam([x, y0, z], [x, y1, z], .2, '#24272c', 5), beam([x, i % 2 ? y0 : y1, z], [x, i % 2 ? y1 : y0, z + 6.5], .2, '#24272c', 5), beam([x, y1, z], [x - 11, 30, z], .14, '#24272c', 4), beam([x, y1, z], [x + 9, 29.6, z], .14, '#24272c', 4)); }
    const r = mesh(top.geo(), vcMat({ side: THREE.DoubleSide }), true, true), o = mesh(merge(L), vcMat(), true, false); for (const q of [r, o]) { q.userData.ghost = true; G.add(q); }
    for (let i = 0; i < 24; i++) { const z = -38 + i * 3.3; if (Math.abs(z) > 19.5) lamp.push([-58.6, 27.4, z]); } for (let i = 0; i < 26; i++) { const x = -52 + i * 4.1; if (i % 6 < 4) lamp.push([x, 27.4, 41.1]); } halo.push(beam([-58.8, 23.2, -41.5], [-58.8, 23.2, 41.3], .14, '#ffffff', 4), beam([-58.8, 23.2, 41.3], [58, 23.2, 41.3], .14, '#ffffff', 4));
    // the name of the club on the East Stand, the name of the ground on the street side
    const sign = (s, w, h, x, y, z, ry, bg, ink, glow = .25) => { const t = canvasTex(2048, Math.round(2048 * h / w), (q, W, H) => { q.fillStyle = bg; q.fillRect(0, 0, W, H); q.fillStyle = ink; q.textAlign = 'center'; q.textBaseline = 'middle'; fit(q, s, H * .84, W - 40, W / 2, H * .54); }), m = new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1 }), o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.userData.ghost = true; G.add(o); upd.push(({ k }) => { m.emissiveIntensity = lerp(.1, glow, smooth(.2, .7, k)); }); };
    sign('NEWCASTLE UNITED', 31, 2.5, 22, 24.95, 41.44, Math.PI, CREAM, '#101114', .5); sign('GALLOWGATE END', 23, 2.2, -58.94, 24.95, 26, Math.PI / 2, CREAM, '#101114', .5); sign('ST JAMES’ PARK', 44, 5.4, -106.3, 21, 0, -Math.PI / 2, '#17191d', '#ffffff', .8); sign('NEWCASTLE UNITED', 52, 5.4, 12, 33, -103.4, Math.PI, '#17191d', '#ffffff', .8); sign('EAST STAND', 26, 3, 0, 20.4, 69.4, 0, '#17191d', '#ffffff', .7);
  }

  // ---- walls towards the street: grey cladding, tall glass between, light behind the glass in the evening
  {
    const wall = new Soup(); let u = 0; const run = (P, h) => { for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b), h0 = h(i), h1 = h(i + 1); wall.quad([a, 0, b], [c, 0, d], [c, h1, d], [a, h0, b], '#a3a8ad', [[u, 0, 0, h0], [u + l, 0, 0, h0], [u + l, h1, 0, h0], [u, h0, 0, h0]]); u += l; } };
    run(HIGH.map((s) => s.b), () => 39.6); run(LOWR.map((s) => s.b), (i) => LOWR[i].y[2] - .6); run([[-58, -103], [-58, -74]], () => 26); run([[128, 41], [91, 41]], () => 26);
    const wm = vcMat({ side: THREE.DoubleSide }); wm.onBeforeCompile = (s) => { s.uniforms.uK = env.k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; uniform float uK; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float gl=step(.42,fract(vA.x/16.6))*step(1.2,vA.y)*step(vA.y,vA.w-4.), lv=.86+.14*step(.35,fract(vA.y*1.1)), mu=step(.07,fract(vA.x/2.4))*step(.07,fract(vA.y/3.9)); float aa=clamp(1.-fwidth(vA.x)*.6,0.,1.); diffuseColor.rgb*=mix(1.,lv,aa*(1.-gl)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.13,.17),gl*mix(1.,mu,aa)*.85);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(.92,.88,.76)*gl*mix(.6,mu,aa)*(.4+.6*h21(floor(vec2(vA.x/4.8,vA.y/3.9))))*.26*smoothstep(.2,.7,uK);'); };
    G.add(mesh(wall.geo(), wm, true, true));
  }
  const hm = new THREE.MeshBasicMaterial({ color: '#c9ced3' }), ho = new THREE.Mesh(merge(halo), hm); ho.userData.ghost = true; G.add(ho); upd.push(({ k }) => hm.color.set('#c9ced3').lerp(new THREE.Color('#eaf4ff').multiplyScalar(1.5), smooth(.25, .7, k)));

  // ---- glass: executive boxes with the lights on
  {
    const m = new THREE.MeshLambertMaterial({ color: '#23374f', emissive: '#ffd79a', emissiveIntensity: 0 });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <emissivemap_fragment>', 'float r=h21(vec2(floor(vG.x/4.),floor(vG.y+9.))); totalEmissiveRadiance*=step(.25,r)*(.35+.65*r)*(.75+.25*smoothstep(-1.2,1.,vG.y));'); };
    for (const [w, h, x, y, z, ry = 0] of glass) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.userData.ghost = true; G.add(o); }
    upd.push(({ k }) => { m.emissiveIntensity = lerp(.25, 1.15, smooth(.1, .7, k)); });
  }

  // ---- boards round the pitch and under the upper tier
  {
    const strip = (parts, w, h, px, bg, two) => { const t = canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.font = F(px); let p = 24, i = 0; while (p < w - 100) { const s = parts[i % parts.length]; x.fillStyle = i % 2 ? two : '#ffffff'; if (p + x.measureText(s).width > w - 20) break; x.fillText(s, p, h / 2 + px * .06); p += x.measureText(s).width + px * 1.5; i++; } }); t.wrapS = THREE.RepeatWrapping; return t; };
    const lt = strip(['NEWCASTLE UNITED', '2026-YIL YAKUNLARI', '@NEWCASTLEUZBEKISTAN', 'ST JAMES’ PARK'], 4096, 64, 50, '#0f1114', '#7fd4f6'), m = new THREE.MeshBasicMaterial({ map: lt });
    for (const [x, z, w, ry] of [[0, 38, 104, Math.PI], [-31, -38, 40, 0], [31, -38, 40, 0], [-55.6, 0, 68, Math.PI / 2], [55.6, 0, 68, -Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, .95), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 61); const p = new THREE.Mesh(g, m); p.position.set(x, .55, z); p.rotation.y = ry; G.add(p); solid.push(box(w, 1, .16, x - Math.sin(ry) * .1, .52, z - Math.cos(ry) * .1, '#1b1e24', ry)); }
    const ft = strip(['NEWCASTLE UNITED', 'HOWAY THE LADS', '1892', 'THE MAGPIES'], 4096, 96, 76, '#111317', '#c9ced4'), fm = new THREE.MeshBasicMaterial({ map: ft });
    for (const [x, y, z, w, ry] of [[-3, 26.95, -72.42, 105, 0], [90.02, 26.95, 4, 72, -Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, 1.5), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 64); const p = new THREE.Mesh(g, fm); p.position.set(x, y, z); p.rotation.y = ry; G.add(p); }
    upd.push(({ time, k }) => { lt.offset.x = (time * .012) % 1; m.color.setScalar(lerp(.95, 1.25, k)); fm.color.setScalar(lerp(.8, 1.05, k)); });
  }

  // ---- floodlights: along the lattice and on top of the low fascias
  {
    for (const [x, y, z] of lamp) solid.push(box(1.1, .6, 1.1, x, y + .35, z, '#3b4148'));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lamp.flat(), 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uL: { value: 0 }, uPx: { value: 1 } }, vertexShader: 'uniform float uPx; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*2600./-v.z,2.5*uPx,56.*uPx); }', fragmentShader: 'uniform float uL; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(.40,.20,d)*2.6+pow(max(1.-d,0.),3.)*.4; gl_FragColor=vec4(vec3(.92,.97,1.)*c*uL,1.); }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; G.add(pt); upd.push(({ flood, px }) => { m.uniforms.uL.value = flood; m.uniforms.uPx.value = px; });
  }

  // ---- dug-outs and the tunnel in front of the Milburn Stand
  for (const c of [-15, 15]) { solid.push(box(11, .3, 2, c, .2, -38.6, '#33404e')); const d = new THREE.CylinderGeometry(1.6, 1.6, 11, 20, 1, true, 0, 1.75); d.rotateZ(Math.PI / 2); d.rotateY(Math.PI); const m = mesh(d, new THREE.MeshLambertMaterial({ color: '#c4ccd4', transparent: true, opacity: .42, side: THREE.DoubleSide }), false); m.position.set(c, .5, -38.2); m.rotation.x = 1.35; G.add(m); for (let i = 0; i < 12; i++) solid.push(box(.62, .75, .5, c - 5 + i * .91, .75, -38.9, '#2b2e34')); }
  solid.push(box(5.4, 2.6, 5, 0, 1.3, -41.4, '#1a1c20'), box(4.2, 2.1, .2, 0, 1.05, -38.85, '#0b1220'));

  // ---- flags on the edge of the great roof and on the East Stand, Uzbekistan's among them
  {
    const mk = (d) => canvasTex(256, 160, d), star = (x, a, b, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, v = i % 2 ? r * .4 : r; x.lineTo(a + Math.cos(q) * v, b + Math.sin(q) * v); } x.fill(); };
    const T = [mk((x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#fff' : '#111'; x.fillRect(i * w / 8, 0, w / 8 + 1, h); } }),
      mk((x, w, h) => { x.fillStyle = '#0099b5'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h / 3, w, h / 3); x.fillStyle = '#1eb53a'; x.fillRect(0, h * 2 / 3, w, h / 3); x.fillStyle = '#ce1126'; x.fillRect(0, h / 3 - 2, w, 4); x.fillRect(0, h * 2 / 3 - 2, w, 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(38, 27, 17, 0, 7); x.fill(); x.fillStyle = '#0099b5'; x.beginPath(); x.arc(44, 27, 17, 0, 7); x.fill(); x.fillStyle = '#fff'; [3, 4, 5].forEach((n, r) => { for (let i = 0; i < n; i++) star(x, 122 - i * 14, 13 + r * 14, 5.4); }); }),
      mk((x, w, h) => { x.fillStyle = '#111317'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(104); x.fillText('NUFC', w / 2, h / 2 + 6); }),
      mk((x, w, h) => { x.fillStyle = WHITE; x.fillRect(0, 0, w, h); x.fillStyle = '#111317'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(104); x.fillText('1892', w / 2, h / 2 + 6); })];
    [...[-47, -36, -26, 26, 36, 47].map((x) => [x, 50, -43]), ...[-46, -30, -14, 2, 40, 52].map((x) => [x, 26.4, 43])].forEach(([x, y, z], i) => {
      const m = new THREE.MeshLambertMaterial({ map: T[[1, 0, 2, 3, 1, 0, 2, 0, 1, 3, 0, 1][i]], side: THREE.DoubleSide }), ph = i * 1.7; m.onBeforeCompile = (s) => { s.uniforms.uT = env.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; float fx=position.x/4.6; transformed.z+=sin(position.x*1.5-uT*5.+${ph.toFixed(1)})*.42*fx+sin(position.x*.7+position.y-uT*3.2)*.25*fx; transformed.y-=fx*fx*.5;`); };
      const g = new THREE.PlaneGeometry(4.6, 2.9, 14, 4); g.translate(2.3, 0, 0); const f = new THREE.Mesh(g, m); f.position.set(x, y + 5.6, z); f.rotation.y = -.2 + (i % 2) * .25; f.userData.ghost = true; G.add(f); const p = mesh(cyl(.06, .08, 7.2, x, y + 3.6, z, '#dfe3e6', 6), vcMat()); p.userData.ghost = true; G.add(p);
    });
  }
  G.add(mesh(merge(solid), conc), mesh(skin.geo(), conc)); upd.push(({ k }) => glows.forEach((u) => { u.uGlow.value = Math.max(u.lift || 0, smooth(.3, .8, k) * .32); }));
  return Object.assign(st, { G, update: (s) => upd.forEach((f) => f(s)) });
}
