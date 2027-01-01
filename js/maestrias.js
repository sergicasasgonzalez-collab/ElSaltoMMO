import { state, normalizarFichaJugador } from "./state.js";

// Definición extensible de maestrías en cascada con soporte para:
// - `tipoMaestria`: "principal" | "secundaria" | "oficio"
// - `padre`: propagación de puntos en cascada
// - `xpPorNivel`: puntos necesarios por nivel
// - `desbloqueo`: "primera_victoria" | "victoria_enemigo" | "mision_forja" | "primera_recoleccion" | "tala" | "mineria" | "exploracion_zonas"
// - `imagen` / `iconoSrc`: ruta o data-URL de imagen personalizada para la medalla
// - `fases`: hitos y bonus
export const MAESTRIAS_DEF = {
  cazador: {
    id: "cazador",
    nombre: "Cazador",
    rama: "Combate",
    tipoMaestria: "principal",
    padre: null,
    desbloqueo: "primera_victoria",
    xpPorNivel: 10,
    imagen: "",
    acento: "#f59e0b",
    descripcion: "Maestría principal de caza. Se desbloquea al derrotar a tu primer enemigo y sube en cascada.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% daño vs criaturas", multDanoGeneral: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% daño vs criaturas", multDanoGeneral: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs criaturas", multDanoGeneral: 0.35 },
      { nivel: 30, label: "Fase 4", bonusTxt: "+50% daño vs criaturas", multDanoGeneral: 0.50 },
      { nivel: 40, label: "Fase 5", bonusTxt: "+65% daño vs criaturas", multDanoGeneral: 0.65 },
      { nivel: 50, label: "Fase 6", bonusTxt: "+80% daño vs criaturas", multDanoGeneral: 0.80 },
      { nivel: 60, label: "Fase 7", bonusTxt: "+90% daño vs criaturas", multDanoGeneral: 0.90 }
    ]
  },
  cazador_escarabajo_fuego: {
    id: "cazador_escarabajo_fuego",
    nombre: "Escarabajo de Fuego",
    rama: "Combate",
    tipoMaestria: "secundaria",
    padre: "cazador",
    desbloqueo: "victoria_enemigo",
    xpPorNivel: 5,
    imagen: "",
    acento: "#f97316",
    matchEnemigo: (en) => {
      const id = String(en?.id || "").toLowerCase();
      const nom = String(en?.nombre || "").toLowerCase();
      return id.includes("escarabajo_fuego") || id.includes("escarabajo-fuego") || nom.includes("escarabajo de fuego");
    },
    descripcion: "Maestría secundaria del bosque para Escarabajo de Fuego. Suma +1 en cascada a Cazador.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.35 },
      { nivel: 30, label: "Fase 4", bonusTxt: "+50% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.50 },
      { nivel: 40, label: "Fase 5", bonusTxt: "+65% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.65 },
      { nivel: 50, label: "Fase 6", bonusTxt: "+80% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.80 },
      { nivel: 60, label: "Fase 7", bonusTxt: "+90% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.90 }
    ]
  },
  cazador_escarabajo_chispa: {
    id: "cazador_escarabajo_chispa",
    nombre: "Escarabajo de Chispa",
    rama: "Combate",
    tipoMaestria: "secundaria",
    padre: "cazador",
    desbloqueo: "victoria_enemigo",
    xpPorNivel: 5,
    imagen: "",
    acento: "#eab308",
    matchEnemigo: (en) => {
      const id = String(en?.id || "").toLowerCase();
      const nom = String(en?.nombre || "").toLowerCase();
      return id.includes("escarabajo_chispa") || id.includes("escarabajo-chispa") || nom.includes("escarabajo de chispa");
    },
    descripcion: "Maestría secundaria de dunas para Escarabajo de Chispa. Suma +1 en cascada a Cazador.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.35 },
      { nivel: 30, label: "Fase 4", bonusTxt: "+50% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.50 },
      { nivel: 40, label: "Fase 5", bonusTxt: "+65% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.65 },
      { nivel: 50, label: "Fase 6", bonusTxt: "+80% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.80 },
      { nivel: 60, label: "Fase 7", bonusTxt: "+90% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.90 }
    ]
  },
  cazador_escorpion_voltio: {
    id: "cazador_escorpion_voltio",
    nombre: "Escorpión de Voltio",
    rama: "Combate",
    tipoMaestria: "secundaria",
    padre: "cazador",
    desbloqueo: "victoria_enemigo",
    xpPorNivel: 5,
    imagen: "",
    acento: "#38bdf8",
    matchEnemigo: (en) => {
      const id = String(en?.id || "").toLowerCase();
      const nom = String(en?.nombre || "").toLowerCase();
      return id.includes("escorpion_voltio") || id.includes("escorpion-voltio") || nom.includes("escorpión de voltio") || nom.includes("escorpion de voltio");
    },
    descripcion: "Maestría secundaria de dunas para Escorpión de Voltio. Suma +1 en cascada a Cazador.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% daño vs Escorpión de Voltio", multDanoObjetivo: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% daño vs Escorpión de Voltio", multDanoObjetivo: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escorpión de Voltio", multDanoObjetivo: 0.35 },
      { nivel: 30, label: "Fase 4", bonusTxt: "+50% daño vs Escorpión de Voltio", multDanoObjetivo: 0.50 },
      { nivel: 40, label: "Fase 5", bonusTxt: "+65% daño vs Escorpión de Voltio", multDanoObjetivo: 0.65 },
      { nivel: 50, label: "Fase 6", bonusTxt: "+80% daño vs Escorpión de Voltio", multDanoObjetivo: 0.80 },
      { nivel: 60, label: "Fase 7", bonusTxt: "+90% daño vs Escorpión de Voltio", multDanoObjetivo: 0.90 }
    ]
  },
  cazador_murcielago_peludo: {
    id: "cazador_murcielago_peludo",
    nombre: "Murciélago Peludo",
    rama: "Combate",
    tipoMaestria: "secundaria",
    padre: "cazador",
    desbloqueo: "victoria_enemigo",
    xpPorNivel: 5,
    imagen: "",
    acento: "#a78bfa",
    esNocturna: true,
    matchEnemigo: (en) => {
      const id = String(en?.id || "").toLowerCase();
      const nom = String(en?.nombre || "").toLowerCase();
      return id.includes("murcielago_peludo") || id.includes("murcielago-peludo") || nom.includes("murciélago peludo") || nom.includes("murcielago peludo");
    },
    descripcion: "Maestría secundaria nocturna para Murciélago Peludo. Suma +1 en cascada a Cazador.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% daño vs Murciélago Peludo", multDanoObjetivo: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% daño vs Murciélago Peludo", multDanoObjetivo: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Murciélago Peludo", multDanoObjetivo: 0.35 },
      { nivel: 30, label: "Fase 4", bonusTxt: "+50% daño vs Murciélago Peludo", multDanoObjetivo: 0.50 },
      { nivel: 40, label: "Fase 5", bonusTxt: "+65% daño vs Murciélago Peludo", multDanoObjetivo: 0.65 },
      { nivel: 50, label: "Fase 6", bonusTxt: "+80% daño vs Murciélago Peludo", multDanoObjetivo: 0.80 },
      { nivel: 60, label: "Fase 7", bonusTxt: "+90% daño vs Murciélago Peludo", multDanoObjetivo: 0.90 }
    ]
  },
  forjador: {
    id: "forjador",
    nombre: "Aprendiz de Forja",
    rama: "Oficios",
    tipoMaestria: "oficio",
    padre: null,
    desbloqueo: "mision_forja",
    xpPorNivel: 5,
    imagen: "",
    acento: "#fb923c",
    descripcion: "Cada nivel equivale a 5 productos forjados. Nv.2: Hacha y Pico · Nv.3: Cuchillo de recolector · Nv.4: Fusión en yunque.",
    fases: [
      { nivel: 2, label: "Herramientas", bonusTxt: "Desbloquea Hacha de leñador y Pico de minería", bonusPct: 5 },
      { nivel: 3, label: "Recolección", bonusTxt: "Desbloquea Cuchillo de recolector (bono opcional)", bonusPct: 10 },
      { nivel: 4, label: "Fusión", bonusTxt: "Desbloquea Fusión en yunque (2 iguales -> +1 nivel)", bonusPct: 15 }
    ]
  },
  recolector: {
    id: "recolector",
    nombre: "Recolector",
    rama: "Oficios",
    tipoMaestria: "principal",
    padre: null,
    desbloqueo: "primera_recoleccion",
    xpPorNivel: 8,
    imagen: "",
    acento: "#34d399",
    descripcion: "Maestría principal de recolección. Recibe propagación en cascada de sus secundarias.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de recolección listos para ampliar" }
    ]
  },
  lenador: {
    id: "lenador",
    nombre: "Leñador",
    rama: "Oficios",
    tipoMaestria: "secundaria",
    padre: "recolector",
    desbloqueo: "tala",
    xpPorNivel: 5,
    imagen: "",
    acento: "#a3e635",
    descripcion: "Maestría secundaria de tala de madera. Suma +1 en cascada a Recolector.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de tala listos para ampliar" }
    ]
  },
  mineria: {
    id: "mineria",
    nombre: "Minería",
    rama: "Oficios",
    tipoMaestria: "secundaria",
    padre: "recolector",
    desbloqueo: "mineria",
    xpPorNivel: 5,
    imagen: "",
    acento: "#94a3b8",
    descripcion: "Maestría secundaria de extracción de piedra y menas. Suma +1 en cascada a Recolector.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de minería listos para ampliar" }
    ]
  },
  explorador: {
    id: "explorador",
    nombre: "Explorador",
    rama: "Exploración",
    tipoMaestria: "principal",
    padre: null,
    desbloqueo: "exploracion_zonas",
    xpPorNivel: 5,
    imagen: "",
    acento: "#38bdf8",
    descripcion: "Inicia en Nivel 0. Con 5/5 zonas 20×20 desbloquea Nivel 1 (5/10) y el Mapa (Nv.3). Al llegar a 10/10 zonas 20×20 diferentes sube a Nivel 2.",
    fases: [
      { nivel: 1, label: "Mapa (Nv.3)", bonusTxt: "5/5 zonas · Desbloquea el modal de Mapa" },
      { nivel: 2, label: "Cartógrafo", bonusTxt: "10/10 zonas 20×20 diferentes · Nivel 2" }
    ]
  },
  explorador_bosques: {
    id: "explorador_bosques",
    nombre: "Explorador de Bosques",
    rama: "Exploración",
    tipoMaestria: "secundaria",
    padre: "explorador",
    desbloqueo: "exploracion_bosques",
    xpPorNivel: 5,
    metaZonas: 5,
    bioma: "bosques",
    imagen: "",
    acento: "#4ade80",
    descripcion: "Inicia en Nivel 0. Al visitar 5/5 zonas de bosque sube a Nivel 1 y propaga en cascada a Explorador.",
    fases: [
      { nivel: 1, label: "Fase 1", bonusTxt: "5/5 zonas de bosque exploradas" }
    ]
  },
  explorador_desiertos: {
    id: "explorador_desiertos",
    nombre: "Explorador de Desiertos",
    rama: "Exploración",
    tipoMaestria: "secundaria",
    padre: "explorador",
    desbloqueo: "exploracion_desiertos",
    xpPorNivel: 5,
    metaZonas: 5,
    bioma: "desiertos",
    imagen: "",
    acento: "#facc15",
    descripcion: "Inicia en Nivel 0. Al visitar 5/5 zonas de dunas sube a Nivel 1 y propaga en cascada a Explorador.",
    fases: [
      { nivel: 1, label: "Fase 1", bonusTxt: "5/5 zonas de dunas exploradas" }
    ]
  },
  explorador_villas: {
    id: "explorador_villas",
    nombre: "Explorador de Villas",
    rama: "Exploración",
    tipoMaestria: "secundaria",
    padre: "explorador",
    desbloqueo: "exploracion_villas",
    xpPorNivel: 3,
    metaZonas: 3,
    bioma: "villas",
    imagen: "",
    acento: "#60a5fa",
    descripcion: "Inicia en Nivel 0. Al visitar 3/3 zonas de villas sube a Nivel 1 y propaga en cascada a Explorador.",
    fases: [
      { nivel: 1, label: "Fase 1", bonusTxt: "3/3 zonas de villas exploradas" }
    ]
  }
};

