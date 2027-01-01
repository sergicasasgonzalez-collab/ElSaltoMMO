import { ZONAS } from "./data.js";
import {
  calcularVidaMaxima,
  esPerfilAdminAutorizado,
  state
} from "./state.js";
import {
  guardarEdicionesMapa,
  guardarEnemigosMundoDb,
  guardarPartida,
  sincronizarArteDesdeEdiciones
} from "./db.js";
import {
  esCasaEntrable,
  puertaDeCasa,
  tipoCasilla
} from "./combat.js";
import {
  editarItemCatalogoAdmin,
  montarPanelCatalogoAdmin,
  refrescarListaCatalogoAdmin
} from "./admin_catalogo.js";
import {
  montarPanelCriaturasAdmin,
  sincronizarCriaturasEnEstado
} from "./admin_criaturas.js";

if (typeof window !== "undefined") {
  window.editarItemCatalogoAdmin = editarItemCatalogoAdmin;
  window.refrescarListaCatalogoAdmin = refrescarListaCatalogoAdmin;
}

let _ultimoKeyCargadoAdmin = "";

function escapeHtmlAdmin(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizarMomentoDiaAdmin(raw) {
  const v = String(raw || "siempre").trim().toLowerCase();
  if (v === "dia" || v === "día" || v === "day") return "dia";
  if (v === "noche" || v === "night") return "noche";
  return "siempre";
}


function obtenerRegionMacroAdmin(zId) {
  const key = String(zId || "").trim().toLowerCase();
  if (!key) return "bosque";
  if (key.startsWith("region:")) return key.slice("region:".length) || "bosque";
  const z = (ZONAS && ZONAS[key]) || null;
  return String((z && (z.zonaBase || z.region)) || key).trim().toLowerCase() || key;
}

function obtenerRegionesMacroAdmin() {
  const set = new Set(["villa", "bosque", "dunas"]);
  Object.keys(ZONAS || {}).forEach((k) => {
    const r = obtenerRegionMacroAdmin(k);
    if (r) set.add(r);
  });
  Object.keys(state.ENEMIGOS_POR_ZONA || {}).forEach((k) => {
    const r = obtenerRegionMacroAdmin(k);
    if (r) set.add(r);
  });
  return Array.from(set);
}

function asegurarSelectorRegionEnemigoAdmin() {
  if (typeof document === "undefined") return null;
  let selReg = document.getElementById("selEnemigoRegionMacro");
  if (selReg) return selReg;
  const zEl = document.getElementById("selEnemigoZona");
  if (!zEl || !zEl.parentElement) return null;

  selReg = document.createElement("select");
  selReg.id = "selEnemigoRegionMacro";
  selReg.title = "Zona macro (aplica a todas las piezas 20x20 de esa región)";
  selReg.style.marginLeft = "6px";
  const regiones = obtenerRegionesMacroAdmin();
  selReg.innerHTML =
    '<option value="">Pieza exacta (sin macro)</option>' +
    regiones
      .map((r) => '<option value="region:' + escapeHtmlAdmin(r) + '">Zona: ' + escapeHtmlAdmin(r.charAt(0).toUpperCase() + r.slice(1)) + '</option>')
      .join("");

  selReg.addEventListener("change", () => {
    actualizarListaEnemigosAdmin();
    cargarEnemigoEnEditor();
  });

  if (zEl.nextSibling) zEl.parentElement.insertBefore(selReg, zEl.nextSibling);
  else zEl.parentElement.appendChild(selReg);
  return selReg;
}

function setMsgAdmin(texto) {
  const msg = document.getElementById("msgMaster");
  if (msg) msg.textContent = texto;
}

function setValorInput(id, valor) {
  const el = document.getElementById(id);
  if (el) el.value = valor;
}

function normalizarRutaEnemigoAdmin(raw) {
  const val = String(raw || "").trim().replace(/\\/g, "/");
  if (!val) return "";
  if (/^(https?:\/\/|data:image\/)/i.test(val)) return val;
  const limpio = val.replace(/^\/+/, "");
  return limpio.startsWith("img/") ? limpio : "img/enemigos/" + limpio;
}

function asegurarCampoImgVencidoEditorClasico() {
  if (typeof document === "undefined") return;
  if (document.getElementById("inpEnemigoImgVencido")) return;
  const refInp = document.getElementById("inpEnemigoImgHuir");
  if (!refInp || !refInp.parentElement) return;

  const wrap = document.createElement("div");
  wrap.style.display = "flex";
  wrap.style.alignItems = "center";
  wrap.style.gap = "6px";
  wrap.style.marginTop = "6px";
  wrap.innerHTML =
    '<input id="inpEnemigoImgVencido" type="text" list="dlImgEnemigos" placeholder="Img vencido (img/enemigos/lobo_vencido.png)" style="flex:1;min-width:180px;" />' +
    '<img id="prevEnemigoImgVencido" alt="Vencido" class="hidden" style="width:36px;height:36px;object-fit:contain;border-radius:6px;border:1px solid #2c3e5e;background:#090d16;" />';

  if (refInp.parentElement.nextSibling) {
    refInp.parentElement.parentElement?.insertBefore(wrap, refInp.parentElement.nextSibling);
  } else {
    refInp.parentElement.appendChild(wrap);
  }
  const newInp = document.getElementById("inpEnemigoImgVencido");
  if (newInp) {
    newInp.addEventListener("input", actualizarPreviewEnemigoAdmin);
  }
}

export function actualizarPreviewEnemigoAdmin() {
  const pares = [
    ["inpEnemigoImgCombate", "prevEnemigoImgCombate"],
    ["inpEnemigoImgHuir", "prevEnemigoImgHuir"],
    ["inpEnemigoImgVencido", "prevEnemigoImgVencido"]
  ];
  pares.forEach(([inpId, imgId]) => {
    const inp = document.getElementById(inpId);
    const img = document.getElementById(imgId);
    if (!inp || !img) return;
    const ruta = normalizarRutaEnemigoAdmin(inp.value);
    if (!ruta) {
      img.removeAttribute("src");
      img.classList.add("hidden");
      return;
    }
    img.onerror = () => img.classList.add("hidden");
    img.onload = () => img.classList.remove("hidden");
    img.src = ruta;
  });
}

if (typeof window !== "undefined") {
  window.actualizarPreviewEnemigoAdmin = actualizarPreviewEnemigoAdmin;
}

function asegurarControlTablonCasilla() {
  let chk = document.getElementById("chkTablonMisiones");
  let sel = document.getElementById("selTablonModo");
  if (chk && sel) return { chk, sel };

  const chkEntrable = asegurarControlCasaEntrable();
  const panel = document.getElementById("panelMaster");
  const host = (chkEntrable && chkEntrable.parentElement) || panel;
  if (!host) return null;

  const wrap = document.createElement("div");
  wrap.id = "wrapTablonMisionesAdmin";
  wrap.style.display = "inline-flex";
  wrap.style.alignItems = "center";
  wrap.style.gap = "6px";
  wrap.style.marginLeft = "8px";

  const lbl = document.createElement("label");
  lbl.className = "inline-check";
  lbl.style.display = "inline-flex";
  lbl.style.alignItems = "center";
  lbl.style.gap = "4px";

  chk = document.createElement("input");
  chk.type = "checkbox";
  chk.id = "chkTablonMisiones";

  lbl.appendChild(chk);
  lbl.appendChild(document.createTextNode("Tablón misiones"));

  sel = document.createElement("select");
  sel.id = "selTablonModo";
  sel.innerHTML =
    '<option value="interior_gremio">Gremio (interior)</option>' +
    '<option value="muralla_exterior">Muralla (exterior)</option>';
  sel.disabled = true;

  chk.addEventListener("change", () => {
    sel.disabled = !chk.checked;
  });

  wrap.appendChild(lbl);
  wrap.appendChild(sel);
  host.appendChild(wrap);
  return { chk, sel };
}

function asegurarControlCasaEntrable() {
  let chk = document.getElementById("chkCasaEntrable");
  if (chk) return chk;
  const puertaEl = document.getElementById("selPuertaCasa");
  const panel = document.getElementById("panelMaster");
  const host = (puertaEl && puertaEl.parentElement) || panel;
  if (!host) return null;

  const lbl = document.createElement("label");
  lbl.className = "inline-check";
  lbl.style.display = "inline-flex";
  lbl.style.alignItems = "center";
  lbl.style.gap = "6px";
  lbl.style.marginLeft = "8px";

  chk = document.createElement("input");
  chk.type = "checkbox";
  chk.id = "chkCasaEntrable";
  chk.checked = true;

  lbl.appendChild(chk);
  lbl.appendChild(document.createTextNode("Casa abierta (entrable)"));

  if (puertaEl && puertaEl.parentElement === host && puertaEl.nextSibling) {
    host.insertBefore(lbl, puertaEl.nextSibling);
  } else {
    host.appendChild(lbl);
  }
  return chk;
}

function asegurarControlesCaras3DAdmin() {
  let box = document.getElementById("wrapCaras3DAdmin");
  if (box) return box;

  const inpInt = document.getElementById("inpImgInterior");
  const panel = document.getElementById("panelMaster");
  const host = (inpInt && inpInt.parentElement) || panel;
  if (!host) return null;

  box = document.createElement("div");
  box.id = "wrapCaras3DAdmin";
  box.style.display = "none";
  box.style.flexWrap = "wrap";
  box.style.gap = "6px";
  box.style.marginTop = "6px";
  box.style.padding = "6px 8px";
  box.style.border = "1px dashed rgba(148,163,184,0.45)";
  box.style.borderRadius = "6px";

  const campos = [
    { id: "inpCaraTrasera3D", ph: "Trasera 3D (img/...)" },
    { id: "inpCaraIzq3D", ph: "Lateral izq. 3D (img/...)" },
    { id: "inpCaraDer3D", ph: "Lateral der. 3D (img/...)" },
    { id: "inpCaraTejado3D", ph: "Tejado 3D (img/...)" },
    { id: "inpCaraSuelo3D", ph: "Suelo 3D (img/...)" }
  ];

  campos.forEach((c) => {
    const inp = document.createElement("input");
    inp.type = "text";
    inp.id = c.id;
    inp.placeholder = c.ph;
    inp.style.flex = "1 1 160px";
    inp.style.minWidth = "140px";
    box.appendChild(inp);
  });

  if (inpInt && inpInt.parentElement === host && inpInt.nextSibling) {
    host.insertBefore(box, inpInt.nextSibling);
  } else {
    host.appendChild(box);
  }
  return box;
}

function setCheckedInput(id, checked) {
  const el = id === "chkCasaEntrable" ? asegurarControlCasaEntrable() : document.getElementById(id);
  if (el) el.checked = Boolean(checked);
}

function tipoInternoABrocha(t) {
  if (t === "path") return "camino";
  if (t === "cantina") return "casa";
  if (t === "forja" || t === "herreria") return "forja";
  if (t === "muro") return "muro";
  if (t === "portal") return "portal";
  if (t === "tree") return "bosque";
  if (t === "stone") return "piedra";
  if (t === "sand") return "duna";
  if (t === "river") return "rio";
  return "hierba";
}

function normalizarCoord(val) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(19, n));
}

