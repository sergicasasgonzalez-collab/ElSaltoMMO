import { ZONAS } from "./data.js";
import { state } from "./state.js";
import { guardarPartida } from "./db.js";
import { obtenerCatalogoEfectivo } from "./admin_catalogo.js";

const CARPETA_ENEMIGOS = "img/enemigos/";

function escapeHtmlLocal(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function logMensajeLocal(etiqueta, textoHtml) {
  if (typeof window !== "undefined" && typeof window.logMensaje === "function") {
    window.logMensaje(etiqueta, textoHtml);
  }
}

function pintarTodoLocal() {
  if (typeof window !== "undefined" && typeof window.pintarTodo === "function") {
    window.pintarTodo();
  }
}

function normalizarRutaEnemigo(raw) {
  let val = String(raw || "").trim().replace(/\\/g, "/");
  if (!val) return "";
  if (/^(https?:\/\/|data:image\/)/i.test(val)) return val;
  val = val.replace(/^\/+/, "");
  if (val.startsWith("img/criaturas/")) {
    val = val.replace(/^img\/criaturas\//, CARPETA_ENEMIGOS);
  }
  if (!val.startsWith("img/")) {
    val = CARPETA_ENEMIGOS + val;
  }
  return val;
}

function actualizarPreviewImgsCriatura() {
  if (typeof document === "undefined") return;
  const pares = [
    ["criaturaImgCombate", "prevImgCombate"],
    ["criaturaImgHuir", "prevImgHuir"],
    ["criaturaImgVencido", "prevImgVencido"]
  ];
  pares.forEach(([inpId, imgId]) => {
    const inp = document.getElementById(inpId);
    const img = document.getElementById(imgId);
    if (!inp || !img) return;
    const ruta = normalizarRutaEnemigo(inp.value);
    if (!ruta) {
      img.removeAttribute("src");
      img.style.display = "none";
      return;
    }
    img.onerror = () => {
      img.style.display = "none";
    };
    img.onload = () => {
      img.style.display = "";
    };
    const sep = ruta.includes("?") ? "&" : "?";
    img.src = /^(https?:\/\/|data:image\/)/i.test(ruta) ? ruta : (ruta + sep + "v=" + Date.now());
  });
}

function asegurarEstadoCriaturas() {
  if (!state.ENEMIGOS_POR_ZONA || typeof state.ENEMIGOS_POR_ZONA !== "object") {
    state.ENEMIGOS_POR_ZONA = { bosque: [], dunas: [] };
  }
  if (!Array.isArray(state.CRIATURAS_CUSTOM)) {
    state.CRIATURAS_CUSTOM = [];
  }
  if (!Array.isArray(state.SPAWNS_CRIATURAS_CUSTOM)) {
    state.SPAWNS_CRIATURAS_CUSTOM = [];
  }
  if (!state._limpiezaDuplicadosRegionHecha) {
    state._limpiezaDuplicadosRegionHecha = true;
    const regionIdsByReg = new Map();
    Object.keys(state.ENEMIGOS_POR_ZONA).forEach((k) => {
      if (!String(k).startsWith("region:")) return;
      const reg = obtenerRegionMacroZona(k);
      const arr = Array.isArray(state.ENEMIGOS_POR_ZONA[k]) ? state.ENEMIGOS_POR_ZONA[k] : [];
      const set = regionIdsByReg.get(reg) || new Set();
      arr.forEach((e) => { if (e && e.id) set.add(String(e.id)); });
      regionIdsByReg.set(reg, set);
    });
    regionIdsByReg.forEach((idsSet, reg) => {
      Object.keys(ZONAS || {}).forEach((pId) => {
        if (obtenerRegionMacroZona(pId) !== reg) return;
        const arr = state.ENEMIGOS_POR_ZONA[pId];
        if (!Array.isArray(arr)) return;
        state.ENEMIGOS_POR_ZONA[pId] = arr.filter((e) => !(e && e.heredadaDeRegion === reg && idsSet.has(String(e.id))));
      });
    });
  }
}


function obtenerRegionMacroZona(zId) {
  const key = String(zId || "").trim().toLowerCase();
  if (!key) return "bosque";
  if (key.startsWith("region:")) return key.slice("region:".length) || "bosque";
  const z = (ZONAS && ZONAS[key]) || null;
  const base = String((z && (z.zonaBase || z.region)) || key).trim().toLowerCase();
  return base || key;
}

function obtenerRegionesMacroDisponibles() {
  const baseList = ["villa", "bosque", "dunas"];
  const set = new Set(baseList);
  Object.keys(ZONAS || {}).forEach((k) => {
    const reg = obtenerRegionMacroZona(k);
    if (reg) set.add(reg);
  });
  Object.keys(state.ENEMIGOS_POR_ZONA || {}).forEach((k) => {
    if (String(k).startsWith("region:")) {
      const reg = String(k).slice("region:".length).trim().toLowerCase();
      if (reg) set.add(reg);
    } else {
      const reg = obtenerRegionMacroZona(k);
      if (reg) set.add(reg);
    }
  });
  return Array.from(set);
}

function normalizarAmbitoZonaCriatura(rawZona, rawAmbito, rawRegion) {
  const zStr = String(rawZona || "").trim();
  const amb = String(rawAmbito || "").trim().toLowerCase();
  if (zStr.startsWith("region:")) {
    const reg = obtenerRegionMacroZona(zStr);
    return { ambito: "region", region: reg, zona: "region:" + reg };
  }
  if (amb === "region" || amb === "zona") {
    const reg = obtenerRegionMacroZona(rawRegion || zStr || "bosque");
    return { ambito: "region", region: reg, zona: "region:" + reg };
  }
  const pieza = zStr || "bosque";
  return { ambito: "pieza", region: obtenerRegionMacroZona(pieza), zona: pieza };
}

function obtenerZonasDisponibles() {
  const fromData = Object.keys(ZONAS || {});
  const fromState = Object.keys(state.ENEMIGOS_POR_ZONA || {});
  const merged = Array.from(new Set(["villa", "bosque", "dunas", ...fromData, ...fromState]));
  return merged.filter(Boolean);
}

function normalizarMomentoDiaCriatura(raw) {
  const v = String(raw || "siempre").trim().toLowerCase();
  if (v === "dia" || v === "día" || v === "day") return "dia";
  if (v === "noche" || v === "night") return "noche";
  return "siempre";
}

function etiquetaMomentoDia(momento) {
  const m = normalizarMomentoDiaCriatura(momento);
  if (m === "dia") return "Solo día";
  if (m === "noche") return "Solo noche";
  return "Día y noche";
}

function normalizarDropEntry(raw) {
  if (!raw) return null;
  if (typeof raw === "string") {
    return { item: raw.trim(), min: 1, max: 1, chance: 50, garantizado: false };
  }
  const item = String(raw.item || raw.nombre || "").trim();
  if (!item) return null;
  const min = Math.max(1, parseInt(raw.min, 10) || 1);
  const max = Math.max(min, parseInt(raw.max, 10) || min);
  const garantizado = Boolean(raw.garantizado);
  const chance = garantizado ? 100 : Math.max(1, Math.min(100, Number(raw.chance ?? 50) || 50));
  return { item, min, max, chance, garantizado };
}

function construirCatalogoCriaturas() {
  asegurarEstadoCriaturas();
  const customMap = new Map();
  state.CRIATURAS_CUSTOM.forEach((c) => {
    if (c && c.id) customMap.set(String(c.id), c);
  });

  const lista = [];
  const seenIds = new Set();

  state.CRIATURAS_CUSTOM.forEach((c) => {
    if (!c || !c.id) return;
    const zonaKey = String(c.zona || "bosque");
    const claveUnica = zonaKey + "::" + String(c.id);
    if (seenIds.has(claveUnica)) return;
    seenIds.add(claveUnica);
    const imgCombate = normalizarRutaEnemigo(c.imgCombate || c.img || c.imgFrameA || "");
    const imgHuir = normalizarRutaEnemigo(c.imgHuir || c.imgFrameB || "");
    const imgVencido = normalizarRutaEnemigo(c.imgVencido || c.imgDerrotado || "");
    const ambInfo = normalizarAmbitoZonaCriatura(zonaKey, c.ambitoZona, c.region);
    lista.push({
      ...c,
      id: String(c.id),
      zona: ambInfo.zona,
      ambitoZona: ambInfo.ambito,
      region: ambInfo.region,
      momentoDia: normalizarMomentoDiaCriatura(c.momentoDia || c.horario),
      img: imgCombate,
      imgCombate,
      imgHuir,
      imgVencido,
      imgDerrotado: imgVencido,
      drops: Array.isArray(c.drops) ? c.drops.map(normalizarDropEntry).filter(Boolean) : [],
      esCustom: true
    });
  });

  obtenerZonasDisponibles().forEach((zId) => {
    const arr = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
    arr.forEach((en) => {
      if (!en || !en.id) return;
      const idStr = String(en.id);
      const zonaKey = String(en.zona || zId);
      const claveUnica = zonaKey + "::" + idStr;
      if (seenIds.has(claveUnica)) return;
      seenIds.add(claveUnica);
      const customMatch = customMap.get(idStr);
      const drops = Array.isArray(en.drops)
        ? en.drops.map(normalizarDropEntry).filter(Boolean)
        : (Array.isArray(en.dropsPosibles) ? en.dropsPosibles.map(normalizarDropEntry).filter(Boolean) : []);
      const imgCombate = normalizarRutaEnemigo(en.imgCombate || en.img || en.imgFrameA || customMatch?.imgCombate || customMatch?.img || "");
      const imgHuir = normalizarRutaEnemigo(en.imgHuir || en.imgFrameB || customMatch?.imgHuir || "");
      const imgVencido = normalizarRutaEnemigo(en.imgVencido || en.imgDerrotado || customMatch?.imgVencido || customMatch?.imgDerrotado || "");
      lista.push({
        id: idStr,
        nombre: en.nombre || idStr,
        zona: zonaKey,
        momentoDia: normalizarMomentoDiaCriatura(en.momentoDia || en.horario || customMatch?.momentoDia || customMatch?.horario),
        elemento: en.elemento || "neutro",
        rangoNivel: en.rangoNivel || "Nv. 1-5",
        hpBase: Number(en.hpBase ?? en.hp ?? 40) || 40,
        atkBase: Number(en.atkBase ?? en.atk ?? 8) || 8,
        defBase: Number(en.defBase ?? en.def ?? 3) || 3,
        agiBase: Number(en.agiBase ?? en.agilidadBase ?? en.agilidad ?? en.agi ?? 10) || 10,
        xpBase: Number(en.xpBase ?? 25) || 25,
        oroBase: Number(en.oroBase ?? 10) || 10,
        svgArte: en.svgArte || "👾",
        img: imgCombate,
        imgCombate,
        imgHuir,
        imgVencido,
        imgDerrotado: imgVencido,
        drops,
        esCustom: Boolean(customMatch)
      });
    });
  });

  return lista;
}

function registrarCriaturaEnZona(criatura) {
  asegurarEstadoCriaturas();
  const zId = criatura.zona || "bosque";
  if (!Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) {
    state.ENEMIGOS_POR_ZONA[zId] = [];
  }
  const idx = state.ENEMIGOS_POR_ZONA[zId].findIndex((e) => e && String(e.id) === String(criatura.id));
  const prevEntry = idx >= 0 ? state.ENEMIGOS_POR_ZONA[zId][idx] : null;
  const dropsPosibles = (criatura.drops || []).map((d) => d.item);
  const firstDrop = dropsPosibles[0] || "";
  const imgCombate = normalizarRutaEnemigo(criatura.imgCombate || criatura.img || prevEntry?.imgCombate || prevEntry?.img || "");
  const imgHuir = normalizarRutaEnemigo(criatura.imgHuir || prevEntry?.imgHuir || "");
  const imgVencido = normalizarRutaEnemigo(criatura.imgVencido || criatura.imgDerrotado || prevEntry?.imgVencido || prevEntry?.imgDerrotado || "");
  const entry = Object.assign({}, prevEntry || {}, {
    id: criatura.id,
    nombre: criatura.nombre,
    zona: zId,
    momentoDia: normalizarMomentoDiaCriatura(criatura.momentoDia || criatura.horario || prevEntry?.momentoDia),
    elemento: criatura.elemento || "neutro",
    rangoNivel: criatura.rangoNivel || "Nv. 1-5",
    hpBase: Number(criatura.hpBase) || 40,
    hp: Number(criatura.hpBase) || 40,
    atkBase: Number(criatura.atkBase) || 8,
    atk: Number(criatura.atkBase) || 8,
    defBase: Number(criatura.defBase) || 3,
    def: Number(criatura.defBase) || 3,
    agiBase: Number(criatura.agiBase ?? criatura.agilidadBase ?? 10) || 10,
    agilidadBase: Number(criatura.agiBase ?? criatura.agilidadBase ?? 10) || 10,
    agilidad: Number(criatura.agiBase ?? criatura.agilidadBase ?? 10) || 10,
    xpBase: Number(criatura.xpBase) || 25,
    oroBase: Number(criatura.oroBase) || 10,
    svgArte: criatura.svgArte || "👾",
    img: imgCombate,
    imgCombate,
    imgHuir,
    imgVencido,
    imgDerrotado: imgVencido,
    imgFrameA: imgCombate,
    imgFrameB: imgHuir,
    drops: criatura.drops || [],
    dropsPosibles,
    dropGarantizadoOProb: firstDrop
  });
  if (idx >= 0) state.ENEMIGOS_POR_ZONA[zId][idx] = entry;
  else state.ENEMIGOS_POR_ZONA[zId].push(entry);
}

function leerDropsDesdeDom() {
  const rows = Array.from(document.querySelectorAll("#criaturaDropsRows .criatura-drop-row"));
  const drops = [];
  rows.forEach((row) => {
    const item = (row.querySelector(".drop-item-input")?.value || "").trim();
    if (!item) return;
    const catalogo = obtenerCatalogoEfectivo() || {};
    if (Object.keys(catalogo).length > 0 && !Object.prototype.hasOwnProperty.call(catalogo, item)) {
      logMensajeLocal("Admin Criaturas", "Aviso: el drop <strong>" + escapeHtmlLocal(item) + "</strong> no figura en el catálogo actual.");
    }
    const min = Math.max(1, parseInt(row.querySelector(".drop-min-input")?.value, 10) || 1);
    const max = Math.max(min, parseInt(row.querySelector(".drop-max-input")?.value, 10) || min);
    const garantizado = Boolean(row.querySelector(".drop-garant-input")?.checked);
    const chance = garantizado ? 100 : Math.max(1, Math.min(100, Number(row.querySelector(".drop-chance-input")?.value) || 50));
    drops.push({ item, min, max, chance, garantizado });
  });
  return drops;
}

function renderizarFilasDropsDom(drops) {
  const cont = document.getElementById("criaturaDropsRows");
  if (!cont) return;
  const catNames = Object.keys(obtenerCatalogoEfectivo() || {});
  const listId = "dlCatalogoDropsCriatura";
  let dl = document.getElementById(listId);
  if (!dl) {
    dl = document.createElement("datalist");
    dl.id = listId;
    document.body.appendChild(dl);
  }
  dl.innerHTML = catNames.map((n) => '<option value="' + escapeHtmlLocal(n) + '"></option>').join("");

  const arr = Array.isArray(drops) && drops.length ? drops : [{ item: "", min: 1, max: 1, chance: 50, garantizado: false }];
  cont.innerHTML = arr.map((d) => (
    '<div class="criatura-drop-row" style="display:grid;grid-template-columns:2fr 70px 70px 80px auto auto;gap:6px;align-items:center;margin-bottom:6px;">' +
      '<input type="text" list="' + listId + '" class="drop-item-input" placeholder="Ítem del catálogo..." value="' + escapeHtmlLocal(d.item || "") + '" />' +
      '<input type="number" min="1" class="drop-min-input" title="Mínimo" value="' + (d.min || 1) + '" />' +
      '<input type="number" min="1" class="drop-max-input" title="Máximo" value="' + (d.max || 1) + '" />' +
      '<input type="number" min="1" max="100" class="drop-chance-input" title="% Probabilidad" value="' + (d.chance ?? 50) + '"' + (d.garantizado ? ' disabled' : '') + ' />' +
      '<label class="muted" style="font-size:11px;display:flex;align-items:center;gap:3px;white-space:nowrap;">' +
        '<input type="checkbox" class="drop-garant-input"' + (d.garantizado ? ' checked' : '') + ' onchange="this.closest(\'.criatura-drop-row\').querySelector(\'.drop-chance-input\').disabled=this.checked;" /> Garant.' +
      '</label>' +
      '<button type="button" class="mini-btn" onclick="this.closest(\'.criatura-drop-row\').remove();">&times;</button>' +
    '</div>'
  )).join("");
}

function sincronizarDatalistImagenesEnemigos() {
  const dl = document.getElementById("dlImgEnemigos");
  if (!dl) return;
  const rutas = new Set([CARPETA_ENEMIGOS]);
  (state.CRIATURAS_CUSTOM || []).forEach((c) => {
    if (c?.imgCombate) rutas.add(normalizarRutaEnemigo(c.imgCombate));
    if (c?.imgHuir) rutas.add(normalizarRutaEnemigo(c.imgHuir));
    if (c?.imgVencido || c?.imgDerrotado) rutas.add(normalizarRutaEnemigo(c.imgVencido || c.imgDerrotado));
  });
  Object.values(state.ENEMIGOS_POR_ZONA || {}).forEach((arr) => {
    if (!Array.isArray(arr)) return;
    arr.forEach((en) => {
      if (en?.imgCombate) rutas.add(normalizarRutaEnemigo(en.imgCombate));
      if (en?.imgHuir) rutas.add(normalizarRutaEnemigo(en.imgHuir));
      if (en?.imgVencido || en?.imgDerrotado) rutas.add(normalizarRutaEnemigo(en.imgVencido || en.imgDerrotado));
    });
  });
  dl.innerHTML = Array.from(rutas)
    .filter(Boolean)
    .map((r) => '<option value="' + escapeHtmlLocal(r) + '"></option>')
    .join("");
}

function buscarCriaturaEnCatalogo(idCriatura, zonaOpcional) {
  const cat = construirCatalogoCriaturas();
  if (zonaOpcional) {
    const exacta = cat.find((c) => c.id === idCriatura && c.zona === zonaOpcional);
    if (exacta) return exacta;
  }
  return cat.find((c) => c.id === idCriatura) || null;
}

function sincronizarCombateActivoConCriatura(criatura) {
  if (!criatura || typeof window === "undefined") return;
  const targets = [
    state?.combate,
    state?.combateActual,
    state?.enemigoActivo,
    state?.estadoCombate,
    window.combateActual,
    window.enemigoActivo
  ].filter((obj) => obj && typeof obj === "object");

  targets.forEach((obj) => {
    const en = obj.enemigo && typeof obj.enemigo === "object" ? obj.enemigo : obj;
    const mismoId = en.id && String(en.id) === String(criatura.id);
    const mismoNombre = en.nombre && String(en.nombre).toLowerCase() === String(criatura.nombre).toLowerCase();
    if (!mismoId && !mismoNombre) return;
    const venc = criatura.imgVencido || criatura.imgDerrotado || en.imgVencido || en.imgDerrotado || "";
    en.img = criatura.imgCombate || en.img || "";
    en.imgCombate = criatura.imgCombate || en.imgCombate || "";
    en.imgHuir = criatura.imgHuir || en.imgHuir || "";
    en.imgVencido = venc;
    en.imgDerrotado = venc;
    en.imgFrameA = criatura.imgCombate || en.imgFrameA || "";
    en.imgFrameB = criatura.imgHuir || en.imgHuir || "";
  });

  if (typeof window.actualizarArteCombate === "function") {
    try { window.actualizarArteCombate(criatura); } catch (_) {}
  }
  if (typeof window.pintarCombate === "function") {
    try { window.pintarCombate(); } catch (_) {}
  }
}

export function clonarCriaturaComoPlantilla(idCriatura, zonaOrigen) {
  const base = buscarCriaturaEnCatalogo(idCriatura, zonaOrigen);
  if (!base) return;

  const filtroZona = String(document.getElementById("filtroZonaCriaturasAdmin")?.value || "");
  const zonaActualJugador = String(state.yo?.zona || "");
  const zonaDestino =
    (filtroZona && filtroZona !== "todas" && filtroZona !== base.zona)
      ? filtroZona
      : ((zonaActualJugador && zonaActualJugador !== base.zona && ZONAS[zonaActualJugador])
          ? zonaActualJugador
          : (base.zona || "bosque"));

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal("criaturaEditId", "");
  setVal("criaturaNombre", base.nombre);
  setVal("criaturaZona", zonaDestino);
  setVal("criaturaMomentoDia", normalizarMomentoDiaCriatura(base.momentoDia || base.horario));
  setVal("criaturaElemento", base.elemento || "neutro");
  setVal("criaturaRango", base.rangoNivel || "Nv. 1-5");
  setVal("criaturaHp", base.hpBase || 40);
  setVal("criaturaAtk", base.atkBase || 8);
  setVal("criaturaDef", base.defBase || 3);
  setVal("criaturaAgi", base.agiBase ?? base.agilidadBase ?? base.agilidad ?? 10);
  setVal("criaturaXp", base.xpBase || 25);
  setVal("criaturaOro", base.oroBase || 10);
  setVal("criaturaSvg", base.svgArte || "👾");
  setVal("criaturaImgCombate", base.imgCombate || "");
  setVal("criaturaImgHuir", base.imgHuir || "");
  setVal("criaturaImgVencido", base.imgVencido || base.imgDerrotado || "");
  renderizarFilasDropsDom(base.drops);
  actualizarPreviewImgsCriatura();
  logMensajeLocal(
    "Admin Criaturas",
    "Plantilla clonada desde <strong>" + escapeHtmlLocal(base.nombre) + "</strong> para <strong>" + escapeHtmlLocal(zonaDestino) + "</strong>. Pulsa «Guardar criatura» para confirmar."
  );
}

export function cargarCriaturaParaEditar(idCriatura, zonaOrigen) {
  const base = buscarCriaturaEnCatalogo(idCriatura, zonaOrigen);
  if (!base) return;

  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal("criaturaEditId", base.id);
  setVal("criaturaNombre", base.nombre);
  const ambBase = normalizarAmbitoZonaCriatura(base.zona, base.ambitoZona, base.region);
  setVal("criaturaAmbitoZona", ambBase.ambito);
  setVal("criaturaRegionMacro", ambBase.region);
  setVal("criaturaZona", ambBase.ambito === "region" ? "bosque" : (base.zona || "bosque"));
  if (typeof window !== "undefined" && typeof window.__adminCriaturas?.syncAmbitoUi === "function") {
    window.__adminCriaturas.syncAmbitoUi();
  }
  setVal("criaturaMomentoDia", normalizarMomentoDiaCriatura(base.momentoDia || base.horario));
  setVal("criaturaElemento", base.elemento || "neutro");
  setVal("criaturaRango", base.rangoNivel || "Nv. 1-5");
  setVal("criaturaHp", base.hpBase || 40);
  setVal("criaturaAtk", base.atkBase || 8);
  setVal("criaturaDef", base.defBase || 3);
  setVal("criaturaAgi", base.agiBase ?? base.agilidadBase ?? base.agilidad ?? 10);
  setVal("criaturaXp", base.xpBase || 25);
  setVal("criaturaOro", base.oroBase || 10);
  setVal("criaturaSvg", base.svgArte || "👾");
  setVal("criaturaImgCombate", base.imgCombate || "");
  setVal("criaturaImgHuir", base.imgHuir || "");
  setVal("criaturaImgVencido", base.imgVencido || base.imgDerrotado || "");
  renderizarFilasDropsDom(base.drops);
  actualizarPreviewImgsCriatura();
}

export function guardarCriaturaCatalogoAdmin() {
  asegurarEstadoCriaturas();
  const nombre = String(document.getElementById("criaturaNombre")?.value || "").trim();
  if (!nombre) return;

  const editId = String(document.getElementById("criaturaEditId")?.value || "").trim();
  const id = editId || ("mob_" + nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now().toString(36).slice(-4));
  const ambitoZonaRaw = String(document.getElementById("criaturaAmbitoZona")?.value || "pieza");
  const regionMacroRaw = String(document.getElementById("criaturaRegionMacro")?.value || "bosque");
  const piezaRaw = String(document.getElementById("criaturaZona")?.value || "bosque");
  const ambInfo = normalizarAmbitoZonaCriatura(
    ambitoZonaRaw === "region" ? ("region:" + regionMacroRaw) : piezaRaw,
    ambitoZonaRaw,
    regionMacroRaw
  );
  const zona = ambInfo.zona;

  const prevCustom = state.CRIATURAS_CUSTOM.find(
    (c) => c && String(c.id) === id && String(c.zona || "bosque") === zona
  ) || state.CRIATURAS_CUSTOM.find((c) => c && String(c.id) === id) || null;
  const prevZonaEntry = Array.isArray(state.ENEMIGOS_POR_ZONA[zona])
    ? (state.ENEMIGOS_POR_ZONA[zona].find((e) => e && String(e.id) === id) || null)
    : null;

  const rawCombate = String(document.getElementById("criaturaImgCombate")?.value || "").trim();
  const rawHuir = String(document.getElementById("criaturaImgHuir")?.value || "").trim();
  const rawVencido = String(document.getElementById("criaturaImgVencido")?.value || "").trim();

  const imgCombate = rawCombate
    ? normalizarRutaEnemigo(rawCombate)
    : normalizarRutaEnemigo(prevCustom?.imgCombate || prevCustom?.img || prevZonaEntry?.imgCombate || prevZonaEntry?.img || "");
  const imgHuir = rawHuir
    ? normalizarRutaEnemigo(rawHuir)
    : normalizarRutaEnemigo(prevCustom?.imgHuir || prevZonaEntry?.imgHuir || "");
  const imgVencido = rawVencido
    ? normalizarRutaEnemigo(rawVencido)
    : normalizarRutaEnemigo(prevCustom?.imgVencido || prevCustom?.imgDerrotado || prevZonaEntry?.imgVencido || prevZonaEntry?.imgDerrotado || "");

  const criatura = {
    id,
    nombre,
    zona,
    ambitoZona: ambInfo.ambito,
    region: ambInfo.region,
    momentoDia: normalizarMomentoDiaCriatura(
      document.getElementById("criaturaMomentoDia")?.value || prevCustom?.momentoDia || prevZonaEntry?.momentoDia || "siempre"
    ),
    elemento: String(document.getElementById("criaturaElemento")?.value || "neutro"),
    rangoNivel: String(document.getElementById("criaturaRango")?.value || "Nv. 1-5").trim(),
    hpBase: Math.max(1, Number(document.getElementById("criaturaHp")?.value) || 40),
    atkBase: Math.max(0, Number(document.getElementById("criaturaAtk")?.value) || 8),
    defBase: Math.max(0, Number(document.getElementById("criaturaDef")?.value) || 3),
    agiBase: Math.max(1, Number(document.getElementById("criaturaAgi")?.value) || 10),
    agilidadBase: Math.max(1, Number(document.getElementById("criaturaAgi")?.value) || 10),
    agilidad: Math.max(1, Number(document.getElementById("criaturaAgi")?.value) || 10),
    xpBase: Math.max(0, Number(document.getElementById("criaturaXp")?.value) || 25),
    oroBase: Math.max(0, Number(document.getElementById("criaturaOro")?.value) || 10),
    svgArte: String(document.getElementById("criaturaSvg")?.value || "👾").trim() || "👾",
    img: imgCombate,
    imgCombate,
    imgHuir,
    imgVencido,
    imgDerrotado: imgVencido,
    imgFrameA: imgCombate,
    imgFrameB: imgHuir,
    drops: leerDropsDesdeDom(),
    esCustom: true
  };

  const idxCustom = state.CRIATURAS_CUSTOM.findIndex(
    (c) => c && String(c.id) === id && String(c.zona || "bosque") === zona
  );
  if (idxCustom >= 0) state.CRIATURAS_CUSTOM[idxCustom] = criatura;
  else state.CRIATURAS_CUSTOM.push(criatura);

  registrarCriaturaEnZona(criatura);
  const editInp = document.getElementById("criaturaEditId");
  if (editInp) editInp.value = criatura.id;
  const combInp = document.getElementById("criaturaImgCombate");
  if (combInp) combInp.value = imgCombate;
  const huirInp = document.getElementById("criaturaImgHuir");
  if (huirInp) huirInp.value = imgHuir;
  const vencInp = document.getElementById("criaturaImgVencido");
  if (vencInp) vencInp.value = imgVencido;

  guardarPartida();
  if (typeof window !== "undefined" && typeof window.guardarEnemigosMundoDb === "function") {
    try { window.guardarEnemigosMundoDb(); } catch (_) {}
  }
  sincronizarCombateActivoConCriatura(criatura);
  sincronizarDatalistImagenesEnemigos();
  actualizarPreviewImgsCriatura();
  renderizarCatalogoCriaturasAdmin();
  pintarTodoLocal();
  logMensajeLocal("Admin Criaturas", "Criatura <strong>" + escapeHtmlLocal(nombre) + "</strong> guardada en <strong>" + escapeHtmlLocal(zona) + "</strong>.");
}


export function eliminarCriaturaCatalogoAdmin(idCriatura, zonaOrigen) {
  asegurarEstadoCriaturas();
  const idStr = String(idCriatura || "").trim();
  if (!idStr) return;
  const zonaStr = String(zonaOrigen || "").trim();

  const antesCustom = state.CRIATURAS_CUSTOM.length;
  state.CRIATURAS_CUSTOM = state.CRIATURAS_CUSTOM.filter((c) => {
    if (!c) return false;
    const mismoId = String(c.id) === idStr;
    if (!mismoId) return true;
    if (!zonaStr) return false;
    return String(c.zona || "bosque") !== zonaStr;
  });

  let borradosZona = 0;
  Object.keys(state.ENEMIGOS_POR_ZONA || {}).forEach((zKey) => {
    const arr = state.ENEMIGOS_POR_ZONA[zKey];
    if (!Array.isArray(arr)) return;
    const prevLen = arr.length;
    state.ENEMIGOS_POR_ZONA[zKey] = arr.filter((en) => {
      if (!en) return false;
      const mismoId = String(en.id) === idStr;
      if (!mismoId) return true;
      if (!zonaStr) return false;
      return String(en.zona || zKey) !== zonaStr && zKey !== zonaStr;
    });
    borradosZona += Math.max(0, prevLen - state.ENEMIGOS_POR_ZONA[zKey].length);
  });

  if (Array.isArray(state.SPAWNS_CRIATURAS_CUSTOM)) {
    state.SPAWNS_CRIATURAS_CUSTOM = state.SPAWNS_CRIATURAS_CUSTOM.filter(
      (s) => s && String(s.criaturaId || s.id || "") !== idStr
    );
  }
  if (Array.isArray(state.SPAWNS_ZONA)) {
    state.SPAWNS_ZONA = state.SPAWNS_ZONA.filter(
      (s) => s && String(s.criaturaId || s.id || "") !== idStr
    );
  }

  if (!state.CRIATURAS_DELETED || typeof state.CRIATURAS_DELETED !== "object") {
    state.CRIATURAS_DELETED = {};
  }
  const tsBorrado = Date.now();
  state._enemigosUltBorradoTs = tsBorrado;
  if (zonaStr) {
    state.CRIATURAS_DELETED[zonaStr + "::" + idStr] = tsBorrado;
  } else {
    state.CRIATURAS_DELETED[idStr] = tsBorrado;
  }

  const editIdEl = document.getElementById("criaturaEditId");
  if (editIdEl && String(editIdEl.value) === idStr) {
    if (typeof window !== "undefined" && typeof window.__adminCriaturas?.nueva === "function") {
      window.__adminCriaturas.nueva();
    }
  }

  guardarPartida();
  if (typeof window !== "undefined" && typeof window.guardarEnemigosMundoDb === "function") {
    try { window.guardarEnemigosMundoDb(); } catch (_) {}
  }
  renderizarCatalogoCriaturasAdmin();
  pintarTodoLocal();
  logMensajeLocal(
    "Admin Criaturas",
    "Criatura <strong>" + escapeHtmlLocal(idStr) + "</strong> eliminada (custom: " +
      Math.max(0, antesCustom - state.CRIATURAS_CUSTOM.length) + ", zonas: " + borradosZona + ")."
  );
}

export function limpiarDuplicadosCriaturasAdmin() {
  asegurarEstadoCriaturas();
  let eliminadosCustom = 0;
  let eliminadosZonas = 0;

  // 1) Deduplicar CRIATURAS_CUSTOM por clave zona::id (y si hay heredadasDeRegion, quitarlas)
  const seenCustom = new Set();
  const customLimpio = [];
  (state.CRIATURAS_CUSTOM || []).forEach((c) => {
    if (!c || !c.id) return;
    const amb = normalizarAmbitoZonaCriatura(c.zona, c.ambitoZona, c.region);
    if (c.heredadaDeRegion) {
      eliminadosCustom += 1;
      return;
    }
    const clave = amb.zona + "::" + String(c.id);
    if (seenCustom.has(clave)) {
      eliminadosCustom += 1;
      return;
    }
    seenCustom.add(clave);
    customLimpio.push(Object.assign({}, c, { zona: amb.zona, ambitoZona: amb.ambito, region: amb.region }));
  });
  state.CRIATURAS_CUSTOM = customLimpio;

  // 2) Recoger IDs que existen en region:<reg> para quitar copias duplicadas en piezas 20x20
  const idsPorRegion = new Map();
  Object.keys(state.ENEMIGOS_POR_ZONA || {}).forEach((zKey) => {
    if (!String(zKey).startsWith("region:")) return;
    const reg = obtenerRegionMacroZona(zKey);
    const arr = Array.isArray(state.ENEMIGOS_POR_ZONA[zKey]) ? state.ENEMIGOS_POR_ZONA[zKey] : [];
    const set = idsPorRegion.get(reg) || new Set();
    arr.forEach((en) => { if (en && en.id) set.add(String(en.id)); });
    idsPorRegion.set(reg, set);
  });

  // 3) Deduplicar cada zona en ENEMIGOS_POR_ZONA
  Object.keys(state.ENEMIGOS_POR_ZONA || {}).forEach((zKey) => {
    const arr = state.ENEMIGOS_POR_ZONA[zKey];
    if (!Array.isArray(arr)) return;
    const regDePieza = obtenerRegionMacroZona(zKey);
    const idsRegionDePieza = (!String(zKey).startsWith("region:") && idsPorRegion.get(regDePieza)) || null;
    const seen = new Set();
    const limpio = [];
    arr.forEach((en) => {
      if (!en || !en.id) return;
      const idStr = String(en.id);
      if (en.heredadaDeRegion || (idsRegionDePieza && idsRegionDePieza.has(idStr))) {
        eliminadosZonas += 1;
        return;
      }
      if (seen.has(idStr)) {
        eliminadosZonas += 1;
        return;
      }
      seen.add(idStr);
      limpio.push(en);
    });
    state.ENEMIGOS_POR_ZONA[zKey] = limpio;
  });

  guardarPartida();
  if (typeof window !== "undefined" && typeof window.guardarEnemigosMundoDb === "function") {
    try { window.guardarEnemigosMundoDb(); } catch (_) {}
  }
  renderizarCatalogoCriaturasAdmin();
  pintarTodoLocal();
  logMensajeLocal(
    "Admin Criaturas",
    "Duplicados eliminados (custom: " + eliminadosCustom + ", zonas: " + eliminadosZonas + ")."
  );
}

export function colocarSpawnCriaturaEnZona() {
  asegurarEstadoCriaturas();
  const criaturaId = String(document.getElementById("spawnCriaturaSelect")?.value || "").trim();
  const zona = String(document.getElementById("spawnZonaSelect")?.value || state.yo?.zona || "bosque");
  const x = Math.max(0, Math.min(19, parseInt(document.getElementById("spawnX")?.value, 10) || 0));
  const y = Math.max(0, Math.min(19, parseInt(document.getElementById("spawnY")?.value, 10) || 0));
  if (!criaturaId) return;

  const cat = construirCatalogoCriaturas();
  const base = cat.find((c) => c.id === criaturaId);
  if (!base) return;

  const spawn = {
    id: "sp_" + Date.now().toString(36),
    criaturaId: base.id,
    nombre: base.nombre,
    zona,
    x,
    y
  };
  state.SPAWNS_CRIATURAS_CUSTOM.push(spawn);
  if (!Array.isArray(state.SPAWNS_ZONA)) state.SPAWNS_ZONA = [];
  state.SPAWNS_ZONA.push(spawn);

  guardarPartida();
  if (typeof window !== "undefined" && typeof window.guardarEnemigosMundoDb === "function") {
    try { window.guardarEnemigosMundoDb(); } catch (_) {}
  }
  renderizarSpawnsCriaturasAdmin();
  pintarTodoLocal();
  logMensajeLocal("Admin Criaturas", "Spawn de <strong>" + escapeHtmlLocal(base.nombre) + "</strong> colocado en " + escapeHtmlLocal(zona) + " (" + x + "," + y + ").");
}

export function eliminarSpawnCriatura(spawnId) {
  asegurarEstadoCriaturas();
  state.SPAWNS_CRIATURAS_CUSTOM = state.SPAWNS_CRIATURAS_CUSTOM.filter((s) => s.id !== spawnId);
  if (Array.isArray(state.SPAWNS_ZONA)) {
    state.SPAWNS_ZONA = state.SPAWNS_ZONA.filter((s) => s.id !== spawnId);
  }
  guardarPartida();
  renderizarSpawnsCriaturasAdmin();
  pintarTodoLocal();
}

export function renderizarSpawnsCriaturasAdmin() {
  const cont = document.getElementById("listaSpawnsCriaturasAdmin");
  if (!cont) return;
  asegurarEstadoCriaturas();
  const spawns = state.SPAWNS_CRIATURAS_CUSTOM;
  if (!spawns.length) {
    cont.innerHTML = '<div class="muted" style="font-size:12px;">No hay spawns personalizados colocados.</div>';
    return;
  }
  cont.innerHTML = spawns.map((sp) => (
    '<div class="shop-item" style="padding:6px 8px;">' +
      '<span><strong>' + escapeHtmlLocal(sp.nombre || sp.criaturaId) + '</strong> · <span class="muted">' + escapeHtmlLocal(sp.zona) + ' (' + sp.x + ',' + sp.y + ')</span></span>' +
      '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.eliminarSpawn(\'' + escapeHtmlLocal(sp.id) + '\')">Quitar</button>' +
    '</div>'
  )).join("");
}

export function renderizarCatalogoCriaturasAdmin() {
  const cont = document.getElementById("listaCatalogoCriaturasAdmin");
  const selSpawn = document.getElementById("spawnCriaturaSelect");
  if (!cont) return;

  const filtroZona = String(document.getElementById("filtroZonaCriaturasAdmin")?.value || "todas");
  const filtroMomento = String(document.getElementById("filtroMomentoCriaturasAdmin")?.value || "todos");
  const filtroTexto = String(document.getElementById("filtroTextoCriaturasAdmin")?.value || "").trim().toLowerCase();

  const catalogo = construirCatalogoCriaturas();
  if (selSpawn) {
    const prev = selSpawn.value;
    selSpawn.innerHTML = catalogo.map((c) => (
      '<option value="' + escapeHtmlLocal(c.id) + '">' + escapeHtmlLocal(c.nombre + " (" + c.zona + ")") + '</option>'
    )).join("");
    if (prev && catalogo.some((c) => c.id === prev)) selSpawn.value = prev;
  }

  const filtradas = catalogo.filter((c) => {
    if (filtroZona !== "todas" && c.zona !== filtroZona) return false;
    if (filtroMomento !== "todos" && normalizarMomentoDiaCriatura(c.momentoDia || c.horario) !== filtroMomento) return false;
    if (filtroTexto && !String(c.nombre).toLowerCase().includes(filtroTexto) && !String(c.elemento).toLowerCase().includes(filtroTexto)) {
      return false;
    }
    return true;
  });

  if (!filtradas.length) {
    cont.innerHTML = '<div class="muted" style="padding:8px;">No hay criaturas que coincidan con el filtro.</div>';
    return;
  }

  cont.innerHTML = filtradas.map((c) => {
    const dropsResumen = (c.drops || []).map((d) => {
      const rng = d.min !== d.max ? (" x" + d.min + "-" + d.max) : (d.min > 1 ? (" x" + d.min) : "");
      return d.item + rng + (d.garantizado ? " [Garant.]" : (" [" + d.chance + "%]"));
    }).join(", ");
    const thumbHtml = c.imgCombate
      ? '<img src="' + escapeHtmlLocal(c.imgCombate) + '" alt="' + escapeHtmlLocal(c.nombre) + '" onerror="this.style.display=\'none\'" style="width:36px;height:36px;object-fit:contain;border-radius:6px;border:1px solid #2c3e5e;background:#090d16;flex-shrink:0;" />'
      : '';
    return (
      '<div class="shop-item" style="align-items:flex-start;gap:8px;">' +
        '<div class="row" style="align-items:flex-start;gap:8px;">' +
          thumbHtml +
          '<div>' +
            '<strong>' + escapeHtmlLocal(c.svgArte) + ' ' + escapeHtmlLocal(c.nombre) + '</strong> ' +
            '<span class="pill" style="font-size:10px;">' + escapeHtmlLocal(c.zona) + '</span> ' +
            '<span class="pill" style="font-size:10px;">' + escapeHtmlLocal(etiquetaMomentoDia(c.momentoDia || c.horario)) + '</span> ' +
            '<span class="muted" style="font-size:11px;">' + escapeHtmlLocal(c.elemento + " · " + c.rangoNivel + " · HP " + c.hpBase + " · ATK " + c.atkBase + " · AGI " + (c.agiBase ?? c.agilidadBase ?? c.agilidad ?? 10) + " · XP " + c.xpBase) + '</span>' +
            '<div class="muted" style="font-size:11px;margin-top:2px;">Drops: ' + escapeHtmlLocal(dropsResumen || "Sin drops") + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="row" style="gap:4px;flex-shrink:0;">' +
          '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.clonar(\'' + escapeHtmlLocal(c.id) + '\', \'' + escapeHtmlLocal(c.zona) + '\')">Duplicar</button>' +
          '<button type="button" class="mini-btn main" onclick="window.__adminCriaturas.editar(\'' + escapeHtmlLocal(c.id) + '\', \'' + escapeHtmlLocal(c.zona) + '\')">Editar</button>' +
          '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.borrar(\'' + escapeHtmlLocal(c.id) + '\', \'' + escapeHtmlLocal(c.zona) + '\')" title="Borrar criatura">Borrar</button>' +
        '</div>' +
      '</div>'
    );
  }).join("");
}

export function montarPanelCriaturasAdmin() {
  if (typeof document === "undefined") return;
  const host = document.getElementById("panelCriaturasAdminHost") || document.getElementById("adminMasterPanel") || document.getElementById("panelMaster");
  if (!host) return;
  let box = document.getElementById("panelCriaturasAdminBox");
  if (!box) {
    const zonas = obtenerZonasDisponibles().filter((z) => !String(z).startsWith("region:"));
    const regiones = obtenerRegionesMacroDisponibles();
    const optsZona = zonas.map((z) => '<option value="' + escapeHtmlLocal(z) + '">' + escapeHtmlLocal(ZONAS[z]?.nombre || z) + '</option>').join("");
    const optsRegion = regiones.map((r) => '<option value="' + escapeHtmlLocal(r) + '">Zona: ' + escapeHtmlLocal(r.charAt(0).toUpperCase() + r.slice(1)) + '</option>').join("");
    box = document.createElement("div");
    box.id = "panelCriaturasAdminBox";
    box.className = "card";
    box.style.marginTop = "12px";
    box.innerHTML =
      '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<h4 class="accent" style="margin:0;">Catálogo y Editor de Criaturas (Multizona)</h4>' +
        '<div class="row" style="gap:6px;">' +
          '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.limpiarDuplicados()" title="Elimina duplicados y copias heredadas en piezas">Limpiar duplicados</button>' +
          '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.nueva()">+ Nueva plantilla</button>' +
        '</div>' +
      '</div>' +
      '<div class="row" style="gap:6px;margin-bottom:8px;flex-wrap:wrap;">' +
        '<select id="filtroZonaCriaturasAdmin"><option value="todas">Todas las zonas</option>' + optsZona + '</select>' +
        '<select id="filtroMomentoCriaturasAdmin"><option value="todos">Todos los horarios</option><option value="siempre">Día y noche</option><option value="dia">Solo día</option><option value="noche">Solo noche</option></select>' +
        '<input id="filtroTextoCriaturasAdmin" type="text" placeholder="Buscar criatura o elemento..." style="flex:1;min-width:160px;" />' +
      '</div>' +
      '<div id="listaCatalogoCriaturasAdmin" style="max-height:240px;overflow-y:auto;margin-bottom:10px;"></div>' +
      '<div style="border-top:1px solid #2c3e5e;padding-top:10px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">' +
        '<input type="hidden" id="criaturaEditId" />' +
        '<input id="criaturaNombre" type="text" placeholder="Nombre criatura" />' +
        '<div style="display:flex;gap:4px;grid-column:span 2;">' +
          '<select id="criaturaAmbitoZona" onchange="window.__adminCriaturas.syncAmbitoUi()" title="Asignar a pieza 20x20 o a toda la Zona macro">' +
            '<option value="pieza">Pieza 20x20</option>' +
            '<option value="region">Zona (toda la región)</option>' +
          '</select>' +
          '<select id="criaturaRegionMacro" class="hidden" style="flex:1;">' + optsRegion + '</select>' +
          '<select id="criaturaZona" style="flex:1;">' + optsZona + '</select>' +
        '</div>' +
        '<select id="criaturaMomentoDia" title="Horario de aparición"><option value="siempre">Día y noche</option><option value="dia">Solo día</option><option value="noche">Solo noche</option></select>' +
        '<input id="criaturaElemento" type="text" placeholder="Elemento (fuego, hielo...)" />' +
        '<input id="criaturaRango" type="text" placeholder="Rango (Nv. 1-5)" />' +
        '<input id="criaturaHp" type="number" placeholder="HP base" value="40" />' +
        '<input id="criaturaAtk" type="number" placeholder="ATK base" value="8" />' +
        '<input id="criaturaDef" type="number" placeholder="DEF base" value="3" />' +
        '<input id="criaturaAgi" type="number" min="1" placeholder="AGI base" title="Agilidad base (iniciativa en combate)" value="10" />' +
        '<input id="criaturaXp" type="number" placeholder="XP base" value="25" />' +
        '<input id="criaturaOro" type="number" placeholder="Oro base" value="10" />' +
        '<input id="criaturaSvg" type="text" placeholder="Emoji / Arte" value="👾" />' +
        '<div style="grid-column:1/-1;display:grid;grid-template-columns:repeat(3,1fr) auto;gap:8px;align-items:center;">' +
          '<input id="criaturaImgCombate" type="text" list="dlImgEnemigos" placeholder="Img combate (img/enemigos/lobo.png)" />' +
          '<input id="criaturaImgHuir" type="text" list="dlImgEnemigos" placeholder="Img huir / alerta (img/enemigos/lobo_huir.png)" />' +
          '<input id="criaturaImgVencido" type="text" list="dlImgEnemigos" placeholder="Img vencido (img/enemigos/lobo_vencido.png)" />' +
          '<div class="row" style="gap:6px;align-items:center;">' +
            '<img id="prevImgCombate" alt="Combate" style="width:38px;height:38px;object-fit:contain;border-radius:6px;border:1px solid #2c3e5e;background:#090d16;display:none;" />' +
            '<img id="prevImgHuir" alt="Huir" style="width:38px;height:38px;object-fit:contain;border-radius:6px;border:1px solid #2c3e5e;background:#090d16;display:none;" />' +
            '<img id="prevImgVencido" alt="Vencido" style="width:38px;height:38px;object-fit:contain;border-radius:6px;border:1px solid #2c3e5e;background:#090d16;display:none;" />' +
          '</div>' +
        '</div>' +
        '<datalist id="dlImgEnemigos"><option value="img/enemigos/"></option></datalist>' +
        '<div style="grid-column:1/-1;">' +
          '<div class="row" style="justify-content:space-between;align-items:center;margin-bottom:4px;">' +
            '<span class="muted" style="font-size:11px;">Drops independientes (Ítem · Mín · Máx · % · Garant.)</span>' +
            '<button type="button" class="mini-btn" onclick="window.__adminCriaturas.addDropRow()">+ Añadir drop</button>' +
          '</div>' +
          '<div id="criaturaDropsRows"></div>' +
        '</div>' +
        '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;">' +
          '<button type="button" class="mini-btn main" onclick="window.__adminCriaturas.guardar()">Guardar criatura</button>' +
        '</div>' +
      '</div>' +
      '<div style="border-top:1px solid #2c3e5e;padding-top:10px;margin-top:10px;">' +
        '<div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px;">Colocar spawn en cualquier zona y casilla 20x20</div>' +
        '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
          '<select id="spawnCriaturaSelect" style="flex:1;min-width:160px;"></select>' +
          '<select id="spawnZonaSelect">' + optsZona + '</select>' +
          '<input id="spawnX" type="number" min="0" max="19" value="5" style="width:68px;" />' +
          '<input id="spawnY" type="number" min="0" max="19" value="5" style="width:68px;" />' +
          '<button type="button" class="mini-btn main" onclick="window.__adminCriaturas.colocarSpawn()">Colocar spawn</button>' +
        '</div>' +
        '<div id="listaSpawnsCriaturasAdmin"></div>' +
      '</div>';
    host.appendChild(box);

    document.getElementById("filtroZonaCriaturasAdmin")?.addEventListener("change", renderizarCatalogoCriaturasAdmin);
    document.getElementById("filtroMomentoCriaturasAdmin")?.addEventListener("change", renderizarCatalogoCriaturasAdmin);
    document.getElementById("filtroTextoCriaturasAdmin")?.addEventListener("input", renderizarCatalogoCriaturasAdmin);
    document.getElementById("criaturaImgCombate")?.addEventListener("input", actualizarPreviewImgsCriatura);
    document.getElementById("criaturaImgHuir")?.addEventListener("input", actualizarPreviewImgsCriatura);
    document.getElementById("criaturaImgVencido")?.addEventListener("input", actualizarPreviewImgsCriatura);
    renderizarFilasDropsDom([]);
  }

  sincronizarDatalistImagenesEnemigos();
  actualizarPreviewImgsCriatura();
  renderizarCatalogoCriaturasAdmin();
  renderizarSpawnsCriaturasAdmin();
}

export function sincronizarCriaturasEnEstado() {
  asegurarEstadoCriaturas();
  const custom = Array.isArray(state.CRIATURAS_CUSTOM) ? state.CRIATURAS_CUSTOM : [];
  custom.forEach((c) => {
    if (c && c.id && c.nombre) {
      registrarCriaturaEnZona(c);
    }
  });
}

export function resolverDropsCriatura(enemigo, opciones = {}) {
  if (!enemigo || typeof enemigo !== "object") {
    return { entregados: [], omitidosPorPeso: [] };
  }
  const opts = (opciones && typeof opciones === "object") ? opciones : {};
  const jugador = opts.jugador || (state && state.yo) || null;
  const aplicarMochila = Boolean(opts.aplicarMochila);
  const suerte = Math.max(1, Number(opts.suerte ?? jugador?.atributos?.suerte ?? 1) || 1);
  const bonoSuerte = Math.min(20, (suerte - 1) * 0.15);

  const dropsRaw = Array.isArray(enemigo.drops) && enemigo.drops.length
    ? enemigo.drops
    : (Array.isArray(enemigo.dropsPosibles) ? enemigo.dropsPosibles : []);
  const entregados = [];

  dropsRaw.forEach((raw) => {
    const entry = normalizarDropEntry(raw);
    if (!entry || !entry.item) return;
    const chanceEfectiva = entry.garantizado ? 100 : Math.min(100, entry.chance + bonoSuerte);
    const tirada = Math.random() * 100;
    if (entry.garantizado || tirada <= chanceEfectiva) {
      const cant = entry.min === entry.max
        ? entry.min
        : (entry.min + Math.floor(Math.random() * (entry.max - entry.min + 1)));
      entregados.push({
        item: entry.item,
        cantidad: Math.max(1, cant),
        garantizado: entry.garantizado
      });
    }
  });

  if (!entregados.length && enemigo.dropGarantizadoOProb) {
    entregados.push({
      item: String(enemigo.dropGarantizadoOProb),
      cantidad: 1,
      garantizado: false
    });
  }

  if (aplicarMochila && jugador) {
    if (!Array.isArray(jugador.mochila)) jugador.mochila = [];
    entregados.forEach((d) => {
      for (let i = 0; i < d.cantidad; i++) {
        jugador.mochila.push(d.item);
      }
    });
  }

  return {
    entregados,
    omitidosPorPeso: []
  };
}

if (typeof window !== "undefined") {
  window.__adminCriaturas = {
    syncAmbitoUi: () => {
      const amb = document.getElementById("criaturaAmbitoZona")?.value || "pieza";
      const selPieza = document.getElementById("criaturaZona");
      const selRegion = document.getElementById("criaturaRegionMacro");
      if (selPieza) selPieza.classList.toggle("hidden", amb === "region");
      if (selRegion) selRegion.classList.toggle("hidden", amb !== "region");
    },
    clonar: clonarCriaturaComoPlantilla,
    editar: cargarCriaturaParaEditar,
    borrar: eliminarCriaturaCatalogoAdmin,
    limpiarDuplicados: limpiarDuplicadosCriaturasAdmin,
    guardar: guardarCriaturaCatalogoAdmin,
    colocarSpawn: colocarSpawnCriaturaEnZona,
    eliminarSpawn: eliminarSpawnCriatura,
    nueva: () => {
      const idEl = document.getElementById("criaturaEditId");
      if (idEl) idEl.value = "";
      const mEl = document.getElementById("criaturaMomentoDia");
      if (mEl) mEl.value = "siempre";
      const nEl = document.getElementById("criaturaNombre");
      if (nEl) nEl.value = "";
      const agiEl = document.getElementById("criaturaAgi");
      if (agiEl) agiEl.value = "10";
      const combEl = document.getElementById("criaturaImgCombate");
      if (combEl) combEl.value = "";
      const huirEl = document.getElementById("criaturaImgHuir");
      if (huirEl) huirEl.value = "";
      const vencEl = document.getElementById("criaturaImgVencido");
      if (vencEl) vencEl.value = "";
      renderizarFilasDropsDom([]);
      actualizarPreviewImgsCriatura();
    },
    addDropRow: () => {
      const actuales = leerDropsDesdeDom();
      actuales.push({ item: "", min: 1, max: 1, chance: 50, garantizado: false });
      renderizarFilasDropsDom(actuales);
    }
  };
  window.montarPanelCriaturasAdmin = montarPanelCriaturasAdmin;
  window.sincronizarCriaturasEnEstado = sincronizarCriaturasEnEstado;
}
