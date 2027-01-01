import { CATALOGO_OBJETOS, SLOTS_EQUIPO, TIENDA_STOCK, ZONAS } from "./data.js";
import { state, normalizarFichaJugador } from "./state.js";
import { guardarPartida } from "./db.js";

const STORAGE_KEY = "elsaltommo_catalogo_admin_v1";

export const TIPOS_ITEM = [
  { id: "equipo", nombre: "Equipo (10 slots)", equipable: true },
  { id: "comerciable", nombre: "Comerciable", equipable: false },
  { id: "consumible", nombre: "Consumible", equipable: false },
  { id: "trofeo", nombre: "Trofeo / Decorativo", equipable: false }
];

export function normalizarTipoItem(tipoRaw, slotRaw = "") {
  const t = String(tipoRaw || "").trim().toLowerCase();
  if (["equipo", "equipable", "armadura", "arma"].includes(t)) return "equipo";
  if (["comerciable", "comercio", "mercancia", "mercancía"].includes(t)) return "comerciable";
  if (["consumible", "pocion", "poción", "uso"].includes(t)) return "consumible";
  if (["trofeo", "decorativo", "decoracion", "decoración", "misc"].includes(t)) return "trofeo";

  const s = String(slotRaw || "").trim().toLowerCase();
  if (s === "consumible") return "consumible";
  if (s === "comercio") return "comerciable";
  if (s === "trofeo" || s === "misc" || s === "ninguno") return "trofeo";
  return "equipo";
}


function normalizarZonas(zonas) {
  if (Array.isArray(zonas)) {
    return zonas.map((z) => String(z || "").trim().toLowerCase()).filter(Boolean);
  }
  if (typeof zonas === "string") {
    const parts = zonas.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    return parts.length ? parts : ["todas"];
  }
  return ["todas"];
}

export function normalizarEntradaCatalogo(nombre, raw = {}) {
  const peso = Math.max(0, Number(raw.peso ?? raw.weight ?? 1) || 0);
  const precioCompra = Math.max(0, Number(raw.precioCompra ?? raw.precio ?? 5) || 0);
  const precioVenta = Math.max(0, Number(raw.precioVenta ?? Math.max(1, Math.floor(precioCompra * 0.5)) ?? 3) || 0);
  const zonas = normalizarZonas(raw.zonas || raw.zona || ["todas"]);
  const tipo = normalizarTipoItem(raw.tipo, raw.slot);
  const slot = tipo === "equipo" ? (raw.slot || "cinturon") : "ninguno";
  const atributos = Object.assign(
    { fuerza: 0, agilidad: 0, sabiduria: 0, concentracion: 0, suerte: 0 },
    raw.atributos || {}
  );
  const resistencias = Object.assign(
    { fuego: 0, frio: 0, viento: 0, agua: 0, luz: 0, electrico: 0 },
    raw.resistencias || {}
  );
  return {
    nombre: String(nombre || "").trim(),
    tipo,
    slot,
    peso,
    precioCompra,
    precioVenta,
    zonas,
    desc: String(raw.desc || "").trim(),
    atributos,
    resistencias,
    enMercado: raw.enMercado !== false,
    esCustom: Boolean(raw.esCustom)
  };
}

export function asegurarCatalogoAdminState() {
  if (!state.CATALOGO_CUSTOM || typeof state.CATALOGO_CUSTOM !== "object") {
    state.CATALOGO_CUSTOM = {};
  }
  if (!state.STOCK_POR_ZONA || typeof state.STOCK_POR_ZONA !== "object") {
    state.STOCK_POR_ZONA = {};
  }
  if (!state.CATALOGO_DELETED || typeof state.CATALOGO_DELETED !== "object") {
    state.CATALOGO_DELETED = {};
  }
  if (!state.CATALOGO_RENAMED || typeof state.CATALOGO_RENAMED !== "object") {
    state.CATALOGO_RENAMED = {};
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.items === "object" && Object.keys(state.CATALOGO_CUSTOM).length === 0) {
        state.CATALOGO_CUSTOM = parsed.items;
      }
      if (parsed && typeof parsed.stockPorZona === "object" && Object.keys(state.STOCK_POR_ZONA).length === 0) {
        state.STOCK_POR_ZONA = parsed.stockPorZona;
      }
      if (parsed && typeof parsed.deletedItems === "object") {
        state.CATALOGO_DELETED = { ...parsed.deletedItems, ...state.CATALOGO_DELETED };
      }
      if (parsed && typeof parsed.renamedItems === "object") {
        state.CATALOGO_RENAMED = { ...parsed.renamedItems, ...state.CATALOGO_RENAMED };
      }
    }
    // Migración única de claves antiguas de ui.js si existieran
    const legacyOv = localStorage.getItem("elsaltommo_item_overrides_v1");
    const legacyCu = localStorage.getItem("elsaltommo_item_custom_v1");
    if (legacyCu) {
      const cuMap = JSON.parse(legacyCu);
      if (cuMap && typeof cuMap === "object") {
        Object.keys(cuMap).forEach((k) => {
          if (!state.CATALOGO_CUSTOM[k]) {
            state.CATALOGO_CUSTOM[k] = normalizarEntradaCatalogo(k, { ...cuMap[k], esCustom: true });
          }
        });
      }
    }
    if (legacyOv) {
      const ovMap = JSON.parse(legacyOv);
      if (ovMap && typeof ovMap === "object") {
        Object.keys(ovMap).forEach((k) => {
          const base = (CATALOGO_OBJETOS && CATALOGO_OBJETOS[k]) || {};
          state.CATALOGO_CUSTOM[k] = normalizarEntradaCatalogo(k, {
            ...base,
            ...(state.CATALOGO_CUSTOM[k] || {}),
            ...ovMap[k],
            esCustom: !(CATALOGO_OBJETOS && Object.prototype.hasOwnProperty.call(CATALOGO_OBJETOS, k))
          });
        });
      }
    }
  } catch (_) {}
}

