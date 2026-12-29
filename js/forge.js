import { state } from "./state.js";
import { guardarPartida } from "./db.js";
import {
  MAESTRIAS_DEF,
  calcularNivelMaestria,
  registrarMisionForjaCompletada,
  registrarForjaMaestria
} from "./maestrias.js";

const MISION_FORJA_ID = "forja_iniciacion_nv1";

export function normalizarProfesionesJugador() {
  if (!state.yo || typeof state.yo !== "object") return;
  if (!state.yo.profesiones || typeof state.yo.profesiones !== "object") {
    state.yo.profesiones = {};
  }
  if (!state.yo.profesiones.forja) {
    state.yo.profesiones.forja = {
      desbloqueada: false,
      rango: "Sin iniciar",
      nivel: 0,
      xp: 0,
      misionCompletada: false
    };
  }
}

export function esCasillaForja(zId, x, y) {
  const nx = Number(x);
  const ny = Number(y);
  const coordKey = `${zId}:${nx},${ny}`;
  const ed = state.EDICIONES_MAPA && state.EDICIONES_MAPA[coordKey];
  const punt = state.IMAGENES_PUNTUALES && state.IMAGENES_PUNTUALES[coordKey];
  if (ed && (ed.tipo === "forja" || ed.tipo === "herreria")) return true;
  const tit = ((ed && ed.titulo) || (punt && punt.titulo) || "").toLowerCase();
  return tit.includes("forja") || tit.includes("herrer");
}

function contarRecursoMochila(nombreClave) {
  const mochila = Array.isArray(state.yo?.mochila) ? state.yo.mochila : [];
  const patron = new RegExp(nombreClave, "i");
  let total = 0;
  for (const entry of mochila) {
    if (typeof entry === "string") {
      if (patron.test(entry)) total += 1;
    } else if (entry && typeof entry === "object") {
      const nom = String(entry.nombre || entry.id || "");
      if (patron.test(nom)) total += Math.max(1, Number(entry.cantidad) || 1);
    }
  }
  return total;
}

function consumirRecursoMochila(nombreClave, cantidad) {
  let restante = cantidad;
  const mochila = Array.isArray(state.yo?.mochila) ? state.yo.mochila : [];
  const patron = new RegExp(nombreClave, "i");
  for (let i = mochila.length - 1; i >= 0 && restante > 0; i--) {
    const entry = mochila[i];
    if (typeof entry === "string" && patron.test(entry)) {
      mochila.splice(i, 1);
      restante -= 1;
    } else if (entry && typeof entry === "object") {
      const nom = String(entry.nombre || entry.id || "");
      if (patron.test(nom)) {
        const cant = Math.max(1, Number(entry.cantidad) || 1);
        if (cant <= restante) {
          mochila.splice(i, 1);
          restante -= cant;
        } else {
          entry.cantidad = cant - restante;
          restante = 0;
        }
      }
    }
  }
  return restante === 0;
}


function obtenerNivelEfectivoForja() {
  normalizarProfesionesJugador();
  const yo = state.yo || {};
  const m = yo.maestrias || {};
  const cont = m.contadores || {};
  const desbl = m.desbloqueadas || {};
  const def = MAESTRIAS_DEF && MAESTRIAS_DEF.forjador;
  const paso = Math.max(1, Number(def?.xpPorNivel) || 5);
  const pts = Math.max(0, Number(cont.forjador) || 0);
  const activa = Boolean(desbl.forjador) || pts > 0 || Boolean(yo.profesiones?.forja?.desbloqueada);
  const nivelMaestria = calcularNivelMaestria(pts, paso, activa).nivel;
  const nivelLocal = Number(yo.profesiones?.forja?.nivel) || 0;
  return Math.max(nivelMaestria, nivelLocal, activa ? 1 : 0);
}

function extraerNivelEspada(nombreItem) {
  const s = String(nombreItem || "").trim();
  const match = s.match(/espada\s+b[aá]sica\s*\(nv\.\s*(\d+)\)/i);
  if (match) return Math.max(1, Number(match[1]) || 1);
  if (/^espada\s+b[aá]sica$/i.test(s)) return 1;
  return null;
}

function contarEspadasPorNivel(nivelBuscado) {
  const mochila = Array.isArray(state.yo?.mochila) ? state.yo.mochila : [];
  let total = 0;
  for (const entry of mochila) {
    if (typeof entry === "string") {
      if (extraerNivelEspada(entry) === nivelBuscado) total += 1;
    } else if (entry && typeof entry === "object") {
      const nom = String(entry.nombre || entry.id || "");
      if (extraerNivelEspada(nom) === nivelBuscado) {
        total += Math.max(1, Number(entry.cantidad) || 1);
      }
    }
  }
  return total;
}

