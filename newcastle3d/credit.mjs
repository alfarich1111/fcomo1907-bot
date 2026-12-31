// node credit.mjs out.png — map credit for the last seconds of the film (OpenStreetMap licence)
import { createRequire } from 'module'; import fs from 'fs';
const { chromium } = createRequire(import.meta.url)('playwright'); const f = JSON.parse(fs.readFileSync('src/assets.json')).fonts.filter((x) => x.weight === 600);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
await p.setContent(`<html lang="uz"><style>${f.map((x) => `@font-face{font-family:S;src:url(data:font/woff2;base64,${x.src});unicode-range:${x.range}}`).join('')}p{position:absolute;left:50px;bottom:46px;margin:0;font:34px/1 S,"Arial Narrow",sans-serif;color:rgba(255,255,255,.8);text-shadow:0 0 8px rgba(0,10,30,.8)}</style><p>Xarita: © OpenStreetMap ishtirokchilari</p>`);
await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: process.argv[2], omitBackground: true }); await b.close();
