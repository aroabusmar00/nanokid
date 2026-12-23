// Construye la molécula (datos/nanokid.json) con Three.js. 1 unidad = 1 angstrom.
import * as THREE from '../vendor/three/three.module.min.js';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

const CPK = { C: '#3b3e42', H: '#f7f7f5', O: '#d9140e' };
const RADIO = { C: 0.38, H: 0.25, O: 0.4 }; // modelo de bolas
const VARILLA = '#8d979f';
const AROMATICO = '#1769e0';
export const RESALTE = '#ffb300';
const APAGADO = new THREE.Color('#a9b8c4');

const Y = new THREE.Vector3(0, 1, 0);

export async function cargarDatos() {
  const r = await fetch(new URL('../datos/nanokid.json', import.meta.url));
  if (!r.ok) throw new Error(`nanokid.json: ${r.status}`);
  return r.json();
}

/** Ajustes comunes de realismo para el visor y la RA. */
export function prepararEscena(renderer, escena, movil) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.03).texture;
  pmrem.dispose();

  const luz = new THREE.DirectionalLight('#fff6e8', 2.4);
  luz.position.set(14, 30, 22);
  luz.castShadow = true;
  luz.shadow.mapSize.setScalar(movil ? 1024 : 2048);
  luz.shadow.radius = movil ? 4 : 7;
  luz.shadow.bias = -0.0006;
  luz.shadow.normalBias = 0.04;
  const c = luz.shadow.camera;
  c.left = c.bottom = -17; c.right = c.top = 17; c.near = 5; c.far = 85;
  escena.add(luz);
  return luz;
}