export function persistirCatalogoAdmin() {
  asegurarCatalogoAdminState();
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items: state.CATALOGO_CUSTOM,
        stockPorZona: state.STOCK_POR_ZONA,
        deletedItems: state.CATALOGO_DELETED,
        renamedItems: state.CATALOGO_RENAMED,
        updatedAt: Date.now()
      })
    );
    localStorage.removeItem("elsaltommo_item_overrides_v1");
    localStorage.removeItem("elsaltommo_item_custom_v1");
  } catch (_) {}
}

const DB_CATALOGO_PATH = "catalogoAdmin";
const DB_OVERRIDES_PATH = "catalogoItemOverrides";

async function fetchCatalogoAuth(url, options) {
  let token = "";
  try {
    const fn =
      (typeof window !== "undefined" && typeof window.obtenerTokenAnonimoFirebase === "function" && window.obtenerTokenAnonimoFirebase) ||
      (typeof state !== "undefined" && state && typeof state.obtenerTokenAnonimoFirebase === "function" && state.obtenerTokenAnonimoFirebase) ||
      null;
    if (fn) {
      token = String((await fn()) || "").trim();
    } else if (typeof state !== "undefined" && state && typeof state.firebaseIdToken === "string") {
      token = state.firebaseIdToken.trim();
    } else if (typeof window !== "undefined" && typeof window.__FIREBASE_ID_TOKEN__ === "string") {
      token = window.__FIREBASE_ID_TOKEN__.trim();
    }
  } catch (_) {}
  const sep = url.includes("?") ? "&" : "?";
  const urlFinal = token ? `${url}${sep}auth=${encodeURIComponent(token)}` : url;
  return fetch(urlFinal, options);
}

function resolverUrlDbCatalogo(subPath) {
  const base =
    (typeof state !== "undefined" && state && (state.dbUrlActiva || state.FIREBASE_DB_URL || state.dbUrl)) ||
    (typeof window !== "undefined" && (window.FIREBASE_DB_URL || window.DB_URL || window.RTDB_URL)) ||
    "";
  if (!base) return "";
  const cleanBase = String(base).replace(/\/+$/, "");
  const cleanSub = String(subPath || "").replace(/^\/+/, "");
  return `${cleanBase}/${cleanSub}.json`;
}

