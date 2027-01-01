/**
 * time_bank.js
 * Módulo de reloj global (ciclo día/noche) y banca con intereses diarios in-game.
 *
 * Ciclo configurado:
 *   - 12 minutos reales de DÍA  (06:00 - 17:59)
 *   - 12 minutos reales de NOCHE (18:00 - 05:59)
 *   - Total: 24 minutos reales = 1 día in-game (1.440 minutos in-game)
 *   - Equivalencia: 1 segundo real = 1 minuto in-game
 *
 * Reglas del banco:
 *   - Interés ONLINE (conectado):  5% por día in-game (compuesto)
 *   - Interés OFFLINE (desconectado): 1% por día in-game (compuesto)
 *   - Tope opcional de días offline remunerados (MAX_DIAS_OFFLINE)
 */

import { state } from "./state.js";
import { guardarPartida } from "./db.js";

// ==========================================
// CONFIGURACIÓN GLOBAL (fácil de ajustar)
// ==========================================
export const CONFIG_TIEMPO_BANCA = {
  MINUTOS_IN_GAME_POR_DIA: 1440,
  MS_POR_MINUTO_IN_GAME: 1000,          // 1 segundo real = 1 minuto in-game -> 24 min = 1 día
  MINUTO_INICIO_DIA: 360,               // 06:00
  MINUTO_INICIO_NOCHE: 1080,            // 18:00
  TASA_INTERES_ONLINE: 0.05,            // 5% diario conectado
  TASA_INTERES_OFFLINE: 0.01,           // 1% diario desconectado
  MAX_DIAS_OFFLINE: 14,                 // Tope de días offline que generan interés (pon Infinity para sin tope)
  MAX_HISTORIAL_BANCA: 15,              // Máximo de registros guardados en el historial
  REDONDEO: "floor"                     // "floor" | "round"
};

let _relojTimer = null;
let _callbacksCambioFase = [];
let _callbacksCambioDia = [];

// ==========================================
// NORMALIZACIÓN DEL ESTADO
// ==========================================
export function asegurarEstructuraTiempoYBanca() {
  if (!state.yo || typeof state.yo !== "object") return null;

  if (!state.yo.relojMundo || typeof state.yo.relojMundo !== "object") {
    restaurarRespaldoLocalBanca();
  }
  if (!state.yo.relojMundo || typeof state.yo.relojMundo !== "object") {
    state.yo.relojMundo = {
      dia: 1,
      minutoDelDia: CONFIG_TIEMPO_BANCA.MINUTO_INICIO_DIA, // Empieza a las 06:00
      ultimoTimestamp: Date.now()
    };
  } else {
    state.yo.relojMundo.dia = Math.max(1, Number(state.yo.relojMundo.dia) || 1);
    const min = Number(state.yo.relojMundo.minutoDelDia);
    state.yo.relojMundo.minutoDelDia = Number.isFinite(min)
      ? ((min % CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA) + CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA) % CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA
      : CONFIG_TIEMPO_BANCA.MINUTO_INICIO_DIA;
    state.yo.relojMundo.ultimoTimestamp = Number(state.yo.relojMundo.ultimoTimestamp) || Date.now();
  }

  if (!state.yo.banca || typeof state.yo.banca !== "object") {
    state.yo.banca = {
      saldo: 0,
      ultimoDiaInteres: state.yo.relojMundo.dia,
      totalInteresesGanados: 0,
      historial: []
    };
  } else {
    state.yo.banca.saldo = Math.max(0, Number(state.yo.banca.saldo) || 0);
    state.yo.banca.ultimoDiaInteres = Math.max(1, Number(state.yo.banca.ultimoDiaInteres) || state.yo.relojMundo.dia);
    state.yo.banca.totalInteresesGanados = Math.max(0, Number(state.yo.banca.totalInteresesGanados) || 0);
    if (!Array.isArray(state.yo.banca.historial)) state.yo.banca.historial = [];
  }

  if (!state.yo.banca.historial.length && state.yo.banca.saldo === 0) restaurarRespaldoLocalBanca();
  return { reloj: state.yo.relojMundo, banca: state.yo.banca };
}