export const IMAGENES_MAESTRIAS = {};

export function establecerImagenMaestria(clave, src) {
  if (!clave) return;
  const limpia = String(src || "").trim();
  if (limpia) IMAGENES_MAESTRIAS[clave] = limpia;
  else delete IMAGENES_MAESTRIAS[clave];
  if (document.getElementById("maestriasModal") && !document.getElementById("maestriasModal").classList.contains("hidden")) {
    pintarMaestriasModal();
  }
}

export function obtenerImagenMaestria(def) {
  if (!def) return "";
  const id = def.id;
  const yoImgs = state?.yo?.maestrias?.imagenes;
  if (yoImgs && typeof yoImgs === "object" && yoImgs[id]) return String(yoImgs[id]).trim();
  if (IMAGENES_MAESTRIAS[id]) return String(IMAGENES_MAESTRIAS[id]).trim();
  if (def.imagen) return String(def.imagen).trim();
  if (def.iconoSrc) return String(def.iconoSrc).trim();
  return "";
}

function asegurarMaestriasJugador(yo) {
  if (!yo || typeof yo !== "object") return null;
  if (!yo.maestrias || typeof yo.maestrias !== "object") {
    yo.maestrias = { contadores: {}, imagenes: {}, desbloqueadas: {}, zonasBioma: {} };
  }
  if (!yo.maestrias.contadores || typeof yo.maestrias.contadores !== "object") {
    yo.maestrias.contadores = {};
  }
  if (!yo.maestrias.imagenes || typeof yo.maestrias.imagenes !== "object") {
    yo.maestrias.imagenes = {};
  }
  if (!yo.maestrias.desbloqueadas || typeof yo.maestrias.desbloqueadas !== "object") {
    yo.maestrias.desbloqueadas = {};
  }
  if (!yo.maestrias.zonasBioma || typeof yo.maestrias.zonasBioma !== "object") {
    yo.maestrias.zonasBioma = { bosques: [], desiertos: [], villas: [] };
  }
  return yo.maestrias;
}

export function obtenerProgresoExplorador(yo, umbralZonas = 5) {
  const zonas = Array.isArray(yo?.zonasExploradas) ? yo.zonasExploradas : [];
  const unicas = new Set(
    zonas.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean)
  );
  // Política acordada: la villa cuenta de base (1/5) al empezar
  unicas.add("villa");
  const total = unicas.size;
  const metaNv1 = Math.max(1, Number(umbralZonas) || 5); // 5
  const metaNv2 = metaNv1 * 2; // 10 zonas 20x20 diferentes para Nivel 2

  let nivel = 0;
  let pct = 0;
  let texto = `${Math.min(total, metaNv1)}/${metaNv1}`;
  let tramoTexto = `Para Nv.1: ${Math.min(total, metaNv1)}/${metaNv1}`;

  if (total < metaNv1) {
    nivel = 0;
    pct = Math.min(100, Math.round((total / metaNv1) * 100));
    texto = `${total}/${metaNv1}`;
    tramoTexto = `Para Nv.1: ${total}/${metaNv1}`;
  } else if (total < metaNv2) {
    nivel = 1;
    const enTramo = total - metaNv1; // 0..5 dentro del tramo 5/10 -> 10/10
    pct = Math.min(100, Math.round((enTramo / metaNv1) * 100));
    texto = `${total}/${metaNv2}`;
    tramoTexto = `Nv.1 (${total}/${metaNv2} zonas · faltan ${metaNv2 - total} para Nv.2)`;
  } else {
    nivel = 2;
    pct = 100;
    texto = `${metaNv2}/${metaNv2}`;
    tramoTexto = `Nivel 2 alcanzado (${total}/${metaNv2} zonas)`;
  }

  return {
    total,
    meta: metaNv1,
    metaNv1,
    metaNv2,
    nivel,
    pct,
    texto,
    tramoTexto,
    completado: total >= metaNv1,
    nivel2Alcanzado: total >= metaNv2
  };
}

