import { THREE, env, rng, Soup, box, cyl, beam, merge, vcMat, mesh, canvasTex, NOISE, smooth, lerp, F, fit } from '../../stadium3d/src/util.js';

// Stamford Bridge. +x Matthew Harding Stand, -x Shed End, -z West Stand (three tiers, arched steel roof), +z East Stand (three tiers, white roof).
const BLUE = '#1746ae', WHITE = '#f4f6fa', GOLD = '#e9b320', CONC = '#c3c0b8', RISER = '#a29f97', STEEL = '#1f55a8', NAVY = '#0a2a66';
export const PITCH = .5; // seats, m
const PAL = [[23, 70, 174], [250, 251, 253], [240, 186, 40]];

/** One picture in seats: white text (gold with g) on blue, drawn big and sampled once per seat. */
function picture(cols, rows, draw) {
  const k = 5, c = document.createElement('canvas'); c.width = cols * k; c.height = rows * k; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(k, k); x.fillStyle = '#f00'; draw(x, cols, rows);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  return canvasTex(cols, rows, (y) => { const o = y.createImageData(cols, rows); for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { let R = 0, G = 0; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) { const p = ((r * k + a) * cols * k + i * k + b) * 4; R += d[p]; G += d[p + 1]; } const q = PAL[G > 127 * k * k ? 2 : R > 122 * k * k ? 1 : 0], p = (r * cols + i) * 4; o.data[p] = q[0]; o.data[p + 1] = q[1]; o.data[p + 2] = q[2]; o.data[p + 3] = 255; } y.putImageData(o, 0, 0); });
}
/** Letters spread over the block: cx in seats, base line in rows from the top. */
const word = (x, s, cx, base, px, sx, step) => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(px); const L = [...s]; if (!step) { x.save(); x.translate(cx, base); x.scale(sx, 1); x.fillText(s, 0, 0); x.restore(); return; } L.forEach((ch, i) => { x.save(); x.translate(cx + (i - (L.length - 1) / 2) * step, base); x.scale(sx, 1); x.fillText(ch, 0, 0); x.restore(); }); };

function seatMaterial(cols, rows, block, A, B) {
  const nearest = (t) => { if (t) { t.magFilter = THREE.NearestFilter; t.anisotropy = 8; } return t; };
  const u = { uA: { value: nearest(A) }, uB: { value: nearest(B || A) }, uFlip: { value: 0 }, uGlow: { value: 0 }, uN: { value: new THREE.Vector4(cols, rows, block, PITCH) } }, m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; uniform sampler2D uA,uB; uniform float uFlip,uGlow; uniform vec4 uN; ${NOISE}`)
      .replace('#include <color_fragment>', `
        float su=vA.x/uN.w, id=floor(su), f=fract(su), fw=fwidth(su); vec2 sm=vec2(su/uN.x+.5,(vA.z+.5)/uN.y), cell=vec2((id+.5)/uN.x+.5,sm.y), gx=dFdx(sm), gy=dFdy(sm);
        float bl=mod(vA.x,uN.z); if(bl<.62||bl>uN.z-.62) discard; if(fw<.45&&(f<.07||f>.93)) discard;
        float pr=clamp((uFlip-(cell.x*.62+cell.y*.16+h21(vec2(id,vA.z))*.06))/.16,0.,1.), sq=abs(cos(pr*3.14159)); if(vA.w>.5&&abs(vA.y-.5)*2.>sq) discard;
        vec3 st=mix(textureGrad(uA,cell,gx,gy).rgb,textureGrad(uB,cell,gx,gy).rgb,step(.5,pr))*(.9+.16*h21(vec2(id,vA.z+3.))); st*=mix(1.,.80,smoothstep(.45,.15,fw)*smoothstep(.75,1.,vA.y)*vA.w); diffuseColor.rgb*=st;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=st*(uGlow*.42+sin(pr*3.14159)*.3);');
  };
  return { m, u };
}

