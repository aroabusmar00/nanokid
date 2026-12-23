import { T } from './idioma.js';

const $ = (id) => document.getElementById(id);
document.title = T.tituloQR;
$('qr').alt = T.qrAlt;

function dibujar() {
  const url = $('url').value.trim();
  let u = null;
  try { u = new URL(url); } catch { /* incompleta */ }
  const local = u && (['localhost', '127.0.0.1'].includes(u.hostname) || u.protocol === 'file:');
  const mal = !u || (u.protocol !== 'https:' && !local);
  $('avisoQr').hidden = !(mal || local);
  $('avisoQr').textContent = mal ? T.qrMal : T.qrAvisoLocal;
  $('qr').style.visibility = mal ? 'hidden' : '';
  $('direccion').textContent = mal ? '' : url;
  if (mal) return;
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();
  const n = qr.getModuleCount(), m = 4, p = Math.ceil(1000 / (n + 2 * m));
  const c = document.createElement('canvas');
  c.width = c.height = (n + 2 * m) * p;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (qr.isDark(f, k)) g.fillRect((k + m) * p, (f + m) * p, p, p);
  $('qr').src = $('bDescargar').href = c.toDataURL('image/png');
}
$('url').value = new URL('ra.html', location.href).href;
$('url').addEventListener('input', dibujar);
document.querySelector('form').addEventListener('submit', (e) => e.preventDefault());
$('bImprimir').onclick = () => print();
dibujar();
