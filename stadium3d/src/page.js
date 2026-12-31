import { createTour } from './scene.js';
import { pose, stateAt, STARTS, REST_T, LABELS, DURATION } from './tour.js';
import { YEAR as Y, PLACES } from './content.js';

const $ = (id) => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (x) => x * x * (3 - 2 * x);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const NAMES = [...PLACES, '2027'];
// Distinti: pan along all six banners first, then stand back far enough to see the whole row
const REST = REST_T.map((v, i) => (i === 3 ? 43.2 : v)), ROW = () => [-1, 16, 40, 360, -5, clamp(Math.atan(.6 / Math.max(.8, innerWidth / innerHeight)) * 114.6, 42, 74)]; let back = calm ? 1 : 0;
const ICON = { play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM15.5 8.2a5 5 0 0 1 0 7.6l1.3 1.6a7 7 0 0 0 0-10.8z"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM15.6 9.7l1.3-1.3 2.1 2.2 2.1-2.2 1.3 1.3-2.2 2.1 2.2 2.1-1.3 1.3-2.1-2.2-2.1 2.2-1.3-1.3 2.2-2.1z"/></svg>' };

// the same recap as text: for screen readers, and for browsers without WebGL
const A = Y.all, L = Y.league;
const RECAP = [
  `${A.played} матчей во всех турнирах: ${A.won} побед, ${A.drawn} ничьих, ${A.lost} поражений. Забито ${A.gf}, пропущено ${A.ga}.`,
  `${L.points} очков в Серии А за год. Больше только у «Интера»: ${L.inter}.`,
  `${Y.season.place} в Серии А 2025/26. Лига чемпионов впервые в истории клуба. ${Y.season.when}.`,
  `${Y.uclLine}. ${Y.ucl.map((m) => `${m.name} ${m.score} (${m.where})`).join(', ')}.`,
  `Лучшая оборона Серии А в 2026 году: ${L.ga} пропущенный мяч в ${L.played} матчах, ${L.cs} матчей на ноль, ${L.avg} гола за матч.`,
  `Бомбардиры года: ${Y.scorers.map((s) => `${s.name} ${s.goals}`).join(', ')}.`,
  'С Новым годом, комаски!'];
RECAP.forEach((t, i) => { const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = NAMES[i]; p.textContent = t; $('text').append(h, p); });

NAMES.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.id = `stop-${i + 1}`; b.textContent = n; b.onclick = () => go(i); $('stops').append(b); });
$('sound').innerHTML = ICON.off; $('play').innerHTML = ICON.pause;

let T, t = 0, amb = 0, held = 0, mode = calm ? 'hold' : 'play', until = DURATION, seek = null, cur = -2, soundOn = false, looked = false;
let yaw = 0, pit = 0, zoom = 1, yawT = 0, pitT = 0, zoomT = 1, dragging = false;
const track = $('track');

const setMode = (m) => { mode = m; held = 0; const run = m !== 'hold'; $('play').innerHTML = run ? ICON.pause : ICON.play; $('play').setAttribute('aria-label', run ? 'Пауза' : t >= DURATION - .1 ? 'Облёт сначала' : 'Продолжить облёт'); sync(); };
const sync = () => { if (!soundOn || mode !== 'play') { track.pause(); return; } if (Math.abs(track.currentTime - t) > .25) track.currentTime = t; track.play().catch(() => {}); };
function go(i) {
  yawT = pitT = 0; zoomT = 1; const a = STARTS[i] - .6, b = REST[i]; until = b;
  if (calm) { t = b; setMode('hold'); return; }
  if (t > a && t < b) { setMode('play'); return; }
  seek = { from: t, to: a, x: 0, d: clamp(1 + Math.abs(a - t) / 16, 1.2, 4) }; setMode('seek');
}
$('play').onclick = () => { if (mode !== 'hold') return setMode('hold'); yawT = pitT = 0; zoomT = 1; until = DURATION; if (t >= DURATION - 2.2) go0(); else setMode('play'); };
const go0 = () => { seek = { from: t, to: 0, x: 0, d: 3.2 }; until = DURATION; setMode('seek'); };
$('sound').onclick = () => { soundOn = !soundOn; $('sound').innerHTML = soundOn ? ICON.on : ICON.off; $('sound').setAttribute('aria-pressed', soundOn); $('sound').setAttribute('aria-label', soundOn ? 'Выключить звук' : 'Включить звук'); sync(); };