// ==========================================
// HELPERS DE TIEMPO Y FASE
// ==========================================
export function obtenerFaseDia(minutoDelDia) {
  const m = Number(minutoDelDia ?? state.yo?.relojMundo?.minutoDelDia ?? CONFIG_TIEMPO_BANCA.MINUTO_INICIO_DIA);
  return (m >= CONFIG_TIEMPO_BANCA.MINUTO_INICIO_DIA && m < CONFIG_TIEMPO_BANCA.MINUTO_INICIO_NOCHE)
    ? "dia"
    : "noche";
}

export function formatearHoraInGame(minutoDelDia) {
  const total = Math.floor(
    ((Number(minutoDelDia) || 0) % CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA + CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA) %
    CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA
  );
  const hh = String(Math.floor(total / 60)).padStart(2, "0");
  const mm = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function obtenerEstadoReloj() {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) {
    return { dia: 1, minutoDelDia: 360, horaTexto: "06:00", fase: "dia", esNoche: false };
  }
  const { reloj } = data;
  const fase = obtenerFaseDia(reloj.minutoDelDia);
  return {
    dia: reloj.dia,
    minutoDelDia: Math.floor(reloj.minutoDelDia),
    horaTexto: formatearHoraInGame(reloj.minutoDelDia),
    fase,
    esNoche: fase === "noche"
  };
}

function redondearOro(valor) {
  return CONFIG_TIEMPO_BANCA.REDONDEO === "round" ? Math.round(valor) : Math.floor(valor);
}

function persistirPartidaBanca() {
  try {
    if (typeof guardarPartida === "function") {
      const r = guardarPartida();
      if (r && typeof r.catch === "function") r.catch(() => {});
    }
  } catch (_) {}
  try {
    if (typeof window.guardarPartida === "function") {
      const r = window.guardarPartida();
      if (r && typeof r.catch === "function") r.catch(() => {});
    }
  } catch (_) {}
  try {
    if (state?.yo) {
      const clave = state.yo.nombre || state.yo.id || "default";
      localStorage.setItem(`elsalto_banca_${clave}`, JSON.stringify({
        banca: state.yo.banca,
        relojMundo: state.yo.relojMundo,
        oro: state.yo.oro
      }));
    }
  } catch (_) {}
}

export function restaurarRespaldoLocalBanca() {
  try {
    if (!state?.yo) return false;
    const clave = state.yo.nombre || state.yo.id || "default";
    const raw = localStorage.getItem(`elsalto_banca_${clave}`);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap !== "object") return false;
    if (snap.banca && (!state.yo.banca || (Number(state.yo.banca.saldo) || 0) === 0 && (Number(snap.banca.saldo) || 0) > 0)) {
      state.yo.banca = snap.banca;
      if (typeof snap.oro === "number") {
        state.yo.oro = snap.oro;
      }
    }
    if (snap.relojMundo && typeof snap.relojMundo === "object") {
      const cur = state.yo.relojMundo;
      const snapDia = Number(snap.relojMundo.dia) || 1;
      const snapTs = Number(snap.relojMundo.ultimoTimestamp) || 0;
      const curDia = cur ? (Number(cur.dia) || 1) : 0;
      const curTs = cur ? (Number(cur.ultimoTimestamp) || 0) : 0;
      if (!cur || snapDia > curDia || (snapDia === curDia && snapTs > curTs)) {
        state.yo.relojMundo = {
          dia: snapDia,
          minutoDelDia: Number(snap.relojMundo.minutoDelDia) || CONFIG_TIEMPO_BANCA.MINUTO_INICIO_DIA,
          ultimoTimestamp: snapTs || Date.now()
        };
      }
    }
    return true;
  } catch (_) {
    return false;
  }
}

