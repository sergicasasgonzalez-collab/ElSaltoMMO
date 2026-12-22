import {
  atributosPorDefecto,
  claveDeCuenta,
  equipoPorDefecto,
  normalizarFichaJugador,
  resistenciasPorDefecto,
  state
} from "./state.js";
import {
  aplicarPayloadPartida,
  borrarPresenciaPropia,
  cargarConfigDb,
  cargarEdicionesMapa,
  detenerBucleChat,
  detenerBuclePresencia,
  guardarConfigDb,
  guardarPartida,
  iniciarBucleChat,
  iniciarBuclePresencia,
  rutaJugadorDb,
  sincronizarDesdeDb,
  sincronizarMundoDesdeDb
} from "./db.js";
import {
  abrirMercadoModal,
  accionCasilla,
  cambiarZona,
  cerrarMercadoModal,
  cerrarResumenCombate,
  combateAtacarNormal,
  combateEjecutarItem,
  combateGolpePesado,
  combateIntentarHuir,
  combateUsarMagia,
  esCasillaMercado,
  irCasilla,
  moverA,
  resolverCasilla,
  toggleSubpanelCombate
} from "./combat.js";
import {
  adminEditarCoordenadasDirecto,
  adminSaltarACoordenadas,
  aplicarBrochaCasilla,
  cargarArchivoFachadaAdmin,
  cargarArchivoInteriorAdmin,
  cargarEnemigoEnEditor,
  eliminarEnemigoDesdeAdmin,
  enviarAvisoMaster,
  exportarEdicionesMapa,
  guardarEnemigoDesdeAdmin,
  importarJsonMapaANube,
  limpiarEdicionesZonaActual,
  moderarCurarFull,
  moderarDarOro,
  moderarLimpiarChat,
  moderarVolverSpawn,
  previsualizarImgAdmin,
  previsualizarImgInteriorAdmin,
  sincronizarBrocha,
  subirMapaLocalANube,
  toggleModoMaster,
  toggleModoPintar,
  usarRutaCasa001EnCasillaActual
} from "./admin.js";
import {
  abrirDrawerDerecho,
  abrirIntro,
  absorberObjetoMochila,
  anteriorIntro,
  cerrarIntro,
  comerciarOro,
  comprarObjetoTienda,
  desequiparSlot,
  enviarChat,
  equiparObjeto,
  gastarPuntoStat,
  logMensaje,
  mostrarAvisoSuceso,
  mostrarNivel,
  ocultarAvisoSuceso,
  pintarItemsCombate,
  pintarTodo,
  pintarTienda,
  regatearObjeto,
  renderizarChat,
  seleccionarCanalChat,
  seleccionarTabTienda,
  siguienteIntro,
  toggleDrawerDerecho,
  venderObjetoMochila
} from "./ui.js";
import {
  actualizarEscena3D,
  alternarModoCamara3D,
  centrarCamara3D,
  establecerRumboCamara3D,
  girarCamara3D,
  entrarInteriorCasa,
  invalidarCacheFachadas3D,
  salirInteriorCasa,
  moverRelativoCamara3D
} from "./engine3d.js";

function completarEntradaConPartida(guardada, nombre, estilo) {
  if (guardada && typeof guardada === "object") {
    aplicarPayloadPartida(guardada, nombre, estilo);
  } else {
    state.yo = {
      nombre,
      estilo,
      zona: "villa",
      x: 10,
      y: 10,
      hp: 100,
      oro: 25,
      mochila: ["Tetera de 3 EUR", "Alfombra de 3 EUR", "Pantuflas de hotel"],
      equipo: equipoPorDefecto(),
      atributos: atributosPorDefecto(),
      resistencias: resistenciasPorDefecto(),
      nivel: 1,
      xp: 0,
      puntosStat: 0,
      enemigosDescubiertos: []
    };
    normalizarFichaJugador();
    state.mensajesCronicaLocal = [];
  }

  document.getElementById("screenLogin")?.classList.add("hidden");
  document.getElementById("screenJuego")?.classList.remove("hidden");
  abrirDrawerDerecho(null);
  mostrarNivel(2);
  pintarTodo();
  iniciarBuclePresencia();
  iniciarBucleChat();

  if (!Array.isArray(state.mensajesCronicaLocal) || state.mensajesCronicaLocal.length === 0) {
    logMensaje("Elfito", "«¡Deseo a medias concedido, " + state.yo.nombre + "! Nunca morirás: si caes en el bosque o las dunas, vuelves a Villa Robledal.»");
    logMensaje("Sistema", "Estás en <strong>Villa Robledal</strong> (" + state.yo.x + ", " + state.yo.y + "). Tu partida queda vinculada a tu nombre y pass.");
  }
  guardarPartida();
}