function forzarRepintadoMundo(srcConcreto) {
  state._mapaRev = (state._mapaRev || 0) + 1;
  state._mapaUltSubidaTs = Date.now();
  sincronizarArteDesdeEdiciones();

  if (typeof window.invalidarCacheFachadas3D === "function") {
    try {
      window.invalidarCacheFachadas3D(srcConcreto || "");
    } catch (e) {
      window.invalidarCacheFachadas3D();
    }
  }
  if (typeof window.pintarTodo === "function") {
    window.pintarTodo();
  }
}

export function cargarCasillaActualEnEditor(x, y, forzar) {
  const yo = state.yo || { zona: "villa", x: 10, y: 10 };
  const zona = yo.zona || "villa";
  const cx = normalizarCoord(x !== undefined ? x : yo.x);
  const cy = normalizarCoord(y !== undefined ? y : yo.y);
  const key = zona + ":" + cx + "," + cy;

  if (!forzar && key === _ultimoKeyCargadoAdmin) return;
  _ultimoKeyCargadoAdmin = key;

  const ed = (state.EDICIONES_MAPA && state.EDICIONES_MAPA[key]) || null;
  const punt = (state.IMAGENES_PUNTUALES && state.IMAGENES_PUNTUALES[key]) || null;

  const tipoInterno = tipoCasilla(zona, cx, cy);
  const tipoActual = (ed && ed.tipo) ? ed.tipo : tipoInternoABrocha(tipoInterno);
  const puertaActual = (ed && ed.puerta) ? ed.puerta : puertaDeCasa(zona, cx, cy);
  const tituloActual = (ed && ed.titulo) || (punt && punt.titulo) || "";
  const srcActual = (ed && ed.src) || (punt && punt.src) || "";
  const interiorActual = (ed && ed.interiorSrc) || (punt && punt.interiorSrc) || "";
  const esEdificioConPuerta = tipoInterno === "cantina" || tipoActual === "casa" || tipoActual === "forja" || tipoActual === "herreria";
  const entrableActual = ed && typeof ed.entrable === "boolean"
    ? ed.entrable
    : (esEdificioConPuerta ? esCasaEntrable(zona, cx, cy) : Boolean(interiorActual));

  setValorInput("selBrocha", tipoActual);
  setValorInput("selPuertaCasa", puertaActual || "sur");
  setCheckedInput("chkCasaEntrable", entrableActual);
  const ctrlTablon = asegurarControlTablonCasilla();
  if (ctrlTablon) {
    const esTablon = Boolean(ed && ed.esTablon);
    ctrlTablon.chk.checked = esTablon;
    ctrlTablon.sel.value = (ed && ed.tablonModo) || "interior_gremio";
    ctrlTablon.sel.disabled = !esTablon;
  }
  setValorInput("inpTituloCasilla", tituloActual);
  setValorInput("inpImgCasilla", srcActual);
  setValorInput("inpImgInterior", interiorActual);
  asegurarControlesCaras3DAdmin();
  const caras = (ed && ed.caras3D) || (punt && punt.caras3D) || {};
  setValorInput("inpCaraTrasera3D", caras.trasera || caras.atras || "");
  setValorInput("inpCaraIzq3D", caras.izq || caras.izquierda || "");
  setValorInput("inpCaraDer3D", caras.der || caras.derecha || "");
  setValorInput("inpCaraTejado3D", caras.tejado || "");
  setValorInput("inpCaraSuelo3D", caras.suelo || "");
  setValorInput("inpAdminX", String(cx));
  setValorInput("inpAdminY", String(cy));

  const fileInp = document.getElementById("inpArchivoFachada");
  if (fileInp) fileInp.value = "";
  const fileIntInp = document.getElementById("inpArchivoInterior");
  if (fileIntInp) fileIntInp.value = "";

  sincronizarBrocha();
  previsualizarImgAdmin();
  previsualizarImgInteriorAdmin();
}

