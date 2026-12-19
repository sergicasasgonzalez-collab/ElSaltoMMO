import { ZONAS } from "./data.js";
import {
  calcularVidaMaxima,
  esPerfilAdminAutorizado,
  state
} from "./state.js";
import {
  guardarEdicionesMapa,
  guardarEnemigosMundoDb,
  guardarPartida
} from "./db.js";

function escapeHtmlAdmin(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function limpiarCacheFachadas() {
  if (typeof window.invalidarCacheFachadas3D === "function") {
    try {
      window.invalidarCacheFachadas3D();
    } catch (e) {
      window.invalidarCacheFachadas3D("");
    }
  }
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
    sincronizarBrocha();
    actualizarListaEnemigosAdmin();
    previsualizarImgAdmin();
  }
  const msg = document.getElementById("msgMaster");
  if (msg) {
    msg.textContent = state.esMasterActivo
      ? "Modo Master activado: puedes pintar el mapa 20x20, editar enemigos y moderar la zona."
      : "";
  }
}

export function toggleModoPintar() {
  if (!state.esMasterActivo) return;
  state.pintarAlClicActivo = !state.pintarAlClicActivo;
  actualizarUiMaster();
  const msg = document.getElementById("msgMaster");
  if (msg) {
    msg.textContent = state.pintarAlClicActivo
      ? "Pintar al clic ACTIVO: pulsa cualquier casilla del mapa 20x20 para aplicar la brocha seleccionada."
      : "Pintar al clic desactivado.";
  }
}

export function sincronizarBrocha() {
  const b = document.getElementById("selBrocha");
  const p = document.getElementById("selPuertaCasa");
  if (p && b) p.disabled = b.value !== "casa";
}

export function previsualizarImgAdmin() {
  const inp = document.getElementById("inpImgCasilla");
  const prev = document.getElementById("prevImgAdmin");
  if (!inp || !prev) return;
  const val = inp.value.trim();
  if (!val) {
    prev.src = "";
    prev.classList.add("hidden");
    return;
  }
  prev.src = val;
  prev.classList.remove("hidden");
}

export function cargarArchivoFachadaAdmin(input) {
  const file = input && input.files && input.files[0];
  const inp = document.getElementById("inpImgCasilla");
  const msg = document.getElementById("msgMaster");
  if (!file || !inp) return;

  const reader = new FileReader();
  reader.onload = () => {
    inp.value = String(reader.result || "");
    previsualizarImgAdmin();
    if (msg) msg.textContent = "Imagen cargada en memoria («" + file.name + "»). Pulsa «Aplicar en casilla actual».";
  };
  reader.readAsDataURL(file);
}

export function aplicarBrochaCasilla(x, y) {
  const bEl = document.getElementById("selBrocha");
  const pEl = document.getElementById("selPuertaCasa");
  const tEl = document.getElementById("inpTituloCasilla");
  const iEl = document.getElementById("inpImgCasilla");
  const msg = document.getElementById("msgMaster");
  const brocha = bEl ? bEl.value : "camino";
  const key = state.yo.zona + ":" + x + "," + y;

  if (brocha === "auto") {
    state._mapaRev = (state._mapaRev || 0) + 1;
    delete state.EDICIONES_MAPA[key];
    delete state.IMAGENES_PUNTUALES[key];
    guardarEdicionesMapa(true);
    limpiarCacheFachadas();
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    if (msg) msg.textContent = "Edición borrada en (" + x + ", " + y + ").";
    return;
  }

  const tituloVal = tEl ? tEl.value.trim() : "";
  const srcVal = iEl ? iEl.value.trim() : "";

  const ed = { tipo: brocha };
  if (brocha === "casa") ed.puerta = pEl ? pEl.value : "sur";
  if (tituloVal) ed.titulo = tituloVal;
  if (srcVal) ed.src = srcVal;

  state._mapaRev = (state._mapaRev || 0) + 1;
  state.EDICIONES_MAPA[key] = ed;
  if (tituloVal || srcVal) {
    state.IMAGENES_PUNTUALES[key] = {
      titulo: tituloVal || ("Casilla " + key),
      src: srcVal
    };
  } else {
    delete state.IMAGENES_PUNTUALES[key];
  }

  guardarEdicionesMapa(true);
  limpiarCacheFachadas();
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  if (msg) msg.textContent = "Casilla (" + x + ", " + y + ") actualizada a «" + brocha + "».";
}