export function obtenerProgresoBiomaExplorador(yo, claveMaestria) {
  const def = MAESTRIAS_DEF[claveMaestria];
  const m = asegurarMaestriasJugador(yo);
  const bioma = def?.bioma || (
    claveMaestria === "explorador_bosques" ? "bosques"
      : claveMaestria === "explorador_desiertos" ? "desiertos"
      : "villas"
  );
  const meta = Math.max(1, Number(def?.metaZonas) || (bioma === "villas" ? 3 : 5));
  const lista = Array.isArray(m?.zonasBioma?.[bioma]) ? m.zonasBioma[bioma] : [];
  const unicas = new Set(lista.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean));
  const total = unicas.size;
  const completado = total >= meta;
  const nivel = completado ? 1 : 0;
  return {
    bioma,
    total,
    meta,
    nivel,
    pct: completado ? 100 : Math.min(100, Math.round((total / meta) * 100)),
    texto: `${Math.min(total, meta)}/${meta}`,
    completado
  };
}

export function estaMaestriaDesbloqueada(yo, clave, puntosOverride = null) {
  const def = MAESTRIAS_DEF[clave];
  if (!def) return false;
  const m = asegurarMaestriasJugador(yo);
  if (clave === "explorador") {
    return obtenerProgresoExplorador(yo, 5).completado;
  }
  if (clave === "explorador_bosques" || clave === "explorador_desiertos" || clave === "explorador_villas") {
    return obtenerProgresoBiomaExplorador(yo, clave).completado;
  }
  const puntos = puntosOverride !== null
    ? Math.max(0, Number(puntosOverride) || 0)
    : Math.max(0, Number(m?.contadores?.[clave]) || 0);
  if (puntos > 0) return true;
  return Boolean(m?.desbloqueadas?.[clave]);
}

export function calcularNivelMaestria(puntos, xpPorNivel = 5, desbloqueada = null) {
  const p = Math.max(0, Number(puntos) || 0);
  const paso = Math.max(1, Number(xpPorNivel) || 5);
  const estaActiva = desbloqueada === null ? p > 0 : (Boolean(desbloqueada) || p > 0);
  if (!estaActiva) {
    return {
      nivel: 0,
      enNivel: 0,
      paso,
      pct: 0,
      bloqueada: true
    };
  }
  const nivel = Math.floor(p / paso) + 1;
  const enNivel = p % paso;
  return {
    nivel,
    enNivel,
    paso,
    pct: Math.round((enNivel / paso) * 100),
    bloqueada: false
  };
}

export function obtenerFaseActiva(def, nivel) {
  const fases = Array.isArray(def?.fases) ? def.fases : [];
  let activa = null;
  for (const f of fases) {
    if (nivel >= Number(f.nivel || 0)) activa = f;
  }
  return activa;
}

export function obtenerSiguienteFase(def, nivel) {
  const fases = Array.isArray(def?.fases) ? def.fases : [];
  return fases.find((f) => nivel < Number(f.nivel || 0)) || null;
}

const _toastQueue = [];
let _toastActivo = false;

function asegurarEstilosToastMaestria() {
  if (document.getElementById("maestriaToastStyle")) return;
  const st = document.createElement("style");
  st.id = "maestriaToastStyle";
  st.textContent = `
    #maestriaToastContainer {
      position: fixed;
      right: 18px;
      bottom: 18px;
      z-index: 10050;
      display: flex;
      flex-direction: column;
      gap: 8px;
      pointer-events: none;
    }
    .maestria-toast {
      min-width: 260px;
      max-width: 360px;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 12px;
      background: rgba(15, 23, 42, 0.96);
      border: 1px solid #f59e0b;
      box-shadow: 0 12px 30px rgba(0, 0, 0, 0.55);
      color: #f8fafc;
      cursor: pointer;
      pointer-events: auto;
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 220ms ease, transform 220ms ease, border-color 160ms ease, filter 160ms ease;
    }
    .maestria-toast:hover {
      filter: brightness(1.08);
      transform: translateY(-2px);
    }
    .maestria-toast.show {
      opacity: 1;
      transform: translateY(0);
    }
    .maestria-toast-icon {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      border: 2px solid #f59e0b;
      background: rgba(30, 41, 59, 0.95);
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      flex-shrink: 0;
      font-size: 20px;
    }
    .maestria-toast-icon img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .maestria-toast-kicker {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #fbbf24;
      font-weight: 700;
    }
    .maestria-toast-title {
      font-size: 14px;
      font-weight: 700;
      line-height: 1.25;
    }
    .maestria-toast-sub {
      font-size: 12px;
      color: #cbd5e1;
      margin-top: 2px;
    }
  `;
  document.head.appendChild(st);
}