export function refrescarEditorCasillaActiva(forzar) {
  if (!state.esMasterActivo || !state.yo) return;
  asegurarControlCasaEntrable();
  asegurarControlTablonCasilla();
  asegurarCampoImgVencidoEditorClasico();
  cargarCasillaActualEnEditor(state.yo.x, state.yo.y, Boolean(forzar));
}

export function actualizarUiMaster() {
  const btnM = document.getElementById("btnModoMaster");
  const panelM = document.getElementById("panelMaster");
  const lblP = document.getElementById("lblPintarEstado");
  const autorizado = esPerfilAdminAutorizado();

  if (!autorizado && state.esMasterActivo) {
    state.esMasterActivo = false;
    state.pintarAlClicActivo = false;
  }
  if (btnM) {
    btnM.classList.toggle("hidden", !autorizado);
    btnM.textContent = state.esMasterActivo ? "Master: ON" : "Master: OFF";
    btnM.classList.toggle("master-badge", state.esMasterActivo);
  }
  if (panelM) panelM.classList.toggle("hidden", !autorizado || !state.esMasterActivo);
  if (lblP) lblP.textContent = state.pintarAlClicActivo ? "ON" : "OFF";

  if (autorizado && state.esMasterActivo && state.yo) {
    asegurarControlCasaEntrable();
    asegurarControlTablonCasilla();
    asegurarCampoImgVencidoEditorClasico();
    montarPanelCatalogoAdmin();
    refrescarListaCatalogoAdmin();
    sincronizarCriaturasEnEstado();
    montarPanelCriaturasAdmin();
    cargarCasillaActualEnEditor(state.yo.x, state.yo.y, false);
  }
}