export function aplicarImagenFachadaEnCasillaActual(rutaImagen, tituloOpcional) {
  const bEl = document.getElementById("selBrocha");
  const tEl = document.getElementById("inpTituloCasilla");
  const iEl = document.getElementById("inpImgCasilla");
  if (bEl) bEl.value = "casa";
  if (typeof tituloOpcional === "string" && tEl) {
    tEl.value = tituloOpcional;
  }
  if (typeof rutaImagen === "string" && rutaImagen.trim() && iEl) {
    iEl.value = rutaImagen.trim();
  }
  sincronizarBrocha();
  previsualizarImgAdmin();
  aplicarBrochaCasilla(state.yo.x, state.yo.y);
}

export function usarRutaCasa001EnCasillaActual() {
  aplicarImagenFachadaEnCasillaActual("img/casa001.jpg", "Cantina del elfito (casa001)");
}

export function adminSaltarACoordenadas() {
  const xEl = document.getElementById("inpAdminX");
  const yEl = document.getElementById("inpAdminY");
  const x = Math.max(0, Math.min(19, parseInt(xEl && xEl.value, 10) || 0));
  const y = Math.max(0, Math.min(19, parseInt(yEl && yEl.value, 10) || 0));
  state.yo.x = x;
  state.yo.y = y;
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  guardarPartida();
  const msg = document.getElementById("msgMaster");
  if (msg) msg.textContent = "Salto directo a (" + x + ", " + y + ").";
}

export function adminEditarCoordenadasDirecto() {
  const xEl = document.getElementById("inpAdminX");
  const yEl = document.getElementById("inpAdminY");
  const x = Math.max(0, Math.min(19, parseInt(xEl && xEl.value, 10) || 0));
  const y = Math.max(0, Math.min(19, parseInt(yEl && yEl.value, 10) || 0));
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
  const msg = document.getElementById("msgMaster");
  if (!inp || !inp.value.trim()) {
    if (msg) msg.textContent = "Pega primero el JSON del mapa.";
    return;
  }
  try {
    const parsed = JSON.parse(inp.value.trim());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Formato inválido");
    }
    state._mapaRev = (state._mapaRev || 0) + 1;
    state.EDICIONES_MAPA = parsed;
    guardarEdicionesMapa(true);
    limpiarCacheFachadas();
    if (typeof window.pintarTodo === "function") window.pintarTodo();
    inp.value = "";
    if (msg) msg.textContent = "JSON del mapa importado y guardado.";
  } catch (e) {
    if (msg) msg.textContent = "JSON no válido: " + e.message;
  }
}

export function limpiarEdicionesZonaActual() {
  const pref = state.yo.zona + ":";
  Object.keys(state.EDICIONES_MAPA).forEach((k) => {
    if (k.indexOf(pref) === 0) {
      delete state.EDICIONES_MAPA[k];
      delete state.IMAGENES_PUNTUALES[k];
    }
  });
  state._mapaRev = (state._mapaRev || 0) + 1;
  guardarEdicionesMapa(true);
  limpiarCacheFachadas();
  if (typeof window.pintarTodo === "function") window.pintarTodo();
  const msg = document.getElementById("msgMaster");
  if (msg) msg.textContent = "Ediciones de la zona «" + state.yo.zona + "» eliminadas.";
}

export function actualizarListaEnemigosAdmin() {
  const zEl = document.getElementById("selEnemigoZona");
  const sel = document.getElementById("selEnemigoExistente");
  if (!zEl || !sel) return;
  const zId = zEl.value || "bosque";
  const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
  let html = '<option value="__nuevo__">+ Nuevo enemigo...</option>';
  lista.forEach((en) => {
    html += '<option value="' + escapeHtmlAdmin(en.id) + '">' + escapeHtmlAdmin(en.nombre) + ' (' + escapeHtmlAdmin(en.elemento) + ')</option>';
  });
  sel.innerHTML = html;
}

function setValorInput(id, valor) {
  const el = document.getElementById(id);
  if (el) el.value = valor;
}

