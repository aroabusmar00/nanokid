import * as THREE from '../vendor/three/three.module.min.js';
import { OrbitControls } from '../vendor/three/OrbitControls.js';
import { T } from './idioma.js';
import { cargarDatos, crearMolecula, prepararEscena } from './molecula.js';
import { Etiquetas } from './etiquetas.js';

const $ = (id) => document.getElementById(id);
const ORDEN = Object.keys(T.partes);
const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 760;

document.title = T.titulo;

function fallo(texto) {
  $('estado').textContent = texto;
  $('estado').hidden = false;
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  fallo(T.errorWebGL);
  throw e;
}

let datos;
try {
  datos = await cargarDatos();
} catch (e) {
  fallo(T.errorCarga);
  throw e;
}

const escena = new THREE.Scene();
const camara = new THREE.PerspectiveCamera(28, 1, 1, 400);
prepararEscena(renderer, escena, movil);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

const mol = crearMolecula(datos, { movil });
escena.add(mol.grupo);
const suelo = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.ShadowMaterial({ opacity: 0.32, color: '#0b2233' }));
suelo.rotation.x = -Math.PI / 2;
suelo.receiveShadow = true;
escena.add(suelo);

const control = new OrbitControls(camara, renderer.domElement);
control.enableDamping = true;
control.enablePan = false;
control.minPolarAngle = 0.5;
control.maxPolarAngle = 1.72;
control.minDistance = 14;
control.maxDistance = 160;

const etiquetas = new Etiquetas($('capa'), mol, (id) => elegir(id === activa && !presentando ? null : id));

// --- Estado
let gira = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let lleno = false, activa = null, presentando = false, tocado = false, vaiven = 0;

function distanciaAjustada() {
  const W = $('escena').clientWidth, H = $('escena').clientHeight;
  const t = Math.tan((camara.fov * Math.PI) / 360);
  const porAlto = (mol.alto + 3.4) / 2 / t;
  const libre = Math.max(W * 0.42, W - 2 * (etiquetas.visibles ? etiquetas.anchoColumna + 18 : 12));
  const porAncho = (((2 * mol.radio + 0.6) / libre) * H) / 2 / t;
  return Math.max(porAlto, porAncho) + (movil ? 1 : 3);
}

// --- Vuelos de cámara
let vuelo = null;
function volar(destino) {
  const s = new THREE.Spherical().setFromVector3(camara.position.clone().sub(control.target));
  const d = { azimut: 0, polar: Math.PI / 2 - 0.05, giro: null, ...destino };
  const az = Math.atan2(Math.sin(d.azimut - s.theta), Math.cos(d.azimut - s.theta));
  const g0 = mol.grupo.rotation.y;
  vuelo = {
    t: 0, d0: s.radius, d1: d.dist, a0: s.theta, a1: s.theta + az, p0: s.phi, p1: d.polar,
    c0: control.target.clone(), c1: d.centro ?? new THREE.Vector3(),
    g0, g1: d.giro === null ? null : g0 + Math.atan2(Math.sin(d.giro - g0), Math.cos(d.giro - g0)),
  };
}
control.addEventListener('start', () => { vuelo = null; tocado = true; });

function avanzarVuelo(dt) {
  if (!vuelo) return;
  vuelo.t = Math.min(1, vuelo.t + dt / 0.9);
  const k = vuelo.t * vuelo.t * (3 - 2 * vuelo.t), m = THREE.MathUtils.lerp;
  control.target.lerpVectors(vuelo.c0, vuelo.c1, k);
  camara.position.setFromSphericalCoords(m(vuelo.d0, vuelo.d1, k), m(vuelo.p0, vuelo.p1, k), m(vuelo.a0, vuelo.a1, k)).add(control.target);
  if (vuelo.g1 !== null) mol.grupo.rotation.y = m(vuelo.g0, vuelo.g1, k);
  if (vuelo.t === 1) vuelo = null;
}

