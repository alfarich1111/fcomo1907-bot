import { createTour } from './scene.js';
import { THREE } from './util.js';
import { createWalk, SPOTS, CHANNEL_SPOTS } from './walk.js';
import { pose, stateAt, STARTS, CH, REST_T, LABELS, DURATION } from './tour.js';
import { YEAR as Y, CHANNEL as C, PLACES } from './content.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (x) => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const NAMES = [...PLACES, '2027'], FIN = PLACES.length, FIREWORKS = STARTS[6], STOPS = [...STARTS.slice(0, 6), ...CH, FIREWORKS];
// Distinti: pan along all six banners first, then stand back far enough to see the whole row
const REST = REST_T.map((v, i) => (i === 3 ? 43.2 : v)), WIDE = { 3: 38, 7: 75, 8: 84 }, ROW = () => (cur === 7 ? [-52, 24, 0, 810, -3, 46] : [-1, 16, 40, cur === 8 ? 720 : 360, -5, clamp(Math.atan(.6 / Math.max(.8, innerWidth / innerHeight)) * 114.6, 42, 74)]); let back = calm ? 1 : 0;
const svg = (d) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = { play: svg('M7 4v16l13-8z'), pause: svg('M6 4h4v16H6zM14 4h4v16h-4z'), again: svg('M12 5V1.5L6.5 6 12 10.500V7a5.500 5.500 0 1 1-5.500 5.500h-2A7.500 7.500 0 1 0 12 5z'), on: svg('M3 9v6h4l6 5V4L7 9zM15.5 8.2a5 5 0 0 1 0 7.6l1.3 1.6a7 7 0 0 0 0-10.8z'), off: svg('M3 9v6h4l6 5V4L7 9zM15.6 9.7l1.3-1.3 2.1 2.2 2.1-2.2 1.3 1.3-2.2 2.1 2.2 2.1-1.3 1.3-2.1-2.2-2.1 2.2-1.3-1.3 2.2-2.1z'), sun: svg('M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM11 1h2v4h-2zM11 19h2v4h-2zM1 11h4v2H1zM19 11h4v2h-4zM4.900 3.500l2.800 2.800-1.400 1.400-2.800-2.800zM17.700 16.300l2.800 2.800-1.400 1.400-2.800-2.800zM19.100 3.500l1.400 1.400-2.800 2.800-1.400-1.400zM6.300 16.300l1.400 1.400-2.800 2.800-1.400-1.400z'), moon: svg('M14.500 2.500a9.700 9.700 0 1 0 7 13.500A8.500 8.500 0 0 1 14.500 2.500z') };

// the same recap as text: for screen readers, and for browsers without WebGL
const A = Y.all, L = Y.league;
const RECAP = [
  `${A.played} матчей во всех турнирах: ${A.won} побед, ${A.drawn} ничьих, ${A.lost} поражений. Забито ${A.gf}, пропущено ${A.ga}.`,
  `${L.points} очков в Серии А за год. Больше только у «Интера»: ${L.inter}.`,
  `${Y.season.place} в Серии А 2025/26. Лига чемпионов впервые в истории клуба. ${Y.season.when}.`,
  `${Y.uclLine}. ${Y.ucl.map((m) => `${m.name} ${m.score} (${m.where})`).join(', ')}.`,
  `Лучшая оборона Серии А в 2026 году: ${L.ga} пропущенный мяч в ${L.played} матчах, ${L.cs} матчей на ноль, ${L.avg} гола за матч.`,
  `Бомбардиры года: ${Y.scorers.map((s) => `${s.name} ${s.goals}`).join(', ')}.`,
  `Канал @FComo1907, 2025 и 2026 годы. ${C.rows.map(([n, a, b, d]) => `${n}: ${a.toLocaleString('ru')} и ${b.toLocaleString('ru')} (${d})`).join('. ')}.`,
  `Тысяч просмотров в 2025 и 2026 годах. ${C.months.map(([m, a, b, d]) => `${m}: ${String(a).replace('.', ',')} и ${String(b).replace('.', ',')} (${d})`).join('. ')}.`,
  `${C.posts.map((p) => `${p.tag}: ${p.text.join(' ')}, ${p.num} ${p.unit}, ${p.when}`).join('. ')}.`,
  `${C.subs.toLocaleString('ru')} подписчиков. Спасибо, что вы с нами!`,
  'С Новым годом, комаски!'];
RECAP.forEach((t, i) => { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = NAMES[i]; p.textContent = t; $('text').append(h, p); });