export function toggleModoMaster() {
  if (!esPerfilAdminAutorizado()) {
    state.esMasterActivo = false;
    state.pintarAlClicActivo = false;
    actualizarUiMaster();
    if (typeof window.logMensaje === "function") {
      window.logMensaje("Acceso", "El panel de administrador solo está disponible para el perfil «Admin».");
    }
    return;
  }
  state.esMasterActivo = !state.esMasterActivo;
  if (!state.esMasterActivo) state.pintarAlClicActivo = false;
  actualizarUiMaster();

  if (state.esMasterActivo) {
    asegurarControlCasaEntrable();
    asegurarControlTablonCasilla();
    asegurarCampoImgVencidoEditorClasico();
    montarPanelCatalogoAdmin();
    refrescarListaCatalogoAdmin();
    sincronizarCriaturasEnEstado();
    montarPanelCriaturasAdmin();
    cargarCasillaActualEnEditor(state.yo.x, state.yo.y, true);
    actualizarListaEnemigosAdmin();
    cargarEnemigoEnEditor();
    setMsgAdmin("Modo Master activado: campos cargados con la casilla actual.");
  } else {
    setMsgAdmin("");
  }
}

export function toggleModoPintar() {
  if (!state.esMasterActivo) return;
  state.pintarAlClicActivo = !state.pintarAlClicActivo;
  actualizarUiMaster();
  setMsgAdmin(
    state.pintarAlClicActivo
      ? "Pintar al clic ACTIVO: pulsa una casilla del mapa 20x20."
      : "Pintar al clic desactivado."
  );
}

export function sincronizarBrocha() {
  const b = document.getElementById("selBrocha");
  const p = document.getElementById("selPuertaCasa");
  const chkEntrable = asegurarControlCasaEntrable();
  const esCasa = Boolean(b && b.value === "casa");
  const esForja = Boolean(b && (b.value === "forja" || b.value === "herreria"));
  const esEdificio = esCasa || esForja;
  const esMuro = Boolean(b && b.value === "muro");
  if (p) p.disabled = !(esEdificio || esMuro);
  if (chkEntrable) chkEntrable.disabled = !esEdificio;
  const boxCaras = asegurarControlesCaras3DAdmin();
  if (boxCaras) boxCaras.style.display = esEdificio ? "flex" : "none";
}

export function previsualizarImgAdmin() {
  const inp = document.getElementById("inpImgCasilla");
  const prev = document.getElementById("prevImgAdmin");
  if (!inp || !prev) return;
  const val = inp.value.trim();
  if (!val) {
    prev.removeAttribute("src");
    prev.classList.add("hidden");
    return;
  }
  prev.src = val;
  prev.classList.remove("hidden");
}

export function previsualizarImgInteriorAdmin() {
  const inp = document.getElementById("inpImgInterior");
  const prev = document.getElementById("prevImgInteriorAdmin");
  if (!inp || !prev) return;
  const val = inp.value.trim();
  if (!val) {
    prev.removeAttribute("src");
    prev.classList.add("hidden");
    return;
  }
  prev.src = val;
  prev.classList.remove("hidden");
}