const label = () => {
  let i = LABELS.findIndex(([a], j) => t >= a - .4 && t < (LABELS[j + 1]?.[0] ?? STARTS[6]) - .4); if (t >= STARTS[6]) i = 6; if (i === cur) return; cur = i;
  $('place').textContent = i < 0 ? '«Комо»: итоги 2026' : i === 6 ? 'С Новым годом!' : PLACES[i]; $('sub').textContent = i < 0 ? 'Стадион «Джузеппе Синигалья»' : i === 6 ? 'Карта: © участники OpenStreetMap' : `${i + 1} из 6`;
  [...$('stops').children].forEach((b, j) => { b.setAttribute('aria-current', j === i); if (j === i) $('stops').scrollTo({ left: b.offsetLeft - ($('stops').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); });
};

// ---- looking around
const cv = $('view'), P = new Map(); let gap = 0;
cv.addEventListener('pointerdown', (e) => { P.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); dragging = true; gap = 0; });
cv.addEventListener('pointermove', (e) => {
  const o = P.get(e.pointerId); if (!o) return; const k = T.camera.fov / innerHeight * 1.15;
  if (P.size === 1) { yawT = clamp(yawT - (e.clientX - o[0]) * k, -110, 110); pitT = clamp(pitT + (e.clientY - o[1]) * k, -30, 40); looked = true; }
  P.set(e.pointerId, [e.clientX, e.clientY]);
  if (P.size === 2) { const [a, b] = [...P.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoomT = clamp(zoomT * gap / g, .45, 1.25); gap = g; }
});
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => { P.delete(e.pointerId); gap = 0; dragging = P.size > 0; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomT = clamp(zoomT * Math.exp(e.deltaY * .001), .45, 1.25); }, { passive: false });
addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && !e.altKey && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(clamp((cur < 0 ? (d > 0 ? -1 : 0) : cur) + d, 0, 6)); } else if (e.key === ' ' && e.target === document.body) { e.preventDefault(); $('play').click(); } });

// ---- size: start sharp, step down while frames are slow
let scale = Math.min(devicePixelRatio || 1, 2), slow = 0, n = 0;
const size = () => { const w = innerWidth, h = innerHeight, s = Math.min(scale, Math.sqrt(2.4e6 / (w * h))); return [Math.max(2, Math.round(w * s)), Math.max(2, Math.round(h * s))]; };
addEventListener('resize', () => T?.resize(...size()));
const watch = (dt) => { slow += dt; if (++n < 30) return; const a = slow / n; n = slow = 0; if (a > .034 && scale > .55) { scale = Math.max(.5, Math.min(scale, Math.sqrt(2.4e6 / (innerWidth * innerHeight))) * .78); T.resize(...size()); } };

let last = 0;
const frame = (now) => {
  requestAnimationFrame(frame); const real = (now - last) / 1000 || 0, dt = Math.min(.1, real); last = now; if (real < .5) watch(real); amb += dt;
  if (mode === 'play') { t += dt; if (soundOn && !track.paused && Math.abs(track.currentTime - t) > .3) track.currentTime = t; if (t >= until) { t = until; setMode('hold'); } }
  else if (mode === 'seek') { seek.x = Math.min(1, seek.x + dt / seek.d); t = seek.from + (seek.to - seek.from) * ease(seek.x); if (seek.x >= 1) { if (seek.to === 0) amb = 0; setMode('play'); } }
  else held += dt;
  if (mode === 'play' && !dragging) { const f = Math.exp(-dt * .9); yawT *= f; pitT *= f; zoomT = 1 + (zoomT - 1) * f; }
  const f = 1 - Math.exp(-dt * 9); yaw += (yawT - yaw) * f; pit += (pitT - pit) * f; zoom += (zoomT - zoom) * f;
  back = clamp(back + (mode === 'hold' && cur === 3 && t > 38 ? dt / 2.4 : -dt / 1.2), 0, 1); if (calm) back = Math.round(cur === 3 ? 1 : 0);
  draw(); label(); $('hint').style.opacity = mode === 'hold' && !looked && held > .5 ? 1 : 0;
};
const draw = () => { const q = ease(back), row = ROW(), p = pose(t).map((v, i) => v + (row[i] - v) * q), s = stateAt(t); p[5] *= zoom; s.time = amb; if (mode === 'hold' && t >= STARTS[6]) s.b[6] += held; T.setPose(p, yaw, pit); T.update(s); T.render(); };
const flat = () => { document.body.className = 'flat'; };
const paint = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

(async () => {
  try {
    await paint(); const [w, h] = size();
    T = await createTour(cv, { width: w, height: h, samples: touch ? 2 : 4, shadow: touch ? 2048 : 4096, refl: touch ? 384 : 640, woods: touch ? 5000 : 9500 });
    $('stage-name').textContent = 'Включаем свет'; await paint();
    // compile and upload everything up front, or the first visit to each stand stutters
    for (const q of [0, 13, 40, 72]) { t = q; draw(); await paint(); }
    t = calm ? REST[0] : 0; amb = 0; draw(); document.querySelector('header').hidden = document.querySelector('footer').hidden = false; $('load').classList.add('off'); setTimeout(() => { $('load').hidden = true; }, 800); label(); setMode(mode);
    cv.addEventListener('webglcontextlost', flat); window.tour = { go, at: () => ({ t, mode, cur, scale, soundOn }), T };
    requestAnimationFrame((x) => { last = x; frame(x); });
  } catch (e) { console.error(e); flat(); }
})();
