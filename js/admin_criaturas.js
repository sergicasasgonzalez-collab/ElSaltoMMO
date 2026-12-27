import { ENEMIGOS_POR_ZONA_BASE, DROPS_ABSORBIBLES_BASE, ZONAS } from "./data.js";
import { state } from "./state.js";
import { guardarEnemigosMundoDb, guardarPartida } from "./db.js";
import { obtenerCatalogoEfectivo, anadirEntradaMochilaApilable, puedeAnadirPeso } from "./admin_catalogo.js";

const STORAGE_KEY_CRIATURAS = "elsaltommo_criaturas_admin_v1";

export function normalizarEntradaDrop(raw = {}) {
  const item = String(raw.item || raw.nombre || "").trim();
  const chanceRaw = Number(raw.chance ?? raw.prob ?? (raw.probBase != null ? raw.probBase * 100 : 50));
  const chance = Number.isFinite(chanceRaw) ? Math.max(0, Math.min(100, chanceRaw)) : 50;
  const min = Math.max(1, parseInt(raw.min ?? 1, 10) || 1);
  const max = Math.max(min, parseInt(raw.max ?? min, 10) || min);
  const garantizado = Boolean(raw.garantizado);
  return { item, chance, min, max, garantizado };
}

export function normalizarCriatura(raw = {}, zonaPorDefecto = "bosque") {
  const zona = String(raw.zona || zonaPorDefecto || "bosque").trim().toLowerCase();
  const id = String(raw.id || raw.nombre || ("criatura_" + Date.now())).trim();
  const nombre = String(raw.nombre || id).trim();

  let drops = [];
  if (Array.isArray(raw.drops) && raw.drops.length > 0) {
    drops = raw.drops
      .map((d) => (typeof d === "string" ? normalizarEntradaDrop({ item: d, chance: 50 }) : normalizarEntradaDrop(d)))
      .filter((d) => d.item);
  } else if (Array.isArray(raw.dropsPosibles) && raw.dropsPosibles.length > 0) {
    const basePct = Math.max(5, Math.min(100, Math.round((Number(raw.probBase ?? 0.55) || 0.55) * 100)));
    drops = raw.dropsPosibles.map((nom, idx) =>
      normalizarEntradaDrop({
        item: nom,
        chance: idx === 0 ? basePct : Math.max(5, Math.round(basePct * 0.35)),
        min: 1,
        max: 1,
        garantizado: false
      })
    );
  } else if (raw.dropGarantizadoOProb) {
    const basePct = Math.max(5, Math.min(100, Math.round((Number(raw.probBase ?? 0.55) || 0.55) * 100)));
    drops = [normalizarEntradaDrop({ item: raw.dropGarantizadoOProb, chance: basePct, min: 1, max: 1 })];
  }

  const dropsPosibles = drops.map((d) => d.item);
  const dropPrincipal = drops.length > 0 ? drops[0].item : (raw.dropGarantizadoOProb || "");
  const probBase = drops.length > 0 ? Math.max(0, Math.min(1, drops[0].chance / 100)) : (Number(raw.probBase ?? 0.55) || 0.55);

  return {
    ...raw,
    id,
    zona,
    nombre,
    elemento: String(raw.elemento || (zona === "dunas" ? "electrico" : "fuego")).trim().toLowerCase(),
    rangoNivel: String(raw.rangoNivel || "Editado por Admin").trim(),
    hpBase: Math.max(1, parseInt(raw.hpBase ?? 20, 10) || 20),
    ataqueBase: Math.max(1, parseInt(raw.ataqueBase ?? 8, 10) || 8),
    xpBase: Math.max(0, parseInt(raw.xpBase ?? 20, 10) || 20),
    oroBase: Math.max(0, parseInt(raw.oroBase ?? 8, 10) || 8),
    probBase,
    drops,
    dropsPosibles,
    dropGarantizadoOProb: dropPrincipal
  };
}

export function asegurarCriaturasAdminState() {
  if (!state.CRIATURAS_CUSTOM || typeof state.CRIATURAS_CUSTOM !== "object") {
    state.CRIATURAS_CUSTOM = {};
  }
  if (!state.CRIATURAS_DELETED || typeof state.CRIATURAS_DELETED !== "object") {
    state.CRIATURAS_DELETED = {};
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY_CRIATURAS);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.items === "object" && Object.keys(state.CRIATURAS_CUSTOM).length === 0) {
        state.CRIATURAS_CUSTOM = parsed.items;
      }
      if (parsed && typeof parsed.deleted === "object") {
        state.CRIATURAS_DELETED = { ...parsed.deleted, ...state.CRIATURAS_DELETED };
      }
    }
  } catch (_) {}
}

