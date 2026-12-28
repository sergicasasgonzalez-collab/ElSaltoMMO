import { state, normalizarFichaJugador } from "./state.js";

// Definición extensible de maestrías en cascada.
// Cada entrada puede tener:
// - `padre`: propagación de puntos en cascada
// - `xpPorNivel`: puntos necesarios por nivel
// - `imagen` / `iconoSrc`: ruta o data-URL de imagen personalizada para la medalla
// - `fases`: hitos y bonus
export const MAESTRIAS_DEF = {
  cazador: {
    id: "cazador",
    nombre: "Cazador",
    rama: "Combate",
    padre: null,
    xpPorNivel: 10,
    imagen: "",
    acento: "#f59e0b",
    descripcion: "Maestría general de caza. Sube cuando derrotas criaturas.",
    fases: [
      { nivel: 3, label: "Fase 1", bonusTxt: "+3% daño vs criaturas", multDanoGeneral: 0.03 },
      { nivel: 7, label: "Fase 2", bonusTxt: "+7% daño vs criaturas", multDanoGeneral: 0.07 },
      { nivel: 15, label: "Fase 3", bonusTxt: "+12% daño vs criaturas", multDanoGeneral: 0.12 }
    ]
  },
  cazador_escarabajo: {
    id: "cazador_escarabajo",
    nombre: "Cazador de Escarabajos",
    rama: "Combate",
    padre: "cazador",
    xpPorNivel: 5,
    imagen: "",
    acento: "#10b981",
    matchEnemigo: (en) => {
      const id = String(en?.id || "").toLowerCase();
      const nom = String(en?.nombre || "").toLowerCase();
      return id.includes("escarabajo") || nom.includes("escarabajo");
    },
    descripcion: "Conocimiento táctico sobre escarabajos. Suma +1 punto a Cazador.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "+10% en combate vs escarabajos", multDanoObjetivo: 0.10 },
      { nivel: 10, label: "Fase 2", bonusTxt: "+20% en combate vs escarabajos", multDanoObjetivo: 0.20 },
      { nivel: 20, label: "Fase 3", bonusTxt: "+35% en combate vs escarabajos", multDanoObjetivo: 0.35 }
    ]
  },
  forjador: {
    id: "forjador",
    nombre: "Forjador",
    rama: "Oficios",
    padre: null,
    xpPorNivel: 5,
    imagen: "",
    acento: "#fb923c",
    descripcion: "Base preparada para futuras mecánicas de forja y fusión.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de yunque listos para ampliar" }
    ]
  },
  recolector: {
    id: "recolector",
    nombre: "Recolector",
    rama: "Oficios",
    padre: null,
    xpPorNivel: 8,
    imagen: "",
    acento: "#38bdf8",
    descripcion: "Base preparada para tala, minería y recolección.",
    fases: [
      { nivel: 5, label: "Fase 1", bonusTxt: "Hitos de recolección listos para ampliar" }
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
    yo.maestrias = { contadores: {}, imagenes: {} };
  }
  if (!yo.maestrias.contadores || typeof yo.maestrias.contadores !== "object") {
    yo.maestrias.contadores = {};
  }
  if (!yo.maestrias.imagenes || typeof yo.maestrias.imagenes !== "object") {
    yo.maestrias.imagenes = {};
  }
  return yo.maestrias;
}

