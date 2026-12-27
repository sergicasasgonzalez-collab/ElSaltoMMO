// V0.53.0 Questeo — Sistema de tablones de misiones y tareas
import { state, ganarXpYSubirNiveles } from "./state.js";
import { guardarPartida } from "./db.js";
import { esCasillaMercado } from "./combat.js";
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function logMensaje(etiqueta, textoHtml) {
  if (typeof window !== "undefined" && typeof window.logMensaje === "function") {
    window.logMensaje(etiqueta, textoHtml);
  }
}
function mostrarAvisoSuceso(htmlMsg, esRespawn) {
  if (typeof window !== "undefined" && typeof window.mostrarAvisoSuceso === "function") {
    window.mostrarAvisoSuceso(htmlMsg, esRespawn);
  }
}
function pintarTodo() {
  if (typeof window !== "undefined" && typeof window.pintarTodo === "function") {
    window.pintarTodo();
  }
}

export const MISIONES_BASE_V053 = [
  {
    id: "q_bosque_10",
    titulo: "Limpieza en Bosque susurrante",
    tipo: "caza",
    zona: "bosque",
    objetivo: 10,
    recompensaXp: 120,
    recompensaOro: 45,
    descripcion: "Acaba con 10 enemigos en Bosque susurrante (zona fácil)."
  },
  {
    id: "q_mercado_invertir",
    titulo: "Invertir en la economía local",
    tipo: "compra",
    zona: "villa",
    objetivo: 1,
    recompensaXp: 50,
    recompensaOro: 15,
    descripcion: "Visita el mercado y compra al menos 1 objeto."
  },
  {
    id: "q_patrulla_cruce",
    titulo: "Patrulla del cruce de caminos",
    tipo: "patrulla",
    zona: "villa",
    coords: { x: 10, y: 10 },
    objetivo: 1,
    recompensaXp: 65,
    recompensaOro: 25,
    descripcion: "Acude al cruce de caminos (10, 10) y comprueba que todo está tranquilo."
  }
];

export const CONFIG_TABLONES_ZONA = {
  villa: {
    tipoAsentamiento: "ciudad",
    modo: "cantina_gremio",
    titulo: "Tablón del Gremio de Aventureros",
    subtitulo: "Interior de la Cantina del Gremio (sustituye al mercado en este salón)",
    casaGremioCoords: { x: 6, y: 5 }
  },
  bosque: {
    tipoAsentamiento: "poblado_pequeno",
    modo: "muralla_exterior",
    titulo: "Tablón de Muralla — Bosque susurrante",
    subtitulo: "Panel recogido frente a la muralla del poblado",
    murallaCoords: { x: 2, y: 10 }
  },
  dunas: {
    tipoAsentamiento: "poblado_pequeno",
    modo: "muralla_exterior",
    titulo: "Tablón de Muralla — Dunas",
    subtitulo: "Panel recogido frente a la muralla del asentamiento",
    murallaCoords: { x: 2, y: 10 }
  }
};

export function asegurarEstadoMisiones() {
  if (!state.yo.misiones || typeof state.yo.misiones !== "object") {
    state.yo.misiones = {
      activas: {},
      completadas: [],
      reclamadas: [],
      progreso: {
        killsBosque: 0,
        comprasMercado: 0,
        patrullaCruce: false
      }
    };
  }
  const m = state.yo.misiones;
  if (!m.activas) m.activas = {};
  if (!Array.isArray(m.completadas)) m.completadas = [];
  if (!Array.isArray(m.reclamadas)) m.reclamadas = [];
  if (!m.progreso) m.progreso = { killsBosque: 0, comprasMercado: 0, patrullaCruce: false };
  return m;
}

export function obtenerEdicionCasillaTablon(zona, x, y) {
  const key = String(zona || "villa") + ":" + Number(x) + "," + Number(y);
  const ediciones = state.EDICIONES_MAPA;
  if (!ediciones || typeof ediciones !== "object") return null;
  const ed = ediciones[key];
  return (ed && typeof ed === "object") ? ed : null;
}

export function esTablonDeGremioEnInterior(zona, x, y, interiorActivo) {
  const ed = obtenerEdicionCasillaTablon(zona, x, y);
  if (ed && ed.esTablon) {
    if (ed.tablonModo === "muralla_exterior") return false;
    return ed.tablonModo === "interior_gremio" || Boolean(interiorActivo);
  }
  const cfg = CONFIG_TABLONES_ZONA[zona];
  if (!cfg || cfg.modo !== "cantina_gremio") return false;
  if (interiorActivo) return true;
  return cfg.casaGremioCoords && cfg.casaGremioCoords.x === Number(x) && cfg.casaGremioCoords.y === Number(y);
}

