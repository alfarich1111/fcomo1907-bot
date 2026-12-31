// node render.mjs <folder> <part> <parts> [fps] [first frame] — writes every <parts>-th block of film frames; frames already on disk are skipped, so a stopped run can go on
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'); const [out, part, parts, fps = 30, first = 0] = process.argv.slice(2), N = Math.round(107.5 * fps) - first, a = +first + Math.floor(N * part / parts), z = +first + Math.floor(N * (+part + 1) / parts); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.goto('file://' + path.resolve('dist/video.html')); await p.evaluate(() => window.init(1080, 1350));
for (let i = a; i < z; i++) { const f = path.join(out, `f${String(i).padStart(5, '0')}.jpg`); if (fs.existsSync(f)) continue; const d = await p.evaluate((t) => window.frame(t, .95, true), i / fps); fs.writeFileSync(f + '.part', Buffer.from(d, 'base64')); fs.renameSync(f + '.part', f); }
await b.close(); console.log('part', part, 'done');