export function persistirCriaturasAdmin() {
  asegurarCriaturasAdminState();
  try {
    localStorage.setItem(
      STORAGE_KEY_CRIATURAS,
      JSON.stringify({
        items: state.CRIATURAS_CUSTOM,
        deleted: state.CRIATURAS_DELETED,
        updatedAt: Date.now()
      })
    );
  } catch (_) {}
}

export function obtenerCriaturasEfectivasPorZona(zonaId = null) {
  asegurarCriaturasAdminState();
  const zonasTarget = zonaId ? [String(zonaId).toLowerCase()] : Object.keys(ZONAS || { bosque: {}, dunas: {} });
  const resultado = {};

  zonasTarget.forEach((zId) => {
    const mapaZona = new Map();
    const baseLista = Array.isArray(ENEMIGOS_POR_ZONA_BASE[zId]) ? ENEMIGOS_POR_ZONA_BASE[zId] : [];
    baseLista.forEach((raw) => {
      if (!raw || !raw.id || state.CRIATURAS_DELETED[raw.id]) return;
      mapaZona.set(raw.id, normalizarCriatura(raw, zId));
    });

    const stateLista = Array.isArray(state.ENEMIGOS_POR_ZONA && state.ENEMIGOS_POR_ZONA[zId])
      ? state.ENEMIGOS_POR_ZONA[zId]
      : [];
    stateLista.forEach((raw) => {
      if (!raw || !raw.id || state.CRIATURAS_DELETED[raw.id]) return;
      mapaZona.set(raw.id, normalizarCriatura(raw, zId));
    });

    Object.keys(state.CRIATURAS_CUSTOM || {}).forEach((idKey) => {
      const cust = state.CRIATURAS_CUSTOM[idKey];
      if (!cust || state.CRIATURAS_DELETED[idKey]) return;
      const zCust = String(cust.zona || "bosque").toLowerCase();
      if (zCust !== zId) return;
      const prev = mapaZona.get(idKey) || {};
      mapaZona.set(idKey, normalizarCriatura({ ...prev, ...cust, id: idKey, zona: zId }, zId));
    });

    resultado[zId] = Array.from(mapaZona.values());
  });

  if (zonaId) return resultado[String(zonaId).toLowerCase()] || [];
  return resultado;
}

export function sincronizarCriaturasEnEstado() {
  const porZona = obtenerCriaturasEfectivasPorZona();
  if (!state.ENEMIGOS_POR_ZONA || typeof state.ENEMIGOS_POR_ZONA !== "object") {
    state.ENEMIGOS_POR_ZONA = {};
  }
  Object.keys(porZona).forEach((zId) => {
    state.ENEMIGOS_POR_ZONA[zId] = porZona[zId];
  });
  if (!state.DROPS_ABSORBIBLES || typeof state.DROPS_ABSORBIBLES !== "object") {
    state.DROPS_ABSORBIBLES = { ...(DROPS_ABSORBIBLES_BASE || {}) };
  }
  return state.ENEMIGOS_POR_ZONA;
}

/**
 * Tirada independiente por fila de drop:
 * - Si `garantizado` es true, siempre entra.
 * - Si no, tira `Math.random() * 100 < chanceEf`.
 * - `bonosSuerte` aporta un ligero empujón proporcional (capado para no romper el % base).
 */