export function cargarEnemigoEnEditor() {
  const zEl = document.getElementById("selEnemigoZona");
  const sel = document.getElementById("selEnemigoExistente");
  if (!zEl || !sel) return;
  const zId = zEl.value || "bosque";
  const idSel = sel.value;
  if (idSel === "__nuevo__") {
    actualizarListaEnemigosAdmin();
    setValorInput("inpEnemigoNombre", "");
    setValorInput("inpEnemigoHp", "16");
    setValorInput("inpEnemigoAtq", "6");
    setValorInput("inpEnemigoXp", "14");
    setValorInput("inpEnemigoOro", "5");
    setValorInput("inpEnemigoProb", "55");
    setValorInput("inpEnemigoDrop", "");
    setValorInput("inpEnemigoResBonus", "2");
    return;
  }
  const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
  const en = lista.find((x) => x.id === idSel);
  if (!en) return;
  setValorInput("inpEnemigoNombre", en.nombre || "");
  setValorInput("selEnemigoElemento", en.elemento || "fuego");
  setValorInput("inpEnemigoHp", String(en.hpBase || 16));
  setValorInput("inpEnemigoAtq", String(en.ataqueBase || 6));
  setValorInput("inpEnemigoXp", String(en.xpBase || 14));
  setValorInput("inpEnemigoOro", String(en.oroBase || 5));
  setValorInput("inpEnemigoProb", String(Math.round((en.probBase || 0.55) * 100)));
  setValorInput("inpEnemigoDrop", en.dropGarantizadoOProb || "");
  const dMeta = en.dropGarantizadoOProb ? state.DROPS_ABSORBIBLES[en.dropGarantizadoOProb] : null;
  setValorInput("inpEnemigoResBonus", String((dMeta && dMeta.resistenciaBonus) || 2));
}

export function guardarEnemigoDesdeAdmin() {
  const zId = (document.getElementById("selEnemigoZona") || {}).value || "bosque";
  const idSel = (document.getElementById("selEnemigoExistente") || {}).value || "__nuevo__";
  const nombre = ((document.getElementById("inpEnemigoNombre") || {}).value || "").trim();
  const elemento = (document.getElementById("selEnemigoElemento") || {}).value || "fuego";
  const hpBase = Math.max(1, parseInt((document.getElementById("inpEnemigoHp") || {}).value, 10) || 16);
  const ataqueBase = Math.max(1, parseInt((document.getElementById("inpEnemigoAtq") || {}).value, 10) || 6);
  const xpBase = Math.max(0, parseInt((document.getElementById("inpEnemigoXp") || {}).value, 10) || 14);
  const oroBase = Math.max(0, parseInt((document.getElementById("inpEnemigoOro") || {}).value, 10) || 5);
  const probPct = Math.max(5, Math.min(100, parseInt((document.getElementById("inpEnemigoProb") || {}).value, 10) || 55));
  const drop = ((document.getElementById("inpEnemigoDrop") || {}).value || "").trim();
  const resBonus = Math.max(0, parseInt((document.getElementById("inpEnemigoResBonus") || {}).value, 10) || 0);
  const msg = document.getElementById("msgMaster");

  if (!nombre) {
    if (msg) msg.textContent = "Escribe un nombre para el enemigo.";
    return;
  }

  if (!Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) state.ENEMIGOS_POR_ZONA[zId] = [];
  const lista = state.ENEMIGOS_POR_ZONA[zId];
  const idFinal = idSel === "__nuevo__" ? (nombre.toLowerCase().replace(/[^a-z0-9]+/g, "_") + "_" + Date.now()) : idSel;

  const objEn = {
    id: idFinal,
    nombre,
    elemento,
    rangoNivel: "Editado por Admin",
    hpBase,
    ataqueBase,
    xpBase,
    oroBase,
    probBase: probPct / 100,
    dropGarantizadoOProb: drop || "Concha de escarabajo de fuego",
    dropsPosibles: drop ? [drop] : ["Concha de escarabajo de fuego"]
  };

  const idx = lista.findIndex((x) => x.id === idFinal);
  if (idx >= 0) lista[idx] = Object.assign({}, lista[idx], objEn);
  else lista.push(objEn);

  if (drop && resBonus > 0) {
    state.DROPS_ABSORBIBLES[drop] = {
      elemento,
      resistenciaBonus: resBonus,
      accionTxt: "Absorber / Infundir " + drop,
      desc: "Drop de " + nombre + " · Al absorber: +" + resBonus + " Res. " + elemento
    };
  }

  guardarEnemigosMundoDb();
  actualizarListaEnemigosAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  if (msg) msg.textContent = "Enemigo «" + nombre + "» guardado en " + zId + ".";
}

export function eliminarEnemigoDesdeAdmin() {
  const zId = (document.getElementById("selEnemigoZona") || {}).value || "bosque";
  const idSel = (document.getElementById("selEnemigoExistente") || {}).value || "__nuevo__";
  const msg = document.getElementById("msgMaster");
  if (idSel === "__nuevo__" || !Array.isArray(state.ENEMIGOS_POR_ZONA[zId])) return;
  state.ENEMIGOS_POR_ZONA[zId] = state.ENEMIGOS_POR_ZONA[zId].filter((x) => x.id !== idSel);
  guardarEnemigosMundoDb();
  actualizarListaEnemigosAdmin();
  if (typeof window.pintarTablaEnemigosDrops === "function") window.pintarTablaEnemigosDrops();
  if (msg) msg.textContent = "Enemigo eliminado de " + zId + ".";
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
