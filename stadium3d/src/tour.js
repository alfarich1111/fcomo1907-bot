// Camera timeline. Yaw: 0 = north (lake), 90 = east (Curva Monumento), 180 = south (main stand), 270 = west (Curva Ovest).
//            t     x     y     z    yaw  pitch fov
export const KEYS = [
  [0.0,   36, 9, -548, 189, 4.0, 44],
  [3.0,   14, 15, -492, 185, 5.0, 44],
  [5.2,  -14, 84, -335, 176, -13, 48],
  [7.0,  -44, 48, -112, 148, -14, 50],
  [8.8,   30, 17.5, -8, 96, 6.0, 45],
  [9.8,   51, 17, 0, 90, 9.4, 45],
  [15.0,  56.5, 17.4, 0, 90, 9.6, 45],
  [17.4,  34, 24, 6, 262, -4.0, 47],
  [19.0,  24, 25, 2, 270, -6.0, 46],
  [21.2,  1, 21, 0, 270, -3.0, 45],
  [24.6,  -5, 20, 0, 270, -2.2, 45],
  [26.8,  -3, 10, -14, 190, 12.0, 47],
  [27.8,  1, 9, -16, 180, 13.6, 47],
  [32.4,  1, 9, -11.5, 180, 14.4, 47],
  [34.8,  -44, 13.5, -10, 356, -5.0, 46],
  [35.8,  -44, 13.0, -6, 360, -5.0, 46],
  [43.4,  42, 13.0, -6, 360, -5.0, 46],
  [45.7,  36, 14.5, 1, 417, 1.4, 46],
  [47.6,  35, 14.5, 1, 420, 1.8, 46],
  [48.7,  33, 14.5, 1, 450.5, 6.4, 46],
  [50.3,  33, 14.5, 1, 452.5, 6.4, 46],
  [51.4,  35, 14.5, 1, 483.5, 1.8, 46],
  [53.2,  36, 14.5, 1, 486, 1.4, 46],
  [55.6,  41, 13, 1, 622, -4.0, 47],
  [56.6,  39.5, 12, 0, 630, -4.2, 45],
  [61.4,  37, 11.4, 0, 630, -3.4, 45],
  // the channel: big screen, months on the pitch, posts on the Distinti, subscribers on Curva Ovest
  [64.4,  53, 17, 0, 810, 9.4, 45],
  [69.7,  56.5, 17.4, 0, 810, 9.6, 45],
  [72.1, -23, 25, -9.5, 810, -7.5, 46],
  [78.6, -23, 25, 9.8, 810, -7.5, 46],
  [81.0, -44, 15, 14, 720, -5.5, 46],
  [87.3,  31, 15, 14, 720, -5.5, 46],
  [89.0,  4, 20.6, 0, 630, -2.8, 45],
  [93.7, -4, 20, 0, 630, -2.2, 45],
  [97.1,  44, 74, 150, 712, -14, 50],
  [99.5,  22, 104, 270, 720, -5.5, 50],
  [108.5, 14, 116, 300, 720, -5.0, 50],
];
export const DURATION = 107.5;
// start of every board's animation
export const STARTS = [9.0, 18.6, 27.2, 34.6, 44.8, 55.4, 93.9];
export const CH = [61.6, 71.5, 79.9, 88.3]; // the same for the four stops of the channel; 71.5 and 89.0 are beats of the song
export const ENDS = [17.0, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9];
export const LABELS = [[9.2, 15.8], [18.0, 25.4], [27.0, 33.4], [35.0, 44.0], [46.0, 53.4], [55.8, 61.6], [63.9, 69.9], [72.0, 78.9], [81.2, 87.3], [88.8, 93.7]];
// poses used by the interactive page: index into KEYS (camera rests here)
export const REST_T = [13, 24, 31.5, 39.6, 49.4, 60.5, 69.5, 78.2, 86.9, 93.2, 105.5];

const cols = [1, 2, 3, 4, 5, 6].map((c) => {
  const n = KEYS.length, x = KEYS.map((k) => k[0]), y = KEYS.map((k) => k[c]), d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const a = 2 * (x[i + 1] - x[i]) + (x[i] - x[i - 1]), b = (x[i + 1] - x[i]) + 2 * (x[i] - x[i - 1]); m[i] = (a + b) / (a / d[i - 1] + b / d[i]); } }
  return (t) => { t = Math.min(x[n - 1], Math.max(x[0], t)); let i = 0; while (i < n - 2 && t > x[i + 1]) i++; const h = x[i + 1] - x[i], s = (t - x[i]) / h, s2 = s * s, s3 = s2 * s; return y[i] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + y[i + 1] * (3 * s2 - 2 * s3) + h * m[i + 1] * (s3 - s2); };
});
export const pose = (t) => cols.map((f) => f(t)); // x y z yaw pitch fov
const curve = (P) => (t) => { let i = 0; while (i < P.length - 2 && t > P[i + 1][0]) i++; const [a, b] = P[i], [c, d] = P[i + 1], s = Math.min(1, Math.max(0, (t - a) / (c - a))); return b + (d - b) * s; };
export const nightAt = curve([[0, 0], [9, .05], [18, .20], [28, .40], [36, .50], [46, .60], [56, .72], [66, .98], [77, 1]]);
export const floodAt = curve([[0, 0], [18.9, 0], [19.0, .6], [19.1, .25], [19.25, 1], [90, 1]]);
export function stateAt(t) { return { t, time: t, k: nightAt(t), flood: floodAt(t), b: STARTS.map((s, i) => (t < ENDS[i] ? Math.max(0, t - s) : 0)), c: CH.map((s) => Math.max(0, t - s)), planeT: (t - .3) / 9.5 }; }
