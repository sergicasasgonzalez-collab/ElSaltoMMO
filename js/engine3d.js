import * as THREE from "three";
import { ZONAS } from "./data.js";
import { state } from "./state.js";
import {
  direccionSalidaPortal,
  moverA,
  obtenerDestinoPortalActual,
  esCasillaInterior,
  puertaDeCasa,
  resolverCasilla,
  tipoCasilla
} from "./combat.js";
import {
  nombreTipoCasilla,
  obtenerArteCasilla
} from "./ui.js";

const VECTORES_RUMBO = [
  { dx: 0, dy: -1, yaw: 0, nombre: "Norte", codigo: "N" },
  { dx: 1, dy: 0, yaw: -Math.PI / 2, nombre: "Este", codigo: "E" },
  { dx: 0, dy: 1, yaw: Math.PI, nombre: "Sur", codigo: "S" },
  { dx: -1, dy: 0, yaw: Math.PI / 2, nombre: "Oeste", codigo: "O" }
];

const ALTURA_OJO_FPV = 0.6;
const ALTURA_MIRADA_FPV = 0.6;
const RETROCESO_FPV = 0.28;
const CAIDA_MIRADA_FPV = 0.14;
const ALTURA_ELEVADA = 2.55;
const DISTANCIA_ATRAS_ELEVADA = 1.85;

const ANCHO_CASA = 0.66;
const ALTO_CASA = 0.96;

const engine3d = {
  scene: null,
  camera: null,
  renderer: null,
  worldGroup: null,
  markerGroup: null,
  portalEffectGroup: null,
  portalMesh: null,
  portalRing: null,
  portalParticles: null,
  clock: null,
  animFrameId: null,
  listo: false,
  rumboIdx: 0,
  modoCamara: "fpv",
  camPosActual: new THREE.Vector3(10.5, ALTURA_OJO_FPV, 10.5),
  camLookActual: new THREE.Vector3(10.5, ALTURA_MIRADA_FPV, 9.5),
  inicializadoCamara: false,
  texturasCache: {},
  ultFirmaMundo: ""
};

function normalizarRumbo(idx) {
  return ((idx % 4) + 4) % 4;
}

export function establecerRumboCamara3D(idx) {
  engine3d.rumboIdx = normalizarRumbo(idx);
  actualizarEscena3D();
}

export function girarCamara3D(delta) {
  engine3d.rumboIdx = normalizarRumbo(engine3d.rumboIdx + (delta >= 0 ? 1 : -1));
  actualizarEscena3D();
}

export function alternarModoCamara3D() {
  engine3d.modoCamara = engine3d.modoCamara === "fpv" ? "elevada" : "fpv";
  engine3d.inicializadoCamara = false;
  actualizarEscena3D();
}

export function centrarCamara3D() {
  engine3d.modoCamara = "fpv";
  engine3d.inicializadoCamara = false;
  actualizarEscena3D();
}

export function moverRelativoCamara3D(pasoAdelante, pasoLateral) {
  if (!state.yo || state.transicionPortalEnCurso) return;
  const r = VECTORES_RUMBO[engine3d.rumboIdx] || VECTORES_RUMBO[0];
  const fwdX = r.dx;
  const fwdY = r.dy;
  const rightX = -fwdY;
  const rightY = fwdX;
  const nx = state.yo.x + fwdX * pasoAdelante + rightX * pasoLateral;
  const ny = state.yo.y + fwdY * pasoAdelante + rightY * pasoLateral;
  moverA(nx, ny);
}

export function invalidarCacheFachadas3D(srcConcreto) {
  Object.keys(engine3d.texturasCache).forEach((k) => {
    if (k.indexOf("fachada:") === 0) {
      if (!srcConcreto || k.endsWith(":" + srcConcreto)) {
        if (engine3d.texturasCache[k] && engine3d.texturasCache[k].dispose) {
          engine3d.texturasCache[k].dispose();
        }
        delete engine3d.texturasCache[k];
      }
    }
  });
  engine3d.ultFirmaMundo = "";
  if (engine3d.listo && state.yo && state.yo.zona) {
    reconstruirMundo3D(state.yo.zona);
    if (engine3d.renderer && engine3d.scene && engine3d.camera) {
      engine3d.renderer.render(engine3d.scene, engine3d.camera);
    }
  }
}

function mostrarRespaldo2D(arte, tActual) {
  const fb = document.getElementById("vista3dFallback");
  const prev = document.getElementById("n1ArtPreview");
  const tit = document.getElementById("n1ArtTitulo");
  const clv = document.getElementById("n1ArtClave");
  if (fb) fb.classList.remove("hidden");
  if (tit) tit.textContent = (arte.esPuntual ? "Arte puntual: " : "Dibujo genérico: ") + arte.titulo;
  if (clv) clv.textContent = "Clave: " + arte.clave + " · " + nombreTipoCasilla(tActual);
  if (prev) {
    if (arte.src) {
      prev.innerHTML = '<img src="' + arte.src + '" alt="' + arte.titulo + '" />';
    } else {
      prev.innerHTML = '<span style="font-size:22px; font-weight:800; color:#fbbf24;">' + nombreTipoCasilla(tActual).slice(0, 2).toUpperCase() + '</span>';
    }
  }
}