export async function sincronizarCatalogoConDb(accion = "push", datos = null) {
  const url = resolverUrlDbCatalogo(DB_CATALOGO_PATH);
  if (!url || typeof fetch !== "function") return { ok: false, motivo: "sin_db_url" };

  try {
    if (accion === "pull") {
      const res = await fetchCatalogoAuth(url);
      if (!res.ok) return { ok: false, status: res.status };
      const data = await res.json();
      if (data && typeof data === "object") {
        asegurarCatalogoAdminState();
        if (data.deletedItems && typeof data.deletedItems === "object") {
          state.CATALOGO_DELETED = { ...state.CATALOGO_DELETED, ...data.deletedItems };
          Object.keys(data.deletedItems).forEach((k) => {
            if (data.deletedItems[k] && state.CATALOGO_CUSTOM) {
              delete state.CATALOGO_CUSTOM[k];
            }
          });
        }
        if (data.renamedItems && typeof data.renamedItems === "object") {
          state.CATALOGO_RENAMED = { ...state.CATALOGO_RENAMED, ...data.renamedItems };
          Object.keys(data.renamedItems).forEach((oldName) => {
            if (state.CATALOGO_CUSTOM && Object.prototype.hasOwnProperty.call(state.CATALOGO_CUSTOM, oldName)) {
              delete state.CATALOGO_CUSTOM[oldName];
            }
          });
        }
        if (data.items && typeof data.items === "object") {
          const mergedItems = { ...state.CATALOGO_CUSTOM };
          Object.keys(data.items).forEach((nombre) => {
            if (state.CATALOGO_DELETED && state.CATALOGO_DELETED[nombre]) return;
            const rem = data.items[nombre];
            const loc = mergedItems[nombre];
            const remTs = Number((rem && rem.updatedAt) || data.updatedAt || 0);
            const locTs = Number((loc && loc.updatedAt) || 0);
            if (!loc || remTs >= locTs) {
              mergedItems[nombre] = normalizarEntradaCatalogo(nombre, { ...(loc || {}), ...(rem || {}) });
            }
          });
          state.CATALOGO_CUSTOM = mergedItems;
          if (typeof CATALOGO_OBJETOS === "object" && CATALOGO_OBJETOS) {
            Object.keys(mergedItems).forEach((nombre) => {
              CATALOGO_OBJETOS[nombre] = mergedItems[nombre];
            });
          }
        }
        if (data.stockPorZona && typeof data.stockPorZona === "object") {
          state.STOCK_POR_ZONA = { ...state.STOCK_POR_ZONA, ...data.stockPorZona };
        }
        persistirCatalogoAdmin();
      }
      return { ok: true };
    }

    const nowTs = Date.now();
    const itemsConTs = {};
    Object.keys(state.CATALOGO_CUSTOM || {}).forEach((k) => {
      const it = state.CATALOGO_CUSTOM[k];
      if (!it || typeof it !== "object") return;
      itemsConTs[k] = { ...it, updatedAt: Number(it.updatedAt || nowTs) };
    });
    const payload = datos || {
      items: itemsConTs,
      stockPorZona: state.STOCK_POR_ZONA || {},
      deletedItems: state.CATALOGO_DELETED || {},
      renamedItems: state.CATALOGO_RENAMED || {},
      updatedAt: nowTs
    };
    const res = await fetchCatalogoAuth(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

export async function guardarOverrideItemDb(nombre, overrideData) {
  const cleanName = encodeURIComponent(String(nombre || "").trim());
  if (!cleanName) return { ok: false };
  const url = resolverUrlDbCatalogo(`${DB_OVERRIDES_PATH}/${cleanName}`);
  if (!url || typeof fetch !== "function") return { ok: false, motivo: "sin_db_url" };
  try {
    const res = await fetchCatalogoAuth(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(overrideData || {}), updatedAt: Date.now() })
    });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  }
}

export function obtenerCatalogoEfectivo() {
  asegurarCatalogoAdminState();
  const out = {};
  const deleted = state.CATALOGO_DELETED || {};
  const renamed = state.CATALOGO_RENAMED || {};

  Object.keys(CATALOGO_OBJETOS || {}).forEach((nombre) => {
    if (deleted[nombre] || renamed[nombre]) return;
    out[nombre] = normalizarEntradaCatalogo(nombre, { ...CATALOGO_OBJETOS[nombre], esCustom: false });
  });
  Object.keys(state.CATALOGO_CUSTOM || {}).forEach((nombre) => {
    if (deleted[nombre]) return;
    const base = out[nombre] || (CATALOGO_OBJETOS && CATALOGO_OBJETOS[nombre]) || {};
    const esBase = Boolean(CATALOGO_OBJETOS && Object.prototype.hasOwnProperty.call(CATALOGO_OBJETOS, nombre));
    out[nombre] = normalizarEntradaCatalogo(nombre, {
      ...base,
      ...state.CATALOGO_CUSTOM[nombre],
      esCustom: state.CATALOGO_CUSTOM[nombre]?.esCustom ?? !esBase
    });
  });
  return out;
}