function consumirEspadaPorNivel(nivelBuscado, cantidad) {
  let restante = cantidad;
  const mochila = Array.isArray(state.yo?.mochila) ? state.yo.mochila : [];
  for (let i = mochila.length - 1; i >= 0 && restante > 0; i--) {
    const entry = mochila[i];
    if (typeof entry === "string" && extraerNivelEspada(entry) === nivelBuscado) {
      mochila.splice(i, 1);
      restante -= 1;
    } else if (entry && typeof entry === "object") {
      const nom = String(entry.nombre || entry.id || "");
      if (extraerNivelEspada(nom) === nivelBuscado) {
        const cant = Math.max(1, Number(entry.cantidad) || 1);
        if (cant <= restante) {
          mochila.splice(i, 1);
          restante -= cant;
        } else {
          entry.cantidad = cant - restante;
          restante = 0;
        }
      }
    }
  }
  return restante === 0;
}

export function abrirForjaModal() {
  normalizarProfesionesJugador();
  const modal = document.getElementById("forjaModal");
  if (!modal) return;
  if (modal.parentElement !== document.body) document.body.appendChild(modal);
  pintarForjaModal();
  modal.classList.remove("hidden");
}

export function cerrarForjaModal() {
  const modal = document.getElementById("forjaModal");
  if (modal) modal.classList.add("hidden");
}

export function pintarForjaModal() {
  normalizarProfesionesJugador();
  const forja = state.yo.profesiones.forja;
  const mad = contarRecursoMochila("madera");
  const hie = contarRecursoMochila("hierro");
  const car = contarRecursoMochila("carb[oó]n");

  const profEl = document.getElementById("forjaProfesionTxt");
  if (profEl) {
    profEl.textContent = forja.desbloqueada
      ? `${forja.rango} · Nivel ${forja.nivel} (XP: ${forja.xp})`
      : "Aún no eres Aprendiz de Forja";
  }

  const misionEl = document.getElementById("forjaMisionBox");
  if (misionEl) {
    if (forja.misionCompletada) {
      misionEl.innerHTML =
        '<strong>Misión inicial completada:</strong> Permisos de <em>Aprendiz de Forja (Nv. 1)</em> activos.';
    } else {
      misionEl.innerHTML =
        '<div><strong>Misión inicial:</strong> Reúne al menos <strong>1 de hierro</strong> y <strong>1 de carbón</strong> para obtener el rango <strong>Aprendiz de Forja (Nv. 1)</strong>.</div>' +
        `<div class="muted" style="font-size:12px;margin-top:4px;">Tienes: Hierro ${hie}/1 · Carbón ${car}/1</div>` +
        '<button type="button" class="mini-btn" style="margin-top:8px;" onclick="completarMisionInicialForja()">Completar iniciación</button>';
    }
  }

  const nvForja = obtenerNivelEfectivoForja();
  const ptsForja = Math.max(0, Number(state.yo?.maestrias?.contadores?.forjador) || 0);
  const enTramo = ptsForja % 5;

  const costesEl = document.getElementById("forjaCostesTxt");
  if (costesEl) {
    costesEl.textContent =
      `Maestría Forja Nv.${nvForja} (${enTramo}/5 para sig. nivel) · ` +
      `Coste espada: 1 Madera (${mad}/1) · 1 Hierro (${hie}/1) · 1 Carbón (${car}/1)`;
  }

  const btn = document.getElementById("btnForjarEspadaN1");
  if (btn) btn.disabled = !forja.desbloqueada;

  let panelExtra = document.getElementById("forjaProgresionExtra");
  const modalCard = document.querySelector("#forjaModal .modal-card") || document.getElementById("forjaModal");
  if (!panelExtra && modalCard) {
    panelExtra = document.createElement("div");
    panelExtra.id = "forjaProgresionExtra";
    panelExtra.className = "subbox";
    panelExtra.style.marginTop = "10px";
    modalCard.appendChild(panelExtra);
  }
  if (panelExtra) {
    const puedeHerramientas = nvForja >= 2;
    const puedeCuchillo = nvForja >= 3;
    const puedeFusion = nvForja >= 4;
    const espN1 = contarEspadasPorNivel(1);
    const espN2 = contarEspadasPorNivel(2);

    panelExtra.innerHTML = `
      <div style="font-size:13px;font-weight:700;margin-bottom:6px;">Desbloqueos por nivel de Forja (5 productos = 1 nivel)</div>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <button type="button" class="mini-btn" ${puedeHerramientas ? "" : "disabled"} onclick="forjarHachaLenador()">
          ${puedeHerramientas ? "Forjar Hacha de leñador (Nv.2)" : "Hacha de leñador (Req. Nv.2)"}
        </button>
        <button type="button" class="mini-btn" ${puedeHerramientas ? "" : "disabled"} onclick="forjarPicoMineria()">
          ${puedeHerramientas ? "Forjar Pico de minería (Nv.2)" : "Pico de minería (Req. Nv.2)"}
        </button>
        <button type="button" class="mini-btn" ${puedeCuchillo ? "" : "disabled"} onclick="forjarCuchilloRecolector()">
          ${puedeCuchillo ? "Forjar Cuchillo de recolector (Nv.3)" : "Cuchillo de recolector (Req. Nv.3)"}
        </button>
      </div>
      <div class="subbox" style="padding:8px;background:rgba(15,23,42,0.5);">
        <div style="font-size:12px;font-weight:700;">Fusión en yunque ${puedeFusion ? "(Activa)" : "(Bloqueada · Req. Nv.4)"}</div>
        <div class="muted" style="font-size:12px;margin:4px 0;">
          Junta 2 espadas iguales para subir +1 nivel. Espadas Nv.1: ${espN1} · Espadas Nv.2: ${espN2}
        </div>
        <button type="button" class="mini-btn main" ${puedeFusion && espN1 >= 2 ? "" : "disabled"} onclick="fusionarEspadasYunque(1)">
          Fusionar 2× Espada básica (Nv. 1) → Nv. 2
        </button>
      </div>
    `;
  }
}

