import {
  DB_CONFIG_KEY,
  DB_URL_POR_DEFECTO,
  EDICIONES_MAPA_KEY,
  PRESENCIA_TTL_MS,
  ZONAS
} from "./data.js";
import {
  atributosPorDefecto,
  claveDeCuenta,
  equipoPorDefecto,
  normalizarFichaJugador,
  resistenciasPorDefecto,
  state
} from "./state.js";

export function normalizarRutaImg(ruta) {
  if (!ruta || typeof ruta !== "string") return "";
  const limpia = ruta.trim();
  if (!limpia) return "";
  if (limpia.startsWith("data:") || /^https?:\/\//i.test(limpia)) {
    return limpia;
  }
  return limpia.replace(/^\/+/, "");
}

function normalizarCaras3D(caras) {
  if (!caras || typeof caras !== "object") return null;
  const out = {};
  const frente = normalizarRutaImg(caras.frente || caras.fachada || "");
  const trasera = normalizarRutaImg(caras.trasera || caras.atras || "");
  const izq = normalizarRutaImg(caras.izq || caras.izquierda || "");
  const der = normalizarRutaImg(caras.der || caras.derecha || "");
  const tejado = normalizarRutaImg(caras.tejado || caras.techo || "");

  if (frente) out.frente = frente;
  if (trasera) out.trasera = trasera;
  if (izq) out.izq = izq;
  if (der) out.der = der;
  if (tejado) out.tejado = tejado;

  return Object.keys(out).length ? out : null;
}

export function sincronizarArteDesdeEdiciones() {
  if (!state.EDICIONES_MAPA || typeof state.EDICIONES_MAPA !== "object") return;
  if (!state.IMAGENES_PUNTUALES || typeof state.IMAGENES_PUNTUALES !== "object") {
    state.IMAGENES_PUNTUALES = {};
  }
  Object.keys(state.IMAGENES_PUNTUALES).forEach((key) => {
    if (!Object.prototype.hasOwnProperty.call(state.EDICIONES_MAPA, key)) {
      delete state.IMAGENES_PUNTUALES[key];
    }
  });
  Object.keys(state.EDICIONES_MAPA).forEach((key) => {
    const ed = state.EDICIONES_MAPA[key];
    if (!ed) {
      delete state.IMAGENES_PUNTUALES[key];
      return;
    }
    const srcNorm = normalizarRutaImg(ed.src || ed.fachadaSrc || "");
    const intNorm = normalizarRutaImg(ed.interiorSrc || ed.imagenInterior || ed.interior || "");
    const carasNorm = normalizarCaras3D(ed.caras3D);
    if (srcNorm) ed.src = srcNorm;
    if (intNorm) ed.interiorSrc = intNorm;
    if (carasNorm) ed.caras3D = carasNorm;
    if (ed.titulo || srcNorm || intNorm || carasNorm) {
      const punt = {
        titulo: ed.titulo || ("Casilla " + key),
        src: srcNorm,
        interiorSrc: intNorm
      };
      if (carasNorm) punt.caras3D = Object.assign({}, carasNorm);
      state.IMAGENES_PUNTUALES[key] = punt;
    } else {
      delete state.IMAGENES_PUNTUALES[key];
    }
  });
}

function refrescarEscenaTrasCambioMapa() {
  state._mapaRev = (state._mapaRev || 0) + 1;
  const screenJuego = document.getElementById("screenJuego");
  if (screenJuego && !screenJuego.classList.contains("hidden")) {
    if (typeof window.invalidarCacheFachadas3D === "function") {
      window.invalidarCacheFachadas3D();
    }
    if (typeof window.pintarTodo === "function") {
      window.pintarTodo();
    }
  }
}

function normalizarUrlDb(raw) {
  let limpia = (raw || "").trim().replace(/\/+$/, "");
  if (limpia && !/^https?:\/\//i.test(limpia)) {
    limpia = "https://" + limpia;
  }
  return limpia;
}

