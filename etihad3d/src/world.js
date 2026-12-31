import { THREE, env, rng, pairs, Soup, box, cyl, beam, merge, vcMat, mesh, paint, canvasTex, NOISE, SKY, smooth, lerp, F, fit } from '../../stadium3d/src/util.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { GATE } from './tour.js';
import { CHANNEL } from './content.js';

// Manchester round the Etihad: streets, houses, parks, the Ashton Canal and the Medlock from OpenStreetMap, made-up terraces further out, the towers of the city centre at their true bearings.
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((b > z) !== (e > z) && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
export function buildWorld(scene, data, FONT, woods = 3200) {
  const R = rng(1894), upd = [], out = {};
  env.sun.value.set(-.60, .27, -.75).normalize(); // a winter sun low behind the corner of the South and Colin Bell stands
  const canals = data.water.map(([w, p]) => [w, pairs(p)]), wet = (() => { // raster of the canal and the river: thousands of questions "is this water?"
    const n = 580, h = 2320, g = new Uint8Array(n * n); for (const [w, P] of canals) for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); for (let s = 0; s <= l; s += 4) { const x = lerp(a, c, s / l), z = lerp(b, d, s / l), k = Math.ceil(w / 16); for (let u = -k; u <= k; u++) for (let v = -k; v <= k; v++) { const I = Math.floor((x + h) / 8) + u, J = Math.floor((z + h) / 8) + v; if (I >= 0 && J >= 0 && I < n && J < n) g[J * n + I] = 1; } } }
    return (x, z, r = 0) => { for (const [a, b] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) { const i = Math.floor((x + a + h) / 8), j = Math.floor((z + b + h) / 8); if (i >= 0 && j >= 0 && i < n && j < n && g[j * n + i]) return true; } return false; };
  })();
  const AC = [-296, 458], campus = (x, z, m = 0) => Math.hypot(x / (126 + m), z / (112 + m)) < 1 || (Math.abs(x - AC[0]) < 86 + m && Math.abs(z - AC[1]) < 92 + m); // the Etihad and the Academy Stadium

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

  // ---- ground, parks, pitches, streets, railway, canal
  const flatGeo = (P, holes = []) => { const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))); holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))))); const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); return g; };
  const strip = (s, P, w, y, c) => { for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], L = Math.hypot(d - a, e - b) || 1, nx = -(e - b) / L * w / 2, nz = (d - a) / L * w / 2, ex = (d - a) / L * w * .3, ez = (e - b) / L * w * .3; s.quad([a + nx - ex, y, b + nz - ez], [d + nx + ex, y, e + nz + ez], [d - nx + ex, y, e - nz + ez], [a - nx - ex, y, b - nz - ez], c); } };
  const up = (g) => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; };
  {
    const B = 2600, m = new THREE.MeshLambertMaterial({ color: '#73736a' }), F0 = 11000; m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG=position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vG; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat gr=vn(vG*.045), r=length(vG); diffuseColor.rgb*=.78+.34*vn(vG*.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.05)*(.8+.5*gr),smoothstep(150.,230.,r)*smoothstep(.44,.60,gr)); float pv=1.-smoothstep(1.22,1.34,length(vG/vec2(126.,112.))); vec2 tl=fract(vG/6.); float sl=mix(1.,.86,step(min(tl.x,tl.y),.05)*clamp(1.-fwidth(vG.x)*2.,0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.41,.42)*sl*(.94+.1*gr),pv);');
    };
    const g = [mesh(flatGeo([[-B, -B], [B, -B], [B, B], [-B, B]], [[[-56, -38], [56, -38], [56, 38], [-56, 38]] /* the pitch: nothing may lie close under it */]), m, false, true)]; for (const [a, b, c, d] of [[-F0, -F0, F0, -B], [-F0, B, F0, F0], [-F0, -B, -B, B], [B, -B, F0, B]]) g.push(mesh(flatGeo([[a, b], [c, b], [c, d], [a, d]]), m, false, false)); for (const o of g) { up(o.geometry); o.position.y = -.05; scene.add(o); }
    const off = (k) => ({ side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 6 }), gs = [[0, [-440, 330, -150, 380, -150, 590, -230, 800, -520, 800, -520, 400]], ...data.greens].map(([c, p]) => [c, paint(flatGeo(pairs(p)).toNonIndexed(), ['#3f5a2c', '#4c8a35', '#37462a'][c])]); for (const [k, own] of [[1, (c) => c !== 1], [1.5, (c) => c === 1]]) scene.add(mesh(up(merge(gs.filter(([c]) => own(c)).map((q) => q[1]))), vcMat(off(k)), false, true));
    const near = ([a, b], [c, d]) => campus((a + c) / 2, (b + d) / 2, 2), rd = new Soup(); for (const [w, p] of data.roads) { const P = pairs(p); for (let i = 0; i < P.length - 1; i++) if (!near(P[i], P[i + 1])) strip(rd, [P[i], P[i + 1]], w, 0, '#47484b'); } scene.add(mesh(up(rd.geo()), vcMat(off(2)), false, true));
    const rl = new Soup(); for (const p of data.rails) { strip(rl, pairs(p), 3.6, .0, '#4b443c'); } scene.add(mesh(up(rl.geo()), vcMat(off(3)), false, true));
    const ln = new Soup(); for (const [c, p] of data.greens) { if (c !== 1) continue; const P = pairs(p), cx = P.reduce((s, q) => s + q[0], 0) / P.length, cz = P.reduce((s, q) => s + q[1], 0) / P.length; if (Math.hypot(cx, cz) > 1000) continue; const Q = P.map(([a, b]) => [cx + (a - cx) * .94, cz + (b - cz) * .94]); strip(ln, [...Q, Q[0]], .45, 0, '#e8eee6'); if (Q.length === 4) { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], k = Math.hypot(Q[0][0] - Q[1][0], Q[0][1] - Q[1][1]) > Math.hypot(Q[1][0] - Q[2][0], Q[1][1] - Q[2][1]) ? 0 : 1; strip(ln, [m(Q[k], Q[k + 1]), m(Q[k + 2], Q[(k + 3) % 4])], .45, 0, '#e8eee6'); } } scene.add(mesh(up(ln.geo()), vcMat(off(3)), false, true));
    // the Ashton Canal and the Medlock: still water that shows the sky
    const wg = new Soup(), bank = new Soup(); for (const [w, P] of canals) { strip(bank, P, w + 5, 0, '#6f6a5f'); strip(wg, P, w, 0, '#ffffff'); } scene.add(mesh(up(bank.geo()), vcMat(off(4)), false, true));
    const wm = new THREE.ShaderMaterial({ ...off(5), fog: false, uniforms: { uK: env.k, uSun: env.sun, uT: env.time }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 vP; uniform float uT; ${NOISE} ${SKY} void main(){ vec3 v=normalize(vP-cameraPosition); float d=distance(vP,cameraPosition), a=.10/(1.+d*.01); vec3 n=normalize(vec3((vn(vP.xz*.9+uT*.5)-.5)*a,1.,(vn(vP.zx*.8-uT*.4)-.5)*a)); vec3 r=reflect(v,n); r.y=abs(r.y); float f=.12+.88*pow(1.-max(dot(-v,n),0.),3.); gl_FragColor=vec4(mix(mix(vec3(.05,.08,.09),vec3(.004,.008,.014),uK),skyBase(r),f),1.); }` });
    scene.add(mesh(up(wg.geo()), wm, false, false));
  }

  // ---- houses
  const WALL = ['#9a5a43', '#8a4d3a', '#a5644a', '#7f4535', '#b0735a', '#94553f', '#c9bfae', '#8d8a86', '#a98a63', '#75706b'].map((c) => new THREE.Color(c)), ROOF = ['#565a61', '#62656b', '#6e6a66', '#7a4a3a', '#4b4f57'].map((c) => new THREE.Color(c));
  const wall = new Soup(), roof = new Soup(), hash = new Map(), pick = (L) => L[(R() * L.length) | 0], cell = (x, z) => `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
  const mark = (x, z, r) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = cell(x + a * 60, z + b * 60); if (!hash.has(k)) hash.set(k, []); hash.get(k).push([x, z, r]); } }, taken = (x, z, m) => (hash.get(cell(x, z)) || []).some(([a, b, r]) => Math.hypot(a - x, b - z) < r * .85 + m);
  /** A prism over the outline P; top < 1 narrows it upwards. */
  const extrude = (P, h, wc, hip, rc, top = 1, y0 = 0) => {
    let ar = 0; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; ar += a * d - c * b; } if (ar > 0) P = P.slice().reverse();
    let u = 0; const sd = R(), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, Q = P.map(([a, b]) => [cx + (a - cx) * top, cz + (b - cz) * top]);
    for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length, [a, b] = P[i], [c, d] = P[j], [e, f] = Q[i], [g, k] = Q[j], L = Math.hypot(c - a, d - b); wall.quad([a, y0, b], [c, y0, d], [g, y0 + h, k], [e, y0 + h, f], wc, [[u, 0, sd, h], [u + L, 0, sd, h], [u + L, h, sd, h], [u, h, sd, h]]); u += L; }
    if (hip) { const rh = Math.min(3.6, .24 * Math.sqrt(Math.abs(ar) / 2)), e = 1.03; for (let i = 0; i < P.length; i++) { const [a, b] = P[i], [c, d] = P[(i + 1) % P.length]; roof.tri([cx + (a - cx) * e, y0 + h, cz + (b - cz) * e], [cx + (c - cx) * e, y0 + h, cz + (d - cz) * e], [cx, y0 + h + rh, cz], rc); } } else for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(Q.map(([a, b]) => new THREE.Vector2(a, b)), [])) { const A = Q[i], B = Q[j], C = Q[k], s = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); roof.tri(...(s > 0 ? [A, C, B] : [A, B, C]).map(([x, z]) => [x, y0 + h, z]), rc); }
  };
  for (const [h, hip, p] of data.buildings) { const P = pairs(p); const cx = P.reduce((s, q) => s + q[0], 0) / P.length, cz = P.reduce((s, q) => s + q[1], 0) / P.length; if (campus(cx, cz)) continue; mark(cx, cz, Math.min(60, Math.sqrt(P.reduce((s, q) => Math.max(s, (q[0] - cx) ** 2 + (q[1] - cz) ** 2), 0)))); extrude(P, h, h > 40 ? new THREE.Color('#8f9aa6') : pick(WALL), hip, pick(ROOF)); }

  // the towers of the city centre: true bearings, but drawn at 0.62 of the distance so that they show behind the stadium
  const red = [], lit = [], poly = (x, z, rx, rz, n, rot) => Array.from({ length: n }, (_, i) => { const a = (i + .5) / n * 2 * Math.PI, u = Math.cos(a) * rx * (n === 4 ? 1.414 : 1), v = Math.sin(a) * rz * (n === 4 ? 1.414 : 1); return [x + u * Math.cos(rot) - v * Math.sin(rot), z + u * Math.sin(rot) + v * Math.cos(rot)]; }), hue = (c) => new THREE.Color(c), grey = hue('#6f7680');
  for (const [x0, z0, a, b, rot, h, n] of data.towers) {
    const D = Math.hypot(x0, z0), k = D > 1900 ? Math.max(.62, 1300 / D) : 1, x = x0 * k, z = z0 * k; if (wet(x, z)) continue; mark(x, z, Math.max(a, b) * .7);
    if (n === 'beetham') { extrude(poly(x, z, 24, 8, 4, .2), 82, hue('#8fa3b4'), 0, grey); extrude(poly(x, z, 26, 10, 4, .2), 87, hue('#9db1c2'), 0, grey, 1, 82); extrude(poly(x, z, 1.2, 9, 4, .2), 12, hue('#c9d6e2'), 0, grey, 1, 169); red.push([x, 182, z]); continue; } // the glass blade on top of Beetham Tower
    extrude(poly(x, z, Math.max(8, a / 2), Math.max(8, b / 2), 4, rot), n === 'cis' ? 118 : h, h > 95 ? hue(pick(['#8fa5b8', '#7e95aa', '#a3b4c2'])) : pick([hue('#8b98a6'), hue('#a79a8a'), ...WALL.slice(0, 4)]), 0, grey); { const c = Math.cos(rot), q = Math.sin(rot), H = n === 'cis' ? 118 : h, U = Math.max(8, a / 2) + 1.5, V = Math.max(8, b / 2) + 1.5; for (let i = 0; i < H * .42; i++) { const s = R() < .5 ? 1 : -1, e = R() < .5, u = e ? s * U : (R() * 2 - 1) * U, v = e ? (R() * 2 - 1) * V : s * V; lit.push([x + u * c - v * q, 4 + R() * (H - 8), z + u * q + v * c]); } } if (h > 105 || n === 'cis') red.push([x, (n === 'cis' ? 118 : h) + 2, z]);
  }

  // ---- neighbours: Co-op Live, the velodrome, the Academy Stadium, the footbridge
  const extra = [], glow = []; {
    const C = pairs(data.special.coop), V = pairs(data.special.velodrome), mid = (P) => [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length], prism = (P, h, c, y0 = 0, k = 1) => { const [cx, cz] = mid(P), s = new Soup(), Q = P.map(([a, b]) => [cx + (a - cx) * k, cz + (b - cz) * k]); Q.forEach((p, i) => { const q = Q[(i + 1) % Q.length]; s.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y0 + h, q[1]], [p[0], y0 + h, p[1]], c); s.tri([p[0], y0 + h, p[1]], [q[0], y0 + h, q[1]], [cx, y0 + h, cz], c); }); return s.geo(); };
    const cc = mid(C); extra.push(prism(C, 29, '#20242c')); for (let i = 0; i < 13; i++) for (let q = 0; q < C.length; q++) { const a = C[q], b = C[(q + 1) % C.length], n = [(a[0] + b[0]) / 2 - cc[0], (a[1] + b[1]) / 2 - cc[1]], l = Math.hypot(...n), f = (p) => [p[0] + n[0] / l * .5, 0, p[1] + n[1] / l * .5]; const A = f(a), B = f(b); A[1] = B[1] = 4 + i * 1.9; glow.push(beam(A, B, .16, i % 3 ? '#7f8fb0' : '#5aa9f0', 4)); } mark(...cc, 95);
    const vc = mid(V), dome = new Soup(), rowsV = 7, ring = (t) => V.map(([a, b]) => { const k = Math.cos(t * Math.PI / 2); return [vc[0] + (a - vc[0]) * k, 9 + 9 * Math.sin(t * Math.PI / 2), vc[1] + (b - vc[1]) * k]; }); extra.push(prism(V, 9, '#8e98a3')); for (let j = 0; j < rowsV; j++) { const a = ring(j / rowsV), b = ring((j + 1) / rowsV); for (let i = 0; i < V.length; i++) { const k = (i + 1) % V.length; dome.quad(a[i], a[k], b[k], b[i], i % 2 ? '#cdd4db' : '#c2cad2'); } } extra.push(dome.geo()); mark(...vc, 70);
    // Academy Stadium: a pitch and four small stands with sky-blue seats
    const [ax, az] = AC, stand = (x, z, w, rows, ry, roof) => { const g = []; for (let r = 0; r < rows; r++) g.push(box(w, .42 * (r + 1), .82, 0, .21 * (r + 1), -r * .82, '#b9bec4'), box(w - 1, .5, .34, 0, .42 * (r + 1) + .25, -r * .82 - .1, r % 5 ? '#6cabdd' : '#5f9ecf')); g.push(box(w, .42 * rows + 2.2, .4, 0, (.42 * rows + 2.2) / 2, -rows * .82, '#59636f')); if (roof) { g.push(box(w + 2, .35, rows * .86 + 1, 0, .42 * rows + 5, -rows * .4, '#dfe5ea')); for (let i = 0; i <= 8; i++) g.push(box(.3, .42 * rows + 5, .3, (i / 8 - .5) * w, (.42 * rows + 5) / 2, -rows * .82 + .5, '#6b7682')); } const m = merge(g); m.rotateY(ry); m.translate(x, 0, z); return m; };
    extra.push(stand(ax, az - 38, 104, 26, 0, true), stand(ax, az + 38, 104, 6, Math.PI, false), stand(ax - 57, az, 66, 11, Math.PI / 2, true), stand(ax + 57, az, 66, 11, -Math.PI / 2, true));
    const S = 16, t = canvasTex(114 * S, 76 * S, (x, w, h) => { x.scale(S, S); x.fillStyle = '#3f7f2d'; x.fillRect(0, 0, 114, 76); for (let i = 0; i < 18; i += 2) { x.fillStyle = '#4b9436'; x.fillRect(4.5 + i * 105 / 18, 0, 105 / 18, 76); } x.translate(57, 38); x.strokeStyle = '#fbfff8'; x.lineWidth = .16; x.strokeRect(-52.5, -34, 105, 68); x.beginPath(); x.moveTo(0, -34); x.lineTo(0, 34); x.moveTo(9.15, 0); x.arc(0, 0, 9.15, 0, 7); x.stroke(); for (const s of [-1, 1]) { x.strokeRect(s > 0 ? 36 : -52.5, -20.16, 16.5, 40.32); x.strokeRect(s > 0 ? 47 : -52.5, -9.16, 5.5, 18.32); } }), am = new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: 0 }), p = mesh(new THREE.PlaneGeometry(114, 76), am, false, true); upd.push(({ k }) => { am.emissiveIntensity = .55 * smooth(.3, .8, k); }); p.rotation.x = -Math.PI / 2; p.position.set(ax, .06, az); scene.add(p);
    for (const [u, v] of [[-60, -42], [60, -42], [-60, 42], [60, 42]]) { extra.push(cyl(.25, .4, 25, ax + u, 12.5, az + v, '#aab3bd', 8), box(3.4, 1.6, .4, ax + u, 25, az + v, '#dfe5ea', u * v > 0 ? .6 : -.6)); glow.push(box(3, 1.2, .5, ax + u, 25, az + v, '#f2f7ff', u * v > 0 ? .6 : -.6)); }
    // the footbridge over Alan Turing Way
    const W = [[-345, 366], [-255, 349], [-140, 188], [-108, 152]], Y = [0, 7, 7, 0]; for (let i = 0; i < 3; i++) { const a = W[i], b = W[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], N = Math.ceil(l / 9), at = (s, o, y = 0) => [lerp(a[0], b[0], s) + n[0] * o, lerp(Y[i], Y[i + 1], s) + y, lerp(a[1], b[1], s) + n[1] * o], dk = new Soup(), D = (y) => [at(0, -3, y), at(1, -3, y), at(1, 3, y), at(0, 3, y)]; const q = D(.2), r = D(-.5); dk.quad(q[3], q[2], q[1], q[0], '#c9ced4'); dk.quad(r[0], r[1], r[2], r[3], '#7b858f'); dk.quad(r[1], r[0], q[0], q[1], '#8f99a3'); dk.quad(r[3], r[2], q[2], q[3], '#8f99a3'); extra.push(dk.geo());
      for (const o of [-3, 3]) { extra.push(beam(at(0, o, 1.4), at(1, o, 1.4), .07, '#e3e8ed', 4)); glow.push(beam(at(0, o * 1.02, .1), at(1, o * 1.02, .1), .09, '#6cc0ff', 4)); } if (i === 1) for (const s of [.32, .68]) for (const o of [-3.6, 3.6]) { const top = at(s, o * 1.5, 24), ft = at(s, o, -7); extra.push(beam(ft, top, .42, '#e6ebf0', 8)); for (let j = 1; j <= 4; j++) for (const d of [-1, 1]) extra.push(beam(top, at(s + d * j * .075, o * .85, .3), .06, '#c3cbd3', 4)); } }
    scene.add(mesh(merge(extra), vcMat({ side: THREE.DoubleSide }))); const gm = new THREE.MeshBasicMaterial({ vertexColors: true }), gl = new THREE.Mesh(merge(glow), gm); gl.userData.ghost = true; scene.add(gl); upd.push(({ k }) => gm.color.setScalar(lerp(.7, 1.5, smooth(.25, .7, k))));
  }
  const windows = (own) => (s) => {
    s.uniforms.uK = env.k;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${own ? '' : 'attribute vec4 aw;'} varying vec4 vA; varying float vTop;`).replace('#include <begin_vertex>', own ? '#include <begin_vertex>\nvec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vA=vec4((abs(normal.x)>.5?position.z*sc.z:position.x*sc.x)+300.,position.y*sc.y,fract(instanceMatrix[3].x*.137),sc.y); vTop=normal.y;' : '#include <begin_vertex>\nvA=aw; vTop=0.;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vA; varying float vTop; uniform float uK; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>${own ? '\nif(vTop>.5) diffuseColor.rgb=vec3(.115,.12,.135);' : ''}`).replace('#include <emissivemap_fragment>', `
      vec2 g=vec2(vA.x/2.9,vA.y/3.15); vec2 f=fract(g),id=floor(g); float w=step(.30,f.x)*step(f.x,.70)*step(.25,f.y)*step(f.y,.80)*step(vA.y,vA.w-.6)*step(.4,vA.y)*step(vTop,.5);
      float aa=clamp(1.-fwidth(g.x)*1.1,0.,1.); w=mix(.12*step(vTop,.5),w,aa); float on=step(.62,h21(id+vA.z*91.)); vec3 wc=mix(vec3(1.,.70,.36),vec3(1.,.88,.68),h21(id+3.));
      diffuseColor.rgb*=mix(1.,.36,w); diffuseColor.rgb*=.84+.16*smoothstep(0.,4.,vA.y);
      totalEmissiveRadiance+=wc*w*mix(.4,on,aa)*smoothstep(.25,.7,uK)*1.5;`);
  };
  { const m = vcMat(); m.onBeforeCompile = windows(false); scene.add(mesh(wall.geo(), m), mesh(roof.geo(), vcMat({ side: THREE.DoubleSide }))); }
  { // terraces, estates and towers beyond the map
    const L = [], ang = (x, z) => Math.sin(x * .0011 + z * .0004) * 1.6 + Math.cos(z * .0013) * .9; for (const [c, r0, r1, rows] of [[132, 890, 2700, 4], [236, 2700, 7200, 4]]) for (let X = -r1; X < r1; X += c) for (let Z = -r1; Z < r1; Z += c) {
      const x = X + c / 2, z = Z + c / 2, r = Math.hypot(x, z); if (r < r0 || r > r1) continue; const a = ang(x, z), big = R(); if (R() < .07) continue; // a square or a park
      const put = (u, v, w, h, d) => { const px = x + u * Math.cos(a) - v * Math.sin(a), pz = z + u * Math.sin(a) + v * Math.cos(a), m = Math.max(w, d) / 2; if (wet(px, pz, m + 14)) return; if (Math.hypot(px, pz) < 1080 && taken(px, pz, m)) return; if (Math.hypot(px, pz) >= 1080 && Math.hypot(px, pz) < 2700 && taken(px, pz, m * .7)) return; L.push([px, pz, w, h, d, a]); };
      if (big < .075) put(0, 0, 24 + R() * 16, 45 + R() * R() * 70, 20 + R() * 10); else if (big < .22) { put(-c * .24, 0, 18, 18 + R() * 14, c * .7); put(c * .24, 0, 18, 18 + R() * 14, c * .7); } else for (let i = 0; i < rows; i++) put(0, (i + .5) / rows * c - c / 2, c * (.72 + R() * .2), (8 + R() * 6) * (c > 200 ? 1.25 : 1), c > 200 ? 19 : 10.5);
    }
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0); const m = new THREE.MeshLambertMaterial(); m.onBeforeCompile = windows(true); const im = new THREE.InstancedMesh(g, m, L.length), o = new THREE.Object3D(), c = new THREE.Color(); L.forEach(([x, z, w, h, d, a], i) => { o.position.set(x, 0, z); o.rotation.y = -a; o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.copy(h > 40 ? new THREE.Color('#939ca6') : pick(WALL)).multiplyScalar(.85 + R() * .25)); }); scene.add(im);
  }

  // ---- trees
  {
    const blob = (r, x, y, z, c, sq = 1) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, q = rng(x * 77 + y * 13 + r), m = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join(), f = (m[k] ??= .84 + q() * .32); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * sq, p.getZ(i) * f); } const N = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) / sq, p.getZ(i)).normalize(); N.setXYZ(i, v.x, v.y * .8 + .25, v.z); } g.translate(x, y, z); const n = p.count, a = new Float32Array(n * 3), C = new THREE.Color(c); for (let i = 0; i < n; i++) { const s = lerp(.42, 1, smooth(y - r, y + r, p.getY(i))); a.set([C.r * s, C.g * s, C.b * s], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const tree = merge([cyl(.2, .3, 3.4, 0, 1.7, 0, '#4c4136', 5), blob(2.8, 0, 6, 0, '#5a5a33', 1.1), blob(1.9, 1.2, 4.6, .7, '#4f5330')]), A = [], add = (x, z, s) => { if (campus(x, z, 6) || wet(x, z, 9) || taken(x, z, 2) || Math.hypot(x + 296, z - 560) < 60) return; A.push([x, z, s]); };
    data.trees.forEach(([x, z]) => add(x, z, 1 + R() * .7)); for (const [c, p] of data.greens) { const P = pairs(p), X = P.map((q) => q[0]), Z = P.map((q) => q[1]), a = Math.min(...X), b = Math.max(...X), e = Math.min(...Z), f = Math.max(...Z); for (let i = 0, n = Math.min(420, (b - a) * (f - e) / (c ? 170 : 420)); i < n; i++) { const x = lerp(a, b, R()), z = lerp(e, f, R()); if (c !== 1 && inPoly(x, z, P)) add(x, z, .9 + R() * .9); } }
    for (const [w, p] of data.roads) { if (w < 7) continue; const P = pairs(p); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1], l = Math.hypot(c - a, d - b); for (let s = 6; s < l; s += 17) if (R() < .4) add(a + (c - a) * s / l - (d - b) / l * (w / 2 + 1.5), b + (d - b) * s / l + (c - a) / l * (w / 2 + 1.5), .7 + R() * .4); } }
    for (let i = 0; i < woods; i++) { const a = R() * 6.283, r = 170 + Math.sqrt(R()) * 2500; add(Math.cos(a) * r, Math.sin(a) * r, .8 + R() * .8); }
    const m = vcMat(); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=(instanceMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL; ${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat ld=distance(vL,cameraPosition); diffuseColor.rgb*=mix(1.,.45+.75*vn(vL.xz*2.1+vL.y*1.7)+.35*vn(vL.xy*4.3+vL.z*3.1),smoothstep(420.,40.,ld));'); };
    const im = new THREE.InstancedMesh(tree, m, A.length), o = new THREE.Object3D(), c = new THREE.Color(); A.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.rotation.y = R() * 6.28; o.scale.set(s, s * (.9 + R() * .3), s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setRGB(.8 + R() * .5, .85 + R() * .3, .8 + R() * .3)); }); im.castShadow = im.receiveShadow = true; scene.add(im);
  }

  // ---- street lamps, the carpet of lights to the horizon
  {
    const p = [], c = [], L = (x, y, z, s, a = 0) => { p.push(x, y, z); a ? c.push(1.6, .1, .08, s) : R() < .72 ? c.push(1, .60 + R() * .2, .26 + R() * .22, s) : c.push(.82, .9, 1, s * .9); };
    for (const [, q] of data.roads) { const P = pairs(q); for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], l = Math.hypot(d - a, e - b); for (let s = R() * 26; s < l; s += 30) { const x = lerp(a, d, s / l), z = lerp(b, e, s / l); if (!campus(x, z, 4)) L(x, 7, z, 6); } } }
    for (let i = 0; i < 11000; i++) { const a = R() * 6.283, r = 900 + R() * R() * 6400, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!wet(x, z, 12)) L(x, 5 + R() * 9, z, 6 + R() * 5); }
    for (const [, P] of canals) for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [d, e] = P[i + 1], l = Math.hypot(d - a, e - b); for (let s = 0; s < l; s += 46) L(lerp(a, d, s / l) - (e - b) / l * 8, 5, lerp(b, e, s / l) + (d - a) / l * 8, 6); } for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; L(Math.cos(a) * 137, 6, Math.sin(a) * 124, 7); } for (const q of lit) L(...q, 5.5); for (const q of red) L(...q, 26, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: env.k, uPx: { value: 1 } }, vertexShader: 'attribute vec4 aC; varying vec3 vC; uniform float uPx; void main(){ vC=aC.rgb; vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(aC.w*uPx*760./-v.z,2.1*uPx,10.*uPx); }', fragmentShader: 'varying vec3 vC; uniform float uK; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d)*smoothstep(.25,.75,uK)*1.9,1.); }' });
    const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); upd.push(({ px }) => { m.uniforms.uPx.value = px; });
  }

  // ---- "2026" standing on the pitch of the Academy Stadium
  const gate = out.gate = new THREE.Group(); {
    const g = new TextGeometry('2026', { font: FONT, size: 37, depth: 8, curveSegments: 10, bevelEnabled: true, bevelSize: .4, bevelThickness: .5, bevelSegments: 2 }); g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, 0);
    const front = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: .52 }), side = new THREE.MeshLambertMaterial({ color: '#2f6fb5', emissive: '#2f6fb5', emissiveIntensity: .15 }), m = mesh(g, [front, side], false, false); gate.add(m);
    const W = b.max.x - b.min.x + 12, PH = 400, bh = W * PH / 2048; m.position.y = bh - .3; const bt = canvasTex(2048, PH, (x, w) => { x.fillStyle = '#1c2c5b'; x.fillRect(0, 0, w, PH); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.letterSpacing = '22px'; fit(x, 'YIL YAKUNLARI', 178, w - 160, w / 2 + 11, 118); x.letterSpacing = '0px'; x.fillStyle = '#ffd34d'; fit(x, CHANNEL.link, 190, w - 110, w / 2, 292); });
    const bm = new THREE.MeshLambertMaterial({ color: '#1c2c5b' }), bf = new THREE.MeshLambertMaterial({ map: bt, emissive: '#ffffff', emissiveMap: bt, emissiveIntensity: .25 }), ba = mesh(new THREE.BoxGeometry(W, bh, 14), [bm, bm, bm, bm, bf, bm], false, false); ba.position.set(0, bh / 2 - .5, 3); gate.add(ba);
    gate.position.set(GATE[0], .1, GATE[1]); Object.assign(gate.userData, { ghost: true, w: b.max.x - b.min.x, y: bh - .1, plate: [W, bh], front: 10 }); scene.add(gate);
    upd.push(({ t, b: B, lakeside, free }) => { gate.rotation.y = (lakeside ?? t < 20) ? 0 : Math.PI; gate.visible = free || t < 20 || B[6] > 0; });
  }

  // ---- helicopter on its way to the stadium
  {
    const H = new THREE.Group(), c = '#5fa5dc', w = '#f2f4f8', P = []; H.userData.ghost = true; const sph = (sx, sy, sz, x, y, z, col) => { const g = new THREE.SphereGeometry(1, 18, 12); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g.toNonIndexed(), col); };
    P.push(sph(1.15, 1.25, 2.7, 0, 0, -.4, c), sph(1.0, .95, 1.5, 0, .22, -1.55, '#1a2838'), sph(.8, .55, 1.8, 0, 1.15, .4, w), beam([0, .35, 1.6], [0, .75, 7.6], .28, c, 8), box(.12, 1.9, 1.1, 0, 1.5, 7.6, w), box(2.2, .1, .6, 0, .8, 6.6, w), cyl(.12, .16, .8, 0, 1.95, .1, '#2c3036', 6)); for (const s of [-1, 1]) P.push(beam([s * 1.15, -1.75, -2.2], [s * 1.15, -1.75, 2], .07, '#cdd3da', 6), beam([s * .6, -.9, -1], [s * 1.15, -1.75, -1], .06, '#cdd3da', 5), beam([s * .6, -.9, 1], [s * 1.15, -1.75, 1], .06, '#cdd3da', 5));
    H.add(mesh(merge(P), vcMat(), false, false)); const rot = mesh(merge([box(11.4, .06, .34, 0, 0, 0, '#23272d'), box(.34, .06, 11.4, 0, 0, 0, '#23272d')]), vcMat(), false, false), disc = new THREE.Mesh(new THREE.CircleGeometry(5.7, 40), new THREE.MeshBasicMaterial({ color: '#20242a', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })), tr = mesh(box(.05, 1.9, .16, .22, .8, 7.7, '#23272d'), vcMat(), false, false); rot.position.y = disc.position.y = 2.35; rot.position.z = disc.position.z = .1; disc.rotation.x = -Math.PI / 2; tr.geometry.translate(0, -.8, -7.7); tr.position.set(0, .8, 7.7); H.add(rot, disc, tr);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4030' })); lamp.position.set(0, -1.3, .4); H.add(lamp); H.scale.setScalar(1.75); scene.add(H);
    const p = (u) => new THREE.Vector3(lerp(-330, -86, u) + 46 * Math.exp(-u * 22), lerp(57, 132, u * u * (3 - 2 * u)), lerp(636, 150, u ** 1.15) + 30 * Math.exp(-u * 22));
    upd.push(({ planeT: t, time }) => { H.visible = t > 0 && t < 1; if (!H.visible) return; const a = p(t), q = p(t + .01); H.position.copy(a); q.y = a.y; H.lookAt(a.clone().multiplyScalar(2).sub(q)); H.rotateX(-.16); H.rotateZ(Math.sin(t * 6) * .13); rot.rotation.y = time * 29; tr.rotation.x = time * 47; lamp.visible = (time * 1.6) % 1 < .3; });
  }
  return Object.assign(out, { update: (s) => upd.forEach((f) => f(s)) });
}
