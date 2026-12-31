import { THREE, env, rng, pairs, Soup, box, cyl, beam, merge, vcMat, mesh, canvasTex, paint, NOISE, SKY, smooth, lerp, F } from './util.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';

export const LAKE_Y = -1.6;
const unpack = (s) => { const b = Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), u = new Uint16Array(b.buffer); return Float32Array.from(u, (v) => v / 20 - 50); };
export function inPoly(x, z, P) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; }

export function buildWorld(scene, data, FONT, refl = 640, woods = 9500) {
  const R = rng(1907), lake = pairs(data.lake), upd = [], out = { skip: 1 }; // skip: redraw the reflection every n-th frame

  // ---- sky
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uK: env.k, uSun: env.sun, uT: env.time },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uT; ${NOISE} ${SKY}
    void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d);
      if(d.y>0.01){ vec2 p=d.xz/(d.y+.12); float n=fbm(p*1.25+vec2(uT*.006,0.)); float cl=smoothstep(.50,.80,n)*smoothstep(.02,.22,d.y);
        float s=pow(max(dot(normalize(d.xz),normalize(uSun.xz)),0.),1.5);
        vec3 lit=mix(mix(vec3(1.,.80,.62),vec3(.95,.42,.32),smoothstep(0.,.45,uK)),vec3(.03,.045,.09),smoothstep(.4,.9,uK));
        c=mix(c,mix(c*1.05,lit,.35+.5*s),cl*.75);
        vec2 q=d.xz/(d.y+.6)*130.; vec2 g=floor(q); float st=h21(g); vec2 o=fract(q)-.5;
        c+=vec3(.8,.88,1.)*step(.985,st)*smoothstep(.22,.0,length(o))*smoothstep(.55,.95,uK)*(1.-cl)*(.4+.9*h21(g+7.))*smoothstep(.05,.3,d.y);
      }
      gl_FragColor=vec4(c,1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ---- hills (real elevation)
  const hill = (d, yo, hole, inner) => {
    const h = unpack(d.h), n = d.n, st = 2 * d.half / (n - 1);
    // where the coarse sheet runs under the fine one keep it below, or the camera looks under it at the sky
    if (inner) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = -d.half + i * st, z = -d.half + j * st; if (Math.max(Math.abs(x), Math.abs(z)) > inner.half) continue;
      let lo = 1e9; for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const p = Math.min(inner.n - 1, Math.max(0, Math.round((x + inner.half) / inner.st) + a)), q = Math.min(inner.n - 1, Math.max(0, Math.round((z + inner.half) / inner.st) + b)); lo = Math.min(lo, inner.h[q * inner.n + p]); }
      h[j * n + i] = Math.min(h[j * n + i], lo);
    }
    const pos = [], col = [], idx = [], c = new THREE.Color(), A = new THREE.Color('#263d1f'), B = new THREE.Color('#3a5227'), C = new THREE.Color('#6d7a5c');
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const y = h[j * n + i]; pos.push(-d.half + i * st, y + yo, -d.half + j * st); c.copy(A).lerp(B, R()).lerp(C, smooth(500, 1100, y)); if (y < 3) c.set('#6f7560'); col.push(c.r, c.g, c.b); }
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const x = -d.half + (i + .5) * st, z = -d.half + (j + .5) * st; if (hole && Math.max(Math.abs(x), Math.abs(z)) < hole) continue;
      const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = vcMat(inner ? { side: THREE.DoubleSide } : {}); m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat dd=distance(vW,cameraPosition); float n1=vn(vW.xz*.16+vW.y*.1), n3=vn(vW.xz*.05-vW.y*.06), n2=vn(vW.xz*.011); diffuseColor.rgb*=mix(1.,(.42+.75*n1)*(.6+.7*n3)*1.35,smoothstep(7500.,900.,dd))*(.7+.55*n2);');
    };
    const o = mesh(g, m, false, false); scene.add(o); return { h, n, st, half: d.half };
  };
  const near = hill(data.near, 0), far = hill(data.far, -3, 1990, near);
  const ground = (x, z) => { const i = Math.round((x + near.half) / near.st), j = Math.round((z + near.half) / near.st); return i < 0 || j < 0 || i >= near.n || j >= near.n ? 0 : near.h[j * near.n + i]; };

  // ---- flat town ground + quay wall
  {
    const s = new THREE.Shape(); const Rr = 2150; s.moveTo(-Rr, -Rr); s.lineTo(Rr, -Rr); s.lineTo(Rr, Rr); s.lineTo(-Rr, Rr);
    const hole = lake.map(([x, z]) => new THREE.Vector2(Math.max(-Rr + 1, Math.min(Rr - 1, x)), Math.max(-Rr + 1, z)));
    s.holes.push(new THREE.Path(hole));
    const g = new THREE.ShapeGeometry(s); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i), -0.05, p.getY(i));
    const ix = g.index; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
    g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } g.computeVertexNormals(); }
    const m = new THREE.MeshLambertMaterial({ color: '#77796d' });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        float park=smoothstep(4.,-4.,max(abs(vG.x-215.)-100.,abs(vG.y+8.)-62.)); float gr=vn(vG*.05); diffuseColor.rgb*=.8+.3*vn(vG*.4);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.17,.055)*(.8+.5*gr),max(park*smoothstep(.25,.4,gr+.12),smoothstep(260.,420.,length(vG))*smoothstep(.42,.55,gr)));`);
    };
    scene.add(mesh(g, m, false, true));
    const q = new Soup(); for (let i = 0; i < lake.length; i++) { const [a, b] = lake[i], [c, d] = lake[(i + 1) % lake.length]; if (Math.min(b, d) < -2100) continue; q.quad([a, 0, b], [c, 0, d], [c, -4, d], [a, -4, b], '#a19c90'); q.quad([c, 0, d], [a, 0, b], [a, -4, b], [c, -4, d], '#a19c90'); }
    scene.add(mesh(q.geo(), vcMat(), false, false));
    const rd = new Soup(); for (const [w, pp] of data.roads) { const P = pairs(pp); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], L = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / L * w / 2, nz = (c - a) / L * w / 2; if (Math.max(Math.abs((a + c) / 2) / 1, Math.abs((b + d) / 2)) < 50) continue; rd.quad([a + nx, .03, b + nz], [c + nx, .03, d + nz], [c - nx, .03, d - nz], [a - nx, .03, b - nz], '#4c4d50'); } }
    const rg = rd.geo(); { const n = rg.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); }
    scene.add(mesh(rg, vcMat({ side: THREE.DoubleSide }), false, true));
  }

  // ---- lake
  const N = 128, nd = new Uint8Array(N * N * 4), hgt = new Float32Array(N * N);
  for (let o = 0; o < 26; o++) { const kx = Math.round((R() - .5) * 14), ky = Math.round((R() - .5) * 14), ph = R() * 6.28, am = 1 / (1 + Math.hypot(kx, ky)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) hgt[j * N + i] += am * Math.sin(6.2832 * (kx * i + ky * j) / N + ph); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = hgt[j * N + (i + 1) % N] - hgt[j * N + (i + N - 1) % N], b = hgt[((j + 1) % N) * N + i] - hgt[((j + N - 1) % N) * N + i], v = new THREE.Vector3(-a * 1.6, -b * 1.6, 1).normalize(), k = (j * N + i) * 4; nd[k] = v.x * 127 + 128; nd[k + 1] = v.y * 127 + 128; nd[k + 2] = v.z * 127 + 128; nd[k + 3] = 255; }
  const nt = new THREE.DataTexture(nd, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
  const water = new Water(new THREE.PlaneGeometry(9000, 9000), { textureWidth: refl, textureHeight: Math.round(refl * 1.25), waterNormals: nt, sunDirection: env.sun.value.clone(), sunColor: 0xffc489, waterColor: 0x0b2c3c, distortionScale: 1.5, fog: true });
  water.material.fragmentShader = water.material.fragmentShader.replace('vec3( 0.1 ) + reflectionSample', 'vec3( 0.012, 0.02, 0.03 ) + reflectionSample'); water.rotation.x = -Math.PI / 2; water.position.set(600, LAKE_Y, -4300); water.material.uniforms.size.value = 5.5; water.userData.ghost = true; { const mirror = water.onBeforeRender; let c = 0; water.onBeforeRender = (...a) => { if (c++ % out.skip === 0) mirror.apply(water, a); }; } scene.add(water);

  // ---- town
  const wallCols = ['#e9dcc3', '#e2c9a0', '#d9b48c', '#e8e4da', '#d8a58a', '#cfc6b4', '#ead2b5', '#c9b8a0', '#dfb79a'].map((c) => new THREE.Color(c)), tiles = ['#a4573a', '#96502f', '#b0654a', '#8d5238'].map((c) => new THREE.Color(c));
  const wall = new Soup(), roof = new Soup(), occupied = [];
  const extrude = (P, h, wc, hip, rc, y0 = 0) => {
    let ar = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; ar += a * d - c * b; } if (ar > 0) P = P.slice().reverse();
    let u = 0; const sd = R(), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
    for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length], L = Math.hypot(c - a, d - b); wall.quad([a, y0, b], [c, y0, d], [c, y0 + h, d], [a, y0 + h, b], wc, [[u, 0, sd, h], [u + L, 0, sd, h], [u + L, h, sd, h], [u, h, sd, h]]); u += L; }
    if (hip) { const rh = Math.min(3.2, .22 * Math.sqrt(Math.abs(ar) / 2)), e = 1.04; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; roof.tri([cx + (a - cx) * e, y0 + h, cz + (b - cz) * e], [cx + (c - cx) * e, y0 + h, cz + (d - cz) * e], [cx, y0 + h + rh, cz], rc); } } else {
      const tr = THREE.ShapeUtils.triangulateShape(P.map(([a, b]) => new THREE.Vector2(a, b)), []); for (const [i, j, k] of tr) { const A = P[i], B = P[j], C = P[k], s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); const t = s > 0 ? [A, C, B] : [A, B, C]; roof.tri(...t.map(([x, z]) => [x, y0 + h, z]), rc); }
    }
  };
  for (const [h, hip, pp] of data.buildings) {
    const P = pairs(pp), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
    if (Math.abs(cx) < 100 && cz > -70 && cz < 80) continue;
    if (cx > 95 && cx < 125 && cz > -115 && cz < -70) continue;
    const y = Math.max(0, ground(cx, cz) - 1), wc = wallCols[(R() * wallCols.length) | 0]; occupied.push([cx, cz, Math.sqrt(P.reduce((s, p) => Math.max(s, (p[0] - cx) ** 2 + (p[1] - cz) ** 2), 0))]);
    extrude(P, h + (y > 2 ? 3 : 0), wc, hip, hip ? tiles[(R() * 4) | 0] : new THREE.Color(R() < .35 ? '#a4573a' : '#8b8a86').multiplyScalar(.8 + R() * .3), Math.max(0, y - 3));
  }
  const nov = pairs(data.named['110021218']); extrude(nov, 19, new THREE.Color('#ede4d2'), 0, new THREE.Color('#85837e'));
  occupied.push([50, 98, 36]);
  const wm = vcMat(); wm.onBeforeCompile = (s) => {
    s.uniforms.uK = env.k;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aw; varying vec4 vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA=aw;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; uniform float uK; ${NOISE}`).replace('#include <emissivemap_fragment>', `
      vec2 g=vec2(vA.x/2.9,vA.y/3.15); vec2 f=fract(g),id=floor(g); float w=step(.30,f.x)*step(f.x,.70)*step(.28,f.y)*step(f.y,.80)*step(vA.y,vA.w-.6)*step(.4,vA.y);
      float aa=clamp(1.-fwidth(g.x)*1.1,0.,1.); w=mix(.18,w,aa); float on=step(.60,h21(id+vA.z*91.)); vec3 wc=mix(vec3(1.,.72,.38),vec3(1.,.86,.62),h21(id+3.));
      diffuseColor.rgb*=mix(1.,.38,w); diffuseColor.rgb*=.86+.14*smoothstep(0.,4.,vA.y);
      totalEmissiveRadiance+=wc*w*mix(.4,on,aa)*smoothstep(.25,.7,uK)*1.5;`);
  };
  scene.add(mesh(wall.geo(), wm), mesh(roof.geo(), vcMat()));

  // ---- landmarks
  const L = [];
  { // Monumento ai Caduti (Sant'Elia / Terragni): two pylons, recessed slab, stepped base
    const x = 111, z = -94, w = '#e6e0d3', v = '#d8d1c2';
    L.push(box(16, 1.2, 30, x, .6, z, v), box(14, 1.4, 24, x, 1.9, z, w));
    for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(5.2, 30, 5.2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * 1.7); g.translate(x, 17.5, z + s * 5.6); L.push(paint(g.toNonIndexed(), w)); }
    L.push(box(3, 25, 7, x, 15, z, v), box(5.4, 3, 16.4, x, 31, z, w), box(4, 2.2, 12, x, 33.4, z, w));
  }
  { // Tempio Voltiano
    const x = 239, z = -65, w = '#efe8d8';
    L.push(box(24, 1.6, 24, x, .8, z, w), box(17, 9, 17, x, 6, z, w), box(20, 1.6, 20, x, 11.2, z, w), cyl(7, 7.4, 4, x, 13.8, z, w, 28)); const d = new THREE.SphereGeometry(7, 28, 10, 0, 6.3, 0, 1.57); d.scale(1, .62, 1); d.translate(x, 15.6, z); L.push(paint(d.toNonIndexed(), '#b9c0b4'));
    for (let i = 0; i < 6; i++) for (const [dx, dz] of [[-9 + i * 3.6, -9], [-9 + i * 3.6, 9]]) L.push(cyl(.55, .62, 8.6, x + dx, 6, z + dz, '#f6f0e2', 10));
  }
  { // Aero Club hangar (vaulted white roof)
    const x0 = -135, x1 = -101, z0 = -43, z1 = -10, s = new Soup(), n = 14; const f = (t) => [lerp(z0, z1, t), 7 + 5 * Math.sin(Math.PI * t)];
    for (let i = 0; i < n; i++) { const [za, ya] = f(i / n), [zb, yb] = f((i + 1) / n); s.quad([x0, ya, za], [x0, yb, zb], [x1, yb, zb], [x1, ya, za], '#f0f1ef'); for (const x of [x0, x1]) { s.quad([x, 0, za], [x, 0, zb], [x, yb, zb], [x, ya, za], '#dfe0dc'); s.quad([x, 0, zb], [x, 0, za], [x, ya, za], [x, yb, zb], '#dfe0dc'); } }
    s.quad([x0, 0, z0], [x1, 0, z0], [x1, 7, z0], [x0, 7, z0], '#dfe0dc'); s.quad([x1, 0, z1], [x0, 0, z1], [x0, 7, z1], [x1, 7, z1], '#dfe0dc'); scene.add(mesh(s.geo(), vcMat({ side: THREE.DoubleSide })));
  }
  // Yacht club / rowing club terraces between Distinti and the lake
  for (const [x, z, w, d] of [[-45, -87, 46, 17], [24, -93, 44, 18]]) {
    L.push(box(w, 4.2, d, x, 2.1, z, '#f1ece1'), box(w + 1.6, .35, d + 1.6, x, 4.4, z, '#d9d2c4'), box(w * .62, 3, d * .55, x - w * .08, 6, z + 1, '#f7f4ee'), box(w * .66, .3, d * .66, x - w * .08, 7.6, z + 1, '#ffffff'), box(w * .56, 1.7, .1, x - w * .08, 6.1, z + 1 - d * .28, '#4f7f9c'));
    for (let i = 0; i < 11; i++) { const u = x - w / 2 + 2 + i * (w - 4) / 10; L.push(box((w - 4) / 10 - .7, 2.6, .12, u, 2.1, z - d / 2 - .04, '#3c5f78'), box(.08, 1, .08, x - w / 2 + i * w / 10, 5, z - d / 2 - .6, '#ffffff')); }
    L.push(box(w, .07, .07, x, 5.5, z - d / 2 - .6, '#ffffff'));
    for (let i = 0; i < 6; i++) { const u = x + w * .28 + (i % 3) * 3, v = z - 4 + (i >> 1) * 3.2; L.push(cyl(.05, .05, 2.2, u, 5.5, v, '#ffffff', 5)); const c = new THREE.ConeGeometry(1.5, .7, 8); c.translate(u, 6.9, v); L.push(paint(c.toNonIndexed(), i % 2 ? '#1660b4' : '#ffffff')); }
  }
  L.push(box(21, .5, 10, 58, .3, -98, '#e9e4d8'), box(18, .1, 7, 58, .6, -98, '#35b7c9'));
  // piers
  for (const pp of data.piers) { const P = pairs(pp); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); if (l < 1) continue; L.push(box(l + 1.6, .35, 2, (a + c) / 2, LAKE_Y + .75, (b + d) / 2, '#a8957a', -Math.atan2(d - b, c - a))); } }
  scene.add(mesh(merge(L), vcMat()));

  // ---- boats
  {
    const s = new Soup(), W = '#f3f3f0', H = [[-1, 0, 2.6], [1, 0, 2.6], [1.15, 0, -.5], [0, .25, -3.4], [-1.15, 0, -.5]]; const lo = H.map(([x, , z]) => [x * .7, -.7, z * .86]);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; s.quad(H[i], H[j], lo[j], lo[i], W); s.quad(H[j], H[i], lo[i], lo[j], W); }
    s.tri(H[0], H[1], H[2], '#c9a77a'); s.tri(H[0], H[2], H[4], '#c9a77a'); s.tri(H[4], H[2], H[3], W);
    const g = merge([s.geo(), box(1.3, .8, 1.5, 0, .4, .2, '#dfe6ea'), box(1.1, .3, .5, 0, .75, -.6, '#22384a')]);
    const spots = []; const row = (x0, z0, x1, z1, n, ry) => { for (let i = 0; i < n; i++) if (R() < .9) spots.push([lerp(x0, x1, i / (n - 1)), lerp(z0, z1, i / (n - 1)), ry + (R() - .5) * .12]); };
    row(-58, -128, -13, -127.4, 14, 0); row(-58, -136.6, -14, -135.6, 14, Math.PI); row(-7, -136, -7, -164, 8, -Math.PI / 2); row(-60, -164, -14, -163.4, 14, 0); row(-60, -172, -6, -171.6, 16, Math.PI);
    for (let i = 0; i < 26; i++) spots.push([lerp(-420, 520, R()), lerp(-330, -900, R()), R() * 6.28]);
    const im = new THREE.InstancedMesh(g, vcMat({ side: THREE.DoubleSide }), spots.length), o = new THREE.Object3D(); spots.forEach(([x, z, ry], i) => { if (!inPoly(x, z, lake)) { o.scale.setScalar(.001); } else o.scale.setScalar(.85 + R() * .45); o.position.set(x, LAKE_Y + .45, z); o.rotation.y = ry; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); scene.add(im);
  }

  // ---- trees
  {
    const blob = (r, x, y, z, c, sq = 1) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, q = rng(x * 77 + y * 13 + r); const m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(); const f = (m[k] ??= .86 + q() * .28); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sq, p.getZ(i) * f); } { const N = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sq, p.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y * .8 + .25, v.z); } } g.translate(x, y, z); const n = g.attributes.position.count, a = new Float32Array(n * 3), C = new THREE.Color(c); for (let i = 0; i < n; i++) { const s = lerp(.42, 1.0, smooth(y - r, y + r, g.attributes.position.getY(i))); a.set([C.r * s, C.g * s, C.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const round = merge([cyl(.18, .28, 3, 0, 1.5, 0, '#5b4a38', 6), blob(2.6, 0, 5.2, 0, '#4b6b2c'), blob(1.9, 1.3, 4.2, .8, '#44642a'), blob(1.8, -1.2, 4.4, -.7, '#557534')]);
    const cyp = merge([blob(1.1, 0, 5, 0, '#2c4524', 4.4)]);
    const T = [], add = (x, z, s) => { if (inPoly(x, z, lake) || (Math.abs(x) < 104 && Math.abs(z) < 82) || (x > 92 && x < 132 && z > -118 && z < -66) || (x < -98 && x > -140 && z > -46 && z < -8)) return; for (const [a, b, r] of occupied) if (Math.hypot(a - x, b - z) < r * .85 + 2) return; T.push([x, z, s]); };
    data.trees.forEach(([x, z]) => add(x, z, 1.1 + R() * .7));
    for (let i = 0; i < 210; i++) add(lerp(112, 318, R()), lerp(-58, 66, R()), 1.1 + R() * 1.1);
    for (let i = 0; i < 46; i++) add(-104 - (i % 2) * 7, -6 + (i >> 1) * 4.6, 1.2 + R() * .3);
    for (const [w, pp] of data.roads) { const P = pairs(pp); if (w < 8) continue; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); for (let s = 5; s < l; s += 12) if (R() < .55) { const nx = -(d - b) / l * (w / 2 + 2), nz = (c - a) / l * (w / 2 + 2); add(a + (c - a) * s / l + nx, b + (d - b) * s / l + nz, .9 + R() * .5); } } }
    for (let i = 0; i < 700; i++) { const an = R() * 6.28, r = 260 + R() * 800, x = Math.cos(an) * r, z = Math.sin(an) * r; add(x, z, 1 + R() * .9); }
    const C = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) for (const e of [0, 1]) C.push([111 + s * (15 + e * 5), -86 - i * 3.6, .8 + R() * .2]);
    const leaf = vcMat(); leaf.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(instanceMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat ld=distance(vL,cameraPosition); float l1=vn(vL.xz*2.1+vL.y*1.7), l2=vn(vL.xy*4.3+vL.z*3.1); diffuseColor.rgb*=mix(1.,.45+.75*l1+.35*l2,smoothstep(420.,40.,ld));');
    };
    const put = (g, A) => { const im = new THREE.InstancedMesh(g, leaf, A.length), o = new THREE.Object3D(), c = new THREE.Color(); A.forEach(([x, z, s], i) => { o.position.set(x, Math.max(0, ground(x, z) - 1), z); o.rotation.y = R() * 6.28; o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setRGB(.85 + R() * .4, .85 + R() * .3, .8 + R() * .3)); }); im.castShadow = im.receiveShadow = true; scene.add(im); };
    put(round, T); put(cyp, C.filter(([x, z]) => !inPoly(x, z, lake)));
    const wood = []; for (let i = 0, q = 0; i < woods && q < 90000; q++) { const an = R() * 6.28, r = 380 + Math.sqrt(R()) * 1650, x = Math.cos(an) * r, z = Math.sin(an) * r, y = ground(x, z); if (y < 4 || y > 420 || inPoly(x, z, lake)) continue; let hit = false; if (r < 1000) for (const [a, b, c] of occupied) if (Math.abs(a - x) < c + 9 && Math.abs(b - z) < c + 9) { hit = true; break; } if (hit) continue; wood.push([x, z, .95 + R() * R() * 1.7]); i++; }
    const crown = merge([blob(5.6, 0, 2.6, 0, '#38542a', .8)]); put(crown, wood);
  }

  // ---- lights of the hillside villas and street lamps
  {
    const p = [], c = []; const pushL = (x, y, z, s) => { p.push(x, y, z); c.push(1, .62 + R() * .25, .28 + R() * .3, s); };
    for (let i = 0, t = 0; i < 2600 && t < 60000; t++) { const x = (R() - .5) * 4200, z = (R() - .5) * 4200, y = ground(x, z); if (y < 1 || y > 420 || inPoly(x, z, lake)) continue; if (R() > Math.exp(-y / 110)) continue; pushL(x, y + 5, z, 5 + R() * 6); i++; }
    for (const [, pp] of data.roads) { const P = pairs(pp); for (const [x, z] of P) if (Math.hypot(x, z) > 90) pushL(x, 7, z, 6); }
    for (let i = 0; i < lake.length; i += 2) if (lake[i][1] > -1500) pushL(lake[i][0], 5, lake[i][1], 6);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: env.k, uPx: { value: 1 } }, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC=aC.rgb; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(aC.w*uPx*620./-v.z,1.6*uPx,9.*uPx); }', fragmentShader: 'varying vec3 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d)*smoothstep(.25,.75,uK)*1.4,1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); upd.push(({ px }) => { m.uniforms.uPx.value = px; });
  }

  // ---- "2026" standing in the lake
  const gate = new THREE.Group(); {
    const g = new TextGeometry('2026', { font: FONT, size: 46, depth: 9, curveSegments: 10, bevelEnabled: true, bevelSize: .5, bevelThickness: .6, bevelSegments: 2 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, 0);
    const front = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#cfe0ff', emissiveIntensity: .3 }), side = new THREE.MeshLambertMaterial({ color: '#1660b4', emissive: '#1660b4', emissiveIntensity: .15 });
    const m = mesh(g, [front, side], false, false); gate.add(m);
    const W = b.max.x - b.min.x + 14; const PH = 384, bh = W * PH / 2048; m.position.y = bh - .3; const bt = canvasTex(2048, PH, (x, w, h) => { x.fillStyle = '#0b3a75'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(176); x.letterSpacing = '26px'; x.fillText('ИТОГИ ГОДА', w / 2 + 13, 118); x.fillStyle = '#9fd4ff'; x.font = F(168); x.letterSpacing = '4px'; x.fillText('t.me/FComo1907', w / 2 + 2, 278); });
    const bm = new THREE.MeshLambertMaterial({ color: '#0b3a75' }), bf = new THREE.MeshLambertMaterial({ map: bt, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: .25 });
    const ba = mesh(new THREE.BoxGeometry(W, bh, 16), [bm, bm, bm, bm, bf, bm], false, false); ba.position.set(0, bh / 2 - .5, 4); gate.add(ba);
    gate.position.set(0, LAKE_Y, -330); Object.assign(gate.userData, { w: b.max.x - b.min.x, y: LAKE_Y + bh - .1, plate: [W, bh] }); scene.add(gate);
    upd.push(({ t, b, lakeside, free }) => { gate.rotation.y = lakeside ?? t < 20 ? Math.PI : 0; const s = smooth(2.2, 5.2, b[6]); gate.position.y = LAKE_Y - 66 * s; gate.visible = s < 1 && (free || t < 20 || b[6] > 0); }); // out of sight behind the Distinti banners
  }

  // ---- seaplane of the Aero Club
  const plane = new THREE.Group(); plane.userData.ghost = gate.userData.ghost = true; {
    const y = '#f4f4f0', b = '#1660b4', r = '#c8102e', P = [];
    const f = new THREE.CylinderGeometry(.2, .66, 6.6, 12); f.rotateX(Math.PI / 2); f.translate(0, 0, .6); P.push(paint(f.toNonIndexed(), y));
    P.push(box(11, .16, 1.5, 0, .85, -.6, y), box(1.05, .8, 2, 0, .45, -.7, '#22384a'), box(3.6, .1, .8, 0, .1, 3.5, y), box(.12, 1.5, .9, 0, .8, 3.55, b), cyl(.5, .5, .2, 0, 0, -2.8, r), box(1.4, .02, 1.5, -4.8, .95, -.6, r), box(1.4, .02, 1.5, 4.8, .95, -.6, r));
    for (const s of [-1, 1]) { P.push(box(.55, .5, 5.2, s * 1.35, -1.6, -.3, y), beam([s * .5, -.3, -.9], [s * 1.35, -1.4, -.9], .06, '#888'), beam([s * .5, -.3, .8], [s * 1.35, -1.4, .8], .06, '#888'), beam([s * .6, .1, -.6], [s * 3, .8, -.6], .06, '#888')); }
    plane.add(mesh(merge(P), vcMat(), false, false)); const pr = mesh(box(3, .16, .05, 0, 0, -2.95, '#555'), vcMat(), false, false); plane.add(pr); plane.scale.setScalar(2.1); scene.add(plane);
    upd.push(({ planeT, time }) => { plane.visible = planeT >= 0 && planeT < 1; if (!plane.visible) return; pr.rotation.z = time * 38; const p = (u) => new THREE.Vector3(lerp(-42, 92, u) + Math.sin(u * 3) * 14, lerp(34, 62, u * u), lerp(-470, 150, u)); const a = p(planeT), q = p(planeT + .01); plane.position.copy(a); plane.lookAt(a.clone().multiplyScalar(2).sub(q)); plane.rotateZ(Math.sin(planeT * 5) * .22); });
  }

  upd.push(({ k, time }) => {
    water.material.uniforms.time.value = time * .55;
    water.material.uniforms.sunColor.value.set('#ffb070').multiplyScalar(lerp(1.0, 0, smooth(.15, .6, k)));
    water.material.uniforms.waterColor.value.set('#0d3a4c').lerp(new THREE.Color('#02070f'), smooth(.1, .9, k));
  });
  return Object.assign(out, { water, gate, lake, update: (s) => upd.forEach((f) => f(s)) });
}
