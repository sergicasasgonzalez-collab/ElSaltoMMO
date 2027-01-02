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
  normalizarNombreCuenta,
  resistenciasPorDefecto,
  state
} from "./state.js";
import { sincronizarCatalogoConDb } from "./admin_catalogo.js";

const FIREBASE_API_KEY = "AIzaSyCAAnMBgqfY6rB-7RneX2WOCJi15tMzVwI";
const AUTH_TOKEN_KEY = "elsaltommo_anon_auth_v1";
let _authTokenCache = null;

let _authAvisoMostrado = false;
let _authPromesaEnCurso = null;

function esZonaDungeonValida(zonaId) {
  const id = String(zonaId || "").trim().toLowerCase();
  if (!id) return false;
  if (typeof window !== "undefined" && typeof window.registrarCapasDungeonEnZonas === "function") {
    try { window.registrarCapasDungeonEnZonas(); } catch (_) {}
  }
  if (ZONAS[id]) return true;
  if (typeof window !== "undefined" && window.ZONAS && window.ZONAS[id]) return true;
  return id === "subsuelo" || id.startsWith("subsuelo_");
}

function clonarEstadoDungeonsSeguro(raw) {
  const base = { capaActiva: null, instancias: {} };
  if (!raw || typeof raw !== "object") return base;
  base.capaActiva = raw.capaActiva ? String(raw.capaActiva) : null;
  if (raw.instancias && typeof raw.instancias === "object") {
    Object.keys(raw.instancias).forEach((k) => {
      const inst = raw.instancias[k];
      if (!inst || typeof inst !== "object") return;
      base.instancias[k] = {
        bossDerrotado: Boolean(inst.bossDerrotado),
        cofreReclamadoEn: Math.max(0, Number(inst.cofreReclamadoEn) || 0),
        visitas: Math.max(0, Number(inst.visitas) || 0)
      };
    });
  }
  return base;
}

function avisarAuthUnaVez(motivo) {
  if (_authAvisoMostrado) return;
  _authAvisoMostrado = true;
  console.warn("[ElSaltoMMO Auth] Sin pase anónimo:", motivo);
}

export async function obtenerTokenAnonimoFirebase() {
  if (!FIREBASE_API_KEY) {
    avisarAuthUnaVez("FALTA_API_KEY");
    return "";
  }
  if (_authPromesaEnCurso) return _authPromesaEnCurso;

  _authPromesaEnCurso = (async () => {
    const ahora = Date.now();

    if (_authTokenCache && _authTokenCache.token && _authTokenCache.expiraEn > ahora + 60000) {
      return _authTokenCache.token;
    }

    try {
      const raw = localStorage.getItem(AUTH_TOKEN_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved && saved.token && saved.expiraEn > ahora + 60000) {
          _authTokenCache = saved;
          return saved.token;
        }
        if (saved && saved.refreshToken) {
          const resRef = await fetch(
            `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(saved.refreshToken)}`
            }
          );
          if (resRef.ok) {
            const dataRef = await resRef.json();
            if (dataRef.id_token) {
              _authTokenCache = {
                token: dataRef.id_token,
                refreshToken: dataRef.refresh_token || saved.refreshToken,
                expiraEn: ahora + (Number(dataRef.expires_in || 3600) * 1000)
              };
              localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify(_authTokenCache));
              return _authTokenCache.token;
            }
          } else {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            _authTokenCache = null;
          }
        }
      }
    } catch (e) {
      try { localStorage.removeItem(AUTH_TOKEN_KEY); } catch (_) {}
      _authTokenCache = null;
    }

    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(FIREBASE_API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnSecureToken: true })
        }
      );
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        avisarAuthUnaVez(`SIGNUP_HTTP_${res.status} ${txt.slice(0, 120)}`);
        return "";
      }
      const data = await res.json();
      if (!data.idToken) {
        avisarAuthUnaVez("SIGNUP_SIN_IDTOKEN");
        return "";
      }
      _authTokenCache = {
        token: data.idToken,
        refreshToken: data.refreshToken || "",
        expiraEn: ahora + (Number(data.expiresIn || 3600) * 1000)
      };
      try {
        localStorage.setItem(AUTH_TOKEN_KEY, JSON.stringify(_authTokenCache));
      } catch (e) {}
      _authAvisoMostrado = false;
      return _authTokenCache.token;
    } catch (e) {
      avisarAuthUnaVez("SIGNUP_RED: " + (e && e.message ? e.message : "error"));
      return "";
    }
  })().finally(() => {
    _authPromesaEnCurso = null;
  });

  return _authPromesaEnCurso;
}