export function forjarHachaLenador() {
  normalizarProfesionesJugador();
  const msgEl = document.getElementById("forjaMsg");
  if (obtenerNivelEfectivoForja() < 2) {
    if (msgEl) msgEl.textContent = "Necesitas Forja Nivel 2 para desbloquear el Hacha de leñador.";
    return;
  }
  if (contarRecursoMochila("madera") < 1 || contarRecursoMochila("hierro") < 1) {
    if (msgEl) msgEl.textContent = "Necesitas 1 Madera y 1 Hierro para forjar el Hacha de leñador.";
    return;
  }
  consumirRecursoMochila("madera", 1);
  consumirRecursoMochila("hierro", 1);
  if (!Array.isArray(state.yo.mochila)) state.yo.mochila = [];
  state.yo.mochila.push("Hacha de leñador");
  registrarForjaMaestria(1, { silencioso: false });
  if (msgEl) msgEl.textContent = "¡Has forjado un «Hacha de leñador»! (+1 progreso de Forja)";
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  pintarForjaModal();
  guardarPartida();
}

export function forjarPicoMineria() {
  normalizarProfesionesJugador();
  const msgEl = document.getElementById("forjaMsg");
  if (obtenerNivelEfectivoForja() < 2) {
    if (msgEl) msgEl.textContent = "Necesitas Forja Nivel 2 para desbloquear el Pico de minería.";
    return;
  }
  if (contarRecursoMochila("madera") < 1 || contarRecursoMochila("hierro") < 2) {
    if (msgEl) msgEl.textContent = "Necesitas 1 Madera y 2 Hierro para forjar el Pico de minería.";
    return;
  }
  consumirRecursoMochila("madera", 1);
  consumirRecursoMochila("hierro", 2);
  if (!Array.isArray(state.yo.mochila)) state.yo.mochila = [];
  state.yo.mochila.push("Pico de minería");
  registrarForjaMaestria(1, { silencioso: false });
  if (msgEl) msgEl.textContent = "¡Has forjado un «Pico de minería»! (+1 progreso de Forja)";
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  pintarForjaModal();
  guardarPartida();
}

export function forjarCuchilloRecolector() {
  normalizarProfesionesJugador();
  const msgEl = document.getElementById("forjaMsg");
  if (obtenerNivelEfectivoForja() < 3) {
    if (msgEl) msgEl.textContent = "Necesitas Forja Nivel 3 para desbloquear el Cuchillo de recolector.";
    return;
  }
  if (contarRecursoMochila("hierro") < 1 || contarRecursoMochila("carb[oó]n") < 1) {
    if (msgEl) msgEl.textContent = "Necesitas 1 Hierro y 1 Carbón para forjar el Cuchillo de recolector.";
    return;
  }
  consumirRecursoMochila("hierro", 1);
  consumirRecursoMochila("carb[oó]n", 1);
  if (!Array.isArray(state.yo.mochila)) state.yo.mochila = [];
  state.yo.mochila.push("Cuchillo de recolector");
  registrarForjaMaestria(1, { silencioso: false });
  if (msgEl) msgEl.textContent = "¡Has forjado un «Cuchillo de recolector» (bono opcional de recolección)!";
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  pintarForjaModal();
  guardarPartida();
}

