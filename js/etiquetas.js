// Etiquetas y flechas en 2D sobre el lienzo 3D: siempre de cara y legibles.
// Van en dos columnas con orden fijo, por lo que no se solapan aunque la molécula gire.
import * as THREE from '../vendor/three/three.module.min.js';
import { T } from './textos.js';

const COLUMNAS = [['manos', 'brazos', 'cintura', 'piernas'], ['cabeza', 'torso', 'cadera', 'pies']];
const EN_EL_CENTRO = new Set(['cabeza', 'torso', 'cadera']); // anillos: la punta llega al hueco
const SVG = 'http://www.w3.org/2000/svg';
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));

export class Etiquetas {
  /** @param capa elemento que cubre exactamente el lienzo */
  constructor(capa, molecula, alTocar) {
    this.capa = capa;
    this.mol = molecula;
    this.visibles = true;
    this.activa = null;
    this.soloActiva = false;
    this.margen = { arriba: 8, abajo: 8, lado: 8 };
    this.v = new THREE.Vector3();
    this.svg = document.createElementNS(SVG, 'svg');
    this.svg.classList.add('flechas');
    this.svg.setAttribute('aria-hidden', 'true');
    capa.append(this.svg);
    this.columnas = COLUMNAS.map((ids, lado) => ids.map((id) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'etiqueta';
      b.dataset.parte = id;
      const nombre = document.createElement('strong');
      nombre.textContent = T.partes[id].nombre;
      const quim = document.createElement('span');
      quim.textContent = T.partes[id].quimica;
      b.append(nombre, quim);
      b.addEventListener('click', () => alTocar(id));
      capa.append(b);
      return { id, lado, b, flechas: [this.#flecha(), this.#flecha()], ancla: 0, mezcla: 0, y: null, x: null };
    }));
    this.todas = this.columnas.flat();
    this.medir();
    new ResizeObserver(() => this.medir()).observe(capa);
    document.fonts?.ready.then(() => this.medir());
  }

  #flecha() {
    const g = document.createElementNS(SVG, 'g');
    const p = ['borde', 'trazo'].map((c) => {
      const e = document.createElementNS(SVG, 'path');
      e.setAttribute('class', c);
      g.append(e);
      return e;
    });
    this.svg.append(g);
    return { g, p };
  }

  medir() {
    this.W = this.capa.clientWidth;
    this.H = this.capa.clientHeight;
    for (const e of this.todas) { e.w = e.b.offsetWidth; e.h = e.b.offsetHeight; }
    this.anchoColumna = Math.max(...this.todas.map((e) => e.w));
    this.grosor = limitar(Math.min(this.W, this.H) / 200, 2, 5);
  }

  seleccionar(id, solo = false) {
    this.activa = id;
    this.soloActiva = solo;
    for (const e of this.todas) {
      e.b.classList.toggle('activa', e.id === id);
      e.b.setAttribute('aria-pressed', e.id === id);
    }
    this.medir();
  }

