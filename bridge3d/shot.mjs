// node shot.mjs <out folder> <w> <h> t1 t2 ... — still frames of the film (add "@x,y,z,yaw,pitch,fov" to override the camera)
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(import.meta.url)('playwright'); const [out, w, h, ...ts] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text()) && console.log(m.text().slice(0, 900))); p.on('pageerror', (e) => console.log('ERR', e.stack.slice(0, 900)));
await p.goto('file://' + path.resolve('dist/video.html')); let t0 = Date.now(); await p.evaluate(([w, h]) => window.init(+w, +h), [w, h]); console.log('init', Date.now() - t0);
for (const s of ts) { const [t, c] = s.split('@'); t0 = Date.now(); const d = await p.evaluate(([t, c]) => window.frame(t, .9, true, c), [+t, c ? c.split(',').map(Number) : null]); fs.writeFileSync(path.join(out, `t${s.replace(/[^\d.-]/g, '_')}.jpg`), Buffer.from(d, 'base64')); console.log(s, Date.now() - t0); }
await b.close();