async function fetchDbAuth(url, options) {
  let token = await obtenerTokenAnonimoFirebase();
  const sep = url.includes("?") ? "&" : "?";
  let urlFinal = token ? `${url}${sep}auth=${encodeURIComponent(token)}` : url;
  let res = await fetch(urlFinal, options);

  if (res.status === 401 && token) {
    _authTokenCache = null;
    try { localStorage.removeItem(AUTH_TOKEN_KEY); } catch (_) {}
    token = await obtenerTokenAnonimoFirebase();
    if (token) {
      urlFinal = `${url}${sep}auth=${encodeURIComponent(token)}`;
      res = await fetch(urlFinal, options);
    }
  }
  return res;
}

export function normalizarRutaImg(ruta) {
  if (!ruta || typeof ruta !== "string") return "";
  const limpia = ruta.trim();
  if (!limpia) return "";
  if (limpia.startsWith("data:") || /^https?:\/\//i.test(limpia)) {
    return limpia;
  }
  return limpia.replace(/^\/+/, "");
}

export function hashPassSimple(nombre, pass) {
  const str = normalizarNombreCuenta(nombre) + "::" + String(pass || "");
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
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
    if (srcNorm) ed.src = srcNorm;
    if (intNorm) ed.interiorSrc = intNorm;
    const carasNorm = (ed.caras3D && typeof ed.caras3D === "object") ? ed.caras3D : null;
    if (ed.titulo || srcNorm || intNorm || carasNorm) {
      const punt = {
        titulo: ed.titulo || ("Casilla " + key),
        src: srcNorm,
        interiorSrc: intNorm
      };
      if (carasNorm) punt.caras3D = carasNorm;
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

export function rutaJugadorDb(nombre) {
  if (!state.dbUrlActiva) return "";
  const idNorm = normalizarNombreCuenta(nombre);
  return state.dbUrlActiva + "/cuentas/" + encodeURIComponent(idNorm) + ".json";
}

export function rutaColeccionCuentasDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/cuentas.json") : "";
}

export function rutaJugadoresLegacyDb() {
  return state.dbUrlActiva ? (state.dbUrlActiva + "/jugadores.json") : "";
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
  return encodeURIComponent(normalizarNombreCuenta(state.cuentaNombreActual));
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

  fetchDbAuth(urlMapa, {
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

function normalizarMomentoDiaDb(raw) {
  const v = String(raw || "siempre").trim().toLowerCase();
  if (v === "dia" || v === "día" || v === "day") return "dia";
  if (v === "noche" || v === "night") return "noche";
  return "siempre";
}

function estaCriaturaBorradaDb(enemigo, zonaFallback, deletedMap) {
  if (!enemigo || typeof enemigo !== "object") return false;
  const map = (deletedMap && typeof deletedMap === "object") ? deletedMap : {};
  const idStr = String(enemigo.id || "").trim();
  const zStr = String(enemigo.zona || zonaFallback || "").trim();
  if (!idStr) return false;
  if (map[idStr]) return true;
  if (zStr && map[zStr + "::" + idStr]) return true;
  return false;
}

function normalizarEnemigoConImagenes(remoto, local) {
  const r = (remoto && typeof remoto === "object") ? remoto : {};
  const l = (local && typeof local === "object") ? local : {};
  const imgCombate = normalizarRutaImg(r.imgCombate || r.img || r.imgFrameA || l.imgCombate || l.img || l.imgFrameA || "");
  const imgHuir = normalizarRutaImg(r.imgHuir || r.imgFrameB || l.imgHuir || l.imgFrameB || "");
  const imgVencido = normalizarRutaImg(r.imgVencido || r.imgDerrotado || l.imgVencido || l.imgDerrotado || "");
  const momentoDia = normalizarMomentoDiaDb(r.momentoDia || r.horario || l.momentoDia || l.horario);
  return Object.assign({}, l, r, {
    momentoDia,
    img: imgCombate,
    imgCombate,
    imgHuir,
    imgVencido,
    imgDerrotado: imgVencido
  });
}

export function guardarEnemigosMundoDb() {
  const urlEn = rutaMundoEnemigosDb();
  if (!urlEn) return;

  const deletedMap = (state.CRIATURAS_DELETED && typeof state.CRIATURAS_DELETED === "object")
    ? state.CRIATURAS_DELETED
    : {};

  const criaturasRaw = Array.isArray(state.CRIATURAS_CUSTOM)
    ? state.CRIATURAS_CUSTOM
    : (state.CRIATURAS_CUSTOM && typeof state.CRIATURAS_CUSTOM === "object"
        ? Object.values(state.CRIATURAS_CUSTOM)
        : []);

  const criaturasArray = criaturasRaw
    .filter((c) => c && !estaCriaturaBorradaDb(c, c.zona || "bosque", deletedMap))
    .map((c) => normalizarEnemigoConImagenes(c, null));

  const zonasNorm = {};
  const srcZonas = (state.ENEMIGOS_POR_ZONA && typeof state.ENEMIGOS_POR_ZONA === "object")
    ? state.ENEMIGOS_POR_ZONA
    : {};
  Object.keys(srcZonas).forEach((zId) => {
    const arr = Array.isArray(srcZonas[zId]) ? srcZonas[zId] : [];
    zonasNorm[zId] = arr
      .filter((en) => !(en && typeof en === "object" && estaCriaturaBorradaDb(en, zId, deletedMap)))
      .map((en) => (en && typeof en === "object" ? normalizarEnemigoConImagenes(en, en) : en));
  });

  state._enemigosUltSubidaTs = Date.now();

  fetchDbAuth(urlEn, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      enemigosPorZona: zonasNorm,
      dropsAbsorbibles: state.DROPS_ABSORBIBLES,
      criaturasCustom: criaturasArray,
      criaturasDeleted: deletedMap
    })
  }).catch(() => {});
}

export function sincronizarMundoDesdeDb(onDone) {
  const urlMapa = rutaMundoMapaDb();
  if (!urlMapa) {
    if (typeof onDone === "function") onDone();
    return;
  }
  fetchDbAuth(urlMapa)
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
        const prevMap = (state.EDICIONES_MAPA && typeof state.EDICIONES_MAPA === "object") ? state.EDICIONES_MAPA : {};
        const prevJson = JSON.stringify(prevMap);
        const merged = Object.assign({}, data);
        Object.keys(prevMap).forEach((k) => {
          const prevEd = prevMap[k];
          if (prevEd && prevEd.caras3D && (!merged[k] || !merged[k].caras3D)) {
            merged[k] = Object.assign({}, merged[k] || prevEd, { caras3D: prevEd.caras3D });
          }
        });
        const nextJson = JSON.stringify(merged);
        state.EDICIONES_MAPA = merged;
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
    fetchDbAuth(urlEn)
      .then((res) => (res.ok ? res.json() : null))
      .then((dataEn) => {
        if (dataEn && typeof dataEn === "object") {
          const ultAccionTs = Math.max(
            Number(state._enemigosUltBorradoTs || 0),
            Number(state._enemigosUltSubidaTs || 0)
          );
          if (ultAccionTs && (Date.now() - ultAccionTs) < 5000) {
            return;
          }

          const deletedMap = Object.assign(
            {},
            (dataEn.criaturasDeleted && typeof dataEn.criaturasDeleted === "object") ? dataEn.criaturasDeleted : {},
            (state.CRIATURAS_DELETED && typeof state.CRIATURAS_DELETED === "object") ? state.CRIATURAS_DELETED : {}
          );
          state.CRIATURAS_DELETED = deletedMap;

          if (dataEn.enemigosPorZona && typeof dataEn.enemigosPorZona === "object") {
            const prevZonas = (state.ENEMIGOS_POR_ZONA && typeof state.ENEMIGOS_POR_ZONA === "object")
              ? state.ENEMIGOS_POR_ZONA
              : {};
            const mergedZonas = Object.assign({}, prevZonas);
            Object.keys(dataEn.enemigosPorZona).forEach((zId) => {
              const remArr = Array.isArray(dataEn.enemigosPorZona[zId]) ? dataEn.enemigosPorZona[zId] : [];
              const locArr = Array.isArray(prevZonas[zId]) ? prevZonas[zId] : [];
              const locById = new Map(locArr.filter(Boolean).map((e) => [String(e.id), e]));
              mergedZonas[zId] = remArr
                .filter((enRem) => !(enRem && typeof enRem === "object" && estaCriaturaBorradaDb(enRem, zId, deletedMap)))
                .map((enRem) => {
                  if (!enRem || typeof enRem !== "object") return enRem;
                  const enLoc = locById.get(String(enRem.id));
                  return normalizarEnemigoConImagenes(enRem, enLoc);
                });
            });
            Object.keys(mergedZonas).forEach((zId) => {
              const arr = Array.isArray(mergedZonas[zId]) ? mergedZonas[zId] : [];
              mergedZonas[zId] = arr.filter((en) => !(en && typeof en === "object" && estaCriaturaBorradaDb(en, zId, deletedMap)));
            });
            state.ENEMIGOS_POR_ZONA = mergedZonas;
          }
          if (dataEn.dropsAbsorbibles && typeof dataEn.dropsAbsorbibles === "object") {
            Object.assign(state.DROPS_ABSORBIBLES, dataEn.dropsAbsorbibles);
          }
          if (dataEn.criaturasCustom) {
            const remList = Array.isArray(dataEn.criaturasCustom)
              ? dataEn.criaturasCustom
              : Object.values(dataEn.criaturasCustom);
            const locList = Array.isArray(state.CRIATURAS_CUSTOM)
              ? state.CRIATURAS_CUSTOM
              : (state.CRIATURAS_CUSTOM && typeof state.CRIATURAS_CUSTOM === "object"
                  ? Object.values(state.CRIATURAS_CUSTOM)
                  : []);
            const byKey = new Map();
            remList
              .filter((c) => c && !estaCriaturaBorradaDb(c, c.zona || "bosque", deletedMap))
              .forEach((c) => {
                const k = String(c.zona || "bosque") + "::" + String(c.id || c.nombre || "");
                byKey.set(k, normalizarEnemigoConImagenes(c, null));
              });
            locList
              .filter((c) => c && !estaCriaturaBorradaDb(c, c.zona || "bosque", deletedMap))
              .forEach((c) => {
                const k = String(c.zona || "bosque") + "::" + String(c.id || c.nombre || "");
                byKey.set(k, normalizarEnemigoConImagenes(c, byKey.get(k)));
              });
            state.CRIATURAS_CUSTOM = Array.from(byKey.values());
          }
          if (typeof window !== "undefined" && typeof window.sincronizarCriaturasEnEstado === "function") {
            try { window.sincronizarCriaturasEnEstado(); } catch (_) {}
          }
          const screenJuego = document.getElementById("screenJuego");
          if (screenJuego && !screenJuego.classList.contains("hidden") && typeof window.pintarTodo === "function") {
            window.pintarTodo();
          }
        }
      })
      .catch(() => {});
  }

  if (typeof sincronizarCatalogoConDb === "function") {
    sincronizarCatalogoConDb("pull")
      .then((res) => {
        if (!res || !res.ok) return;
        const mercadoModal = document.getElementById("mercadoModal");
        if (mercadoModal && !mercadoModal.classList.contains("hidden") && typeof window.pintarTienda === "function") {
          try { window.pintarTienda(); } catch (_) {}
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
  const ahoraIso = new Date().toISOString();
  const dungeonsPayload = clonarEstadoDungeonsSeguro(state.dungeons);
  if (!dungeonsPayload.capaActiva && esZonaDungeonValida(yo.zona) && String(yo.zona).startsWith("subsuelo_")) {
    dungeonsPayload.capaActiva = String(yo.zona);
  }
  return {
    nombre: yo.nombre,
    nombreNorm: normalizarNombreCuenta(yo.nombre),
    passHash: state.cuentaPassHash || hashPassSimple(yo.nombre, state.cuentaPassActual),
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
    escudoPosada: Math.max(0, Number(yo.escudoPosada) || 0),
    enemigosDescubiertos: Array.isArray(yo.enemigosDescubiertos) ? yo.enemigosDescubiertos : [],
    misiones: yo.misiones && typeof yo.misiones === "object" ? yo.misiones : {
      activas: {},
      completadas: [],
      reclamadas: [],
      progreso: { killsBosque: 0, comprasMercado: 0, patrullaCruce: false }
    },
    maestrias: yo.maestrias && typeof yo.maestrias === "object"
      ? JSON.parse(JSON.stringify(yo.maestrias))
      : { contadores: {}, imagenes: {}, desbloqueadas: {} },
    zonasExploradas: Array.isArray(yo.zonasExploradas) ? yo.zonasExploradas.slice() : [],
    mapaNivel3Desbloqueado: Boolean(yo.mapaNivel3Desbloqueado),
    dungeons: dungeonsPayload,
    historialCronica: cronica,
    actualizadoEn: ahoraIso,
    actualizadoTs: Date.now()
  };
}

export function aplicarPayloadPartida(guardada, nombreFallback, estiloFallback) {
  const yo = state.yo;
  if (!yo || !guardada || typeof guardada !== "object") return;
  yo.nombre = guardada.nombre || nombreFallback;
  yo.estilo = guardada.estilo || estiloFallback;
  const zonaGuardada = String(guardada.zona || "").trim().toLowerCase();
  yo.zona = esZonaDungeonValida(zonaGuardada) ? zonaGuardada : "villa";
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
  yo.escudoPosada = Math.max(0, Number(guardada.escudoPosada) || 0);
  yo.enemigosDescubiertos = Array.isArray(guardada.enemigosDescubiertos) ? guardada.enemigosDescubiertos : [];
  yo.misiones = guardada.misiones && typeof guardada.misiones === "object"
    ? JSON.parse(JSON.stringify(guardada.misiones))
    : {
        activas: {},
        completadas: [],
        reclamadas: [],
        progreso: { killsBosque: 0, comprasMercado: 0, patrullaCruce: false }
      };
  yo.maestrias = guardada.maestrias && typeof guardada.maestrias === "object"
    ? JSON.parse(JSON.stringify(guardada.maestrias))
    : { contadores: {}, imagenes: {}, desbloqueadas: {} };
  yo.zonasExploradas = Array.isArray(guardada.zonasExploradas) ? guardada.zonasExploradas.slice() : [];
  yo.mapaNivel3Desbloqueado = Boolean(guardada.mapaNivel3Desbloqueado);
  state.dungeons = clonarEstadoDungeonsSeguro(guardada.dungeons);
  if (!state.dungeons.capaActiva && String(yo.zona).startsWith("subsuelo_")) {
    state.dungeons.capaActiva = yo.zona;
  }
  normalizarFichaJugador();
  if (typeof window !== "undefined") {
    if (typeof window.normalizarMaestriasJugador === "function") {
      try { window.normalizarMaestriasJugador(yo); } catch (_) {}
    }
    if (typeof window.sincronizarEstadoDungeonAlCargar === "function") {
      try { window.sincronizarEstadoDungeonAlCargar(); } catch (_) {}
    }
  }
  state.mensajesCronicaLocal = Array.isArray(guardada.historialCronica) ? guardada.historialCronica.slice(-100) : [];
  if (typeof window.renderizarChat === "function") window.renderizarChat();
}

export function esPayloadMasReciente(candidato, actual) {
  if (!candidato || typeof candidato !== "object") return false;
  if (!actual || typeof actual !== "object") return true;
  const tsC = Number(candidato.actualizadoTs || Date.parse(candidato.actualizadoEn || 0) || 0);
  const tsA = Number(actual.actualizadoTs || Date.parse(actual.actualizadoEn || 0) || 0);
  if (tsC !== tsA) return tsC > tsA;
  const nvC = Number(candidato.nivel || 1);
  const nvA = Number(actual.nivel || 1);
  if (nvC !== nvA) return nvC > nvA;
  return Number(candidato.xp || 0) >= Number(actual.xp || 0);
}

export async function consultarCuentaDb(nombre) {
  const url = rutaJugadorDb(nombre);
  if (!url) return { ok: false, data: null, error: "SIN_BD" };
  try {
    const res = await fetchDbAuth(url);
    if (!res.ok) return { ok: false, data: null, error: "HTTP_" + res.status };
    const data = await res.json();
    return { ok: true, data: (data && typeof data === "object") ? data : null, error: null };
  } catch (err) {
    return { ok: false, data: null, error: err && err.message ? err.message : "RED" };
  }
}

export function sincronizarDesdeDb() {
  const url = rutaJugadorDb(state.cuentaNombreActual);
  if (!url || !state.cuentaNombreActual) return;
  refrescarEstadoDb("Leyendo de BD...");
  fetchDbAuth(url)
    .then((res) => {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then((data) => {
      if (data && typeof data === "object" && !state.estadoCombate) {
        const actual = construirPayloadPartida();
        if (esPayloadMasReciente(data, actual)) {
          aplicarPayloadPartida(data, state.cuentaNombreActual, state.yo && state.yo.estilo);
          if (typeof window.pintarTodo === "function") window.pintarTodo();
          try {
            if (state.claveCuentaActiva) localStorage.setItem(state.claveCuentaActiva, JSON.stringify(data));
          } catch (e) {}
        }
        refrescarEstadoDb("Sincronizado con BD");
        if (typeof window.logMensaje === "function") window.logMensaje("BD", "Partida sincronizada con la base de datos.");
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
  fetchDbAuth(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  }).catch(() => {});
}

export function borrarPresenciaPropia() {
  const url = rutaPresenciaPropiaDb();
  if (!url) return;
  fetchDbAuth(url, { method: "DELETE", keepalive: true }).catch(() => {});
}

export function refrescarPresenciaOtrosJugadores() {
  const urlAll = rutaTodaPresenciaDb();
  const screenJuego = document.getElementById("screenJuego");
  if (!urlAll || !screenJuego || screenJuego.classList.contains("hidden")) return;
  fetchDbAuth(urlAll)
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

  const urlJugador = rutaJugadorDb(state.cuentaNombreActual);
  if (urlJugador && state.cuentaNombreActual) {
    if (forzarAviso) refrescarEstadoDb("Guardando en BD...");
    fetchDbAuth(urlJugador, {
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

export async function limpiarCuentasExceptoAdmin() {
  const msg = document.getElementById("msgMaster");
  if (!state.dbUrlActiva) {
    if (msg) msg.textContent = "No hay BD activa para limpiar.";
    return;
  }
  try {
    const resCuentas = await fetchDbAuth(rutaColeccionCuentasDb());
    if (resCuentas.ok) {
      const cuentas = await resCuentas.json();
      if (cuentas && typeof cuentas === "object") {
        for (const k of Object.keys(cuentas)) {
          if (normalizarNombreCuenta(k) !== "admin") {
            await fetchDbAuth(`${state.dbUrlActiva}/cuentas/${encodeURIComponent(k)}.json`, { method: "DELETE" });
          }
        }
      }
    }
    const resLegacy = await fetchDbAuth(rutaJugadoresLegacyDb());
    if (resLegacy.ok) {
      const legacy = await resLegacy.json();
      if (legacy && typeof legacy === "object") {
        for (const k of Object.keys(legacy)) {
          if (!k.toLowerCase().startsWith("admin_")) {
            await fetchDbAuth(`${state.dbUrlActiva}/jugadores/${encodeURIComponent(k)}.json`, { method: "DELETE" });
          }
        }
      }
    }
    if (msg) msg.textContent = "Limpieza completada: solo se conserva la cuenta admin.";
  } catch (err) {
    if (msg) msg.textContent = "Error al limpiar cuentas: " + (err && err.message ? err.message : "red");
  }
}

export function sincronizarChatDesdeDb() {
  const urlChat = rutaChatGlobalDb();
  const screenJuego = document.getElementById("screenJuego");
  if (!urlChat || !screenJuego || screenJuego.classList.contains("hidden")) return;
  fetchDbAuth(urlChat)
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

if (typeof window !== "undefined") { window.obtenerTokenAnonimoFirebase = obtenerTokenAnonimoFirebase; }