export function cargarConfigDb() {
  let override = "";
  try {
    override = localStorage.getItem(DB_CONFIG_KEY) || "";
  } catch (e) {}
  state.dbUrlActiva = normalizarUrlDb(override || DB_URL_POR_DEFECTO);
  refrescarEstadoDb(state.dbUrlActiva ? ("BD configurada: " + state.dbUrlActiva) : "Modo local activo");
}

export function guardarConfigDb() {
  const inp = document.getElementById("inpDbUrl");
  const val = normalizarUrlDb(inp && inp.value ? inp.value : "");
  state.dbUrlActiva = val;
  try {
    if (val) localStorage.setItem(DB_CONFIG_KEY, val);
    else localStorage.removeItem(DB_CONFIG_KEY);
  } catch (e) {}
  refrescarEstadoDb();
}

export function refrescarEstadoDb(textoExtra) {
  const badge1 = document.getElementById("dbEstadoBadge");
  const badge2 = document.getElementById("dbJuegoBadge");
  const syncInfo = document.getElementById("dbSyncInfo");
  if (state.dbUrlActiva) {
    if (badge1) { badge1.textContent = "BD: Conectada"; badge1.className = "db-status ok"; }
    if (badge2) { badge2.textContent = "BD: Online"; badge2.className = "db-status ok"; }
    if (syncInfo) syncInfo.textContent = textoExtra || ("Base de datos: " + state.dbUrlActiva);
  } else {
    if (badge1) { badge1.textContent = "BD: Modo Local"; badge1.className = "db-status warn"; }
    if (badge2) { badge2.textContent = "BD: Modo Local"; badge2.className = "db-status warn"; }
    if (syncInfo) syncInfo.textContent = textoExtra || "Modo local activo";
  }
}

export function rutaJugadorDb(nombre, pass) {
  if (!state.dbUrlActiva) return "";
  const segNombre = encodeURIComponent((nombre || "viajero").trim().toLowerCase());
  const segPass = encodeURIComponent(pass || "nopass");
  return state.dbUrlActiva + "/jugadores/" + segNombre + "_" + segPass + ".json";
}

export function rutaMundoMapaDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/mundo/ediciones_mapa.json") : "";
}

export function rutaMundoEnemigosDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/mundo/enemigos_zona.json") : "";
}

export function rutaChatGlobalDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/chat_mensajes.json") : "";
}

export function idPresenciaPropia() {
  if (!state.cuentaNombreActual) return "";
  return encodeURIComponent(state.cuentaNombreActual.trim().toLowerCase()) + "_" + encodeURIComponent(state.cuentaPassActual || "nopass");
}

export function rutaPresenciaPropiaDb() {
  const idP = idPresenciaPropia();
  return (state.dbUrlActiva && idP) ? (state.dbUrlActiva + "/presencia/" + idP + ".json") : "";
}

export function rutaTodaPresenciaDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/presencia.json") : "";
}

export function cargarEdicionesMapa() {
  try {
    const raw = localStorage.getItem(EDICIONES_MAPA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") state.EDICIONES_MAPA = parsed;
    }
  } catch (e) {}
  sincronizarArteDesdeEdiciones();
  sincronizarMundoDesdeDb();
}