export function obtenerStockMercadoZona(zId = "villa") {
  asegurarCatalogoAdminState();
  const zonaKey = String(zId || "villa").toLowerCase();
  const catalogo = obtenerCatalogoEfectivo();
  const lista = [];

  // Stock base compatible con TIENDA_STOCK
  (TIENDA_STOCK || []).forEach((entry) => {
    const meta = catalogo[entry.nombre] || normalizarEntradaCatalogo(entry.nombre, entry);
    const zonasPermitidas = meta.zonas || ["todas"];
    const valeZona = zonasPermitidas.includes("todas") || zonasPermitidas.includes(zonaKey);
    if (valeZona && meta.enMercado !== false) {
      lista.push({
        nombre: entry.nombre,
        precio: Number(entry.precio ?? meta.precioCompra ?? 5),
        peso: meta.peso,
        zonas: zonasPermitidas
      });
    }
  });

  // Items añadidos/editados por Admin para mercado
  Object.keys(state.CATALOGO_CUSTOM || {}).forEach((nombre) => {
    const meta = catalogo[nombre];
    if (!meta || meta.enMercado === false) return;
    const zonasPermitidas = meta.zonas || ["todas"];
    const valeZona = zonasPermitidas.includes("todas") || zonasPermitidas.includes(zonaKey);
    if (!valeZona) return;
    const idxExistente = lista.findIndex((x) => x.nombre === nombre);
    const itemObj = {
      nombre,
      precio: meta.precioCompra,
      peso: meta.peso,
      zonas: zonasPermitidas
    };
    if (idxExistente >= 0) lista[idxExistente] = itemObj;
    else lista.push(itemObj);
  });

  // Stock explícito por zona si el Admin lo configuró
  const extraZona = state.STOCK_POR_ZONA[zonaKey];
  if (Array.isArray(extraZona)) {
    extraZona.forEach((entry) => {
      if (!entry || !entry.nombre) return;
      const meta = catalogo[entry.nombre] || normalizarEntradaCatalogo(entry.nombre, entry);
      const itemObj = {
        nombre: entry.nombre,
        precio: Number(entry.precio ?? meta.precioCompra ?? 5),
        peso: meta.peso,
        zonas: [zonaKey]
      };
      const idx = lista.findIndex((x) => x.nombre === entry.nombre);
      if (idx >= 0) lista[idx] = itemObj;
      else lista.push(itemObj);
    });
  }

  return lista;
}

export function esSlotEquipable(slotOrTipo) {
  const s = String(slotOrTipo || "").trim().toLowerCase();
  if (!s) return false;
  if (["misc", "consumible", "comercio", "comerciable", "trofeo", "decorativo", "ninguno", "mision", "quest"].includes(s)) {
    return false;
  }
  return ["casco", "collar", "hombreras", "pecho", "mano_derecha", "mano_izquierda", "cinturon", "pantalones", "rodilleras", "botas", "equipo", "equipable"].includes(s);
}

export function calcularPesoMaxMochila(jugador = state.yo) {
  normalizarFichaJugador();
  const yo = jugador || state.yo;
  const fue = Number((yo.atributos && yo.atributos.fuerza) || 1);
  return 25 + Math.max(0, (fue - 1) * 2.5);
}


const MATERIALES_APILABLES_DEFECTO = new Set([
  "madera", "hierro", "piedra", "planta", "plantas", "mineral", "fibra", "resina", "carbon", "carbón", "cobre", "barro", "arcilla"
]);

export function nombreEntradaMochila(entry) {
  if (!entry) return "";
  if (typeof entry === "string") return entry;
  return String(entry.nombre || entry.id || "").trim();
}

