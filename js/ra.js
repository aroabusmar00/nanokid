// Realidad aumentada con MindAR (seguimiento de imagen).
// La escena se dibuja en angstroms, con la molécula en el origen; lo que se mueve es la cámara.
import * as THREE from '../vendor/three/three.module.min.js';
import { MindARThree } from '../vendor/mindar/mindar-image-three.prod.js';
import { T } from './idioma.js';
import { cargarDatos, crearMolecula, prepararEscena } from './molecula.js';
import { Etiquetas } from './etiquetas.js';

const ANCHO_TARJETA_CM = 12.8, ALTO_TARJETA_CM = 19; // zona de dibujo de la tarjeta
const ALTO_MOLECULA_CM = 15;
const ESPERA_PERDIDA = 0.45; // segundos antes de ocultarla si se pierde la tarjeta

const $ = (id) => document.getElementById(id);
document.title = T.tituloRA;

class Camara extends MindARThree {
  resize() { if (this.controller) super.resize(); }

  async _startVideo() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sin getUserMedia'), { name: 'SinHttps' });
    const flujo = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: 'environment', width: { ideal: 960 }, height: { ideal: 720 } },
    });
    const v = document.createElement('video');
    v.muted = v.playsInline = v.autoplay = true;
    v.setAttribute('playsinline', '');
    Object.assign(v.style, { position: 'absolute', top: 0, left: 0, zIndex: -2 });
    this.video = v;
    this.container.appendChild(v);
    v.srcObject = flujo;
    if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
    await v.play();
    v.width = v.videoWidth;
    v.height = v.videoHeight;
  }
}

// Se descarga todo por adelantado para que la cámara se abra rápido.
const mindUrl = new URL('../datos/tarjeta.mind', import.meta.url).href;
const previo = Promise.all([
  cargarDatos(),
  fetch(mindUrl).then((r) => { if (!r.ok) throw new Error(`tarjeta.mind: ${r.status}`); return r.blob(); }).then((b) => URL.createObjectURL(b)),
]);
previo.catch(() => {});

function mostrarError(e) {
  console.warn('RA:', e?.name, e?.message);
  const n = e?.name;
  $('mensaje').textContent =
    n === 'NotAllowedError' || n === 'SecurityError' ? T.errPermiso
      : n === 'NotFoundError' || n === 'OverconstrainedError' ? T.errSinCamara
        : n === 'NotReadableError' || n === 'AbortError' ? T.errOcupada
          : n === 'SinHttps' ? T.errHttps : T.errOtro;
  $('mensaje').classList.add('error');
  $('mensaje').setAttribute('role', 'alert');
  $('bAbrir').disabled = false;
  $('bAbrir').textContent = T.reintentar;
}

let ra = null;
$('bAbrir').onclick = async () => {
  $('bAbrir').disabled = true;
  $('bAbrir').textContent = T.abriendo;
  try {
    const [datos, objetivo] = await previo;
    if (!ra) {
      ra = new Camara({
        container: $('vista'), imageTargetSrc: objetivo, maxTrack: 1,
        uiLoading: 'no', uiScanning: 'no', uiError: 'no',
        filterMinCF: 0.0005, filterBeta: 300, warmupTolerance: 3, missTolerance: 8,
      });
    }
    await ra.start();
    montar(ra, datos);
  } catch (e) {
    ra?.video?.srcObject?.getTracks().forEach((t) => t.stop());
    ra?.video?.remove();
    mostrarError(e);
  }
};