export function entrarMundo() {
  const nombre = (document.getElementById("inpNombre")?.value || "").trim() || "TuristaAladin";
  const pass = (document.getElementById("inpPass")?.value || "").trim();
  const estilo = document.getElementById("selEstilo")?.value || "Regateador";
  const msg = document.getElementById("loginMsg");

  if (!pass) {
    if (msg) msg.textContent = "Escribe una pass para crear o abrir tu partida.";
    return;
  }

  const claveObjetivo = claveDeCuenta(nombre, pass);
  state.cuentaNombreActual = nombre;
  state.cuentaPassActual = pass;
  state.claveCuentaActiva = claveObjetivo;
  state.esMasterActivo = false;
  state.pintarAlClicActivo = false;

  let localGuardada = null;
  try {
    const raw = localStorage.getItem(claveObjetivo);
    if (raw) localGuardada = JSON.parse(raw);
  } catch (e) {}

  completarEntradaConPartida(localGuardada, nombre, estilo);

  sincronizarMundoDesdeDb(() => {
    if (!state.dbUrlActiva || state.claveCuentaActiva !== claveObjetivo) return;
    fetch(rutaJugadorDb(nombre, pass))
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then((dataDb) => {
        if (state.claveCuentaActiva !== claveObjetivo) return;
        if (dataDb && typeof dataDb === "object" && !state.estadoCombate) {
          aplicarPayloadPartida(dataDb, nombre, estilo);
          try {
            localStorage.setItem(claveObjetivo, JSON.stringify(dataDb));
          } catch (e) {}
          if (typeof window.pintarTodo === "function") window.pintarTodo();
        }
      })
      .catch(() => {});
  });
}

export function salirMundo() {
  guardarPartida(true);
  borrarPresenciaPropia();
  detenerBuclePresencia();
  detenerBucleChat();
  state.otrosJugadoresOnline = {};
  state.esMasterActivo = false;
  state.pintarAlClicActivo = false;
  state.claveCuentaActiva = "";
  abrirDrawerDerecho(null);
  cerrarResumenCombate();
  cerrarMercadoModal();
  document.getElementById("screenJuego")?.classList.add("hidden");
  document.getElementById("screenLogin")?.classList.remove("hidden");
  const msg = document.getElementById("loginMsg");
  if (msg) msg.textContent = "Partida guardada. Introduce nombre y pass para continuar.";
}

function registrarFuncionesGlobales() {
  window.__GAME_STATE__ = state;
  Object.defineProperty(window, "yo", {
    configurable: true,
    get() {
      return state.yo;
    }
  });
  Object.assign(window, {
    state,
    esCasillaMercado,
    resolverCasilla,
    entrarMundo,
    salirMundo,
    abrirIntro,
    cerrarIntro,
    siguienteIntro,
    anteriorIntro,
    ocultarAvisoSuceso,
    mostrarAvisoSuceso,
    mostrarNivel,
    moverA,
    irCasilla,
    cambiarZona,
    accionCasilla,
    abrirMercadoModal,
    cerrarMercadoModal,
    abrirTablonModal,
    cerrarTablonModal,
    seleccionarTabTienda,
    comprarObjetoTienda,
    venderObjetoMochila,
    regatearObjeto,
    comerciarOro,
    pintarTienda,
    abrirDrawerDerecho,
    toggleDrawerDerecho,
    equiparObjeto,
    desequiparSlot,
    absorberObjetoMochila,
    gastarPuntoStat,
    toggleSubpanelCombate,
    combateAtacarNormal,
    combateGolpePesado,
    combateUsarMagia,
    combateEjecutarItem,
    combateIntentarHuir,
    cerrarResumenCombate,
    pintarItemsCombate,
    toggleModoMaster,
    toggleModoPintar,
    sincronizarBrocha,
    previsualizarImgAdmin,
    previsualizarImgInteriorAdmin,
    cargarArchivoFachadaAdmin,
    cargarArchivoInteriorAdmin,
    aplicarBrochaCasilla,
    usarRutaCasa001EnCasillaActual,
    adminSaltarACoordenadas,
    adminEditarCoordenadasDirecto,
    subirMapaLocalANube,
    exportarEdicionesMapa,
    importarJsonMapaANube,
    limpiarEdicionesZonaActual,
    cargarEnemigoEnEditor,
    guardarEnemigoDesdeAdmin,
    eliminarEnemigoDesdeAdmin,
    moderarCurarFull,
    moderarDarOro,
    moderarVolverSpawn,
    moderarLimpiarChat,
    enviarAvisoMaster,
    seleccionarCanalChat,
    enviarChat,
    renderizarChat,
    logMensaje,
    pintarTodo,
    actualizarEscena3D,
    entrarInteriorCasa,
    invalidarCacheFachadas3D,
    salirInteriorCasa,
    girarCamara3D,
    alternarModoCamara3D,
    centrarCamara3D,
    establecerRumboCamara3D,
    guardarConfigDb,
    sincronizarDesdeDb
  });
}