function ocultarRespaldo2D() {
  const fb = document.getElementById("vista3dFallback");
  if (fb) fb.classList.add("hidden");
}

function crearTexturaCasilla(tipo, zId) {
  const cacheKey = (zId || "gen") + ":" + tipo;
  if (engine3d.texturasCache[cacheKey]) return engine3d.texturasCache[cacheKey];

  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  const colores = {
    path: ["#6b5332", "#584226", "#7c623d"],
    cantina: ["#7c4416", "#5e310d", "#99561e"],
    portal: ["#3b2175", "#271452", "#6d28d9"],
    tree: ["#1b4328", "#14331e", "#255936"],
    stone: ["#526075", "#3f4b5e", "#687891"],
    wall: ["#3b485e", "#2a3446", "#4f607d"],
    sand: ["#8f6f34", "#785c29", "#a88440"],
    grass: ["#23422c", "#1b3322", "#2e573a"]
  };
  const pal = colores[tipo] || colores.grass;

  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, 128, 128);

  for (let i = 0; i < 42; i++) {
    const px = ((i * 37 + tipo.charCodeAt(0) * 13) % 116) + 4;
    const py = ((i * 53 + (zId || "a").charCodeAt(0) * 19) % 116) + 4;
    ctx.fillStyle = i % 2 === 0 ? pal[1] : pal[2];
    ctx.fillRect(px, py, 6, 6);
  }

  ctx.strokeStyle = "rgba(226, 232, 240, 0.22)";
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 122, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  engine3d.texturasCache[cacheKey] = tex;
  return tex;
}

function obtenerSrcCasilla3D(zId, x, y) {
  const info = resolverCasilla(zId, x, y);
  return info.fachadaSrc || "";
}

function crearTexturaFachada(src, onLoadedMat) {
  if (!src) return null;
  const cacheKey = "fachada:" + src;
  if (engine3d.texturasCache[cacheKey]) {
    const cached = engine3d.texturasCache[cacheKey];
    if (cached.image && typeof onLoadedMat === "function") onLoadedMat(cached);
    return cached;
  }

  const urlCarga = src;

  const tex = new THREE.Texture();
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;

  const img = new Image();
  if (!src.startsWith("data:")) {
    img.crossOrigin = "anonymous";
  }

  let reintentadoSinCors = false;
  img.onload = () => {
    tex.image = img;
    tex.needsUpdate = true;
    if (typeof onLoadedMat === "function") onLoadedMat(tex);
    if (engine3d.renderer && engine3d.scene && engine3d.camera) {
      engine3d.renderer.render(engine3d.scene, engine3d.camera);
    }
  };
  img.onerror = () => {
    if (!src.startsWith("data:") && !reintentadoSinCors) {
      reintentadoSinCors = true;
      img.removeAttribute("crossorigin");
      img.src = urlCarga;
      return;
    }
    delete engine3d.texturasCache[cacheKey];
    const msg = document.getElementById("msgMaster");
    if (msg) msg.textContent = "ERROR 3D: no se pudo cargar «" + (src.slice(0, 80)) + "».";
  };
  img.src = urlCarga;

  engine3d.texturasCache[cacheKey] = tex;
  return tex;
}

function construirEfectoPortal3D() {
  if (!engine3d.scene || engine3d.portalEffectGroup) return;
  const grupo = new THREE.Group();
  grupo.visible = false;

  const arcoGeo = new THREE.TorusGeometry(0.46, 0.055, 14, 32, Math.PI);
  const arcoMat = new THREE.MeshStandardMaterial({
    color: 0xa78bfa,
    emissive: 0x6d28d9,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.4
  });
  const arco = new THREE.Mesh(arcoGeo, arcoMat);
  arco.position.y = 0.45;
  grupo.add(arco);

  const brumaGeo = new THREE.CircleGeometry(0.42, 28);
  const brumaMat = new THREE.MeshBasicMaterial({
    color: 0xc4b5fd,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const bruma = new THREE.Mesh(brumaGeo, brumaMat);
  bruma.position.y = 0.88;
  grupo.add(bruma);

  const pCount = 24;
  const posArr = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const ang = (i / pCount) * Math.PI * 2;
    posArr[i * 3] = Math.cos(ang) * 0.38;
    posArr[i * 3 + 1] = 0.2 + (i % 6) * 0.18;
    posArr[i * 3 + 2] = Math.sin(ang) * 0.38;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.065,
    transparent: true,
    opacity: 0.85
  });
  const puntos = new THREE.Points(pGeo, pMat);
  grupo.add(puntos);

  engine3d.portalEffectGroup = grupo;
  engine3d.portalMesh = bruma;
  engine3d.portalRing = arco;
  engine3d.portalParticles = puntos;
  engine3d.scene.add(grupo);
}