/** A tier between a front and a back line, both given from left to right as seen from the pitch. Steps, yellow stairways, and rows of seats as strips cut into seats by the shader. */
function tier(front, back, rows, y0, y1, o = {}) {
  const s = new Soup(), q = new Soup(), n = front.length, tread = new THREE.Color(o.tread || CONC), riser = new THREE.Color(o.riser || RISER), gold = new THREE.Color(GOLD), W = new THREE.Color('#fff'), bl = o.block || 9, dy = (y1 - y0) / rows;
  const P = (i, t) => [lerp(front[i][0], back[i][0], t), lerp(front[i][1], back[i][1], t)];
  for (let r = 0; r < rows; r++) {
    const ya = r ? y0 + r * dy : o.base ?? 0, yb = y0 + (r + 1) * dy; let len = 0; const L = []; for (let i = 0; i < n - 1; i++) { const a = P(i, (r + .6) / rows), b = P(i + 1, (r + .6) / rows), l = Math.hypot(b[0] - a[0], b[1] - a[1]); L.push(l); len += l; } let u = -len / 2;
    for (let i = 0; i < n - 1; i++) {
      const a = P(i, r / rows), b = P(i + 1, r / rows), c = P(i + 1, (r + 1) / rows), d = P(i, (r + 1) / rows), at = (A, B, k) => [lerp(A[0], B[0], k), lerp(A[1], B[1], k)];
      s.quad([a[0], ya, a[1]], [b[0], ya, b[1]], [b[0], yb, b[1]], [a[0], yb, a[1]], riser); s.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [c[0], yb, c[1]], [d[0], yb, d[1]], tread);
      const e = u + L[i], m0 = at(a, d, .34), m1 = at(b, c, .34), p0 = at(a, d, .74), p1 = at(b, c, .74), k0 = at(a, d, .84), k1 = at(b, c, .84);
      q.quad([m0[0], yb + .43, m0[1]], [m1[0], yb + .43, m1[1]], [p1[0], yb + .40, p1[1]], [p0[0], yb + .40, p0[1]], W, [[u, 0, r, 0], [e, 0, r, 0], [e, 1, r, 0], [u, 1, r, 0]]);
      q.quad([p0[0], yb + .36, p0[1]], [p1[0], yb + .36, p1[1]], [k1[0], yb + .86, k1[1]], [k0[0], yb + .86, k0[1]], W, [[u, 0, r, 1], [e, 0, r, 1], [e, 1, r, 1], [u, 1, r, 1]]);
      // the stairs: a yellow nose on every step
      for (let g = Math.ceil((u - .5) / bl) * bl; g < e + .5; g += bl) { const g0 = Math.max(0, (g - .5 - u) / L[i]), g1 = Math.min(1, (g + .5 - u) / L[i]); if (g1 <= g0) continue; const A = at(a, b, g0), B = at(a, b, g1), D = at(d, c, g0), E = at(d, c, g1), M0 = at(A, D, .45), M1 = at(B, E, .45), up = yb - dy / 2; s.quad([A[0], yb + .012, A[1]], [B[0], yb + .012, B[1]], [M1[0], yb + .012, M1[1]], [M0[0], yb + .012, M0[1]], gold); if (r) s.quad([A[0], ya, A[1]], [B[0], ya, B[1]], [B[0], up + .02, B[1]], [A[0], up + .02, A[1]], gold); }
      u = e;
    }
  }
  const wall = new THREE.Color(o.wall || '#8f8c86'), low = o.floor ?? 0;
  for (const i of [0, n - 1]) for (let r = 0; r < rows; r++) { const a = P(i, r / rows), d = P(i, (r + 1) / rows), y = y0 + (r + 1) * dy; s.quad([a[0], low, a[1]], [d[0], low, d[1]], [d[0], y, d[1]], [a[0], y, a[1]], wall); }
  for (let i = 0; i < n - 1; i++) { const a = back[i], b = back[i + 1], y = y1 + (o.lip || 0); s.quad([b[0], low, b[1]], [a[0], low, a[1]], [a[0], y, a[1]], [b[0], y, b[1]], wall); }
  return { geo: s.geo(), seats: q.geo(), rows };
}