document.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape") {
    const mSum = document.getElementById("combatSummaryModal");
    if (mSum && !mSum.classList.contains("hidden")) {
      cerrarResumenCombate();
      return;
    }
    if (state.drawerDerechoActivo) {
      abrirDrawerDerecho(null);
      return;
    }
    const mMerc = document.getElementById("mercadoModal");
    if (mMerc && !mMerc.classList.contains("hidden")) {
      cerrarMercadoModal();
      return;
    }
    const mTab = document.getElementById("tablonModal");
    if (mTab && !mTab.classList.contains("hidden")) {
      cerrarTablonModal();
    }
    return;
  }

  const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select") return;
  const screenJuego = document.getElementById("screenJuego");
  if (!screenJuego || screenJuego.classList.contains("hidden")) return;
  if (state.estadoCombate) return;

  const k = ev.key.toLowerCase();
  if (k === "w" || ev.key === "ArrowUp") {
    ev.preventDefault();
    moverRelativoCamara3D(1, 0);
  } else if (k === "s" || ev.key === "ArrowDown") {
    ev.preventDefault();
    moverRelativoCamara3D(-1, 0);
  } else if (k === "a" || ev.key === "ArrowLeft") {
    ev.preventDefault();
    moverRelativoCamara3D(0, -1);
  } else if (k === "d" || ev.key === "ArrowRight") {
    ev.preventDefault();
    moverRelativoCamara3D(0, 1);
  } else if (k === "z" || k === "q") {
    ev.preventDefault();
    girarCamara3D(-1);
  } else if (k === "x" || k === "e") {
    ev.preventDefault();
    girarCamara3D(1);
  }
});

window.addEventListener("beforeunload", () => {
  if (state.claveCuentaActiva) guardarPartida(true);
  borrarPresenciaPropia();
});

registrarFuncionesGlobales();
cargarConfigDb();
cargarEdicionesMapa();


function _buscarContenedorTablon() {
  const ids = [
    "panelTablon",
    "tablonMisionesBox",
    "tablonBox",
    "panelMisiones",
    "misionesBox",
    "tablonPanel"
  ];
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.id !== "tablonModalBody") return el;
  }
  return null;
}

export function abrirTablonModal() {
  const modal = document.getElementById("tablonModal");
  const body = document.getElementById("tablonModalBody");
  if (!modal || !body) return;
  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  const srcEl = _buscarContenedorTablon();
  if (srcEl && srcEl !== modal && !modal.contains(srcEl)) {
    srcEl.classList.remove("hidden");
    srcEl.style.display = "";
    if (srcEl.parentElement !== body) {
      body.innerHTML = "";
      body.appendChild(srcEl);
    }
  }
  modal.classList.remove("hidden");
}

export function cerrarTablonModal() {
  const modal = document.getElementById("tablonModal");
  if (modal) modal.classList.add("hidden");
}


function instalarWrapperTablonModal() {
  if (typeof window.abrirTablonMisiones === "function" && !window.abrirTablonMisiones._wrappedModal) {
    const origAbrirTablon = window.abrirTablonMisiones;
    const wrapped = function(...args) {
      const res = origAbrirTablon.apply(this, args);
      try {
        abrirTablonModal();
      } catch (e) {}
      return res;
    };
    wrapped._wrappedModal = true;
    window.abrirTablonMisiones = wrapped;
  }
}
queueMicrotask(instalarWrapperTablonModal);
window.addEventListener("DOMContentLoaded", instalarWrapperTablonModal);
window.addEventListener("load", instalarWrapperTablonModal);