export function fusionarEspadasYunque(nivelOrigen = 1) {
  normalizarProfesionesJugador();
  const msgEl = document.getElementById("forjaMsg");
  const nvOrig = Math.max(1, Number(nivelOrigen) || 1);
  if (obtenerNivelEfectivoForja() < 4) {
    if (msgEl) msgEl.textContent = "La Fusión en yunque se desbloquea en Forja Nivel 4.";
    return false;
  }
  if (contarEspadasPorNivel(nvOrig) < 2) {
    if (msgEl) msgEl.textContent = `Necesitas 2 Espada básica (Nv. ${nvOrig}) para fusionar.`;
    return false;
  }
  consumirEspadaPorNivel(nvOrig, 2);
  const nvDestino = nvOrig + 1;
  if (!Array.isArray(state.yo.mochila)) state.yo.mochila = [];
  state.yo.mochila.push(`Espada básica (Nv. ${nvDestino})`);
  if (msgEl) msgEl.textContent = `¡Fusión completada! 2× Espada básica (Nv. ${nvOrig}) → Espada básica (Nv. ${nvDestino}).`;
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Forja", `Fusionaste en el yunque → <strong>Espada básica (Nv. ${nvDestino})</strong>.`);
  }
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  pintarForjaModal();
  guardarPartida();
  return true;
}

export function completarMisionInicialForja() {
  normalizarProfesionesJugador();
  const forja = state.yo.profesiones.forja;
  const msgEl = document.getElementById("forjaMsg");
  if (forja.misionCompletada) {
    if (msgEl) msgEl.textContent = "Ya completaste la misión inicial de la Forja.";
    return;
  }
  const hie = contarRecursoMochila("hierro");
  const car = contarRecursoMochila("carb[oó]n");
  if (hie < 1 || car < 1) {
    if (msgEl) msgEl.textContent = "Necesitas al menos 1 de hierro y 1 de carbón en la mochila para superar la iniciación.";
    return;
  }
  forja.misionCompletada = true;
  forja.desbloqueada = true;
  forja.rango = "Aprendiz de Forja";
  forja.nivel = Math.max(1, Number(forja.nivel) || 1);
  if (typeof registrarMisionForjaCompletada === "function") {
    registrarMisionForjaCompletada();
  } else if (typeof window.registrarMisionForjaCompletada === "function") {
    window.registrarMisionForjaCompletada();
  }
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Forja", "¡Misión superada! Te conviertes en <strong>Aprendiz de Forja (Nv. 1)</strong>.");
  }
  if (msgEl) msgEl.textContent = "¡Desbloqueado! Ahora eres Aprendiz de Forja (Nv. 1).";
  pintarForjaModal();
  guardarPartida();
}

export function forjarEspadaBasicaN1() {
  normalizarProfesionesJugador();
  const forja = state.yo.profesiones.forja;
  const msgEl = document.getElementById("forjaMsg");
  if (!forja.desbloqueada) {
    if (msgEl) msgEl.textContent = "Primero completa la misión inicial para desbloquear la Forja.";
    return;
  }
  if (
    contarRecursoMochila("madera") < 1 ||
    contarRecursoMochila("hierro") < 1 ||
    contarRecursoMochila("carb[oó]n") < 1
  ) {
    if (msgEl) msgEl.textContent = "Te faltan recursos (necesitas 1 madera, 1 hierro y 1 carbón).";
    return;
  }
  consumirRecursoMochila("madera", 1);
  consumirRecursoMochila("hierro", 1);
  consumirRecursoMochila("carb[oó]n", 1);

  if (!Array.isArray(state.yo.mochila)) state.yo.mochila = [];
  state.yo.mochila.push("Espada básica (Nv. 1)");
  forja.xp = (Number(forja.xp) || 0) + 15;
  if (typeof registrarForjaMaestria === "function") {
    registrarForjaMaestria(1, { silencioso: false });
  } else if (typeof window.registrarForjaMaestria === "function") {
    window.registrarForjaMaestria(1, { silencioso: false });
  }

  if (msgEl) msgEl.textContent = "¡Has forjado una «Espada básica (Nv. 1)»! (+15 XP de Forja)";
  if (typeof window.logMensaje === "function") {
    window.logMensaje("Forja", "Forjaste <strong>Espada básica (Nv. 1)</strong>.");
  }
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  pintarForjaModal();
  guardarPartida();
}

if (typeof window !== "undefined") {
  window.abrirForjaModal = abrirForjaModal;
  window.cerrarForjaModal = cerrarForjaModal;
  window.completarMisionInicialForja = completarMisionInicialForja;
  window.forjarEspadaBasicaN1 = forjarEspadaBasicaN1;
  window.forjarHachaLenador = forjarHachaLenador;
  window.forjarPicoMineria = forjarPicoMineria;
  window.forjarCuchilloRecolector = forjarCuchilloRecolector;
  window.fusionarEspadasYunque = fusionarEspadasYunque;
  window[MISION_FORJA_ID] = completarMisionInicialForja;
}