export function cantidadEntradaMochila(entry) {
  if (!entry) return 0;
  if (typeof entry === "string") return 1;
  const n = Number(entry.cantidad ?? 1);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function esEntradaStackable(entry, meta = null) {
  if (entry && typeof entry === "object" && entry.stackable === true) return true;
  if (meta && meta.stackable === true) return true;
  const nombre = nombreEntradaMochila(entry).toLowerCase();
  const tipo = String((entry && entry.tipo) || (meta && meta.tipo) || "").toLowerCase();
  if (["material", "recurso", "recolectable", "stack"].includes(tipo)) return true;
  return MATERIALES_APILABLES_DEFECTO.has(nombre);
}

export function anadirEntradaMochilaApilable(jugador, nombre, cantidad = 1, opts = {}) {
  const yo = jugador || state.yo;
  if (!yo) return false;
  if (!Array.isArray(yo.mochila)) yo.mochila = [];
  const nom = String(nombre || "").trim();
  const cant = Math.max(1, Number(cantidad || 1));
  if (!nom) return false;

  const catalogo = obtenerCatalogoEfectivo();
  const meta = catalogo[nom] || {};
  const pesoUnit = Number(opts.peso ?? meta.peso ?? 1) || 1;
  const stackable = opts.stackable === true || esEntradaStackable({ nombre: nom, tipo: opts.tipo || meta.tipo }, meta);

  if (!stackable) {
    for (let i = 0; i < cant; i++) yo.mochila.push(nom);
    return true;
  }

  const key = nom.toLowerCase();
  let idxExistente = -1;
  for (let i = 0; i < yo.mochila.length; i++) {
    const it = yo.mochila[i];
    if (nombreEntradaMochila(it).toLowerCase() === key && esEntradaStackable(it, meta)) {
      idxExistente = i;
      break;
    }
  }

  if (idxExistente >= 0) {
    const prev = yo.mochila[idxExistente];
    const prevCant = cantidadEntradaMochila(prev);
    yo.mochila[idxExistente] = {
      id: (prev && prev.id) || key,
      nombre: nom,
      tipo: (prev && prev.tipo) || opts.tipo || meta.tipo || "material",
      stackable: true,
      cantidad: prevCant + cant,
      pesoUnit: (prev && prev.pesoUnit) ?? pesoUnit
    };
  } else {
    yo.mochila.push({
      id: key,
      nombre: nom,
      tipo: opts.tipo || meta.tipo || "material",
      stackable: true,
      cantidad: cant,
      pesoUnit
    });
  }
  return true;
}

export function calcularPesoActualMochila(jugador = state.yo) {
  const yo = jugador || state.yo;
  const catalogo = obtenerCatalogoEfectivo();
  let total = 0;

  (yo.mochila || []).forEach((entry) => {
    const nombre = nombreEntradaMochila(entry);
    const cant = cantidadEntradaMochila(entry);
    const meta = catalogo[nombre];
    const pesoUnit = (entry && typeof entry === "object" && typeof entry.pesoUnit === "number")
      ? entry.pesoUnit
      : (meta ? Number(meta.peso || 0) : 1);
    total += pesoUnit * cant;
  });

  const eq = (yo.equipo && typeof yo.equipo === "object") ? yo.equipo : {};
  Object.keys(eq).forEach((slot) => {
    const entry = eq[slot];
    if (!entry) return;
    const nombre = nombreEntradaMochila(entry);
    const meta = catalogo[nombre];
    total += meta ? Number(meta.peso || 0) : 1.5;
  });

  return Math.round(total * 100) / 100;
}

export function puedeAnadirPeso(nombreObj, cantidad = 1, jugador = state.yo) {
  const nombre = nombreEntradaMochila(nombreObj);
  const catalogo = obtenerCatalogoEfectivo();
  const meta = catalogo[nombre] || { peso: 1 };
  const actual = calcularPesoActualMochila(jugador);
  const max = calcularPesoMaxMochila(jugador);
  const extra = Math.max(0, Number(meta.peso || 0)) * Math.max(1, Number(cantidad || 1));
  return {
    ok: actual + extra <= max,
    actual,
    max,
    extra,
    futuro: Math.round((actual + extra) * 100) / 100
  };
}

export function guardarItemCatalogoAdmin(payload) {
  asegurarCatalogoAdminState();
  const nombre = String((payload && payload.nombre) || "").trim();
  if (!nombre) return { ok: false, error: "Debes indicar un nombre de objeto." };

  const esBase = Boolean(CATALOGO_OBJETOS && Object.prototype.hasOwnProperty.call(CATALOGO_OBJETOS, nombre));
  const basePrev = esBase ? CATALOGO_OBJETOS[nombre] : {};
  const customPrev = (state.CATALOGO_CUSTOM && state.CATALOGO_CUSTOM[nombre]) || {};

  const entrada = normalizarEntradaCatalogo(nombre, {
    ...basePrev,
    ...customPrev,
    tipo: payload.tipo ?? customPrev.tipo ?? basePrev.tipo ?? "equipo",
    slot: payload.slot ?? customPrev.slot ?? basePrev.slot ?? "cinturon",
    peso: payload.peso ?? customPrev.peso ?? basePrev.peso,
    precioCompra: payload.precioCompra ?? customPrev.precioCompra ?? basePrev.precioCompra,
    precioVenta: payload.precioVenta ?? customPrev.precioVenta ?? basePrev.precioVenta,
    zonas: payload.zonas ?? customPrev.zonas ?? basePrev.zonas ?? ["todas"],
    desc: payload.desc ?? customPrev.desc ?? basePrev.desc ?? "",
    atributos: payload.atributos ?? customPrev.atributos ?? basePrev.atributos ?? {},
    resistencias: payload.resistencias ?? customPrev.resistencias ?? basePrev.resistencias ?? {},
    enMercado: payload.enMercado !== undefined ? Boolean(payload.enMercado) : (customPrev.enMercado !== false),
    esCustom: !esBase
  });

  state.CATALOGO_CUSTOM[nombre] = entrada;
  if (CATALOGO_OBJETOS) {
    CATALOGO_OBJETOS[nombre] = entrada;
  }

  persistirCatalogoAdmin();
  sincronizarCatalogoConDb("push");
  guardarOverrideItemDb(nombre, entrada);
  guardarPartida();
  return { ok: true, item: entrada };
}

export function editarItemCatalogoAdmin(nombreOriginal, payload = {}) {
  asegurarCatalogoAdminState();
  const orig = String(nombreOriginal || "").trim();
  const nuevoNombre = String((payload && payload.nombre) || orig).trim();
  if (!orig || !nuevoNombre) {
    return { ok: false, error: "Nombre de ítem no válido." };
  }

  const catalogo = obtenerCatalogoEfectivo();
  const actual = catalogo[orig] || normalizarEntradaCatalogo(orig, {});
  const esBaseOriginal = Boolean(CATALOGO_OBJETOS && Object.prototype.hasOwnProperty.call(CATALOGO_OBJETOS, orig));

  const entrada = normalizarEntradaCatalogo(nuevoNombre, {
    ...actual,
    ...payload,
    nombre: nuevoNombre,
    esCustom: esBaseOriginal && orig === nuevoNombre ? false : true
  });

  if (orig !== nuevoNombre) {
    if (state.CATALOGO_CUSTOM && Object.prototype.hasOwnProperty.call(state.CATALOGO_CUSTOM, orig)) {
      delete state.CATALOGO_CUSTOM[orig];
    }
    if (CATALOGO_OBJETOS && Object.prototype.hasOwnProperty.call(CATALOGO_OBJETOS, orig)) {
      delete CATALOGO_OBJETOS[orig];
    }
    state.CATALOGO_RENAMED[orig] = nuevoNombre;
    state.CATALOGO_DELETED[orig] = true;
  }
  delete state.CATALOGO_DELETED[nuevoNombre];

  state.CATALOGO_CUSTOM[nuevoNombre] = entrada;
  if (CATALOGO_OBJETOS) {
    CATALOGO_OBJETOS[nuevoNombre] = entrada;
  }

  // Sincronizar equipo equipado si cambió el nombre
  const yoEq = state && state.yo && state.yo.equipo;
  if (yoEq && typeof yoEq === "object" && orig !== nuevoNombre) {
    Object.keys(yoEq).forEach((slotKey) => {
      if (yoEq[slotKey] === orig) yoEq[slotKey] = nuevoNombre;
    });
  }

  // Sincronizar entradas en mochila si cambió el nombre o peso
  const yo = state && state.yo;
  if (yo && Array.isArray(yo.mochila)) {
    yo.mochila.forEach((entry, idx) => {
      if (typeof entry === "string") {
        if (entry === orig && orig !== nuevoNombre) yo.mochila[idx] = nuevoNombre;
      } else if (entry && typeof entry === "object") {
        const nom = entry.nombre || entry.id || "";
        if (nom === orig) {
          entry.nombre = nuevoNombre;
          entry.pesoUnit = entrada.peso;
          entry.tipo = entrada.tipo;
        }
      }
    });
  }

  persistirCatalogoAdmin();
  sincronizarCatalogoConDb("push");
  guardarOverrideItemDb(nuevoNombre, entrada);
  guardarPartida();
  return { ok: true, item: entrada, anterior: orig };
}

export function eliminarItemCustomAdmin(nombre) {
  asegurarCatalogoAdminState();
  if (!nombre || !state.CATALOGO_CUSTOM[nombre]) return false;
  delete state.CATALOGO_CUSTOM[nombre];
  persistirCatalogoAdmin();
  sincronizarCatalogoConDb("push");
  guardarPartida();
  return true;
}

export function exportarCatalogoCustomJson() {
  asegurarCatalogoAdminState();
  return JSON.stringify(
    {
      items: state.CATALOGO_CUSTOM,
      stockPorZona: state.STOCK_POR_ZONA
    },
    null,
    2
  );
}

export function importarCatalogoCustomJson(textoJson) {
  const parsed = JSON.parse(textoJson);
  asegurarCatalogoAdminState();
  if (parsed && typeof parsed.items === "object") {
    state.CATALOGO_CUSTOM = { ...state.CATALOGO_CUSTOM, ...parsed.items };
  }
  if (parsed && typeof parsed.stockPorZona === "object") {
    state.STOCK_POR_ZONA = { ...state.STOCK_POR_ZONA, ...parsed.stockPorZona };
  }
  persistirCatalogoAdmin();
  guardarPartida();
}

export function montarPanelCatalogoAdmin() {
  const cont = document.getElementById("panelAdminCatalogo") || document.getElementById("panelMaster");
  if (!cont || document.getElementById("adminCatalogoBox")) return;

  const zonasOpts = ["todas", ...Object.keys(ZONAS || { villa: {}, bosque: {}, dunas: {} })];
  const slotsOpts = Array.isArray(SLOTS_EQUIPO) && SLOTS_EQUIPO.length
    ? SLOTS_EQUIPO.map((s) => `<option value="${s.id}">${s.nombre}</option>`).join("")
    : `
      <option value="casco">Casco</option>
      <option value="collar">Collar</option>
      <option value="hombreras">Hombreras</option>
      <option value="pecho">Pechera</option>
      <option value="mano_derecha">Mano derecha</option>
      <option value="mano_izquierda">Mano izquierda</option>
      <option value="cinturon">Cinturón</option>
      <option value="pantalones">Pantalones</option>
      <option value="rodilleras">Rodilleras</option>
      <option value="botas">Botas</option>
      <option value="misc">Consumible / Misc</option>
    `;

  const box = document.createElement("div");
  box.id = "adminCatalogoBox";
  box.className = "subbox";
  box.style.marginTop = "12px";
  box.innerHTML = `
    <h4 class="accent" style="margin:0 0 8px;">Admin · Catálogo, Peso y Zonas de Mercado</h4>
    <div class="row" style="flex-wrap:wrap;gap:6px;">
      <input id="admItemNombre" type="text" placeholder="Nombre del ítem (ej. Cinturón de cuero)" style="flex:1;min-width:180px;" />
      <select id="admItemTipo" onchange="adminToggleSlotCatalogoUi()">
        ${TIPOS_ITEM.map((t) => `<option value="${t.id}">${t.nombre}</option>`).join("")}
      </select>
      <select id="admItemSlot">${slotsOpts}</select>
      <label style="font-size:12px;display:inline-flex;flex-direction:column;gap:2px;" title="Peso en kg del objeto">
        <span>Peso (kg)</span>
        <input id="admItemPeso" type="number" step="0.1" min="0" value="1.5" placeholder="Peso" style="width:90px;" />
      </label>
      <label style="font-size:12px;display:inline-flex;flex-direction:column;gap:2px;" title="Coste en monedas al comprar en el mercado">
        <span>Compra (oro)</span>
        <input id="admItemPrecio" type="number" min="0" value="12" placeholder="Compra" style="width:90px;" />
      </label>
      <label style="font-size:12px;display:inline-flex;flex-direction:column;gap:2px;" title="Monedas que recibes al vender el objeto">
        <span>Venta (oro)</span>
        <input id="admItemVenta" type="number" min="0" value="6" placeholder="Venta" style="width:90px;" />
      </label>
    </div>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-top:6px;">
      <select id="admItemZona">
        ${zonasOpts.map((z) => `<option value="${z}">Zona: ${z}</option>`).join("")}
      </select>
      <input id="admItemDesc" type="text" placeholder="Descripción / efecto" style="flex:1;min-width:200px;" />
      <label style="font-size:12px;display:flex;align-items:center;gap:4px;">
        <input id="admItemEnMercado" type="checkbox" checked /> En mercado
      </label>
      <button type="button" class="mini-btn main" onclick="adminGuardarCatalogoDesdeUi()">Guardar ítem</button>
    </div>
    <div id="admCatalogoMsg" class="muted" style="font-size:12px;margin-top:6px;"></div>
    <div id="admCatalogoLista" style="margin-top:8px;max-height:180px;overflow-y:auto;"></div>
  `;
  cont.appendChild(box);
  refrescarListaCatalogoAdmin();
}

export function refrescarListaCatalogoAdmin() {
  const el = document.getElementById("admCatalogoLista");
  if (!el) return;
  const cat = obtenerCatalogoEfectivo();
  const keys = Object.keys(cat).sort();
  el.innerHTML = keys.map((k) => {
    const it = cat[k];
    const zTxt = (it.zonas || ["todas"]).join(", ");
    const tag = it.esCustom ? " [Custom]" : "";
    const safeK = String(k).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const btnEdit = `<button type="button" class="mini-btn main" onclick="adminEditarCatalogoItem('${safeK}')">Editar</button>`;
    const btnDel = it.esCustom
      ? `<button type="button" class="mini-btn" onclick="adminBorrarCatalogoCustom('${safeK}')">Borrar</button>`
      : "";
    const tipoLbl = it.tipo || "equipo";
    const slotLbl = tipoLbl === "equipo" ? it.slot : "sin slot";
    const attrTxt = Object.entries(it.atributos || {})
      .filter(([, v]) => Number(v) !== 0)
      .map(([a, v]) => `${a.slice(0, 3).toUpperCase()} ${v > 0 ? "+" : ""}${v}`);
    const resTxt = Object.entries(it.resistencias || {})
      .filter(([, v]) => Number(v) !== 0)
      .map(([r, v]) => `${r} ${v > 0 ? "+" : ""}${v}`);
    const bonusTxt = [...attrTxt, ...resTxt].length ? ` · ${[...attrTxt, ...resTxt].join(", ")}` : "";
    return `<div class="inv-item"><div><strong>${k}</strong>${tag} <span class="muted">[${tipoLbl}] (${slotLbl} · ${it.peso} kg · ${it.precioCompra} oro · Zonas: ${zTxt}${bonusTxt})</span></div><div class="row" style="gap:6px;">${btnEdit}${btnDel}</div></div>`;
  }).join("");
}

if (typeof window !== "undefined") {
  window.adminToggleSlotCatalogoUi = () => {
    const tipo = document.getElementById("admItemTipo")?.value || "equipo";
    const selSlot = document.getElementById("admItemSlot");
    if (selSlot) selSlot.classList.toggle("hidden", tipo !== "equipo");
  };

  window.adminGuardarCatalogoDesdeUi = () => {
    const nombre = document.getElementById("admItemNombre")?.value || "";
    const tipo = document.getElementById("admItemTipo")?.value || "equipo";
    const slot = tipo === "equipo" ? (document.getElementById("admItemSlot")?.value || "cinturon") : "ninguno";
    const peso = Number(document.getElementById("admItemPeso")?.value ?? 1);
    const precioCompra = Number(document.getElementById("admItemPrecio")?.value ?? 5);
    const precioVenta = Number(document.getElementById("admItemVenta")?.value ?? 2);
    const zona = document.getElementById("admItemZona")?.value || "todas";
    const desc = document.getElementById("admItemDesc")?.value || "";
    const enMercado = Boolean(document.getElementById("admItemEnMercado")?.checked);

    const res = guardarItemCatalogoAdmin({
      nombre,
      tipo,
      slot,
      peso,
      precioCompra,
      precioVenta,
      zonas: [zona],
      desc,
      enMercado
    });
    const msg = document.getElementById("admCatalogoMsg");
    if (msg) msg.textContent = res.ok ? `Guardado «${res.item.nombre}» (${res.item.peso} kg, zona: ${zona}).` : res.error;
    refrescarListaCatalogoAdmin();
    if (typeof window.pintarTienda === "function") window.pintarTienda();
    if (typeof window.pintarTodo === "function") window.pintarTodo();
  };

  window.adminEditarCatalogoItem = (nombre) => {
    if (typeof window.abrirEditorItemAdmin === "function") {
      window.abrirEditorItemAdmin(nombre);
      const selZona = document.getElementById("editItemZona");
      if (selZona && ZONAS && typeof ZONAS === "object") {
        const currentVal = selZona.value || "todas";
        const keys = ["todas", ...Object.keys(ZONAS)];
        const existing = new Set(Array.from(selZona.options).map((o) => o.value));
        keys.forEach((k) => {
          if (!existing.has(k)) {
            const opt = document.createElement("option");
            opt.value = k;
            opt.textContent = k === "todas" ? "Todas las zonas" : (ZONAS[k]?.nombre || k);
            selZona.appendChild(opt);
          }
        });
        selZona.value = currentVal;
      }
      return;
    }
    const cat = obtenerCatalogoEfectivo();
    const actual = cat[nombre];
    if (!actual) return;
    const nuevoPeso = window.prompt(`Nuevo peso (kg) para ${nombre}:`, String(actual.peso ?? 1));
    if (nuevoPeso === null) return;
    const nuevoPrecio = window.prompt(`Nuevo precio compra (oro) para ${nombre}:`, String(actual.precioCompra ?? 5));
    if (nuevoPrecio === null) return;
    editarItemCatalogoAdmin(nombre, {
      peso: Math.max(0, Number(nuevoPeso) || 0),
      precioCompra: Math.max(0, Number(nuevoPrecio) || 0)
    });
    refrescarListaCatalogoAdmin();
    if (typeof window.pintarTienda === "function") window.pintarTienda();
    if (typeof window.pintarTodo === "function") window.pintarTodo();
  };

  window.adminBorrarCatalogoCustom = (nombre) => {
    eliminarItemCustomAdmin(nombre);
    refrescarListaCatalogoAdmin();
    if (typeof window.pintarTienda === "function") window.pintarTienda();
    if (typeof window.pintarTodo === "function") window.pintarTodo();
  };
}

if (typeof window !== "undefined") {
  window.obtenerCatalogoEfectivo = obtenerCatalogoEfectivo;
  window.guardarItemCatalogoAdmin = guardarItemCatalogoAdmin;
  window.editarItemCatalogoAdmin = editarItemCatalogoAdmin;
  window.eliminarItemCustomAdmin = eliminarItemCustomAdmin;
  window.sincronizarCatalogoConDb = sincronizarCatalogoConDb;
}
