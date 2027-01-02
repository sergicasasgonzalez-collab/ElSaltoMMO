import {
  CATALOGO_OBJETOS,
  CLAVES_ATRIBUTOS,
  CLAVES_RESISTENCIAS,
  DROPS_ABSORBIBLES_BASE,
  ENEMIGOS_POR_ZONA_BASE,
  IMAGENES_PUNTUALES_BASE,
  MAX_STAT,
  MIN_STAT,
  NIVEL_MAX,
  PUNTOS_POR_NIVEL,
  SLOTS_EQUIPO,
  ZONAS,
  normalizarIdPieza
} from "./data.js";
import { obtenerCatalogoEfectivo } from "./admin_catalogo.js";
import { sincronizarCriaturasEnEstado } from "./admin_criaturas.js";

export function equipoPorDefecto() {
  return {
    casco: null,
    collar: null,
    hombreras: null,
    pecho: null,
    mano_derecha: null,
    mano_izquierda: null,
    cinturon: null,
    pantalones: null,
    rodilleras: null,
    botas: null
  };
}

export function atributosPorDefecto() {
  return {
    fuerza: 1,
    agilidad: 1,
    sabiduria: 1,
    concentracion: 1,
    suerte: 1
  };
}

export function resistenciasPorDefecto() {
  return {
    fuego: 0,
    frio: 0,
    viento: 0,
    agua: 0,
    luz: 0,
    electrico: 0
  };
}

export const state = {
  introIdx: 0,
  dbUrlActiva: "",
  modoAccesoLogin: "login",
  claveCuentaActiva: "",
  cuentaNombreActual: "",
  cuentaPassActual: "",
  cuentaIdNorm: "",
  otrosJugadoresOnline: {},
  presenciaTimer: null,
  canalChatActivo: "zona",
  mensajesChatNube: [],
  mensajesCronicaLocal: [],
  chatSyncTimer: null,
  ultimoSnapshotChatStr: "",
  transicionPortalEnCurso: false,
  drawerDerechoActivo: null,
  tabTiendaActiva: "comprar",
  esMasterActivo: false,
  pintarAlClicActivo: false,
  estadoCombate: null,
  dungeons: {
    capaActiva: null,
    instancias: {}
  },
  EDICIONES_MAPA: {},
  IMAGENES_PUNTUALES: { ...IMAGENES_PUNTUALES_BASE },
  ENEMIGOS_POR_ZONA: JSON.parse(JSON.stringify(ENEMIGOS_POR_ZONA_BASE)),
  DROPS_ABSORBIBLES: JSON.parse(JSON.stringify(DROPS_ABSORBIBLES_BASE)),
  yo: {
    nombre: "TuristaAladin",
    estilo: "Regateador",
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
    enemigosDescubiertos: [],
    misiones: {
      activas: {},
      completadas: [],
      reclamadas: [],
      progreso: {
        killsBosque: 0,
        comprasMercado: 0,
        patrullaCruce: false
      }
    }
  }
};

export function clampearRangoStat(val) {
  let n = parseInt(val, 10);
  if (isNaN(n)) n = MIN_STAT;
  return Math.max(MIN_STAT, Math.min(MAX_STAT, n));
}