export function cargarArchivoInteriorAdmin(input) {
  const file = input && input.files && input.files[0];
  const inp = document.getElementById("inpImgInterior");
  if (!file || !inp) return;

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    if (dataUrl.length > 350000) {
      setMsgAdmin("Aviso: la imagen interior en base64 es muy pesada; mejor usa una ruta img/archivo.jpg.");
    } else {
      setMsgAdmin("Imagen interior cargada («" + file.name + "»). Pulsa «Aplicar en casilla actual».");
    }
    inp.value = dataUrl;
    previsualizarImgInteriorAdmin();
  };
  reader.readAsDataURL(file);
}

export function cargarArchivoFachadaAdmin(input) {
  const file = input && input.files && input.files[0];
  const inp = document.getElementById("inpImgCasilla");
  if (!file || !inp) return;

  const reader = new FileReader();
  reader.onload = () => {
    const dataUrl = String(reader.result || "");
    if (dataUrl.length > 350000) {
      setMsgAdmin("Aviso: la imagen en base64 es muy pesada; mejor usa una ruta img/archivo.jpg.");
    } else {
      setMsgAdmin("Imagen cargada («" + file.name + "»). Pulsa «Aplicar en casilla actual».");
    }
    inp.value = dataUrl;
    previsualizarImgAdmin();
  };
  reader.readAsDataURL(file);
}

export function aplicarBrochaCasilla(x, y) {
  const yo = state.yo || { zona: "villa", x: 10, y: 10 };
  const cx = normalizarCoord(x !== undefined ? x : yo.x);
  const cy = normalizarCoord(y !== undefined ? y : yo.y);
  const key = (yo.zona || "villa") + ":" + cx + "," + cy;

  const brocha = (document.getElementById("selBrocha") || {}).value || "camino";
  const puerta = (document.getElementById("selPuertaCasa") || {}).value || "sur";
  const chkEntrable = asegurarControlCasaEntrable();
  const entrable = chkEntrable ? Boolean(chkEntrable.checked) : true;
  const tituloVal = ((document.getElementById("inpTituloCasilla") || {}).value || "").trim();
  const srcVal = ((document.getElementById("inpImgCasilla") || {}).value || "").trim();
  const interiorVal = ((document.getElementById("inpImgInterior") || {}).value || "").trim();

  if (!state.EDICIONES_MAPA || typeof state.EDICIONES_MAPA !== "object") {
    state.EDICIONES_MAPA = {};
  }
  if (!state.IMAGENES_PUNTUALES || typeof state.IMAGENES_PUNTUALES !== "object") {
    state.IMAGENES_PUNTUALES = {};
  }

  if (brocha === "auto") {
    delete state.EDICIONES_MAPA[key];
    delete state.IMAGENES_PUNTUALES[key];
    guardarEdicionesMapa(true);
    _ultimoKeyCargadoAdmin = "";
    forzarRepintadoMundo("");
    setMsgAdmin("Edición borrada en (" + cx + ", " + cy + ").");
    return;
  }

  const esEdificioBrocha = brocha === "casa" || brocha === "forja" || brocha === "herreria";
  const ed = { tipo: brocha };
  if (esEdificioBrocha) {
    ed.puerta = puerta;
    ed.entrable = entrable;
  } else if (brocha === "muro" && srcVal) {
    ed.puerta = puerta;
  }
  const ctrlTablonSave = asegurarControlTablonCasilla();
  if (ctrlTablonSave && ctrlTablonSave.chk.checked) {
    ed.esTablon = true;
    ed.tablonModo = ctrlTablonSave.sel.value || "interior_gremio";
  }
  if (tituloVal) ed.titulo = tituloVal;
  if (srcVal) ed.src = srcVal;
  if (interiorVal) ed.interiorSrc = interiorVal;

  let caras3D = null;
  if (esEdificioBrocha) {
    const trasera3D = ((document.getElementById("inpCaraTrasera3D") || {}).value || "").trim();
    const izq3D = ((document.getElementById("inpCaraIzq3D") || {}).value || "").trim();
    const der3D = ((document.getElementById("inpCaraDer3D") || {}).value || "").trim();
    const tejado3D = ((document.getElementById("inpCaraTejado3D") || {}).value || "").trim();
    const suelo3D = ((document.getElementById("inpCaraSuelo3D") || {}).value || "").trim();
    const tmp = {};
    if (srcVal) tmp.frente = srcVal;
    if (trasera3D) tmp.trasera = trasera3D;
    if (izq3D) tmp.izq = izq3D;
    if (der3D) tmp.der = der3D;
    if (tejado3D) tmp.tejado = tejado3D;
    if (suelo3D) tmp.suelo = suelo3D;
    if (trasera3D || izq3D || der3D || tejado3D || suelo3D) {
      caras3D = tmp;
      ed.caras3D = tmp;
    }
  }

  state.EDICIONES_MAPA[key] = ed;
  if (tituloVal || srcVal || interiorVal || caras3D) {
    const puntObj = {
      titulo: tituloVal || ("Casilla " + key),
      src: srcVal,
      interiorSrc: interiorVal
    };
    if (caras3D) puntObj.caras3D = caras3D;
    state.IMAGENES_PUNTUALES[key] = puntObj;
  } else {
    delete state.IMAGENES_PUNTUALES[key];
  }

  guardarEdicionesMapa(true);
  _ultimoKeyCargadoAdmin = key;
  forzarRepintadoMundo(srcVal);
  const estadoPuertaTxt = esEdificioBrocha ? (entrable ? " · abierta" : " · cerrada") : "";
  setMsgAdmin("Guardado en " + key + " (" + brocha + estadoPuertaTxt + (tituloVal ? " · " + tituloVal : "") + (interiorVal ? " · con interior" : "") + ").");
}

