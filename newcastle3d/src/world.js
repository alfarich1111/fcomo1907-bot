import { THREE, env, rng, pairs, Soup, box, cyl, beam, merge, vcMat, mesh, paint, canvasTex, NOISE, SKY, smooth, lerp, clamp, F, fit } from '../../stadium3d/src/util.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import { GATE } from './tour.js';
import { CHANNEL } from './content.js';

// Newcastle and Gateshead round St James' Park: streets, houses, parks and the Tyne from OpenStreetMap, the valley and its seven bridges, made-up terraces further out.
// The town stands about 26 m above the quays, the river lies in a valley: land() gives the height of the ground, 0 at the stadium.
export const RIVER_Y = -29;
const QUAY = -26, FAR = 2600;
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };

export function buildWorld(scene, data, FONT, refl = 640, woods = 3200) {
  const R = rng(1892), river = pairs(data.river), upd = [], out = { skip: 1 }; // skip: redraw the reflection every n-th frame
  env.sun.value.set(-.66, .27, -.70).normalize(); // a winter sun low behind the corner of the Gallowgate End and the Milburn Stand
  const wet = (() => { // raster of the river: thousands of questions "is this water?"
    const n = 520, h = 2600, g = new Uint8Array(n * n); for (let j = 0; j < n; j++) { const z = -h + (j + .5) * 2 * h / n, X = []; for (let i = 0, k = river.length - 1; i < river.length; k = i++) { const [a, b] = river[i], [d, e] = river[k]; if ((b > z) !== (e > z)) X.push((d - a) * (z - b) / (e - b) + a); } X.sort((a, b) => a - b); for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.round((X[q] + h) / 10)); i < Math.min(n, (X[q + 1] + h) / 10); i++) g[j * n + i] = 1; }
    return (x, z, r = 0) => { for (const [a, b] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) { const i = Math.floor((x + a + h) / 10), j = Math.floor((z + b + h) / 10); if (i >= 0 && j >= 0 && i < n && j < n && g[j * n + i]) return true; } return false; };
  })();
  // ---- the lie of the land: distance to the river on a grid of 20 m
  const GN = 261, GS = 20, dist = new Float32Array(GN * GN); { const E = river.map(([a, b], i) => { const [c, d] = river[(i + 1) % river.length]; return [a, b, c - a, d - b, (c - a) ** 2 + (d - b) ** 2 || 1, Math.max(Math.abs(a), Math.abs(b)) > 2580 && Math.max(Math.abs(c), Math.abs(d)) > 2580]; }).filter((e) => !e[5]); for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { const x = i * GS - FAR, z = j * GS - FAR; let m = 1e9; for (const [a, b, u, v, l] of E) { const t = clamp(((x - a) * u + (z - b) * v) / l), p = a + u * t - x, q = b + v * t - z, d = p * p + q * q; if (d < m) m = d; } dist[j * GN + i] = Math.sqrt(m); } }
  const bank = (x, z) => { const u = clamp((x + FAR) / GS, 0, GN - 1.001), v = clamp((z + FAR) / GS, 0, GN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * GN + i; return (dist[k] * (1 - a) + dist[k + 1] * a) * (1 - b) + (dist[k + GN] * (1 - a) + dist[k + GN + 1] * a) * b; };
  const land = out.land = (x, z) => { const e = Math.max(Math.abs(x), Math.abs(z)); return e > FAR ? 0 : QUAY * (1 - smooth(50, 270, bank(x, z))) * (1 - smooth(2250, 2560, e)); };
  const inside = (x, z, m = 0) => x > -112 - m && x < 139 + m && z > -113 - m && z < 70 + m; // the stadium itself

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
  const up = (g) => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  const lie = (x, z) => { const h = land(x, z); return h < -.02 ? h + .35 : 0; }; // things lying on the ground: a little higher on the slopes
  const strip = (s, P, w, c) => { for (let i = 0; i < P.length - 1; i++) { const A = P[i], B = P[i + 1], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, n = land(...A) < -.02 || land(...B) < -.02 || land((A[0] + B[0]) / 2, (A[1] + B[1]) / 2) < -.02 ? Math.ceil(l / 14) : 1, nx = -(B[1] - A[1]) / l * w / 2, nz = (B[0] - A[0]) / l * w / 2, ex = (B[0] - A[0]) / l * w * .3, ez = (B[1] - A[1]) / l * w * .3; for (let k = 0; k < n; k++) { const a = lerp(A[0], B[0], k / n) - (k ? 0 : ex), b = lerp(A[1], B[1], k / n) - (k ? 0 : ez), d = lerp(A[0], B[0], (k + 1) / n) + (k < n - 1 ? 0 : ex), e = lerp(A[1], B[1], (k + 1) / n) + (k < n - 1 ? 0 : ez), y = lie(a, b), q = lie(d, e); s.quad([a + nx, y, b + nz], [d + nx, q, e + nz], [d - nx, q, e - nz], [a - nx, y, b - nz], c); } } };
  /** A polygon cut into small triangles where the ground is not level. */
  const drape = (s, P, c) => { const cut = (a, b, d) => { const L = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - d[0], b[1] - d[1]), Math.hypot(d[0] - a[0], d[1] - a[1])], m = Math.max(...L); if (m > 24 && [a, b, d, [(a[0] + b[0] + d[0]) / 3, (a[1] + b[1] + d[1]) / 3]].some((p) => land(...p) < -.02)) { const h = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (m === L[0]) { const k = h(a, b); cut(a, k, d); cut(k, b, d); } else if (m === L[1]) { const k = h(b, d); cut(a, b, k); cut(a, k, d); } else { const k = h(d, a); cut(a, b, k); cut(k, b, d); } } else { const f = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0, y = ([x, z]) => [x, lie(x, z), z]; s.tri(...(f ? [y(a), y(d), y(b)] : [y(a), y(b), y(d)]), c); } }; for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(P.map(([a, b]) => new THREE.Vector2(a, b)), [])) cut(P[i], P[j], P[k]); };
  {
    const m = new THREE.MeshLambertMaterial({ color: '#75746c' }), F0 = 11000; m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat gr=vn(vG*.045), r=length(vG-vec2(-453.,383.)); diffuseColor.rgb*=.78+.34*vn(vG*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.05)*(.8+.5*gr),smoothstep(420.,820.,r)*smoothstep(.40,.58,gr));');
    };
    const g = new THREE.PlaneGeometry(2 * FAR, 2 * FAR, GN - 1, GN - 1); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, wet(x, z) ? lerp(-38, -.05, smooth(2250, 2560, Math.max(Math.abs(x), Math.abs(z)))) : Math.abs(x) < 50 && Math.abs(z) < 30 ? -3 /* the pitch: nothing may lie close under it */ : land(x, z) - .05); } g.computeVertexNormals(); scene.add(mesh(g, m, false, true));
    for (const [a, b, c, d] of [[-F0, -F0, F0, -FAR], [-F0, FAR, F0, F0], [-F0, -FAR, -FAR, FAR], [FAR, -FAR, F0, FAR]]) { const o = mesh(flatGeo([[a, b], [c, b], [c, d], [a, d]]), m, false, false); up(o.geometry); o.position.y = -.05; scene.add(o); }
    // quay walls with a promenade on top
    const q = new Soup(), wallC = new THREE.Color('#8f887b'), way = new THREE.Color('#8b867c'); let ar = 0; for (let i = 0; i < river.length; i++) { const [a, b] = river[i], [c, d] = river[(i + 1) % river.length]; ar += a * d - c * b; } const sg = ar > 0 ? 1 : -1;
    for (let i = 0; i < river.length; i++) { const [a, b] = river[i], [c, d] = river[(i + 1) % river.length], l = Math.hypot(c - a, d - b) || 1; if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) > 2300) continue; const nx = sg * (d - b) / l * 26, nz = -sg * (c - a) / l * 26, y = QUAY + .12, e = 6 / l, A = [a - (c - a) * e, b - (d - b) * e], C = [c + (c - a) * e, d + (d - b) * e]; q.quad([a, y, b], [c, y, d], [c, -36, d], [a, -36, b], wallC); q.quad([a, y, b], [c, y, d], [C[0] + nx, y - .1, C[1] + nz], [A[0] + nx, y - .1, A[1] + nz], way); }
    const qm = vcMat({ side: THREE.DoubleSide }), qo = mesh(q.geo(), qm, false, true); { const n = qo.geometry.attributes.normal; for (let i = 0; i < n.count; i++) if (Math.abs(n.getY(i)) > .5) n.setXYZ(i, 0, 1, 0); } scene.add(qo);
    const off = (k) => ({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 6 }), KIND = ['#3f5a2c', '#4c8a35', '#37462a', '#2c4a5c', '#55643a'], layers = [[1, [4]], [1.3, [0]], [1.6, [2]], [1.9, [1]], [2.2, [3]]];
    for (const [k, own] of layers) { const s = new Soup(); for (const [c, p] of data.greens) if (own.includes(c)) drape(s, pairs(p), KIND[c]); if (s.p.length) scene.add(mesh(up(s.geo()), vcMat(off(k)), false, true)); }
    const near = ([a, b], [c, d]) => inside((a + c) / 2, (b + d) / 2, 2), rd = new Soup(); for (const [w, p] of data.roads) { const P = pairs(p); for (let i = 0; i < P.length - 1; i++) if (!near(P[i], P[i + 1])) strip(rd, [P[i], P[i + 1]], w, w === 9 ? '#4c4c4d' : '#47484b'); } scene.add(mesh(up(rd.geo()), vcMat(off(3)), false, true));
    const rl = new Soup(); for (const p of data.rails) strip(rl, pairs(p), 3.6, '#4b443c'); scene.add(mesh(up(rl.geo()), vcMat(off(4)), false, true));
    // Barrack Road, Strawberry Place and the paving round the ground
    const pv = new Soup(); for (const P of [[[-126, -124], [152, -124], [152, -100], [-126, -100]], [[-126, -100], [-100, -100], [-100, 76], [-126, 76]], [[126, -100], [152, -100], [152, 60], [126, 60]], [[-100, 64], [140, 64], [140, 76], [-100, 76]]]) drape(pv, P, '#6a6965'); scene.add(mesh(up(pv.geo()), vcMat(off(.6)), false, true));
  }

  // ---- the Tyne
  {
    const N = 128, nd = new Uint8Array(N * N * 4), h = new Float32Array(N * N);
    for (let o = 0; o < 26; o++) { const kx = Math.round((R() - .5) * 14), ky = Math.round((R() - .5) * 14), ph = R() * 6.28, am = 1 / (1 + Math.hypot(kx, ky)); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] += am * Math.sin(6.2832 * (kx * i + ky * j) / N + ph); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = h[j * N + (i + 1) % N] - h[j * N + (i + N - 1) % N], b = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i], v = new THREE.Vector3(-a * 1.6, -b * 1.6, 1).normalize(), k = (j * N + i) * 4; nd[k] = v.x * 127 + 128; nd[k + 1] = v.y * 127 + 128; nd[k + 2] = v.z * 127 + 128; nd[k + 3] = 255; }
    const nt = new THREE.DataTexture(nd, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.magFilter = THREE.LinearFilter; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
    const w = out.water = new Water(new THREE.PlaneGeometry(5190, 5190), { textureWidth: refl, textureHeight: Math.round(refl * 1.25), waterNormals: nt, sunDirection: env.sun.value.clone(), sunColor: 0xffc489, waterColor: 0x0b2c3c, distortionScale: 1.5, fog: true });
    w.material.fragmentShader = w.material.fragmentShader.replace('vec3( 0.1 ) + reflectionSample', 'vec3( 0.014, 0.02, 0.028 ) + reflectionSample'); w.rotation.x = -Math.PI / 2; w.position.y = RIVER_Y; w.material.uniforms.size.value = 5.5; w.userData.ghost = true; const mirror = w.onBeforeRender; let c = 0; w.onBeforeRender = (...a) => { if (c++ % out.skip === 0) mirror.apply(w, a); }; scene.add(w);
    upd.push(({ k, time }) => { const u = w.material.uniforms; u.time.value = time * .55; u.sunColor.value.set('#ffb070').multiplyScalar(lerp(1, 0, smooth(.15, .6, k))); u.waterColor.value.set('#24383d').lerp(new THREE.Color('#02060c'), smooth(.1, .9, k)); });
  }

  // ---- houses
  const STONE = ['#b7a27e', '#a8926d', '#c2ae8a', '#9c8a6c', '#cbbb9c', '#8d8272', '#a5644a', '#d8d2c6'].map((c) => new THREE.Color(c)), WALL = ['#8f5a48', '#80493b', '#99634f', '#885041', '#a07a62', '#b8a384', '#d0cabe', '#8b8680'].map((c) => new THREE.Color(c)), ROOF = ['#5c6067', '#6a6d72', '#75716c', '#555960', '#7d7f80', '#696158'].map((c) => new THREE.Color(c));
  const wall = new Soup(), roof = new Soup(), hash = new Map(), pick = (L) => L[(R() * L.length) | 0], cell = (x, z) => `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
  const mark = (x, z, r) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = cell(x + a * 60, z + b * 60); if (!hash.has(k)) hash.set(k, []); hash.get(k).push([x, z, r]); } }, taken = (x, z, m) => (hash.get(cell(x, z)) || []).some(([a, b, r]) => Math.hypot(a - x, b - z) < r * .85 + m);
  /** A prism over the outline P; top < 1 narrows it upwards. */
  const extrude = (P, h, wc, hip, rc, top = 1, y0 = 0) => {
    let ar = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; ar += a * d - c * b; } if (ar > 0) P = P.slice().reverse();
    let u = 0; const sd = R(), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, Q = P.map(([a, b]) => [cx + (a - cx) * top, cz + (b - cz) * top]);
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, [a, b] = P[i], [c, d] = P[j], [e, f] = Q[i], [g, k] = Q[j], L = Math.hypot(c - a, d - b); wall.quad([a, y0, b], [c, y0, d], [g, y0 + h, k], [e, y0 + h, f], wc, [[u, 0, sd, h], [u + L, 0, sd, h], [u + L, h, sd, h], [u, h, sd, h]]); u += L; }
    if (hip) { const rh = Math.min(3.6, .24 * Math.sqrt(Math.abs(ar) / 2)), e = 1.03; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; roof.tri([cx + (a - cx) * e, y0 + h, cz + (b - cz) * e], [cx + (c - cx) * e, y0 + h, cz + (d - cz) * e], [cx, y0 + h + rh, cz], rc); } } else for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(Q.map(([a, b]) => new THREE.Vector2(a, b)), [])) { const A = Q[i], B = Q[j], C = Q[k], s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); roof.tri(...(s > 0 ? [A, C, B] : [A, B, C]).map(([x, z]) => [x, y0 + h, z]), rc); }
  };
  const centre = (P) => [P.reduce((s, q) => s + q[0], 0) / P.length, P.reduce((s, q) => s + q[1], 0) / P.length], reach = (P, [x, z]) => Math.sqrt(P.reduce((s, q) => Math.max(s, (q[0] - x) ** 2 + (q[1] - z) ** 2), 0));
  /** A building on the slope: the foot goes down to its lowest corner. */
  const stand = (P, h, wc, hip, rc, top = 1, y0 = 0) => { const c = centre(P), g = land(...c), lo = Math.min(g, ...P.map((p) => land(...p))) - (g < -.1 ? 1 : 0); y0 ? extrude(P, h, wc, hip, rc, top, g + y0) : extrude(P, h + g - lo, wc, hip, rc, top, lo); return [c, g]; };
  const units = []; for (const [h, hip, p] of data.buildings) { const P = pairs(p), c = centre(P); if (inside(c[0], c[1])) continue; mark(c[0], c[1], Math.min(60, reach(P, c))); const core = Math.hypot(c[0] + 453, c[1] - 383) < 640; stand(P, h, h > 40 ? new THREE.Color('#8f9aa6') : pick(core && R() < .72 ? STONE : WALL), hip, pick(ROOF)); const r = reach(P, c); if (r > 22) for (let i = 0, n = Math.min(60, r * r / 70); i < n; i++) { const x = c[0] + (R() - .5) * 2 * r, z = c[1] + (R() - .5) * 2 * r; if (inPoly(x, z, P) && inPoly(x + 5, z + 5, P) && inPoly(x - 5, z - 5, P)) units.push([x, land(...c) + h, z, 3 + R() * 7, 1.2 + R() * 2.6, 3 + R() * 6]); } }
  { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const im = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), units.length), o = new THREE.Object3D(), c = new THREE.Color(); units.forEach(([x, y, z, w, h, d], i) => { o.position.set(x, y, z); o.rotation.y = R() * .3 - .5; o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(['#9a9c9d', '#83868a', '#b0aca4', '#6f7276'][(R() * 4) | 0])); }); im.castShadow = false; scene.add(im); } // plant and skylights on the big roofs

  // ---- landmarks
  const red = [], lit = []; {
    const C = (c) => new THREE.Color(c), sq = (x, z, rx, rz = rx, rot = 0, n = 4) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI, k = n === 4 ? 1.414 : 1, u = Math.cos(a) * rx * k, v = Math.sin(a) * rz * k; return [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]; }), S = data.special, grey = C('#6f7680');
    { // Leazes Terrace, 1834: four storeys of sandstone round a yard
      const [o, i] = S.terrace.map(pairs), c = C('#c7ad80'), n = o.length; mark(...centre(o), 60); const dir = (P) => P.reduce((s, p, k) => { const q = P[(k + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? P.slice().reverse() : P; let u = 0; for (const [P, flip] of [[dir(o), 0], [dir(i), 1]]) for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 16.5, b[1]], [a[0], 16.5, a[1]]], v = [[u, 0, .3, 16.5], [u + l, 0, .3, 16.5], [u + l, 16.5, .3, 16.5], [u, 16.5, .3, 16.5]]; flip ? wall.quad(q[1], q[0], q[3], q[2], c, [v[1], v[0], v[3], v[2]]) : wall.quad(...q, c, v); u += l; }
      const V = (p) => new THREE.Vector2(...p), all = [...o, ...i]; for (const t of THREE.ShapeUtils.triangulateShape(o.map(V), [i.map(V)])) { const [a, b, d] = t.map((k) => all[k]), f = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) > 0, y = (p) => [p[0], 16.5, p[1]]; roof.tri(...(f ? [y(a), y(d), y(b)] : [y(a), y(b), y(d)]), C('#5b5f66')); }
    }
    { // the Castle Keep and the cathedral with its lantern spire
      const K = pairs(S.keep), k = centre(K); stand(K, 25, C('#8b7f69'), 0, grey); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) stand(sq(k[0] + a * 7, k[1] + b * 7, 2.6), 29, C('#8b7f69'), 0, grey); mark(...k, 24);
      const N = pairs(S.cathedral), n = centre(N), L = [], sc = '#a3947a'; stand(N, 15, C(sc), 0, C('#565a61')); mark(...n, 42); const g = land(...n), [x, z] = [n[0] + 6, n[1] + 22]; stand(sq(x, z, 5.4), 38, C(sc), 0, grey); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) L.push(cyl(.2, 1.1, 14, x + a * 5, g + 44, z + b * 5, sc, 6), beam([x + a * 5, g + 40, z + b * 5], [x, g + 53, z], .55, sc, 5)); L.push(cyl(1.3, 1.6, 5, x, g + 54, z, sc, 8), cyl(.1, 1.3, 8, x, g + 60, z, sc, 8)); lit.push(...L);
    }
    { // Grey's Monument
      const x = -453, z = 383, c = '#b5a27f'; lit.push(box(8, 3, 8, x, 1.5, z, c), box(5.6, 5, 5.6, x, 5.5, z, c), cyl(1.9, 2.2, 28, x, 22, z, c, 18), box(5, 1.4, 5, x, 36.6, z, c), cyl(1.3, 1.5, 2, x, 38.2, z, c, 10), cyl(.5, .9, 4.4, x, 41.2, z, '#9a8c74', 8)); mark(x, z, 16);
    }
    { // Baltic: the old flour mill
      const P = pairs(S.baltic), c = centre(P); stand(P, 42, C('#b58a55'), 0, C('#6b6b6b')); mark(...c, 40);
      // the Glasshouse: three shells of steel and glass
      const G0 = pairs(S.glasshouse), q = centre(G0), y = land(...q), xs = G0.map((p) => p[0]), zs = G0.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), s = new Soup(), nU = 40, nV = 18, P3 = (u, v) => { const z = lerp(z0, z1, u), b = 20 + 20 * Math.abs(Math.sin(u * 3 * Math.PI)) ** .8 * (1 - .28 * Math.abs(u - .42)), a = v * Math.PI; return [lerp(x1, x0, .5 - .5 * Math.cos(a)), y - 6 + (b + 6) * Math.sin(a) ** .62, z]; }; for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) s.quad(P3(i / nU, j / nV), P3((i + 1) / nU, j / nV), P3((i + 1) / nU, (j + 1) / nV), P3(i / nU, (j + 1) / nV), j < 7 ? '#8fb0c4' : '#b9c2ca');
      const m = vcMat({ side: THREE.DoubleSide, emissive: '#6f9cc4', emissiveIntensity: 0 }); scene.add(mesh(s.geo(), m, false, true)); mark(...q, 60); upd.push(({ k }) => { m.emissiveIntensity = .2 * smooth(.3, .8, k); });
    }
    for (const [x, z, w, d, a, h] of data.towers) { stand(sq(x, z, w / 2, d / 2, a), h, pick([C('#9aa3ab'), C('#b1a794'), C('#a59f97')]), 0, grey); mark(x, z, 20); if (h > 60) red.push([x, land(x, z) + h + 1, z]); }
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
    const moors = data.greens.filter(([c, p]) => c !== 1).map(([, p]) => pairs(p)).filter((P) => reach(P, centre(P)) > 90).map((P) => [centre(P), reach(P, centre(P)), P]), moor = (x, z) => moors.some(([c, r, P]) => Math.hypot(c[0] - x, c[1] - z) < r && inPoly(x, z, P)), near = (x, z) => Math.hypot(x, z) < 1040 || Math.hypot(x + 1230, z - 500) < 540 || Math.abs(x * .378 + z * .926) < 450 && x < 0 && x > -1300; // mapped house by house
    const L = [], ang = (x, z) => Math.sin(x * .0011 + z * .0004) * 1.6 + Math.cos(z * .0013) * .9; for (const [c, r0, r1, rows] of [[132, 700, 2700, 4], [236, 2700, 7200, 4]]) for (let X = -r1; X < r1; X += c) for (let Z = -r1; Z < r1; Z += c) {
      const x = X + c / 2, z = Z + c / 2, r = Math.hypot(x, z); if (r < r0 || r > r1) continue; const a = ang(x, z), big = R(); if (R() < .07) continue; // a square or a park
      const put = (u, v, w, h, d) => { const px = x + u * Math.cos(a) - v * Math.sin(a), pz = z + u * Math.sin(a) + v * Math.cos(a), m = Math.max(w, d) / 2; if (wet(px, pz, m + 14)) return; if (near(px, pz) || taken(px, pz, m) || moor(px, pz)) return; L.push([px, pz, w, h, d, a]); };
      if (big < .075) put(0, 0, 24 + R() * 16, 38 + R() * R() * 40, 20 + R() * 10); else if (big < .22) { put(-c * .24, 0, 18, 18 + R() * 14, c * .7); put(c * .24, 0, 18, 18 + R() * 14, c * .7); } else for (let i = 0; i < rows; i++) put(0, (i + .5) / rows * c - c / 2, c * (.72 + R() * .2), (8 + R() * 6) * (c > 200 ? 1.25 : 1), c > 200 ? 19 : 10.5);
    }
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = windows(true); const im = new THREE.InstancedMesh(g, m, L.length), o = new THREE.Object3D(), c = new THREE.Color(); L.forEach(([x, z, w, h, d, a], i) => { const g = land(x, z), f = g < -.1 ? 6 : 0; o.position.set(x, g - f, z); o.rotation.y = -a; o.scale.set(w, h + f, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.copy(h > 40 ? new THREE.Color('#939ca6') : pick(WALL)).multiplyScalar(.85 + R() * .25)); }); scene.add(im);
  }

  // ---- the bridges over the Tyne, from the sea upstream
  const dots = [], arcs = []; {
    const L = [], G = '#3f7d5e', ST = '#a99f8c', P = ([a, b], [c, d]) => { const l = Math.hypot(c - a, d - b); return { l, ry: -Math.atan2(d - b, c - a), at: (t, y, o = 0) => [a + (c - a) * t - (d - b) / l * o, y, b + (d - b) * t + (c - a) / l * o] }; };
    const pier = (x, z, y, w, d, c, ry = 0) => { const g = Math.min(wet(x, z) ? -36 : land(x, z) - 2, y - 1); L.push(box(w, y - g, d, x, (y + g) / 2, z, c, ry)); };
    /** a level road on piers, its ends running down to the ground */
    const road = (A, B, y, w, c, step = 34, th = 1.6) => { const q = P(A, B), n = Math.max(1, Math.round(q.l / 40)), h = (t) => { const [x, , z] = q.at(t, 0), g = land(x, z); return Math.max(y, g + .3); }; for (let i = 0; i < n; i++) { const a = q.at(i / n, h(i / n)), b = q.at((i + 1) / n, h((i + 1) / n)), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], g = new THREE.BoxGeometry(q.l / n + .4, th, w); g.rotateZ(Math.atan2(b[1] - a[1], q.l / n)); g.rotateY(q.ry); g.translate(m[0], m[1] - th / 2, m[2]); L.push(paint(g.toNonIndexed(), '#4a4b4e')); for (const s of [-1, 1]) { const e = q.at((i + .5) / n, m[1] + .5, s * w / 2); const p = new THREE.BoxGeometry(q.l / n + .4, 1.3, .35); p.rotateZ(Math.atan2(b[1] - a[1], q.l / n)); p.rotateY(q.ry); p.translate(...e); L.push(paint(p.toNonIndexed(), c)); } } for (let s = step / 2; s < q.l; s += step) { const [x, , z] = q.at(s / q.l, 0); if (!wet(x, z, 4) && land(x, z) < y - 4) pier(x, z, y - th, 2.4, w * .7, ST, q.ry); } for (let s = 6; s < q.l; s += 13) for (const o of [-1, 1]) dots.push(q.at(s / q.l, h(s / q.l) + 6, o * w / 2)); return q; };
    { // Tyne Bridge, 1928: two green arches of 162 m, the road hung through them, four granite towers
      road([-1500, 445], [-1306, 443], -3, 17, G); road([-1140, 443], [-930, 442], -3, 17, G); const q = P([-1306, 443], [-1140, 443]), N = 28, lo = (t) => -24 + 49 * 4 * t * (1 - t), hi = (t) => -9 + 39.5 * 4 * t * (1 - t), D = -3; L.push(box(166, 1.7, 17, -1223, D - .9, 443, '#4a4b4e')); for (const s of [-1, 1]) L.push(box(166, 1.3, .35, -1223, D + .5, 443 + s * 8.6, G));
      for (const s of [-9.6, 9.6]) for (let i = 0; i <= N; i++) { const t = i / N, a = q.at(t, lo(t), s), b = q.at(t, hi(t), s); L.push(beam(a, b, .3, G, 4)); if (i < N) { const u = (i + 1) / N, c = q.at(u, lo(u), s), d = q.at(u, hi(u), s); L.push(beam(a, c, .72, G, 5), beam(b, d, .72, G, 5), i < N / 2 ? beam(b, c, .26, G, 4) : beam(a, d, .26, G, 4)); for (let k = 0; k < 4; k++) arcs.push(q.at(lerp(t, u, k / 4), lerp(hi(t), hi(u), k / 4) + .9, s)); } if (i && i < N) { const y = lo(t); L.push(beam(q.at(t, Math.min(y, D), s), q.at(t, Math.max(Math.min(y, 1e3), D), s), .2, G, 4)); } }
      for (let i = 0; i <= N; i += 2) { const t = i / N; if (hi(t) < D + 7) continue; L.push(beam(q.at(t, hi(t), -9.6), q.at(t, hi(t), 9.6), .3, G, 4)); if (i < N) { const u = (i + 2) / N; if (hi(u) > D + 7) L.push(beam(q.at(t, hi(t), -9.6), q.at(u, hi(u), 9.6), .18, G, 4), beam(q.at(t, hi(t), 9.6), q.at(u, hi(u), -9.6), .18, G, 4)); } }
      for (const x of [-1318, -1128]) for (const s of [-1, 1]) { const z = 443 + s * 15; L.push(box(19, 42, 11, x, -7, z, '#b3a893'), box(16, 5, 9, x, 16.4, z, '#b3a893'), box(12, 2.4, 6.6, x, 20, z, '#a89d88')); for (let i = 0; i < 3; i++) L.push(box(1.6, 26, .3, x - 5 + i * 5, -6, z + s * 5.6, '#6f695f')); }
    }
    { // Swing Bridge, 1876: low, red and white, turning on the middle pier
      const q = P([-1296, 336], [-1150, 319]); const y = -21.5, c = '#b1493c'; L.push(box(q.l, 1.2, 12, ...q.at(.5, y), '#4a4b4e', q.ry)); for (const s of [-5.6, 5.6]) for (let i = 0; i < 20; i++) { const t = i / 20, u = (i + 1) / 20, h = (v) => y + .8 + (Math.abs(v - .5) < .34 ? 6.4 * (1 - Math.abs(v - .5) / .34 * .72) : 1.2); L.push(beam(q.at(t, h(t), s), q.at(u, h(u), s), .34, c, 5), beam(q.at(t, y, s), q.at(t, h(t), s), .22, '#e8e2d6', 4), beam(q.at(t, y, s), q.at(u, h(u), s), .16, '#e8e2d6', 4)); }
      for (const t of [.08, .5, .92]) { const [x, , z] = q.at(t, 0); pier(x, z, y - .4, t === .5 ? 14 : 6, 18, ST, q.ry); } const [x, , z] = q.at(.5, 0); L.push(box(5, 5, 5, x, y + 10, z, '#eceadf', q.ry), cyl(.4, 3, 3.4, x, y + 14.2, z, c, 8)); for (let i = 0; i < 12; i++) dots.push(q.at(i / 11, y + 4, 6.5), q.at(i / 11, y + 4, -6.5));
    }
    { // High Level Bridge, 1849: trains on top, a road below, bowstrings between stone piers
      const A = [-1433, 271], B = [-1037, 222], q = P(A, B), c = '#a69c80'; road(A, B, -2.5, 12, c, 38); L.push(box(q.l, 1.6, 12, ...q.at(.5, 7.2), '#5f5a4f', q.ry)); const t0 = .27, t1 = .69, n = 6; for (let i = 0; i <= n; i++) { const [x, , z] = q.at(lerp(t0, t1, i / n), 0); pier(x, z, 7, 5, 15, '#9a8f7b', q.ry); } for (let i = 0; i < n; i++) for (const s of [-5.8, 5.8]) for (let k = 0; k < 10; k++) { const f = (v) => lerp(t0, t1, (i + v) / n), h = (v) => -1.5 + 4 * 8 * v * (1 - v), a = k / 10, b = (k + 1) / 10; L.push(beam(q.at(f(a), h(a), s), q.at(f(b), h(b), s), .42, c, 5), beam(q.at(f(a), -2.5, s), q.at(f(a), 6.6, s), .16, c, 4)); } for (const t of [.02, .12, .2, .78, .88, .97]) { const [x, , z] = q.at(t, 0); pier(x, z, 7, 3, 11, '#9a8f7b', q.ry); }
    }
    for (const [A, B, y, c, w, truss] of [[[-1467, -155], [-1090, -220], -1, '#3f74b0', 10, 9], [[-1507, -386], [-1080, -404], 1, '#8d8570', 14, 7], [[-1584, -580], [-960, -615], 0, '#b9b4a8', 14, 0]]) { // the Metro's blue bridge, King Edward VII and Redheugh
      const q = road(A, B, y, w, c, 60); let a = 0, b = 1; for (let t = 0; t < 1; t += .005) { const [x, , z] = q.at(t, 0); if (wet(x, z)) { a ||= t; b = t; } } a -= .03; b += .03; for (const t of [a, (a + b) / 2, b]) { const [x, , z] = q.at(t, 0); pier(x, z, y - 1, 5, w + 3, ST, q.ry); } if (!truss) continue; const n = 22, up0 = y > 0 ? -truss : truss; for (const s of [-w / 2, w / 2]) for (let i = 0; i < n; i++) { const t = lerp(a, b, i / n), u = lerp(a, b, (i + 1) / n), e = (v) => (y > 0 || (v > a + .004 && v < b - .004) ? y + up0 : y); L.push(beam(q.at(t, e(t), s), q.at(u, e(u), s), .5, c, 5), beam(q.at(t, i % 2 ? e(t) : y, s), q.at(u, i % 2 ? y : e(u), s), .3, c, 4)); }
    }
    { // Gateshead Millennium Bridge, 2001: two curves, one to walk on and one to hold it
      const A = [-1321, 877], B = [-1196, 894], q = P(A, B), n = 32, W = '#eef1f4', dk = (t) => q.at(t, -23.6, 31 * 4 * t * (1 - t)), ar = (t) => { const v = 4 * t * (1 - t); return q.at(t, -25 + 46 * v, -17 * v); }; for (let i = 0; i < n; i++) { const a = dk(i / n), b = dk((i + 1) / n), g = P([a[0], a[2]], [b[0], b[2]]); L.push(box(g.l + 1, .9, 7, (a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, W, g.ry), beam(ar(i / n), ar((i + 1) / n), lerp(.9, 1.7, Math.sin(Math.PI * (i + .5) / n)), W, 8)); if (i > 4 && i < n - 4) L.push(beam(ar(i / n), dk(i / n), .1, '#dfe5ea', 4)); arcs.push(ar(i / n), ar((i + .5) / n)); dots.push(dk(i / n)); } for (const t of [0, 1]) { const [x, , z] = q.at(t, 0); L.push(box(9, 12, 12, x, -29, z, '#c9cdd1')); }
    }
    scene.add(mesh(merge(L), vcMat(), false, true)); { const m = vcMat({ emissive: '#ffe2b0', emissiveIntensity: 0 }); scene.add(mesh(merge(lit), m, true, true)); upd.push(({ k }) => { m.emissiveIntensity = .32 * smooth(.35, .8, k); }); }
    // boats at their moorings
    const h = merge([box(3.6, 1.6, 17, 0, .5, 0, '#26364a'), box(3, 1.7, 11, 0, 2, .6, '#e8e3d8'), box(3.1, .3, 11.4, 0, 3, .6, '#8a2f2b')]), im = new THREE.InstancedMesh(h, vcMat(), 18), o = new THREE.Object3D(); for (let i = 0; i < 18; i++) { const z = i < 9 ? 960 + i * 30 : -60 + (i - 9) * 22; let x = -1150; while (x > -1420 && !wet(x, z, 10)) x -= 4; o.position.set(x - 3, RIVER_Y + .2, z); o.rotation.y = (R() - .5) * .1; o.scale.setScalar(wet(x, z, 4) ? .9 + R() * .5 : .001); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } scene.add(im);
  }

  // ---- trees
  {
    const blob = (r, x, y, z, c, sq = 1) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, q = rng(x * 77 + y * 13 + r), m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(), f = (m[k] ??= .84 + q() * .32); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sq, p.getZ(i) * f); } const N = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sq, p.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y * .8 + .25, v.z); } g.translate(x, y, z); const n = p.count, a = new Float32Array(n * 3), C = new THREE.Color(c); for (let i = 0; i < n; i++) { const s = lerp(.42, 1, smooth(y - r, y + r, p.getY(i))); a.set([C.r * s, C.g * s, C.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const tree = merge([cyl(.2, .3, 3.4, 0, 1.7, 0, '#4c4136', 5), blob(2.8, 0, 6, 0, '#5a5a33', 1.1), blob(1.9, 1.2, 4.6, .7, '#4f5330')]), A = [], add = (x, z, s) => { if (inside(x, z, 12) || wet(x, z, 24) || taken(x, z, 2)) return; A.push([x, z, s]); };
    data.trees.forEach(([x, z]) => add(x, z, 1 + R() * .7)); for (const [c, p] of data.greens) { const P = pairs(p), X = P.map((q) => q[0]), Z = P.map((q) => q[1]), a = Math.min(...X), b = Math.max(...X), e = Math.min(...Z), f = Math.max(...Z); for (let i = 0, n = c === 1 || c === 3 ? 0 : Math.min(420, (b - a) * (f - e) / (c === 2 ? 150 : c === 4 ? 2600 : 420)); i < n; i++) { const x = lerp(a, b, R()), z = lerp(e, f, R()); if (inPoly(x, z, P)) add(x, z, .9 + R() * .9); } }
    for (const [w, p] of data.roads) { if (w < 7) continue; const P = pairs(p); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); for (let s = 6; s < l; s += 17) if (R() < .4) add(a + (c - a) * s / l - (d - b) / l * (w / 2 + 1.5), b + (d - b) * s / l + (c - a) / l * (w / 2 + 1.5), .7 + R() * .4); } }
    for (let i = 0; i < woods; i++) { const a = R() * 6.283, r = 150 + Math.sqrt(R()) * 2500, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x + 453, z - 383) > 520) add(x, z, .8 + R() * .8); }
    const m = vcMat(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat ld=distance(vL,cameraPosition); diffuseColor.rgb*=mix(1.,.45+.75*vn(vL.xz*2.1+vL.y*1.7)+.35*vn(vL.xy*4.3+vL.z*3.1),smoothstep(420.,40.,ld));'); };
    const im = new THREE.InstancedMesh(tree, m, A.length), o = new THREE.Object3D(), c = new THREE.Color(); A.forEach(([x, z, s], i) => { o.position.set(x, land(x, z), z); o.rotation.y = R() * 6.28; o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setRGB(.8 + R() * .5, .85 + R() * .3, .8 + R() * .3)); }); im.castShadow = im.receiveShadow = true; scene.add(im);
  }

  // ---- street lamps, the carpet of lights to the horizon
  {
    const p = [], c = [], L = (x, y, z, s, a = 0) => { p.push(x, y, z); a ? c.push(1.6, .1, .08, s) : R() < .72 ? c.push(1, .60 + R() * .2, .26 + R() * .22, s) : c.push(.82, .9, 1, s * .9); };
    for (const [, q] of data.roads) { const P = pairs(q); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], l = Math.hypot(d - a, e - b); for (let s = R() * 26; s < l; s += 30) { const x = lerp(a, d, s / l), z = lerp(b, e, s / l); if (!inside(x, z, 3)) L(x, land(x, z) + 7, z, 6); } } }
    for (let i = 0; i < 11000; i++) { const a = R() * 6.283, r = 900 + R() * R() * 6400, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!wet(x, z, 12) && !inside(x, z, 9)) L(x, land(x, z) + 5 + R() * 9, z, 6 + R() * 5); }
    for (let i = 0; i < river.length; i++) { const [a, b] = river[i], [d, e] = river[(i + 1) % river.length], l = Math.hypot(d - a, e - b); if (Math.max(Math.abs(a), Math.abs(b)) > 2300) continue; for (let s = 0; s < l; s += 26) L(lerp(a, d, s / l), QUAY + 5, lerp(b, e, s / l), 7); } for (const q of dots) L(...q, 5); for (const q of arcs) { p.push(...q); c.push(.85, 1., 1.25, 9); } for (const q of red) L(...q, 26, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: env.k, uPx: { value: 1 } }, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC=aC.rgb; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(aC.w*uPx*760./-v.z,2.1*uPx,10.*uPx); }', fragmentShader: 'varying vec3 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d)*smoothstep(.25,.75,uK)*1.9,1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); upd.push(({ px }) => { m.uniforms.uPx.value = px; });
  }

  // ---- "2026" standing in the Tyne, the Tyne Bridge behind it
  const gate = out.gate = new THREE.Group(); {
    const g = new TextGeometry('2026', { font: FONT, size: 29, depth: 7, curveSegments: 10, bevelEnabled: true, bevelSize: .35, bevelThickness: .45, bevelSegments: 2 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, 0);
    const front = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .5 }), side = new THREE.MeshLambertMaterial({ color: '#23262b', emissive: '#23262b', emissiveIntensity: .15 }), m = mesh(g, [front, side], false, false); gate.add(m);
    const W = b.max.x - b.min.x + 18, PH = 400, bh = W * PH / 2048; m.position.y = bh - .3; const bt = canvasTex(2048, PH, (x, w) => { x.fillStyle = '#0d0f13'; x.fillRect(0, 0, w, PH); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.letterSpacing = '22px'; fit(x, 'YIL YAKUNLARI', 178, w - 160, w / 2 + 11, 118); x.letterSpacing = '0px'; x.fillStyle = '#6fd0f5'; fit(x, CHANNEL.link, 190, w - 110, w / 2, 292); });
    const bm = new THREE.MeshLambertMaterial({ color: '#0d0f13' }), bf = new THREE.MeshLambertMaterial({ map: bt, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: .4 }), ba = mesh(new THREE.BoxGeometry(W, bh, 12), [bm, bm, bm, bm, bf, bm], false, false); ba.position.set(0, bh / 2 - .5, 3); gate.add(ba);
    gate.position.set(GATE[0], RIVER_Y, GATE[1]); Object.assign(gate.userData, { ghost: true, w: b.max.x - b.min.x, y: RIVER_Y + bh - .1, plate: [W, bh], front: 9 }); scene.add(gate);
    upd.push(({ t, b: B, lakeside, free }) => { gate.rotation.y = (lakeside ?? t < 20) ? 0 : Math.PI; gate.visible = free || t < 20 || B[6] > 0; });
  }

  // ---- helicopter on its way from the quays to the stadium
  {
    const H = new THREE.Group(), c = '#17191d', w = '#f2f4f8', P = []; H.userData.ghost = true; const sph = (sx, sy, sz, x, y, z, col) => { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g.toNonIndexed(), col); };
    P.push(sph(1.15, 1.25, 2.7, 0, 0, -.4, c), sph(1.0, .95, 1.5, 0, .22, -1.55, '#1a2838'), sph(.8, .55, 1.8, 0, 1.15, .4, w), beam([0, .35, 1.6], [0, .75, 7.6], .28, c, 8), box(.12, 1.9, 1.1, 0, 1.5, 7.6, w), box(2.2, .1, .6, 0, .8, 6.6, w), cyl(.12, .16, .8, 0, 1.95, .1, '#2c3036', 6)); for (const s of [-1, 1]) P.push(beam([s * 1.15, -1.75, -2.2], [s * 1.15, -1.75, 2], .07, '#cdd3da', 6), beam([s * .6, -.9, -1], [s * 1.15, -1.75, -1], .06, '#cdd3da', 5), beam([s * .6, -.9, 1], [s * 1.15, -1.75, 1], .06, '#cdd3da', 5));
    H.add(mesh(merge(P), vcMat(), false, false)); const rot = mesh(merge([box(11.4, .06, .34, 0, 0, 0, '#23272d'), box(.34, .06, 11.4, 0, 0, 0, '#23272d')]), vcMat(), false, false), disc = new THREE.Mesh(new THREE.CircleGeometry(5.7, 40), new THREE.MeshBasicMaterial({ color: '#20242a', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })), tr = mesh(box(.05, 1.9, .16, .22, .8, 7.7, '#23272d'), vcMat(), false, false); rot.position.y = disc.position.y = 2.35; rot.position.z = disc.position.z = .1; disc.rotation.x = -Math.PI / 2; tr.geometry.translate(0, -.8, -7.7); tr.position.set(0, .8, 7.7); H.add(rot, disc, tr);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4030' })); lamp.position.set(0, -1.3, .4); H.add(lamp); H.scale.setScalar(1.75); scene.add(H);
    const path = new THREE.CatmullRomCurve3([[-1158, -6, 700], [-1050, 14, 560], [-900, 42, 430], [-712, 72, 318], [-505, 94, 176], [-205, 112, -10]].map((q) => new THREE.Vector3(...q))), p = (u) => path.getPoint(clamp(u));
    upd.push(({ planeT: t, time }) => { H.visible = t > 0 && t < 1; if (!H.visible) return; const a = p(t), q = p(t + .01); H.position.copy(a); q.y = a.y; H.lookAt(a.clone().multiplyScalar(2).sub(q)); H.rotateX(-.16); H.rotateZ(Math.sin(t * 6) * .13); rot.rotation.y = time * 29; tr.rotation.x = time * 47; lamp.visible = (time * 1.6) % 1 < .3; });
  }
  return Object.assign(out, { river, update: (s) => upd.forEach((f) => f(s)) });
}
