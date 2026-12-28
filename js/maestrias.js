import { state, normalizarFichaJugador } from "./state.js";

// Definición extensible de maestrías en cascada con soporte para:
// - `tipoMaestria`: "principal" | "secundaria" | "oficio"
// - `padre`: propagación de puntos en cascada
// - `xpPorNivel`: puntos necesarios por nivel
// - `desbloqueo`: "primera_victoria" | "victoria_enemigo" | "mision_forja" | "primera_recoleccion" | "tala" | "mineria"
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
      { nivel: 3, label: "Fase 1", bonusTxt: "+3% daño vs criaturas", multDanoGeneral: 0.03 },
      { nivel: 7, label: "Fase 2", bonusTxt: "+7% daño vs criaturas", multDanoGeneral: 0.07 },
      { nivel: 15, label: "Fase 3", bonusTxt: "+12% daño vs criaturas", multDanoGeneral: 0.12 }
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
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escarabajo de Fuego", multDanoObjetivo: 0.35 }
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
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escarabajo de Chispa", multDanoObjetivo: 0.35 }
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
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% daño vs Escorpión de Voltio", multDanoObjetivo: 0.35 }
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
    descripcion: "Se desbloquea al completar la tarea inicial de forja. Base para yunque y fusión.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de yunque listos para ampliar" }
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
  }
};

// Sobrescrituras en memoria / runtime para asignar imágenes personalizadas
// por maestría sin tocar MAESTRIAS_DEF (ej. desde admin o consola).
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
    yo.maestrias = { contadores: {}, imagenes: {}, desbloqueadas: {} };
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
  return yo.maestrias;
}