function construirMarcadorSuelo3D() {
  if (!engine3d.scene || engine3d.markerGroup) return;
  const grupo = new THREE.Group();

  const aroGeo = new THREE.RingGeometry(0.32, 0.38, 28);
  const aroMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide
  });
  const aro = new THREE.Mesh(aroGeo, aroMat);
  aro.rotation.x = -Math.PI / 2;
  aro.position.y = 0.025;
  grupo.add(aro);

  engine3d.markerGroup = grupo;
  engine3d.scene.add(grupo);
}

function inicializarThreeSiHaceFalta() {
  if (engine3d.listo) return true;
  const wrap = document.getElementById("vista3dContainer");
  const canvas = document.getElementById("vista3dCanvas");
  if (!wrap || !canvas || typeof THREE === "undefined") return false;

  try {
    const width = Math.max(260, wrap.clientWidth || 520);
    const height = Math.max(180, wrap.clientHeight || 270);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x09101d);
    scene.fog = new THREE.FogExp2(0x09101d, 0.11);

    const camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 26);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
    renderer.setSize(width, height, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    const ambient = new THREE.AmbientLight(0xdbeafe, 0.85);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    dirLight.position.set(14, 24, 12);
    scene.add(dirLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    engine3d.scene = scene;
    engine3d.camera = camera;
    engine3d.renderer = renderer;
    engine3d.worldGroup = worldGroup;
    engine3d.clock = new THREE.Clock();
    engine3d.listo = true;

    construirEfectoPortal3D();
    construirMarcadorSuelo3D();
    arrancarBucleRender3D();
    return true;
  } catch (e) {
    engine3d.listo = false;
    return false;
  }
}

function crearTexturaMuroPiedra(zId) {
  const cacheKey = "muro_piedra:" + (zId || "gen");
  if (engine3d.texturasCache[cacheKey]) return engine3d.texturasCache[cacheKey];

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#2b3546";
  ctx.fillRect(0, 0, 256, 256);

  const filas = 8;
  const altoFila = 256 / filas;
  for (let r = 0; r < filas; r++) {
    const y = r * altoFila;
    const offset = (r % 2) * 32;
    let x = -offset;
    let idx = 0;
    while (x < 256) {
      const ancho = 56 + ((r * 17 + idx * 13) % 24);
      const tono = 66 + ((r * 11 + idx * 19) % 26);
      ctx.fillStyle = "rgb(" + tono + "," + (tono + 10) + "," + (tono + 24) + ")";
      ctx.fillRect(x + 2, y + 2, ancho - 4, altoFila - 4);
      ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, ancho - 4, altoFila - 4);
      x += ancho;
      idx++;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  engine3d.texturasCache[cacheKey] = tex;
  return tex;
}

function crearTexturaCasaGenerica(zId) {
  const cacheKey = "casa_generica:" + (zId || "gen");
  if (engine3d.texturasCache[cacheKey]) return engine3d.texturasCache[cacheKey];

  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#7c471b";
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "#8d5524";
  ctx.fillRect(0, 148, 256, 108);

  ctx.fillStyle = "#4a2911";
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }
  const vigas = [0, 64, 128, 192, 252];
  vigas.forEach((vx) => ctx.fillRect(vx, 0, 5, 256));

  for (let i = 0; i < 180; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,237,213,0.06)" : "rgba(15,23,42,0.12)";
    ctx.fillRect(px, py, 8, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  engine3d.texturasCache[cacheKey] = tex;
  return tex;
}

function obtenerCarasCasaPersonalizadas(zId, x, y) {
  const coordKey = zId + ":" + Number(x) + "," + Number(y);
  const ed = (state.EDICIONES_MAPA && state.EDICIONES_MAPA[coordKey]) || null;
  const punt = (state.IMAGENES_PUNTUALES && state.IMAGENES_PUNTUALES[coordKey]) || null;
  const info = (typeof resolverCasilla === "function") ? resolverCasilla(zId, x, y) : null;
  let carasEd = (ed && ed.caras3D && typeof ed.caras3D === "object") ? ed.caras3D : null;
  if (!carasEd && ed && typeof ed.caras3D === "string") {
    try { carasEd = JSON.parse(ed.caras3D); } catch (_) { carasEd = null; }
  }
  const carasPunt = (punt && punt.caras3D && typeof punt.caras3D === "object") ? punt.caras3D : null;
  const carasInfo = (info && info.caras3D && typeof info.caras3D === "object") ? info.caras3D : null;
  const raw = Object.assign({}, carasInfo || {}, carasPunt || {}, carasEd || {});

  const frente = raw.frente || raw.frontal || (ed && (ed.fachadaSrc || ed.src)) || (punt && (punt.fachadaSrc || punt.src)) || (info && info.fachadaSrc) || "";
  const trasera = raw.trasera || raw.atras || raw.posterior || raw.back || "";
  const izq = raw.izq || raw.izquierda || raw.left || "";
  const der = raw.der || raw.derecha || raw.right || "";
  const tejado = raw.tejado || raw.roof || "";

  const tieneAlguna = Boolean(frente || trasera || izq || der || tejado);
  return { tieneAlguna, frente, trasera, izq, der, tejado };
}

function configurarTexturaCara(tex) {
  if (!tex) return tex;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.flipY = true;
  tex.needsUpdate = true;
  return tex;
}

function crearMaterialCaraCasa(src, fallbackMat, sharedMaterials) {
  const limpio = typeof src === "string" ? src.trim().replace(/^\/+/, "") : "";
  if (!limpio) return fallbackMat;
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: fallbackMat.map || null,
    side: THREE.DoubleSide
  });
  sharedMaterials.push(mat);

  const tex = crearTexturaFachada(limpio, (loadedTex) => {
    configurarTexturaCara(loadedTex);
    mat.map = loadedTex;
    mat.needsUpdate = true;
  });
  if (tex && tex.image) {
    configurarTexturaCara(tex);
    mat.map = tex;
    mat.needsUpdate = true;
  }
  return mat;
}

