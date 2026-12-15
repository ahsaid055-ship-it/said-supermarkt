// Bundles the game into dist/www (static files served by the Android WebView or any web server).
// Usage: node tools/build.mjs [--dev]   (--dev = no minification, with sourcemap)
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, rmSync, statSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist/www');
const dev = process.argv.includes('--dev');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets'), { recursive: true });

await build({
  entryPoints: [join(root, 'src/game.js')], bundle: true, outfile: join(out, 'game.js'),
  format: 'iife', target: 'es2020', minify: !dev, sourcemap: dev, legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'warning',
});
for (const f of ['index.html', 'style.css']) copyFileSync(join(root, 'src', f), join(out, f));
copyFileSync(join(root, 'src/static/icon-512.png'), join(out, 'icon-512.png'));
for (const f of ['car-hi.glb', 'car-lo.glb']) copyFileSync(join(root, 'assets', f), join(out, 'assets', f));

let total = 0;
const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else { const s = statSync(p).size; total += s; console.log(`  ${p.slice(out.length + 1).padEnd(22)} ${(s / 1024).toFixed(0).padStart(6)} KB`); } } };
walk(out);
console.log(`dist/www: ${(total / 1048576).toFixed(2)} MB`);