  #proyectar(p, camara) {
    this.v.copy(p).applyMatrix4(this.mol.grupo.matrixWorld).project(camara);
    return [(this.v.x + 1) * this.W / 2, (1 - this.v.y) * this.H / 2];
  }

  /** Llamar en cada fotograma, después de actualizar cámara y molécula. */
  actualizar(camara, dt, mostrar = true) {
    const ver = this.visibles && mostrar;
    this.capa.classList.toggle('oculta', !ver);
    if (!ver) { for (const e of this.todas) e.y = null; return; }
    this.mol.grupo.updateWorldMatrix(true, false);

    // Silueta del cilindro que contiene la molécula: no cambia al girar.
    const { radio: r, alto: a } = this.mol;
    let izq = Infinity, der = -Infinity;
    const q = new THREE.Vector3();
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * 2 * Math.PI;
      for (const y of [-a / 2, a / 2]) {
        const [x] = this.#proyectar(q.set(r * Math.cos(t), y, r * Math.sin(t)), camara);
        izq = Math.min(izq, x); der = Math.max(der, x);
      }
    }
    // Píxeles por angstrom: las puntas se quedan cortas para no tapar el enlace o el átomo
    const prof = -this.v.setFromMatrixPosition(this.mol.grupo.matrixWorld).applyMatrix4(camara.matrixWorldInverse).z;
    this.escala = (camara.projectionMatrix.elements[5] * this.H) / 2 / Math.max(prof, 1);
    const k = 1 - Math.exp(-dt * 10);
    const hueco = this.H < 500 ? 4 : 10;

    for (const col of this.columnas) {
      const vis = col.filter((e) => !this.soloActiva || e.id === this.activa);
      for (const e of col) {
        const si = vis.includes(e);
        e.b.hidden = !si;
        e.pts = this.mol.anclas[e.id].map((p) => this.#proyectar(p, camara));
        if (e.pts.length > 1) { // partes dobles: apunta a la que queda en su lado
          const d = (e.pts[1][0] - e.pts[0][0]) * (e.lado ? 1 : -1);
          if (e.ancla === 0 && d > 12) e.ancla = 1;
          if (e.ancla === 1 && d < -12) e.ancla = 0;
        }
        if (e.y === null) e.mezcla = e.ancla;
        e.mezcla += limitar(e.ancla - e.mezcla, -dt * 3.5, dt * 3.5);
      }
      // Alturas: cerca de su ancla, en orden y sin solaparse
      const { arriba, abajo, lado } = this.margen;
      let y = arriba;
      for (const e of vis) {
        const m = e.pts.reduce((s, p) => s + p[1], 0) / e.pts.length;
        e.yo = Math.max(y, m - e.h / 2);
        y = e.yo + e.h + hueco;
      }
      let tope = this.H - abajo;
      for (let i = vis.length - 1; i >= 0; i--) {
        vis[i].yo = Math.min(vis[i].yo, tope - vis[i].h);
        tope = vis[i].yo - hueco;
      }
      for (const e of vis) {
        const sep = limitar(this.W * 0.025, 6, 48);
        const xo = e.lado
          ? limitar(der + sep, lado, this.W - this.anchoColumna - lado)
          : limitar(izq - sep, this.anchoColumna + lado, this.W - lado) - e.w;
        e.y = e.y === null ? e.yo : e.y + (e.yo - e.y) * k;
        e.x = e.x === null || !Number.isFinite(e.x) ? xo : e.x + (xo - e.x) * k;
        e.b.style.transform = `translate(${e.x.toFixed(1)}px,${e.y.toFixed(1)}px)`;
      }
      for (const e of col) this.#dibujar(e, vis.includes(e));
    }
  }

  #dibujar(e, si) {
    const [f1, f2] = e.flechas;
    const act = e.id === this.activa;
    f1.g.style.display = si ? '' : 'none';
    f2.g.style.display = si && act && e.pts.length > 1 ? '' : 'none';
    if (!si) return;
    const t = e.mezcla * e.mezcla * (3 - 2 * e.mezcla);
    const [p0, p1 = p0] = e.pts;
    this.#trazar(f1, e, [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], act);
    if (act && e.pts.length > 1) this.#trazar(f2, e, e.pts[1 - e.ancla], act);
  }

  #trazar({ g, p }, e, [ax, ay], act) {
    const x0 = e.lado ? e.x : e.x + e.w, y0 = e.y + e.h / 2;
    const l0 = Math.hypot(ax - x0, ay - y0) || 1;
    const corte = EN_EL_CENTRO.has(e.id) ? 0 : Math.min(0.5 * this.escala, l0 * 0.4) / l0;
    const tx = ax + (x0 - ax) * corte, ty = ay + (y0 - ay) * corte;
    const dx = tx - x0, dy = ty - y0, l = Math.hypot(dx, dy) || 1;
    const ux = dx / l, uy = dy / l, s = this.grosor, c = s * 3.8;
    const bx = tx - ux * c, by = ty - uy * c, w = c * 0.55;
    const f = (n) => n.toFixed(1);
    const d = `M${f(x0)} ${f(y0)}L${f(bx)} ${f(by)}M${f(tx)} ${f(ty)}L${f(bx - uy * w)} ${f(by + ux * w)}L${f(bx + uy * w)} ${f(by - ux * w)}Z`;
    g.setAttribute('class', act ? 'activa' : '');
    p[0].setAttribute('d', d); p[0].setAttribute('stroke-width', s * 2.6);
    p[1].setAttribute('d', d); p[1].setAttribute('stroke-width', s);
  }
}
