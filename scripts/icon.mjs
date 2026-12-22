// Gera electron/icon.png e build/icon.ico a partir do símbolo da marca.
import { mkdirSync, writeFileSync } from 'node:fs';
import pngToIco from 'png-to-ico';
import { _electron } from 'playwright-core';
import { LETTER_D } from '../src/ui/brand-paths.js';

const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 163 163" width="512" height="512">
<rect width="163" height="163" rx="38" fill="#392065"/>
<path d="${LETTER_D}" fill="#fff" fill-rule="evenodd" transform="translate(16.8 20.1) scale(.414)"/>
<circle cx="31" cy="61" r="10" fill="#BEA5FF"/></svg>`;

const app = await _electron.launch({ args: ['.'], env: { ...process.env, DADA_DATA_DIR: `${process.env.TEMP}/dada-icone` } });
const page = await app.firstWindow();
const render = (size) => page.evaluate(async ([svg, s]) => {
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await img.decode();
  const c = Object.assign(document.createElement('canvas'), { width: s, height: s });
  c.getContext('2d').drawImage(img, 0, 0, s, s);
  return c.toDataURL('image/png').split(',')[1];
}, [art, size]);
const png = {};
for (const s of [16, 24, 32, 48, 64, 128, 256]) png[s] = Buffer.from(await render(s), 'base64');
await app.close();
mkdirSync('build', { recursive: true });
writeFileSync('electron/icon.png', png[256]);
writeFileSync('build/icon.ico', await pngToIco(Object.values(png)));
console.log('Ícones gerados.');
