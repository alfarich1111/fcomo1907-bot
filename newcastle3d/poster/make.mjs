// node poster/make.mjs <pictures folder> <out folder> — two statistics posters, 2160×2700: the club's year and the channel's year.
// The stripes of the shirt are the charts: 51 matches, the scorers' goals, twelve months of views.
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const { chromium } = createRequire(import.meta.url)('playwright'), [pics, out] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname);
const { YEAR: Y, CHANNEL: C } = await import(pathToFileURL(path.join(here, '../src/content.js'))); const A = JSON.parse(fs.readFileSync(path.join(here, '../src/assets.json'))), M = JSON.parse(fs.readFileSync(path.join(here, 'matches.json')));
const img = (f) => `data:image/png;base64,${fs.readFileSync(path.join(pics, f)).toString('base64')}`, num = (v) => String(v).replace(/\B(?=(\d{3})+$)/g, '\u2009'), dec = (v) => String(v).replace('.', ',');
const css = `${A.fonts.map((f) => `@font-face{font-family:S;font-weight:${f.weight};src:url(data:font/woff2;base64,${f.src});unicode-range:${f.range}}`).join('')}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;position:relative;overflow:hidden;font:600 34px/1 S;color:#fff;background:#000;font-variant-numeric:lining-nums}
.a{position:absolute}h1{font:900 134px/.86 S;letter-spacing:-.5px}h2{font:600 62px/1 S;color:#5cc6f2}b{font-weight:900}.c{text-align:center}.n{white-space:nowrap}`;
const at = (x, y, w, h, s = '', t = '', k = '') => `<div class="a ${k}" style="left:${x}px;top:${y}px;${w === null ? '' : `width:${w}px;`}${h === null ? '' : `height:${h}px;`}${s}">${t}</div>`;

const big = (v, t, z, c = '', k = 34) => `<span class="n" style="color:${c};font-size:${k}px"><b style="font-size:${z}px;margin-right:.08em">${v}</b>${t}</span>`;
const foot = (l, r) => at(56, 1296, 968, 40, 'display:flex;justify-content:space-between;align-items:baseline;font-size:36px', `<span style="color:#5cc6f2">${l}</span><span style="color:#aab1b9;font-size:30px">${r}</span>`);