export function esTablonMurallaPoblado(zona, x, y) {
  const ed = obtenerEdicionCasillaTablon(zona, x, y);
  if (ed && ed.esTablon) {
    return ed.tablonModo === "muralla_exterior";
  }
  const cfg = CONFIG_TABLONES_ZONA[zona];
  if (!cfg || cfg.modo !== "muralla_exterior") return false;
  const c = cfg.murallaCoords;
  return c && Number(x) === c.x && Number(y) === c.y;
}


function mostrarToastMision(titulo, actual, objetivo, completada = false) {
  if (typeof document === "undefined" || !document.body) return;
  let stack = document.getElementById("questToastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "questToastStack";
    stack.style.cssText =
      "position:fixed;right:18px;bottom:18px;z-index:2147483647;display:flex;flex-direction:column;gap:8px;max-width:320px;pointer-events:none;";
    document.body.appendChild(stack);
  } else if (stack.parentElement !== document.body) {
    document.body.appendChild(stack);
  }
  stack.style.zIndex = "2147483647";
  const toast = document.createElement("div");
  const borderColor = completada ? "#34d399" : "#f59e0b";
  toast.style.cssText =
    "background:rgba(15,23,42,0.95);color:#f8fafc;border:1px solid " + borderColor +
    ";border-left:4px solid " + borderColor +
    ";border-radius:10px;padding:10px 12px;box-shadow:0 10px 25px rgba(0,0,0,0.45);" +
    "font-size:12px;line-height:1.35;opacity:0;transform:translateY(8px);transition:all 0.22s ease;";
  const estado = completada ? " ¡Lista para entregar!" : "";
  toast.innerHTML =
    '<div style="font-weight:700;color:#fde68a;margin-bottom:2px;">Misión · ' + escapeHtml(titulo) + '</div>' +
    '<div style="color:#e2e8f0;">Progreso: <strong>' + actual + ' / ' + objetivo + '</strong>' + estado + '</div>';
  stack.appendChild(toast);
  requestAnimationFrame(() => {
    toast.style.opacity = "1";
    toast.style.transform = "translateY(0)";
  });
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    setTimeout(() => toast.remove(), 250);
  }, 6800);
}

export function registrarEventoMision(evento, payload = {}) {
  const m = asegurarEstadoMisiones();
  let cambio = false;

  if (evento === "kill_enemigo" && payload.zona === "bosque") {
    m.progreso.killsBosque = (m.progreso.killsBosque || 0) + 1;
    cambio = true;
  } else if (evento === "compra_mercado") {
    const enLocal = typeof payload.enMercadoLocal === "boolean"
      ? payload.enMercadoLocal
      : esCasillaMercado(state.yo.zona, state.yo.x, state.yo.y);
    if (enLocal) {
      m.progreso.comprasMercado = (m.progreso.comprasMercado || 0) + Math.max(1, Number(payload.cantidad || 1));
      cambio = true;
    }
  } else if (evento === "mover_casilla") {
    const q = MISIONES_BASE_V053.find((x) => x.id === "q_patrulla_cruce");
    if (q && payload.zona === q.zona && Number(payload.x) === q.coords.x && Number(payload.y) === q.coords.y) {
      if (!m.progreso.patrullaCruce) {
        m.progreso.patrullaCruce = true;
        cambio = true;
      }
    }
  }

  if (!cambio) return;

  MISIONES_BASE_V053.forEach((q) => {
    if (!m.activas[q.id]) return;
    const actual = obtenerProgresoMision(q.id);
    const prev = typeof m.activas[q.id].ultimoProgreso === "number" ? m.activas[q.id].ultimoProgreso : 0;
    if (actual > prev) {
      m.activas[q.id].ultimoProgreso = actual;
      const yaCompleta = m.completadas.includes(q.id);
      if (actual >= q.objetivo && !yaCompleta) {
        m.completadas.push(q.id);
        logMensaje("Questeo", "¡Tarea completada: <strong>" + escapeHtml(q.titulo) + "</strong>! Vuelve al tablón para reclamar.");
      }
      mostrarToastMision(q.titulo, actual, q.objetivo, actual >= q.objetivo);
    }
  });
}

export function obtenerProgresoMision(questId) {
  const m = asegurarEstadoMisiones();
  if (questId === "q_bosque_10") return Math.min(10, m.progreso.killsBosque || 0);
  if (questId === "q_mercado_invertir") return Math.min(1, m.progreso.comprasMercado || 0);
  if (questId === "q_patrulla_cruce") return m.progreso.patrullaCruce ? 1 : 0;
  return 0;
}

export function aceptarMision(questId) {
  const m = asegurarEstadoMisiones();
  const q = MISIONES_BASE_V053.find((x) => x.id === questId);
  if (!q || m.activas[questId] || m.reclamadas.includes(questId)) return;
  m.activas[questId] = { aceptadaEn: Date.now(), ultimoProgreso: obtenerProgresoMision(questId) };
  logMensaje("Questeo", "Aceptaste el encargo: <strong>" + escapeHtml(q.titulo) + "</strong>.");
  renderizarTablonMisiones();
  guardarPartida();
}