function procesarColaToastMaestria() {
  if (_toastActivo || _toastQueue.length === 0) return;
  _toastActivo = true;
  asegurarEstilosToastMaestria();

  let cont = document.getElementById("maestriaToastContainer");
  if (!cont) {
    cont = document.createElement("div");
    cont.id = "maestriaToastContainer";
    document.body.appendChild(cont);
  }

  const item = _toastQueue.shift();
  const def = MAESTRIAS_DEF[item.clave] || null;
  const imgSrc = def ? obtenerImagenMaestria(def) : "";
  const acento = (def && def.acento) || "#f59e0b";
  const glifo = obtenerGlifoMaestria(item.clave);

  const toast = document.createElement("div");
  toast.className = "maestria-toast";
  toast.style.borderColor = acento;
  toast.setAttribute("role", "button");
  toast.setAttribute("tabindex", "0");
  toast.title = "Clic para ver en Maestrías";
  toast.innerHTML = `
    <div class="maestria-toast-icon" style="border-color:${escaparAttr(acento)};">
      ${imgSrc
        ? `<img src="${escaparAttr(imgSrc)}" alt="${escaparAttr(item.nombre)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><span style="display:none;color:${escaparAttr(acento)};">${glifo}</span>`
        : `<span style="color:${escaparAttr(acento)};">${glifo}</span>`
      }
    </div>
    <div>
      <div class="maestria-toast-kicker" style="color:${escaparAttr(acento)};">${escaparAttr(item.kicker || "Maestría desbloqueada")}</div>
      <div class="maestria-toast-title">${escaparAttr(item.nombre)}</div>
      ${item.sub ? `<div class="maestria-toast-sub">${escaparAttr(item.sub)}</div>` : ""}
    </div>
  `;

  const abrirDesdeToast = () => {
    abrirMaestriasModal();
    if (item.clave && MAESTRIAS_DEF[item.clave]) {
      abrirDetalleMaestriaModal(item.clave);
    }
  };
  toast.addEventListener("click", abrirDesdeToast);
  toast.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      abrirDesdeToast();
    }
  });

  cont.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.remove();
      _toastActivo = false;
      procesarColaToastMaestria();
    }, 240);
  }, 4200);
}

export function mostrarToastMaestria(clave, titulo, sub = "", kicker = "Maestría desbloqueada") {
  if (typeof document === "undefined" || !document.body) return;
  _toastQueue.push({ clave, nombre: titulo, sub, kicker });
  procesarColaToastMaestria();
}

export function desbloquearMaestria(clave, opciones = {}) {
  normalizarFichaJugador();
  const yo = opciones.jugador || state.yo;
  const def = MAESTRIAS_DEF[clave];
  if (!yo || !def) return { desbloqueadaAhora: false, nivel: 0 };

  const m = asegurarMaestriasJugador(yo);
  const yaEstaba = Boolean(m.desbloqueadas[clave]) || (Number(m.contadores[clave]) || 0) > 0;
  m.desbloqueadas[clave] = true;

  const puntos = Math.max(0, Number(m.contadores[clave]) || 0);
  const nivelActual = calcularNivelMaestria(puntos, def.xpPorNivel, true).nivel;

  if (!yaEstaba && opciones.silencioso !== true) {
    mostrarToastMaestria(
      clave,
      def.nombre,
      opciones.sub || "Nivel 1 desbloqueado",
      opciones.kicker || "Maestría desbloqueada"
    );
    if (typeof window.logMensaje === "function") {
      window.logMensaje(
        "Maestría",
        "¡Desbloqueaste <strong>" + def.nombre + "</strong> (Nv. " + nivelActual + ")!"
      );
    }
  }

  refrescarBadgeMaestrias();
  return { desbloqueadaAhora: !yaEstaba, nivel: nivelActual };
}

export function sumarMaestriaCascada(yo, clave, cantidad = 1, visitados = new Set()) {
  if (!yo || !clave || visitados.has(clave)) return [];
  visitados.add(clave);

  const def = MAESTRIAS_DEF[clave];
  if (!def) return [];

  // Explorador se rige estrictamente por zonas 20x20 únicas (5 -> Nv.1, 10 -> Nv.2)
  if (clave === "explorador") return [];

  const m = asegurarMaestriasJugador(yo);
  const paso = Math.max(1, Number(def.xpPorNivel) || 5);
  const puntosAntes = Math.max(0, Number(m.contadores[clave]) || 0);
  const desblAntes = Boolean(m.desbloqueadas[clave]) || puntosAntes > 0;
  const nivelAntes = calcularNivelMaestria(puntosAntes, paso, desblAntes).nivel;

  const inc = Math.max(1, Number(cantidad) || 1);
  const puntosDespues = puntosAntes + inc;
  m.contadores[clave] = puntosDespues;
  m.desbloqueadas[clave] = true;

  const nivelDespues = calcularNivelMaestria(puntosDespues, paso, true).nivel;
  const eventos = [];

  const desbloqueoInicial = !desblAntes && nivelDespues >= 1;
  if (desbloqueoInicial) {
    mostrarToastMaestria(
      clave,
      def.nombre,
      "Nivel 1 desbloqueado",
      "Maestría desbloqueada"
    );
  }

  if (nivelDespues > nivelAntes) {
    const fasesNuevas = (def.fases || []).filter(
      (f) => nivelAntes < Number(f.nivel || 0) && nivelDespues >= Number(f.nivel || 0)
    );
    eventos.push({
      clave,
      nombre: def.nombre,
      nivelAnterior: nivelAntes,
      nivel: nivelDespues,
      desbloqueoInicial,
      fasesNuevas
    });
  }

  if (def.padre) {
    eventos.push(...sumarMaestriaCascada(yo, def.padre, inc, visitados));
  }
  return eventos;
}

export function registrarAccionMaestria(clave, cantidad = 1) {
  normalizarFichaJugador();
  const yo = state.yo;
  if (!yo) return [];
  const eventos = sumarMaestriaCascada(yo, clave, cantidad);

  eventos.forEach((ev) => {
    const faseTxt = ev.fasesNuevas && ev.fasesNuevas.length
      ? (" · ¡Nueva fase: " + ev.fasesNuevas.map((f) => f.bonusTxt).join(", ") + "!")
      : "";
    if (typeof window.logMensaje === "function") {
      window.logMensaje(
        "Maestría",
        "<strong>" + ev.nombre + "</strong> sube a <strong>Nv. " + ev.nivel + "</strong>" + faseTxt
      );
    }
  });

  refrescarBadgeMaestrias();
  return eventos;
}

export function registrarVictoriaMaestria(enemigo) {
  if (!enemigo) return [];
  const eventos = [];

  const especificas = Object.values(MAESTRIAS_DEF).filter(
    (def) => typeof def.matchEnemigo === "function" && def.matchEnemigo(enemigo)
  );

  if (especificas.length > 0) {
    especificas.forEach((def) => {
      eventos.push(...registrarAccionMaestria(def.id, 1));
    });
  } else {
    eventos.push(...registrarAccionMaestria("cazador", 1));
  }
  return eventos;
}

export function registrarMisionForjaCompletada() {
  return desbloquearMaestria("forjador", {
    kicker: "Maestría desbloqueada",
    sub: "Tarea de forja completada · Nv. 1"
  });
}

export function registrarForjaMaestria(cantidad = 1, opciones = {}) {
  normalizarFichaJugador();
  const yo = opciones.jugador || state.yo;
  if (!yo) return [];
  const m = asegurarMaestriasJugador(yo);
  const yaDesbl = Boolean(m?.desbloqueadas?.forjador) || (Number(m?.contadores?.forjador) || 0) > 0;
  if (!yaDesbl && opciones.requiereMision !== true) {
    desbloquearMaestria("forjador", {
      jugador: yo,
      kicker: "Maestría desbloqueada",
      sub: "Base de forja desbloqueada · Nv. 1",
      silencioso: opciones.silencioso === true
    });
  }
  return registrarAccionMaestria("forjador", cantidad);
}

export function obtenerBonusOficioMaestria(yo, clave) {
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};
  const desbl = (m && m.desbloqueadas) || {};
  const def = MAESTRIAS_DEF[clave];
  if (!def) return { nivel: 0, bonusPct: 0, fase: null };
  const nivel = calcularNivelMaestria(cont[clave] || 0, def.xpPorNivel, desbl[clave]).nivel;
  const fase = obtenerFaseActiva(def, nivel);
  const bonusPct = fase && typeof fase.bonusPct === "number" ? fase.bonusPct : (nivel >= 5 ? 5 : 0);
  return { nivel, bonusPct, fase };
}

export function registrarRecoleccionMaestria(tipo = "general", cantidad = 1) {
  const t = String(tipo || "general").trim().toLowerCase();
  if (["tala", "madera", "bosque", "lenador", "leñador", "arbol", "árbol", "tronco"].includes(t)) {
    return registrarAccionMaestria("lenador", cantidad);
  }
  if (["mineria", "minería", "mina", "piedra", "mena", "mineral", "hierro", "cobre", "pico"].includes(t)) {
    return registrarAccionMaestria("mineria", cantidad);
  }
  return registrarAccionMaestria("recolector", cantidad);
}

function notificarDesbloqueoMapaNivel3(yo) {
  if (typeof window.refrescarBotonMapaNivel3 === "function") {
    try { window.refrescarBotonMapaNivel3(); } catch (_) {}
  }
  const candidatos = [
    "btnMapaNivel3",
    "btnMapa",
    "botonMapaNivel3",
    "mapaNivel3Btn",
    "mapaNivel3Wrap"
  ];
  for (const id of candidatos) {
    const el = document.getElementById(id);
    if (el) {
      el.classList.remove("hidden");
      el.removeAttribute("disabled");
    }
  }
  document.querySelectorAll("[data-mapa-nivel3], [data-requiere-explorador]").forEach((el) => {
    el.classList.remove("hidden");
    el.removeAttribute("disabled");
  });
  if (typeof window.dispatchEvent === "function" && typeof CustomEvent === "function") {
    window.dispatchEvent(new CustomEvent("elSalto:mapaNivel3Desbloqueado", { detail: { jugador: yo } }));
  }
}

export function registrarExploracionBiomaMaestria(bioma, zonaId) {
  normalizarFichaJugador();
  const yo = state.yo;
  if (!yo) return { eventos: [], progreso: null };
  const m = asegurarMaestriasJugador(yo);
  const b = String(bioma || "").trim().toLowerCase();
  const clave = b.includes("bosque") ? "explorador_bosques"
    : (b.includes("desierto") || b.includes("duna") ? "explorador_desiertos"
    : (b.includes("villa") || b.includes("ciudad") || b.includes("pueblo") ? "explorador_villas" : null));
  if (!clave) return { eventos: [], progreso: null };

  const def = MAESTRIAS_DEF[clave];
  const biomaKey = def.bioma;
  if (!Array.isArray(m.zonasBioma[biomaKey])) m.zonasBioma[biomaKey] = [];
  const zId = String(zonaId || `${biomaKey}_${m.zonasBioma[biomaKey].length + 1}`).trim().toLowerCase();
  if (zId && !m.zonasBioma[biomaKey].includes(zId)) {
    m.zonasBioma[biomaKey].push(zId);
  }

  const prog = obtenerProgresoBiomaExplorador(yo, clave);
  const eventos = [];
  const yaDesbl = Boolean(m.desbloqueadas[clave]);
  if (prog.completado && !yaDesbl) {
    m.desbloqueadas[clave] = true;
    m.contadores[clave] = 0;
    mostrarToastMaestria(
      clave,
      def.nombre,
      `${prog.texto} zonas · Nivel 1 desbloqueado`,
      "Maestría desbloqueada"
    );
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Maestría", "¡Desbloqueaste <strong>" + def.nombre + "</strong> (Nv. 1 · " + prog.texto + ")!");
    }
    eventos.push({ clave, nombre: def.nombre, nivelAnterior: 0, nivel: 1, desbloqueoInicial: true, fasesNuevas: [] });
  }
  refrescarBadgeMaestrias();
  return { eventos, progreso: prog };
}

export function registrarExploracionZonaMaestria(zonaId, umbralZonas = 5, bioma = "") {
  normalizarFichaJugador();
  const yo = state.yo;
  if (!yo) return { desbloqueadoMapa: false, totalZonas: 0, eventos: [] };

  const id = String(zonaId || "").trim().toLowerCase();
  if (!Array.isArray(yo.zonasExploradas)) yo.zonasExploradas = [];
  let nuevaZona = false;
  if (id && !yo.zonasExploradas.includes(id)) {
    yo.zonasExploradas.push(id);
    nuevaZona = true;
  }

  const prog = obtenerProgresoExplorador(yo, umbralZonas);
  const totalZonas = prog.total;
  const m = asegurarMaestriasJugador(yo);
  let eventos = [];
  let desbloqueadoMapa = Boolean(yo.mapaNivel3Desbloqueado);

  const nivelPrevio = Number(m._nivelExploradorPrevio || 0);

  if (prog.nivel >= 1 && nivelPrevio < 1) {
    m.desbloqueadas.explorador = true;
    m.contadores.explorador = 0;
    mostrarToastMaestria(
      "explorador",
      "Explorador",
      "5/10 zonas 20×20 · Nivel 1 desbloqueado",
      "Maestría desbloqueada"
    );
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Maestría", "¡Desbloqueaste <strong>Explorador</strong> (Nv. 1 · 5/10 zonas 20×20)!");
    }
    eventos.push({
      clave: "explorador",
      nombre: "Explorador",
      nivelAnterior: 0,
      nivel: 1,
      desbloqueoInicial: true,
      fasesNuevas: []
    });
  }

  if (prog.nivel >= 2 && nivelPrevio < 2) {
    m.desbloqueadas.explorador = true;
    m.contadores.explorador = Math.max(Number(m.contadores.explorador) || 0, MAESTRIAS_DEF.explorador.xpPorNivel || 5);
    mostrarToastMaestria(
      "explorador",
      "Explorador",
      "10/10 zonas 20×20 diferentes · Nivel 2 alcanzado",
      "Subida de maestría"
    );
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Maestría", "<strong>Explorador</strong> sube a <strong>Nv. 2</strong> (10/10 zonas 20×20)!");
    }
    eventos.push({
      clave: "explorador",
      nombre: "Explorador",
      nivelAnterior: 1,
      nivel: 2,
      desbloqueoInicial: false,
      fasesNuevas: []
    });
  }

  m._nivelExploradorPrevio = prog.nivel;

  if (prog.completado && !yo.mapaNivel3Desbloqueado) {
    yo.mapaNivel3Desbloqueado = true;
    desbloqueadoMapa = true;
    notificarDesbloqueoMapaNivel3(yo);
  }

  if (bioma) {
    const resBioma = registrarExploracionBiomaMaestria(bioma, id);
    if (resBioma?.eventos?.length) eventos.push(...resBioma.eventos);
  }

  if (nuevaZona) {
    refrescarBadgeMaestrias();
  }
  return { desbloqueadoMapa, totalZonas, eventos };
}

export function obtenerBonusCombateMaestria(yo, enemigo) {
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};
  const desbl = (m && m.desbloqueadas) || {};

  let multExtra = 0;
  const fuentes = [];

  const defCazador = MAESTRIAS_DEF.cazador;
  if (defCazador) {
    const nv = calcularNivelMaestria(cont.cazador || 0, defCazador.xpPorNivel, desbl.cazador).nivel;
    const fase = obtenerFaseActiva(defCazador, nv);
    if (fase && fase.multDanoGeneral) {
      multExtra += Number(fase.multDanoGeneral);
      fuentes.push(defCazador.nombre + " (" + fase.bonusTxt + ")");
    }
  }

  Object.values(MAESTRIAS_DEF).forEach((def) => {
    if (typeof def.matchEnemigo !== "function" || !def.matchEnemigo(enemigo)) return;
    const nv = calcularNivelMaestria(cont[def.id] || 0, def.xpPorNivel, desbl[def.id]).nivel;
    const fase = obtenerFaseActiva(def, nv);
    if (fase && fase.multDanoObjetivo) {
      multExtra += Number(fase.multDanoObjetivo);
      fuentes.push(def.nombre + " (" + fase.bonusTxt + ")");
    }
  });

  return { multiplicador: 1 + multExtra, bonusPct: Math.round(multExtra * 100), fuentes };
}

function obtenerTierMedalla(nivel) {
  const nv = Number(nivel) || 0;
  if (nv <= 0) return { nombre: "Bloqueada", borde: "#475569", halo: "rgba(71,85,105,0.12)" };
  if (nv >= 15) return { nombre: "Mítica", borde: "#34d399", halo: "rgba(52,211,153,0.28)" };
  if (nv >= 10) return { nombre: "Oro", borde: "#fbbf24", halo: "rgba(251,191,36,0.28)" };
  if (nv >= 5)  return { nombre: "Plata", borde: "#cbd5e1", halo: "rgba(203,213,225,0.24)" };
  return { nombre: "Bronce", borde: "#d97706", halo: "rgba(217,119,6,0.22)" };
}

function escaparAttr(val) {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function obtenerGlifoMaestria(id) {
  if (id === "forjador") return "⚒";
  if (id === "recolector") return "🌿";
  if (id === "lenador") return "🪓";
  if (id === "mineria") return "⛏";
  if (id === "cazador_escarabajo_fuego") return "🪲";
  if (id === "cazador_escarabajo_chispa") return "⚡";
  if (id === "cazador_escorpion_voltio") return "🦂";
  if (id === "cazador_murcielago_peludo") return "🦇";
  if (id === "explorador") return "🧭";
  if (id === "explorador_bosques") return "🌲";
  if (id === "explorador_desiertos") return "🏜";
  if (id === "explorador_villas") return "🏘";
  return "🏹";
}

function renderMedallaMaestriaHtml(def, nivel, compacta = false) {
  const tier = obtenerTierMedalla(nivel);
  const acento = def.acento || tier.borde;
  const imgSrc = obtenerImagenMaestria(def);
  const glifo = obtenerGlifoMaestria(def.id);
  const bloqueadaCls = (nivel <= 0 ? " bloqueada" : "") + (compacta ? " compacta" : "");

  const centroVisual = imgSrc
    ? `<img class="medalla-custom-img" src="${escaparAttr(imgSrc)}" alt="${escaparAttr(def.nombre)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
       <span class="medalla-fallback-glyph" style="display:none;color:${escaparAttr(acento)};">✦</span>`
    : `<span class="medalla-fallback-glyph" style="color:${escaparAttr(acento)};">${glifo}</span>`;

  return `
    <div class="medalla-wrap${bloqueadaCls}" style="--medalla-borde:${escaparAttr(tier.borde)};--medalla-halo:${escaparAttr(tier.halo)};" title="${escaparAttr(def.nombre)} · Tier ${tier.nombre} · Nv. ${nivel}">
      <div class="medalla-cinta" aria-hidden="true"></div>
      <div class="medalla-disco">
        ${centroVisual}
      </div>
      <div class="medalla-nivel">Nv.${nivel}</div>
    </div>
  `;
}

let _ramaActivaModal = "Todas";
let _maestriaDetalleId = null;

export function cerrarDetalleMaestriaModal() {
  _maestriaDetalleId = null;
  const modal = document.getElementById("maestriaDetalleModal");
  if (modal) modal.classList.add("hidden");
}

export function abrirDetalleMaestriaModal(id) {
  if (!id || !MAESTRIAS_DEF[id]) return;
  _maestriaDetalleId = id;
  pintarDetalleMaestriaModal();
  const modal = document.getElementById("maestriaDetalleModal");
  if (modal) {
    modal.style.zIndex = "10020";
    modal.classList.remove("hidden");
  }
}

export function toggleMaestriaDetalle(id) {
  if (!id) return;
  if (_maestriaDetalleId === id) cerrarDetalleMaestriaModal();
  else abrirDetalleMaestriaModal(id);
}

function asegurarModalDetalleMaestria() {
  let modal = document.getElementById("maestriaDetalleModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "maestriaDetalleModal";
    modal.className = "mercado-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => {
      if (e.target === modal) cerrarDetalleMaestriaModal();
    });
    modal.innerHTML = `
      <div class="modal-card" style="width:min(540px,94vw);max-width:94vw;">
        <div class="modal-header-bar">
          <div>
            <h3 id="maestriaDetalleTitulo" class="accent" style="margin:0;">Detalle de Maestría</h3>
            <div id="maestriaDetalleSub" class="muted" style="font-size:12px;"></div>
          </div>
          <button type="button" class="mini-btn" onclick="cerrarDetalleMaestriaModal()">Cerrar</button>
        </div>
        <div id="maestriaDetalleContenido"></div>
      </div>
    `;
    document.body.appendChild(modal);
  } else if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  return modal;
}

export function pintarDetalleMaestriaModal() {
  if (!_maestriaDetalleId || !MAESTRIAS_DEF[_maestriaDetalleId]) return;
  asegurarModalDetalleMaestria();
  normalizarFichaJugador();
  const yo = state.yo || {};
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};
  const desblMap = (m && m.desbloqueadas) || {};

  const def = MAESTRIAS_DEF[_maestriaDetalleId];
  const puntos = Math.max(0, Number(cont[def.id]) || 0);
  const progExpDet = def.id === "explorador" ? obtenerProgresoExplorador(yo, 5) : null;
  const progBiomaDet = (def.id === "explorador_bosques" || def.id === "explorador_desiertos" || def.id === "explorador_villas")
    ? obtenerProgresoBiomaExplorador(yo, def.id)
    : null;

  const desbl = progExpDet
    ? progExpDet.completado
    : (progBiomaDet ? progBiomaDet.completado : (Boolean(desblMap[def.id]) || puntos > 0));
  const progBase = calcularNivelMaestria(puntos, def.xpPorNivel, desbl);
  const nivelFinal = progExpDet ? progExpDet.nivel : (progBiomaDet ? progBiomaDet.nivel : progBase.nivel);

  const faseAct = obtenerFaseActiva(def, nivelFinal);
  const faseSig = obtenerSiguienteFase(def, nivelFinal);
  const tipoLabel = def.tipoMaestria === "principal"
    ? "Principal"
    : (def.tipoMaestria === "secundaria" ? "Secundaria" : "Oficio");
  const padreTxt = def.padre && MAESTRIAS_DEF[def.padre]
    ? (" · Cascada → " + MAESTRIAS_DEF[def.padre].nombre)
    : "";

  const fasesHtml = (def.fases || []).map((f) => {
    const desblFase = nivelFinal >= f.nivel;
    const color = desblFase ? "#34d399" : "#94a3b8";
    return '<span class="pill" style="font-size:11px;border-color:' + color + ';color:' + color + ';">' +
      f.label + ' (Nv.' + f.nivel + '): ' + f.bonusTxt +
    '</span>';
  }).join("");

  const estadoTxt = progExpDet
    ? (`Zonas 20×20: ${progExpDet.texto} · ${progExpDet.tramoTexto}` + (progExpDet.completado ? " · Mapa Nv.3 desbloqueado" : ""))
    : (progBiomaDet
      ? (`Zonas exploradas: ${progBiomaDet.texto}` + (progBiomaDet.completado ? " · Desbloqueada (Nv.1)" : " · Completa para pasar a Nivel 1"))
      : (progBase.bloqueada
        ? "Sin desbloquear (Nivel 0) · Completa su hito inicial"
        : ("Progreso nivel: " + progBase.enNivel + " / " + progBase.paso)));

  const pctDet = progExpDet ? progExpDet.pct : (progBiomaDet ? progBiomaDet.pct : progBase.pct);
  const colorDet = progExpDet
    ? (progExpDet.completado ? "#34d399" : (def.acento || "#38bdf8"))
    : (progBiomaDet
      ? (progBiomaDet.completado ? "#34d399" : (def.acento || "#38bdf8"))
      : (def.acento || "#f59e0b"));

  const tituloEl = document.getElementById("maestriaDetalleTitulo");
  const subEl = document.getElementById("maestriaDetalleSub");
  const contEl = document.getElementById("maestriaDetalleContenido");

  if (tituloEl) tituloEl.textContent = def.nombre;
  if (subEl) subEl.textContent = `${def.rama} · ${tipoLabel}${padreTxt}`;
  if (contEl) {
    contEl.innerHTML = `
      <div class="row" style="gap:14px;align-items:center;margin-bottom:12px;">
        ${renderMedallaMaestriaHtml(def, nivelFinal, false)}
        <div style="flex:1;min-width:0;">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px;">
            <span class="pill">Nivel ${nivelFinal}</span>
            <span class="pill">${progExpDet ? `${progExpDet.total}/${progExpDet.metaNv2} zonas` : `${puntos} pts`}</span>
          </div>
          <div class="muted" style="font-size:12px;margin-top:8px;">${def.descripcion}</div>
        </div>
      </div>
      <div class="xp-track" style="height:8px;margin:8px 0;background:rgba(15,23,42,0.9);border-radius:999px;overflow:hidden;">
        <div class="xp-fill" style="width:${pctDet}%;height:100%;background:${escaparAttr(colorDet)};"></div>
      </div>
      <div class="row" style="justify-content:space-between;font-size:12px;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
        <span class="muted">${estadoTxt}</span>
        <span class="muted">${faseSig ? ("Siguiente fase: Nv. " + faseSig.nivel + " (" + faseSig.bonusTxt + ")") : "Máxima fase alcanzada"}</span>
      </div>
      <div class="row" style="gap:6px;flex-wrap:wrap;">
        ${faseAct ? ('<span class="pill" style="font-size:11px;border-color:#fbbf24;color:#fde68a;">Activa: ' + faseAct.bonusTxt + '</span>') : ''}
        ${fasesHtml}
      </div>
    `;
  }
}

function asegurarModalMaestrias() {
  let modal = document.getElementById("maestriasModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "maestriasModal";
    modal.className = "mercado-backdrop hidden";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.addEventListener("click", (e) => {
      if (e.target === modal) cerrarMaestriasModal();
    });
    modal.innerHTML = `
      <style>
        #maestriasModal .maestrias-card {
          width: min(1180px, 95vw);
          max-width: 95vw;
          height: min(88vh, 900px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }
        #maestriasModal .maestrias-body {
          flex: 1 1 auto;
          overflow-y: auto;
          padding-right: 4px;
        }
        #maestriasModal .maestrias-tree {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        #maestriasModal .maestria-grupo {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        #maestriasModal .maestria-secundarias-box {
          margin-left: 36px;
          padding: 12px;
          border-radius: 12px;
          background: rgba(15, 23, 42, 0.45);
          border: 1px solid rgba(148, 163, 184, 0.22);
          border-left: 3px solid rgba(245, 158, 11, 0.45);
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }
        @media (max-width: 600px) {
          #maestriasModal .maestria-secundarias-box {
            margin-left: 12px;
            padding: 10px;
          }
        }
        #maestriasModal .maestria-nocturna-fila {
          flex-basis: 100%;
          width: 100%;
          margin-top: 4px;
          padding: 10px 12px;
          border-radius: 10px;
          background: rgba(5, 8, 18, 0.88);
          border: 1px solid rgba(109, 40, 217, 0.42);
          box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.9);
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        #maestriasModal .maestria-nocturna-tag {
          align-self: flex-start;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.5px;
          text-transform: uppercase;
          color: #c4b5fd;
          background: rgba(30, 27, 75, 0.85);
          border: 1px solid rgba(139, 92, 246, 0.45);
          border-radius: 999px;
          padding: 2px 8px;
        }
        #maestriasModal .maestria-ficha.es-nocturna {
          background: rgba(9, 13, 28, 0.96);
          border-color: rgba(139, 92, 246, 0.55);
        }
        #maestriasModal .maestria-ficha {
          width: 148px;
          min-height: 152px;
          margin: 0;
          padding: 10px 8px;
          border-radius: 12px;
          cursor: pointer;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          text-align: center;
          gap: 6px;
          transition: border-color 140ms ease, transform 140ms ease, background 140ms ease;
        }
        #maestriasModal .maestria-ficha:hover {
          border-color: rgba(251, 191, 36, 0.7);
          transform: translateY(-2px);
        }
        #maestriasModal .maestria-ficha.es-principal {
          background: rgba(30, 41, 59, 0.85);
          border-color: rgba(245, 158, 11, 0.55);
        }
        #maestriasModal .maestria-ficha.bloqueada {
          opacity: 0.82;
        }
        #maestriasModal .maestria-ficha-titulo {
          font-size: 12px;
          font-weight: 700;
          line-height: 1.2;
          word-break: break-word;
        }
        #maestriasModal .maestria-ficha-nivel {
          font-size: 12px;
          font-weight: 700;
          color: #e2e8f0;
        }
        #maestriasModal .maestria-ficha-bar-wrap {
          width: 100%;
          height: 6px;
          border-radius: 999px;
          background: rgba(15, 23, 42, 0.9);
          border: 1px solid rgba(148, 163, 184, 0.25);
          overflow: hidden;
          display: block;
        }
        #maestriasModal .maestria-ficha-bar-fill {
          height: 100%;
          border-radius: 999px;
          transition: width 220ms ease;
          display: block;
        }
        #maestriasModal .maestria-ficha.bloqueada .maestria-ficha-nivel {
          color: #94a3b8;
        }
        #maestriasModal .medalla-wrap {
          position: relative;
          width: 88px;
          height: 98px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-end;
          margin: 0 auto;
        }
        #maestriasModal .medalla-wrap.bloqueada .medalla-disco,
        #maestriasModal .medalla-wrap.bloqueada .medalla-cinta {
          filter: grayscale(100%) brightness(0.75);
        }
        #maestriasModal .medalla-cinta {
          position: absolute;
          top: 0;
          width: 34px;
          height: 22px;
          border-radius: 4px 4px 0 0;
          background: linear-gradient(135deg, rgba(30,41,59,0.95), rgba(51,65,85,0.95));
          border: 1px solid var(--medalla-borde, #f59e0b);
          border-bottom: none;
        }
        #maestriasModal .medalla-disco {
          position: relative;
          width: 72px;
          height: 72px;
          border-radius: 50%;
          border: 3px solid var(--medalla-borde, #f59e0b);
          box-shadow: 0 0 0 3px rgba(15,23,42,0.9), 0 0 18px var(--medalla-halo, rgba(245,158,11,0.25));
          background: radial-gradient(circle at 30% 25%, rgba(30,41,59,0.95), rgba(9,13,22,0.98));
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        #maestriasModal .medalla-custom-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
        }
        #maestriasModal .medalla-fallback-glyph {
          font-size: 30px;
          line-height: 1;
        }
        #maestriasModal .medalla-nivel {
          position: relative;
          margin-top: -11px;
          padding: 1px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          background: #0f172a;
          color: #f8fafc;
          border: 1px solid var(--medalla-borde, #f59e0b);
          white-space: nowrap;
        }
      </style>
      <div class="modal-card maestrias-card">
        <div class="modal-header-bar">
          <div>
            <h3 class="accent" style="margin:0;">Personaje · Niveles y Maestrías</h3>
            <div id="maestriasSubResumen" class="muted" style="font-size:12px;">Progresión en cascada, medallas y fases activas</div>
          </div>
          <button type="button" class="mini-btn" onclick="cerrarMaestriasModal()">Cerrar</button>
        </div>
        <div id="maestriasTabs" class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px;"></div>
        <div class="maestrias-body">
          <div id="maestriasLista" class="maestrias-grid"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  } else if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  return modal;
}