let T, W, t = 0, amb = 0, held = 0, mode = 'wait', until = DURATION, seek = null, cur = -2, soundOn = false, stopped = false, looked = false;
let yaw = 0, pit = 0, zoom = 1, yawT = 0, pitT = 0, zoomT = 1, dragging = false;
let night = true, k = 1, show = 0, topic = 'club', age = 60; // free walk: time of day, age of the fireworks, whose numbers the stadium shows and since when
const aria = (id, s) => $(id).setAttribute('aria-label', s), chips = (list, act) => $('stops').replaceChildren(...list.map((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.id = `stop-${i + 1}`; b.textContent = n; b.onclick = () => act(i); return b; }));

// ---- sound: the film mix up to the end of the flight, after it the whole song in a circle
const track = $('track'), END = DURATION, SONG = 224.6, OUT = 184.5;
const songAt = (s) => (s < 94 ? s + 23 : s - 94 + 171), loopAt = (s) => (s >= OUT ? END + s - OUT : END + SONG - OUT + s);
const loaded = fetch('track.mp3').then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => { track.src = URL.createObjectURL(b); }).catch(() => { track.src = 'track.mp3'; }).then(() => new Promise((r) => { track.addEventListener('canplaythrough', r, { once: true }); track.addEventListener('error', r, { once: true }); track.load(); }));
let blocked = false; // browsers may keep the sound off until the first touch
const filmSound = () => mode === 'play' && until === DURATION;
const speaker = () => { const v = soundOn && !blocked; $('sound').innerHTML = v ? ICON.on : ICON.off; $('sound').setAttribute('aria-pressed', v); aria('sound', v ? 'Выключить звук' : 'Включить звук'); };
const sync = () => {
  if (!soundOn || stopped || mode === 'wait' || document.hidden) { track.pause(); return; }
  if (filmSound()) { if (Math.abs(track.currentTime - t) > .25) track.currentTime = t; } else if (track.currentTime < END - .4) track.currentTime = loopAt(songAt(track.currentTime));
  track.play().then(() => { if (blocked) { blocked = false; speaker(); } }, (e) => { if (e.name === 'NotAllowedError' && !blocked) { blocked = true; speaker(); } });
};
document.addEventListener('visibilitychange', () => sync());
for (const n of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(n, (e) => { if (blocked && !e.target.closest?.('#sound')) sync(); }, true);
track.addEventListener('ended', () => { track.currentTime = END; sync(); });
const sound = (v) => { soundOn = v; speaker(); sync(); };
$('sound').onclick = () => (blocked ? sync() : sound(!soundOn));

// ---- the flight
const setMode = (m) => {
  mode = m; held = 0; document.body.classList.toggle('open', m === 'free'); if (m !== 'hold') stopped = false; const run = m === 'play' || m === 'seek';
  $('play').innerHTML = m === 'free' ? ICON.again : run ? ICON.pause : ICON.play; aria('play', m === 'free' ? 'Облёт сначала' : run ? 'Пауза' : 'Продолжить облёт'); sync();
};
function go(i) {
  yawT = pitT = 0; zoomT = 1; const a = STOPS[i] - .6, b = i === FIN ? DURATION : REST[i]; until = b;
  if (calm) { t = b; if (i === FIN) finish(); else setMode('hold'); return; }
  if (t > a && t < b) { setMode('play'); return; }
  seek = { from: t, to: a, x: 0, d: clamp(1 + Math.abs(a - t) / 16, 1.2, 4) }; setMode('seek');
}
const film = () => { cur = -2; $('pad').hidden = $('light').hidden = true; topic = 'club'; chips(NAMES, go); $('stops').scrollLeft = 0; };
const replay = () => cut(() => { $('end').hidden = true; document.querySelector('footer').hidden = false; film(); yaw = pit = yawT = pitT = 0; zoom = zoomT = 1; back = 0; t = calm ? REST[0] : 0; amb = 0; until = DURATION; setMode(calm ? 'hold' : 'play'); });
/** The film is over: play it again or go into the stadium. */
const finish = () => { t = DURATION; setMode('end'); $('end').hidden = false; document.querySelector('footer').hidden = true; };
$('again').onclick = () => replay(); $('watch').onclick = () => { $('end').hidden = true; document.querySelector('footer').hidden = false; enter(); };
const cut = (f) => { $('fade').classList.add('on'); setTimeout(() => { f(); $('fade').classList.remove('on'); }, calm ? 0 : 380); };
$('play').onclick = () => {
  if (mode === 'free') return replay();
  if (mode !== 'hold') { stopped = true; return setMode('hold'); }
  yawT = pitT = 0; zoomT = 1; until = DURATION; setMode('play');
};

// ---- the open stadium
function enter() {
  const p = pose(t); W.set([p[0], p[1], p[2], p[3] + yaw, clamp(p[4] + pit, -80, 80)]); W.moved = false;
  night = true; k = stateAt(t).k; show = t - FIREWORKS + held; zoom = zoomT = 1; looked = false; cur = -3;
  age = 60; places(); $('pad').hidden = $('light').hidden = false; lamp(); $('place').textContent = 'Стадион открыт'; $('sub').textContent = 'Карта: © OpenStreetMap'; $('stops').scrollLeft = 0; setMode('free');
  W.fly(-2, 30, 34, 360, -1);
}
const places = () => { const L = topic === 'club' ? SPOTS : CHANNEL_SPOTS; chips(L.map((s) => s[0]), (i) => { W.spot(L[i], night); mark(i); }); $('stops').scrollLeft = 0; for (const id of ['club', 'channel']) $(id).setAttribute('aria-pressed', id === topic); };
for (const id of ['club', 'channel']) $(id).onclick = () => { if (topic === id) return; topic = id; age = 0; places(); W.spot((id === 'club' ? SPOTS : CHANNEL_SPOTS)[0], night); mark(0); looked = true; };
const mark = (i) => [...$('stops').children].forEach((b, j) => { b.setAttribute('aria-current', j === i); if (j === i) $('stops').scrollTo({ left: b.offsetLeft - ($('stops').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); });
const lamp = () => { $('light').innerHTML = night ? ICON.sun : ICON.moon; aria('light', night ? 'Включить день' : 'Включить ночь'); };
$('light').onclick = () => { night = !night; if (night) show = 0; lamp(); };
const keys = new Set(), held3 = { up: 0, down: 0 }, joy = [0, 0];
for (const id of ['up', 'down']) { const b = $(id), set = (v) => (e) => { if (e.type !== 'pointerleave') e.preventDefault(); held3[id] = v; }; b.addEventListener('pointerdown', set(1)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, set(0)); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') held3[id] = 1; }); b.addEventListener('keyup', () => { held3[id] = 0; }); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
{
  const j = $('joy'), dot = j.firstElementChild; let id = null;
  const put = (e) => { const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left) / R - 1, y = (e.clientY - r.top) / R - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } joy[0] = x; joy[1] = -y; dot.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  j.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; j.setPointerCapture(id); put(e); }); j.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); });
  for (const n of ['pointerup', 'pointercancel']) j.addEventListener(n, () => { id = null; joy[0] = joy[1] = 0; dot.style.transform = ''; });
}
const input = () => {
  const on = (...a) => (a.some((c) => keys.has(c)) ? 1 : 0);
  if (on('ArrowLeft', 'ArrowRight')) W.look((on('ArrowRight') - on('ArrowLeft')) * 1.6, 0);
  return { fwd: clamp(joy[1] + on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), -1, 1), side: clamp(joy[0] + on('KeyD') - on('KeyA'), -1, 1), up: held3.up - held3.down + on('KeyE', 'Space') - on('KeyQ', 'KeyC'), fast: !!on('ShiftLeft', 'ShiftRight') };
};