function construirMaterialesCasa(zId, x, y, pDir, houseGenericMat, sharedMaterials) {
  const caras = obtenerCarasCasaPersonalizadas(zId, x, y);
  if (!caras.tieneAlguna) return null;

  const mats = [
    houseGenericMat,
    houseGenericMat,
    houseGenericMat,
    houseGenericMat,
    houseGenericMat,
    houseGenericMat
  ];

  const slotPorDir = {
    este: { frente: 0, trasera: 1, izq: 4, der: 5 },
    oeste: { frente: 1, trasera: 0, izq: 5, der: 4 },
    sur: { frente: 4, trasera: 5, izq: 1, der: 0 },
    norte: { frente: 5, trasera: 4, izq: 0, der: 1 }
  };
  const mapa = slotPorDir[pDir] || slotPorDir.sur;

  const setCara = (idx, ruta) => {
    if (!ruta) return;
    const matCara = crearMaterialCaraCasa(ruta, houseGenericMat, sharedMaterials);
    if (matCara) mats[idx] = matCara;
  };

  setCara(mapa.frente, caras.frente);
  setCara(mapa.trasera, caras.trasera);
  setCara(mapa.izq, caras.izq);
  setCara(mapa.der, caras.der);
  setCara(2, caras.tejado);

  return { mats, caras };
}

function colocarFachadaCasa(x, y, pDir, src, facadeGeo, sharedMaterials) {
  const texInicial = crearTexturaFachada(src);
  const tieneImagen = Boolean(texInicial && texInicial.image);

  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: tieneImagen ? texInicial : null,
    transparent: !tieneImagen,
    opacity: tieneImagen ? 1 : 0,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    depthWrite: false
  });
  sharedMaterials.push(mat);

  if (!tieneImagen) {
    crearTexturaFachada(src, (loadedTex) => {
      mat.map = loadedTex;
      mat.transparent = false;
      mat.opacity = 1;
      mat.needsUpdate = true;
    });
  }

  const plano = new THREE.Mesh(facadeGeo, mat);
  const offset = ANCHO_CASA * 0.5 + 0.006;

  if (pDir === "norte") {
    plano.position.set(x + 0.5, ALTO_CASA * 0.5, y + 0.5 - offset);
    plano.rotation.y = Math.PI;
  } else if (pDir === "este") {
    plano.position.set(x + 0.5 + offset, ALTO_CASA * 0.5, y + 0.5);
    plano.rotation.y = Math.PI / 2;
  } else if (pDir === "oeste") {
    plano.position.set(x + 0.5 - offset, ALTO_CASA * 0.5, y + 0.5);
    plano.rotation.y = -Math.PI / 2;
  } else {
    plano.position.set(x + 0.5, ALTO_CASA * 0.5, y + 0.5 + offset);
  }

  plano.renderOrder = 3;
  engine3d.worldGroup.add(plano);
}

function liberarGrupo3D(group) {
  if (!group) return;
  const geos = new Set();
  const mats = new Set();

  group.traverse((obj) => {
    if (obj.geometry) geos.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) obj.material.forEach((m) => m && mats.add(m));
      else mats.add(obj.material);
    }
  });

  while (group.children.length > 0) {
    group.remove(group.children[0]);
  }

  geos.forEach((g) => {
    if (g && typeof g.dispose === "function") g.dispose();
  });
  mats.forEach((m) => {
    if (m && typeof m.dispose === "function") m.dispose();
  });
}