export function aplicarImagenFachadaEnCasillaActual(rutaImagen, tituloOpcional) {
  const bEl = document.getElementById("selBrocha");
  const tEl = document.getElementById("inpTituloCasilla");
  const iEl = document.getElementById("inpImgCasilla");
  if (bEl) bEl.value = "casa";
  if (typeof tituloOpcional === "string" && tEl) tEl.value = tituloOpcional;
  if (typeof rutaImagen === "string" && rutaImagen.trim() && iEl) iEl.value = rutaImagen.trim();
  sincronizarBrocha();
  previsualizarImgAdmin();
  previsualizarImgInteriorAdmin();
  aplicarBrochaCasilla(state.yo.x, state.yo.y);
}

export function usarRutaCasa001EnCasillaActual() {
  aplicarImagenFachadaEnCasillaActual("img/casa001.jpg", "Cantina del elfito (casa001)");
}

export function adminSaltarACoordenadas() {
  const x = normalizarCoord((document.getElementById("inpAdminX") || {}).value);
  const y = normalizarCoord((document.getElementById("inpAdminY") || {}).value);
  state.yo.x = x;
  state.yo.y = y;
  _ultimoKeyCargadoAdmin = "";
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  cargarCasillaActualEnEditor(x, y, true);
  guardarPartida();
  setMsgAdmin("Salto directo a (" + x + ", " + y + ").");
}

export function adminEditarCoordenadasDirecto() {
  const x = normalizarCoord((document.getElementById("inpAdminX") || {}).value);
  const y = normalizarCoord((document.getElementById("inpAdminY") || {}).value);
  aplicarBrochaCasilla(x, y);
}

export function subirMapaLocalANube() {
  guardarEdicionesMapa(true);
}

export function exportarEdicionesMapa() {
  const out = document.getElementById("outJsonMapa");
  if (!out) return;
  out.textContent = JSON.stringify(state.EDICIONES_MAPA, null, 2);
  out.classList.toggle("hidden");
}

export function importarJsonMapaANube() {
  const inp = document.getElementById("inpImportarJsonMapa");
  if (!inp || !inp.value.trim()) {
    setMsgAdmin("Pega primero el JSON del mapa.");
    return;
  }
  try {
    const parsed = JSON.parse(inp.value.trim());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Formato inválido");
    }
    state.EDICIONES_MAPA = parsed;
    guardarEdicionesMapa(true);
    _ultimoKeyCargadoAdmin = "";
    forzarRepintadoMundo("");
    inp.value = "";
    setMsgAdmin("JSON del mapa importado y guardado.");
  } catch (e) {
    setMsgAdmin("JSON no válido: " + e.message);
  }
}

export function limpiarEdicionesZonaActual() {
  const pref = state.yo.zona + ":";
  Object.keys(state.EDICIONES_MAPA || {}).forEach((k) => {
    if (k.indexOf(pref) === 0) {
      delete state.EDICIONES_MAPA[k];
      delete state.IMAGENES_PUNTUALES[k];
    }
  });
  guardarEdicionesMapa(true);
  _ultimoKeyCargadoAdmin = "";
  forzarRepintadoMundo("");
  setMsgAdmin("Ediciones de la zona «" + state.yo.zona + "» eliminadas.");
}

export function actualizarListaEnemigosAdmin() {
  const zEl = document.getElementById("selEnemigoZona");
  const sel = document.getElementById("selEnemigoExistente");
  if (!zEl || !sel) return;
  const selReg = asegurarSelectorRegionEnemigoAdmin();
  const regVal = selReg ? String(selReg.value || "") : "";
  const zId = regVal || zEl.value || "bosque";
  const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
  let html = '<option value="__nuevo__">+ Nuevo enemigo...</option>';
  lista.forEach((en) => {
    html += '<option value="' + escapeHtmlAdmin(en.id) + '">' + escapeHtmlAdmin(en.nombre) + ' (' + escapeHtmlAdmin(en.elemento) + ')</option>';
  });
  sel.innerHTML = html;
}