export function reclamarRecompensaMision(questId) {
  const m = asegurarEstadoMisiones();
  const q = MISIONES_BASE_V053.find((x) => x.id === questId);
  if (!q || m.reclamadas.includes(questId)) return;
  if (obtenerProgresoMision(questId) < q.objetivo) return;

  m.reclamadas.push(questId);
  delete m.activas[questId];
  state.yo.oro = (state.yo.oro || 0) + q.recompensaOro;
  const resLvl = ganarXpYSubirNiveles(q.recompensaXp);
  const lvlTxt = resLvl.subioNiveles > 0
    ? (" · ¡Subiste +" + resLvl.subioNiveles + " nivel(es) -> Nivel " + state.yo.nivel + "!")
    : "";
  logMensaje(
    "Questeo",
    "Recompensa reclamada por <strong>" + escapeHtml(q.titulo) + "</strong>: +" + q.recompensaOro + " oro y +" + q.recompensaXp + " XP" + lvlTxt + "."
  );
  if (resLvl.subioNiveles > 0) {
    mostrarAvisoSuceso("¡Subida de nivel! Ahora eres <strong>Nivel " + state.yo.nivel + "</strong> y tienes <strong>" + state.yo.puntosStat + "</strong> puntos de atributo libres.", false);
  }
  renderizarTablonMisiones();
  pintarTodo();
  guardarPartida();
}

export function abrirTablonMisiones(zonaOverride = null) {
  const zona = zonaOverride || state.yo.zona || "villa";
  const cfg = CONFIG_TABLONES_ZONA[zona] || CONFIG_TABLONES_ZONA.villa;
  state.tablonZonaActiva = zona;

  let modal = document.getElementById("tablonMisionesModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "tablonMisionesModal";
    modal.className = "mercado-backdrop";
    modal.innerHTML =
      '<div class="modal-card" style="max-width:640px;">' +
        '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">' +
          '<div>' +
            '<h3 id="tablonTitulo" style="margin:0;"></h3>' +
            '<div id="tablonSubtitulo" class="muted" style="font-size:12px;"></div>' +
          '</div>' +
          '<button type="button" class="mini-btn" onclick="cerrarTablonMisiones()">Cerrar</button>' +
        '</div>' +
        '<div id="tablonListaMisiones" style="display:flex;flex-direction:column;gap:8px;"></div>' +
      '</div>';
    document.body.appendChild(modal);
  } else {
    modal.classList.add("mercado-backdrop");
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }
  }

  const elTit = document.getElementById("tablonTitulo");
  const elSub = document.getElementById("tablonSubtitulo");
  if (elTit) elTit.textContent = cfg.titulo;
  if (elSub) elSub.textContent = cfg.subtitulo;

  modal.classList.remove("hidden");
  renderizarTablonMisiones();
}

export function cerrarTablonMisiones() {
  const modal = document.getElementById("tablonMisionesModal");
  if (modal) modal.classList.add("hidden");
}

export function renderizarTablonMisiones() {
  const cont = document.getElementById("tablonListaMisiones");
  if (!cont) return;
  const m = asegurarEstadoMisiones();

  cont.innerHTML = MISIONES_BASE_V053.map((q) => {
    const prog = obtenerProgresoMision(q.id);
    const reclamada = m.reclamadas.includes(q.id);
    const activa = Boolean(m.activas[q.id]);
    const listaParaReclamar = !reclamada && prog >= q.objetivo;

    let accionHtml = "";
    if (reclamada) {
      accionHtml = '<span class="pill safe">Completada</span>';
    } else if (listaParaReclamar) {
      accionHtml = '<button type="button" class="mini-btn main" onclick="reclamarRecompensaMision(\'' + q.id + '\')">Reclamar</button>';
    } else if (activa) {
      accionHtml = '<span class="pill">En curso</span>';
    } else {
      accionHtml = '<button type="button" class="mini-btn" onclick="aceptarMision(\'' + q.id + '\')">Aceptar</button>';
    }

    return (
      '<div class="inv-item" style="align-items:flex-start;">' +
        '<div>' +
          '<strong>' + escapeHtml(q.titulo) + '</strong>' +
          '<div class="inv-item-meta">' + escapeHtml(q.descripcion) + '</div>' +
          '<div class="muted" style="font-size:11px;margin-top:4px;">Progreso: ' + prog + ' / ' + q.objetivo + ' · Recompensa: +' + q.recompensaOro + ' oro, +' + q.recompensaXp + ' XP</div>' +
        '</div>' +
        '<div style="flex-shrink:0;">' + accionHtml + '</div>' +
      '</div>'
    );
  }).join("");
}

window.abrirTablonMisiones = abrirTablonMisiones;
window.cerrarTablonMisiones = cerrarTablonMisiones;
window.aceptarMision = aceptarMision;
window.reclamarRecompensaMision = reclamarRecompensaMision;