function club() {
  const P = 1080 / M.length, W = 15, U = 22, Z = 540, res = ([, , a, b]) => (a > b ? ['#fff', '#8d9298'] : a === b ? ['#5cc6f2', '#2f7597'] : ['#6b727b', '#3d4249']); let h = '';
  h += `<img class="a" src="${img('crest.png')}" style="left:42px;top:34px;width:196px">` + at(262, 46, null, null, '', '<h1 class="n">Newcastle United</h1><h2 style="margin-top:12px">2026-yil yakunlari</h2>');
  // the colours of the chart, in numbers
  h += at(56, 262, 968, 90, 'display:flex;justify-content:space-between;align-items:baseline', [[Y.all.played, 'o‘yin', '#fff'], [Y.all.won, 'g‘alaba', '#fff'], [Y.all.drawn, 'durang', '#5cc6f2'], [Y.all.lost, 'mag‘lubiyat', '#a2a9b1']].map(([v, t, c]) => big(v, t, 104, c, 38)).join(''));
  // 51 matches: goals scored go up, goals conceded go down
  M.forEach((m, i) => { const x = i * P + (P - W) / 2, [c, d] = res(m); h += at(x, Z - Math.max(m[2] * U, 3), W, Math.max(m[2] * U, 3), `background:${c}`) + at(x, Z + 5, W, Math.max(m[3] * U, 3), `background:${d}`); });
  const X = (d) => (M.findIndex((m) => m[0] === d) + .5) * P, T = (d) => Z - M.find((q) => q[0] === d)[2] * U; h += at(X('2026-02-18') - 120, T('2026-02-18') - 37, 240, null, 'font-size:32px', 'Qarabag 6:1', 'c n') + at(824, T('2026-12-19') - 37, 240, null, 'font-size:32px;text-align:right', 'Brentford 4:1', 'n');
  h += at(478, 400, null, null, '', big(Y.all.gf, 'gol urdik', 56, '', 36)) + at(478, 640, null, null, '', big(Y.all.ga, 'gol o‘tkazdik', 56, '', 36));
  const N = ['Yan', 'Fev', 'Mart', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']; for (let k = 0; k < 12; k++) { const L = M.map((m, i) => [+m[0].slice(5, 7) - 1, i]).filter(([q]) => q === k); if (L.length) h += at(L[0][1] * P, 706, L.length * P, null, 'font-size:31px;color:#c3cad2', N[k], 'c'); }
  // white half: the scorers stand on their goals
  const F = 1236, V = 12.4, B = 206, G = 48; h += at(0, 766, 1080, F - 766, 'background:#fff');
  h += at(318, 782, null, null, 'color:#000', `<b style="font-size:88px;display:block">${Y.season.place}</b><span style="font-size:35px" class="n">Premier League, ${Y.season.points}</span>`) + at(716, 782, null, null, 'color:#000', '<b style="font-size:88px;display:block">1/8 final</b><span style="font-size:35px" class="n">Chempionlar ligasi</span>');
  Y.scorers.forEach((s, i) => { const x = 56 + i * (B + G), t = s.goals * V, y = F - t; h += `<div class="a" style="left:${x - 14}px;top:${y - 197}px;width:234px;height:197px;overflow:hidden"><img src="${img(`${s.card}_premierleague25.png`)}" style="width:234px;display:block"></div>` + at(x, y, B, t, `background:${i ? '#000' : '#5cc6f2'}`) + at(x, y + (i ? 0 : 14), B, i ? t : null, `display:flex;align-items:center;justify-content:center;color:${i ? '#fff' : '#000'}`, `<span>${big(s.goals, 'gol', i ? 62 : 112, '', i ? 34 : 44)}</span>`) + at(x - 24, F + 12, B + 48, null, 'font-size:35px', s.name, 'c n'); });
  return h + foot(C.link, 'Har bir chiziq: bitta rasmiy o‘yin');
}

function channel() {
  const K = C.months, P = 90, W = 62, T = 212, F = 800, max = Math.max(...K.map((m) => m[1])), U = 398 / max, r = (n) => num(C.rows.find((q) => q[0] === n)[1]), d = (n) => C.rows.find((q) => q[0] === n)[2], g = '#b4bbc3';
  let h = `<img class="a" src="${img('crest.png')}" style="left:44px;top:18px;width:174px">` + at(262, 26, null, null, '', '<h1 class="n" style="font-size:112px">Newcastle <span style="font-weight:600;font-size:88px;position:relative;top:-8px">|</span> UZ</h1>') + at(262, 136, 762, null, 'display:flex;justify-content:space-between;align-items:baseline;font-size:46px', `<span>Kanalning 2026-yili</span><span style="color:#5cc6f2">${C.link}</span>`, 'n');
  // twelve months: the stripes are views, the numbers under the months are posts
  h += at(0, T, 1080, F - T, 'background:#fff');
  K.forEach(([m, v, n], i) => { const x = i * P + (P - W) / 2, t = v * U, top = v === max; h += at(x, F - t, W, t, `background:${top ? '#5cc6f2' : '#000'}`) + at(x - 20, F - t - 40, W + 40, null, 'font-size:37px;color:#000', dec(v), 'c n') + at(i * P, F + 10, P, null, `font-size:36px;color:${top ? '#5cc6f2' : '#fff'}`, m, 'c') + at(i * P, F + 48, P, null, `font-size:34px;color:${g}`, n, 'c'); });
  h += at(312, 232, null, null, 'color:#000', `<b style="font-size:206px;line-height:.78;margin-left:-4px;display:block" class="n">${r('Ko‘rishlar')}</b><span style="font-size:42px;display:block;margin-top:7px" class="n">ko‘rish, ${d('Ko‘rishlar')}</span>`);
  h += at(312, 457, 712, null, 'color:#000;display:flex;justify-content:space-between', [['Postlar', 'post'], ['Reaksiyalar', 'reaksiya']].map(([k, t]) => big(r(k), `${t}, ${d(k)}`, 62, '#000', 33)).join(''));
  h += at(56, 888, 968, null, `font-size:32px;color:${g}`, 'Ustunlarda ming ko‘rish, oylar ostida postlar soni', 'n');
  // the rest of the year in five numbers
  const Q = [[r('Bitta postga ko‘rish'), 'o‘rtacha ko‘rish'], [r('300+ ko‘rilgan postlar'), '300+ ko‘rilgan post'], [r('Fotoli postlar'), 'fotoli post'], [r('Videolar'), 'video'], [C.subs, 'obunachi']];
  h += at(56, 938, 968, null, 'display:flex;justify-content:space-between', Q.map(([v, t]) => `<div class="n"><b style="font-size:88px;display:block;line-height:.9">${v}</b><span style="font-size:35px">${t}</span></div>`).join(''));
  // records: the three most viewed posts, and three more numbers
  const L = [['4 970', 'Chelsea o‘yini tarkibi, 14-mart'], ['4 870', 'Gregor Kobel mish-mishi, 5-aprel'], ['4 720', 'Mile Svilar mish-mishi, 9-aprel']], R = [['41', 'reaksiya, kanal tug‘ilgan kunida'], ['37', 'post bir kunda, West Ham 3:1'], ['4 576', 'post, kanal ochilganidan beri']];
  [['Eng ko‘p ko‘rilgan postlar', L], ['Yana uch raqam', R]].forEach(([t, q], k) => { h += at(k ? 566 : 56, 1086, null, null, 'font-size:38px;color:#5cc6f2', t, 'n'); q.forEach(([v, t], i) => { h += at(k ? 566 : 56, 1129 + i * 50, null, null, 'display:flex;align-items:baseline', `<b class="n" style="font-size:50px;width:116px">${v.replace(' ', '\u2009')}</b><span class="n" style="font-size:33px">${t}</span>`); }); });
  return h + foot('Biz bilan bo‘lganingiz uchun rahmat, azizlar!', '31-dekabr holatiga ko‘ra');
}
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 }); fs.mkdirSync(out, { recursive: true });
for (const [n, f] of [['newcastle-klub-2026', club], ['newcastle-kanal-2026', channel]]) { const h = f(); if (!h) continue; await p.setContent(`<!doctype html><html lang="uz"><meta charset="utf-8"><style>${css}</style><body>${h}</body></html>`); await p.evaluate(() => Promise.all([document.fonts.load('600 40px S'), document.fonts.load('900 40px S'), ...[...document.images].map((i) => i.decode())])); await p.screenshot({ path: path.join(out, n + '.png') }); }
await b.close();
