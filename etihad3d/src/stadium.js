import { THREE, env, rng, Soup, box, cyl, beam, merge, vcMat, mesh, canvasTex, NOISE, smooth, lerp, F, fit } from '../../stadium3d/src/util.js';

// The Etihad Stadium as it stands since May 2026. +x Pep Guardiola Stand (one long upper tier), -x South Stand (three tiers),
// -z Colin Bell Stand, +z East Stand. One roof runs round all four, high over each stand and low at the corners, hung from masts.
const SKY = '#6cabdd', NAVY = '#1c2c5b', WHITE = '#f4f8fc', CONC = '#c6c9cc', RISER = '#9da2a8', STEEL = '#5b6673', DARK = '#39434f';
export const PITCH = .5; // seats, m
const PAL = [[92, 168, 224], [250, 252, 254], [28, 44, 91]];

/** One picture in seats, drawn big and sampled once per seat: white (red channel) on sky blue; with "dark" the ground is navy. */
function picture(cols, rows, draw, dark = false) {
  const k = 5, c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.fillStyle = '#f00'; draw(x, cols, rows);
  const d = x.getImageData(0, 0, c.width, c.height).data, bg = PAL[dark ? 2 : 0];
  return canvasTex(cols, rows, (y) => { const o = y.createImageData(cols, rows); for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { let R = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) R += d[((r * k + a) * cols * k + i * k + b) * 4]; const q = R > 122 * k * k ? PAL[1] : bg, p = (r * cols + i) * 4; o.data[p] = q[0]; o.data[p + 1] = q[1]; o.data[p + 2] = q[2]; o.data[p + 3] = 255; } y.putImageData(o, 0, 0); });
}
/** Letters spread over the block: cx in seats, base line in rows from the top. */
const word = (x, s, cx, base, px, sx, step) => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(px); const L = [...s]; if (!step) { x.save(); x.translate(cx, base); x.scale(sx, 1); x.fillText(s, 0, 0); x.restore(); return; } L.forEach((ch, i) => { x.save(); x.translate(cx + (i - (L.length - 1) / 2) * step, base); x.scale(sx, 1); x.fillText(ch, 0, 0); x.restore(); }); };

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

// ---- the roof: two rounded outlines and a height that follows the angle
const arcOf = (a, b, n) => (th) => { const c = Math.cos(th), s = Math.sin(th); return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)]; };
const INNER = arcOf(62, 45.6, 3), OUTER = arcOf(119, 97, 1.95), dip = (th) => { const c = Math.abs(Math.sin(2 * th)); return [smooth(.66, 1, c), c * c, Math.abs(Math.sin(th)) ** 1.5]; };
/** angle th, t = 0 at the edge over the pitch, 1 at the outer eaves: point on the roof */
export const roofAt = (th, t) => { const [d, c2, side] = dip(th), hi = lerp(39.6, 45.2, side), a = lerp(hi, 27.5, d) - c2 * 1.6, b = lerp(35, 20.5, d) - c2, [x, z] = INNER(th), [u, v] = OUTER(th); return [lerp(x, u, t), lerp(a, b, t) + Math.sin(Math.PI * Math.min(1, t * 1.1)) * 1.9, lerp(z, v, t)]; };

