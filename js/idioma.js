import { T, IDIOMA } from './textos.js';

document.documentElement.lang = IDIOMA;
for (const n of document.querySelectorAll('[data-t]')) n.textContent = T[n.dataset.t];
for (const n of document.querySelectorAll('[data-t-aria]')) n.setAttribute('aria-label', T[n.dataset.tAria]);
export { T };