export function cargarEnemigoEnEditor() {
  asegurarCampoImgVencidoEditorClasico();
  const zEl = document.getElementById("selEnemigoZona");
  const sel = document.getElementById("selEnemigoExistente");
  if (!zEl || !sel) return;
  const zId = zEl.value || "bosque";
  const idSel = sel.value;
  if (idSel === "__nuevo__") {
    actualizarListaEnemigosAdmin();
    setValorInput("inpEnemigoNombre", "");
    setValorInput("selEnemigoHorario", "siempre");
    setValorInput("inpEnemigoHp", "16");
    setValorInput("inpEnemigoAtq", "6");
    setValorInput("inpEnemigoXp", "14");
    setValorInput("inpEnemigoOro", "5");
    setValorInput("inpEnemigoProb", "55");
    setValorInput("inpEnemigoDrop", "");
    setValorInput("inpEnemigoResBonus", "2");
    setValorInput("inpEnemigoImgCombate", "");
    setValorInput("inpEnemigoImgHuir", "");
    setValorInput("inpEnemigoImgVencido", "");
    actualizarPreviewEnemigoAdmin();
    return;
  }
  const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
  const en = lista.find((x) => x.id === idSel);
  if (!en) return;
  setValorInput("inpEnemigoNombre", en.nombre || "");
  setValorInput("selEnemigoElemento", en.elemento || "fuego");
  setValorInput("selEnemigoHorario", normalizarMomentoDiaAdmin(en.momentoDia || en.horario));
  setValorInput("inpEnemigoHp", String(en.hpBase || 16));
  setValorInput("inpEnemigoAtq", String(en.ataqueBase || 6));
  setValorInput("inpEnemigoXp", String(en.xpBase || 14));
  setValorInput("inpEnemigoOro", String(en.oroBase || 5));
  setValorInput("inpEnemigoProb", String(Math.round((en.probBase || 0.55) * 100)));
  setValorInput("inpEnemigoDrop", en.dropGarantizadoOProb || "");
  const dMeta = en.dropGarantizadoOProb ? state.DROPS_ABSORBIBLES[en.dropGarantizadoOProb] : null;
  setValorInput("inpEnemigoResBonus", String((dMeta && dMeta.resistenciaBonus) || 2));
  setValorInput("inpEnemigoImgCombate", en.imgCombate || en.img || "");
  setValorInput("inpEnemigoImgHuir", en.imgHuir || "");
  setValorInput("inpEnemigoImgVencido", en.imgVencido || en.imgDerrotado || "");
  actualizarPreviewEnemigoAdmin();
}

