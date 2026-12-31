import { THREE, env, rng, box, beam, merge, vcMat, mesh, canvasTex, smooth, lerp, clamp, easeOut, easeBack, F, fit } from './util.js';
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js';
import { YEAR, CHANNEL } from './content.js';
import { drawTable, buildMonths, drawPost } from './channel.js';

// During the flight club and channel take turns; is it the channel's turn? In the finale it is the club's again.
const onAir = ({ c, b }) => c[0] > 0 && !(b[6] > 0);
// The open stadium (state.free) shows both at once and for good: what only it needs hangs in the group `open`.

const cnt = (v, p, d = 1.1) => Math.round(v * easeOut(p / d));
const center = (g) => { g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -b.min.y, 0); return b.max.x - b.min.x; };

const TWIN = 13.3; export const SCORERS_X = -28;
export function buildBoards(scene, st, FONT, img, gate) {
  const upd = [], G = new THREE.Group(), open = new THREE.Group(); scene.add(G); G.add(open); upd.push(({ free }) => { open.visible = !!free; });
  const crest = (x, k, cx, cy, s, halo) => { const im = img.crests[k], r = Math.min(s / im.width, s / im.height), w = im.width * r, h = im.height * r; if (halo) { x.save(); x.shadowColor = '#fff'; x.shadowBlur = s * .05; for (let i = 0; i < 4; i++) x.drawImage(im, cx - w / 2, cy - h / 2, w, h); x.restore(); } x.drawImage(im, cx - w / 2, cy - h / 2, w, h); };
  const waves = (x, w, h, y, c) => { x.strokeStyle = c; x.lineWidth = h * .016; for (let j = 0; j < 3; j++) { x.beginPath(); for (let i = 0; i <= 60; i++) { const X = i / 60 * w, Y = y + j * h * .045 + Math.sin(i / 60 * 6.28 + j * .5) * h * .022; i ? x.lineTo(X, Y) : x.moveTo(X, Y); } x.stroke(); } };

  // ---------- 1. big screen over Curva Monumento
  {
    const W = 24, H = 18.6, X = 100.5, Y = 26.4, cw = 1280, ch = 992, t = canvasTex(cw, ch, null), x = t.ctx;
    const m = new THREE.MeshBasicMaterial({ map: t }), scr = new THREE.Group(), pg = new THREE.PlaneGeometry(W, H), p = new THREE.Mesh(pg, m); p.position.set(X, Y, 0); p.rotation.y = -Math.PI / 2; scr.add(p); G.add(scr);
    const L = [box(1.2, H + 1.2, W + 1.2, X + .68, Y, 0, '#15181d')]; for (const z of [-9, 0, 9]) { L.push(beam([X + .9, 0, z], [X + .9, Y - 8, z], .32, '#8d949c'), beam([X + 6, 0, z], [X + .9, Y - 6, z], .24, '#8d949c')); } for (const y of [5, 10]) L.push(beam([X + .9, y, -9], [X + .9, y, 9], .16, '#8d949c')); const fr = mesh(merge(L), vcMat()); scr.add(fr);
    let last = ''; const A = YEAR.all;
    const base = () => { const g = x.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#0b3f8c'); g.addColorStop(1, '#062456'); x.fillStyle = g; x.fillRect(0, 0, cw, ch); };
    const main = (s) => {
      base(); x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
      crest(x, 'como', 128, 122, 176, 1);
      x.textAlign = 'left'; x.font = F(112); x.fillText('Год в цифрах', 246, 122); x.font = F(56, 600); x.fillStyle = '#a9d2ff'; x.fillText('Все официальные матчи 2026-го', 248, 188);
      // matches
      const n = cnt(A.played, s, 1.2); x.fillStyle = '#fff'; x.font = F(330); x.fillText(String(n), 52, 494); const wn = x.measureText('49').width; x.font = F(112); x.fillText('матчей', 52 + wn + 30, 494);
      // result bar
      const parts = [[A.won, '#ffffff', '#0a2c63', 'побед'], [A.drawn, '#5aa9f0', '#04204a', 'ничьих'], [A.lost, '#d3202f', '#ffffff', 'поражений']], bx = 56, bw = cw - 112, by = 540, bh = 128; let u = bx; const g = easeOut((s - .7) / 1.1);
      for (const [v, c, tc, lb] of parts) { const w = bw * v / A.played * g; x.fillStyle = c; x.fillRect(u, by, Math.max(0, w - 6), bh); if (g > .85) { x.globalAlpha = smooth(.85, 1, g); x.fillStyle = tc; x.textAlign = 'left'; x.font = F(112); x.fillText(String(v), u + 18, by + 103); x.fillStyle = '#dcebff'; x.font = F(58, 600); x.fillText(lb, u + 4, by + bh + 58); x.globalAlpha = 1; } u += w; }
      // goals
      const q = s - 1.7; if (q > 0) { x.globalAlpha = smooth(0, .3, q); x.fillStyle = '#fff'; x.font = F(200); x.fillText(String(cnt(A.gf, q, 1.2)), 52, 936); const w1 = x.measureText('95').width; x.font = F(76, 600); x.fillStyle = '#dcebff'; x.fillText('забитых', 52 + w1 + 20, 936); x.fillStyle = '#fff'; x.font = F(200); x.fillText(String(cnt(A.ga, q, 1.2)), 668, 936); const w2 = x.measureText('44').width; x.font = F(76, 600); x.fillStyle = '#dcebff'; x.fillText('пропущенных', 668 + w2 + 20, 936); x.globalAlpha = 1; }
    };
    const idle = () => { base(); waves(x, cw, ch, 760, 'rgba(255,255,255,.16)'); crest(x, 'como', cw / 2, 430, 560, 1); };
    const def = () => { base(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = F(250); x.fillText('Лучшая', cw / 2, 380); x.fillText('оборона', cw / 2, 620); x.font = F(120, 600); x.fillStyle = '#a9d2ff'; x.fillText('Серии А в 2026 году', cw / 2, 800); };
    // open stadium: two screens side by side, the club's and the channel's
    const t2 = canvasTex(cw, ch, (y) => { const g = y.createLinearGradient(0, 0, 0, ch); g.addColorStop(0, '#0b3f8c'); g.addColorStop(1, '#062456'); y.fillStyle = g; y.fillRect(0, 0, cw, ch); drawTable(y, cw, ch, 9, crest); }), p2 = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: t2 })); p2.position.set(X, Y, TWIN); p2.rotation.y = -Math.PI / 2; const f2 = mesh(fr.geometry, fr.material); f2.position.z = TWIN; open.add(p2, f2);
    upd.push((st8) => { const { b, k, c, free } = st8; scr.position.z = free ? -TWIN : 0; p2.material.color.setScalar(lerp(1.0, 1.06, k));
      if (onAir(st8)) { const s = Math.min(4, Math.max(0, c[0] - 1.9)), key = 'c' + s.toFixed(2); if (key !== last) { last = key; if (s > 0) { base(); drawTable(x, cw, ch, s, crest); } else idle(); t.needsUpdate = true; } m.color.setScalar(lerp(1.0, 1.06, k)); return; }
      const mode = b[0] > 0 ? 'm' : b[4] > 0 ? 'd' : 'i', key = mode === 'm' ? 'm' + Math.min(4, b[0]).toFixed(2) : mode; if (key !== last) { last = key; mode === 'm' ? main(b[0]) : mode === 'd' ? def() : idle(); t.needsUpdate = true; } m.color.setScalar(lerp(1.0, 1.06, k));
    });
  }

  // ---------- 2. Curva Ovest: seat mosaic (stadium.js) + LED board on the top wall
  {
    const W = 38, H = 9.6, cw = 1520, ch = 384, t = canvasTex(cw, ch, null), x = t.ctx, X = st.ovest.xb - .5, Y = st.ovest.top + 2.2 + H / 2, m = new THREE.MeshBasicMaterial({ map: t }), p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), m);
    p.position.set(X, Y, 0); p.rotation.y = Math.PI / 2; const L = [box(.8, H + .8, W + .8, X - .45, Y, 0, '#15181d')]; for (const z of [-15, -5, 5, 15]) L.push(beam([X - .6, 0, z], [X - .6, Y, z], .22, '#8d949c')); const one = new THREE.Group(); one.add(p, mesh(merge(L), vcMat())); G.add(one);
    const S = [];
    for (const [z, w, a, b] of [[22.75, 28, 'очков в Серии А за год', `Больше только у «Интера»: ${YEAR.league.inter}`], [-15, 40, 'подписчиков в @FComo1907', 'Спасибо, что вы с нами!']]) {
      const tx = canvasTex(w * 40, ch, (y, q) => { y.fillStyle = '#072a60'; y.fillRect(0, 0, q, ch); y.textBaseline = 'alphabetic'; y.textAlign = 'center'; y.fillStyle = '#fff'; fit(y, a, 184, q - 80, q / 2, 168); y.fillStyle = '#a9d2ff'; fit(y, b, 132, q - 90, q / 2, 326, 600); });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, H), new THREE.MeshBasicMaterial({ map: tx })); o.position.set(X + .9, Y, z); o.rotation.y = Math.PI / 2; open.add(o); S.push(box(.8, H + .8, w + .8, X + .45, Y, z, '#15181d')); for (const s of [-.4, 0, .4]) S.push(beam([X - .1, 0, z + s * w], [X - .1, Y, z + s * w], .22, '#8d949c'));
    }
    const up = 7.4; for (const f of st.ovest.flags) S.push(beam([X + .5, Y + H / 2, f.position.z], [X + .5, Y + H / 2 + 4, f.position.z], .07, '#dfe3e6')); open.add(mesh(merge(S), vcMat())); const fy = st.ovest.flags[0].position.y; // the flags move up onto the boards
    upd.push(({ free }) => { one.visible = !free; for (const f of st.ovest.flags) f.position.y = fy + (free ? up : 0); });
    let last = -1, wasOn = false; upd.push((st8) => { const { b, k, free, c } = st8, on = onAir(st8); if (free) { st.ovest.picture(2); st.ovest.flip.value = 1; st.ovest.glow.value = .8; last = -1; return; }
      const back = !free && c[3] > 0 && b[6] > 0 ? 1 - smooth(.1, 1.9, b[6]) : 0; st.ovest.picture(on || back ? 1 : 0); // the seats turn back as the camera leaves
      if (on !== wasOn) { wasOn = on; last = -1; }
      if (on || back) {
        const s = back ? 0 : clamp(c[3] - 1.9, 0, 3); st.ovest.flip.value = back || smooth(.7, 2.6, c[3]); st.ovest.glow.value = Math.max(smooth(.3, .8, k) * .5, .8 * smooth(0, 1, c[3])); m.color.setScalar(1.02); if (Math.abs(s - last) < .005) return; last = s; if (!s) return led(0);
        x.fillStyle = '#072a60'; x.fillRect(0, 0, cw, ch); x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.globalAlpha = smooth(0, .35, s); x.fillStyle = '#fff'; fit(x, 'подписчиков в @FComo1907', 184, cw - 80, cw / 2, 168); x.globalAlpha = smooth(.6, 1, s); x.fillStyle = '#a9d2ff'; fit(x, 'Спасибо, что вы с нами!', 132, cw - 90, cw / 2, 326, 600); x.globalAlpha = 1; t.needsUpdate = true; return;
      }
      const off = b[4] > 0, s = off ? 0 : clamp(b[1] - 1.7, 0, 3); st.ovest.flip.value = off ? 0 : b[1] > 0 ? smooth(.7, 2.6, b[1]) : 0; st.ovest.glow.value = Math.max(smooth(.3, .8, k) * .5, b[1] > 0 ? .8 * smooth(0, 1, b[1]) : 0); m.color.setScalar(1.02);
      if (Math.abs(s - last) < .005) return; last = s; led(s);
    });
    function led(s) {
      x.fillStyle = '#072a60'; x.fillRect(0, 0, cw, ch); x.textBaseline = 'alphabetic'; x.textAlign = 'center';
      if (s <= 0) { x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = F(230); const w = x.measureText('COMO 1907').width; crest(x, 'como', cw / 2 - w / 2 - 40, ch / 2, 290, 1); x.fillText('COMO 1907', cw / 2 - w / 2 + 140, 272); } else { x.globalAlpha = smooth(0, .35, s); x.fillStyle = '#fff'; fit(x, 'очков в Серии А за год', 184, cw - 80, cw / 2, 168); x.globalAlpha = smooth(.8, 1.2, s); x.fillStyle = '#a9d2ff'; fit(x, `Больше только у «Интера»: ${YEAR.league.inter}`, 132, cw - 90, cw / 2, 326, 600); x.globalAlpha = 1; } t.needsUpdate = true;
    }
  }

  // ---------- 3. main stand: roof-top letters
  {
    const sign = new THREE.Group(); G.add(sign); const z = 47, base = 16.4, rows = [['впервые в истории клуба', 3.0, '#bfe0ff'], ['Лига чемпионов', 6.6, '#ffffff'], ['в Серии А 2025/26', 3.0, '#bfe0ff'], ['4-е место', 9.2, '#ffffff']], mats = [], L = []; let y = base;
    rows.forEach(([s, size, c], i) => { const g = new TextGeometry(s, { font: FONT, size, depth: .5, curveSegments: 5, bevelEnabled: false }); center(g); const m = new THREE.MeshLambertMaterial({ color: '#cfd6de', emissive: c, emissiveIntensity: 0 }), o = mesh(g, [m, new THREE.MeshLambertMaterial({ color: '#1457b8' })], false, false); o.rotation.y = Math.PI; o.position.set(1, y + (i === 0 || i === 2 ? .7 : 0), z); sign.add(o); mats.push(m); y += size * (i === 0 || i === 2 ? .98 : .86) + (i === 0 ? 1.0 : 1.3); });
    const top = y - .6; for (let i = 0; i <= 8; i++) { const x = 1 + (i - 4) * 4.3; L.push(beam([x, 13.4, z + 1], [x, top, z + 1], .1, '#6d747c'), beam([x, 13, z + 5], [x, top - 5, z + 1], .08, '#6d747c')); } for (let q = base - .4; q < top; q += 3.4) L.push(beam([-16.4, q, z + 1], [18.4, q, z + 1], .08, '#6d747c')); sign.add(mesh(merge(L), vcMat(), false));
    const t = canvasTex(2048, 86, (x, w, h) => { x.fillStyle = '#072a60'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, YEAR.season.when, 76, w - 60, w / 2, h / 2 + 5); }), fm = new THREE.MeshBasicMaterial({ map: t }), f = new THREE.Mesh(new THREE.PlaneGeometry(34, 34 * 86 / 2048), fm); f.position.set(1, 14.55, 40.7); f.rotation.y = Math.PI; G.add(f);
    const order = [2.1, 1.3, .8, .1]; upd.push(({ b, free }) => { const s = b[2]; sign.visible = free || !(b[5] > 3); mats.forEach((m, i) => { const q = s - order[i]; let v = smooth(0, .45, q); if (q > 0 && q < .5) v *= .55 + .45 * Math.sign(Math.sin(q * 61)); m.emissiveIntensity = v * (i === 1 || i === 3 ? .96 : .8); m.color.set(v > .3 ? '#ffffff' : '#aab3bd'); }); fm.color.setScalar(.12 + .9 * smooth(2.4, 2.9, s)); });
  }

  // ---------- 4. Distinti: six supporters' banners rolled down over the seats
  {
    const d = st.distinti, bw = d.L / 6, mats = [], posts = [], stay = [], slope = (a, b, w) => { const A = new THREE.Vector3(0, ...a), B = new THREE.Vector3(0, ...b), dir = B.clone().sub(A).normalize(); return { uA: { value: A }, uD: { value: dir }, uN: { value: new THREE.Vector3(0, -dir.z, dir.y).multiplyScalar(Math.sign(w)) }, uL: { value: A.distanceTo(B) }, uW: { value: w } }; };
    const NORTH = slope([2.75, -38.9], [14.5, -60], 15.8), SOUTH = slope([2.8, 41.2], [11.2, 56.2], -11.2); // w < 0: read from the north
    YEAR.ucl.forEach((g, i) => {
      const lost = g.res === 'Поражение', bg = i % 2 ? '#f4f6fa' : '#0d4aa3', fg = i % 2 ? '#0b2f6b' : '#ffffff', sub = i % 2 ? '#3c5f95' : '#b9dcff';
      const t = canvasTex(712, 1088, (x, w, h) => {
        x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = i % 2 ? '#0d4aa3' : '#f4f6fa'; x.fillRect(0, 0, w, 26); x.fillRect(0, h - 26, w, 26);
        crest(x, g.crest, w / 2, 218, 300, !(i % 2)); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = fg; fit(x, g.name, 140, w - 60, w / 2, 516); x.font = F(400); x.fillText(g.score, w / 2, 846);
        x.fillStyle = lost ? '#d3202f' : fg; fit(x, g.res, 104, w - 60, w / 2, 948); x.fillStyle = sub; fit(x, g.where, 66, w - 60, w / 2, 1024, 600);
      });
      const pt = canvasTex(712, 1088, (x, w, h) => drawPost(x, w, h, CHANNEL.posts[i], i)); hang(t, d.xa + bw * (i + .5), mats); hang(pt, d.xa + bw * (i + .5), posts); hang(pt, 1 + 13 * (2.5 - i), stay, SOUTH, open);
    });
    function hang(t, x, to, on = NORTH, where = G) {
      const geo = new THREE.PlaneGeometry(1, 1, 10, 70), u = { uP: { value: 0 }, uT: env.time };
      const m = new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1 }); m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u, on);
        s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uP,uT,uL,uW; uniform vec3 uA,uD,uN;
          vec3 cloth(vec2 q){ float L=uL, r=mix(.25,.95,1.-uP), e=(1.-uP)*L, s=q.y*L; vec3 p=uA+vec3(q.x*uW,0.,0.); if(s>=e){ float w=sin(q.x*9.+uT*2.1+s*.35)*.10+sin(s*1.1-uT*2.6+q.x*4.)*.12; p+=uD*s+uN*(.25+w); } else { float a=(e-s)/r; float rr=r*(1.-.02*a); p+=uD*(e-sin(a)*rr)+uN*(.25+r-cos(a)*rr); } return p; }`)
          .replace('#include <beginnormal_vertex>', 'vec3 c0=cloth(position.xy+vec2(0.,.5)); vec3 c1=cloth(position.xy+vec2(.03,.5)); vec3 c2=cloth(position.xy+vec2(0.,.512)); vec3 objectNormal=normalize(cross(c1-c0,c2-c0)); ').replace('#include <begin_vertex>', 'vec3 transformed=c0;');
      };
      const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.position.x = x; where.add(o); to.push([m, u, o]);
    }
    // open stadium: the channel's posts hang on the main stand, their title is on the edge of the roof
    for (const [m, u] of stay) { u.uP.value = 1; m.emissiveIntensity = .42; }
    { const s = canvasTex(1204, 86, (x, w, h) => { x.fillStyle = '#072a60'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, CHANNEL.postsLine, 76, w - 60, w / 2, h / 2 + 5); }); for (const x of [-27.6, 29.6]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(20, 20 * 86 / 1204), new THREE.MeshBasicMaterial({ map: s })); o.position.set(x, 14.55, 40.7); o.rotation.y = Math.PI; open.add(o); } }
    const [t, tc] = [YEAR.uclLine, CHANNEL.postsLine].map((s) => canvasTex(4096, 104, (x, w, h) => { x.fillStyle = '#072a60'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 3; i++) fit(x, s, 86, w / 3 - 90, w * (i + .5) / 3, h / 2 + 5); })), sm = new THREE.MeshBasicMaterial({ map: t }), sp = new THREE.Mesh(new THREE.PlaneGeometry(d.L, d.L * 104 / 4096), sm); sp.position.set((d.xa + d.xe) / 2, 16.4, -60.4); G.add(sp); G.add(mesh(box(d.L, 3.1, .3, (d.xa + d.xe) / 2, 16.4, -60.65, '#15181d'), vcMat())); const bk = canvasTex(2048, 56, (x, w, h) => { x.fillStyle = '#0d4aa3'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '6px'; x.font = F(44); x.fillText('STADIO SINIGAGLIA', w * .25, h / 2 + 3); x.fillText('COMO 1907', w * .75, h / 2 + 3); }), bp = new THREE.Mesh(new THREE.PlaneGeometry(d.L, 3.1), new THREE.MeshLambertMaterial({ map: bk, emissive: '#fff', emissiveMap: bk, emissiveIntensity: .2 })); bp.position.set((d.xa + d.xe) / 2, 16.4, -60.85); bp.rotation.y = Math.PI; G.add(bp);
    upd.push((st8) => { const { b, c } = st8, on = onAir(st8); for (const [L, a, q, act] of [[mats, b[3], .62, !on], [posts, c[2], .28, on]]) L.forEach(([m, u, o], i) => { u.uP.value = act ? smooth(0, 1.15, a - i * q) : 0; o.visible = u.uP.value > .002; m.emissiveIntensity = .22; }); sm.map = on ? tc : t; sm.color.setScalar(.12 + .92 * smooth(0, .6, on ? c[2] : b[3])); });
  }

  // ---------- 5. Curva Monumento: stone numerals standing on the old terraces
  {
    const { I, O } = st.monu, C = new THREE.Vector3(46, 0, 1), L = YEAR.league, list = [[37, String(L.ga), 'пропущенный мяч', `в ${L.played} матчах Серии А`], [24, String(L.cs), 'матчей на ноль', 'в них взято 43 очка из 77'], [11, L.avg, 'гола за матч', 'меньше всех в топ-5 лигах Европы']], obj = [];
    for (const [i, num, a, c] of list) {
      const p = [lerp(I[i][0], O[i][0], .5), lerp(I[i][1], O[i][1], .5)], ry = Math.atan2(C.x - p[0], C.z - p[1]), g = new THREE.Group(); g.position.set(p[0], 0, p[1]); g.rotation.y = ry; G.add(g);
      const tg = new TextGeometry(num, { font: FONT, size: 10.5, depth: 2.4, curveSegments: 9, bevelEnabled: true, bevelSize: .12, bevelThickness: .16, bevelSegments: 1 }); center(tg); const m = new THREE.MeshLambertMaterial({ color: '#efe7d6', emissive: '#ffdca8', emissiveIntensity: 0 }), o = mesh(tg, [m, new THREE.MeshLambertMaterial({ color: '#b9ae99' })], false, false); g.add(o);
      const t = canvasTex(1024, 300, (x, w, h) => { x.fillStyle = '#efe7d6'; x.fillRect(0, 0, w, h); x.fillStyle = '#0b2f6b'; x.fillRect(0, 0, w, 14); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; fit(x, a, 150, w - 60, w / 2, 148); x.fillStyle = '#3c5f95'; fit(x, c, 92, w - 60, w / 2, 254, 600); });
      const pm = new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .1 }), pl = mesh(new THREE.BoxGeometry(14.4, 4.2, .5), [new THREE.MeshLambertMaterial({ color: '#b9ae99' }), new THREE.MeshLambertMaterial({ color: '#b9ae99' }), new THREE.MeshLambertMaterial({ color: '#b9ae99' }), new THREE.MeshLambertMaterial({ color: '#b9ae99' }), pm, pm], false, false); g.add(pl); o.userData.solid = pl.userData.solid = true; obj.push([o, pl, m, pm]);
    }
    upd.push(({ b, c, free }) => obj.forEach(([o, pl, m, pm], i) => { const s = c[0] > 0 || b[6] > 1.6 && !free ? -1 : b[4] - i * 1.5, e = easeBack(s / .9), f = easeOut((s - .35) / .7); o.visible = pl.visible = s > 0; o.position.set(0, lerp(-9, 9.6, e), -.6); pl.position.set(0, lerp(-3, 7.3, f), 4.2); m.emissiveIntensity = .5 * smooth(.3, 1.2, s); pm.emissiveIntensity = .5; }));
  }

  // ---------- 6. pitch: scorers as columns growing out of the turf
  {
    const w = 5, gap = 5.9, X = -4, k = .37, cols = [];
    YEAR.scorers.forEach((s, i) => {
      const h = 1.2 + s.goals * k, g = new THREE.Group(); g.position.set(X, 0, (1.5 - i) * gap); G.add(g);
      const cw = 408, ch = Math.round(cw * h / w), t = canvasTex(cw, ch, null), side = new THREE.MeshLambertMaterial({ color: '#0c3f8e' }), fm = new THREE.MeshLambertMaterial({ map: t, emissive: '#fff', emissiveMap: t, emissiveIntensity: .35 }), o = mesh(new THREE.BoxGeometry(w, h, w), [fm, side, new THREE.MeshLambertMaterial({ color: '#eef3fa' }), side, side, side], false, false); g.add(o);
      const im = img.cards[s.card], iw = 5.7, ih = iw * im.height / im.width, tx = new THREE.Texture(im); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; tx.anisotropy = 8; const pm = new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: .35 }), p = new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), pm), rear = new THREE.Mesh(p.geometry, pm); rear.rotation.y = Math.PI; p.add(rear); p.rotation.y = Math.PI / 2; g.add(p); // the lettering on the shirts reads right from both sides
      o.userData.solid = true; cols.push({ s, h, ih, g, o, p, t, cw, ch, last: -1, pm });
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: '#04130a', transparent: true, opacity: 0, depthWrite: false, alphaMap: canvasTex(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 12, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); }) })); sh.rotation.x = -Math.PI / 2; sh.position.y = .05; g.add(sh); cols[i].sh = sh;
    });
    const t = canvasTex(1536, 640, (x, W, H) => { x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; fit(x, 'Бомбардиры года', 330, W - 40, W / 2, 290); fit(x, '«Комо», все турниры 2026', 190, W - 40, W / 2, 530, 600); });
    const tm = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 }), tp = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 9.4), tm); tp.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tp.position.set(5.2, .06, 0); G.add(tp);
    upd.push(buildMonths(G)); upd.push(({ b, c, free }) => {
      const shift = free ? SCORERS_X - X : 0; tp.position.x = 5.2 + shift; // open stadium: scorers and chart face each other across the centre circle
      const s = b[5], out = smooth(0, 1.4, c[0]); tm.opacity = .93 * smooth(0, .8, s) * (1 - out); tp.visible = tm.opacity > .01;
      cols.forEach((c, i) => {
        const p = easeOut((s - .35 - i * .32) / 1.5) * (1 - out), n = Math.round(c.s.goals * p); c.g.visible = p > .001; if (!c.g.visible) return; c.g.position.x = X + shift; c.o.material[1] = c.o.material[free ? 0 : 3]; const y = c.h * p; c.o.position.y = y - c.h / 2; c.p.position.set(0, y + c.ih / 2 - .02, 0); c.p.scale.y = 1; c.sh.material.opacity = .55 * p; c.pm.color.setScalar(.96);
        if (n === c.last) return; c.last = n; const x = c.t.ctx, { cw, ch } = c; x.fillStyle = i ? '#1457b8' : '#c81d2c'; x.fillRect(0, 0, cw, ch); x.fillStyle = 'rgba(255,255,255,.10)'; for (let j = 0; j < c.s.goals; j++) x.fillRect(0, ch - 1.2 * cw / 5.1 * .5 - (j + 1) * k * cw / 5.1, cw, 2); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = F(236); x.fillText(String(n), cw / 2, 192); fit(x, c.s.name, 100, cw - 30, cw / 2, 290); c.t.needsUpdate = true;
      });
    });
  }

  // ---------- finale: the crest on the pitch, drones that lift "2026" off the lake and turn it into "2027", fireworks
  {
    const im = img.crests.como, t = canvasTex(1024, 1024, (x) => { x.clearRect(0, 0, 1024, 1024); crest(x, 'como', 512, 512, 940, 1); }), m = new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, emissive: '#fff', emissiveMap: t, emissiveIntensity: .25 }), p = new THREE.Mesh(new THREE.PlaneGeometry(50, 62), m); p.rotation.x = -Math.PI / 2; p.position.set(0, .07, -3); G.add(p); upd.push(({ b, free }) => { m.opacity = free ? 0 : .97 * smooth(1.2, 2.6, b[6]); p.visible = m.opacity > .01; });

    const N = 2600, R = rng(2027), pts = (txt) => { const c = document.createElement('canvas'); c.width = 420; c.height = 170; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.font = F(212); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(txt, 210, 160); const wd = x.measureText(txt).width, d = x.getImageData(0, 0, 420, 170).data, a = []; const st = 2.55; for (let j = 0; j < 170; j += st) for (let i = 0; i < 420; i += st) if (d[(Math.floor(j) * 420 + Math.floor(i)) * 4 + 3] > 128) a.push([i - 210, 160 - j]); const o = []; for (let i = 0; i < N; i++) o.push(a[i < a.length ? Math.floor(i * a.length / Math.min(N, a.length)) : Math.floor(R() * a.length)]); return [o, wd]; };
    const [P1, w1] = pts('2026'), [P2] = pts('2027'), S1 = gate.userData.w / w1, S = .92, g = new THREE.BufferGeometry(), a0 = [], a1 = [], r = []; for (let i = 0; i < N; i++) { a0.push(P1[i][0] * S1, gate.userData.y + P1[i][1] * S1, -319); a1.push(P2[i][0] * S, 176 + P2[i][1] * S, -470); r.push(R()); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(a0, 3)); g.setAttribute('a1', new THREE.Float32BufferAttribute(a1, 3)); g.setAttribute('ar', new THREE.Float32BufferAttribute(r, 1));
    const u = { uA: { value: 0 }, uV: { value: 0 }, uPx: { value: 1 }, uT: env.time }, dm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: 'attribute vec3 a1; attribute float ar; uniform float uA,uPx,uT; varying float vB; void main(){ float a=smoothstep(ar*.4,.55+ar*.45,uA); vec3 p=mix(position,a1,a); p.x+=sin(a*3.14159)*(ar-.5)*170.; p.y+=sin(a*3.14159)*(fract(ar*7.)-.3)*40.; p+=vec3(sin(uT*1.3+ar*40.),cos(uT*1.1+ar*70.),0.)*.22; vB=a; vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(uPx*4300./-v.z,2.4*uPx,12.*uPx); }', fragmentShader: 'uniform float uV; varying float vB; void main(){ float d=length(gl_PointCoord-.5)*2.; float c=smoothstep(1.,.2,d); vec3 k=mix(vec3(.5,.85,1.6),vec3(1.35,1.4,1.5),vB); gl_FragColor=vec4(k*c*uV*1.7,1.); }' });
    const o = new THREE.Points(g, dm); o.frustumCulled = false; G.add(o); upd.push(({ b, px, north }) => { const s = b[6]; o.visible = s > 0; o.rotation.y = north ? Math.PI : 0; o.position.z = north ? -940 : 0; u.uPx.value = px; u.uA.value = clamp((s - 1.9) / 3.1); u.uV.value = smooth(.3, 1.6, s); });

    // greeting, dot by dot
    const gt = canvasTex(3072, 360, (x, w, h) => { const c = document.createElement('canvas'), q = 9; c.width = w / q; c.height = h / q; const y = c.getContext('2d', { willReadFrequently: true }); y.fillStyle = '#fff'; y.textAlign = 'center'; y.textBaseline = 'alphabetic'; y.letterSpacing = '1px'; fit(y, 'С Новым годом, комаски!', 37, c.width - 10, c.width / 2, 31); const d = y.getImageData(0, 0, c.width, c.height).data; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 118) { x.beginPath(); x.arc((i + .5) * q, (j + .5) * q, q * .43, 0, 7); x.fill(); } });
    const gu = { uM: { value: gt }, uP: { value: 0 } }, gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: gu, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D uM; uniform float uP; varying vec2 vU; void main(){ float m=texture2D(uM,vU).r*smoothstep(0.,.08,uP*1.1-vU.x); gl_FragColor=vec4(vec3(.62,.9,1.55)*m*1.5,1.); }' }), gp = new THREE.Mesh(new THREE.PlaneGeometry(430, 50.4), gm); gp.position.set(0, 146, -470); G.add(gp); upd.push(({ b, north }) => { gp.rotation.y = north ? Math.PI : 0; gu.uP.value = clamp((b[6] - 5.2) / 1.5); gp.visible = gu.uP.value > 0; });

    const cs = [[1.6, .5, .35], [.5, .85, 1.8], [1.7, 1.6, 1.4], [1.7, 1.25, .5], [.4, 1.2, 1.7]], pos = [], vel = [], col = [], t0 = [], nB = 40, per = 170, tr = [], TR = 5;
    for (let i = 0; i < nB; i++) { const lane = i % 3, x = lane === 1 ? (i % 2 ? 1 : -1) * (150 + R() * 110) : (R() - .5) * 420, y = lane === 0 ? 40 + R() * 45 : lane === 1 ? 200 + R() * 130 : 330 + R() * 70, z = -540 - R() * 220, c = cs[(R() * cs.length) | 0], q = 3.4 + i * .26 + R() * .2, sp = (lane ? 74 : 52) + R() * (lane ? 66 : 34); for (let j = 0; j < per; j++) { const T0 = q, th = R() * 6.283, ph = Math.acos(2 * R() - 1), v = sp * (.86 + R() * .2) * (j % 7 === 0 ? .5 : 1); const V = [Math.sin(ph) * Math.cos(th) * v, Math.cos(ph) * v, Math.sin(ph) * Math.sin(th) * v]; for (let n = 0; n < TR; n++) { pos.push(x, y, z); vel.push(...V); col.push(...c); t0.push(T0); tr.push(n); } } }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fg.setAttribute('av', new THREE.Float32BufferAttribute(vel, 3)); fg.setAttribute('ac', new THREE.Float32BufferAttribute(col, 3)); fg.setAttribute('at', new THREE.Float32BufferAttribute(t0, 1)); fg.setAttribute('an', new THREE.Float32BufferAttribute(tr, 1));
    const fu = { uS: { value: 0 }, uPx: { value: 1 } }, fm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: fu, vertexShader: 'attribute vec3 av,ac; attribute float at,an; uniform float uS,uPx; varying vec3 vC; void main(){ float t=uS-at-an*.045; float on=step(0.,t)*step(t,2.4); vec3 p=position+av*(1.-exp(-2.1*t))/2.1*1.5-vec3(0.,5.5*t*t,0.); vC=mix(vec3(2.),ac,smoothstep(0.,.25,t))*mix(.012,1.,smoothstep(.02,.34,t))*on*pow(max(1.-t/2.4,0.),1.3)*pow(.62,an); vec3 q=mix(cameraPosition,p,(-470.-cameraPosition.z)/(p.z-cameraPosition.z)); float hx=smoothstep(245.,222.,abs(q.x)); vC*=1.-.93*hx*smoothstep(106.,120.,q.y)*smoothstep(182.,172.,q.y)*step(5.,uS)-.55*smoothstep(190.,165.,abs(q.x))*smoothstep(172.,182.,q.y)*smoothstep(345.,325.,q.y); vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=on>0.?projectionMatrix*v:vec4(2.,2.,2.,1.); gl_PointSize=clamp(uPx*4600./-v.z,2.2*uPx,12.*uPx)*(1.-an*.12); }', fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*smoothstep(1.,.0,d)*2.4,1.); }' });
    const fo = new THREE.Points(fg, fm); fo.frustumCulled = false; G.add(fo); upd.push(({ b, px }) => { fo.visible = b[6] > 3; fu.uS.value = b[6] < 13.6 ? b[6] : 3.4 + (b[6] - 3.4) % 10.2; fu.uPx.value = px; });
  }
  G.traverse((o) => { if (o.isMesh && !o.userData.solid) o.userData.ghost = true; }); // only these can be stood on in the free walk
  return { update: (s) => upd.forEach((f) => f(s)) };
}
