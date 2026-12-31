import { ZONAS, normalizarIdPieza } from "./data.js";
import { state } from "./state.js";

/**
 * Normaliza un ID de zona/pieza usando la fuente única de data.js
 * (por ejemplo, "claro_del_este" -> "bosque_este").
 */
function normalizarZonaId(id) {
  return normalizarIdPieza(id);
}

/**
 * Posiciones macro de respaldo mínimo en caso de que algún objeto antiguo no traiga `macro`.
 * La fuente principal ahora es `zObj.macro` en data.js.
 */
const POSICIONES_MACRO_RESPALDO = {
  dunas: { x: 1, y: 0 },
  villa: { x: 1, y: 1 },
  bosque: { x: 2, y: 1 },
  bosque_este: { x: 3, y: 1 },
  bosque_espeso: { x: 3, y: 2 }
};

/**
 * Obtiene la lista normalizada y sin duplicados de zonas exploradas.
 */
function getZonasExploradas(yo) {
  const raw = Array.isArray(yo?.zonasExploradas) ? yo.zonasExploradas : [];
  const norm = raw.map((z) => normalizarZonaId(z)).filter(Boolean);
  const actual = normalizarZonaId(yo?.zona || "villa");
  if (actual && !norm.includes(actual)) {
    norm.push(actual);
  }
  return Array.from(new Set(norm));
}

/**
 * Registra la zona actual del jugador en `yo.zonasExploradas` (normalizada y deduplicada).
 */
export function registrarZonaActual() {
  if (!state.yo) return;
  const actual = normalizarZonaId(state.yo.zona || "villa");
  state.yo.zona = actual;
  const lista = getZonasExploradas(state.yo);
  if (!lista.includes(actual)) {
    lista.push(actual);
  }
  state.yo.zonasExploradas = lista;
}

/**
 * Infiere la región/bioma priorizando `zObj.zonaBase` (de ZONAS/data.js)
 * antes que el prefijo del ID, para que cualquier pieza nueva herede
 * automáticamente el color y bioma de su zona base.
 */
function inferirRegion(id, zObj) {
  if (zObj?.zonaBase) return String(zObj.zonaBase).toLowerCase();
  if (zObj?.region) return String(zObj.region).toLowerCase();
  const nid = normalizarZonaId(id);
  if (nid.startsWith("bosque")) return "bosque";
  if (nid.startsWith("dunas")) return "dunas";
  if (nid.startsWith("villa")) return "villa";
  return nid;
}

/**
 * Construye la lista de nodos macro leyendo primero `zObj.macro` de ZONAS.
 */
function construirMacroZonas() {
  const mapa = new Map();
  Object.entries(ZONAS || {}).forEach(([rawId, zObj]) => {
    const id = normalizarZonaId(rawId);
    if (mapa.has(id)) return;
    const macro =
      zObj &&
      zObj.macro &&
      typeof zObj.macro.x === "number" &&
      typeof zObj.macro.y === "number"
        ? { x: zObj.macro.x, y: zObj.macro.y }
        : POSICIONES_MACRO_RESPALDO[id] || { x: 0, y: 0 };

    const region = inferirRegion(id, zObj);
    mapa.set(id, {
      id,
      nombre: zObj?.nombre || id,
      continente: zObj?.continente || "Solaria",
      region,
      segura: Boolean(zObj?.segura),
      macro
    });
  });
  return Array.from(mapa.values());
}

function colorPorRegion(region, explorada) {
  if (!explorada) return "#1e293b";
  if (region === "villa") return "#3b82f6";
  if (region === "bosque") return "#16a34a";
  if (region === "dunas") return "#eab308";
  return "#64748b";
}

/**
 * Pinta el Mapa Nivel 3 (vista macro del mundo) usando IDs normalizados,
 * coordenadas `macro` desde ZONAS y bioma/color desde `zonaBase`.
 */
export function pintarMapaNivel3() {
  const cont = document.getElementById("mapaNivel3") || document.getElementById("gridNivel3");
  if (!cont) return;

  const yo = state.yo || {};
  const zonaActual = normalizarZonaId(yo.zona || "villa");
  const exploradas = getZonasExploradas(yo);
  if (state.yo) {
    state.yo.zonasExploradas = exploradas;
  }

  const nodos = construirMacroZonas();
  if (!nodos.length) {
    cont.innerHTML = '<div class="muted" style="font-size:12px;">Sin zonas definidas.</div>';
    return;
  }

  let maxX = 0;
  let maxY = 0;
  nodos.forEach((n) => {
    if (n.macro.x > maxX) maxX = n.macro.x;
    if (n.macro.y > maxY) maxY = n.macro.y;
  });

  const porCoord = new Map();
  nodos.forEach((n) => {
    porCoord.set(`${n.macro.x},${n.macro.y}`, n);
  });

  const cols = Math.max(1, maxX + 1);
  const rows = Math.max(1, maxY + 1);

  let html = `<div class="macro-grid" style="display:grid;grid-template-columns:repeat(${cols},minmax(72px,1fr));gap:8px;">`;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const nodo = porCoord.get(`${x},${y}`);
      if (!nodo) {
        html += `<div class="macro-cell empty" style="min-height:60px;border-radius:8px;border:1px dashed #1e293b;"></div>`;
        continue;
      }
      const explorada = exploradas.includes(nodo.id);
      const esActual = nodo.id === zonaActual;
      const bg = colorPorRegion(nodo.region, explorada);
      const borde = esActual ? "2px solid #f8fafc" : "1px solid #334155";
      const titulo = explorada ? nodo.nombre : "Zona inexplorada";
      const sub = explorada ? nodo.region : "???";

      html += `
        <div class="macro-cell${esActual ? " actual" : ""}${explorada ? " explorada" : " oculta"}"
             data-zona="${nodo.id}"
             title="${titulo} (${x},${y})"
             style="min-height:60px;padding:6px;border-radius:8px;background:${bg};border:${borde};display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;color:#f8fafc;">
          <strong style="font-size:11px;line-height:1.15;">${esActual ? "📍 " : ""}${titulo}</strong>
          <span style="font-size:10px;opacity:0.85;margin-top:2px;">${sub}</span>
        </div>`;
    }
  }
  html += `</div>`;

  const total = nodos.length;
  const contExploradas = nodos.filter((n) => exploradas.includes(n.id)).length;
  html += `<div class="muted" style="font-size:11px;margin-top:6px;">Descubiertas: ${contExploradas}/${total}</div>`;

  cont.innerHTML = html;
}

if (typeof window !== "undefined") {
  window.pintarMapaNivel3 = pintarMapaNivel3;
  window.registrarZonaActual = registrarZonaActual;
}