// --- Acciones
function elegir(id) {
  activa = id;
  mol.resaltar(id);
  etiquetas.seleccionar(id, presentando);
  const p = id && T.partes[id];
  $('explicacion').classList.toggle('vacia', !p);
  $('expNombre').textContent = p ? p.nombre : '';
  $('expQuimica').textContent = p ? p.quimica : '';
  $('expTexto').textContent = p ? p.texto : T.ayuda;
  if (presentando) {
    $('contador').textContent = `${ORDEN.indexOf(id) + 1} / ${ORDEN.length}`;
    const centro = mol.anclas[id].reduce((s, a) => s.add(a), new THREE.Vector3()).divideScalar(mol.anclas[id].length);
    vaiven = 0;
    volar({ centro: centro.multiplyScalar(0.55), dist: distanciaAjustada() * (mol.anclas[id].length > 1 ? 0.95 : 0.7), giro: 0 });
  }
}

function botones() {
  $('bGirar').textContent = gira ? T.pausar : T.girar;
  $('bFlechas').textContent = etiquetas.visibles ? T.ocultarFlechas : T.mostrarFlechas;
  $('bModelo').textContent = lleno ? T.bolasVarillas : T.espacioLleno;
}

function frontal() {
  gira = false;
  tocado = false;
  botones();
  volar({ dist: distanciaAjustada(), giro: 0 });
}

function presentar(si) {
  if (si === presentando) return;
  presentando = si;
  document.body.classList.toggle('presentando', si);
  if (si) {
    if (!etiquetas.visibles) { etiquetas.visibles = true; botones(); }
    document.documentElement.requestFullscreen?.().catch(() => {});
    ajustar();
    elegir(activa ?? ORDEN[0]);
    $('bSiguiente').focus({ preventScroll: true });
  } else {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    elegir(null);
    ajustar();
    tocado = false;
    volar({ dist: distanciaAjustada(), giro: 0 });
    $('bPresentar').focus({ preventScroll: true });
  }
}
const paso = (n) => elegir(ORDEN[(ORDEN.indexOf(activa) + n + ORDEN.length) % ORDEN.length]);

$('bGirar').onclick = () => { gira = !gira; botones(); };
$('bFrontal').onclick = frontal;
$('bFlechas').onclick = () => { etiquetas.visibles = !etiquetas.visibles; if (!etiquetas.visibles) elegir(null); botones(); };
$('bModelo').onclick = () => { lleno = !lleno; mol.espacioLleno(lleno); botones(); };
$('bPresentar').onclick = () => presentar(true);
$('bSalir').onclick = () => presentar(false);
$('bAnterior').onclick = () => paso(-1);
$('bSiguiente').onclick = () => paso(1);
$('bCerrar').onclick = () => elegir(null);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && presentando) presentar(false); });

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'Escape') { presentando ? presentar(false) : elegir(null); return; }
  if (!presentando) return;
  // Re Pág / Av Pág son las teclas de los mandos de presentación
  if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(e.key)) { e.preventDefault(); paso(1); }
  if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); paso(-1); }
});

// --- Tamaño
function ajustar() {
  const W = $('escena').clientWidth, H = $('escena').clientHeight;
  if (!W || !H) return;
  renderer.setSize(W, H, false);
  camara.aspect = W / H;
  camara.updateProjectionMatrix();
  etiquetas.medir();
  if (!tocado && !vuelo && !presentando) {
    const s = new THREE.Spherical(distanciaAjustada(), Math.PI / 2 - 0.05, 0);
    camara.position.setFromSpherical(s);
    control.target.set(0, 0, 0);
  }
}
new ResizeObserver(ajustar).observe($('escena'));
ajustar();
botones();
elegir(null);
$('estado').hidden = true;

let antes = performance.now();
renderer.setAnimationLoop((ahora) => {
  const dt = Math.min(0.1, (ahora - antes) / 1000);
  antes = ahora;
  if (vuelo) avanzarVuelo(dt);
  else if (gira && presentando) { vaiven += dt; mol.grupo.rotation.y = 0.4 * Math.sin(vaiven * 0.6); }
  else if (gira) mol.grupo.rotation.y += dt * 0.22;
  control.update();
  mol.actualizar(dt);
  suelo.position.y = mol.suelo - 0.05;
  renderer.render(escena, camara);
  etiquetas.actualizar(camara, dt);
});
