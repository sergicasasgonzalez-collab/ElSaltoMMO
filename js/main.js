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
  abrirTablonMisiones,
  aceptarMision,
  cerrarTablonMisiones,
  reclamarRecompensaMision
} from "./quests.js";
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

export function abrirPosadaModal() {
  const modal = document.getElementById("posadaModal");
  const aviso = document.getElementById("posadaAvisoFullHp");
  const msgEl = document.getElementById("msgPosadaModal");
  const hpMax = Number(state.yo?.hpMax || 100);
  if (aviso) aviso.classList.toggle("hidden", Number(state.yo?.hp || 0) < hpMax);
  if (msgEl) msgEl.textContent = "";
  if (modal) modal.classList.remove("hidden");
}

export function cerrarPosadaModal() {
  const modal = document.getElementById("posadaModal");
  if (modal) modal.classList.add("hidden");
}

export function descansarPosada(opcion) {
  const yo = state.yo;
  const msgEl = document.getElementById("msgPosadaModal");
  if (!yo) return;

  const hpMax = Number(yo.hpMax || 100);
  const bonoParroquiano = yo.estilo === "Parroquiano" ? 1.15 : 1;

  const tarifas = {
    beber_comer: { coste: 2, tipo: "parcial" },
    sencilla: { coste: 4, tipo: "completa" },
    lujo: { coste: 5, tipo: "lujo" }
  };

  const cfg = tarifas[opcion];
  if (!cfg) return;

  if ((yo.oro || 0) < cfg.coste) {
    if (msgEl) msgEl.textContent = "No tienes suficiente oro para esa opción.";
    return;
  }

  yo.oro -= cfg.coste;

  if (cfg.tipo === "parcial") {
    const curacion = Math.round(hpMax * 0.5 * bonoParroquiano);
    yo.hp = Math.min(hpMax, (yo.hp || 0) + curacion);
    logMensaje("Elfito", "«Un trago rápido y un plato caliente para " + yo.nombre + ". Sin siestas largas.»");
  } else if (cfg.tipo === "completa") {
    yo.hp = hpMax;
    logMensaje("Elfito", "«Habitación sencilla lista. Duerme a pierna suelta, que mañana el camino no perdona.»");
  } else if (cfg.tipo === "lujo") {
    yo.hp = hpMax;
    yo.escudoPosada = Math.max(1, Math.round(hpMax * 0.2));
    logMensaje("Elfito", "«¡De lujo, " + yo.nombre + "! Sábanas limpias y un colchón de escudo temporal hasta el próximo descanso o golpe.»");
  }

  guardarPartida();
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  cerrarPosadaModal();
}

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
  cerrarTablonMisiones();
  cerrarPosadaModal();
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
    abrirPosadaModal,
    cerrarPosadaModal,
    descansarPosada,
    abrirTablonMisiones,
    cerrarTablonMisiones,
    aceptarMision,
    reclamarRecompensaMision,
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
    moverRelativoCamara3D,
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
    const mPos = document.getElementById("posadaModal");
    if (mPos && !mPos.classList.contains("hidden")) {
      cerrarPosadaModal();
      return;
    }
    const mTab = document.getElementById("tablonMisionesModal");
    if (mTab && !mTab.classList.contains("hidden")) {
      cerrarTablonMisiones();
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
