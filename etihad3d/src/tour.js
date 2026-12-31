// Yaw: 0 = Colin Bell Stand (west, the city centre behind it), 90 = Pep Guardiola Stand (north), 180 = East Stand, 270 = South Stand.
// "2026" stands on the pitch of the Academy Stadium, "2027" rises over the city.
export const GATE = [-296, 458];
// Camera timeline.
//   t     x     y     z    yaw  pitch fov
export const KEYS = [
  [0.0, -340, 36, 690, 13.4, 2.2, 44], [2.8, -326, 33, 640, 13, 2.2, 44], [4.6, -214, 62, 446, 21, -7, 48], [6.2, -128, 100, 270, 27, -13, 50], [7.6, -56, 98, 92, 50, -16, 50],
  [8.8, -26, 48, 14, 82, 2, 47],
  // the club: board on the roof, South Stand, Colin Bell Stand, wins, trophies, scorers
  [9.9, 4, 39.6, 0, 90, 11.4, 45],
  [15.0, 9, 39.6, 0, 90, 11.8, 45],
  [17.4, 34, 34, 6, 262, -8, 47],
  [19.0, 24, 29, 2, 270, -8, 46],
  [21.2, 16, 25.5, 0, 270, -3.4, 46],
  [24.6, 12, 24.8, 0, 270, -3.2, 46],
  [26.8, 0, 32, 16, 348, 8, 47],
  [27.8, 0, 35.8, 29, 360, 15, 47],
  [32.4, 0, 35.8, 24, 360, 16.4, 47],
  [34.8, -42.5, 18, -9, 356, -6, 46],
  [35.8, -42.5, 17.5, -5, 360, -6, 46],
  [43.4, 42.5, 17.5, -5, 360, -6, 46],
  [45.7, 11, 6.4, 7, 536, -3, 46],
  [47.8, 10, 6, 8, 540, -3, 46],
  [48.8, 0.6, 6, 8, 540, -3, 46],
  [50.6, -0.6, 6, 8, 540, -3, 46],
  [51.6, -10, 6, 8, 540, -3, 46],
  [53.2, -10.6, 6, 7, 540, -3, 46],
  [55.6, 20, 13.6, 1, 622, -4, 47],
  [56.6, 18.5, 12.6, 0, 630, -4.0, 46],
  [61.4, 16, 12.0, 0, 630, -3.2, 46],
  // the channel: board on the South Stand roof, months on the pitch, posts on the East Stand, subscribers on the Pep Guardiola Stand
  [64.4, -3, 39.6, 0, 630, 11.4, 45],
  [69.7, -7, 39.6, 0, 630, 11.8, 45],
  [72.1, -31, 25, -3, 810, -7.5, 46],
  [78.6, -31, 25, 3, 810, -7.5, 46],
  [81.0, 42.5, 21, 2, 900, -9.5, 46],
  [87.3, -42.5, 21, 2, 900, -9.5, 46],
  [89.0, -16, 25.5, 0, 810, -3.6, 46],
  [93.7, -11, 24.8, 0, 810, -3.4, 46],
  // out over the East Stand, looking back at the city
  [96.3, 2, 78, 60, 731, -43, 50], [98.2, 16, 130, 170, 722, -26, 50], [100.3, 26, 176, 292, 719, -10.6, 50], [108.5, 30, 190, 335, 718.4, -9.6, 50],
];
export const DURATION = 107.5;
// start of every board's animation; the song (113 bpm) enters in full at 9.0, turns at 34.5 and 94, and drops at 100.3, when "2027" is complete
export const STARTS = [9.0, 18.6, 27.2, 34.6, 44.8, 55.4, 93.9];
export const CH = [61.6, 71.5, 79.9, 88.3];
export const LABELS = [[9.2, 15.8], [18.0, 25.4], [27.0, 33.4], [35.0, 44.0], [46.0, 53.4], [55.8, 61.6], [63.9, 69.9], [72.0, 78.9], [81.2, 87.3], [88.8, 93.7]];
// where the camera rests on the interactive page
export const REST_T = [13, 24, 31.5, 39.6, 49.7, 60.5, 69.5, 78.2, 86.9, 93.2, 105.5];

const cols = [1, 2, 3, 4, 5, 6].map((c) => {
  const n = KEYS.length, x = KEYS.map((k) => k[0]), y = KEYS.map((k) => k[c]), d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const a = 2 * (x[i + 1] - x[i]) + (x[i] - x[i - 1]), b = (x[i + 1] - x[i]) + 2 * (x[i] - x[i - 1]); m[i] = (a + b) / (a / d[i - 1] + b / d[i]); } }
  return (t) => { t = Math.min(x[n - 1], Math.max(x[0], t)); let i = 0; while (i < n - 2 && t > x[i + 1]) i++; const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s; return y[i] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + y[i + 1] * (3 * s2 - 2 * s3) + h * m[i + 1] * (s3 - s2); };
});
export const pose = (t) => cols.map((f) => f(t)); // x y z yaw pitch fov
const curve = (Q) => (t) => { let i = 0; while (i < Q.length - 2 && t > Q[i + 1][0]) i++; const [a, b] = Q[i], [c, d] = Q[i + 1], s = Math.min(1, Math.max(0, (t - a) / (c - a))); return b + (d - b) * s; };
export const nightAt = curve([[0, 0], [9, .05], [18, .20], [28, .40], [36, .50], [46, .60], [56, .72], [66, .98], [77, 1]]);
export const floodAt = curve([[0, 0], [18.9, 0], [19.0, .6], [19.1, .25], [19.25, 1], [90, 1]]);
export const stateAt = (t) => ({ t, time: t, k: nightAt(t), flood: floodAt(t), b: STARTS.map((s) => Math.max(0, t - s)), c: CH.map((s) => Math.max(0, t - s)), planeT: (t - .2) / 7.4 });