export function guardarEnemigoDesdeAdmin() {
  asegurarCampoImgVencidoEditorClasico();
  const selReg = asegurarSelectorRegionEnemigoAdmin();
  const regVal = selReg ? String(selReg.value || "") : "";
  const zId = regVal || (document.getElementById("selEnemigoZona") || {}).value || "bosque";
  const idSel = (document.getElementById("selEnemigoExistente") || {}).value || "__nuevo__";
  const nombre = ((document.getElementById("inpEnemigoNombre") || {}).value || "").trim();
  const elemento = (document.getElementById("selEnemigoElemento") || {}).value || "fuego";
  const momentoDia = normalizarMomentoDiaAdmin((document.getElementById("selEnemigoHorario") || {}).value || "siempre");
  const hpBase = Math.max(1, parseInt((document.getElementById("inpEnemigoHp") || {}).value, 10) || 16);
  const ataqueBase = Math.max(1, parseInt((document.getElementById("inpEnemigoAtq") || {}).value, 10) || 6);
  const xpBase = Math.max(0, parseInt((document.getElementById("inpEnemigoXp") || {}).value, 10) || 14);
  const oroBase = Math.max(0, parseInt((document.getElementById("inpEnemigoOro") || {}).value, 10) || 5);
  const probPct = Math.max(5, Math.min(100, parseInt((document.getElementById("inpEnemigoProb") || {}).value, 10) || 55));
  const drop = ((document.getElementById("inpEnemigoDrop") || {}).value || "").trim();
  const resBonus = Math.max(0, parseInt((document.getElementById("inpEnemigoResBonus") || {}).value, 10) || 0);
  const imgCombate = normalizarRutaEnemigoAdmin((document.getElementById("inpEnemigoImgCombate") || {}).value || "");
  const imgHuir = normalizarRutaEnemigoAdmin((document.getElementById("inpEnemigoImgHuir") || {}).value || "");
  const imgVencido = normalizarRutaEnemigoAdmin((document.getElementById("inpEnemigoImgVencido") || {}).value || "");

  if (!nombre) {
    setMsgAdmin("Escribe un nombre para el enemigo.");
    return;
  }

  if (!Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) state.ENEMIGOS_POR_ZONA[zId] = [];
  const lista = state.ENEMIGOS_POR_ZONA[zId];
  const idFinal = idSel === "__nuevo__" ? (nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now()) : idSel;

  const objEn = {
    id: idFinal,
    nombre,
    momentoDia,
    elemento,
    rangoNivel: "Editado por Admin",
    hpBase,
    ataqueBase,
    xpBase,
    oroBase,
    probBase: probPct / 100,
    dropGarantizadoOProb: drop || "Concha de escarabajo de fuego",
    dropsPosibles: drop ? [drop] : ["Concha de escarabajo de fuego"],
    img: imgCombate,
    imgCombate,
    imgHuir,
    imgVencido,
    imgDerrotado: imgVencido
  };

  const idx = lista.findIndex((x) => x.id === idFinal);
  if (idx >= 0) lista[idx] = Object.assign({}, lista[idx], objEn);
  else lista.push(objEn);

  if (String(zId).startsWith("region:")) {
    const regMacro = obtenerRegionMacroAdmin(zId);
    Object.keys(ZONAS || {}).forEach((pId) => {
      if (obtenerRegionMacroAdmin(pId) !== regMacro) return;
      if (!Array.isArray(state.ENEMIGOS_POR_ZONA[pId])) state.ENEMIGOS_POR_ZONA[pId] = [];
      const pLista = state.ENEMIGOS_POR_ZONA[pId];
      const pIdx = pLista.findIndex((x) => x && x.id === idFinal);
      const pObj = Object.assign({}, objEn, { zona: pId, region: regMacro, ambitoZona: "region", heredadaDeRegion: regMacro });
      if (pIdx >= 0) pLista[pIdx] = Object.assign({}, pLista[pIdx], pObj);
      else pLista.push(pObj);
    });
  }

  if (Array.isArray(state.CRIATURAS_CUSTOM)) {
    const idxCustom = state.CRIATURAS_CUSTOM.findIndex(
      (c) => c && (String(c.id) === String(idFinal) || String(c.nombre || "").toLowerCase() === nombre.toLowerCase())
    );
    if (idxCustom >= 0) {
      state.CRIATURAS_CUSTOM[idxCustom] = Object.assign({}, state.CRIATURAS_CUSTOM[idxCustom], {
        zona: zId,
        momentoDia,
        elemento,
        hpBase,
        atkBase: ataqueBase,
        xpBase,
        oroBase,
        img: imgCombate,
        imgCombate,
        imgHuir,
        imgVencido,
        imgDerrotado: imgVencido
      });
    }
  }

  if (drop && resBonus > 0) {
    state.DROPS_ABSORBIBLES[drop] = {
      elemento,
      resistenciaBonus: resBonus,
      accionTxt: "Absorber / Infundir " + drop,
      desc: "Drop de " + nombre + " · Al absorber: +" + resBonus + " Res. " + elemento
    };
  }

  setValorInput("inpEnemigoImgCombate", imgCombate);
  setValorInput("inpEnemigoImgHuir", imgHuir);
  setValorInput("inpEnemigoImgVencido", imgVencido);
  actualizarPreviewEnemigoAdmin();

  guardarEnemigosMundoDb();
  actualizarListaEnemigosAdmin();
  const selAfter = document.getElementById("selEnemigoExistente");
  if (selAfter) selAfter.value = idFinal;
  montarPanelCriaturasAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  setMsgAdmin("Enemigo «" + nombre + "» guardado en " + zId + (imgCombate ? " (" + imgCombate + ")" : "") + ".");
}

export function eliminarEnemigoDesdeAdmin() {
  const zId = (document.getElementById("selEnemigoZona") || {}).value || "bosque";
  const idSel = (document.getElementById("selEnemigoExistente") || {}).value || "__nuevo__";
  if (idSel === "__nuevo__" || !Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) return;
  state.ENEMIGOS_POR_ZONA[zId] = state.ENEMIGOS_POR_ZONA[zId].filter((x) => x.id !== idSel);
  guardarEnemigosMundoDb();
  actualizarListaEnemigosAdmin();
  montarPanelCriaturasAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  setMsgAdmin("Enemigo eliminado de " + zId + ".");
}

export function moderarCurarFull() {
  state.yo.hp = calcularVidaMaxima();
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
  if (typeof window.logMensaje === "function") window.logMensaje("Master", "Vida restaurada al máximo.");
}

export function moderarDarOro(cant) {
  state.yo.oro = (state.yo.oro || 0) + (cant || 50);
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
  if (typeof window.logMensaje === "function") window.logMensaje("Master", "Otorgado +" + (cant || 50) + " oro.");
}

export function moderarVolverSpawn() {
  const z = ZONAS[state.yo.zona] || ZONAS.villa;
  state.yo.x = z.spawn[0];
  state.yo.y = z.spawn[1];
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
  if (typeof window.logMensaje === "function") window.logMensaje("Master", "Teletransportado al spawn de la zona.");
}

export function moderarLimpiarChat() {
  state.mensajesCronicaLocal = [];
  if (typeof window.renderizarChat === "function") window.renderizarChat();
}

export function enviarAvisoMaster() {
  const inp = document.getElementById("inpAvisoMaster");
  const txt = inp ? inp.value.trim() : "";
  if (!txt) return;
  inp.value = "";
  if (typeof window.logMensaje === "function") {
    window.logMensaje("ANUNCIO MASTER", txt);
  }
}