export function buildStadium(scene) {
  const G = new THREE.Group(); scene.add(G); const upd = [], conc = vcMat({ side: THREE.DoubleSide }), solid = [], glows = [];
  const plains = new Map(), plain = (c, r) => { const k = c + 'x' + r; if (!plains.has(k)) plains.set(k, picture(c, r, () => {})); return plains.get(k); };
  const add = (front, back, rows, y0, y1, o = {}) => { const t = tier(front, back, rows, y0, y1, o); G.add(mesh(t.geo, conc)); const cols = o.cols || 200, A = o.a || plain(cols, rows), { m, u } = seatMaterial(cols, rows, o.block || 9, A, o.b, o.shift), p = new THREE.Mesh(t.seats, m); p.receiveShadow = true; p.layers.set(1); p.userData.ghost = true; G.add(p); glows.push(u); return u; };
  const spin = (L) => L.map(([x, z]) => [-x, -z]); // the same stand on the other side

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

  // ---- the lower ring: four sides and the corners between them
  const XW = 50, st = { south: {}, north: {} }, glass = [], C = 128;
  {
    const city = picture(200, 18, (x) => { word(x, 'MANCHESTER', 100, 8.5, 11, 2.5, 18.2); word(x, 'CITY', 100, 17.2, 11, 2.5, 18.2); }), S = [[-XW, -39.6], [XW, -39.6]], B = [[-XW, -55], [XW, -55]];
    add(S, B, 18, 1.15, 7.6, { cols: 200, block: 100 / 11, a: city }); add(spin(S), spin(B), 18, 1.15, 7.6, { cols: 200, block: 100 / 11, a: city });
    const games = picture(C, 15, (x) => word(x, '61 O‘YINDA', C / 2, 12.9, 15.5, 1.62), true), sub = picture(C, 15, (x) => word(x, 'OBUNACHI', C / 2, 12.8, 15.5, 1.42, 11.2), true);
    st.south.low = add([[-57.2, 32], [-57.2, -32]], [[-69.6, 32], [-69.6, -32]], 15, 1.15, 6.2, { cols: C, block: 64 / 5, b: games }); st.north.low = add([[57.2, -32], [57.2, 32]], [[69.6, -32], [69.6, 32]], 15, 1.15, 6.2, { cols: C, block: 11.2, b: sub });
    const arc = (sx, sz, x0, x1, z0, z1, n = 9) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * Math.PI / 2; return [sx * (x0 + (x1 - x0) * Math.sin(a)), sz * (z1 - (z1 - z0) * (1 - Math.cos(a)))]; });
    for (const [sx, sz, rev] of [[1, -1, 0], [-1, -1, 1], [1, 1, 1], [-1, 1, 0]]) { let f = arc(sx, sz, XW, 57.2, 32, 39.6), b = arc(sx, sz, XW, 69.6, 32, 55); if (rev) { f = f.reverse(); b = b.reverse(); } add(f, b, 15, 1.15, 7, { cols: 60, block: 7.4 }); }
  }

  // ---- Colin Bell Stand and East Stand: middle tier, two floors of glass boxes, a crescent of an upper tier
  const bow = (h, z, k, n = 11) => Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1; return [h * u, -(z + k * (1 - u * u))]; });
  for (const east of [0, 1]) {
    const o = (L) => (east ? spin(L) : L), s = east ? 1 : -1;
    add(o([[-52, -54], [52, -54]]), o([[-54, -62], [54, -62]]), 9, 9.6, 13.2, { cols: 220, block: 12, base: 8.2, floor: 8 }); add(o(bow(52, 60.6, 0)), o(bow(37, 80.6, 4)), 23, 19.8, 33.2, { cols: 216, block: 12, base: 18.6, floor: 18, lip: 1, wall: '#59636f' });
    solid.push(box(108, 1.9, .5, 0, 8.6, s * 53.8, NAVY), box(108, .4, 9, 0, 13.3, s * 66, '#d8dce2'), box(108, 1.2, .4, 0, 18.7, s * 60.4, NAVY));
    for (const y of [14.9, 17.3]) { glass.push([108, 2.1, 0, y, s * 62.6, east ? Math.PI : 0]); solid.push(box(108, .22, 2.2, 0, y - 1.1, s * 61.9, '#e3e7ec')); } for (let i = 0; i <= 27; i++) solid.push(box(.18, 4.8, .3, -54 + i * 4, 16.1, s * 62.4, '#dfe4ea'));
  }

  // ---- the two ends. Front lines bend into the corners, left to right as seen from the pitch.
  {
    const F0 = [[56, -51.5], [64.5, -45], [67.6, -36], [67.6, 36], [64.5, 45], [56, 51.5]], ringB = [[61, -60], [72, -52], [77, -40], [77, 40], [72, 52], [61, 60]], CC = 160;
    const pic = (rows, s, base, px, sx, step, dark = true) => picture(CC, rows, (x) => word(x, s, CC / 2, base, px, sx, step), dark);
    // Pep Guardiola Stand: 37 rows in one slope, a sky bar over the last of them
    const back = [[80, -34], [90.5, -31], [96, -24], [96, 24], [90.5, 31], [80, 34]];
    st.north.up = add(F0, back, 37, 9, 30.6, { cols: CC, block: 13.5, base: 7.4, floor: 6.8, lip: .6, a: pic(37, '1894', 31.5, 40, 1.42, 27, false) });
    st.subs = (n) => { const t = pic(37, String(n), 32.5, 42, 1.42, 27); t.magFilter = THREE.NearestFilter; st.north.up.uB.value = t; };
    glass.push([50, 2.5, 95.8, 32.8, 0, -Math.PI / 2]); solid.push(box(3, .4, 52, 97, 31.4, 0, '#d8dce2'), box(3, .3, 52, 97, 34.2, 0, STEEL));
    // South Stand: middle tier, boxes, the third tier of 2015
    st.south.mid = add(spin(F0), spin(ringB), 13, 9, 14.4, { cols: CC, block: 13.5, shift: .5, base: 7.4, floor: 6.8, b: pic(13, 'GOL', 12.2, 16.5, 2.4, 27) });
    st.south.up = add(spin([[75.4, -37], [76.6, -33], [76.6, 33], [75.4, 37]]), spin([[90, -29], [96, -24], [96, 24], [90, 29]]), 20, 20, 32, { cols: CC, block: 13.5, shift: .5, base: 18.6, floor: 18, lip: 1, a: pic(20, 'CITY', 17, 22, 2, 25, false), b: pic(20, '128', 18.4, 25, 2.15, 27) });
    for (const y of [15.4, 17.6]) { glass.push([70, 1.9, -77.8, y, 0, Math.PI / 2]); solid.push(box(1.8, .2, 71, -77.2, y - 1, 0, '#e3e7ec')); } solid.push(box(.4, 1.1, 72, -76.3, 18.6, 0, NAVY));
    for (const s of [-1, 1]) solid.push(box(.5, 1.7, 72, s * 67.2, 7.9, 0, NAVY));
  }

  // ---- roof: dark steel ribs, a light deck, a clear strip along the edge over the pitch; the wall below it
  const RING = 144, M = 7, halo = []; {
    const deck = new Soup(), clear = new Soup(), wall = new Soup(), ribs = [], col = [new THREE.Color('#aeb8c2'), new THREE.Color('#a3aeb9')], A = (i) => i / RING * Math.PI * 2;
    for (let i = 0; i < RING; i++) for (let j = 0; j < M; j++) { const a = A(i), b = A(i + 1), t0 = j / M, t1 = (j + 1) / M; (j < 1 ? clear : deck).quad(roofAt(a, t0), roofAt(b, t0), roofAt(b, t1), roofAt(a, t1), j < 1 ? '#cfe4f5' : col[(i >> 1) % 2]); }
    const steel = '#4a5562'; for (let i = 0; i < RING; i += 2) { const a = A(i), p = [0, .5, 1].map((t) => { const q = roofAt(a, t); return [q[0], q[1] - .7, q[2]]; }); ribs.push(beam(p[0], p[1], .22, steel, 4), beam(p[1], p[2], .26, steel, 4)); }
    for (let i = 0; i < RING; i++) { const a = A(i), b = A(i + 1), d = (q, y) => [q[0], q[1] + y, q[2]]; ribs.push(beam(d(roofAt(a, 0), -.1), d(roofAt(b, 0), -.1), .42, '#e8edf2', 6), beam(d(roofAt(a, .14), -.9), d(roofAt(b, .14), -.9), .2, steel, 4), beam(d(roofAt(a, .5), -1.1), d(roofAt(b, .5), -1.1), .24, steel, 4), beam(d(roofAt(a, 1), 0), d(roofAt(b, 1), 0), .36, '#dfe5ea', 5)); }
    const dm = vcMat({ side: THREE.DoubleSide }); dm.onBeforeCompile = (s) => { s.uniforms.uK = env.k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uK;').replace('#include <emissivemap_fragment>', '{ float r=length(vW.xz/vec2(119.,97.)), a=atan(vW.z/46.,vW.x/62.), rb=smoothstep(.10,.0,abs(fract(a*11.459)-.5)); totalEmissiveRadiance+=(mix(vec3(.010,.035,.095),vec3(.055,.18,.40),smoothstep(.62,1.02,r))+vec3(.03,.10,.21)*rb)*smoothstep(.35,.85,uK)*step(0.,vW.y); }'); };
    const r = mesh(deck.geo(), dm, true, false), cm = vcMat({ side: THREE.DoubleSide, transparent: true, opacity: .5, depthWrite: false }), c = mesh(clear.geo(), cm, false, false), f = mesh(merge(ribs), vcMat(), true, false); for (const o of [r, c, f]) { o.userData.ghost = true; G.add(o); }
    // the wall: grey louvres, glass between them, light behind the glass in the evening
    for (let i = 0; i < RING; i++) { const e = (k) => { const q = roofAt(A(k), .955); return [q[0], q[1] - .5, q[2]]; }, a = e(i), b = e(i + 1), L = Math.hypot(b[0] - a[0], b[2] - a[2]), u = i * 4.4; wall.quad([b[0], 0, b[2]], [a[0], 0, a[2]], a, b, '#8d97a3', [[u + L, 0, 0, a[1]], [u, 0, 0, a[1]], [u, a[1], 0, a[1]], [u + L, b[1], 0, a[1]]]); }
    const wm = vcMat({ side: THREE.DoubleSide }); wm.onBeforeCompile = (s) => { s.uniforms.uK = env.k; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; uniform float uK; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float gl=step(.5,fract(vA.x/17.6))*step(1.2,vA.y)*step(vA.y,vA.w-5.), lv=.86+.14*step(.35,fract(vA.y*1.4)), mu=step(.06,fract(vA.x/2.2)); float aa=clamp(1.-fwidth(vA.x)*.6,0.,1.); diffuseColor.rgb*=mix(1.,lv,aa*(1.-gl)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.15,.22),gl*mix(1.,mu,aa)*.85);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=(vec3(.50,.74,1.)*gl*mix(.6,mu,aa)*(.5+.5*h21(floor(vec2(vA.x/4.4,vA.y/4.))))*step(.12,fract(vA.y/4.))*.24+vec3(.12,.30,.55)*(1.-gl)*smoothstep(14.,0.,vA.y))*smoothstep(.2,.7,uK);'); };
    G.add(mesh(wall.geo(), wm, true, true));
    // a line of light along both edges of the roof
    for (const [t, y, w] of [[0, -.62, .34], [1, -.5, .34]]) for (let i = 0; i < RING; i++) { const a = roofAt(A(i), t), b = roofAt(A(i + 1), t); halo.push(beam([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], w, '#ffffff', 4)); }
    const hm = new THREE.MeshBasicMaterial({ color: '#8fc7f2' }), h = new THREE.Mesh(merge(halo), hm); h.userData.ghost = true; G.add(h); upd.push(({ k }) => hm.color.set('#b9c4ce').lerp(new THREE.Color('#7cc4ff').multiplyScalar(1.55), smooth(.25, .7, k)));
  }

  // ---- the eight spiral ramps with their masts, and the tall frames behind the two ends
  const tops = []; {
    const L = [], T = (a, b, r, c = '#d9dfe5', n = 6) => L.push(beam(a, b, r, c, n)), band = []; const rampAt = [[25, 107], [67, 92]];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [px, pz] of rampAt) {
      const x = sx * px, z = sz * pz, h = px < 40 ? 24 : 19; L.push(cyl(3.2, 3.2, h, x, h / 2, z, '#aab4be', 12)); for (let i = 0; i <= h / 3.6; i++) { L.push(cyl(9, 9, .5, x, i * 3.6 + .3, z, '#cfd6dd', 28)); band.push(cyl(9.08, 9.08, .9, x, i * 3.6 + 1.2, z, '#6cabdd', 28)); } L.push(cyl(.6, 9.6, 5.2, x, h + 3.4, z, '#8f9aa6', 28));
      // a leaning mast: thick in the middle like a cigar
      const l = Math.hypot(x, z), ux = x / l, uz = z / l, B = [x, h + 3, z], E = [x + ux * 11, px < 40 ? 70 : 62, z + uz * 11], Q = (t) => [lerp(B[0], E[0], t), lerp(B[1], E[1], t), lerp(B[2], E[2], t)]; T(B, Q(.3), .85, '#e6ebf0', 8); T(Q(.3), Q(.72), 1.05, '#e6ebf0', 8); T(Q(.72), E, .7, '#e6ebf0', 8); tops.push(E);
      const th = Math.atan2(z / 46, x / 62); for (const d of [-.16, -.055, .055, .16]) T(E, roofAt(th + d, .03), .09, '#c3cbd3', 4); for (const d of [-.05, .05]) T(E, [x + ux * 34 - uz * d * 200, 0, z + uz * 34 + ux * d * 200], .12, '#c3cbd3', 4);
    }
    for (const s of [-1, 1]) for (const z of [-26, 26]) { // A-frames
      const E = [s * 117, 71, z * 1.02]; for (const d of [-6.5, 6.5]) T([s * 104, 25, z + d], E, .62, '#59636f', 8); T([s * 128, 0, z], E, .5, '#59636f', 8); T([s * 104, 25, z], [s * 124.5, 21, z], .4, '#59636f', 6); T([s * 104, 0, z], [s * 104, 26, z], .7, '#59636f', 8); tops.push(E);
      for (const d of [-14, -7, 0, 7, 14]) { const q = roofAt(Math.atan2((z + d) / 46, s * 62 / 62), .03); T(E, [q[0], q[1] + .3, q[2]], .09, '#c3cbd3', 4); }
    }
    const m = mesh(merge(L), vcMat(), true, false); m.userData.ghost = false; G.add(m); const bm = vcMat({ emissive: '#3f9fea', emissiveIntensity: 0 }), b = mesh(merge(band), bm, false, false); G.add(b); upd.push(({ k }) => { bm.emissiveIntensity = 1.15 * smooth(.25, .7, k); });
    // blue beacons on top of the masts
    const lm = new THREE.MeshBasicMaterial({ color: '#8fd0ff' }), o = new THREE.Mesh(merge(tops.map((p) => { const g = new THREE.SphereGeometry(1, 12, 8); g.translate(...p); return g; })), lm); o.userData.ghost = true; G.add(o); upd.push(({ k }) => lm.color.set('#9fb4c6').lerp(new THREE.Color('#58b6ff').multiplyScalar(2.1), smooth(.2, .6, k)));
  }

  // ---- glass: executive boxes with the lights on
  {
    const m = new THREE.MeshLambertMaterial({ color: '#23374f', emissive: '#ffd79a', emissiveIntensity: 0 });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <emissivemap_fragment>', 'float r=h21(vec2(floor(vG.x/4.),floor(vG.y+9.))); totalEmissiveRadiance*=step(.25,r)*(.35+.65*r)*(.75+.25*smoothstep(-1.2,1.,vG.y));'); };
    for (const [w, h, x, y, z, ry = 0] of glass) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; o.userData.ghost = true; G.add(o); }
    upd.push(({ k }) => { m.emissiveIntensity = lerp(.25, 1.15, smooth(.1, .7, k)); });
  }

  // ---- boards round the pitch and between the tiers
  {
    const strip = (parts, w, h, px, bg, two) => { const t = canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.font = F(px); let p = 24, i = 0; while (p < w - 100) { const s = parts[i % parts.length]; x.fillStyle = i % 2 ? two : '#ffffff'; if (p + x.measureText(s).width > w - 20) break; x.fillText(s, p, h / 2 + px * .06); p += x.measureText(s).width + px * 1.5; i++; } }); t.wrapS = THREE.RepeatWrapping; return t; };
    const lt = strip(['MANCHESTER CITY', '2026-YIL YAKUNLARI', '@MANCITYUZINFO', 'ETIHAD STADIUM'], 4096, 64, 50, '#14214a', '#8fcdf7'), m = new THREE.MeshBasicMaterial({ map: lt });
    for (const [x, z, w, ry] of [[0, 38, 104, Math.PI], [-31, -38, 40, 0], [31, -38, 40, 0], [-55.6, 0, 68, Math.PI / 2], [55.6, 0, 68, -Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, .95), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 61); const p = new THREE.Mesh(g, m); p.position.set(x, .55, z); p.rotation.y = ry; G.add(p); solid.push(box(w, 1, .16, x - Math.sin(ry) * .1, .52, z - Math.cos(ry) * .1, '#1b1e24', ry)); }
    const ft = strip(['MANCHESTER CITY', 'BLUE MOON', '1894', 'CITYZENS'], 4096, 96, 76, '#1c2c5b', '#8fcdf7'), fm = new THREE.MeshBasicMaterial({ map: ft });
    for (const [x, y, z, w, ry] of [[0, 8.65, -53.5, 108, 0], [0, 8.65, 53.5, 108, Math.PI], [66.9, 7.95, 0, 72, -Math.PI / 2], [-66.9, 7.95, 0, 72, Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, 1.5), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 64); const p = new THREE.Mesh(g, fm); p.position.set(x, y, z); p.rotation.y = ry; G.add(p); }
    upd.push(({ time, k }) => { lt.offset.x = (time * .012) % 1; m.color.setScalar(lerp(.95, 1.25, k)); fm.color.setScalar(lerp(.8, 1.05, k)); });
  }

  // ---- floodlights under the edge of the roof
  {
    const L = []; for (let i = 0; i < RING; i++) { const th = (i + .5) / RING * Math.PI * 2; if (Math.abs(Math.sin(2 * th)) > .93) continue; const q = roofAt(th, .12); L.push([q[0], q[1] - 1.9, q[2]]); solid.push(box(1.3, .7, 1.3, q[0], q[1] - 1.45, q[2], '#3b4148')); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flat(), 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uL: { value: 0 }, uPx: { value: 1 } }, vertexShader: 'uniform float uPx; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*2600./-v.z,2.5*uPx,56.*uPx); }', fragmentShader: 'uniform float uL; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(.40,.20,d)*2.6+pow(max(1.-d,0.),3.)*.4; gl_FragColor=vec4(vec3(.92,.97,1.)*c*uL,1.); }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; G.add(pt); upd.push(({ flood, px }) => { m.uniforms.uL.value = flood; m.uniforms.uPx.value = px; });
  }

  // ---- dug-outs and the tunnel in front of the Colin Bell Stand
  for (const c of [-15, 15]) { solid.push(box(11, .3, 2, c, .2, -38.6, '#33404e')); const d = new THREE.CylinderGeometry(1.6, 1.6, 11, 20, 1, true, 0, 1.75); d.rotateZ(Math.PI / 2); d.rotateY(Math.PI); const m = mesh(d, new THREE.MeshLambertMaterial({ color: '#9cc4ee', transparent: true, opacity: .42, side: THREE.DoubleSide }), false); m.position.set(c, .5, -38.2); m.rotation.x = 1.35; G.add(m); for (let i = 0; i < 12; i++) solid.push(box(.62, .75, .5, c - 5 + i * .91, .75, -38.9, '#5ea3da')); }
  solid.push(box(5.4, 2.6, 5, 0, 1.3, -41.4, NAVY), box(4.2, 2.1, .2, 0, 1.05, -38.85, '#0b1220'));
  // vomitories in the upper tiers of the sides
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = -36 + i * 18, z = s * 67.6; solid.push(box(3.2, 2.5, 3, x, 23.9, z, '#e6e9ed'), box(2.2, 1.9, .2, x, 23.9, z - s * 1.5, '#1a2230')); }

  // ---- flags on the roof of the Colin Bell Stand, Uzbekistan's among them
  {
    const mk = (d) => canvasTex(256, 160, d), star = (x, a, b, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, v = i % 2 ? r * .4 : r; x.lineTo(a + Math.cos(q) * v, b + Math.sin(q) * v); } x.fill(); };
    const T = [mk((x, w, h) => { x.fillStyle = SKY; x.fillRect(0, 0, w, h); x.fillStyle = NAVY; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(96); x.fillText('MCFC', w / 2, h / 2 + 6); }),
      mk((x, w, h) => { x.fillStyle = '#0099b5'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h / 3, w, h / 3); x.fillStyle = '#1eb53a'; x.fillRect(0, h * 2 / 3, w, h / 3); x.fillStyle = '#ce1126'; x.fillRect(0, h / 3 - 2, w, 4); x.fillRect(0, h * 2 / 3 - 2, w, 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(38, 27, 17, 0, 7); x.fill(); x.fillStyle = '#0099b5'; x.beginPath(); x.arc(44, 27, 17, 0, 7); x.fill(); x.fillStyle = '#fff'; [3, 4, 5].forEach((n, r) => { for (let i = 0; i < n; i++) star(x, 122 - i * 14, 13 + r * 14, 5.4); }); }),
      mk((x, w, h) => { x.fillStyle = WHITE; x.fillRect(0, 0, w, h); x.fillStyle = NAVY; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(104); x.fillText('1894', w / 2, h / 2 + 6); })];
    [-44, -34, -25.5, 24, 34, 44].forEach((x, i) => {
      const m = new THREE.MeshLambertMaterial({ map: T[(i + 1) % 3], side: THREE.DoubleSide }), ph = i * 1.7, y = lerp(45.4, 36, smooth(26, 52, Math.abs(x))); m.onBeforeCompile = (s) => { s.uniforms.uT = env.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; float fx=position.x/4.6; transformed.z+=sin(position.x*1.5-uT*5.+${ph.toFixed(1)})*.42*fx+sin(position.x*.7+position.y-uT*3.2)*.25*fx; transformed.y-=fx*fx*.5;`); };
      const g = new THREE.PlaneGeometry(4.6, 2.9, 14, 4); g.translate(2.3, 0, 0); const f = new THREE.Mesh(g, m); f.position.set(x, y + 5.6, -49); f.rotation.y = -.2 + (i % 2) * .25; f.userData.ghost = true; G.add(f); const p = mesh(cyl(.06, .08, 7, x, y + 3.6, -49, '#dfe3e6', 6), vcMat()); p.userData.ghost = true; G.add(p);
    });
  }
  G.add(mesh(merge(solid), conc)); upd.push(({ k }) => glows.forEach((u) => { u.uGlow.value = Math.max(u.lift || 0, smooth(.3, .8, k) * .32); }));
  return Object.assign(st, { G, update: (s) => upd.forEach((f) => f(s)) });
}