export function estaMaestriaDesbloqueada(yo, clave, puntosOverride = null) {
  const def = MAESTRIAS_DEF[clave];
  if (!def) return false;
  const m = asegurarMaestriasJugador(yo);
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
      opacity: 0;
      transform: translateY(12px);
      transition: opacity 220ms ease, transform 220ms ease;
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

  // 1. Buscar maestrías específicas (secundarias) que hagan match con el enemigo
  const especificas = Object.values(MAESTRIAS_DEF).filter(
    (def) => typeof def.matchEnemigo === "function" && def.matchEnemigo(enemigo)
  );

  if (especificas.length > 0) {
    especificas.forEach((def) => {
      eventos.push(...registrarAccionMaestria(def.id, 1));
    });
  } else {
    // 2. Si no hay secundaria específica, suma directo a Cazador (principal)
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

export function registrarRecoleccionMaestria(tipo = "general", cantidad = 1) {
  const t = String(tipo || "general").toLowerCase();
  if (t === "tala" || t === "madera" || t === "bosque") {
    return registrarAccionMaestria("lenador", cantidad);
  }
  if (t === "mineria" || t === "mina" || t === "piedra" || t === "mena") {
    return registrarAccionMaestria("mineria", cantidad);
  }
  return registrarAccionMaestria("recolector", cantidad);
}

export function obtenerBonusCombateMaestria(yo, enemigo) {
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};
  const desbl = (m && m.desbloqueadas) || {};

  let multExtra = 0;
  const fuentes = [];

  // Bonus general de Cazador
  const defCazador = MAESTRIAS_DEF.cazador;
  if (defCazador) {
    const nv = calcularNivelMaestria(cont.cazador || 0, defCazador.xpPorNivel, desbl.cazador).nivel;
    const fase = obtenerFaseActiva(defCazador, nv);
    if (fase && fase.multDanoGeneral) {
      multExtra += Number(fase.multDanoGeneral);
      fuentes.push(defCazador.nombre + " (" + fase.bonusTxt + ")");
    }
  }

  // Bonus específico por enemigo (ej. Escarabajo de Fuego, Escarabajo de Chispa, Escorpión de Voltio)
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
let _maestriaExpandidaId = null;

export function toggleMaestriaDetalle(id) {
  if (!id) return;
  _maestriaExpandidaId = (_maestriaExpandidaId === id) ? null : id;
  pintarMaestriasModal();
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
          gap: 10px;
        }
        #maestriasModal .maestria-grupo {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        #maestriasModal .maestria-secundarias-box {
          margin-left: 26px;
          padding-left: 12px;
          border-left: 2px solid rgba(148, 163, 184, 0.28);
          display: flex;
          flex-direction: column;
          gap: 5px;
        }
        @media (max-width: 600px) {
          #maestriasModal .maestria-secundarias-box {
            margin-left: 12px;
            padding-left: 8px;
          }
        }
        #maestriasModal .maestria-fila {
          margin: 0;
          padding: 7px 11px;
          cursor: pointer;
          border-radius: 10px;
          transition: border-color 140ms ease, background 140ms ease;
        }
        #maestriasModal .maestria-fila:hover {
          border-color: rgba(251, 191, 36, 0.55);
        }
        #maestriasModal .maestria-fila.es-principal {
          background: rgba(30, 41, 59, 0.72);
          border-color: rgba(245, 158, 11, 0.35);
        }
        #maestriasModal .maestria-fila.expandida {
          border-color: #f59e0b;
          background: rgba(15, 23, 42, 0.92);
        }
        #maestriasModal .maestria-fila.bloqueada {
          opacity: 0.78;
        }
        #maestriasModal .maestria-fila-top {
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 44px;
        }
        #maestriasModal .maestria-fila-nombre {
          font-size: 13px;
          font-weight: 700;
          line-height: 1.2;
        }
        #maestriasModal .maestria-fila-meta {
          font-size: 11px;
          color: #94a3b8;
        }
        #maestriasModal .maestria-fila-chevron {
          margin-left: auto;
          font-size: 11px;
          color: #94a3b8;
          transition: transform 150ms ease;
        }
        #maestriasModal .maestria-fila.expandida .maestria-fila-chevron {
          transform: rotate(90deg);
          color: #fbbf24;
        }
        #maestriasModal .maestria-detalle {
          display: none;
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid rgba(148, 163, 184, 0.2);
          font-size: 12px;
        }
        #maestriasModal .maestria-fila.expandida .maestria-detalle {
          display: block;
        }
        #maestriasModal .medalla-wrap.compacta {
          position: relative;
          width: 44px;
          height: 44px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        #maestriasModal .medalla-wrap.compacta .medalla-cinta {
          display: none;
        }
        #maestriasModal .medalla-wrap.compacta .medalla-disco {
          width: 40px;
          height: 40px;
          border-width: 2px;
          box-shadow: 0 0 10px var(--medalla-halo, rgba(245,158,11,0.2));
        }
        #maestriasModal .medalla-wrap.compacta .medalla-fallback-glyph {
          font-size: 18px;
        }
        #maestriasModal .medalla-wrap.compacta .medalla-nivel {
          position: absolute;
          right: -4px;
          bottom: -3px;
          margin-top: 0;
          padding: 0 5px;
          font-size: 9px;
          line-height: 1.35;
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
    const desbl = Boolean(desblMap[def.id]) || puntos > 0;
    const prog = calcularNivelMaestria(puntos, def.xpPorNivel, desbl);
    const faseAct = obtenerFaseActiva(def, prog.nivel);
    const faseSig = obtenerSiguienteFase(def, prog.nivel);
    const tipoLabel = def.tipoMaestria === "principal"
      ? "Principal"
      : (def.tipoMaestria === "secundaria" ? "Secundaria" : "Oficio");
    const padreTxt = def.padre && MAESTRIAS_DEF[def.padre]
      ? (" · Cascada → " + MAESTRIAS_DEF[def.padre].nombre)
      : "";

    const fasesHtml = (def.fases || []).map((f) => {
      const desblFase = prog.nivel >= f.nivel;
      const color = desblFase ? "#34d399" : "#94a3b8";
      return '<span class="pill" style="font-size:10px;border-color:' + color + ';color:' + color + ';">' +
        f.label + ' (Nv.' + f.nivel + '): ' + f.bonusTxt +
      '</span>';
    }).join("");

    const estadoTxt = prog.bloqueada
      ? "Sin desbloquear (Nv. 0) · Completa su hito inicial"
      : ("Progreso nivel: " + prog.enNivel + " / " + prog.paso);

    const expandida = _maestriaExpandidaId === def.id;
    const clasesFila = [
      "subbox",
      "maestria-fila",
      !esHija && def.tipoMaestria === "principal" ? "es-principal" : "",
      prog.bloqueada ? "bloqueada" : "",
      expandida ? "expandida" : ""
    ].filter(Boolean).join(" ");

    return `
      <div class="${clasesFila}" role="button" tabindex="0" aria-expanded="${expandida ? "true" : "false"}" data-maestria-id="${escaparAttr(def.id)}" onclick="toggleMaestriaDetalle(this.dataset.maestriaId)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleMaestriaDetalle(this.dataset.maestriaId);}">
        <div class="maestria-fila-top">
          ${renderMedallaMaestriaHtml(def, prog.nivel, true)}
          <div style="min-width:0;">
            <div class="maestria-fila-nombre">${def.nombre}</div>
            <div class="maestria-fila-meta">${esHija ? "Secundaria" : tipoLabel} · Nv. ${prog.nivel}</div>
          </div>
          <span class="pill" style="margin-left:auto;">Nv. ${prog.nivel}</span>
          <span class="maestria-fila-chevron" aria-hidden="true">▸</span>
        </div>
        <div class="maestria-detalle">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <span class="muted" style="font-size:11px;">${def.rama} · ${tipoLabel}${padreTxt}</span>
            <span class="pill">${puntos} pts</span>
          </div>
          <div class="muted" style="font-size:12px;margin:4px 0;">${def.descripcion}</div>
          <div class="xp-track" style="height:6px;margin:6px 0;">
            <div class="xp-fill" style="width:${prog.pct}%;height:100%;"></div>
          </div>
          <div class="row" style="justify-content:space-between;font-size:11px;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
            <span class="muted">${estadoTxt}</span>
            <span class="muted">${faseSig ? ("Siguiente fase: Nv. " + faseSig.nivel + " (" + faseSig.bonusTxt + ")") : "Máxima fase alcanzada"}</span>
          </div>
          <div class="row" style="gap:5px;flex-wrap:wrap;">
            ${faseAct ? ('<span class="pill" style="font-size:10px;border-color:#fbbf24;color:#fde68a;">Activa: ' + faseAct.bonusTxt + '</span>') : ''}
            ${fasesHtml}
          </div>
        </div>
      </div>
    `;
  };

  listaEl.innerHTML = principales.map((principal) => {
    const hijas = hijosPorPadre.get(principal.id) || [];
    const hijasHtml = hijas.length
      ? `<div class="maestria-secundarias-box">${hijas.map((h) => renderFila(h, true)).join("")}</div>`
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
  window.registrarAccionMaestria = registrarAccionMaestria;
  window.registrarVictoriaMaestria = registrarVictoriaMaestria;
  window.registrarMisionForjaCompletada = registrarMisionForjaCompletada;
  window.registrarRecoleccionMaestria = registrarRecoleccionMaestria;
  window.desbloquearMaestria = desbloquearMaestria;
  window.mostrarToastMaestria = mostrarToastMaestria;
  window.obtenerBonusCombateMaestria = obtenerBonusCombateMaestria;
  window.refrescarBadgeMaestrias = refrescarBadgeMaestrias;
  window.establecerImagenMaestria = establecerImagenMaestria;
  window.obtenerImagenMaestria = obtenerImagenMaestria;
  window.IMAGENES_MAESTRIAS = IMAGENES_MAESTRIAS;
}