export function pintarMaestriasModal() {
  normalizarFichaJugador();
  const yo = state.yo || {};
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};
  const desblMap = (m && m.desbloqueadas) || {};

  const sub = document.getElementById("maestriasSubResumen");
  if (sub) {
    sub.textContent =
      (yo.nombre || "Viajero") +
      " · Nivel general: " + (yo.nivel || 1) +
      " · Pts atributo libres: " + (yo.puntosStat || 0);
  }

  const defs = Object.values(MAESTRIAS_DEF);
  const ramas = ["Todas", ...new Set(defs.map((d) => d.rama))];

  const tabsEl = document.getElementById("maestriasTabs");
  if (tabsEl) {
    tabsEl.innerHTML = ramas.map((r) => {
      const act = r === _ramaActivaModal ? " active main" : "";
      return `<button type="button" class="mini-btn${act}" data-rama="${escaparAttr(r)}" onclick="seleccionarRamaMaestrias(this.dataset.rama)">${r}</button>`;
    }).join("");
  }

  const listaEl = document.getElementById("maestriasLista");
  if (!listaEl) return;
  listaEl.className = "maestrias-tree";

  const filtradas = _ramaActivaModal === "Todas"
    ? defs
    : defs.filter((d) => d.rama === _ramaActivaModal);

  const idsFiltrados = new Set(filtradas.map((d) => d.id));
  const principales = filtradas.filter((d) => !d.padre || !idsFiltrados.has(d.padre));
  const hijosPorPadre = new Map();
  filtradas.forEach((d) => {
    if (d.padre && idsFiltrados.has(d.padre)) {
      if (!hijosPorPadre.has(d.padre)) hijosPorPadre.set(d.padre, []);
      hijosPorPadre.get(d.padre).push(d);
    }
  });

  const renderFila = (def, esHija = false) => {
    const puntos = Math.max(0, Number(cont[def.id]) || 0);
    const progExp = def.id === "explorador" ? obtenerProgresoExplorador(yo, 5) : null;
    const progBioma = (def.id === "explorador_bosques" || def.id === "explorador_desiertos" || def.id === "explorador_villas")
      ? obtenerProgresoBiomaExplorador(yo, def.id)
      : null;

    const desbl = progExp
      ? progExp.completado
      : (progBioma ? progBioma.completado : (Boolean(desblMap[def.id]) || puntos > 0));
    const progBase = calcularNivelMaestria(puntos, def.xpPorNivel, desbl);
    const nivelFinal = progExp ? progExp.nivel : (progBioma ? progBioma.nivel : progBase.nivel);
    const bloqueada = nivelFinal <= 0;

    const clasesFicha = [
      "subbox",
      "maestria-ficha",
      !esHija && def.tipoMaestria === "principal" ? "es-principal" : "",
      def.esNocturna ? "es-nocturna" : "",
      bloqueada ? "bloqueada" : ""
    ].filter(Boolean).join(" ");

    const pctBarra = progExp ? progExp.pct : (progBioma ? progBioma.pct : progBase.pct);
    const colorBarra = progExp
      ? (progExp.nivel2Alcanzado ? "#34d399" : (def.acento || "#38bdf8"))
      : (progBioma
        ? (progBioma.completado ? "#34d399" : (def.acento || "#38bdf8"))
        : (def.acento || "#f59e0b"));

    const extraSub = progExp
      ? `<div class="muted" style="font-size:11px;font-weight:700;color:${progExp.completado ? '#34d399' : '#38bdf8'};">${progExp.texto}</div>`
      : (progBioma
        ? `<div class="muted" style="font-size:11px;font-weight:700;color:${progBioma.completado ? '#34d399' : '#94a3b8'};">${progBioma.texto} zonas</div>`
        : "");

    return `
      <div class="${clasesFicha}" role="button" tabindex="0" data-maestria-id="${escaparAttr(def.id)}" onclick="abrirDetalleMaestriaModal(this.dataset.maestriaId)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();abrirDetalleMaestriaModal(this.dataset.maestriaId);}">
        <div class="maestria-ficha-titulo">${def.nombre}</div>
        ${renderMedallaMaestriaHtml(def, nivelFinal, true)}
        ${extraSub}
        <div class="maestria-ficha-bar-wrap" style="width:100%;height:6px;border-radius:999px;background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.25);overflow:hidden;" aria-hidden="true">
          <div class="maestria-ficha-bar-fill" style="width:${pctBarra}%;height:100%;background:${escaparAttr(colorBarra)};border-radius:999px;"></div>
        </div>
        <div class="maestria-ficha-nivel">Nivel ${nivelFinal}</div>
      </div>
    `;
  };

  listaEl.innerHTML = principales.map((principal) => {
    const hijas = hijosPorPadre.get(principal.id) || [];
    const hijasNormales = hijas.filter((h) => !h.esNocturna);
    const hijasNocturnas = hijas.filter((h) => h.esNocturna);
    const nocturnasHtml = hijasNocturnas.length
      ? `<div class="maestria-nocturna-fila"><span class="maestria-nocturna-tag">Enemigos nocturnos</span><div class="row" style="gap:10px;flex-wrap:wrap;">${hijasNocturnas.map((h) => renderFila(h, true)).join("")}</div></div>`
      : "";
    const hijasHtml = hijas.length
      ? `<div class="maestria-secundarias-box">${hijasNormales.map((h) => renderFila(h, true)).join("")}${nocturnasHtml}</div>`
      : "";
    return `<div class="maestria-grupo">${renderFila(principal, false)}${hijasHtml}</div>`;
  }).join("");
}