export function crearMolecula(datos, { movil = false } = {}) {
  const grupo = new THREE.Group();
  const pos = datos.atomos.map((a) => new THREE.Vector3(...a.p));
  const n = pos.length;

  // --- Átomos: una sola malla instanciada
  const esfera = new THREE.SphereGeometry(1, movil ? 20 : 48, movil ? 14 : 32);
  const matAtomo = new THREE.MeshPhysicalMaterial({
    roughness: 0.32, metalness: 0, clearcoat: movil ? 0 : 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.75,
  });
  const atomos = new THREE.InstancedMesh(esfera, matAtomo, n);
  atomos.castShadow = atomos.receiveShadow = true;

  // --- Enlaces: 1 varilla los sencillos y aromáticos, 3 los triples
  const varillas = [];
  for (const { a, b, orden } of datos.enlaces) {
    const dir = pos[b].clone().sub(pos[a]);
    const largo = dir.length();
    dir.normalize();
    const giro = new THREE.Quaternion().setFromUnitVectors(Y, dir);
    const centro = pos[a].clone().add(pos[b]).multiplyScalar(0.5);
    const parte = datos.atomos[a].parte === datos.atomos[b].parte ? datos.atomos[a].parte : null;
    if (orden === 3) {
      const u = dir.clone().cross(new THREE.Vector3(0, 0, 1)).normalize();
      const v = u.clone().cross(dir).normalize();
      for (const g of [90, 210, 330]) {
        const t = (g * Math.PI) / 180;
        const c = centro.clone().addScaledVector(u, 0.2 * Math.cos(t)).addScaledVector(v, 0.2 * Math.sin(t));
        varillas.push({ c, giro, largo, r: 0.075, parte });
      }
    } else varillas.push({ c: centro, giro, largo, r: 0.13, parte });
  }
  const cilindro = new THREE.CylinderGeometry(1, 1, 1, movil ? 10 : 24, 1, true);
  const matEnlace = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.25, envMapIntensity: 0.8 });
  const enlaces = new THREE.InstancedMesh(cilindro, matEnlace, varillas.length);
  enlaces.castShadow = enlaces.receiveShadow = true;

  // --- Aro azul dentro de los anillos aromáticos
  const aros = datos.anillos_aromaticos.map((anillo) => {
    const p = anillo.map((i) => pos[i]);
    const c = p.reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(p.length);
    const normal = p[0].clone().sub(c).cross(p[2].clone().sub(c)).normalize();
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.085, movil ? 8 : 16, movil ? 32 : 72),
      new THREE.MeshStandardMaterial({ color: AROMATICO, roughness: 0.35 }),
    );
    m.position.copy(c);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    m.castShadow = true;
    m.userData.parte = datos.atomos[anillo[0]].parte;
    return m;
  });

  // --- Halo de resalte: contorno algo mayor, visto por dentro
  const matHalo = new THREE.MeshBasicMaterial({ color: RESALTE, side: THREE.BackSide, toneMapped: false });
  const haloA = new THREE.InstancedMesh(esfera, matHalo, n);
  const haloE = new THREE.InstancedMesh(cilindro, matHalo, varillas.length);

  grupo.add(atomos, enlaces, ...aros, haloA, haloE);
  for (const m of [atomos, enlaces, haloA, haloE]) m.frustumCulled = false;

  const RV = datos.radios_vdw;
  const yMin = Math.min(...datos.atomos.map((a) => a.p[1] - RADIO[a.e]));
  const yMinV = Math.min(...datos.atomos.map((a) => a.p[1] - RV[a.e]));
  let lleno = 0, meta = 0, activa = null;
  const M = new THREE.Matrix4(), S = new THREE.Vector3(), Q0 = new THREE.Quaternion(), color = new THREE.Color();

  function colocar() {
    const t = lleno * lleno * (3 - 2 * lleno);
    const borde = 0.13 + 0.05 * t;
    datos.atomos.forEach((a, i) => {
      const r = THREE.MathUtils.lerp(RADIO[a.e], RV[a.e], t);
      atomos.setMatrixAt(i, M.compose(pos[i], Q0, S.setScalar(r)));
      haloA.setMatrixAt(i, M.compose(pos[i], Q0, S.setScalar(a.parte === activa ? r + borde : 0)));
    });
    varillas.forEach((v, i) => {
      enlaces.setMatrixAt(i, M.compose(v.c, v.giro, S.set(v.r, v.largo, v.r)));
      const h = v.parte && v.parte === activa ? v.r + 0.11 : 0;
      haloE.setMatrixAt(i, M.compose(v.c, v.giro, S.set(h, h ? v.largo : 0, h)));
    });
    for (const m of [atomos, enlaces, haloA, haloE]) m.instanceMatrix.needsUpdate = true;
    enlaces.visible = haloE.visible = t < 1;
    aros.forEach((m) => { m.visible = t < 1; });
    api.suelo = THREE.MathUtils.lerp(yMin, yMinV, t);
  }

  function pintar() {
    const tono = (hex, parte) => {
      color.set(hex);
      return activa && parte !== activa ? color.lerp(APAGADO, 0.72) : color;
    };
    datos.atomos.forEach((a, i) => atomos.setColorAt(i, tono(CPK[a.e], a.parte)));
    varillas.forEach((v, i) => enlaces.setColorAt(i, tono(VARILLA, v.parte)));
    aros.forEach((m) => m.material.color.copy(tono(AROMATICO, m.userData.parte)));
    atomos.instanceColor.needsUpdate = enlaces.instanceColor.needsUpdate = true;
  }

  const api = {
    grupo,
    suelo: yMin,
    alto: Math.max(...datos.atomos.map((a) => a.p[1] + RADIO[a.e])) - yMin,
    /** Radio del cilindro vertical que contiene la molécula al girar. */
    radio: Math.max(...datos.atomos.map((a) => Math.hypot(a.p[0], a.p[2]))),
    /** parte -> puntos (en coordenadas de la molécula) a los que apuntan las flechas */
    anclas: Object.fromEntries(Object.entries(datos.partes).map(([k, v]) => [k, v.anclas.map((g) =>
      g.reduce((s, i) => s.add(pos[i]), new THREE.Vector3()).divideScalar(g.length))])),
    resaltar(parte) { if (parte !== activa) { activa = parte; pintar(); colocar(); } },
    espacioLleno(si) { meta = si ? 1 : 0; },
    actualizar(dt) {
      if (lleno === meta) return;
      lleno = meta > lleno ? Math.min(1, lleno + dt * 2.2) : Math.max(0, lleno - dt * 2.2);
      colocar();
    },
  };
  pintar();
  colocar();
  return api;
}