function reconstruirMundo3D(zId) {
  if (!engine3d.worldGroup) return;
  liberarGrupo3D(engine3d.worldGroup);

  const sharedMaterials = [];

  const tileGeo = new THREE.BoxGeometry(0.96, 0.14, 0.96);
  const curbGeo = new THREE.BoxGeometry(0.84, 0.04, 0.84);
  const wallGeo = new THREE.BoxGeometry(1.002, 1.24, 1.002);
  const panelGeo = new THREE.PlaneGeometry(0.92, 1.06);
  const stoneGeo = new THREE.DodecahedronGeometry(0.34, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.09, 0.13, 0.58, 7);
  const crownGeo = new THREE.ConeGeometry(0.38, 0.92, 7);
  const houseGeo = new THREE.BoxGeometry(ANCHO_CASA, ALTO_CASA, ANCHO_CASA);
  const facadeGeo = new THREE.PlaneGeometry(ANCHO_CASA, ALTO_CASA);
  const stepGeo = new THREE.BoxGeometry(0.38, 0.06, 0.18);
  const roofGeo = new THREE.ConeGeometry(0.56, 0.46, 4);
  const doorGeo = new THREE.BoxGeometry(0.24, 0.48, 0.08);
  const frameGeo = new THREE.BoxGeometry(0.31, 0.53, 0.05);
  const postGeo = new THREE.CylinderGeometry(0.03, 0.035, 0.92, 6);
  const lampGeo = new THREE.SphereGeometry(0.075, 8, 8);

  const muroTex = crearTexturaMuroPiedra(zId);
  const casaTex = crearTexturaCasaGenerica(zId);

  const curbMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const wallMat = new THREE.MeshStandardMaterial({ map: muroTex, color: 0xdbeafe, roughness: 0.85 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x1f6f3b, roughness: 0.8 });
  const houseMat = new THREE.MeshStandardMaterial({ map: casaTex, color: 0xffffff, roughness: 0.78, side: THREE.DoubleSide });
  sharedMaterials.push(wallMat, houseMat);
  const stepMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.75 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x451a03, roughness: 0.5 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.4 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.85 });

  const tileMatPorTipo = {};

  for (let y = 0; y < 20; y++) {
    for (let x = 0; x < 20; x++) {
      const t = tipoCasilla(zId, x, y);
      if (!tileMatPorTipo[t]) {
        const tex = crearTexturaCasilla(t, zId);
        tileMatPorTipo[t] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
        sharedMaterials.push(tileMatPorTipo[t]);
      }
      const tile = new THREE.Mesh(tileGeo, tileMatPorTipo[t]);
      tile.position.set(x + 0.5, -0.07, y + 0.5);
      engine3d.worldGroup.add(tile);

      if (t === "path" || t === "cantina") {
        const acera = new THREE.Mesh(curbGeo, curbMat);
        acera.position.set(x + 0.5, 0.01, y + 0.5);
        engine3d.worldGroup.add(acera);
      }

      if (t === "wall") {
        const muro = new THREE.Mesh(wallGeo, wallMat);
        muro.position.set(x + 0.5, 0.62, y + 0.5);
        engine3d.worldGroup.add(muro);

        const coordKeyWall = zId + ":" + x + "," + y;
        const edWall = (state.EDICIONES_MAPA && state.EDICIONES_MAPA[coordKeyWall]) || null;
        const puntWall = (state.IMAGENES_PUNTUALES && state.IMAGENES_PUNTUALES[coordKeyWall]) || null;
        const srcFrenteMuro = (edWall && (edWall.src || edWall.fachadaSrc)) || (puntWall && (puntWall.src || puntWall.fachadaSrc)) || "";
        if (srcFrenteMuro) {
          const dirFrenteMuro = (edWall && edWall.puerta) || "sur";
          const texMuro = crearTexturaFachada(srcFrenteMuro);
          const tieneTexMuro = Boolean(texMuro && texMuro.image);
          const panelMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            map: tieneTexMuro ? texMuro : null,
            transparent: !tieneTexMuro,
            opacity: tieneTexMuro ? 1 : 0,
            side: THREE.DoubleSide,
            polygonOffset: true,
            polygonOffsetFactor: -3
          });
          sharedMaterials.push(panelMat);

          if (!tieneTexMuro) {
            crearTexturaFachada(srcFrenteMuro, (loadedTex) => {
              panelMat.map = loadedTex;
              panelMat.transparent = false;
              panelMat.opacity = 1;
              panelMat.needsUpdate = true;
            });
          }

          const panel = new THREE.Mesh(panelGeo, panelMat);
          const offsetMuro = 0.512;
          if (dirFrenteMuro === "norte") {
            panel.position.set(x + 0.5, 0.62, y + 0.5 - offsetMuro);
            panel.rotation.y = Math.PI;
          } else if (dirFrenteMuro === "este") {
            panel.position.set(x + 0.5 + offsetMuro, 0.62, y + 0.5);
            panel.rotation.y = Math.PI / 2;
          } else if (dirFrenteMuro === "oeste") {
            panel.position.set(x + 0.5 - offsetMuro, 0.62, y + 0.5);
            panel.rotation.y = -Math.PI / 2;
          } else {
            panel.position.set(x + 0.5, 0.62, y + 0.5 + offsetMuro);
          }
          engine3d.worldGroup.add(panel);
        }
      } else if (t === "stone") {
        const piedra = new THREE.Mesh(stoneGeo, stoneMat);
        piedra.position.set(x + 0.5, 0.28, y + 0.5);
        engine3d.worldGroup.add(piedra);
      } else if (t === "tree") {
        const tronco = new THREE.Mesh(trunkGeo, trunkMat);
        tronco.position.set(x + 0.5, 0.29, y + 0.5);
        const copa = new THREE.Mesh(crownGeo, crownMat);
        copa.position.set(x + 0.5, 0.94, y + 0.5);
        engine3d.worldGroup.add(tronco);
        engine3d.worldGroup.add(copa);
      } else if (t === "cantina") {
        const srcFachada = obtenerSrcCasilla3D(zId, x, y);
        const pDir = puertaDeCasa(zId, x, y);

        const resCasa = construirMaterialesCasa(zId, x, y, pDir, houseMat, sharedMaterials);
        const casa = new THREE.Mesh(houseGeo, resCasa ? resCasa.mats : houseMat);
        casa.position.set(x + 0.5, ALTO_CASA * 0.5, y + 0.5);
        casa.renderOrder = 1;

        const tejado = new THREE.Mesh(roofGeo, roofMat);
        tejado.position.set(x + 0.5, ALTO_CASA + 0.23, y + 0.5);
        tejado.rotation.y = Math.PI / 4;

        const escalon = new THREE.Mesh(stepGeo, stepMat);
        if (pDir === "norte") {
          escalon.position.set(x + 0.5, 0.04, y + 0.08);
        } else if (pDir === "este") {
          escalon.position.set(x + 0.92, 0.04, y + 0.5);
          escalon.rotation.y = Math.PI / 2;
        } else if (pDir === "oeste") {
          escalon.position.set(x + 0.08, 0.04, y + 0.5);
          escalon.rotation.y = Math.PI / 2;
        } else {
          escalon.position.set(x + 0.5, 0.04, y + 0.92);
        }

        engine3d.worldGroup.add(casa);
        engine3d.worldGroup.add(tejado);
        engine3d.worldGroup.add(escalon);

        const yaTieneFrenteEnCubo = Boolean(resCasa && resCasa.caras && resCasa.caras.frente);
        if (srcFachada && !yaTieneFrenteEnCubo) {
          colocarFachadaCasa(x, y, pDir, srcFachada, facadeGeo, sharedMaterials);
        } else if (!srcFachada && !yaTieneFrenteEnCubo) {
          const marco = new THREE.Mesh(frameGeo, frameMat);
          const puerta = new THREE.Mesh(doorGeo, doorMat);
          if (pDir === "norte") {
            marco.position.set(x + 0.5, 0.27, y + 0.16);
            puerta.position.set(x + 0.5, 0.26, y + 0.15);
          } else if (pDir === "este") {
            marco.position.set(x + 0.84, 0.27, y + 0.5);
            marco.rotation.y = Math.PI / 2;
            puerta.position.set(x + 0.85, 0.26, y + 0.5);
            puerta.rotation.y = Math.PI / 2;
          } else if (pDir === "oeste") {
            marco.position.set(x + 0.16, 0.27, y + 0.5);
            marco.rotation.y = Math.PI / 2;
            puerta.position.set(x + 0.15, 0.26, y + 0.5);
            puerta.rotation.y = Math.PI / 2;
          } else {
            marco.position.set(x + 0.5, 0.27, y + 0.84);
            puerta.position.set(x + 0.5, 0.26, y + 0.85);
          }
          engine3d.worldGroup.add(marco);
          engine3d.worldGroup.add(puerta);
        }
      }

      if (t === "path" && ((x % 4 === 0 && y % 4 === 2) || (x === 10 && y === 10))) {
        const poste = new THREE.Mesh(postGeo, postMat);
        poste.position.set(x + 0.14, 0.46, y + 0.14);
        const bombilla = new THREE.Mesh(lampGeo, lampMat);
        bombilla.position.set(x + 0.14, 0.94, y + 0.14);
        engine3d.worldGroup.add(poste);
        engine3d.worldGroup.add(bombilla);
      }
    }
  }
}

