// node build.mjs <node_modules> — bundles the film renderer and the interactive page into dist/
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const NM = path.resolve(process.argv[2]); const { build } = createRequire(NM + '/')('esbuild');
fs.mkdirSync('dist', { recursive: true });
const opt = { bundle: true, minify: true, format: 'iife', target: 'es2020', nodePaths: [NM], loader: { '.json': 'json' }, legalComments: 'none', write: false };
const js = async (f) => (await build({ ...opt, entryPoints: [f] })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('dist/video.html', `<!doctype html><meta charset="utf-8"><body><script>${await js('src/video.js')}</script>`);
if (fs.existsSync('src/page.js')) { const p = await js('src/page.js'); fs.writeFileSync('dist/index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*SCRIPT*/', () => p)); }