const label = () => {
  if (mode === 'free') return; let i = LABELS.findIndex(([a], j) => t >= a - .4 && t < (LABELS[j + 1]?.[0] ?? FIREWORKS) - .4); if (t >= FIREWORKS) i = FIN; if (i === cur) return; cur = i;
  $('place').textContent = i < 0 ? '«Комо»: итоги 2026' : i === FIN ? 'С Новым годом!' : PLACES[i]; $('sub').textContent = i < 0 ? 'Стадион «Джузеппе Синигалья»' : i === FIN ? 'Карта: © участники OpenStreetMap' : `${i + 1} из ${FIN}`; mark(i);
};
const hint = () => {
  const s = blocked ? 'Коснитесь экрана, чтобы включить музыку' : mode === 'free' ? (touch ? 'Коснитесь любого места, и окажетесь там' : 'Кликните по любому месту, и окажетесь там. WASD: ходить, Q и E: ниже и выше') : 'Потяните, чтобы осмотреться';
  if ($('hint').textContent !== s) $('hint').textContent = s; $('hint').style.opacity = (blocked ? mode !== 'end' : mode === 'free' ? !W.moved && !looked : mode === 'hold' && !looked && held > .5) ? 1 : 0;
};

// ---- looking around
const cv = $('view'), P = new Map(); let gap = 0, press = null;
cv.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); dragging = true; gap = 0; press = P.size === 1 ? { x: e.clientX, y: e.clientY, at: performance.now() } : null; document.activeElement?.blur?.(); });
cv.addEventListener('pointermove', (e) => {
  const o = P.get(e.pointerId); if (!o || !T) return; const q = T.camera.fov / innerHeight * 1.15, dx = (e.clientX - o[0]) * q, dy = (e.clientY - o[1]) * q;
  if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 9) press = null;
  if (P.size === 1) { if (mode === 'free') W.look(-dx, dy); else { yawT = clamp(yawT - dx, -110, 110); pitT = clamp(pitT + dy, -30, 40); looked = true; } }
  P.set(e.pointerId, [e.clientX, e.clientY]);
  if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoomT = clamp(zoomT * gap / g, .35, 1.25); gap = g; }
});
cv.addEventListener('pointerup', (e) => { if (mode === 'free' && press && performance.now() - press.at < 450 && W.tap(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)) { looked = true; zoomT = 1; mark(-1); } press = null; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => { P.delete(e.pointerId); gap = 0; dragging = P.size > 0; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomT = clamp(zoomT * Math.exp(e.deltaY * .001), .35, 1.25); }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.altKey || e.metaKey || e.ctrlKey) return; const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (mode === 'free') { if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; keys.add(e.code); if (/^Arrow|Space/.test(e.code)) e.preventDefault(); return; }
  if (mode === 'wait' || mode === 'end') return; if (d) { e.preventDefault(); go(clamp((cur < 0 ? (d > 0 ? -1 : 0) : cur) + d, 0, FIN)); } else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('play').click(); }
});
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