function actualizarPortal3D() {
  if (!engine3d.portalEffectGroup || !state.yo) return;
  const yo = state.yo;
  const t = tipoCasilla(yo.zona, yo.x, yo.y);
  if (t !== "portal") {
    engine3d.portalEffectGroup.visible = false;
    return;
  }
  const sal = direccionSalidaPortal(yo.zona, yo.x, yo.y);
  const px = yo.x + 0.5 + (sal ? sal.dx * 0.28 : 0);
  const pz = yo.y + 0.5 + (sal ? sal.dy * 0.28 : 0);
  engine3d.portalEffectGroup.visible = true;
  engine3d.portalEffectGroup.position.set(px, 0, pz);
  if (sal) {
    if (sal.dx === 1) engine3d.portalEffectGroup.rotation.y = -Math.PI / 2;
    else if (sal.dx === -1) engine3d.portalEffectGroup.rotation.y = Math.PI / 2;
    else if (sal.dy === 1) engine3d.portalEffectGroup.rotation.y = Math.PI;
    else engine3d.portalEffectGroup.rotation.y = 0;
  }
}

function actualizarMarcadorSuelo3D(yo) {
  if (!engine3d.markerGroup || !yo) return;
  engine3d.markerGroup.position.set(yo.x + 0.5, 0, yo.y + 0.5);
}

