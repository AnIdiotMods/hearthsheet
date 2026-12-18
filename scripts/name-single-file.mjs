// After `vite build --mode single`: name the one-file app after its version, e.g.
// dist-single/Hearthsheet_0.6.0.html, and check that nothing was left outside it.
import { readdirSync, readFileSync, renameSync } from 'node:fs';

const dir = new URL('../dist-single/', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const others = readdirSync(dir, { recursive: true }).filter((f) => f !== 'index.html');
if (others.length) {
  console.error(`The single-file build left other files next to it, which a copy of the HTML file would miss: ${others.join(', ')}`);
  process.exit(1);
}
const html = readFileSync(new URL('index.html', dir), 'utf8');
if (/<script[^>]+src=|<link[^>]+rel="stylesheet"[^>]+href=/.test(html)) {
  console.error('The single-file build still links to outside scripts or styles.');
  process.exit(1);
}
const name = `Hearthsheet_${version}.html`;
renameSync(new URL('index.html', dir), new URL(name, dir));
console.log(`dist-single/${name}: ${(html.length / 1048576).toFixed(1)} MB`);