export function seleccionarRamaMaestrias(rama) {
  _ramaActivaModal = rama || "Todas";
  pintarMaestriasModal();
}

export function abrirMaestriasModal() {
  const modal = asegurarModalMaestrias();
  pintarMaestriasModal();
  modal.style.zIndex = "10000";
  modal.classList.remove("hidden");
}

export function cerrarMaestriasModal() {
  const modal = document.getElementById("maestriasModal");
  if (modal) modal.classList.add("hidden");
}

export function refrescarBadgeMaestrias() {
  const badge = document.getElementById("badgeMaestriasTop");
  if (badge) badge.textContent = "Maestrías";
  const btn = document.getElementById("btnMaestriasTop");
  if (btn && !btn.querySelector("#badgeMaestriasTop")) {
    btn.textContent = "Maestrías";
  }
}

export function normalizarMaestriasJugador(yoArg) {
  const yo = yoArg || state.yo;
  const m = asegurarMaestriasJugador(yo);
  if (!m) return null;
  for (const clave of Object.keys(m.contadores)) {
    const val = Number(m.contadores[clave]);
    const limpio = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
    m.contadores[clave] = limpio;
    if (limpio > 0) m.desbloqueadas[clave] = true;
  }
  for (const clave of Object.keys(m.desbloqueadas)) {
    m.desbloqueadas[clave] = Boolean(m.desbloqueadas[clave]);
  }
  const progExpNorm = obtenerProgresoExplorador(yo, 5);
  m._nivelExploradorPrevio = progExpNorm.nivel;
  if (!progExpNorm.nivel2Alcanzado) {
    m.contadores.explorador = 0;
  }
  if (!progExpNorm.completado) {
    m.desbloqueadas.explorador = false;
  }
  if (!m.zonasBioma || typeof m.zonasBioma !== "object") {
    m.zonasBioma = { bosques: [], desiertos: [], villas: [] };
  }
  ["bosques", "desiertos", "villas"].forEach((bKey) => {
    if (!Array.isArray(m.zonasBioma[bKey])) m.zonasBioma[bKey] = [];
  });
    for (const claveBioma of ["explorador_bosques", "explorador_desiertos", "explorador_villas"]) {
    const pB = obtenerProgresoBiomaExplorador(yo, claveBioma);
    if (!pB.completado && (Number(m.contadores[claveBioma]) || 0) <= 0) {
      m.desbloqueadas[claveBioma] = false;
    }
  }
  return m;
}