export function entrarInteriorCasa() {
  state.enInteriorCasa = true;
  if (typeof window.mostrarNivel === "function") {
    window.mostrarNivel(1);
  }
  actualizarEscena3D();
}

export function salirInteriorCasa() {
  state.enInteriorCasa = false;
  engine3d.inicializadoCamara = false;
  actualizarEscena3D();
}

function obtenerInteriorCasilla3D(zId, x, y, arte) {
  const info = resolverCasilla(zId, x, y);
  return info.interiorSrc || (arte && arte.interiorSrc) || (arte && arte.src) || "";
}

function setVisibilidadExterior3D(visible) {
  if (engine3d.worldGroup) engine3d.worldGroup.visible = visible;
  if (engine3d.markerGroup) engine3d.markerGroup.visible = visible;
  if (engine3d.portalEffectGroup && visible) {
    actualizarPortal3D();
  } else if (engine3d.portalEffectGroup) {
    engine3d.portalEffectGroup.visible = false;
  }
}

function actualizarVistaInterior(z, yo, tActual, arte) {
  const box = document.getElementById("vista3dImagenFrente");
  const img = document.getElementById("vista3dImagenFrenteImg");
  const tit = document.getElementById("vista3dImagenFrenteTitulo");
  const sub = document.getElementById("vista3dImagenFrenteSub");
  const btnSalir = document.getElementById("btnSalirInterior");
  const info = resolverCasilla(yo.zona, yo.x, yo.y);

  const mostrar = Boolean(state.enInteriorCasa && (info.esInteriorizable || esCasillaInterior(yo.zona, yo.x, yo.y, tActual)));
  if (btnSalir) btnSalir.classList.toggle("hidden", !mostrar);

  if (!mostrar) {
    setVisibilidadExterior3D(true);
    const canvas = document.getElementById("vista3dCanvas");
    if (canvas) canvas.style.visibility = "visible";
    if (box) {
      box.classList.add("hidden");
      box.style.display = "";
      box.style.pointerEvents = "none";
      box.style.zIndex = "4";
    }
    return false;
  }

  setVisibilidadExterior3D(false);
  const srcInterior = obtenerInteriorCasilla3D(yo.zona, yo.x, yo.y, arte);
  const tituloInterior = info.titulo || (arte && arte.titulo) || "Casa / Cantina";
  ocultarRespaldo2D();
  if (box) {
    box.classList.remove("hidden");
    box.style.display = "flex";
    box.style.pointerEvents = "auto";
    box.style.zIndex = "15";
  }
  if (img) {
    if (srcInterior) {
      img.onerror = () => {
        img.style.display = "none";
        if (sub) {
          sub.textContent = z.nombre + " · (" + yo.x + ", " + yo.y + ") — Interior sin imagen cargable";
        }
      };
      if (img.getAttribute("src") !== srcInterior) img.src = srcInterior;
      img.alt = tituloInterior;
      img.style.display = "block";
    } else {
      img.removeAttribute("src");
      img.style.display = "none";
    }
  }
  const canvas = document.getElementById("vista3dCanvas");
  if (canvas) canvas.style.visibility = "hidden";
  if (tit) tit.textContent = "Interior · " + tituloInterior;
  if (sub) sub.textContent = z.nombre + " · (" + yo.x + ", " + yo.y + ") — Vista interior sin perspectiva exterior";
  return true;
}

function calcularObjetivosCamara(px, pz, rumboObj) {
  if (engine3d.modoCamara === "elevada") {
    return {
      pos: new THREE.Vector3(
        px - rumboObj.dx * DISTANCIA_ATRAS_ELEVADA,
        ALTURA_ELEVADA,
        pz - rumboObj.dy * DISTANCIA_ATRAS_ELEVADA
      ),
      look: new THREE.Vector3(
        px + rumboObj.dx * 1.25,
        0.55,
        pz + rumboObj.dy * 1.25
      )
    };
  }
  return {
    pos: new THREE.Vector3(
      px - rumboObj.dx * RETROCESO_FPV,
      ALTURA_OJO_FPV,
      pz - rumboObj.dy * RETROCESO_FPV
    ),
    look: new THREE.Vector3(
      px + rumboObj.dx * 1.55,
      ALTURA_MIRADA_FPV - CAIDA_MIRADA_FPV,
      pz + rumboObj.dy * 1.55
    )
  };
}