function montar(ar, datos) {
  $('inicio').hidden = true;
  $('mandos').hidden = false;
  $('aviso').hidden = false;

  const { renderer } = ar;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const escena = new THREE.Scene();
  prepararEscena(renderer, escena, true);
  const mol = crearMolecula(datos, { movil: true });
  escena.add(mol.grupo);
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.ShadowMaterial({ opacity: 0.42 }));
  sombra.receiveShadow = true;
  // Velo claro sobre la tarjeta: sin él, la molécula se confunde con el dibujo
  const velo = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: '#dce7ee', transparent: true, opacity: 0.66, depthWrite: false, toneMapped: false }),
  );
  velo.position.z = -0.02;
  velo.renderOrder = -1;
  sombra.add(velo);
  escena.add(sombra);
  const camara = new THREE.PerspectiveCamera();
  camara.matrixAutoUpdate = false;

  // Ancho de la tarjeta en angstroms, para que la molécula mida 15 cm
  const anchoTarjeta = (ANCHO_TARJETA_CM / ALTO_MOLECULA_CM) * mol.alto;
  velo.scale.set(anchoTarjeta, (anchoTarjeta * ALTO_TARJETA_CM) / ANCHO_TARJETA_CM, 1);

  // --- Postura de la tarjeta respecto a la cámara, suavizada
  const meta = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  const pose = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  const escala = new THREE.Vector3();
  let vista = false, sinVer = 0, enPantalla = false;
  const ancla = ar.addAnchor(0);
  ancla.onTargetUpdate = () => {
    vista = ancla.group.visible;
    if (!vista) return;
    ancla.group.matrix.decompose(meta.p, meta.q, escala);
    meta.p.multiplyScalar(anchoTarjeta / escala.x);
  };

  // --- Estado y mandos
  let gira = true, lleno = false, pared = false, activa = null;
  const elegir = (id) => {
    activa = id;
    mol.resaltar(id);
    etiquetas.seleccionar(id);
    const p = id && T.partes[id];
    $('explicacion').classList.toggle('vacia', !p);
    $('expNombre').textContent = p ? p.nombre : '';
    $('expQuimica').textContent = p ? p.quimica : '';
    $('expTexto').textContent = p ? p.texto : '';
  };
  const etiquetas = new Etiquetas($('capa'), mol, (id) => elegir(id === activa ? null : id));
  const botones = () => {
    $('bGirar').textContent = gira ? T.pausar : T.girar;
    $('bFlechas').textContent = etiquetas.visibles ? T.ocultarFlechas : T.mostrarFlechas;
    $('bModelo').textContent = lleno ? T.bolasVarillas : T.espacioLleno;
    $('bPlano').textContent = pared ? T.enMesa : T.enPared;
    etiquetas.margen = { arriba: 64, abajo: $('mandos').offsetHeight + 8, lado: 8 };
  };
  $('bGirar').onclick = () => { gira = !gira; botones(); };
  $('bFlechas').onclick = () => { etiquetas.visibles = !etiquetas.visibles; if (!etiquetas.visibles) elegir(null); botones(); };
  $('bModelo').onclick = () => { lleno = !lleno; mol.espacioLleno(lleno); botones(); };
  $('bPlano').onclick = () => { pared = !pared; botones(); };
  $('bCerrar').onclick = () => elegir(null);
  botones();
  addEventListener('resize', () => setTimeout(botones, 100));

  // Safari pausa la cámara al cambiar de aplicación
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (ar.video.srcObject.getVideoTracks()[0]?.readyState === 'ended') location.reload();
    else ar.video.play().catch(() => {});
  });

  const deTarjeta = new THREE.Matrix4(), aEscena = new THREE.Matrix4(), uno = new THREE.Vector3(1, 1, 1);
  let antes = performance.now();
  renderer.setAnimationLoop((ahora) => {
    const dt = Math.min(0.1, (ahora - antes) / 1000);
    antes = ahora;
    sinVer = vista ? 0 : sinVer + dt;
    if (vista && !enPantalla) { pose.p.copy(meta.p); pose.q.copy(meta.q); enPantalla = true; }
    if (sinVer > ESPERA_PERDIDA) enPantalla = false;
    $('aviso').hidden = enPantalla;

    if (enPantalla) {
      // Cuanto menor es el cambio, más se suaviza: quita el temblor sin retrasar los movimientos.
      const salto = pose.p.distanceTo(meta.p) / Math.max(20, meta.p.length()) + pose.q.angleTo(meta.q) * 0.5;
      const k = 1 - Math.exp(-dt * (3.5 + Math.min(22, salto * 420)));
      pose.p.lerp(meta.p, k);
      pose.q.slerp(meta.q, k);

      if (gira) mol.grupo.rotation.y += dt * 0.35;
      mol.actualizar(dt);
      // Mesa: la tarjeta es el suelo. Pared: la molécula flota delante de ella.
      if (pared) {
        aEscena.makeTranslation(0, 0, -(mol.radio + 1.5));
        sombra.rotation.x = 0;
        sombra.position.set(0, 0, -(mol.radio + 1.5));
      } else {
        aEscena.makeRotationX(-Math.PI / 2).setPosition(0, mol.suelo, 0);
        sombra.rotation.x = -Math.PI / 2;
        sombra.position.set(0, mol.suelo, 0);
      }
      deTarjeta.compose(pose.p, pose.q, uno).invert();
      camara.matrix.multiplyMatrices(aEscena, deTarjeta);
      camara.matrixWorldNeedsUpdate = true;
      camara.fov = ar.camera.fov;
      camara.aspect = ar.camera.aspect;
      camara.near = 2;
      camara.far = 1500;
      camara.updateProjectionMatrix();
      renderer.render(escena, camara);
    } else renderer.clear();
    etiquetas.actualizar(camara, dt, enPantalla);
  });
}