export function renderizarPanelMaestrias() {
  return pintarMaestriasModal();
}

if (typeof window !== "undefined") {
  window.abrirMaestriasModal = abrirMaestriasModal;
  window.cerrarMaestriasModal = cerrarMaestriasModal;
  window.seleccionarRamaMaestrias = seleccionarRamaMaestrias;
  window.toggleMaestriaDetalle = toggleMaestriaDetalle;
  window.abrirDetalleMaestriaModal = abrirDetalleMaestriaModal;
  window.cerrarDetalleMaestriaModal = cerrarDetalleMaestriaModal;
  window.registrarAccionMaestria = registrarAccionMaestria;
  window.registrarVictoriaMaestria = registrarVictoriaMaestria;
  window.registrarMisionForjaCompletada = registrarMisionForjaCompletada;
  window.registrarForjaMaestria = registrarForjaMaestria;
  window.obtenerBonusOficioMaestria = obtenerBonusOficioMaestria;
  window.registrarRecoleccionMaestria = registrarRecoleccionMaestria;
  window.registrarExploracionZonaMaestria = registrarExploracionZonaMaestria;
  window.registrarExploracionBiomaMaestria = registrarExploracionBiomaMaestria;
  window.desbloquearMaestria = desbloquearMaestria;
  window.mostrarToastMaestria = mostrarToastMaestria;
  window.obtenerBonusCombateMaestria = obtenerBonusCombateMaestria;
  window.refrescarBadgeMaestrias = refrescarBadgeMaestrias;
  window.establecerImagenMaestria = establecerImagenMaestria;
  window.obtenerImagenMaestria = obtenerImagenMaestria;
  window.IMAGENES_MAESTRIAS = IMAGENES_MAESTRIAS;
}