export function calcularNivelMaestria(puntos, xpPorNivel = 5) {
  const p = Math.max(0, Number(puntos) || 0);
  const paso = Math.max(1, Number(xpPorNivel) || 5);
  const nivel = Math.floor(p / paso) + 1;
  const enNivel = p % paso;
  return {
    nivel,
    enNivel,
    paso,
    pct: Math.round((enNivel / paso) * 100)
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

export function sumarMaestriaCascada(yo, clave, cantidad = 1, visitados = new Set()) {
  if (!yo || !clave || visitados.has(clave)) return [];
  visitados.add(clave);

  const def = MAESTRIAS_DEF[clave];
  if (!def) return [];

  const m = asegurarMaestriasJugador(yo);
  const paso = Math.max(1, Number(def.xpPorNivel) || 5);
  const puntosAntes = Math.max(0, Number(m.contadores[clave]) || 0);
  const nivelAntes = calcularNivelMaestria(puntosAntes, paso).nivel;

  const inc = Math.max(1, Number(cantidad) || 1);
  const puntosDespues = puntosAntes + inc;
  m.contadores[clave] = puntosDespues;

  const nivelDespues = calcularNivelMaestria(puntosDespues, paso).nivel;
  const eventos = [];

  if (nivelDespues > nivelAntes) {
    const fasesNuevas = (def.fases || []).filter(
      (f) => nivelAntes < Number(f.nivel || 0) && nivelDespues >= Number(f.nivel || 0)
    );
    eventos.push({
      clave,
      nombre: def.nombre,
      nivelAnterior: nivelAntes,
      nivel: nivelDespues,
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

  // 1. Buscar maestrías específicas que hagan match con el enemigo
  const especificas = Object.values(MAESTRIAS_DEF).filter(
    (def) => typeof def.matchEnemigo === "function" && def.matchEnemigo(enemigo)
  );

  if (especificas.length > 0) {
    especificas.forEach((def) => {
      eventos.push(...registrarAccionMaestria(def.id, 1));
    });
  } else {
    // 2. Si no hay específica, suma directo a Cazador
    eventos.push(...registrarAccionMaestria("cazador", 1));
  }
  return eventos;
}

export function obtenerBonusCombateMaestria(yo, enemigo) {
  const m = asegurarMaestriasJugador(yo);
  const cont = (m && m.contadores) || {};

  let multExtra = 0;
  const fuentes = [];

  // Bonus general de Cazador
  const defCazador = MAESTRIAS_DEF.cazador;
  if (defCazador) {
    const nv = calcularNivelMaestria(cont.cazador || 0, defCazador.xpPorNivel).nivel;
    const fase = obtenerFaseActiva(defCazador, nv);
    if (fase && fase.multDanoGeneral) {
      multExtra += Number(fase.multDanoGeneral);
      fuentes.push(defCazador.nombre + " (" + fase.bonusTxt + ")");
    }
  }

  // Bonus específico por enemigo (ej. Cazador de Escarabajos)
  Object.values(MAESTRIAS_DEF).forEach((def) => {
    if (typeof def.matchEnemigo !== "function" || !def.matchEnemigo(enemigo)) return;
    const nv = calcularNivelMaestria(cont[def.id] || 0, def.xpPorNivel).nivel;
    const fase = obtenerFaseActiva(def, nv);
    if (fase && fase.multDanoObjetivo) {
      multExtra += Number(fase.multDanoObjetivo);
      fuentes.push(def.nombre + " (" + fase.bonusTxt + ")");
    }
  });

  return { multiplicador: 1 + multExtra, bonusPct: Math.round(multExtra * 100), fuentes };
}

function obtenerTierMedalla(nivel) {
  const nv = Math.max(1, Number(nivel) || 1);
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

function renderMedallaMaestriaHtml(def, nivel) {
  const tier = obtenerTierMedalla(nivel);
  const acento = def.acento || tier.borde;
  const imgSrc = obtenerImagenMaestria(def);

  const centroVisual = imgSrc
    ? `<img class="medalla-custom-img" src="${escaparAttr(imgSrc)}" alt="${escaparAttr(def.nombre)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
       <span class="medalla-fallback-glyph" style="display:none;color:${escaparAttr(acento)};">✦</span>`
    : `<span class="medalla-fallback-glyph" style="color:${escaparAttr(acento)};">${def.id === "forjador" ? "⚒" : def.id === "recolector" ? "🌿" : "🏹"}</span>`;

  return `
    <div class="medalla-wrap" style="--medalla-borde:${escaparAttr(tier.borde)};--medalla-halo:${escaparAttr(tier.halo)};" title="${escaparAttr(def.nombre)} · Tier ${tier.nombre} · Nv. ${nivel}">
      <div class="medalla-cinta" aria-hidden="true"></div>
      <div class="medalla-disco">
        ${centroVisual}
      </div>
      <div class="medalla-nivel">Nv.${nivel}</div>
    </div>
  `;
}

let _ramaActivaModal = "Todas";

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
        #maestriasModal .maestrias-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(460px, 1fr));
          gap: 12px;
        }
        @media (max-width: 600px) {
          #maestriasModal .maestrias-grid { grid-template-columns: 1fr; }
        }
        #maestriasModal .maestria-card {
          display: grid;
          grid-template-columns: 96px 1fr;
          gap: 14px;
          align-items: center;
          margin: 0;
          padding: 14px;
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

  const filtradas = _ramaActivaModal === "Todas"
    ? defs
    : defs.filter((d) => d.rama === _ramaActivaModal);

  listaEl.innerHTML = filtradas.map((def) => {
    const puntos = Math.max(0, Number(cont[def.id]) || 0);
    const prog = calcularNivelMaestria(puntos, def.xpPorNivel);
    const faseAct = obtenerFaseActiva(def, prog.nivel);
    const faseSig = obtenerSiguienteFase(def, prog.nivel);
    const padreTxt = def.padre && MAESTRIAS_DEF[def.padre]
      ? (" · Cascada → " + MAESTRIAS_DEF[def.padre].nombre)
      : "";

    const fasesHtml = (def.fases || []).map((f) => {
      const desbl = prog.nivel >= f.nivel;
      const color = desbl ? "#34d399" : "#94a3b8";
      return '<span class="pill" style="font-size:11px;border-color:' + color + ';color:' + color + ';">' +
        f.label + ' (Nv.' + f.nivel + '): ' + f.bonusTxt +
      '</span>';
    }).join("");

    return `
      <div class="subbox maestria-card">
        ${renderMedallaMaestriaHtml(def, prog.nivel)}
        <div style="min-width:0;">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <strong>${def.nombre}</strong>
              <span class="muted" style="font-size:11px;"> · ${def.rama}${padreTxt}</span>
            </div>
            <span class="pill">Nv. ${prog.nivel} · ${puntos} pts</span>
          </div>
          <div class="muted" style="font-size:12px;margin:4px 0;">${def.descripcion}</div>
          <div class="xp-track" style="height:8px;margin:6px 0;">
            <div class="xp-fill" style="width:${prog.pct}%;height:100%;"></div>
          </div>
          <div class="row" style="justify-content:space-between;font-size:11px;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
            <span class="muted">Progreso nivel: ${prog.enNivel} / ${prog.paso}</span>
            <span class="muted">${faseSig ? ("Siguiente fase: Nv. " + faseSig.nivel + " (" + faseSig.bonusTxt + ")") : "Máxima fase alcanzada"}</span>
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap;">
            ${faseAct ? ('<span class="pill" style="font-size:11px;border-color:#fbbf24;color:#fde68a;">Activa: ' + faseAct.bonusTxt + '</span>') : ''}
            ${fasesHtml}
          </div>
        </div>
      </div>
    `;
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
  if (!badge || !state.yo) return;
  const m = asegurarMaestriasJugador(state.yo);
  const cont = (m && m.contadores) || {};
  const nvCaza = calcularNivelMaestria(cont.cazador || 0, MAESTRIAS_DEF.cazador.xpPorNivel).nivel;
  badge.textContent = "Caza Nv." + nvCaza;
}

export function normalizarMaestriasJugador(yoArg) {
  const yo = yoArg || state.yo;
  const m = asegurarMaestriasJugador(yo);
  if (!m) return null;
  for (const clave of Object.keys(m.contadores)) {
    const val = Number(m.contadores[clave]);
    m.contadores[clave] = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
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
  window.registrarAccionMaestria = registrarAccionMaestria;
  window.registrarVictoriaMaestria = registrarVictoriaMaestria;
  window.obtenerBonusCombateMaestria = obtenerBonusCombateMaestria;
  window.refrescarBadgeMaestrias = refrescarBadgeMaestrias;
  window.establecerImagenMaestria = establecerImagenMaestria;
  window.obtenerImagenMaestria = obtenerImagenMaestria;
  window.IMAGENES_MAESTRIAS = IMAGENES_MAESTRIAS;
}