function registrarHistorialBanca(entrada) {
  const banca = state.yo?.banca;
  if (!banca) return;
  if (!Array.isArray(banca.historial)) banca.historial = [];
  banca.historial.unshift({
    ...entrada,
    timestamp: Date.now()
  });
  if (banca.historial.length > CONFIG_TIEMPO_BANCA.MAX_HISTORIAL_BANCA) {
    banca.historial.length = CONFIG_TIEMPO_BANCA.MAX_HISTORIAL_BANCA;
  }
}

// ==========================================
// CÁLCULO DE INTERESES (ONLINE / OFFLINE)
// ==========================================
function aplicarInteresesPorDias(diasTranscurridos, modo = "online") {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data || diasTranscurridos <= 0) return { diasAplicados: 0, ganancia: 0, modo };

  const { reloj, banca } = data;
  const esOffline = modo === "offline";
  const diasEfectivos = esOffline && Number.isFinite(CONFIG_TIEMPO_BANCA.MAX_DIAS_OFFLINE)
    ? Math.min(diasTranscurridos, CONFIG_TIEMPO_BANCA.MAX_DIAS_OFFLINE)
    : diasTranscurridos;

  const tasa = esOffline
    ? CONFIG_TIEMPO_BANCA.TASA_INTERES_OFFLINE
    : CONFIG_TIEMPO_BANCA.TASA_INTERES_ONLINE;

  if (banca.saldo <= 0 || diasEfectivos <= 0) {
    banca.ultimoDiaInteres = reloj.dia;
    return { diasAplicados: 0, ganancia: 0, modo };
  }

  let saldoTemp = banca.saldo;
  let gananciaTotal = 0;

  for (let i = 0; i < diasEfectivos; i++) {
    const gananciaDia = redondearOro(saldoTemp * tasa);
    if (gananciaDia > 0) {
      saldoTemp += gananciaDia;
      gananciaTotal += gananciaDia;
    }
  }

  banca.saldo = saldoTemp;
  banca.totalInteresesGanados += gananciaTotal;
  banca.ultimoDiaInteres = reloj.dia;

  if (gananciaTotal > 0) {
    registrarHistorialBanca({
      tipo: esOffline ? "interes_offline" : "interes_online",
      cantidad: gananciaTotal,
      dias: diasEfectivos,
      diaInGame: reloj.dia,
      saldoResultante: banca.saldo
    });
  }

  return { diasAplicados: diasEfectivos, ganancia: gananciaTotal, modo };
}

/**
 * Sincroniza el reloj y liquida intereses offline desde el último guardado.
 * Llamar una vez al cargar partida / entrar al juego.
 */
export function sincronizarTiempoOffline() {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) return { diasPasados: 0, gananciaOffline: 0, faseCambio: false };

  const { reloj } = data;
  const ahora = Date.now();
  const deltaMs = ahora - (Number(reloj.ultimoTimestamp) || ahora);
  reloj.ultimoTimestamp = ahora;

  // Ignorar deltas negativos (si el usuario atrasó el reloj del sistema)
  if (deltaMs <= 0) {
    return { diasPasados: 0, gananciaOffline: 0, faseCambio: false };
  }

  const faseAntes = obtenerFaseDia(reloj.minutoDelDia);
  const minutosSumados = deltaMs / CONFIG_TIEMPO_BANCA.MS_POR_MINUTO_IN_GAME;
  const totalMin = reloj.minutoDelDia + minutosSumados;
  const diasSumados = Math.floor(totalMin / CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA);

  reloj.minutoDelDia = totalMin % CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA;
  if (diasSumados > 0) {
    reloj.dia += diasSumados;
  }

  const diasPendientesInteres = Math.max(0, reloj.dia - data.banca.ultimoDiaInteres);
  let resInteres = { diasAplicados: 0, ganancia: 0, modo: "offline" };
  if (diasPendientesInteres > 0) {
    resInteres = aplicarInteresesPorDias(diasPendientesInteres, "offline");
  }

  const faseDespues = obtenerFaseDia(reloj.minutoDelDia);
  const faseCambio = faseAntes !== faseDespues;

  if (resInteres.ganancia > 0 || diasSumados > 0) {
    if (typeof window.logMensaje === "function") {
      const msg = resInteres.ganancia > 0
        ? `Han pasado <strong>${diasSumados} día(s)</strong> mientras estabas fuera. El banco abonó <strong>+${resInteres.ganancia} oro</strong> (1% diario offline).`
        : `Han pasado <strong>${diasSumados} día(s)</strong> in-game mientras estabas fuera.`;
      window.logMensaje("Tiempo", msg);
    }
    try { guardarPartida(); } catch (_) {}
  }

  actualizarIndicadorRelojHUD();
  return {
    diasPasados: diasSumados,
    gananciaOffline: resInteres.ganancia,
    diasInteresAplicados: resInteres.diasAplicados,
    faseCambio
  };
}