export function guardarEdicionesMapa(forzarAviso) {
  sincronizarArteDesdeEdiciones();
  const msg = document.getElementById("msgMaster");
  const jsonStr = JSON.stringify(state.EDICIONES_MAPA || {});
  const kb = (jsonStr.length / 1024).toFixed(1);

  let guardadoLocalOk = false;
  try {
    localStorage.setItem(EDICIONES_MAPA_KEY, jsonStr);
    guardadoLocalOk = true;
  } catch (e) {
    if (msg) {
      msg.textContent = `Aviso: no cupo en localStorage (${kb} KB). Usa una ruta img/... o comprime la imagen.`;
    }
  }

  refrescarEscenaTrasCambioMapa();

  const urlMapa = rutaMundoMapaDb();
  if (!urlMapa) return;
  const tsSubida = Date.now();
  state._mapaUltSubidaTs = tsSubida;
  if (forzarAviso && msg) msg.textContent = `Subiendo mapa (${kb} KB) a Firebase...`;

  fetch(urlMapa, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: jsonStr
  })
    .then(async (res) => {
      if (!res.ok) {
        const detalle = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}${detalle ? " - " + detalle.slice(0, 120) : ""}`);
      }
      refrescarEstadoDb(`Mapa sincronizado (${kb} KB)`);
      if (msg && (forzarAviso || !guardadoLocalOk)) {
        msg.textContent = `Mapa guardado en la nube (${kb} KB)${guardadoLocalOk ? "" : " · solo nube por límite local"}.`;
      }
    })
    .catch((err) => {
      refrescarEstadoDb("Error al subir mapa a BD");
      if (msg) msg.textContent = `Error al subir mapa (${kb} KB): ${err.message}`;
    });
}

export function guardarEnemigosMundoDb() {
  const urlEn = rutaMundoEnemigosDb();
  if (!urlEn) return;
  fetch(urlEn, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      enemigosPorZona: state.ENEMIGOS_POR_ZONA,
      dropsAbsorbibles: state.DROPS_ABSORBIBLES
    })
  }).catch(() => {});
}

export function sincronizarMundoDesdeDb(onDone) {
  const urlMapa = rutaMundoMapaDb();
  if (!urlMapa) {
    if (typeof onDone === "function") onDone();
    return;
  }
  fetch(urlMapa)
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      if (data && typeof data === "object") {
        if (state._mapaUltSubidaTs && (Date.now() - state._mapaUltSubidaTs) < 4000) {
          if (typeof onDone === "function") onDone();
          return;
        }
        const prevJson = JSON.stringify(state.EDICIONES_MAPA || {});
        const nextJson = JSON.stringify(data);
        state.EDICIONES_MAPA = data;
        try {
          localStorage.setItem(EDICIONES_MAPA_KEY, nextJson);
        } catch (e) {}
        sincronizarArteDesdeEdiciones();
        if (prevJson !== nextJson) {
          refrescarEscenaTrasCambioMapa();
        }
        refrescarEstadoDb("Mundo compartido cargado desde BD");
      }
      if (typeof onDone === "function") onDone();
    })
    .catch(() => {
      if (typeof onDone === "function") onDone();
    });

  const urlEn = rutaMundoEnemigosDb();
  if (urlEn) {
    fetch(urlEn)
      .then((res) => (res.ok ? res.json() : null))
      .then((dataEn) => {
        if (dataEn && typeof dataEn === "object") {
          if (dataEn.enemigosPorZona && typeof dataEn.enemigosPorZona === "object") {
            state.ENEMIGOS_POR_ZONA = dataEn.enemigosPorZona;
          }
          if (dataEn.dropsAbsorbibles && typeof dataEn.dropsAbsorbibles === "object") {
            Object.assign(state.DROPS_ABSORBIBLES, dataEn.dropsAbsorbibles);
          }
          const screenJuego = document.getElementById("screenJuego");
          if (screenJuego && !screenJuego.classList.contains("hidden") && typeof window.pintarTodo === "function") {
            window.pintarTodo();
          }
        }
      })
      .catch(() => {});
  }
}

export function construirPayloadPartida() {
  const yo = state.yo;
  if (!yo) return null;
  const cronica = Array.isArray(state.mensajesCronicaLocal)
    ? state.mensajesCronicaLocal.slice(-100)
    : [];
  return {
    nombre: yo.nombre,
    estilo: yo.estilo,
    zona: yo.zona,
    x: yo.x,
    y: yo.y,
    hp: yo.hp,
    oro: yo.oro,
    mochila: yo.mochila,
    equipo: yo.equipo || equipoPorDefecto(),
    atributos: yo.atributos || atributosPorDefecto(),
    resistencias: yo.resistencias || resistenciasPorDefecto(),
    nivel: typeof yo.nivel === "number" ? yo.nivel : 1,
    xp: typeof yo.xp === "number" ? yo.xp : 0,
    puntosStat: typeof yo.puntosStat === "number" ? yo.puntosStat : 0,
    enemigosDescubiertos: Array.isArray(yo.enemigosDescubiertos) ? yo.enemigosDescubiertos : [],
    misiones: yo.misiones && typeof yo.misiones === "object" ? yo.misiones : {
      activas: {},
      completadas: [],
      reclamadas: [],
      progreso: { killsBosque: 0, comprasMercado: 0, patrullaCruce: false }
    },
    historialCronica: cronica,
    actualizadoEn: new Date().toISOString()
  };
}

export function aplicarPayloadPartida(guardada, nombreFallback, estiloFallback) {
  const yo = state.yo;
  if (!yo || !guardada || typeof guardada !== "object") return;
  yo.nombre = guardada.nombre || nombreFallback;
  yo.estilo = guardada.estilo || estiloFallback;
  yo.zona = ZONAS[guardada.zona] ? guardada.zona : "villa";
  yo.x = typeof guardada.x === "number" ? guardada.x : 10;
  yo.y = typeof guardada.y === "number" ? guardada.y : 10;
  yo.hp = typeof guardada.hp === "number" ? guardada.hp : 100;
  yo.oro = typeof guardada.oro === "number" ? guardada.oro : 25;
  yo.mochila = Array.isArray(guardada.mochila) ? guardada.mochila : ["Tetera de 3 EUR", "Alfombra de 3 EUR", "Pantuflas de hotel"];
  yo.equipo = Object.assign(equipoPorDefecto(), guardada.equipo && typeof guardada.equipo === "object" ? guardada.equipo : {});
  yo.atributos = Object.assign(atributosPorDefecto(), guardada.atributos && typeof guardada.atributos === "object" ? guardada.atributos : {});
  yo.resistencias = Object.assign(resistenciasPorDefecto(), guardada.resistencias && typeof guardada.resistencias === "object" ? guardada.resistencias : {});
  yo.nivel = typeof guardada.nivel === "number" ? guardada.nivel : 1;
  yo.xp = typeof guardada.xp === "number" ? guardada.xp : 0;
  yo.puntosStat = typeof guardada.puntosStat === "number" ? guardada.puntosStat : 0;
  yo.enemigosDescubiertos = Array.isArray(guardada.enemigosDescubiertos) ? guardada.enemigosDescubiertos : [];
  yo.misiones = guardada.misiones && typeof guardada.misiones === "object"
    ? JSON.parse(JSON.stringify(guardada.misiones))
    : {
        activas: {},
        completadas: [],
        reclamadas: [],
        progreso: { killsBosque: 0, comprasMercado: 0, patrullaCruce: false }
      };
  normalizarFichaJugador();
  state.mensajesCronicaLocal = Array.isArray(guardada.historialCronica) ? guardada.historialCronica.slice(-100) : [];
  if (typeof window.renderizarChat === "function") window.renderizarChat();
}

export function sincronizarDesdeDb() {
  const url = rutaJugadorDb(state.cuentaNombreActual, state.cuentaPassActual);
  if (!url || !state.cuentaNombreActual) return;
  refrescarEstadoDb("Leyendo de BD...");
  fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      if (data && typeof data === "object" && !state.estadoCombate) {
        aplicarPayloadPartida(data, state.cuentaNombreActual, state.yo && state.yo.estilo);
        if (typeof window.pintarTodo === "function") window.pintarTodo();
        try {
          if (state.claveCuentaActiva) localStorage.setItem(state.claveCuentaActiva, JSON.stringify(data));
        } catch (e) {}
        refrescarEstadoDb("Sincronizado con BD");
        if (typeof window.logMensaje === "function") window.logMensaje("BD", "Partida cargada desde la base de datos.");
      } else {
        refrescarEstadoDb("BD lista (sin registro previo)");
      }
    })
    .catch(() => {
      refrescarEstadoDb("BD sin respuesta (usando local)");
    });
}

export function publicarPresenciaPropia() {
  const url = rutaPresenciaPropiaDb();
  const screenJuego = document.getElementById("screenJuego");
  if (!url || !state.yo || !screenJuego || screenJuego.classList.contains("hidden")) return;
  const yo = state.yo;
  const payload = {
    nombre: yo.nombre,
    estilo: yo.estilo,
    zona: yo.zona,
    x: yo.x,
    y: yo.y,
    nivel: yo.nivel || 1,
    hp: yo.hp,
    online: true,
    ultimoLatido: Date.now()
  };
  fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

export function borrarPresenciaPropia() {
  const url = rutaPresenciaPropiaDb();
  if (!url) return;
  fetch(url, { method: "DELETE", keepalive: true }).catch(() => {});
}

export function refrescarPresenciaOtrosJugadores() {
  const urlAll = rutaTodaPresenciaDb();
  const screenJuego = document.getElementById("screenJuego");
  if (!urlAll || !screenJuego || screenJuego.classList.contains("hidden")) return;
  fetch(urlAll)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const nuevoMapa = {};
      const miId = idPresenciaPropia();
      const ahora = Date.now();
      if (data && typeof data === "object") {
        Object.keys(data).forEach((k) => {
          if (k === miId) return;
          const reg = data[k];
          if (!reg || typeof reg !== "object" || !reg.online) return;
          if (typeof reg.ultimoLatido === "number" && (ahora - reg.ultimoLatido) > PRESENCIA_TTL_MS) return;
          nuevoMapa[k] = reg;
        });
      }
      const antesStr = JSON.stringify(state.otrosJugadoresOnline);
      const despuesStr = JSON.stringify(nuevoMapa);
      state.otrosJugadoresOnline = nuevoMapa;
      if (antesStr !== despuesStr && typeof window.pintarTodo === "function") {
        window.pintarTodo();
      }
    })
    .catch(() => {});
}

export function iniciarBuclePresencia() {
  detenerBuclePresencia();
  if (!state.dbUrlActiva) return;
  publicarPresenciaPropia();
  refrescarPresenciaOtrosJugadores();
  state.presenciaTimer = setInterval(() => {
    publicarPresenciaPropia();
    refrescarPresenciaOtrosJugadores();
  }, 2500);
}

export function detenerBuclePresencia() {
  if (state.presenciaTimer) {
    clearInterval(state.presenciaTimer);
    state.presenciaTimer = null;
  }
}

export function guardarPartida(forzarAviso) {
  if (!state.claveCuentaActiva) return;
  const payload = construirPayloadPartida();
  if (!payload) return;
  const jsonStr = JSON.stringify(payload);
  try {
    localStorage.setItem(state.claveCuentaActiva, jsonStr);
  } catch (e) {}

  const urlJugador = rutaJugadorDb(state.cuentaNombreActual, state.cuentaPassActual);
  if (urlJugador && state.cuentaNombreActual) {
    if (forzarAviso) refrescarEstadoDb("Guardando en BD...");
    fetch(urlJugador, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: jsonStr,
      keepalive: Boolean(forzarAviso)
    })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        refrescarEstadoDb("Guardado en BD");
      })
      .catch(() => {
        refrescarEstadoDb("Guardado local (sin red BD)");
      });
    publicarPresenciaPropia();
  }
}

export function sincronizarChatDesdeDb() {
  const urlChat = rutaChatGlobalDb();
  const screenJuego = document.getElementById("screenJuego");
  if (!urlChat || !screenJuego || screenJuego.classList.contains("hidden")) return;
  fetch(urlChat)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      const lista = [];
      if (data && typeof data === "object") {
        Object.keys(data).forEach((k) => {
          const m = data[k];
          if (m && typeof m === "object" && m.texto && m.autor) {
            m._fbKey = k;
            lista.push(m);
          }
        });
      }
      lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
      const recortada = lista.length > 150 ? lista.slice(-150) : lista;
      const snap = JSON.stringify(recortada.map((x) => x.id || x._fbKey));
      if (snap !== state.ultimoSnapshotChatStr) {
        state.ultimoSnapshotChatStr = snap;
        state.mensajesChatNube = recortada;
        if (typeof window.renderizarChat === "function") window.renderizarChat();
      }
    })
    .catch(() => {});
}

export function iniciarBucleChat() {
  detenerBucleChat();
  if (!state.dbUrlActiva) return;
  sincronizarChatDesdeDb();
  state.chatSyncTimer = setInterval(sincronizarChatDesdeDb, 2000);
}

export function detenerBucleChat() {
  if (state.chatSyncTimer) {
    clearInterval(state.chatSyncTimer);
    state.chatSyncTimer = null;
  }
}

export { claveDeCuenta };
