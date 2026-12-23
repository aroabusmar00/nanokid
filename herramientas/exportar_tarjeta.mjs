// tarjeta.svg -> PDF A5, PNG y datos/tarjeta.mind
// Uso: npm i --no-save playwright-core ; node herramientas/exportar_tarjeta.mjs   (usa Edge)
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const tipos = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = createServer(async (q, r) => {
  try {
    const f = join(raiz, normalize(decodeURIComponent(q.url.split('?')[0])));
    r.setHeader('content-type', tipos[extname(f)] ?? 'application/octet-stream');
    r.end(await readFile(f));
  } catch { r.statusCode = 404; r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.on('listening', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const nav = await chromium.launch({ channel: 'msedge', headless: true });
const svg = await readFile(join(raiz, 'tarjeta/tarjeta.svg'), 'utf8');
const html = `<style>@page{size:148mm 210mm;margin:0}*{margin:0}svg{display:block}</style>${svg}`;
const escala = 200 / 25.4 / (96 / 25.4); // 200 ppp
const p = await nav.newPage({ viewport: { width: 560, height: 794 }, deviceScaleFactor: escala });
await p.setContent(html);
await p.pdf({ path: join(raiz, 'tarjeta/tarjeta-nanokid-a5.pdf'), width: '148mm', height: '210mm', printBackground: true, pageRanges: '1' });
await p.screenshot({ path: join(raiz, 'tarjeta/tarjeta-nanokid-a5.png') });
// Objetivo: solo la zona de dibujo (128 x 190 mm), a 5 px/mm
const o = await nav.newPage({ viewport: { width: 640, height: 950 } });
await o.setContent(`<style>*{margin:0}svg{display:block}</style>${svg.replace('viewBox="0 0 148 210" width="148mm" height="210mm"', 'viewBox="10 10 128 190" width="640" height="950"')}`);
await o.screenshot({ path: join(raiz, 'tarjeta/objetivo.png') });
const c = await nav.newPage();
await c.goto(`${base}/herramientas/compilar.html`);
await c.waitForFunction('window.listo');
const res = await c.evaluate(async () => {
  const { buf, puntos, seguimiento } = await window.compilar('../tarjeta/objetivo.png');
  let s = ''; for (const b of buf) s += String.fromCharCode(b);
  return { b64: btoa(s), puntos, seguimiento };
});
await writeFile(join(raiz, 'datos/tarjeta.mind'), Buffer.from(res.b64, 'base64'));
console.log('Puntos de detección por escala:', res.puntos.join(', '));
console.log('Puntos de seguimiento:', res.seguimiento.join(', '));
await nav.close(); srv.close();
