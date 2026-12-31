import { THREE, env, rng, pairs, Soup, box, cyl, beam, merge, vcMat, mesh, paint, canvasTex, NOISE, SKY, smooth, lerp, F, fit } from '../../stadium3d/src/util.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { at, GATE, AXIS } from './tour.js';
import { CHANNEL } from './content.js';

// London round Stamford Bridge: streets, houses, parks and the Thames from OpenStreetMap, made-up terraces further out, the skyline at its true bearings.
export const RIVER_Y = -3;
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const T = Math.PI / 180;

export function buildWorld(scene, data, FONT, refl = 640, woods = 3200) {
  const R = rng(1905), river = pairs(data.river), upd = [], out = { skip: 1 }; // skip: redraw the reflection every n-th frame
  env.sun.value.set(-.80, .31, -.50).normalize(); // a winter sun low behind the corner of Shed End and West Stand
  const wet = (() => { // raster of the river: thousands of questions "is this water?"
    const n = 520, h = 2600, g = new Uint8Array(n * n); for (let j = 0; j < n; j++) { const z = -h + (j + .5) * 2 * h / n, X = []; for (let i = 0, k = river.length - 1; i < river.length; k = i++) { const [a, b] = river[i], [d, e] = river[k]; if ((b > z) !== (e > z)) X.push((d - a) * (z - b) / (e - b) + a); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.round((X[q] + h) / 10)); i < Math.min(n, (X[q + 1] + h) / 10); i++) g[j * n + i] = 1; }
    return (x, z, r = 0) => { for (const [a, b] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) { const i = Math.floor((x + a + h) / 10), j = Math.floor((z + b + h) / 10); if (i >= 0 && j >= 0 && i < n && j < n && g[j * n + i]) return true; } return false; };
  })();

  // ---- sky
  {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uK: env.k, uSun: env.sun, uT: env.time },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uT; ${NOISE} ${SKY}
      void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d);
        if(d.y>0.01){ vec2 p=d.xz/(d.y+.12); float n=fbm(p*1.25+vec2(uT*.006,3.)); float cl=smoothstep(.46,.80,n)*smoothstep(.02,.22,d.y);
          float s=pow(max(dot(normalize(d.xz),normalize(uSun.xz)),0.),1.5);
          vec3 lit=mix(mix(vec3(1.,.80,.62),vec3(.95,.42,.32),smoothstep(0.,.45,uK)),vec3(.03,.045,.09),smoothstep(.4,.9,uK));
          c=mix(c,mix(c*1.05,lit,.35+.5*s),cl*.75);
          vec2 q=d.xz/(d.y+.6)*130.; vec2 g=floor(q); float st=h21(g); vec2 o=fract(q)-.5;
          c+=vec3(.8,.88,1.)*step(.988,st)*smoothstep(.22,.0,length(o))*smoothstep(.55,.95,uK)*(1.-cl)*(.4+.9*h21(g+7.))*smoothstep(.05,.3,d.y);
        }
        c+=vec3(.16,.10,.05)*smoothstep(.22,-.02,d.y)*smoothstep(.5,1.,uK); // the glow of the city
        gl_FragColor=vec4(c,1.); }`,
    });
    const o = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o);
  }

  // ---- ground, embankment, parks, streets, railway
  const flatGeo = (P, holes = []) => { const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))); holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; };
  const strip = (s, P, w, y, c) => { for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], L = Math.hypot(d - a, e - b) || 1, nx = -(e - b) / L * w / 2, nz = (d - a) / L * w / 2, ex = (d - a) / L * w * .3, ez = (e - b) / L * w * .3; s.quad([a + nx - ex, y, b + nz - ez], [d + nx + ex, y, e + nz + ez], [d - nx + ex, y, e - nz + ez], [a - nx - ex, y, b - nz - ez], c); } };
  const up = (g) => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  {
    const B = 2600, m = new THREE.MeshLambertMaterial({ color: '#73736a' }), F0 = 11000; m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat gr=vn(vG*.045), r=length(vG); diffuseColor.rgb*=.78+.34*vn(vG*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.05)*(.8+.5*gr),smoothstep(130.,190.,r)*smoothstep(.44,.60,gr));');
    };
    const g = [mesh(flatGeo([[-B, -B], [B, -B], [B, B], [-B, B]], [river, [[-56, -38], [56, -38], [56, 38], [-56, 38]] /* the pitch: nothing may lie close under it */]), m, false, true)]; for (const [a, b, c, d] of [[-F0, -F0, F0, -B], [-F0, B, F0, F0], [-F0, -B, -B, B], [B, -B, F0, B]]) g.push(mesh(flatGeo([[a, b], [c, b], [c, d], [a, d]]), m, false, false)); for (const o of g) { up(o.geometry); o.position.y = -.05; scene.add(o); }
    const q = new Soup(); for (let i = 0; i < river.length; i++) { const [a, b] = river[i], [c, d] = river[(i + 1) % river.length]; if (Math.max(Math.abs(a), Math.abs(b)) > 2590 && Math.max(Math.abs(c), Math.abs(d)) > 2590) continue; for (const s of [0, 1]) { const [p, e] = s ? [[a, b], [c, d]] : [[c, d], [a, b]]; q.quad([p[0], .9, p[1]], [e[0], .9, e[1]], [e[0], -6, e[1]], [p[0], -6, p[1]], '#8f887b'); } } scene.add(mesh(q.geo(), vcMat(), false, false));
    const off = (k) => ({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 6 }), gs = data.greens.map(([c, p]) => paint(flatGeo(pairs(p)).toNonIndexed(), c ? '#3d4a2b' : '#3f5a2c')); { const o = mesh(up(merge(gs)), vcMat(off(1)), false, true); scene.add(o); }
    const near = ([a, b], [c, d]) => Math.max(Math.abs((a + c) / 2) / 92, Math.abs((b + d) / 2) / 86) < 1, rd = new Soup(); for (const [w, p] of data.roads) { const P = pairs(p); for (let i = 0; i < P.length - 1; i++) if (!near(P[i], P[i + 1])) strip(rd, [P[i], P[i + 1]], w, 0, '#47484b'); } scene.add(mesh(up(rd.geo()), vcMat(off(2)), false, true));
    const rl = new Soup(); for (const p of data.rails) { strip(rl, pairs(p), 3.6, .0, '#4b443c'); } scene.add(mesh(up(rl.geo()), vcMat(off(3)), false, true));
  }

  // ---- the Thames
  {
    const N = 128, nd = new Uint8Array(N * N * 4), h = new Float32Array(N * N);
    for (let o = 0; o < 26; o++) { const kx = Math.round((R() - .5) * 14), ky = Math.round((R() - .5) * 14), ph = R() * 6.28, am = 1 / (1 + Math.hypot(kx, ky)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] += am * Math.sin(6.2832 * (kx * i + ky * j) / N + ph); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], b = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i], v = new THREE.Vector3(-a * 1.6, -b * 1.6, 1).normalize(), k = (j * N + i) * 4; nd[k] = v.x * 127 + 128; nd[k + 1] = v.y * 127 + 128; nd[k + 2] = v.z * 127 + 128; nd[k + 3] = 255; }
    const nt = new THREE.DataTexture(nd, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
    const w = out.water = new Water(new THREE.PlaneGeometry(5190, 5190), { textureWidth: refl, textureHeight: Math.round(refl * 1.25), waterNormals: nt, sunDirection: env.sun.value.clone(), sunColor: 0xffc489, waterColor: 0x0b2c3c, distortionScale: 1.5, fog: true });
    w.material.fragmentShader = w.material.fragmentShader.replace('vec3( 0.1 ) + reflectionSample', 'vec3( 0.014, 0.02, 0.028 ) + reflectionSample'); w.rotation.x = -Math.PI / 2; w.position.y = RIVER_Y; w.material.uniforms.size.value = 5.5; w.userData.ghost = true; const mirror = w.onBeforeRender; let c = 0; w.onBeforeRender = (...a) => { if (c++ % out.skip === 0) mirror.apply(w, a); }; scene.add(w);
    upd.push(({ k, time }) => { const u = w.material.uniforms; u.time.value = time * .55; u.sunColor.value.set('#ffb070').multiplyScalar(lerp(1, 0, smooth(.15, .6, k))); u.waterColor.value.set('#20393f').lerp(new THREE.Color('#02060c'), smooth(.1, .9, k)); });
  }

  // ---- houses
  const WALL = ['#b99b72', '#a98a63', '#9a5a43', '#8a4d3a', '#e9e3d6', '#f1ede4', '#c4ab85', '#a5644a', '#d8cbb4', '#7f7a74'].map((c) => new THREE.Color(c)), ROOF = ['#565a61', '#62656b', '#6e6a66', '#7a4a3a', '#4b4f57'].map((c) => new THREE.Color(c));
  const wall = new Soup(), roof = new Soup(), hash = new Map(), pick = (L) => L[(R() * L.length) | 0], cell = (x, z) => `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
  const mark = (x, z, r) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = cell(x + a * 60, z + b * 60); if (!hash.has(k)) hash.set(k, []); hash.get(k).push([x, z, r]); } }, taken = (x, z, m) => (hash.get(cell(x, z)) || []).some(([a, b, r]) => Math.hypot(a - x, b - z) < r * .85 + m);
  /** A prism over the outline P; top < 1 narrows it upwards. */
  const extrude = (P, h, wc, hip, rc, top = 1, y0 = 0) => {
    let ar = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; ar += a * d - c * b; } if (ar > 0) P = P.slice().reverse();
    let u = 0; const sd = R(), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, Q = P.map(([a, b]) => [cx + (a - cx) * top, cz + (b - cz) * top]);
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, [a, b] = P[i], [c, d] = P[j], [e, f] = Q[i], [g, k] = Q[j], L = Math.hypot(c - a, d - b); wall.quad([a, y0, b], [c, y0, d], [g, y0 + h, k], [e, y0 + h, f], wc, [[u, 0, sd, h], [u + L, 0, sd, h], [u + L, h, sd, h], [u, h, sd, h]]); u += L; }
    if (hip) { const rh = Math.min(3.6, .24 * Math.sqrt(Math.abs(ar) / 2)), e = 1.03; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; roof.tri([cx + (a - cx) * e, y0 + h, cz + (b - cz) * e], [cx + (c - cx) * e, y0 + h, cz + (d - cz) * e], [cx, y0 + h + rh, cz], rc); } } else for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(Q.map(([a, b]) => new THREE.Vector2(a, b)), [])) { const A = Q[i], B = Q[j], C = Q[k], s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); roof.tri(...(s > 0 ? [A, C, B] : [A, B, C]).map(([x, z]) => [x, y0 + h, z]), rc); }
  };
  for (const [h, hip, p] of data.buildings) { const P = pairs(p); { const m = Math.max(...P.filter((q) => q[0] < -60 && q[0] > -96 && Math.abs(q[1]) < 74).map((q) => q[0])); if (m > -96) P.forEach((q) => { q[0] -= m + 96; }); } const cx = P.reduce((s, q) => s + q[0], 0) / P.length, cz = P.reduce((s, q) => s + q[1], 0) / P.length; if (Math.abs(cx) < 88 && cz > -104 && cz < 82) continue; mark(cx, cz, Math.min(60, Math.sqrt(P.reduce((s, q) => Math.max(s, (q[0] - cx) ** 2 + (q[1] - cz) ** 2), 0)))); extrude(P, h, h > 40 ? new THREE.Color('#8f9aa6') : pick(WALL), hip, pick(ROOF)); }

  // the skyline: true bearing and true apparent size, but drawn nearer
  const red = []; {
    const poly = (x, z, rx, rz, n, rot) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI, u = Math.cos(a) * rx * (n === 4 ? 1.414 : 1), v = Math.sin(a) * rz * (n === 4 ? 1.414 : 1); return [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]; });
    const place = (k) => { const [x, z] = data.mark[k], D = Math.hypot(x, z), d = D < 3300 ? D : 3300 + (D - 3300) * .1; return [x * d / D, z * d / D, d / D]; }, glassC = (c) => new THREE.Color(c), grey = glassC('#6f7680');
    const tower = (k, dx, dz, rx, rz, h, c, { n = 4, rot = .4, top = 1, base = 0 } = {}) => { const [x, z, s] = place(k); extrude(poly(x + dx * s, z + dz * s, rx * s, rz * s, n, rot), h * s, glassC(c), 0, grey, top, base * s); if (base + h > 150) red.push([x + dx * s, (base + h) * s + 1, z + dz * s]); return [x + dx * s, z + dz * s, s]; };
    tower('shard', 0, 0, 34, 34, 306, '#a9bccb', { top: .06, rot: .2 }); tower('bishopsgate', 0, 0, 28, 24, 278, '#7f94a8'); tower('cheese', 0, 0, 24, 26, 225, '#8fa3b5', { top: .45 }); tower('walkie', 0, 0, 22, 34, 160, '#93a5b2', { top: 1.18 }); tower('bt', 0, 0, 8, 8, 177, '#9fb0ad', { n: 12 });
    for (const [h, r, top, b] of [[60, 25, 1.13, 0], [60, 28, .93, 60], [60, 26, .3, 120]]) tower('gherkin', 0, 0, r, r, h, '#7c97a3', { n: 14, top, base: b });
    for (let i = 0; i < 15; i++) tower('cheese', (R() - .5) * 700, (R() - .5) * 700, 14 + R() * 12, 14 + R() * 12, 80 + R() * 120, pick(['#8b98a6', '#a7a49a', '#75889b']), { rot: R() });
    tower('canary', 0, 0, 30, 30, 200, '#a8b2ba'); tower('canary', 0, 0, 30, 30, 35, '#a8b2ba', { top: .05, base: 200 }); for (let i = 0; i < 12; i++) tower('canary', (R() - .5) * 1100, (R() - .5) * 700, 22 + R() * 10, 22 + R() * 10, 120 + R() * 110, '#8e9daa', { rot: R() });
    tower('vauxhall', 0, 0, 15, 15, 181, '#a9c1cc', { n: 14 }); tower('nineelms', 0, 0, 20, 20, 200, '#93a4b4'); tower('nineelms', 70, -30, 18, 18, 161, '#a5b0b8'); for (let i = 0; i < 12; i++) tower('nineelms', (R() - .5) * 700, (R() - .5) * 500, 14 + R() * 8, 14 + R() * 8, 60 + R() * 90, pick(['#b8a083', '#9fabb5', '#8e7a68']), { rot: R() });
    { const [x, z, s] = place('ben'), y = '#c9b179'; extrude(poly(x, z, 6 * s, 6 * s, 4, .4), 76 * s, glassC(y), 0, grey); extrude(poly(x, z, 7 * s, 7 * s, 4, .4), 9 * s, glassC('#f4e7b8'), 0, grey, 1, 62 * s); extrude(poly(x, z, 6.4 * s, 6.4 * s, 4, .4), 20 * s, glassC('#6d7a5e'), 0, grey, .04, 76 * s); extrude(poly(x - 60 * s, z + 90 * s, 34 * s, 130 * s, 4, .4), 26 * s, glassC(y), 0, grey); }
    { const [x, z, s] = place('eye'), g = new THREE.TorusGeometry(60 * s, 1.6 * s, 6, 64), m = new THREE.MeshBasicMaterial({ color: '#dfe6f2', fog: false }), o = new THREE.Mesh(g, m); o.position.set(x, 68 * s, z); o.lookAt(0, 68 * s, 0); o.userData.ghost = true; scene.add(o); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, b = new THREE.Mesh(new THREE.BoxGeometry(.5 * s, 60 * s, .5 * s), m); b.position.set(-Math.sin(a) * 30 * s, Math.cos(a) * 30 * s, 0); b.rotation.z = a; o.add(b); } upd.push(({ k }) => m.color.set('#dfe6f2').lerp(new THREE.Color('#ff3b4a').multiplyScalar(1.3), smooth(.3, .8, k))); }
    { // Battersea Power Station: brick hall, four white chimneys
      const [x, z] = data.mark.battersea, r = -.16, b = glassC('#8d5a42'), L = []; extrude(poly(x, z, 80, 27, 4, r), 40, b, 0, grey); extrude(poly(x, z, 62, 36, 4, r), 24, b, 0, grey); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const u = i * 70, v = j * 24, px = x + u * Math.cos(r) - v * Math.sin(r), pz = z + u * Math.sin(r) + v * Math.cos(r); extrude(poly(px, pz, 10, 10, 4, r), 52, b, 0, grey); L.push(cyl(3.6, 4.6, 52, px, 77, pz, '#f3eee2', 14)); red.push([px, 104, pz]); }
      const o = [data.mark.lots, [data.mark.lots[0] + 34, data.mark.lots[1] - 62]]; for (const [a, c] of o) L.push(cyl(3, 3.8, 84, a, 42, c, '#a4664c', 14)); // Lots Road, the old power station by the river
      const m = vcMat({ emissive: '#ffe9c4', emissiveIntensity: 0 }), M = mesh(merge(L), m, false, false); scene.add(M); upd.push(({ k }) => { m.emissiveIntensity = .28 * smooth(.35, .8, k); });
    }
  }
  const windows = (own) => (s) => {
    s.uniforms.uK = env.k;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${own ? '' : 'attribute vec4 aw;'} varying vec4 vA; varying float vTop;`).replace('#include <begin_vertex>', own ? '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vA=vec4((abs(normal.x)>.5?position.z*sc.z:position.x*sc.x)+300.,position.y*sc.y,fract(instanceMatrix[3].x*.137),sc.y); vTop=normal.y;' : '#include <begin_vertex>\nvA=aw; vTop=0.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; varying float vTop; uniform float uK; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>${own ? '\nif(vTop>.5) diffuseColor.rgb=vec3(.115,.12,.135);' : ''}`).replace('#include <emissivemap_fragment>', `
      vec2 g=vec2(vA.x/2.9,vA.y/3.15); vec2 f=fract(g),id=floor(g); float w=step(.30,f.x)*step(f.x,.70)*step(.25,f.y)*step(f.y,.80)*step(vA.y,vA.w-.6)*step(.4,vA.y)*step(vTop,.5);
      float aa=clamp(1.-fwidth(g.x)*1.1,0.,1.); w=mix(.17*step(vTop,.5),w,aa); float on=step(.62,h21(id+vA.z*91.)); vec3 wc=mix(vec3(1.,.70,.36),vec3(1.,.88,.68),h21(id+3.));
      diffuseColor.rgb*=mix(1.,.36,w); diffuseColor.rgb*=.84+.16*smoothstep(0.,4.,vA.y);
      totalEmissiveRadiance+=wc*w*mix(.4,on,aa)*smoothstep(.25,.7,uK)*1.5;`);
  };
  { const m = vcMat(); m.onBeforeCompile = windows(false); scene.add(mesh(wall.geo(), m), mesh(roof.geo(), vcMat({ side: THREE.DoubleSide }))); }
  { // terraces, estates and towers beyond the map
    const L = [], ang = (x, z) => Math.sin(x * .0011 + z * .0004) * 1.6 + Math.cos(z * .0013) * .9; for (const [c, r0, r1, rows] of [[132, 890, 2700, 4], [236, 2700, 7200, 4]]) for (let X = -r1; X < r1; X += c) for (let Z = -r1; Z < r1; Z += c) {
      const x = X + c / 2, z = Z + c / 2, r = Math.hypot(x, z); if (r < r0 || r > r1) continue; const a = ang(x, z), big = R(); if (R() < .07) continue; // a square or a park
      const put = (u, v, w, h, d) => { const px = x + u * Math.cos(a) - v * Math.sin(a), pz = z + u * Math.sin(a) + v * Math.cos(a), t = px * at(1)[0] + pz * at(1)[1], s = px * at(0, 1)[0] + pz * at(0, 1)[1], m = Math.max(w, d) / 2; if (wet(px, pz, m + 14)) return; if (Math.hypot(px, pz) < 1080 && taken(px, pz, m)) return; if (Math.abs(s) < 70 && t > 1150 && t < 1420) return; L.push([px, pz, w, h, d, a]); };
      if (big < .075) put(0, 0, 24 + R() * 16, 45 + R() * R() * 70, 20 + R() * 10); else if (big < .22) { put(-c * .24, 0, 18, 18 + R() * 14, c * .7); put(c * .24, 0, 18, 18 + R() * 14, c * .7); } else for (let i = 0; i < rows; i++) put(0, (i + .5) / rows * c - c / 2, c * (.72 + R() * .2), (8 + R() * 6) * (c > 200 ? 1.25 : 1), c > 200 ? 19 : 10.5);
    }
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = windows(true); const im = new THREE.InstancedMesh(g, m, L.length), o = new THREE.Object3D(), c = new THREE.Color(); L.forEach(([x, z, w, h, d, a], i) => { o.position.set(x, 0, z); o.rotation.y = -a; o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.copy(h > 40 ? new THREE.Color('#939ca6') : pick(WALL)).multiplyScalar(.85 + R() * .25)); }); scene.add(im);
  }

  // ---- bridges over the Thames
  const dots = []; {
    const L = []; for (const [n, p] of data.bridges) {
      const Q = pairs(p), [a, b] = Q[0], [c, d] = Q[Q.length - 1], l = Math.hypot(c - a, d - b), ry = -Math.atan2(d - b, c - a), P = (t, y, o = 0) => [a + (c - a) * t - (d - b) / l * o, y, b + (d - b) * t + (c - a) / l * o], alb = n === 'Albert Bridge', col = alb ? '#e9e3d2' : '#4e6b58';
      L.push(box(l, 1.6, 13, (a + c) / 2, 5.2, (b + d) / 2, col, ry), box(l, 1.1, .4, ...P(.5, 6.5, 6.4), alb ? '#d9b7ac' : '#c9a44a', ry), box(l, 1.1, .4, ...P(.5, 6.5, -6.4), alb ? '#d9b7ac' : '#c9a44a', ry)); const N = alb ? 2 : 4; for (let i = 1; i <= N; i++) { const t = alb ? (i === 1 ? .2 : .8) : i / (N + 1); L.push(box(5, 11, 15, ...P(t, -.5), '#8e877a', ry)); if (!alb) continue; for (const o of [-7, 7]) { L.push(cyl(1.2, 1.5, 24, ...P(t, 17, o), col, 8)); for (let j = 1; j <= 5; j++) for (const s of [-1, 1]) { const e = P(Math.min(1, Math.max(0, t + s * j * .058)), 6.2, o), tp = P(t, 28, o); L.push(beam(tp, e, .16, col, 4)); for (let q = 0; q < 12; q++) dots.push([lerp(tp[0], e[0], q / 12), lerp(tp[1], e[1], q / 12), lerp(tp[2], e[2], q / 12)]); } } }
      for (let i = 0; i <= 26; i++) for (const o of [-6.4, 6.4]) dots.push(P(i / 26, 10, o));
    }
    scene.add(mesh(merge(L), vcMat(), false, true));
    // boats at their moorings
    const h = merge([box(3.6, 1.6, 17, 0, .5, 0, '#26364a'), box(3, 1.7, 11, 0, 2, .6, '#e8e3d8'), box(3.1, .3, 11.4, 0, 3, .6, '#8a2f2b')]), im = new THREE.InstancedMesh(h, vcMat(), 26), o = new THREE.Object3D(); for (let i = 0; i < 26; i++) { const s = i < 15 ? 200 + i * 24 : -190 - (i - 15) * 24; let a = 880; while (a < 1300 && !wet(...at(a, s), 10)) a += 6; const [x, z] = at(a + 9, s); o.position.set(x, RIVER_Y + .2, z); const [u, v] = at(0, 1); o.rotation.y = Math.atan2(u, v) + (R() - .5) * .1; o.scale.setScalar(wet(x, z, 4) ? .9 + R() * .5 : .001); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } scene.add(im);
  }

  // ---- trees
  {
    const blob = (r, x, y, z, c, sq = 1) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, q = rng(x * 77 + y * 13 + r), m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(), f = (m[k] ??= .84 + q() * .32); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sq, p.getZ(i) * f); } const N = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sq, p.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y * .8 + .25, v.z); } g.translate(x, y, z); const n = p.count, a = new Float32Array(n * 3), C = new THREE.Color(c); for (let i = 0; i < n; i++) { const s = lerp(.42, 1, smooth(y - r, y + r, p.getY(i))); a.set([C.r * s, C.g * s, C.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const tree = merge([cyl(.2, .3, 3.4, 0, 1.7, 0, '#4c4136', 5), blob(2.8, 0, 6, 0, '#5a5a33', 1.1), blob(1.9, 1.2, 4.6, .7, '#4f5330')]), A = [], add = (x, z, s) => { if ((Math.abs(x) < 108 && z > -122 && z < 86) || wet(x, z, 5) || taken(x, z, 2)) return; A.push([x, z, s]); };
    data.trees.forEach(([x, z]) => add(x, z, 1 + R() * .7)); for (const [c, p] of data.greens) { const P = pairs(p), X = P.map((q) => q[0]), Z = P.map((q) => q[1]), a = Math.min(...X), b = Math.max(...X), e = Math.min(...Z), f = Math.max(...Z); for (let i = 0, n = Math.min(420, (b - a) * (f - e) / (c ? 260 : 320)); i < n; i++) { const x = lerp(a, b, R()), z = lerp(e, f, R()); if (inPoly(x, z, P)) add(x, z, .9 + R() * .9); } }
    for (const [w, p] of data.roads) { if (w < 7) continue; const P = pairs(p); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); for (let s = 6; s < l; s += 17) if (R() < .4) add(a + (c - a) * s / l - (d - b) / l * (w / 2 + 1.5), b + (d - b) * s / l + (c - a) / l * (w / 2 + 1.5), .7 + R() * .4); } }
    for (let i = 0; i < woods; i++) { const a = R() * 6.283, r = 150 + Math.sqrt(R()) * 2500; add(Math.cos(a) * r, Math.sin(a) * r, .8 + R() * .8); }
    const m = vcMat(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat ld=distance(vL,cameraPosition); diffuseColor.rgb*=mix(1.,.45+.75*vn(vL.xz*2.1+vL.y*1.7)+.35*vn(vL.xy*4.3+vL.z*3.1),smoothstep(420.,40.,ld));'); };
    const im = new THREE.InstancedMesh(tree, m, A.length), o = new THREE.Object3D(), c = new THREE.Color(); A.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.rotation.y = R() * 6.28; o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setRGB(.8 + R() * .5, .85 + R() * .3, .8 + R() * .3)); }); im.castShadow = im.receiveShadow = true; scene.add(im);
  }

  // ---- street lamps, the carpet of lights to the horizon
  {
    const p = [], c = [], L = (x, y, z, s, a = 0) => { p.push(x, y, z); a ? c.push(1.6, .1, .08, s) : R() < .72 ? c.push(1, .60 + R() * .2, .26 + R() * .22, s) : c.push(.82, .9, 1, s * .9); };
    for (const [, q] of data.roads) { const P = pairs(q); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], l = Math.hypot(d - a, e - b); for (let s = R() * 26; s < l; s += 30) { const x = lerp(a, d, s / l), z = lerp(b, e, s / l); if (Math.abs(x) > 94 || Math.abs(z) > 108) L(x, 7, z, 6); } } }
    for (let i = 0; i < 11000; i++) { const a = R() * 6.283, r = 900 + R() * R() * 6400, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!wet(x, z, 12)) L(x, 5 + R() * 9, z, 6 + R() * 5); }
    for (let i = 0; i < river.length; i++) { const [a, b] = river[i], [d, e] = river[(i + 1) % river.length], l = Math.hypot(d - a, e - b); if (Math.max(Math.abs(a), Math.abs(b)) > 2580) continue; for (let s = 0; s < l; s += 34) L(lerp(a, d, s / l), 5, lerp(b, e, s / l), 7); } for (const q of dots) L(...q, 5); for (const q of red) L(...q, 26, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: env.k, uPx: { value: 1 } }, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC=aC.rgb; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(aC.w*uPx*760./-v.z,2.1*uPx,10.*uPx); }', fragmentShader: 'varying vec3 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d)*smoothstep(.25,.75,uK)*1.9,1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); upd.push(({ px }) => { m.uniforms.uPx.value = px; });
  }

  // ---- "2026" standing in the Thames
  const gate = out.gate = new THREE.Group(); {
    const g = new TextGeometry('2026', { font: FONT, size: 37, depth: 8, curveSegments: 10, bevelEnabled: true, bevelSize: .4, bevelThickness: .5, bevelSegments: 2 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, 0);
    const front = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#cfe0ff', emissiveIntensity: .3 }), side = new THREE.MeshLambertMaterial({ color: '#1746ae', emissive: '#1746ae', emissiveIntensity: .15 }), m = mesh(g, [front, side], false, false); gate.add(m);
    const W = b.max.x - b.min.x + 12, PH = 400, bh = W * PH / 2048; m.position.y = bh - .3; const bt = canvasTex(2048, PH, (x, w) => { x.fillStyle = '#0a2f7c'; x.fillRect(0, 0, w, PH); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.letterSpacing = '22px'; fit(x, 'YIL YAKUNLARI', 178, w - 160, w / 2 + 11, 118); x.letterSpacing = '0px'; x.fillStyle = '#ffd34d'; fit(x, CHANNEL.link, 190, w - 110, w / 2, 292); });
    const bm = new THREE.MeshLambertMaterial({ color: '#0a2f7c' }), bf = new THREE.MeshLambertMaterial({ map: bt, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: .25 }), ba = mesh(new THREE.BoxGeometry(W, bh, 14), [bm, bm, bm, bm, bf, bm], false, false); ba.position.set(0, bh / 2 - .5, 3); gate.add(ba);
    const [x, z] = at(GATE), f = Math.PI - AXIS * T; gate.position.set(x, RIVER_Y, z); Object.assign(gate.userData, { ghost: true, w: b.max.x - b.min.x, y: RIVER_Y + bh - .1, plate: [W, bh], front: 10 }); scene.add(gate);
    upd.push(({ t, b: B, lakeside, free }) => { gate.rotation.y = f + (lakeside ?? t < 20 ? 0 : Math.PI); const s = smooth(2.2, 5.2, B[6]); gate.position.y = RIVER_Y - 60 * s; gate.visible = s < 1 && (free || t < 20 || B[6] > 0); });
  }

  // ---- helicopter on its way along the river
  {
    const H = new THREE.Group(), c = '#123c9c', w = '#f2f4f8', P = []; H.userData.ghost = true; const sph = (sx, sy, sz, x, y, z, col) => { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g.toNonIndexed(), col); };
    P.push(sph(1.15, 1.25, 2.7, 0, 0, -.4, c), sph(1.0, .95, 1.5, 0, .22, -1.55, '#1a2838'), sph(.8, .55, 1.8, 0, 1.15, .4, w), beam([0, .35, 1.6], [0, .75, 7.6], .28, c, 8), box(.12, 1.9, 1.1, 0, 1.5, 7.6, w), box(2.2, .1, .6, 0, .8, 6.6, w), cyl(.12, .16, .8, 0, 1.95, .1, '#2c3036', 6)); for (const s of [-1, 1]) P.push(beam([s * 1.15, -1.75, -2.2], [s * 1.15, -1.75, 2], .07, '#cdd3da', 6), beam([s * .6, -.9, -1], [s * 1.15, -1.75, -1], .06, '#cdd3da', 5), beam([s * .6, -.9, 1], [s * 1.15, -1.75, 1], .06, '#cdd3da', 5));
    H.add(mesh(merge(P), vcMat(), false, false)); const rot = mesh(merge([box(11.4, .06, .34, 0, 0, 0, '#23272d'), box(.34, .06, 11.4, 0, 0, 0, '#23272d')]), vcMat(), false, false), disc = new THREE.Mesh(new THREE.CircleGeometry(5.7, 40), new THREE.MeshBasicMaterial({ color: '#20242a', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })), tr = mesh(box(.05, 1.9, .16, .22, .8, 7.7, '#23272d'), vcMat(), false, false); rot.position.y = disc.position.y = 2.35; rot.position.z = disc.position.z = .1; disc.rotation.x = -Math.PI / 2; tr.geometry.translate(0, -.8, -7.7); tr.position.set(0, .8, 7.7); H.add(rot, disc, tr);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4030' })); lamp.position.set(0, -1.3, .4); H.add(lamp); H.scale.setScalar(1.75); scene.add(H);
    const p = (u) => { const [x, z] = at(lerp(1128, 640, u ** 1.25), lerp(-36, 46, u) + Math.sin(u * 5) * 7); return new THREE.Vector3(x, lerp(17, 118, u * u * (3 - 2 * u)), z); };
    upd.push(({ planeT: t, time }) => { H.visible = t > 0 && t < 1; if (!H.visible) return; const a = p(t), q = p(t + .01); H.position.copy(a); q.y = a.y; H.lookAt(a.clone().multiplyScalar(2).sub(q)); H.rotateX(-.16); H.rotateZ(Math.sin(t * 6) * .13); rot.rotation.y = time * 29; tr.rotation.x = time * 47; lamp.visible = (time * 1.6) % 1 < .3; });
  }
  return Object.assign(out, { river, update: (s) => upd.forEach((f) => f(s)) });
}