export function buildStadium(scene) {
  const G = new THREE.Group(); scene.add(G); const upd = [], conc = vcMat({ side: THREE.DoubleSide }), solid = [], glows = [], R = rng(1905);
  const add = (front, back, rows, y0, y1, o = {}) => { const t = tier(front, back, rows, y0, y1, o); G.add(mesh(t.geo, conc)); const cols = o.cols || 200, A = o.a || plain(cols, rows), { m, u } = seatMaterial(cols, rows, o.block || 9, A, o.b), p = new THREE.Mesh(t.seats, m); p.receiveShadow = true; p.layers.set(1); p.userData.ghost = true; G.add(p); glows.push(u); return u; };
  const plains = new Map(), plain = (c, r) => { const k = c + 'x' + r; if (!plains.has(k)) plains.set(k, picture(c, r, () => {})); return plains.get(k); };

  // ---- pitch and its surround
  {
    const W = 114, H = 78, S = 34, t = canvasTex(W * S, H * S, (x) => {
      x.scale(S, S); x.fillStyle = '#3a7a2b'; x.fillRect(0, 0, W, H); const n = 18, a = 103 / n; for (let i = -1; i <= n; i++) { x.fillStyle = i % 2 ? '#4a9433' : '#387a2b'; x.fillRect(5.5 + i * a, 0, a, H); }
      x.translate(W / 2, H / 2); x.strokeStyle = '#fbfff8'; x.fillStyle = '#fbfff8'; x.lineWidth = .15; const r = (a, b, c, d) => x.strokeRect(a, b, c, d), X = 51.5, Z = 33.75;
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
      const x = s * 51.5; for (const z of [-3.66, 3.66]) solid.push(cyl(.07, .07, 2.44, x, 1.22, z, '#ffffff', 8), beam([x + s * 2, 0, z], [x + s * 1.2, 2.44, z], .03, '#dddddd')); solid.push(beam([x, 2.44, -3.72], [x, 2.44, 3.72], .07, '#ffffff', 8));
      const f = (w, h, px, py, pz, rx, ry) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i) * h / 2); const m = new THREE.Mesh(g, nm); m.position.set(px, py, pz); m.rotation.set(rx, ry, 0, 'YXZ'); m.layers.set(1); G.add(m); };
      f(7.32, 2.56, x + s * 1.6, 1.22, 0, -.32, s * Math.PI / 2); f(7.32, 1.2, x + s * .6, 2.44, 0, Math.PI / 2, Math.PI / 2); for (const z of [-3.66, 3.66]) f(1.7, 2.44, x + s * .85, 1.22, z, 0, 0);
    }
  }

  // ---- lower tiers: four sides and the corners between them
  const XW = 50, st = { shed: {}, mh: {} };
  {
    const west = picture(200, 18, (x) => { word(x, 'CHELSEA', 100, 8.5, 11, 2.5, 27); word(x, 'CHELSEA', 100, 17.2, 11, 2.5, 27); });
    add([[-XW, -39.6], [XW, -39.6]], [[-XW, -55], [XW, -55]], 18, 1.15, 7.6, { cols: 200, block: 100 / 11, a: west });
    add([[XW, 39.6], [-XW, 39.6]], [[XW, 52.5], [-XW, 52.5]], 15, 1.15, 6.4, { cols: 200, block: 100 / 11 });
    const C = 128, gol = picture(C, 15, (x) => word(x, 'GOL', C / 2, 14, 19.5, 2.05, 21)), sub = picture(C, 15, (x) => [...'OBUNACHI'].forEach((l, i) => word(x, l, C / 2 + ((i >> 1) - 1.5) * 128 / 7 + (i === 7 ? 3 : i === 0 ? -3.8 : i % 2 ? 4.6 : -4.4), 12.6, 15, 1.12)));
    st.shed.low = add([[-57.2, 32], [-57.2, -32]], [[-69.6, 32], [-69.6, -32]], 15, 1.15, 6.2, { cols: C, block: 64 / 7, b: gol }); st.mh.low = add([[57.2, -32], [57.2, 32]], [[69.6, -32], [69.6, 32]], 15, 1.15, 6.2, { cols: C, block: 64 / 7, b: sub });
    // corners, left to right as seen from the pitch
    const arc = (sx, sz, x0, x1, z0, z1, n = 9) => Array.from({ length: n }, (_, i) => { const a = i / (n - 1) * Math.PI / 2; return [sx * (x0 + (x1 - x0) * Math.sin(a)), sz * (z1 - (z1 - z0) * (1 - Math.cos(a)))]; });
    for (const [sx, sz, zb, rev] of [[1, -1, 55, 0], [-1, -1, 55, 1], [1, 1, 52.5, 1], [-1, 1, 52.5, 0]]) { let f = arc(sx, sz, XW, 57.2, 32, 39.6), b = arc(sx, sz, XW, 69.6, 32, zb); if (rev) { f = f.reverse(); b = b.reverse(); } add(f, b, 15, 1.15, sz < 0 ? 7 : 6.3, { cols: 60, block: 7.4 }); }
  }

  // ---- West Stand: club tier, two floors of glass boxes, upper tier, arched steel roof
  const lit = [], glass = []; {
    add([[-54, -54], [54, -54]], [[-54, -62], [54, -62]], 9, 9.6, 13.2, { cols: 216, block: 12, base: 8.2, floor: 8 }); add([[-54, -60.6], [54, -60.6]], [[-54, -82], [54, -82]], 24, 19.8, 32.6, { cols: 216, block: 12, base: 18.6, floor: 18, lip: 1.2, wall: '#8c97a6' });
    solid.push(box(108, 1.9, .5, 0, 8.6, -53.8, STEEL), box(108, .4, 9, 0, 13.3, -66, '#d8dce2'), box(108, 1.2, .4, 0, 18.7, -60.4, STEEL), box(108, 18.5, 1, 0, 9.3, -96.4, '#a9684c'), box(108, 13, 1, 0, 25, -95.6, '#cfd6de'), box(108, .6, 14, 0, 31.4, -89, '#7d858f'));
    for (const y of [14.9, 17.3]) { glass.push([108, 2.1, 0, y, -62.6]); solid.push(box(108, .22, 2.2, 0, y - 1.1, -61.9, '#e3e7ec')); } for (let i = 0; i <= 27; i++) solid.push(box(.18, 4.8, .3, -54 + i * 4, 16.1, -62.4, '#dfe4ea'));
    for (const s of [-1, 1]) solid.push(box(1, 33, 40, s * 54.6, 16.5, -75, '#d7dce3'), box(3, 20, 14, s * 56, 10, -60, '#cdd3db'));
    const top = (x) => 6 * (1 - (x / 58) ** 2), roof = new Soup(), pan = new Soup(), n = 28, zs = [-45, -54, -63, -72, -81, -92], y = (x, z) => 37.4 + top(x) - (-45 - z) * .085;
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const a = -57 + i * 114 / n, b = a + 114 / n, z = zs[j], w = zs[j + 1]; pan.quad([a, y(a, z), z], [b, y(b, z), z], [b, y(b, w), w], [a, y(a, w), w], j < 3 ? '#c3d6ea' : '#8fa5bd'); }
    const S = [], T = (a, b, r, c = STEEL) => S.push(beam(a, b, r, c, 5));
    for (let i = 0; i <= n; i++) { const a = -57 + i * 114 / n, b = a + 114 / n; T([a, y(a, -45) + .25, -45], [a, y(a, -92) + .25, -92], .13); T([a, y(a, -45) - 2.4, -46], [a, y(a, -45), -45], .1); T([a, y(a, -45) - 2.4, -46], [a, y(a, -72) - .3, -72], .12); if (i < n) { T([a, y(a, -45), -45], [b, y(b, -45), -45], .26); T([a, y(a, -45) - 2.4, -46], [b, y(b, -45) - 2.4, -46], .2); T([a, y(a, -45) - 2.4, -46], [b, y(b, -45), -45], .1); T([a, y(a, -92), -92], [b, y(b, -92), -92], .2); } }
    for (const s of [-1, 1]) { // glazed ends and the tall masts that hold the roof
      const x = s * 57; for (let i = 0; i <= 8; i++) { const z = -46 - i * 5.6; T([x, 22 + Math.max(0, 6 - i * 3), z], [x, y(x, z), z], .12); if (i < 8) { T([x, 24, z], [x, y(x, z - 5.6), z - 5.6], .08); T([x, 29, z], [x, 29, z - 5.6], .08); } } glass.push([46, 11, x, 31, -68.5, s > 0 ? -Math.PI / 2 : Math.PI / 2, .35]);
      T([s * 52, y(52, -84), -84], [s * 48, 56, -78], .42); T([s * 44, y(44, -84), -84], [s * 48, 56, -78], .42); for (const [a, z] of [[30, -47], [40, -47], [54, -47], [56, -90]]) T([s * 48, 56, -78], [s * a, y(a, z), z], .1);
    }
    const r = mesh(pan.geo(), vcMat({ side: THREE.DoubleSide, transparent: true, opacity: .86 }), true, false); r.userData.ghost = true; G.add(r); const f = mesh(merge(S), vcMat()); f.userData.ghost = true; G.add(f); st.west = { y };
  }

  // ---- East Stand: the only one left from 1974, white roof hung from struts
  {
    add([[52, 51.5], [-52, 51.5]], [[52, 60], [-52, 60]], 9, 9.2, 13, { cols: 208, block: 11.555, base: 7.8, floor: 7.6 }); add([[52, 59.4], [-52, 59.4]], [[52, 79], [-52, 79]], 23, 19.2, 31, { cols: 208, block: 11.555, base: 18, floor: 17.4, lip: 1, wall: '#d9dde2' });
    solid.push(box(104, 1.7, .5, 0, 8.3, 51.3, STEEL), box(104, .4, 9, 0, 13.1, 64, '#d8dce2'), box(104, 1.2, .4, 0, 18.1, 59.2, STEEL), box(108, 30, 1, 0, 15, 80.4, '#c9ced5'), box(108, 3, 1.4, 0, 12, 80.6, STEEL)); glass.push([104, 4.4, 0, 15.4, 60.6, Math.PI]); for (let i = 0; i <= 26; i++) solid.push(box(.18, 4.8, .3, -52 + i * 4, 15.4, 60.4, '#dfe4ea'));
    for (const s of [-1, 1]) solid.push(box(1, 31, 30, s * 52.6, 15.5, 66, '#e8ebef'), box(4, 19, 14, s * 54.6, 9.5, 58, '#cdd3db'));
    const y = (z) => 39.4 - (z - 46) * .13, s = new Soup(), S = []; for (let i = 0; i < 39; i++) { const a = -55 + i * 110 / 39, b = a + 110 / 39; for (const [h, c] of [[0, i % 3 ? '#cfd6de' : '#9fb0c4'], [.5, i % 3 ? '#f4f6f8' : '#dfe4ea']]) s.quad([a, y(46) + h, 46], [b, y(46) + h, 46], [b, y(86) + h, 86], [a, y(86) + h, 86], c); s.quad([a, y(46) - .5, 46], [b, y(46) - .5, 46], [b, y(46) + .5, 46], [a, y(46) + .5, 46], WHITE); }
    for (let i = 0; i < 9; i++) { const x = -50 + i * 12.5; S.push(beam([x, y(62) + .4, 62], [x, 45.5, 56], .3, WHITE), beam([x, 45.5, 56], [x, y(47) + .5, 47], .14, STEEL), beam([x, 45.5, 56], [x, y(84) + .5, 84], .14, STEEL), box(.7, 1.5, 40, x, 0, 0, '#3a4048')); const g = S[S.length - 1]; g.rotateX(.13); g.translate(0, y(66) - 1, 66); }
    const r = mesh(merge([s.geo(), ...S]), vcMat({ side: THREE.DoubleSide })); r.userData.ghost = true; G.add(r);
  }

  // ---- the two ends: a long upper tier bent into the corners, low roof
  {
    const F0 = [[57.5, -50], [64.5, -45], [67.6, -36], [67.6, 36], [64.5, 45], [57.5, 50]], B0 = [[66, -66], [79, -58], [86, -44], [86, 44], [79, 58], [66, 66]], mir = (L) => L.map(([x, z]) => [-x, -z]), C = 144;
    const pic = (s, base, px, sx, step) => picture(C, 22, (x) => word(x, s, C / 2, base, px, sx, step)), num = (s, step) => pic(s, 20.6, 28, 2.15, step);
    const side = (m, a, b) => { const f = m ? mir(F0) : F0, k = m ? mir(B0) : B0, sx = m ? -1 : 1;
      const u = add(f, k, 22, 9, 20.6, { cols: C, block: 72 / 7, base: 7.4, floor: 6.8, lip: 1.2, a, b }); solid.push(box(.5, 1.7, 74, sx * 67.3, 7.9, 0, STEEL));
      const wall = new Soup(), top = new Soup(), rf = f.map(([x, z]) => [sx * (Math.abs(x) - (Math.abs(z) > 48 ? 1 : 5.6)), z * .96]), rb = k.map(([x, z]) => [x * 1.045, z * 1.03]);
      for (let i = 0; i < 5; i++) { const p = rf[i], q = rf[i + 1], g = rb[i], h = rb[i + 1]; const N = Math.max(1, Math.round(Math.hypot(h[0] - g[0], h[1] - g[1]) / 4)); for (let j = 0; j < N; j++) { const A = (P, Q, t) => [lerp(P[0], Q[0], t), lerp(P[1], Q[1], t)], a0 = A(p, q, j / N), a1 = A(p, q, (j + 1) / N), b0 = A(g, h, j / N), b1 = A(g, h, (j + 1) / N); for (const [e, c] of [[0, j % 2 ? '#8ea3ba' : '#6f8197'], [.5, j % 2 ? '#9aa5b1' : '#8f9aa7']]) top.quad([a0[0], 25.6 + e, a0[1]], [a1[0], 25.6 + e, a1[1]], [b1[0], 23.6 + e, b1[1]], [b0[0], 23.6 + e, b0[1]], c); }
        top.quad([p[0], 25, p[1]], [q[0], 25, q[1]], [q[0], 26.3, q[1]], [p[0], 26.3, p[1]], STEEL); wall.quad([h[0], 0, h[1]], [g[0], 0, g[1]], [g[0], 23.8, g[1]], [h[0], 23.8, h[1]], '#a56a4e'); for (const y of [6, 12, 18]) { const o = 1.004; wall.quad([h[0] * o, y, h[1] * o], [g[0] * o, y, g[1] * o], [g[0] * o, y + 2.2, g[1] * o], [h[0] * o, y + 2.2, h[1] * o], '#39506e'); } }
      const r = mesh(top.geo(), vcMat({ side: THREE.DoubleSide })); r.userData.ghost = true; G.add(r, mesh(wall.geo(), conc)); return u; };
    st.mh.up = side(0, pic('1905', 20.6, 28, 1.5, C / 7), null); st.shed.up = side(1, pic('SHED END', 18.6, 22, 1.9, 16.5), num('101', 27));
    st.subs = (n) => { const t = picture(C, 22, (x) => { const D = [...String(n)], gap = C / 7; D.forEach((d, i) => word(x, d, C / 2 + (i - (D.length - 1) / 2) * gap + 0, 20.6, 28, 1.5)); }); t.magFilter = THREE.NearestFilter; st.mh.up.uB.value = t; };
    // corner blocks between the stands: stairs and glass
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { solid.push(box(11, 21, 11, sx * 64, 10.5, sz * 70, '#b9c0c9'), box(11.4, .5, 11.4, sx * 64, 21.2, sz * 70, '#7d858f')); for (const y of [5, 10, 15]) solid.push(box(11.2, 2, 11.2, sx * 64, y, sz * 70, '#39506e')); }
  }

  // ---- glass: executive boxes with the lights on
  {
    const m = new THREE.MeshLambertMaterial({ color: '#23374f', emissive: '#ffd79a', emissiveIntensity: 0 }), c = new THREE.MeshLambertMaterial({ color: '#a9c4de', transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <emissivemap_fragment>', 'float r=h21(vec2(floor(vG.x/4.),floor(vG.y+9.))); totalEmissiveRadiance*=step(.25,r)*(.35+.65*r)*(.75+.25*smoothstep(-1.2,1.,vG.y));'); };
    for (const [w, h, x, y, z, ry = 0, op] of glass) { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), op ? c : m); o.position.set(x, y, z); o.rotation.y = ry; o.userData.ghost = true; G.add(o); }
    upd.push(({ k }) => { m.emissiveIntensity = lerp(.25, 1.15, smooth(.1, .7, k)); });
  }

  // ---- boards round the pitch and between the tiers
  {
    const strip = (parts, w, h, px, bg = '#06265a') => { const t = canvasTex(w, h, (x) => { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.textBaseline = 'middle'; x.font = F(px); let p = 24, i = 0; while (p < w - 100) { const s = parts[i % parts.length]; x.fillStyle = i % 2 ? '#f6c945' : '#ffffff'; if (p + x.measureText(s).width > w - 20) break; x.fillText(s, p, h / 2 + px * .06); p += x.measureText(s).width + px * 1.5; i++; } }); t.wrapS = THREE.RepeatWrapping; return t; };
    const lt = strip(['CHELSEA FC', '2026-YIL YAKUNLARI', 'CHELSEA UZ', 'STAMFORD BRIDGE'], 4096, 64, 50), m = new THREE.MeshBasicMaterial({ map: lt });
    for (const [x, z, w, ry] of [[0, -38, 104, 0], [-31, 38, 40, Math.PI], [31, 38, 40, Math.PI], [-55.6, 0, 68, Math.PI / 2], [55.6, 0, 68, -Math.PI / 2]]) { const g = new THREE.PlaneGeometry(w, .95), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 61); const p = new THREE.Mesh(g, m); p.position.set(x, .55, z); p.rotation.y = ry; G.add(p); solid.push(box(w, 1, .16, x - Math.sin(ry) * .1, .52, z - Math.cos(ry) * .1, '#1b1e24', ry)); }
    const ft = strip(['CHELSEA FOOTBALL CLUB', 'THE PRIDE OF LONDON', 'KEEP THE BLUE FLAG FLYING HIGH'], 4096, 96, 76, '#123c8c'), fm = new THREE.MeshBasicMaterial({ map: ft });
    for (const [x, y, z, w, ry] of [[0, 8.65, -53.5, 108, 0], [0, 8.35, 51, 104, Math.PI]]) { const g = new THREE.PlaneGeometry(w, 1.5), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * w / 64); const p = new THREE.Mesh(g, fm); p.position.set(x, y, z); p.rotation.y = ry; G.add(p); }
    upd.push(({ time, k }) => { lt.offset.x = (time * .012) % 1; m.color.setScalar(lerp(.95, 1.25, k)); fm.color.setScalar(lerp(.8, 1.05, k)); });
  }

  // ---- floodlights under the front edge of every roof
  {
    const L = [], yw = st.west.y; for (let i = 0; i < 34; i++) { const x = -49.5 + i * 3; L.push([x, yw(x, -45) - 3.1, -46]); } for (let i = 0; i < 26; i++) L.push([-50 + i * 4, 38.2, 46.6]); for (const s of [-1, 1]) for (let i = 0; i < 12; i++) L.push([s * 62.4, 24.2, -33 + i * 6]);
    for (const [x, y, z] of L) solid.push(box(Math.abs(x) > 60 ? .4 : 1.5, .9, Math.abs(x) > 60 ? 1.5 : .4, x + (Math.abs(x) > 60 ? Math.sign(x) * .4 : 0), y, z + (Math.abs(x) > 60 ? 0 : Math.sign(z) * .4), '#3b4148'));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(L.flat(), 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uL: { value: 0 }, uPx: { value: 1 } }, vertexShader: 'uniform float uPx; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*2600./-v.z,2.5*uPx,56.*uPx); }', fragmentShader: 'uniform float uL; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(.40,.20,d)*2.6+pow(max(1.-d,0.),3.)*.4; gl_FragColor=vec4(vec3(.92,.97,1.)*c*uL,1.); }' });
    const pt = new THREE.Points(g, m); pt.frustumCulled = false; G.add(pt); upd.push(({ flood, px }) => { m.uniforms.uL.value = flood; m.uniforms.uPx.value = px; });
  }

  // ---- dug-outs and the tunnel in front of the East Stand
  for (const c of [-15, 15]) { solid.push(box(11, .3, 2, c, .2, 38.6, '#33404e')); const d = new THREE.CylinderGeometry(1.6, 1.6, 11, 20, 1, true, 0, 1.75); d.rotateZ(Math.PI / 2); const m = mesh(d, new THREE.MeshLambertMaterial({ color: '#9cc4ee', transparent: true, opacity: .42, side: THREE.DoubleSide }), false); m.position.set(c, .5, 38.2); m.rotation.x = -1.35; G.add(m); for (let i = 0; i < 12; i++) solid.push(box(.62, .75, .5, c - 5 + i * .91, .75, 38.9, '#0f3f86')); }
  solid.push(box(5.4, 2.6, 5, 0, 1.3, 41.4, STEEL), box(4.2, 2.1, .2, 0, 1.05, 38.85, '#0b1220'));
  // vomitories in the long upper tiers
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const x = -45 + i * 18, z = s < 0 ? -68.5 : 67.2, y = s < 0 ? 24.4 : 23.8; solid.push(box(3.2, 2.5, 3, x, y, z, '#e6e9ed'), box(2.2, 1.9, .2, x, y, z - s * 1.5, '#1a2230')); }

  // ---- flags along the West Stand's roof, Uzbekistan's among them
  {
    const mk = (d) => canvasTex(256, 160, d), star = (x, a, b, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, v = i % 2 ? r * .4 : r; x.lineTo(a + Math.cos(q) * v, b + Math.sin(q) * v); } x.fill(); };
    const T = [mk((x, w, h) => { x.fillStyle = '#0d3fae'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(104); x.fillText('CFC', w / 2, h / 2 + 6); }),
      mk((x, w, h) => { x.fillStyle = '#0099b5'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h / 3, w, h / 3); x.fillStyle = '#1eb53a'; x.fillRect(0, h * 2 / 3, w, h / 3); x.fillStyle = '#ce1126'; x.fillRect(0, h / 3 - 2, w, 4); x.fillRect(0, h * 2 / 3 - 2, w, 4); x.fillStyle = '#fff'; x.beginPath(); x.arc(38, 27, 17, 0, 7); x.fill(); x.fillStyle = '#0099b5'; x.beginPath(); x.arc(44, 27, 17, 0, 7); x.fill(); x.fillStyle = '#fff'; [3, 4, 5].forEach((n, r) => { for (let i = 0; i < n; i++) star(x, 122 - i * 14, 13 + r * 14, 5.4); }); }),
      mk((x, w, h) => { x.fillStyle = '#f4f6fa'; x.fillRect(0, 0, w, h); x.fillStyle = '#0d3fae'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(104); x.fillText('1905', w / 2, h / 2 + 6); })];
    [-47, -37, -27.5, 22, 33, 44].forEach((x, i) => {
      const m = new THREE.MeshLambertMaterial({ map: T[(i + 1) % 3], side: THREE.DoubleSide }), ph = i * 1.7, y = st.west.y(x, -50); m.onBeforeCompile = (s) => { s.uniforms.uT = env.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `vec3 transformed=position; float fx=position.x/4.6; transformed.z+=sin(position.x*1.5-uT*5.+${ph.toFixed(1)})*.42*fx+sin(position.x*.7+position.y-uT*3.2)*.25*fx; transformed.y-=fx*fx*.5;`); };
      const g = new THREE.PlaneGeometry(4.6, 2.9, 14, 4); g.translate(2.3, 0, 0); const f = new THREE.Mesh(g, m); f.position.set(x, y + 5.6, -50); f.rotation.y = -.2 + (i % 2) * .25; f.userData.ghost = true; G.add(f); const p = mesh(cyl(.06, .08, 7, x, y + 3.6, -50, '#dfe3e6', 6), vcMat()); p.userData.ghost = true; G.add(p);
    });
  }
  G.add(mesh(merge(solid), conc)); upd.push(({ k }) => glows.forEach((u) => { u.uGlow.value = Math.max(u.lift || 0, smooth(.3, .8, k) * .32); }));
  return Object.assign(st, { G, update: (s) => upd.forEach((f) => f(s)) });
}