// ==========================================
// TICK EN VIVO (ONLINE)
// ==========================================
function avanzarTickOnline() {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) return;

  const { reloj, banca } = data;
  const ahora = Date.now();
  const deltaMs = ahora - (Number(reloj.ultimoTimestamp) || ahora);
  reloj.ultimoTimestamp = ahora;

  if (deltaMs <= 0) return;

  const faseAntes = obtenerFaseDia(reloj.minutoDelDia);
  const minutosSumados = deltaMs / CONFIG_TIEMPO_BANCA.MS_POR_MINUTO_IN_GAME;
  const totalMin = reloj.minutoDelDia + minutosSumados;
  const diasSumados = Math.floor(totalMin / CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA);

  reloj.minutoDelDia = totalMin % CONFIG_TIEMPO_BANCA.MINUTOS_IN_GAME_POR_DIA;
  if (diasSumados > 0) {
    reloj.dia += diasSumados;
  }

  const faseDespues = obtenerFaseDia(reloj.minutoDelDia);

  if (diasSumados > 0) {
    const diasPendientes = Math.max(0, reloj.dia - banca.ultimoDiaInteres);
    if (diasPendientes > 0) {
      const res = aplicarInteresesPorDias(diasPendientes, "online");
      if (res.ganancia > 0 && typeof window.logMensaje === "function") {
        window.logMensaje(
          "Banca",
          `Nuevo día (<strong>Día ${reloj.dia}</strong>): intereses online abonados <strong>+${res.ganancia} oro</strong> (5%). Saldo: ${banca.saldo} oro.`
        );
      }
      try { guardarPartida(); } catch (_) {}
    }
    _callbacksCambioDia.forEach((cb) => {
      try { cb(obtenerEstadoReloj()); } catch (_) {}
    });
  }

  if (faseAntes !== faseDespues) {
    _callbacksCambioFase.forEach((cb) => {
      try { cb(faseDespues, obtenerEstadoReloj()); } catch (_) {}
    });
  }

  if (!state._ultimoGuardadoRelojTs || (ahora - state._ultimoGuardadoRelojTs) >= 30000) {
    state._ultimoGuardadoRelojTs = ahora;
    persistirPartidaBanca();
  }
  actualizarIndicadorRelojHUD();
}

export function iniciarRelojMundo() {
  if (_relojTimer) return;
  asegurarEstructuraTiempoYBanca();
  actualizarIndicadorRelojHUD();
  _relojTimer = setInterval(avanzarTickOnline, 1000);
}

export function detenerRelojMundo() {
  if (_relojTimer) {
    clearInterval(_relojTimer);
    _relojTimer = null;
  }
}

export function onCambioFaseDia(cb) {
  if (typeof cb === "function") _callbacksCambioFase.push(cb);
}

export function onCambioDiaInGame(cb) {
  if (typeof cb === "function") _callbacksCambioDia.push(cb);
}

