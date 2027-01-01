import { abrirDialogoElfitoRespawn, resolverTratoElfito } from "./elfito_respawn.js";
import {
  asegurarEstructuraTiempoYBanca,
  detenerRelojMundo,
  iniciarRelojMundo,
  obtenerEstadoReloj,
  sincronizarTiempoOffline
} from "./time_bank.js";
import {
  abrirMaestriasModal,
  cerrarMaestriasModal,
  normalizarMaestriasJugador,
  renderizarPanelMaestrias
} from "./maestrias.js";
import { ZONAS } from "./data.js";
import { calcularVidaMaxima } from "./state.js";
import {
  atributosPorDefecto,
  claveDeCuenta,
  equipoPorDefecto,
  normalizarFichaJugador,
  normalizarNombreCuenta,
  resistenciasPorDefecto,
  state
} from "./state.js";
import {
  aplicarPayloadPartida,
  borrarPresenciaPropia,
  cargarConfigDb,
  cargarEdicionesMapa,
  consultarCuentaDb,
  detenerBucleChat,
  detenerBuclePresencia,
  esPayloadMasReciente,
  guardarConfigDb,
  guardarEnemigosMundoDb,
  guardarPartida,
  hashPassSimple,
  iniciarBucleChat,
  iniciarBuclePresencia,
  limpiarCuentasExceptoAdmin,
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
  abrirForjaModal,
  cerrarForjaModal,
  completarMisionInicialForja,
  forjarEspadaBasicaN1,
  normalizarProfesionesJugador
} from "./forge.js";
import {
  abrirTablonMisiones,
  aceptarMision,
  cerrarTablonMisiones,
  reclamarRecompensaMision
} from "./quests.js";
import {
  actualizarListaEnemigosAdmin,
  actualizarPreviewEnemigoAdmin,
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

export function setModoAcceso(modo) {
  const esRegistro = modo === "registro";
  state.modoAccesoLogin = esRegistro ? "registro" : "login";
  const btnLogin = document.getElementById("btnModoLoginEntrar");
  const btnReg = document.getElementById("btnModoLoginRegistro");
  const btnAccion = document.getElementById("btnAccionAcceso");
  const wrapEstilo = document.getElementById("wrapEstiloLogin");
  const msg = document.getElementById("loginMsg");
  if (btnLogin) btnLogin.classList.toggle("main", !esRegistro);
  if (btnReg) btnReg.classList.toggle("main", esRegistro);
  if (btnAccion) btnAccion.textContent = esRegistro ? "Crear cuenta y Entrar" : "Entrar";
  if (wrapEstilo) wrapEstilo.classList.toggle("hidden", !esRegistro);
  if (msg) {
    msg.textContent = esRegistro
      ? "Elige un nombre libre y una pass para crear tu cuenta única."
      : "Introduce tu nombre registrado y su pass.";
  }
}

export function abrirPosadaModal() {
  const modal = document.getElementById("posadaModal");
  const aviso = document.getElementById("posadaAvisoFullHp");
  const msgEl = document.getElementById("msgPosadaModal");
  const hpMax = Number((typeof calcularVidaMaxima === "function" ? calcularVidaMaxima() : (state.yo && state.yo.hpMax)) || 100);
  if (aviso) aviso.classList.toggle("hidden", Number(state.yo?.hp || 0) < hpMax);
  if (msgEl) msgEl.textContent = "";
  if (modal) modal.classList.remove("hidden");
}

export function cerrarPosadaModal() {
  const modal = document.getElementById("posadaModal");
  if (modal) modal.classList.add("hidden");
}

export function descansarPosada(opcion) {
  normalizarFichaJugador();
  const yo = state.yo;
  const msgEl = document.getElementById("msgPosadaModal");
  if (!yo) return;

  const hpMax = Math.max(1, Number((typeof calcularVidaMaxima === "function" ? calcularVidaMaxima() : yo.hpMax) || 100));
  yo.hpMax = hpMax;
  const hpActual = Math.max(0, Number(yo.hp) || 0);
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
    yo.hp = Math.min(hpMax, hpActual + curacion);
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

function completarEntradaConPartida(guardada, nombre, estilo, passHash) {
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
  normalizarProfesionesJugador();
  normalizarMaestriasJugador();
  try {
    asegurarEstructuraTiempoYBanca();
    sincronizarTiempoOffline();
    iniciarRelojMundo();
  } catch (err) {
    console.warn("[ElSaltoMMO] Error iniciando reloj mundo:", err);
  }

  state.cuentaPassHash = passHash;
  document.getElementById("screenLogin")?.classList.add("hidden");
  document.getElementById("screenJuego")?.classList.remove("hidden");
  abrirDrawerDerecho(null);
  mostrarNivel(2);
  try {
    pintarTodo();
  } catch (err) {
    console.error("[ElSaltoMMO] Error al pintar partida tras login:", err);
  }
  iniciarBuclePresencia();
  iniciarBucleChat();

  if (!Array.isArray(state.mensajesCronicaLocal) || state.mensajesCronicaLocal.length === 0) {
    logMensaje("Elfito", "«¡Deseo a medias concedido, " + state.yo.nombre + "! Nunca morirás: si caes en el bosque o las dunas, vuelves a Villa Robledal.»");
    logMensaje("Sistema", "Estás en <strong>Villa Robledal</strong> (" + state.yo.x + ", " + state.yo.y + "). Cuenta única vinculada a tu nombre.");
  }
  guardarPartida(true);
}

export async function entrarMundo() {
  const nombre = (document.getElementById("inpNombre")?.value || "").trim();
  const pass = (document.getElementById("inpPass")?.value || "").trim();
  const estilo = document.getElementById("selEstilo")?.value || "Regateador";
  const msg = document.getElementById("loginMsg");
  const modo = state.modoAccesoLogin || "login";

  if (!nombre) {
    if (msg) msg.textContent = "Escribe un nombre de viajero.";
    return;
  }
  if (!pass) {
    if (msg) msg.textContent = "Escribe una pass para continuar.";
    return;
  }

  const idNorm = normalizarNombreCuenta(nombre);
  const claveObjetivo = claveDeCuenta(nombre);
  const passHash = hashPassSimple(nombre, pass);

  let localGuardada = null;
  try {
    const raw = localStorage.getItem(claveObjetivo);
    if (raw) localGuardada = JSON.parse(raw);
  } catch (e) {}

  if (msg) msg.textContent = "Comprobando cuenta en la nube...";
  const consulta = await consultarCuentaDb(nombre);
  const remota = consulta.ok ? consulta.data : null;

  if (modo === "registro") {
    if (remota || (localGuardada && localGuardada.passHash)) {
      if (msg) msg.textContent = "Ese nombre ya está registrado. Cambia a 'Entrar' o usa otro nombre.";
      return;
    }
    state.cuentaNombreActual = nombre;
    state.cuentaPassActual = pass;
    state.cuentaIdNorm = idNorm;
    state.claveCuentaActiva = claveObjetivo;
    state.esMasterActivo = false;
    state.pintarAlClicActivo = false;
    completarEntradaConPartida(null, nombre, estilo, passHash);
    sincronizarMundoDesdeDb();
    return;
  }

  const cuentaExistente = remota || localGuardada;
  if (!cuentaExistente) {
    if (msg) msg.textContent = "No existe ninguna cuenta con ese nombre. Pulsa 'Crear cuenta' para registrarla.";
    return;
  }

  if (cuentaExistente.passHash && cuentaExistente.passHash !== passHash) {
    if (msg) msg.textContent = "Contraseña incorrecta para esa cuenta. No se ha creado ningún duplicado.";
    return;
  }

  const elegida = esPayloadMasReciente(remota, localGuardada) ? remota : localGuardada;
  state.cuentaNombreActual = elegida.nombre || nombre;
  state.cuentaPassActual = pass;
  state.cuentaIdNorm = idNorm;
  state.claveCuentaActiva = claveObjetivo;
  state.esMasterActivo = false;
  state.pintarAlClicActivo = false;

  completarEntradaConPartida(elegida, state.cuentaNombreActual, estilo, cuentaExistente.passHash || passHash);

  sincronizarMundoDesdeDb(() => {
    if (!state.dbUrlActiva || state.claveCuentaActiva !== claveObjetivo) return;
    consultarCuentaDb(nombre).then((res) => {
      if (state.claveCuentaActiva !== claveObjetivo || !res.ok || !res.data || state.estadoCombate) return;
      if (res.data.passHash && res.data.passHash !== state.cuentaPassHash) return;
      const actual = JSON.parse(JSON.stringify(state.yo));
      actual.actualizadoTs = Date.parse(actual.actualizadoEn || 0) || 0;
      if (esPayloadMasReciente(res.data, actual)) {
        aplicarPayloadPartida(res.data, state.cuentaNombreActual, estilo);
        normalizarProfesionesJugador();
        normalizarMaestriasJugador();
        try {
          localStorage.setItem(claveObjetivo, JSON.stringify(res.data));
        } catch (e) {}
        if (typeof window.pintarTodo === "function") window.pintarTodo();
      }
    }).catch(() => {});
  });
}

export function salirMundo() {
  guardarPartida(true);
  borrarPresenciaPropia();
  detenerBuclePresencia();
  detenerBucleChat();
  try { detenerRelojMundo(); } catch (_) {}
  state.otrosJugadoresOnline = {};
  state.esMasterActivo = false;
  state.pintarAlClicActivo = false;
  state.claveCuentaActiva = "";
  state.drawerDerechoActivo = null;

  const drawerModal = document.getElementById("drawerModal");
  if (drawerModal) drawerModal.classList.add("hidden");
  document.getElementById("btnDrawer-mochila")?.classList.remove("active");
  document.getElementById("btnDrawer-bestiario")?.classList.remove("active");

  cerrarResumenCombate();
  cerrarMercadoModal();
  cerrarTablonMisiones();
  cerrarPosadaModal();
  cerrarForjaModal();
  cerrarMaestriasModal();

  document.getElementById("screenJuego")?.classList.add("hidden");
  document.getElementById("screenLogin")?.classList.remove("hidden");
  const msg = document.getElementById("loginMsg");
  if (msg) msg.textContent = "Partida guardada. Introduce nombre y pass para continuar.";
}

function registrarFuncionesGlobales() {
  window.__GAME_STATE__ = state;
  window.ZONAS = ZONAS;
  Object.defineProperty(window, "yo", {
    configurable: true,
    get() {
      return state.yo;
    }
  });
  Object.assign(window, {
    state,
    setModoAcceso,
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
    abrirForjaModal,
    cerrarForjaModal,
    abrirMaestriasModal,
    cerrarMaestriasModal,
    renderizarPanelMaestrias,
    completarMisionInicialForja,
    forjarEspadaBasicaN1,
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
    actualizarListaEnemigosAdmin,
    actualizarPreviewEnemigoAdmin,
    cargarEnemigoEnEditor,
    guardarEnemigoDesdeAdmin,
    eliminarEnemigoDesdeAdmin,
    guardarEnemigosMundoDb,
    limpiarCuentasExceptoAdmin,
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
    sincronizarDesdeDb,
    __obtenerEstadoReloj: obtenerEstadoReloj,
    obtenerFaseDiaActual: () => obtenerEstadoReloj().fase,
    filtrarEnemigosPorFaseActual: (lista, fase) => {
      const f = (fase === "dia" || fase === "noche") ? fase : obtenerEstadoReloj().fase;
      const arr = Array.isArray(lista) ? lista : [];
      const compatibles = arr.filter((en) => {
        const m = String(en?.momentoDia || en?.horario || "siempre").trim().toLowerCase();
        return m === "siempre" || m === f;
      });
      return compatibles.length ? compatibles : arr;
    }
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
    const mForja = document.getElementById("forjaModal");
    if (mForja && !mForja.classList.contains("hidden")) {
      cerrarForjaModal();
      return;
    }
    const mMaestrias = document.getElementById("maestriasModal");
    if (mMaestrias && !mMaestrias.classList.contains("hidden")) {
      cerrarMaestriasModal();
      return;
    }
    const mTab = document.getElementById("tablonModal");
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
setModoAcceso("login");
cargarConfigDb();
cargarEdicionesMapa();