// ---- size: the lettering has to stay sharp, so slow devices first lose reflections and glow, and pixels only down to FLOOR.
// Browsers cap embedded pages and low-power phones at 30 frames a second: that is not "slow".
const DPR = devicePixelRatio || 1, FLOOR = Math.min(DPR, 1.6), MAX = touch ? 2.6e6 : 3.2e6; let scale = Math.min(DPR, 2.5), slow = 0, n = 0, step = 0, undo = null, before = 0;
const size = () => { const w = innerWidth, h = innerHeight, s = Math.min(scale, Math.sqrt(MAX / (w * h))); return [Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))]; };
addEventListener('resize', () => T?.resize(...size()));
const real = () => size()[0] / innerWidth, setScale = (v) => { scale = v; T.resize(...size()); };
const STEPS = [
  () => { const o = T.world.skip; T.world.skip = 4; return () => { T.world.skip = o; }; },
  () => { T.bloom.enabled = false; return () => { T.bloom.enabled = true; }; },
  ...[.82, .82, .82].map((f) => () => { const o = scale; if (real() <= FLOOR + .01) return null; setScale(Math.max(FLOOR, real() * f)); return () => setScale(o); }),
];
const watch = (dt) => {
  slow += dt; if (++n < 40) return; const a = slow / n; n = slow = 0;
  if (undo) { if (a > before * .93) { undo(); if (step > 2) step = STEPS.length; } undo = null; return; } // it did not help: the picture was not the reason, put it back
  if (a > .042 && step < STEPS.length) { before = a; undo = STEPS[step++](); }
};