/**
 * Calcula un filtro visual suave (opacidad y color de tinte) según la hora in-game.
 * Solo se aplica a la vista de Nivel 1 (nunca al Nivel 2 ni al mapa 2D).
 */
export function calcularFiltroVisualNivel1(minutoDelDia) {
  const m = ((Number(minutoDelDia) || 0) % 1440 + 1440) % 1440;
  // 05:00-07:00 (300-420): amanecer suave (de noche a día)
  if (m >= 300 && m < 420) {
    const t = (m - 300) / 120; // 0 -> 1
    const op = +(0.32 * (1 - t)).toFixed(3);
    return {
      color: "rgba(255, 165, 95, " + (0.14 * Math.sin(t * Math.PI)).toFixed(3) + ")",
      overlay: "rgba(10, 18, 42, " + op + ")"
    };
  }
  // 07:00-17:00 (420-1020): pleno día (sin filtro)
  if (m >= 420 && m < 1020) {
    return { color: "rgba(0, 0, 0, 0)", overlay: "rgba(0, 0, 0, 0)" };
  }
  // 17:00-19:00 (1020-1140): atardecer suave (de día a noche)
  if (m >= 1020 && m < 1140) {
    const t = (m - 1020) / 120; // 0 -> 1
    const op = +(0.32 * t).toFixed(3);
    return {
      color: "rgba(255, 120, 70, " + (0.18 * Math.sin(t * Math.PI)).toFixed(3) + ")",
      overlay: "rgba(10, 18, 42, " + op + ")"
    };
  }
  // 19:00-05:00: noche suave (mantiene visibilidad cómoda)
  return { color: "rgba(0, 0, 0, 0)", overlay: "rgba(10, 18, 42, 0.32)" };
}

function esVistaNivel1Visible() {
  const v1 = document.getElementById("vistaNivel1") || document.getElementById("nivel1View") || document.getElementById("vista3d");
  if (!v1) return true;
  if (v1.classList.contains("hidden")) return false;
  const st = window.getComputedStyle(v1);
  return st.display !== "none" && st.visibility !== "hidden";
}

export function aplicarFiltroNivel1() {
  const v1 = document.getElementById("vistaNivel1") || document.getElementById("nivel1View") || document.getElementById("vista3d");
  if (!v1) return;

  let overlay = document.getElementById("filtroDiaNocheNivel1");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "filtroDiaNocheNivel1";
    overlay.style.position = "absolute";
    overlay.style.inset = "0";
    overlay.style.pointerEvents = "none";
    overlay.style.zIndex = "5";
    overlay.style.transition = "background 1s linear";
    if (window.getComputedStyle(v1).position === "static") {
      v1.style.position = "relative";
    }
    v1.appendChild(overlay);
  }

  if (!esVistaNivel1Visible()) {
    overlay.style.display = "none";
    return;
  }

  const info = obtenerEstadoReloj();
  const filtro = calcularFiltroVisualNivel1(info.minutoDelDia);
  overlay.style.display = "block";
  overlay.style.background = `linear-gradient(${filtro.color}, ${filtro.color}), ${filtro.overlay}`;
}

export function actualizarIndicadorRelojHUD() {
  const el = document.getElementById("hudRelojMundo");
  const info = obtenerEstadoReloj();
  const icono = info.esNoche ? "🌙" : "☀️";
  const etiquetaFase = info.esNoche ? "Noche" : "Día";

  if (el) {
    el.textContent = `${icono} Día ${info.dia} · ${info.horaTexto} (${etiquetaFase})`;
    el.style.display = esVistaNivel1Visible() ? "" : "none";
  }

  aplicarFiltroNivel1();
}

