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
  const probBase = drops.length > 0
    ? Math.max(0, Math.min(1, drops[0].chance / 100))
    : (Number(raw.probBase ?? 0.55) || 0.55);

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
      const prev = mapaZona.get(raw.id) || {};
      mapaZona.set(raw.id, normalizarCriatura({ ...prev, ...raw, id: raw.id, zona: zId }, zId));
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

export function restaurarBaseCriaturasZona(zonaId) {
  asegurarCriaturasAdminState();
  const zId = String(zonaId || "bosque").trim().toLowerCase();
  const baseLista = Array.isArray(ENEMIGOS_POR_ZONA_BASE[zId]) ? ENEMIGOS_POR_ZONA_BASE[zId] : [];
  baseLista.forEach((raw) => {
    if (raw && raw.id) delete state.CRIATURAS_DELETED[raw.id];
  });
  sincronizarCriaturasEnEstado();
  persistirCriaturasAdmin();
  if (typeof guardarEnemigosMundoDb === "function") guardarEnemigosMundoDb();
  if (typeof guardarPartida === "function") guardarPartida();
}

function _escHtmlCriatura(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function _leerFilasDropsDesdeDom() {
  const cont = document.getElementById("criaturasDropsFilas");
  if (!cont) return { drops: [], descartadas: 0 };
  const filas = Array.from(cont.querySelectorAll("[data-drop-fila]"));
  let descartadas = 0;
  const drops = [];
  filas.forEach((el) => {
    const item = (el.querySelector(".drop-item")?.value || "").trim();
    if (!item) {
      descartadas += 1;
      return;
    }
    const chance = Math.max(0, Math.min(100, Number(el.querySelector(".drop-chance")?.value ?? 50) || 0));
    const min = Math.max(1, parseInt(el.querySelector(".drop-min")?.value ?? 1, 10) || 1);
    const max = Math.max(min, parseInt(el.querySelector(".drop-max")?.value ?? min, 10) || min);
    const garantizado = Boolean(el.querySelector(".drop-garantizado")?.checked);
    drops.push(normalizarEntradaDrop({ item, chance, min, max, garantizado }));
  });
  return { drops, descartadas };
}

export function renderizarFilasDropsCriaturaAdmin(drops = []) {
  const cont = document.getElementById("criaturasDropsFilas");
  if (!cont) return;
  const catalogo = obtenerCatalogoEfectivo();
  const nombresCatalogo = Object.keys(catalogo || {});
  const lista = Array.isArray(drops) && drops.length > 0
    ? drops.map((d) => normalizarEntradaDrop(d))
    : [normalizarEntradaDrop({ item: "", chance: 60, min: 1, max: 1, garantizado: false })];

  const datalistId = "dlCatalogoDropsCriaturas";
  let dl = document.getElementById(datalistId);
  if (!dl) {
    dl = document.createElement("datalist");
    dl.id = datalistId;
    document.body.appendChild(dl);
  }
  dl.innerHTML = nombresCatalogo.map((n) => `<option value="${_escHtmlCriatura(n)}"></option>`).join("");

  cont.innerHTML = lista.map((d, idx) => {
    const existeEnCat = !d.item || Boolean(catalogo && catalogo[d.item]);
    return `
      <div data-drop-fila="${idx}" style="display:grid;grid-template-columns:2fr 74px 62px 62px auto auto;gap:6px;align-items:center;margin-bottom:6px;">
        <input type="text" class="drop-item" list="${datalistId}" placeholder="Ítem del catálogo..." value="${_escHtmlCriatura(d.item)}" style="border-color:${existeEnCat ? "" : "#f59e0b"};" title="${existeEnCat ? "" : "Ítem no encontrado en el catálogo efectivo"}" />
        <input type="number" class="drop-chance" min="0" max="100" step="1" value="${d.chance}" title="% probabilidad independiente" />
        <input type="number" class="drop-min" min="1" step="1" value="${d.min}" title="Cantidad mínima" />
        <input type="number" class="drop-max" min="1" step="1" value="${d.max}" title="Cantidad máxima" />
        <label style="display:inline-flex;align-items:center;gap:4px;font-size:12px;white-space:nowrap;">
          <input type="checkbox" class="drop-garantizado" ${d.garantizado ? "checked" : ""} /> Garant.
        </label>
        <button type="button" class="mini-btn" onclick="quitarFilaDropCriaturaAdmin(${idx})">✕</button>
      </div>
    `;
  }).join("");
}

export function agregarFilaDropCriaturaAdmin() {
  const { drops } = _leerFilasDropsDesdeDom();
  drops.push(normalizarEntradaDrop({ item: "", chance: 20, min: 1, max: 1, garantizado: false }));
  renderizarFilasDropsCriaturaAdmin(drops);
}

export function quitarFilaDropCriaturaAdmin(idx) {
  const { drops } = _leerFilasDropsDesdeDom();
  drops.splice(idx, 1);
  renderizarFilasDropsCriaturaAdmin(drops);
}

export function montarPanelCriaturasAdmin() {
  const panel = document.getElementById("panelMaster");
  if (!panel) return;
  let box = document.getElementById("panelCriaturasAdmin");
  if (!box) {
    box = document.createElement("div");
    box.id = "panelCriaturasAdmin";
    box.className = "subbox";
    box.style.marginTop = "10px";
    box.innerHTML = `
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong>Criaturas y drops independientes (Admin)</strong>
        <span id="criaturasEstadoSync" class="muted" style="font-size:11px;"></span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1.4fr auto;gap:6px;margin-bottom:8px;">
        <select id="admCriaturaZona" onchange="refrescarPanelCriaturasAdmin()">
          ${Object.keys(ZONAS || { bosque: {}, dunas: {} }).map((z) => `<option value="${z}">${(ZONAS[z] && ZONAS[z].nombre) || z}</option>`).join("")}
        </select>
        <select id="admCriaturaSel" onchange="cargarCriaturaSeleccionadaAdmin()">
          <option value="__nueva__">+ Nueva criatura...</option>
        </select>
        <button type="button" class="mini-btn" onclick="nuevaCriaturaAdmin()">Nueva</button>
      </div>
      <div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr 1fr;gap:6px;margin-bottom:8px;">
        <input type="text" id="admCriaturaNombre" placeholder="Nombre criatura" />
        <select id="admCriaturaElem">
          <option value="fuego">Fuego</option>
          <option value="electrico">Eléctrico</option>
          <option value="agua">Agua</option>
          <option value="viento">Viento</option>
          <option value="frio">Frío</option>
          <option value="luz">Luz</option>
        </select>
        <input type="number" id="admCriaturaHp" min="1" value="25" placeholder="HP" title="HP base" />
        <input type="number" id="admCriaturaAtq" min="1" value="8" placeholder="ATQ" title="Ataque base" />
        <input type="number" id="admCriaturaXp" min="0" value="20" placeholder="XP" title="XP base" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:8px;">
        <input type="number" id="admCriaturaOro" min="0" value="8" placeholder="Oro base" title="Oro base" />
        <input type="number" id="admCriaturaResBonus" min="0" value="0" placeholder="Res. drop abs." title="Bonus resistencia al absorber el 1er drop" />
        <input type="text" id="admCriaturaRango" placeholder="Rango (ej. Nv. 1+)" value="Editado por Admin" />
      </div>
      <div style="font-size:12px;margin-bottom:4px;display:flex;justify-content:space-between;align-items:center;">
        <span>Drops independientes (Ítem / % / Min / Max / Garant.)</span>
        <button type="button" class="mini-btn" onclick="agregarFilaDropCriaturaAdmin()">+ Añadir drop</button>
      </div>
      <div id="criaturasDropsFilas"></div>
      <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap;">
        <button type="button" class="main mini-btn" onclick="guardarCriaturaDesdePanelAdmin()">Guardar criatura</button>
        <button type="button" class="mini-btn" onclick="borrarCriaturaDesdePanelAdmin()">Borrar criatura</button>
        <button type="button" class="mini-btn" onclick="restaurarBaseCriaturasDesdePanelAdmin()">Restaurar base</button>
        <button type="button" class="mini-btn" onclick="probarTiradaDropsCriaturaAdmin()">Simular 10 drops</button>
      </div>
      <div id="admCriaturasMsg" class="muted" style="font-size:12px;margin-top:6px;"></div>
    `;
    panel.appendChild(box);
  }
  refrescarPanelCriaturasAdmin();
}

export function refrescarPanelCriaturasAdmin() {
  const zEl = document.getElementById("admCriaturaZona");
  const sel = document.getElementById("admCriaturaSel");
  const st = document.getElementById("criaturasEstadoSync");
  if (!zEl || !sel) return;
  const zId = zEl.value || "bosque";
  const lista = obtenerCriaturasEfectivasPorZona(zId);
  const prevId = sel.value;

  sel.innerHTML = '<option value="__nueva__">+ Nueva criatura...</option>' +
    lista.map((c) => `<option value="${_escHtmlCriatura(c.id)}">${_escHtmlCriatura(c.nombre)} (${(c.drops || []).length} drops)</option>`).join("");

  if (prevId && lista.some((c) => c.id === prevId)) {
    sel.value = prevId;
  } else {
    sel.value = "__nueva__";
  }
  if (st) st.textContent = `${lista.length} en zona`;
  cargarCriaturaSeleccionadaAdmin();
}

export function nuevaCriaturaAdmin() {
  const sel = document.getElementById("admCriaturaSel");
  if (sel) sel.value = "__nueva__";
  cargarCriaturaSeleccionadaAdmin();
}

export function cargarCriaturaSeleccionadaAdmin() {
  const zId = (document.getElementById("admCriaturaZona") || {}).value || "bosque";
  const idSel = (document.getElementById("admCriaturaSel") || {}).value || "__nueva__";
  const lista = obtenerCriaturasEfectivasPorZona(zId);
  const c = idSel === "__nueva__" ? null : lista.find((x) => x.id === idSel);

  const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  if (!c) {
    setV("admCriaturaNombre", "");
    setV("admCriaturaElem", zId === "dunas" ? "electrico" : "fuego");
    setV("admCriaturaHp", "25");
    setV("admCriaturaAtq", "8");
    setV("admCriaturaXp", "20");
    setV("admCriaturaOro", "8");
    setV("admCriaturaResBonus", "0");
    setV("admCriaturaRango", "Editado por Admin");
    renderizarFilasDropsCriaturaAdmin([]);
    return;
  }

  const norm = normalizarCriatura(c, zId);
  setV("admCriaturaNombre", norm.nombre);
  setV("admCriaturaElem", norm.elemento);
  setV("admCriaturaHp", String(norm.hpBase));
  setV("admCriaturaAtq", String(norm.ataqueBase));
  setV("admCriaturaXp", String(norm.xpBase));
  setV("admCriaturaOro", String(norm.oroBase));
  const firstDrop = norm.drops[0]?.item;
  const metaAbs = firstDrop && state.DROPS_ABSORBIBLES ? state.DROPS_ABSORBIBLES[firstDrop] : null;
  setV("admCriaturaResBonus", String(metaAbs?.resistenciaBonus || 0));
  setV("admCriaturaRango", norm.rangoNivel || "Editado por Admin");
  renderizarFilasDropsCriaturaAdmin(norm.drops);
}

export function guardarCriaturaDesdePanelAdmin() {
  const msg = document.getElementById("admCriaturasMsg");
  const zona = (document.getElementById("admCriaturaZona") || {}).value || "bosque";
  const idSel = (document.getElementById("admCriaturaSel") || {}).value || "__nueva__";
  const nombre = ((document.getElementById("admCriaturaNombre") || {}).value || "").trim();
  const elemento = (document.getElementById("admCriaturaElem") || {}).value || "fuego";
  const hpBase = Math.max(1, parseInt((document.getElementById("admCriaturaHp") || {}).value, 10) || 25);
  const ataqueBase = Math.max(1, parseInt((document.getElementById("admCriaturaAtq") || {}).value, 10) || 8);
  const xpBase = Math.max(0, parseInt((document.getElementById("admCriaturaXp") || {}).value, 10) || 20);
  const oroBase = Math.max(0, parseInt((document.getElementById("admCriaturaOro") || {}).value, 10) || 8);
  const resistenciaBonus = Math.max(0, parseInt((document.getElementById("admCriaturaResBonus") || {}).value, 10) || 0);
  const rangoNivel = ((document.getElementById("admCriaturaRango") || {}).value || "Editado por Admin").trim();
  const { drops, descartadas } = _leerFilasDropsDesdeDom();

  const res = guardarCriaturaAdmin({
    id: idSel === "__nueva__" ? "" : idSel,
    zona,
    nombre,
    elemento,
    hpBase,
    ataqueBase,
    xpBase,
    oroBase,
    resistenciaBonus,
    rangoNivel,
    drops
  });

  if (!res.ok) {
    if (msg) msg.textContent = res.error || "No se pudo guardar.";
    return;
  }
  sincronizarCriaturasEnEstado();
  refrescarPanelCriaturasAdmin();
  const sel = document.getElementById("admCriaturaSel");
  if (sel) {
    sel.value = res.criatura.id;
    cargarCriaturaSeleccionadaAdmin();
  }
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  if (typeof window.actualizarResumenBotonesDrawer === "function") window.actualizarResumenBotonesDrawer();
  const descTxt = descartadas > 0 ? ` (${descartadas} fila(s) vacías descartadas)` : "";
  if (msg) msg.textContent = `Guardada «${res.criatura.nombre}» (${res.criatura.drops.length} drops)${descTxt}.`;
}

export function borrarCriaturaDesdePanelAdmin() {
  const msg = document.getElementById("admCriaturasMsg");
  const zona = (document.getElementById("admCriaturaZona") || {}).value || "bosque";
  const idSel = (document.getElementById("admCriaturaSel") || {}).value || "__nueva__";
  if (idSel === "__nueva__") {
    if (msg) msg.textContent = "Selecciona una criatura existente para borrar.";
    return;
  }
  eliminarCriaturaAdmin(zona, idSel);
  sincronizarCriaturasEnEstado();
  refrescarPanelCriaturasAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  if (typeof window.actualizarResumenBotonesDrawer === "function") window.actualizarResumenBotonesDrawer();
  if (msg) msg.textContent = "Criatura eliminada.";
}

export function restaurarBaseCriaturasDesdePanelAdmin() {
  const msg = document.getElementById("admCriaturasMsg");
  const zona = (document.getElementById("admCriaturaZona") || {}).value || "bosque";
  restaurarBaseCriaturasZona(zona);
  refrescarPanelCriaturasAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  if (typeof window.actualizarResumenBotonesDrawer === "function") window.actualizarResumenBotonesDrawer();
  if (msg) msg.textContent = `Criaturas base restauradas en ${zona}.`;
}

export function probarTiradaDropsCriaturaAdmin() {
  const msg = document.getElementById("admCriaturasMsg");
  const zona = (document.getElementById("admCriaturaZona") || {}).value || "bosque";
  const nombre = ((document.getElementById("admCriaturaNombre") || {}).value || "Criatura").trim();
  const { drops } = _leerFilasDropsDesdeDom();
  const conteo = {};
  for (let i = 0; i < 10; i++) {
    const r = resolverDropsCriatura({ nombre, zona, drops }, { aplicarMochila: false });
    (r.entregados || []).forEach((d) => {
      conteo[d.item] = (conteo[d.item] || 0) + d.cantidad;
    });
  }
  const resumen = Object.keys(conteo).map((k) => `${k} x${conteo[k]}`).join(", ");
  if (msg) msg.textContent = resumen ? `Simulación 10 muertes: ${resumen}` : "Simulación 10 muertes: sin drops.";
}

if (typeof window !== "undefined") {
  window.normalizarCriatura = normalizarCriatura;
  window.obtenerCriaturasEfectivasPorZona = obtenerCriaturasEfectivasPorZona;
  window.sincronizarCriaturasEnEstado = sincronizarCriaturasEnEstado;
  window.resolverDropsCriatura = resolverDropsCriatura;
  window.guardarCriaturaAdmin = guardarCriaturaAdmin;
  window.eliminarCriaturaAdmin = eliminarCriaturaAdmin;
  window.restaurarBaseCriaturasZona = restaurarBaseCriaturasZona;
  window.montarPanelCriaturasAdmin = montarPanelCriaturasAdmin;
  window.refrescarPanelCriaturasAdmin = refrescarPanelCriaturasAdmin;
  window.nuevaCriaturaAdmin = nuevaCriaturaAdmin;
  window.cargarCriaturaSeleccionadaAdmin = cargarCriaturaSeleccionadaAdmin;
  window.agregarFilaDropCriaturaAdmin = agregarFilaDropCriaturaAdmin;
  window.quitarFilaDropCriaturaAdmin = quitarFilaDropCriaturaAdmin;
  window.guardarCriaturaDesdePanelAdmin = guardarCriaturaDesdePanelAdmin;
  window.borrarCriaturaDesdePanelAdmin = borrarCriaturaDesdePanelAdmin;
  window.restaurarBaseCriaturasDesdePanelAdmin = restaurarBaseCriaturasDesdePanelAdmin;
  window.probarTiradaDropsCriaturaAdmin = probarTiradaDropsCriaturaAdmin;
}