export function actualizarEscena3D() {
  const yo = state.yo;
  if (!yo) return;
  const z = ZONAS[yo.zona] || ZONAS.villa;
  const tActual = tipoCasilla(yo.zona, yo.x, yo.y);
  const arte = obtenerArteCasilla(yo.zona, yo.x, yo.y, tActual);
  const rumboObj = VECTORES_RUMBO[engine3d.rumboIdx] || VECTORES_RUMBO[0];

  const badgeRumbo = document.getElementById("n1RumboBadge");
  if (badgeRumbo) badgeRumbo.textContent = "Rumbo: " + rumboObj.nombre;
  const lblCam = document.getElementById("lblModoCam3D");
  if (lblCam) lblCam.textContent = engine3d.modoCamara === "fpv" ? "A ras de calle" : "Elevada";
  const hudCoords = document.getElementById("hud3dCoords");
  if (hudCoords) hudCoords.textContent = "Pos (" + yo.x + ", " + yo.y + ") · " + z.nombre;

  const fx = yo.x + rumboObj.dx;
  const fy = yo.y + rumboObj.dy;
  const hudFrente = document.getElementById("hud3dFrente");
  if (hudFrente) {
    const tipoF = (fx >= 0 && fx <= 19 && fy >= 0 && fy <= 19) ? nombreTipoCasilla(tipoCasilla(yo.zona, fx, fy)) : "Borde / Portal";
    hudFrente.textContent = "Frente (" + rumboObj.codigo + "): " + tipoF;
  }

  const descEl = document.getElementById("n1PuntoDesc");
  if (descEl) {
    if (tActual === "portal") {
      const dest = obtenerDestinoPortalActual(yo.zona, yo.x, yo.y);
      descEl.textContent = dest.etiqueta + " — pulsa «Atravesar portal» o avanza hacia el arco.";
    } else {
      descEl.textContent = "Casilla " + nombreTipoCasilla(tActual) + " en " + z.nombre + ". Usa WASD/flechas para moverte y Z/X para girar.";
    }
  }

  if (actualizarVistaInterior(z, yo, tActual, arte)) {
    return;
  }

  if (!inicializarThreeSiHaceFalta()) {
    mostrarRespaldo2D(arte, tActual);
    return;
  }

  ocultarRespaldo2D();

  const rev = state._mapaRev || 0;
  const firmaMundo =
    yo.zona +
    "|" +
    rev +
    "|" +
    JSON.stringify(state.EDICIONES_MAPA) +
    "|" +
    JSON.stringify(state.IMAGENES_PUNTUALES || {});
  if (firmaMundo !== engine3d.ultFirmaMundo) {
    engine3d.ultFirmaMundo = firmaMundo;
    reconstruirMundo3D(yo.zona);
  }

  actualizarPortal3D();
  actualizarMarcadorSuelo3D(yo);

  const objetivos = calcularObjetivosCamara(yo.x + 0.5, yo.y + 0.5, rumboObj);
  if (!engine3d.inicializadoCamara) {
    engine3d.camPosActual.copy(objetivos.pos);
    engine3d.camLookActual.copy(objetivos.look);
    engine3d.inicializadoCamara = true;
  }
}

function arrancarBucleRender3D() {
  if (engine3d.animFrameId) cancelAnimationFrame(engine3d.animFrameId);
  const tick = () => {
    engine3d.animFrameId = requestAnimationFrame(tick);
    if (!engine3d.listo || !engine3d.renderer || !engine3d.scene || !engine3d.camera) return;

    const screenJuego = document.getElementById("screenJuego");
    if (!screenJuego || screenJuego.classList.contains("hidden")) return;

    const yo = state.yo;
    if (!yo) return;

    const tActualTick = tipoCasilla(yo.zona, yo.x, yo.y);
    const enIntTick = Boolean(state.enInteriorCasa && esCasillaInterior(yo.zona, yo.x, yo.y, tActualTick));
    if (engine3d.worldGroup) engine3d.worldGroup.visible = !enIntTick;
    if (engine3d.markerGroup) engine3d.markerGroup.visible = !enIntTick;
    if (enIntTick) return;

    const wrap = document.getElementById("vista3dContainer");
    const canvas = document.getElementById("vista3dCanvas");
    if (wrap && canvas) {
      const w = Math.max(260, wrap.clientWidth || 520);
      const h = Math.max(180, wrap.clientHeight || 270);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        engine3d.renderer.setSize(w, h, false);
        engine3d.camera.aspect = w / h;
        engine3d.camera.updateProjectionMatrix();
      }
    }

    const rumboObj = VECTORES_RUMBO[engine3d.rumboIdx] || VECTORES_RUMBO[0];
    const objetivos = calcularObjetivosCamara(yo.x + 0.5, yo.y + 0.5, rumboObj);

    engine3d.camPosActual.lerp(objetivos.pos, 0.18);
    engine3d.camLookActual.lerp(objetivos.look, 0.22);
    engine3d.camera.position.copy(engine3d.camPosActual);
    engine3d.camera.lookAt(engine3d.camLookActual);

    if (engine3d.portalEffectGroup && engine3d.portalEffectGroup.visible && engine3d.clock) {
      const t = engine3d.clock.getElapsedTime();
      if (engine3d.portalMesh) {
        engine3d.portalMesh.material.opacity = 0.35 + Math.sin(t * 4) * 0.14;
      }
      if (engine3d.portalParticles) {
        engine3d.portalParticles.rotation.y = t * 1.4;
      }
    }

    engine3d.renderer.render(engine3d.scene, engine3d.camera);
  };
  tick();
}