let last = 0;
const frame = (now) => {
  requestAnimationFrame(frame); const gone = (now - last) / 1000 || 0, dt = Math.min(.1, gone); last = now; if (gone < .5) watch(gone); if (mode !== 'wait') amb += dt;
  if (mode === 'play') {
    if (filmSound() && !track.paused && !track.seeking && track.readyState > 2) { t += Math.min(.5, gone); const e = track.currentTime - t; t += Math.abs(e) > .6 ? e : e * (1 - Math.exp(-gone * 4)); } else t += Math.min(.25, gone);
    if (t >= until) { t = until; if (until === DURATION) finish(); else setMode('hold'); }
  }
  else if (mode === 'seek') { seek.x = Math.min(1, seek.x + dt / seek.d); t = seek.from + (seek.to - seek.from) * ease(seek.x); if (seek.x >= 1) setMode('play'); }
  else if (mode === 'free') { age += dt; W.step(dt, input()); k += clamp((night ? 1 : .04) - k, -dt / 2.5, dt / 2.5); if (night && k > .6) show += dt; else if (!night && k < .6) show = 0; else if (show) show += dt; }
  else held += dt;
  if (mode === 'play' && !dragging) { const f = Math.exp(-dt * .9); yawT *= f; pitT *= f; zoomT = 1 + (zoomT - 1) * f; }
  const f = 1 - Math.exp(-dt * 9); yaw += (yawT - yaw) * f; pit += (pitT - pit) * f; zoom += (zoomT - zoom) * f;
  back = clamp(back + (mode === 'hold' && t > (WIDE[cur] ?? 1e9) ? dt / 2.4 : -dt / 1.2), 0, 1); if (calm) back = cur in WIDE ? 1 : 0;
  draw(); label(); hint();
};
const OPEN = { t: DURATION, free: true, b: [20, 60, 60, 60, 60, 60, 0], c: [0, 0, 0, 0] }; // every recap in its place
const draw = () => {
  if (mode === 'free') {
    const a = W.y - W.floor(W.x, W.z); T.setPose([W.x, W.y, W.z, W.yaw, W.pitch, W.fov() * zoom], 0, 0, a < 30 ? .35 : 1);
    T.update({ ...OPEN, time: amb, k, flood: k > .3 ? 1 : 0, b: [...(topic === 'club' ? [age, age, 60, age, age, age] : [60, 60, 60, 60, 60, 60]), show], c: topic === 'club' ? [0, 0, 0, 0] : [age + 1.2, age, age, age], planeT: night ? -1 : (amb % 38) / 11, north: W.z < -470, lakeside: W.z < -319 }); T.render(); return;
  }
  const q = ease(back), row = ROW(), p = pose(t).map((v, i) => v + (row[i] - v) * q), s = stateAt(t); p[5] *= zoom; s.time = amb; if (mode === 'end') s.b[6] += held; plate(); T.setPose(p, yaw, pit); T.update(s); T.render();
};
// the plinth of "2026" carries the channel's address: a real link lies exactly over it while it is in view
const corner = new THREE.Vector3(), plate = () => {
  const l = $('link'), on = t < 4.4 && (mode === 'play' || mode === 'hold' || mode === 'seek'); if (l.hidden === on) l.hidden = !on; if (!on) return;
  const [w, h] = T.world.gate.userData.plate, X = [], Y0 = []; for (const x of [-1, 1]) for (const y of [0, h * .92]) { corner.set(x * w / 2, y - 1.6, -342).project(T.camera); X.push((corner.x + 1) / 2 * innerWidth); Y0.push((1 - corner.y) / 2 * innerHeight); }
  const a = Math.max(0, Math.min(...X)), b = Math.min(innerWidth, Math.max(...X)), c = Math.min(...Y0), d = Math.max(...Y0); l.style.transform = `translate(${a}px,${c}px)`; l.style.width = `${b - a}px`; l.style.height = `${Math.max(44, d - c)}px`;
};
const flat = () => { document.body.className = 'flat'; };
const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

(async () => {
  try {
    speaker(); await paint(); const [w, h] = size();
    T = await createTour(cv, { width: w, height: h, samples: touch ? 2 : 4, shadow: touch ? 2048 : 4096, refl: touch ? 320 : 640, woods: touch ? 5000 : 9500, glow: touch ? .5 : 1 });
    $('stage-name').textContent = 'Включаем свет'; await paint();
    // compile and upload everything up front, or the first visit to each stand stutters
    for (const q of [0, 13, 40, 70, 77, 85, 92, 104]) { t = q; draw(); await paint(); }
    t = 0; draw(); T.update({ ...OPEN, k: 0, flood: 0, time: 0, planeT: -1 }); W = createWalk(T, calm); film(); draw(); T.world.skip = touch ? 2 : 1;
    $('stage-name').textContent = 'Загружаем музыку'; await Promise.race([loaded, new Promise((r) => setTimeout(r, 8000))]); loaded.then(() => sync());
    document.querySelector('header').hidden = document.querySelector('footer').hidden = false; $('load').classList.add('off'); setTimeout(() => { $('load').hidden = true; }, 800);
    soundOn = true; speaker(); t = calm ? REST[0] : 0; setMode(calm ? 'hold' : 'play');
    cv.addEventListener('webglcontextlost', flat); window.tour = { go, enter, W, T, at: () => ({ t: +t.toFixed(2), mode, cur, topic, step, scale: +real().toFixed(2), soundOn, k: +k.toFixed(2), show: +show.toFixed(1), pos: [W.x, W.y, W.z, W.yaw, W.pitch].map((v) => +v.toFixed(1)), floor: +W.floor(W.x, W.z).toFixed(2) }), set: (v) => { t = v; } };
    requestAnimationFrame((x) => { last = x; frame(x); });
  } catch (e) { console.error(e); flat(); }
})();