export function resolverDropsCriatura(criatura, opts = {}) {
  const norm = normalizarCriatura(criatura || {});
  const suerte = Math.max(1, Number(opts.suerte ?? 1) || 1);
  const bonusChance = Math.min(15, Math.max(0, (suerte - 1) * 0.08));
  const catalogo = obtenerCatalogoEfectivo();

  const entregados = [];
  const omitidosPorPeso = [];

  (norm.drops || []).forEach((fila) => {
    if (!fila || !fila.item) return;
    const chanceEf = fila.garantizado ? 100 : Math.min(100, fila.chance + bonusChance);
    const salio = fila.garantizado || (Math.random() * 100 < chanceEf);
    if (!salio) return;

    const cant = fila.min === fila.max
      ? fila.min
      : (fila.min + Math.floor(Math.random() * (fila.max - fila.min + 1)));

    const meta = catalogo[fila.item] || {};
    if (opts.jugador && opts.aplicarMochila !== false) {
      const chk = puedeAnadirPeso(fila.item, cant, opts.jugador);
      if (!chk.ok) {
        omitidosPorPeso.push({ item: fila.item, cantidad: cant, motivo: "sin_espacio_peso" });
        return;
      }
      anadirEntradaMochilaApilable(opts.jugador, fila.item, cant, {
        peso: meta.peso,
        tipo: meta.tipo
      });
    }

    entregados.push({
      item: fila.item,
      cantidad: cant,
      garantizado: Boolean(fila.garantizado),
      chance: fila.chance
    });
  });

  return { entregados, omitidosPorPeso };
}

export function guardarCriaturaAdmin(payload = {}) {
  asegurarCriaturasAdminState();
  const zona = String(payload.zona || "bosque").trim().toLowerCase();
  const nombre = String(payload.nombre || "").trim();
  if (!nombre) return { ok: false, error: "Debes indicar un nombre para la criatura." };

  const id = String(payload.id || "").trim() ||
    (nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now());

  const criaturaNorm = normalizarCriatura({ ...payload, id, zona, nombre }, zona);
  delete state.CRIATURAS_DELETED[id];
  state.CRIATURAS_CUSTOM[id] = criaturaNorm;

  if (!Array.isArray(state.ENEMIGOS_POR_ZONA[zona])) {
    state.ENEMIGOS_POR_ZONA[zona] = [];
  }
  const idx = state.ENEMIGOS_POR_ZONA[zona].findIndex((c) => c && c.id === id);
  if (idx >= 0) {
    state.ENEMIGOS_POR_ZONA[zona][idx] = { ...state.ENEMIGOS_POR_ZONA[zona][idx], ...criaturaNorm };
  } else {
    state.ENEMIGOS_POR_ZONA[zona].push(criaturaNorm);
  }

  const resBonus = Math.max(0, parseInt(payload.resistenciaBonus ?? 0, 10) || 0);
  if (resBonus > 0 && criaturaNorm.drops.length > 0) {
    const dropClave = criaturaNorm.drops[0].item;
    state.DROPS_ABSORBIBLES[dropClave] = {
      elemento: criaturaNorm.elemento,
      resistenciaBonus: resBonus,
      accionTxt: "Absorber / Infundir " + dropClave,
      desc: "Drop de " + criaturaNorm.nombre + " · Al absorber: +" + resBonus + " Res. " + criaturaNorm.elemento
    };
  }

  persistirCriaturasAdmin();
  if (typeof guardarEnemigosMundoDb === "function") guardarEnemigosMundoDb();
  if (typeof guardarPartida === "function") guardarPartida();
  return { ok: true, criatura: criaturaNorm };
}

export function eliminarCriaturaAdmin(zona, id) {
  asegurarCriaturasAdminState();
  const zId = String(zona || "bosque").trim().toLowerCase();
  const cId = String(id || "").trim();
  if (!cId) return false;

  state.CRIATURAS_DELETED[cId] = true;
  if (state.CRIATURAS_CUSTOM && Object.prototype.hasOwnProperty.call(state.CRIATURAS_CUSTOM, cId)) {
    delete state.CRIATURAS_CUSTOM[cId];
  }
  if (Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) {
    state.ENEMIGOS_POR_ZONA[zId] = state.ENEMIGOS_POR_ZONA[zId].filter((c) => c && c.id !== cId);
  }

  persistirCriaturasAdmin();
  if (typeof guardarEnemigosMundoDb === "function") guardarEnemigosMundoDb();
  if (typeof guardarPartida === "function") guardarPartida();
  return true;
}

if (typeof window !== "undefined") {
  window.normalizarCriatura = normalizarCriatura;
  window.obtenerCriaturasEfectivasPorZona = obtenerCriaturasEfectivasPorZona;
  window.sincronizarCriaturasEnEstado = sincronizarCriaturasEnEstado;
  window.resolverDropsCriatura = resolverDropsCriatura;
  window.guardarCriaturaAdmin = guardarCriaturaAdmin;
  window.eliminarCriaturaAdmin = eliminarCriaturaAdmin;
}