// ==========================================
// OPERACIONES DEL BANCO
// ==========================================
export function depositarEnBanco(cantidadRaw) {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) return { ok: false, motivo: "No hay partida activa." };

  const cantidad = Math.floor(Number(cantidadRaw));
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    return { ok: false, motivo: "Introduce una cantidad válida mayor que 0." };
  }

  const oroDisponible = Math.max(0, Number(state.yo.oro) || 0);
  if (cantidad > oroDisponible) {
    return { ok: false, motivo: `No tienes suficiente oro (disponible: ${oroDisponible}).` };
  }

  state.yo.oro = oroDisponible - cantidad;
  data.banca.saldo += cantidad;

  registrarHistorialBanca({
    tipo: "deposito",
    cantidad,
    diaInGame: data.reloj.dia,
    saldoResultante: data.banca.saldo
  });

  if (typeof window.logMensaje === "function") {
    window.logMensaje("Banca", `Depositaste <strong>${cantidad} oro</strong>. Saldo en banco: <strong>${data.banca.saldo} oro</strong>.`);
  }
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  persistirPartidaBanca();

  return { ok: true, cantidad, saldo: data.banca.saldo };
}

export function retirarDelBanco(cantidadRaw) {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) return { ok: false, motivo: "No hay partida activa." };

  const cantidad = Math.floor(Number(cantidadRaw));
  if (!Number.isFinite(cantidad) || cantidad <= 0) {
    return { ok: false, motivo: "Introduce una cantidad válida mayor que 0." };
  }

  if (cantidad > data.banca.saldo) {
    return { ok: false, motivo: `Saldo insuficiente en el banco (saldo: ${data.banca.saldo}).` };
  }

  data.banca.saldo -= cantidad;
  state.yo.oro = (Number(state.yo.oro) || 0) + cantidad;

  registrarHistorialBanca({
    tipo: "retiro",
    cantidad,
    diaInGame: data.reloj.dia,
    saldoResultante: data.banca.saldo
  });

  if (typeof window.logMensaje === "function") {
    window.logMensaje("Banca", `Retiraste <strong>${cantidad} oro</strong>. Saldo restante en banco: <strong>${data.banca.saldo} oro</strong>.`);
  }
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  persistirPartidaBanca();

  return { ok: true, cantidad, saldo: data.banca.saldo };
}


export function depositarTodoEnBanco() {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) return { ok: false, motivo: "No hay partida activa." };
  const oroDisponible = Math.max(0, Number(state.yo.oro) || 0);
  if (oroDisponible <= 0) {
    return { ok: false, motivo: "No tienes oro en mano para depositar." };
  }
  return depositarEnBanco(oroDisponible);
}

export function obtenerResumenBanca() {
  const data = asegurarEstructuraTiempoYBanca();
  if (!data) {
    return {
      saldo: 0,
      oroEnMano: 0,
      totalInteresesGanados: 0,
      proxInteresOnline: 0,
      proxInteresOffline: 0,
      diaActual: 1,
      horaTexto: "06:00",
      fase: "dia",
      historial: []
    };
  }
  const { reloj, banca } = data;
  return {
    saldo: banca.saldo,
    oroEnMano: Math.max(0, Number(state.yo.oro) || 0),
    totalInteresesGanados: banca.totalInteresesGanados,
    proxInteresOnline: redondearOro(banca.saldo * CONFIG_TIEMPO_BANCA.TASA_INTERES_ONLINE),
    proxInteresOffline: redondearOro(banca.saldo * CONFIG_TIEMPO_BANCA.TASA_INTERES_OFFLINE),
    diaActual: reloj.dia,
    horaTexto: formatearHoraInGame(reloj.minutoDelDia),
    fase: obtenerFaseDia(reloj.minutoDelDia),
    historial: [...banca.historial]
  };
}


if (typeof window !== "undefined") {
  window.addEventListener("pagehide", () => {
    try {
      const data = asegurarEstructuraTiempoYBanca();
      if (data && data.reloj) data.reloj.ultimoTimestamp = Date.now();
      persistirPartidaBanca();
    } catch (_) {}
  });
}