export function normalizarNombreCuenta(nombre) {
  return String(nombre || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_").slice(0, 24) || "viajero";
}

export function claveDeCuenta(nombre) {
  return "elsaltommo_cuenta_v2_" + encodeURIComponent(normalizarNombreCuenta(nombre));
}

export function esPerfilAdminAutorizado() {
  return Boolean(state.cuentaNombreActual && state.cuentaNombreActual.trim().toLowerCase() === "admin");
}

export function infoObjeto(nombreObj) {
  const catEf = obtenerCatalogoEfectivo();
  if (catEf[nombreObj]) {
    return catEf[nombreObj];
  }
  if (CATALOGO_OBJETOS[nombreObj]) {
    return CATALOGO_OBJETOS[nombreObj];
  }
  const lower = String(nombreObj || "").toLowerCase();
  if (lower.indexOf("casco") !== -1 || lower.indexOf("gorro") !== -1) return { slot: "casco", desc: "Objeto de cabeza" };
  if (lower.indexOf("pecho") !== -1 || lower.indexOf("chaleco") !== -1 || lower.indexOf("armadura") !== -1) return { slot: "pecho", desc: "Objeto de torso" };
  if (lower.indexOf("pantalon") !== -1 || lower.indexOf("calzas") !== -1) return { slot: "pantalones", desc: "Objeto de piernas" };
  if (lower.indexOf("bota") !== -1 || lower.indexOf("pantufla") !== -1 || lower.indexOf("zapato") !== -1) return { slot: "botas", desc: "Objeto de pies" };
  if (lower.indexOf("espada") !== -1 || lower.indexOf("tetera") !== -1) return { slot: "mano_derecha", desc: "Objeto para mano derecha" };
  return { slot: "mano_izquierda", desc: "Objeto de mano" };
}

export function nombreSlotLegible(slotId) {
  for (let i = 0; i < SLOTS_EQUIPO.length; i++) {
    if (SLOTS_EQUIPO[i].id === slotId) return SLOTS_EQUIPO[i].nombre;
  }
  return slotId;
}

export function esObjetoAbsorbible(nombreObj) {
  return Boolean(state.DROPS_ABSORBIBLES[nombreObj]);
}

export function obtenerBonosDetalladosEquipo() {
  const catEf = obtenerCatalogoEfectivo();
  const res = {
    extraOroTrato: 0,
    extraOroExplora: 0,
    extraHpDescanso: 0,
    reduccionDano: 0,
    atributos: { fuerza: 0, agilidad: 0, sabiduria: 0, concentracion: 0, suerte: 0 },
    resistencias: { fuego: 0, frio: 0, viento: 0, agua: 0, luz: 0, electrico: 0 },
    fuentesAtributos: { fuerza: [], agilidad: [], sabiduria: [], concentracion: [], suerte: [] },
    fuentesResistencias: { fuego: [], frio: [], viento: [], agua: [], luz: [], electrico: [] },
    fuentesOro: []
  };
  const eq = state.yo.equipo;
  if (!eq || typeof eq !== "object") return res;

  Object.keys(eq).forEach((slotKey) => {
    const item = eq[slotKey];
    if (!item) return;
    const meta = catEf[item] || CATALOGO_OBJETOS[item] || null;
    let oroTratoItem = 0;
    let oroExploraItem = 0;

    if (meta && meta.desc) {
      const d = meta.desc.toLowerCase();
      if (d.indexOf("+1 oro en tratos") !== -1) { res.extraOroTrato += 1; oroTratoItem += 1; }
      if (d.indexOf("+2 oro en comercio") !== -1) { res.extraOroTrato += 2; oroTratoItem += 2; }
      if (d.indexOf("+1 oro al explorar") !== -1) { res.extraOroExplora += 1; oroExploraItem += 1; }
      if (d.indexOf("+2 oro al explorar") !== -1) { res.extraOroExplora += 2; oroExploraItem += 2; }
      if (d.indexOf("+2 hp en descanso") !== -1) { res.extraHpDescanso += 2; }
      if (d.indexOf("+5 hp al descansar") !== -1) { res.extraHpDescanso += 5; }
      if (d.indexOf("-2 daño en zonas hostiles") !== -1) res.reduccionDano += 2;
    }
    if (meta && typeof meta.extraOroTrato === "number") {
      res.extraOroTrato += meta.extraOroTrato;
      oroTratoItem += meta.extraOroTrato;
    }
    if (meta && typeof meta.extraOroExplora === "number") {
      res.extraOroExplora += meta.extraOroExplora;
      oroExploraItem += meta.extraOroExplora;
    }
    if (oroTratoItem > 0 || oroExploraItem > 0) {
      const partesOro = [];
      if (oroTratoItem > 0) partesOro.push("+" + oroTratoItem + " trato");
      if (oroExploraItem > 0) partesOro.push("+" + oroExploraItem + " botín");
      res.fuentesOro.push(item + " (" + partesOro.join(", ") + ")");
    }
    if (meta && meta.resistencias) {
      CLAVES_RESISTENCIAS.forEach((rk) => {
        const valR = meta.resistencias[rk] || 0;
        if (valR !== 0) {
          res.resistencias[rk] += valR;
          res.fuentesResistencias[rk].push(item + " (+" + valR + ")");
        }
      });
    }
    if (meta && meta.atributos) {
      CLAVES_ATRIBUTOS.forEach((ak) => {
        const valA = meta.atributos[ak] || 0;
        if (valA !== 0) {
          res.atributos[ak] += valA;
          res.fuentesAtributos[ak].push(item + " (+" + valA + ")");
        }
      });
    }
  });
  return res;
}

export function calcularBonosEquipo() {
  return obtenerBonosDetalladosEquipo();
}

export function calcularVidaMaxima() {
  const a = (state.yo && state.yo.atributos) ? state.yo.atributos : atributosPorDefecto();
  const eqB = obtenerBonosDetalladosEquipo();
  const fueTotal = (a.fuerza || 1) + ((eqB.atributos && eqB.atributos.fuerza) || 0);
  const sabTotal = (a.sabiduria || 1) + ((eqB.atributos && eqB.atributos.sabiduria) || 0);
  const bonus = Math.floor((fueTotal - 1) * 2 + (sabTotal - 1) * 1);
  return 100 + bonus;
}

export function calcularPmMaximos() {
  const sab = (state.yo.atributos && state.yo.atributos.sabiduria) ? state.yo.atributos.sabiduria : 1;
  const conc = (state.yo.atributos && state.yo.atributos.concentracion) ? state.yo.atributos.concentracion : 1;
  return 20 + Math.floor((sab - 1) * 1.5) + Math.floor((conc - 1) * 0.8);
}

export function normalizarFichaJugador() {
  const yo = state.yo;
  const baseAttr = atributosPorDefecto();
  const srcAttr = (yo.atributos && typeof yo.atributos === "object") ? yo.atributos : {};
  const normAttr = {};
  for (let i = 0; i < CLAVES_ATRIBUTOS.length; i++) {
    const k = CLAVES_ATRIBUTOS[i];
    normAttr[k] = clampearRangoStat(srcAttr[k] !== undefined ? srcAttr[k] : baseAttr[k]);
  }
  yo.atributos = normAttr;

  const baseRes = resistenciasPorDefecto();
  const srcRes = (yo.resistencias && typeof yo.resistencias === "object") ? yo.resistencias : {};
  const normRes = {};
  for (let j = 0; j < CLAVES_RESISTENCIAS.length; j++) {
    const rk = CLAVES_RESISTENCIAS[j];
    let vRes = parseInt(srcRes[rk] !== undefined ? srcRes[rk] : baseRes[rk], 10);
    if (isNaN(vRes)) vRes = 0;
    normRes[rk] = Math.max(0, Math.min(MAX_STAT, vRes));
  }
  yo.resistencias = normRes;

  const nv = parseInt(yo.nivel, 10);
  yo.nivel = isNaN(nv) ? 1 : Math.max(1, Math.min(NIVEL_MAX, nv));

  const xpVal = parseInt(yo.xp, 10);
  yo.xp = isNaN(xpVal) ? 0 : Math.max(0, xpVal);
  if (yo.nivel >= NIVEL_MAX) {
    yo.nivel = NIVEL_MAX;
    yo.xp = 0;
  }

  const pts = parseInt(yo.puntosStat, 10);
  yo.puntosStat = isNaN(pts) ? 0 : Math.max(0, pts);

  if (!yo.misiones || typeof yo.misiones !== "object") {
    yo.misiones = {
      activas: {},
      completadas: [],
      reclamadas: [],
      progreso: { killsBosque: 0, comprasMercado: 0, patrullaCruce: false }
    };
  } else {
    if (!yo.misiones.activas || typeof yo.misiones.activas !== "object") yo.misiones.activas = {};
    if (!Array.isArray(yo.misiones.completadas)) yo.misiones.completadas = [];
    if (!Array.isArray(yo.misiones.reclamadas)) yo.misiones.reclamadas = [];
    if (!yo.misiones.progreso || typeof yo.misiones.progreso !== "object") {
      yo.misiones.progreso = { killsBosque: 0, comprasMercado: 0, patrullaCruce: false };
    } else {
      yo.misiones.progreso.killsBosque = Math.max(0, parseInt(yo.misiones.progreso.killsBosque || 0, 10) || 0);
      yo.misiones.progreso.comprasMercado = Math.max(0, parseInt(yo.misiones.progreso.comprasMercado || 0, 10) || 0);
      yo.misiones.progreso.patrullaCruce = Boolean(yo.misiones.progreso.patrullaCruce);
    }
  }

  const eqBase = equipoPorDefecto();
  const srcEq = (yo.equipo && typeof yo.equipo === "object") ? yo.equipo : {};
  yo.equipo = Object.assign(eqBase, srcEq);

  const maxHp = calcularVidaMaxima();
  if (typeof yo.hp !== "number" || isNaN(yo.hp)) yo.hp = maxHp;
  if (yo.hp > maxHp) yo.hp = maxHp;
  if (!state.dungeons || typeof state.dungeons !== "object") {
    state.dungeons = { capaActiva: null, instancias: {} };
  } else {
    if (!state.dungeons.instancias || typeof state.dungeons.instancias !== "object") {
      state.dungeons.instancias = {};
    }
  }
  if (typeof sincronizarCriaturasEnEstado === "function") {
    try { sincronizarCriaturasEnEstado(); } catch (_) {}
  } else if (typeof window !== "undefined" && typeof window.sincronizarCriaturasEnEstado === "function") {
    try { window.sincronizarCriaturasEnEstado(); } catch (_) {}
  }
}

export function xpNecesariaParaNivel(nivelActual) {
  const nv = Math.max(1, Math.min(NIVEL_MAX, parseInt(nivelActual || 1, 10) || 1));
  return Math.floor(100 * Math.pow(1.08, nv - 1));
}

export function calcularXpEnemigo(zId) {
  const pId = typeof normalizarIdPieza === "function" ? normalizarIdPieza(zId) : String(zId || "");
  const nv = Math.max(1, Math.min(NIVEL_MAX, state.yo.nivel || 1));
  const esSubsuelo = pId === "subsuelo" || pId.startsWith("subsuelo_") || pId.includes("dungeon");
  const baseZona = esSubsuelo ? 65 : (pId === "dunas" ? 45 : 30);
  const escalaNivel = Math.floor(nv * 8);
  const bonusSab = Math.floor(((state.yo.atributos && state.yo.atributos.sabiduria) || 1) * 0.25);
  return baseZona + escalaNivel + bonusSab;
}

export function ganarXpYSubirNiveles(xpGanada) {
  normalizarFichaJugador();
  const yo = state.yo;
  if (yo.nivel >= NIVEL_MAX) {
    yo.nivel = NIVEL_MAX;
    yo.xp = 0;
    return { subioNiveles: 0, puntosOtorgados: 0 };
  }
  yo.xp += Math.max(0, parseInt(xpGanada || 0, 10) || 0);
  let subioNiveles = 0;
  let puntosOtorgados = 0;
  while (yo.nivel < NIVEL_MAX) {
    const req = xpNecesariaParaNivel(yo.nivel);
    if (yo.xp >= req) {
      yo.xp -= req;
      yo.nivel += 1;
      subioNiveles += 1;
      yo.puntosStat += PUNTOS_POR_NIVEL;
      puntosOtorgados += PUNTOS_POR_NIVEL;
    } else {
      break;
    }
  }
  if (yo.nivel >= NIVEL_MAX) {
    yo.nivel = NIVEL_MAX;
    yo.xp = 0;
  }
  return { subioNiveles, puntosOtorgados };
}

export function obtenerOtrosEnZona(zId) {
  const pId = typeof normalizarIdPieza === "function" ? normalizarIdPieza(zId) : String(zId || "");
  const lista = [];
  Object.keys(state.otrosJugadoresOnline).forEach((k) => {
    const j = state.otrosJugadoresOnline[k];
    if (!j) return;
    const jZona = typeof normalizarIdPieza === "function" ? normalizarIdPieza(j.zona) : String(j.zona || "");
    if (j.zona === zId || (pId && jZona === pId)) lista.push(j);
  });
  return lista;
}

export function estaEnemigoDescubierto(enemyId) {
  if (!enemyId) return false;
  const lista = Array.isArray(state.yo.enemigosDescubiertos) ? state.yo.enemigosDescubiertos : [];
  return lista.indexOf(enemyId) !== -1;
}

export function marcarEnemigoDescubierto(enemyId) {
  if (!enemyId) return;
  if (!Array.isArray(state.yo.enemigosDescubiertos)) state.yo.enemigosDescubiertos = [];
  if (state.yo.enemigosDescubiertos.indexOf(enemyId) === -1) {
    state.yo.enemigosDescubiertos.push(enemyId);
  }
}

function resolverListaEnemigosDirecta(zId) {
  const mapa = state.ENEMIGOS_POR_ZONA || {};
  const lista = mapa[zId];
  if (Array.isArray(lista) && lista.length > 0) return lista;
  if (lista && typeof lista === "object" && !Array.isArray(lista)) return [lista];
  return null;
}

export function obtenerEnemigosZona(zId, visitados = new Set()) {
  const rawStr = String(zId || "").trim();
  const idStr = typeof normalizarIdPieza === "function" ? normalizarIdPieza(rawStr) : rawStr.toLowerCase();
  if (!idStr || visitados.has(idStr)) return [];
  visitados.add(idStr);

  const zObj = (ZONAS && (ZONAS[idStr] || ZONAS[rawStr])) || null;
  const regionBase = String(
    (zObj && (zObj.zonaBase || zObj.region || zObj.heredaEnemigosDe || zObj.padre)) ||
    (idStr.startsWith("region:") ? idStr.slice("region:".length) : (idStr.includes("bosque") ? "bosque" : idStr))
  ).trim().toLowerCase();

  const directa = resolverListaEnemigosDirecta(idStr) || (rawStr !== idStr ? resolverListaEnemigosDirecta(rawStr) : null);
  const regionPool = (!idStr.startsWith("region:") && regionBase)
    ? (resolverListaEnemigosDirecta("region:" + regionBase) || resolverListaEnemigosDirecta(regionBase))
    : null;

  const combinado = [];
  const vistosIds = new Set();
  const addItems = (arr) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((en) => {
      if (!en) return;
      const key = String(en.id || en.nombre || combinado.length);
      if (vistosIds.has(key)) return;
      vistosIds.add(key);
      combinado.push(en);
    });
  };

  addItems(directa);
  addItems(regionPool);

  if (combinado.length > 0) return combinado;

  const esDunas = idStr === "dunas" || regionBase === "dunas" || (zObj && zObj.region === "dunas");
  return [{
    id: "acechador_generico",
    nombre: "Acechador de la Zona",
    elemento: esDunas ? "fuego" : "viento",
    hpBase: 36,
    ataqueBase: 14,
    xpBase: 32,
    oroBase: 10,
    probBase: 0.55
  }];
}
