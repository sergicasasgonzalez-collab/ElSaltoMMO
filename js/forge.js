import { state } from "./state.js";
import { guardarPartida } from "./db.js";
import { registrarMisionForjaCompletada, registrarForjaMaestria } from "./maestrias.js";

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

  const costesEl = document.getElementById("forjaCostesTxt");
  if (costesEl) {
    costesEl.textContent = `Coste: 1 Madera (${mad}/1) · 1 Hierro (${hie}/1) · 1 Carbón (${car}/1)`;
  }

  const btn = document.getElementById("btnForjarEspadaN1");
  if (btn) btn.disabled = !forja.desbloqueada;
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
  window[MISION_FORJA_ID] = completarMisionInicialForja;
}