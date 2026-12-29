import {
  CATALOGO_OBJETOS,
  CLAVES_ATRIBUTOS,
  CLAVES_RESISTENCIAS,
  HISTORIA,
  IMAGENES_GENERICAS,
  NIVEL_MAX,
  SLOTS_EQUIPO,
  TIENDA_STOCK,
  ZONAS
} from "./data.js";
import {
  calcularBonosEquipo,
  calcularVidaMaxima,
  esObjetoAbsorbible,
  estaEnemigoDescubierto,
  infoObjeto,
  nombreSlotLegible,
  normalizarFichaJugador,
  obtenerBonosDetalladosEquipo,
  obtenerOtrosEnZona,
  state,
  xpNecesariaParaNivel
} from "./state.js";
import { registrarEventoMision } from "./quests.js";
import {
  guardarPartida,
  rutaChatGlobalDb,
  sincronizarChatDesdeDb
} from "./db.js";
import {
  esCasillaCantinaExacta,
  esCasillaForja,
  esCasillaMercado,
  esCasillaTablonExacta,
  obtenerDestinoPortalActual,
  obtenerNombreMercadoActual,
  puertaDeCasa,
  tipoCasilla
} from "./combat.js";
import {
  esTablonDeGremioEnInterior,
  esTablonMurallaPoblado
} from "./quests.js";
import { actualizarUiMaster } from "./admin.js";
import { montarPanelCriaturasAdmin } from "./admin_criaturas.js";
import {
  calcularPesoActualMochila,
  calcularPesoMaxMochila,
  anadirEntradaMochilaApilable,
  cantidadEntradaMochila,
  esEntradaStackable,
  esSlotEquipable,
  nombreEntradaMochila,
  obtenerCatalogoEfectivo,
  obtenerStockMercadoZona,
  puedeAnadirPeso
} from "./admin_catalogo.js";

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function mostrarAvisoSuceso(htmlMsg, esRespawn) {
  const b = document.getElementById("avisoSucesoBanner");
  const t = document.getElementById("avisoSucesoTexto");
  if (!b || !t) return;
  t.innerHTML = htmlMsg;
  b.className = "event-banner" + (esRespawn ? " respawn" : "");
}

export function ocultarAvisoSuceso() {
  const b = document.getElementById("avisoSucesoBanner");
  if (b) b.classList.add("hidden");
}

export function renderIntro() {
  const e = HISTORIA[state.introIdx];
  document.getElementById("introBadge").textContent = "Escena " + (state.introIdx + 1) + " / " + HISTORIA.length;
  document.getElementById("introTitulo").textContent = e.t;
  document.getElementById("introTexto").textContent = e.d;
  document.getElementById("introFrase").textContent = e.f;
}

export function abrirIntro() {
  state.introIdx = 0;
  renderIntro();
  document.getElementById("introBox").classList.remove("hidden");
}

export function cerrarIntro() {
  document.getElementById("introBox").classList.add("hidden");
}

export function siguienteIntro() {
  if (state.introIdx < HISTORIA.length - 1) { state.introIdx++; renderIntro(); }
  else cerrarIntro();
}

export function anteriorIntro() {
  if (state.introIdx > 0) { state.introIdx--; renderIntro(); }
}

export function nombreTipoCasilla(t) {
  if (t === "path") return "Camino";
  if (t === "cantina") return "Casa / Cantina";
  if (t === "wall") return "Muro";
  if (t === "portal") return "Portal";
  if (t === "tree") return "Arboleda";
  if (t === "stone" || t === "stone_coal" || t === "stone_iron") return "Piedra";
  if (t === "sand") return "Duna";
  if (t === "river") return "Río";
  return "Hierba";
}

export function claveTipoParaImagen(t) {
  if (t === "path") return "camino";
  if (t === "cantina") return "casa";
  if (t === "wall") return "muro";
  if (t === "portal") return "portal";
  if (t === "tree") return "bosque";
  if (t === "stone" || t === "stone_coal" || t === "stone_iron") return "piedra";
  if (t === "sand") return "duna";
  if (t === "river") return "rio";
  return "hierba";
}

export function obtenerArteCasilla(zId, x, y, t) {
  const coordKey = zId + ":" + x + "," + y;
  const ed = state.EDICIONES_MAPA[coordKey];
  const puntual = state.IMAGENES_PUNTUALES[coordKey];
  if (puntual && (puntual.src || puntual.titulo)) {
    return {
      esPuntual: true,
      clave: coordKey,
      titulo: puntual.titulo || ("Casilla " + coordKey),
      src: puntual.src || (ed && ed.src) || IMAGENES_GENERICAS[claveTipoParaImagen(t)] || ""
    };
  }
  const genKey = claveTipoParaImagen(t);
  return {
    esPuntual: false,
    clave: genKey,
    titulo: nombreTipoCasilla(t),
    src: (ed && ed.src) || IMAGENES_GENERICAS[genKey] || ""
  };
}

export function actualizarBarraHpTop(yoArg) {
  normalizarFichaJugador();
  const yo = yoArg || state.yo;
  if (!yo) return;
  const hpMax = Math.max(1, Number(calcularVidaMaxima() || yo.hpMax || 100));
  const hp = Math.max(0, Math.min(hpMax, Number(yo.hp ?? hpMax)));
  const pct = Math.round((hp / hpMax) * 100);
  const escudo = Math.max(0, Number(yo.escudoPosada || 0));
  const escudoPct = Math.min(100, Math.round((escudo / hpMax) * 100));

  const fill = document.getElementById("topHpFill");
  const shield = document.getElementById("topHpShieldFill");
  const valTxt = document.getElementById("topHpValorTxt");
  const detTxt = document.getElementById("topHpDetalleTxt");

  if (fill) {
    fill.style.width = pct + "%";
    fill.classList.toggle("mid", pct > 25 && pct <= 60);
    fill.classList.toggle("low", pct <= 25);
  }
  if (shield) {
    shield.classList.toggle("hidden", escudo <= 0);
    shield.style.width = escudoPct + "%";
  }
  if (valTxt) valTxt.textContent = hp + " / " + hpMax;
  if (detTxt) {
    detTxt.textContent = escudo > 0 ? (pct + "% · +" + escudo + " escudo") : (pct + "%");
  }
}

export function actualizarBarraXpSuperior() {
  normalizarFichaJugador();

  if (!document.getElementById("invDragStyle")) {
    const st = document.createElement("style");
    st.id = "invDragStyle";
    st.textContent = ".inv-item.dragging{opacity:0.55;border-style:dashed;}.inv-item.drag-over{outline:2px solid #38bdf8;background:rgba(56,189,248,0.14);}";
    document.head.appendChild(st);
  }
  const yo = state.yo;
  const nv = yo.nivel || 1;
  const req = xpNecesariaParaNivel(nv);
  const pct = nv >= NIVEL_MAX ? 100 : Math.max(0, Math.min(100, Math.round(((yo.xp || 0) / req) * 100)));
  const elNv = document.getElementById("topXpNivelTxt");
  const elDet = document.getElementById("topXpDetalleTxt");
  const elFill = document.getElementById("topXpFill");
  if (elNv) elNv.textContent = "Nivel " + nv + " / " + NIVEL_MAX;
  if (elDet) elDet.textContent = "XP: " + (yo.xp || 0) + " / " + req + " (" + pct + "%) · Pts libres: " + (yo.puntosStat || 0);
  if (elFill) elFill.style.width = pct + "%";
}

const PAPERDOLL_SLOTS = [
  { id: "casco", nombre: "Casco", x: 50, y: 9 },
  { id: "collar", nombre: "Collar", x: 50, y: 21 },
  { id: "hombreras", nombre: "Hombreras", x: 50, y: 33 },
  { id: "pecho", nombre: "Pechera / Chaqueta", x: 50, y: 46 },
  { id: "mano_derecha", nombre: "Mano derecha", x: 16, y: 47 },
  { id: "mano_izquierda", nombre: "Mano izquierda", x: 84, y: 47 },
  { id: "cinturon", nombre: "Cinturón", x: 50, y: 59 },
  { id: "pantalones", nombre: "Pantalones", x: 50, y: 71 },
  { id: "rodilleras", nombre: "Rodilleras", x: 50, y: 82 },
  { id: "botas", nombre: "Botas", x: 50, y: 93 }
];

const TIPO_LABEL_ES = {
  equipo: "Equipo (10 slots)",
  comerciable: "Comerciable",
  comercio: "Comerciable",
  consumible: "Consumible",
  trofeo: "Trofeo / Decorativo",
  misc: "Trofeo / Decorativo"
};

function asegurarSlotsEquipoJugador(yo) {
  if (!yo.equipo || typeof yo.equipo !== "object") yo.equipo = {};
  PAPERDOLL_SLOTS.forEach((s) => {
    if (!(s.id in yo.equipo)) yo.equipo[s.id] = null;
  });
}

export function actualizarResumenBotonesDrawer() {
  const yo = state.yo;
  asegurarSlotsEquipoJugador(yo);
  const eqCount = PAPERDOLL_SLOTS.filter((s) => Boolean(yo.equipo && yo.equipo[s.id])).length;
  const bM = document.getElementById("badgeDrawerMochila");
  const totalObjsMochila = (yo.mochila || []).reduce((acc, it) => acc + cantidadEntradaMochila(it), 0);
  if (bM) bM.textContent = totalObjsMochila + " obj · " + eqCount + "/" + PAPERDOLL_SLOTS.length;

  let totalEn = 0;
  let descEn = 0;
  const zonasEn = Object.keys(state.ENEMIGOS_POR_ZONA || {}).filter((zId) => zId !== "villa");
  (zonasEn.length ? zonasEn : ["bosque", "dunas"]).forEach((zId) => {
    const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
    totalEn += lista.length;
    lista.forEach((en) => {
      if (estaEnemigoDescubierto(en.id)) descEn += 1;
    });
  });
  const bB = document.getElementById("badgeDrawerBestiario");
  if (bB) bB.textContent = descEn + "/" + totalEn;
}

export function abrirDrawerDerecho(panel) {
  const modal = document.getElementById("drawerModal");
  const pM = document.getElementById("panelMochilaDrawer");
  const pB = document.getElementById("panelBestiario");
  const tit = document.getElementById("drawerModalTitulo");
  const badge = document.getElementById("drawerModalBadge");
  const btnM = document.getElementById("btnDrawer-mochila");
  const btnB = document.getElementById("btnDrawer-bestiario");
  if (!modal || !pM || !pB) return;

  state.drawerDerechoActivo = panel;
  if (!panel) {
    modal.classList.add("hidden");
    if (btnM) btnM.classList.remove("active");
    if (btnB) btnB.classList.remove("active");
    return;
  }

  modal.classList.remove("hidden");
  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }
  const win = modal.querySelector(".drawer-modal-window");
  let header = document.getElementById("drawerModalHeader");
  if (!header && win) {
    header = document.createElement("div");
    header.id = "drawerModalHeader";
    header.style.cssText =
      "display:flex;justify-content:space-between;align-items:center;gap:12px;" +
      "padding:0 0 10px 0;margin-bottom:10px;border-bottom:1px solid #2c3e5e;";
    header.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<h3 id="drawerModalTitulo" class="accent" style="margin:0;"></h3>' +
        '<span id="drawerModalBadge" class="pill"></span>' +
        '<button type="button" id="btnAgruparMochila" class="mini-btn main" title="Consolida todas las pilas de recursos iguales (madera, etc.)" onclick="if (window.agruparTodoMochila) window.agruparTodoMochila();">Agrupar iguales</button>' +
      '</div>' +
      '<button type="button" class="mini-btn" onclick="toggleDrawerDerecho(null)">Cerrar</button>';
    win.insertBefore(header, win.firstChild);
  }
  const titAct = document.getElementById("drawerModalTitulo");
  const badgeAct = document.getElementById("drawerModalBadge");
  const btnAgruparHeader = document.getElementById("btnAgruparMochila");
  if (btnAgruparHeader) {
    btnAgruparHeader.classList.toggle("hidden", panel !== "mochila");
  }

  pM.classList.toggle("hidden", panel !== "mochila");
  pB.classList.toggle("hidden", panel !== "bestiario");
  if (btnM) btnM.classList.toggle("active", panel === "mochila");
  if (btnB) btnB.classList.toggle("active", panel === "bestiario");

  if (panel === "mochila") {
    if (titAct) titAct.textContent = "Mochila y Equipo";
    if (badgeAct) badgeAct.textContent = "Inventario";
    pintarMochilaYEquipo();
  } else if (panel === "bestiario") {
    if (titAct) titAct.textContent = "Bestiario y Drops";
    if (badgeAct) badgeAct.textContent = "Enciclopedia";
    pintarTablaEnemigosDrops();
  }
}

export function toggleDrawerDerecho(panel) {
  if (!panel || state.drawerDerechoActivo === panel) {
    abrirDrawerDerecho(null);
  } else {
    abrirDrawerDerecho(panel);
  }
}

function obtenerTipoNoEquipable(obj, meta) {
  const slotRaw = meta && meta.slot ? String(meta.slot).trim().toLowerCase() : "";
  const tipoRaw = meta && meta.tipo ? String(meta.tipo).trim().toLowerCase() : "";
  if (!esSlotEquipable(slotRaw)) return slotRaw || tipoRaw || "misc";
  if (tipoRaw && !esSlotEquipable(tipoRaw)) return tipoRaw;
  return null;
}

function resolverSlotEquipo(obj, meta) {
  const validSlots = new Set(PAPERDOLL_SLOTS.map((s) => s.id));
  const rawSlot = meta && meta.slot ? String(meta.slot).trim().toLowerCase() : "";
  if (validSlots.has(rawSlot)) return rawSlot;

  const aliasMap = {
    arma: "mano_derecha",
    escudo: "mano_izquierda",
    mano: "mano_izquierda",
    cabeza: "casco",
    cuello: "collar",
    amuleto: "collar",
    torso: "pecho",
    armadura: "pecho",
    hombros: "hombreras",
    cintura: "cinturon",
    piernas: "pantalones",
    rodilla: "rodilleras",
    pies: "botas"
  };
  if (aliasMap[rawSlot]) return aliasMap[rawSlot];

  const lower = String(obj || "").toLowerCase();
  if (lower.includes("casco") || lower.includes("gorro") || lower.includes("sombrero") || lower.includes("yelmo")) return "casco";
  if (lower.includes("collar") || lower.includes("amuleto") || lower.includes("colgante") || lower.includes("gargantilla")) return "collar";
  if (lower.includes("hombrera")) return "hombreras";
  if (lower.includes("cintur") || lower.includes("faja")) return "cinturon";
  if (lower.includes("rodillera") || lower.includes("greba")) return "rodilleras";
  if (lower.includes("bota") || lower.includes("pantufla") || lower.includes("zapato") || lower.includes("sandalia")) return "botas";
  if (lower.includes("pantal") || lower.includes("calzas") || lower.includes("mallas")) return "pantalones";
  if (lower.includes("pechera") || lower.includes("chaqueta") || lower.includes("chaleco") || lower.includes("túnica") || lower.includes("tunica") || lower.includes("armadura")) return "pecho";
  if (lower.includes("espada") || lower.includes("daga") || lower.includes("tetera") || lower.includes("vara") || lower.includes("báculo") || lower.includes("hacha")) return "mano_derecha";
  return "mano_izquierda";
}

function renderizarPerfilPaperdollHtml(yo) {
  asegurarSlotsEquipoJugador(yo);
  const nodos = PAPERDOLL_SLOTS.map((s) => {
    const item = yo.equipo[s.id] || null;
    const filledClass = item ? " filled" : "";
    const labelItem = item ? escapeHtml(item) : "Vacío";
    const btnQuitar = item
      ? '<button type="button" class="mini-btn" style="padding:1px 6px; font-size:10px; margin-top:3px;" onclick="desequiparSlot(\'' + s.id + '\')">Quitar</button>'
      : '';
    return (
      '<div class="pd-slot' + filledClass + '" style="left:' + s.x + '%; top:' + s.y + '%;">' +
        '<div class="pd-slot-title">' + escapeHtml(s.nombre) + '</div>' +
        '<div class="pd-slot-item" title="' + labelItem + '">' + labelItem + '</div>' +
        btnQuitar +
      '</div>'
    );
  }).join("");

  return (
    '<style>' +
      '.pd-wrap{display:grid;grid-template-columns:1fr;gap:10px;align-items:start;}' +
      '.pd-stage{position:relative;min-height:460px;border:1px solid #2b3f5e;border-radius:12px;background:radial-gradient(circle at 50% 35%,rgba(56,189,248,0.12),rgba(9,14,24,0.96) 72%);overflow:hidden;}' +
      '.pd-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;}' +
      '.pd-slot{position:absolute;transform:translate(-50%,-50%);width:132px;padding:4px 6px;border-radius:8px;border:1px solid #33486b;background:rgba(13,20,34,0.93);text-align:center;box-shadow:0 6px 18px rgba(0,0,0,0.45);z-index:2;}' +
      '.pd-slot.filled{border-color:#f59e0b;background:rgba(34,24,10,0.94);}' +
      '.pd-slot-title{font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#93c5fd;font-weight:700;}' +
      '.pd-slot-item{font-size:11px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px;}' +
      '.pd-side-list{display:flex;flex-direction:column;gap:6px;max-height:460px;overflow-y:auto;}' +
    '</style>' +
    '<div class="pd-wrap">' +
      '<div class="pd-stage" style="min-height:520px;">' +
        '<svg class="pd-svg" viewBox="0 0 400 500" aria-hidden="true">' +
          '<circle cx="200" cy="64" r="28" fill="none" stroke="#64748b" stroke-width="2.5" stroke-dasharray="5 3"/>' +
          '<path d="M174 92 L226 92 L248 128 L286 156 L266 184 L244 166 L244 275 L234 360 L238 468 L206 468 L202 365 L198 365 L194 468 L162 468 L166 360 L156 275 L156 166 L134 184 L114 156 L152 128 Z" fill="rgba(148,163,184,0.06)" stroke="#64748b" stroke-width="2.5"/>' +
          '<line x1="156" y1="166" x2="72" y2="235" stroke="#475569" stroke-width="2" stroke-dasharray="4 4"/>' +
          '<line x1="244" y1="166" x2="328" y2="235" stroke="#475569" stroke-width="2" stroke-dasharray="4 4"/>' +
        '</svg>' +
        nodos +
      '</div>' +
    '</div>'
  );
}

export function pintarMochilaYEquipo() {
  const yo = state.yo;
  asegurarSlotsEquipoJugador(yo);
  const panel = document.getElementById("panelMochilaDrawer");
  const lista = document.getElementById("listaMochilaDetallada");
  const mochTxt = document.getElementById("mochilaTxt");
  const pesoAct = calcularPesoActualMochila(yo);
  const pesoMax = calcularPesoMaxMochila(yo);
  const totalObjsMochila = (yo.mochila || []).reduce((acc, it) => acc + cantidadEntradaMochila(it), 0);
  if (mochTxt) {
    mochTxt.textContent = "Objetos en bolsa: " + totalObjsMochila + " · Peso: " + pesoAct + " / " + pesoMax + " kg";
    const header = document.getElementById("drawerModalHeader");
    let btnAgrupar = document.getElementById("btnAgruparMochila");
    if (header) {
      if (!btnAgrupar) {
        btnAgrupar = document.createElement("button");
        btnAgrupar.type = "button";
        btnAgrupar.id = "btnAgruparMochila";
        btnAgrupar.className = "mini-btn main";
        btnAgrupar.textContent = "Agrupar iguales";
        btnAgrupar.title = "Consolida todas las pilas de recursos iguales (madera, etc.)";
        btnAgrupar.onclick = () => agruparTodoMochila();
      }
      const cerrarBtn = header.querySelector('button[onclick*="toggleDrawerDerecho(null)"]');
      if (cerrarBtn && btnAgrupar.parentNode !== header) {
        header.insertBefore(btnAgrupar, cerrarBtn);
      } else if (cerrarBtn && btnAgrupar.nextSibling !== cerrarBtn) {
        header.insertBefore(btnAgrupar, cerrarBtn);
      }
      btnAgrupar.classList.toggle("hidden", state.drawerDerechoActivo !== "mochila");
    }
    const bar = document.getElementById("mochilaAccionesBar");
    if (bar && bar.parentNode) {
      bar.parentNode.removeChild(bar);
    }
    if (btnAgrupar) {
      const counts = new Map();
      let hayDuplicados = false;
      const catEfCheck = obtenerCatalogoEfectivo();
      (yo.mochila || []).forEach((entry) => {
        const nom = String(nombreEntradaMochila(entry) || "").trim().toLowerCase();
        const meta = catEfCheck[nombreEntradaMochila(entry)] || infoObjeto(nombreEntradaMochila(entry));
        if (!nom || !esEntradaStackable(entry, meta)) return;
        const n = (counts.get(nom) || 0) + 1;
        counts.set(nom, n);
        if (n > 1) hayDuplicados = true;
      });
      btnAgrupar.disabled = !hayDuplicados;
    }
  }

  if (panel && lista && mochTxt) {
    let layout = document.getElementById("mochilaSplitLayout");
    let colIzq = document.getElementById("mochilaColIzquierda");
    let colDer = document.getElementById("mochilaColDerecha");
    if (!layout) {
      layout = document.createElement("div");
      layout.id = "mochilaSplitLayout";
      layout.style.display = "grid";
      layout.style.gridTemplateColumns = window.innerWidth < 760 ? "1fr" : "minmax(260px, 0.85fr) minmax(360px, 1.25fr)";
      layout.style.gap = "16px";
      layout.style.alignItems = "stretch";

      colIzq = document.createElement("div");
      colIzq.id = "mochilaColIzquierda";
      colIzq.style.display = "flex";
      colIzq.style.flexDirection = "column";
      colIzq.style.height = "100%";
      colDer = document.createElement("div");
      colDer.id = "mochilaColDerecha";

      mochTxt.parentNode.insertBefore(layout, mochTxt);
      colIzq.appendChild(mochTxt);
      colIzq.appendChild(lista);
      layout.appendChild(colIzq);
      layout.appendChild(colDer);
    }

    lista.style.flex = "1 1 auto";
    lista.style.minHeight = "520px";
    lista.style.maxHeight = "520px";
    lista.style.overflowY = "auto";

    if (!yo.mochila || yo.mochila.length === 0) {
      lista.innerHTML = '<div class="muted">Tu mochila está vacía.</div>';
    } else {
      const catEf = obtenerCatalogoEfectivo();
      lista.innerHTML = yo.mochila.map((entry, idx) => {
        const nombre = nombreEntradaMochila(entry);
        const cant = cantidadEntradaMochila(entry);
        const meta = catEf[nombre] || infoObjeto(nombre);
        const esStack = esEntradaStackable(entry, meta);
        const tipoNoEq = esStack ? "material" : obtenerTipoNoEquipable(nombre, meta);
        const slotId = resolverSlotEquipo(nombre, meta);
        const slotMeta = PAPERDOLL_SLOTS.find((s) => s.id === slotId);
        const abs = !esStack && esObjetoAbsorbible(nombre);
        const pesoUnit = (entry && typeof entry === "object" && typeof entry.pesoUnit === "number")
          ? entry.pesoUnit
          : (typeof meta.peso === "number" ? meta.peso : 1);
        const pesoTotal = Math.round(pesoUnit * cant * 100) / 100;
        const tituloObj = esStack ? (nombre + " · " + pesoTotal + " kg") : nombre;
        const tipoLabel = esStack ? "Material apilable" : (tipoNoEq ? (TIPO_LABEL_ES[tipoNoEq] || tipoNoEq) : (slotMeta ? slotMeta.nombre : ""));
        const btnAccion = tipoNoEq === "consumible"
          ? '<button class="mini-btn main" type="button" onclick="usarConsumibleMochila(' + idx + ')">Usar</button>'
          : (tipoNoEq
              ? '<span class="muted" style="font-size:11px;">No equipable</span>'
              : '<button class="mini-btn main" type="button" onclick="equiparObjeto(' + idx + ')">Equipar</button>');
        const dragAttrs = esStack
          ? (' draggable="true"'
              + ' data-inv-idx="' + idx + '"'
              + ' data-inv-nombre="' + escapeHtml(nombre.toLowerCase()) + '"'
              + ' ondragstart="window.__dragInvIdx=' + idx + ';event.dataTransfer.setData(\'text/plain\',\'' + idx + '\');event.dataTransfer.effectAllowed=\'move\';this.classList.add(\'dragging\');"'
              + ' ondragend="window.__dragInvIdx=null;this.classList.remove(\'dragging\');document.querySelectorAll(\'.inv-item.drag-over\').forEach(function(el){el.classList.remove(\'drag-over\');});"'
              + ' ondragover="var srcIdx=Number(window.__dragInvIdx!=null?window.__dragInvIdx:event.dataTransfer.getData(\'text/plain\'));if(!isNaN(srcIdx)&&srcIdx!==' + idx + '){event.preventDefault();this.classList.add(\'drag-over\');}"'
              + ' ondragleave="this.classList.remove(\'drag-over\');"'
              + ' ondrop="event.preventDefault();this.classList.remove(\'drag-over\');var srcIdx=Number(window.__dragInvIdx!=null?window.__dragInvIdx:event.dataTransfer.getData(\'text/plain\'));window.__dragInvIdx=null;agruparItemsMochila(srcIdx,' + idx + ');"'
              + ' title="Arrastra sobre otro ' + escapeHtml(nombre) + ' para agrupar"')
          : '';
        return (
          '<div class="inv-item"' + dragAttrs + '>' +
            '<div>' +
              '<strong>' + escapeHtml(tituloObj) + '</strong>' +
              '<div class="inv-item-meta">' + escapeHtml((tipoLabel ? tipoLabel + " · " : "") + (cant > 1 ? ("x" + cant + " · ") : "") + (meta.desc || "Recurso recolectable")) + '</div>' +
            '</div>' +
            '<div class="row" style="gap:4px;">' +
              (abs ? '<button class="mini-btn" type="button" onclick="absorberObjetoMochila(' + idx + ')">Absorber</button>' : '') +
              btnAccion +
            '</div>' +
          '</div>'
        );
      }).join("");
    }

    colDer.innerHTML = renderizarPerfilPaperdollHtml(yo);
  }
}

export function agruparItemsMochila(idxOrigen, idxDestino) {
  const yo = state.yo;
  if (!yo || !Array.isArray(yo.mochila)) return;
  const iOrig = Number(idxOrigen);
  const iDest = Number(idxDestino);
  if (Number.isNaN(iOrig) || Number.isNaN(iDest) || iOrig === iDest) return;
  if (iOrig < 0 || iOrig >= yo.mochila.length || iDest < 0 || iDest >= yo.mochila.length) return;

  const entryOrig = yo.mochila[iOrig];
  const entryDest = yo.mochila[iDest];
  const nomOrig = nombreEntradaMochila(entryOrig).toLowerCase();
  const nomDest = nombreEntradaMochila(entryDest).toLowerCase();
  if (!nomOrig || nomOrig !== nomDest) return;

  const catEf = obtenerCatalogoEfectivo();
  const metaDest = catEf[nombreEntradaMochila(entryDest)] || infoObjeto(nombreEntradaMochila(entryDest));
  const stackable = esEntradaStackable(entryOrig, metaDest) || esEntradaStackable(entryDest, metaDest);
  if (!stackable) return;

  const cantOrig = cantidadEntradaMochila(entryOrig);
  const cantDest = cantidadEntradaMochila(entryDest);
  const pesoUnit =
    (entryDest && typeof entryDest === "object" && typeof entryDest.pesoUnit === "number")
      ? entryDest.pesoUnit
      : ((entryOrig && typeof entryOrig === "object" && typeof entryOrig.pesoUnit === "number")
          ? entryOrig.pesoUnit
          : (typeof metaDest.peso === "number" ? metaDest.peso : 1));

  const nombreFinal = nombreEntradaMochila(entryDest) || nombreEntradaMochila(entryOrig);
  const nuevoStack = {
    id: (entryDest && entryDest.id) || nomDest,
    nombre: nombreFinal,
    tipo: (entryDest && entryDest.tipo) || (entryOrig && entryOrig.tipo) || metaDest.tipo || "material",
    stackable: true,
    cantidad: cantDest + cantOrig,
    pesoUnit
  };

  yo.mochila.splice(iOrig, 1);
  const destFinal = iOrig < iDest ? iDest - 1 : iDest;
  yo.mochila[destFinal] = nuevoStack;

  logMensaje("Mochila", "Agrupaste <strong>" + escapeHtml(nombreFinal) + "</strong> (x" + nuevoStack.cantidad + ").");
  pintarTodo();
  guardarPartida();
}

export function agruparTodoMochila() {
  normalizarFichaJugador();
  const yo = state.yo;
  if (!yo || !Array.isArray(yo.mochila) || yo.mochila.length < 2) return;

  const catEf = obtenerCatalogoEfectivo();
  const grupos = new Map();
  const orden = [];
  let consolidados = 0;

  yo.mochila.forEach((entry) => {
    const nombre = nombreEntradaMochila(entry);
    const key = String(nombre || "").trim().toLowerCase();
    const meta = catEf[nombre] || infoObjeto(nombre);
    const stackable = esEntradaStackable(entry, meta);

    if (!key || !stackable) {
      orden.push({ stackable: false, entry });
      return;
    }

    const cant = cantidadEntradaMochila(entry);
    const pesoUnit =
      (entry && typeof entry === "object" && typeof entry.pesoUnit === "number")
        ? entry.pesoUnit
        : (typeof meta.peso === "number" ? meta.peso : 1);

    if (!grupos.has(key)) {
      const base = {
        id: (entry && entry.id) || key,
        nombre: nombre,
        tipo: (entry && entry.tipo) || meta.tipo || "material",
        stackable: true,
        cantidad: cant,
        pesoUnit
      };
      grupos.set(key, base);
      orden.push({ stackable: true, key });
    } else {
      const acc = grupos.get(key);
      acc.cantidad += cant;
      if (typeof acc.pesoUnit !== "number" && typeof pesoUnit === "number") {
        acc.pesoUnit = pesoUnit;
      }
      consolidados += 1;
    }
  });

  if (consolidados === 0) {
    logMensaje("Mochila", "No había recursos duplicados apilables para agrupar.");
    return;
  }

  yo.mochila = orden.map((item) => (item.stackable ? grupos.get(item.key) : item.entry));
  logMensaje("Mochila", "Agrupaste todos los recursos iguales (" + consolidados + " pila(s) consolidadas).");
  pintarTodo();
  guardarPartida();
}

export function usarConsumibleMochila(idx) {
  normalizarFichaJugador();
  const yo = state.yo;
  if (!Array.isArray(yo.mochila) || idx < 0 || idx >= yo.mochila.length) return;
  const entry = yo.mochila[idx];
  const obj = nombreEntradaMochila(entry);
  const catEf = obtenerCatalogoEfectivo();
  const meta = catEf[obj] || infoObjeto(obj);
  const maxHp = calcularVidaMaxima();
  const curacion = Math.max(10, Number(meta.curacionHp ?? meta.hp ?? 20) || 20);
  yo.mochila.splice(idx, 1);
  yo.hp = Math.min(maxHp, (yo.hp || 0) + curacion);
  logMensaje("Consumible", "Usaste <strong>" + escapeHtml(obj) + "</strong> y recuperaste +" + curacion + " HP.");
  pintarTodo();
  guardarPartida();
}

export function equiparObjeto(idx) {
  normalizarFichaJugador();
  const yo = state.yo;
  asegurarSlotsEquipoJugador(yo);
  if (!Array.isArray(yo.mochila) || idx < 0 || idx >= yo.mochila.length) return;
  const entry = yo.mochila[idx];
  const obj = nombreEntradaMochila(entry);
  const catEf = obtenerCatalogoEfectivo();
  const meta = catEf[obj] || infoObjeto(obj);
  const tipoNoEq = obtenerTipoNoEquipable(obj, meta);
  if (tipoNoEq) {
    const label = TIPO_LABEL_ES[tipoNoEq] || tipoNoEq;
    logMensaje("Equipo", "<strong>" + escapeHtml(obj) + "</strong> es un <em>" + escapeHtml(label) + "</em> y no se equipa en el perfil.");
    return;
  }
  const slotId = resolverSlotEquipo(obj, meta);
  const prev = yo.equipo[slotId] || null;

  yo.mochila.splice(idx, 1);
  if (prev) yo.mochila.push(prev);
  yo.equipo[slotId] = obj;

  const slotLabel = (PAPERDOLL_SLOTS.find((s) => s.id === slotId) || {}).nombre || nombreSlotLegible(slotId);
  logMensaje("Equipo", "Equipaste <strong>" + escapeHtml(obj) + "</strong> en <strong>" + escapeHtml(slotLabel) + "</strong>.");
  pintarTodo();
  guardarPartida();
}

export function desequiparSlot(slotId) {
  const yo = state.yo;
  asegurarSlotsEquipoJugador(yo);
  if (!yo.equipo[slotId]) return;
  yo.mochila.push(yo.equipo[slotId]);
  yo.equipo[slotId] = null;
  pintarTodo();
  guardarPartida();
}

export function absorberObjetoMochila(idx) {
  const yo = state.yo;
  if (!yo.mochila || idx < 0 || idx >= yo.mochila.length) return;
  const entry = yo.mochila[idx];
  const obj = nombreEntradaMochila(entry);
  const meta = state.DROPS_ABSORBIBLES[obj];
  if (!meta) return;
  if (cantidadEntradaMochila(entry) > 1) entry.cantidad = cantidadEntradaMochila(entry) - 1;
  else yo.mochila.splice(idx, 1);
  yo.resistencias[meta.elemento] = (yo.resistencias[meta.elemento] || 0) + (meta.resistenciaBonus || 0);
  const msg = "Absorbiste «" + obj + "» y ganaste +" + meta.resistenciaBonus + " Resistencia a " + meta.elemento + ".";
  const mEl = document.getElementById("msgAbsorcion");
  if (mEl) mEl.textContent = msg;
  logMensaje("Absorción", msg);
  pintarTodo();
  guardarPartida();
}

export function pintarTablaEnemigosDrops() {
  const tbody = document.getElementById("tbodyEnemigosDrops");
  if (!tbody) return;
  let html = "";
  const zonasEn = Object.keys(state.ENEMIGOS_POR_ZONA || {}).filter((zId) => zId !== "villa");
  (zonasEn.length ? zonasEn : ["bosque", "dunas"]).forEach((zId) => {
    const lista = Array.isArray(state.ENEMIGOS_POR_ZONA[zId]) ? state.ENEMIGOS_POR_ZONA[zId] : [];
    const zNombre = ZONAS[zId] ? ZONAS[zId].nombre : zId;
    lista.forEach((en) => {
      const desc = estaEnemigoDescubierto(en.id);
      if (!desc) {
        html +=
          '<tr class="undiscovered-row">' +
            '<td><div class="enemy-mini-svg">?</div></td>' +
            '<td class="undiscovered-cell">Enemigo desconocido</td>' +
            '<td>' + escapeHtml(zNombre) + '</td>' +
            '<td class="undiscovered-cell">--</td>' +
            '<td class="undiscovered-cell">Derrota a este enemigo para revelar</td>' +
            '<td class="undiscovered-cell">--</td>' +
          '</tr>';
      } else {
        const dropName = en.dropGarantizadoOProb || "";
        const dMeta = state.DROPS_ABSORBIBLES[dropName];
        const dropsTexto = (Array.isArray(en.drops) && en.drops.length > 0)
          ? en.drops.map((d) => {
              const rango = (d.min && d.max && d.min !== d.max) ? (" x" + d.min + "-" + d.max) : (d.min > 1 ? (" x" + d.min) : "");
              const prob = d.garantizado ? "Garant." : ((d.chance ?? 0) + "%");
              return d.item + rango + " (" + prob + ")";
            }).join(", ")
          : (en.dropsPosibles || [dropName]).filter(Boolean).join(", ");
        html +=
          '<tr>' +
            '<td><div class="enemy-mini-svg">' + (en.svgArte || "👾") + '</div></td>' +
            '<td><strong>' + escapeHtml(en.nombre) + '</strong><br/><span class="muted">Elem: ' + escapeHtml(en.elemento) + '</span></td>' +
            '<td>' + escapeHtml(zNombre) + '<br/><span class="muted">' + escapeHtml(en.rangoNivel || "") + '</span></td>' +
            '<td>' + (en.xpBase || 0) + ' XP</td>' +
            '<td>' + escapeHtml(dropsTexto) + '</td>' +
            '<td>' + (dMeta ? ('<span class="absorb-badge">+' + dMeta.resistenciaBonus + ' Res. ' + escapeHtml(dMeta.elemento) + '</span>') : '--') + '</td>' +
          '</tr>';
      }
    });
  });
  tbody.innerHTML = html || '<tr><td colspan="6" class="muted">No hay enemigos registrados.</td></tr>';
}

export function pintarItemsCombate() {
  const cont = document.getElementById("combatItemsList");
  if (!cont) return;
  const moch = state.yo.mochila || [];
  if (moch.length === 0) {
    cont.innerHTML = '<div class="muted">No llevas objetos en la mochila.</div>';
    return;
  }
  cont.innerHTML = moch.map((entry, idx) => {
    const nombre = nombreEntradaMochila(entry);
    const cant = cantidadEntradaMochila(entry);
    return (
      '<div class="inv-item">' +
        '<span><strong>' + escapeHtml(nombre) + '</strong>' + (cant > 1 ? (' <span class="muted">x' + cant + '</span>') : '') + '</span>' +
        '<button class="mini-btn main" type="button" onclick="combateEjecutarItem(' + idx + ')">Usar / Lanzar</button>' +
      '</div>'
    );
  }).join("");
}

export function pintarFichaStats() {
  normalizarFichaJugador();
  const yo = state.yo;
  const bonos = obtenerBonosDetalladosEquipo();
  const req = xpNecesariaParaNivel(yo.nivel);

  const resF = document.getElementById("resumenFicha");
  if (resF) resF.textContent = "Nivel " + yo.nivel + "/" + NIVEL_MAX + " · XP " + yo.xp + "/" + req + " · Puntos de atributo libres: " + yo.puntosStat;
  const badgeN = document.getElementById("badgeNivelXp");
  if (badgeN) badgeN.textContent = "Nv. " + yo.nivel + " · " + yo.xp + " / " + req + " XP";

  CLAVES_ATRIBUTOS.forEach((k) => {
    const el = document.getElementById("stat-" + k);
    if (!el) return;
    const base = yo.atributos[k] || 1;
    const bEq = bonos.atributos[k] || 0;
    el.textContent = bEq > 0 ? (base + " (+" + bEq + ")") : String(base);
    el.classList.toggle("equip-boosted", bEq > 0);
    el.title = bEq > 0 ? ("Equipo: " + bonos.fuentesAtributos[k].join(", ")) : "";

    let btn = document.getElementById("btn-stat-plus-" + k);
    if (!btn && el.parentNode) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.id = "btn-stat-plus-" + k;
      btn.className = "mini-btn main";
      btn.textContent = "+";
      btn.title = "Asignar 1 punto a " + k;
      btn.style.marginLeft = "6px";
      btn.style.padding = "1px 7px";
      btn.onclick = () => gastarPuntoStat(k, 1);
      el.parentNode.appendChild(btn);
    }
    if (btn) {
      const puedeSumar = (yo.puntosStat || 0) > 0;
      btn.classList.toggle("hidden", !puedeSumar);
      btn.disabled = !puedeSumar;
    }
  });

  CLAVES_RESISTENCIAS.forEach((rk) => {
    const el = document.getElementById("res-" + rk);
    if (!el) return;
    const base = yo.resistencias[rk] || 0;
    const bEq = bonos.resistencias[rk] || 0;
    el.textContent = bEq > 0 ? (base + " (+" + bEq + ")") : String(base);
    el.classList.toggle("equip-boosted", bEq > 0);
    el.title = bEq > 0 ? ("Equipo: " + bonos.fuentesResistencias[rk].join(", ")) : "";
  });

  const oroBox = document.getElementById("oroEquipoBonusBox");
  const oroRes = document.getElementById("oroEquipoBonusResumen");
  const oroBadge = document.getElementById("oroEquipoBonusBadge");
  const tieneOro = bonos.extraOroTrato > 0 || bonos.extraOroExplora > 0;
  if (oroBox) oroBox.classList.toggle("has-bonus", tieneOro);
  if (oroRes) oroRes.textContent = tieneOro ? bonos.fuentesOro.join(" · ") : "Sin bonus de equipo";
  if (oroBadge) oroBadge.textContent = "+" + bonos.extraOroTrato + " trato / +" + bonos.extraOroExplora + " botín";
}

export function gastarPuntoStat(statKey, cant) {
  normalizarFichaJugador();
  const yo = state.yo;
  const n = Math.max(1, parseInt(cant || 1, 10) || 1);
  if (yo.puntosStat < n) {
    const msg = document.getElementById("msgFicha");
    if (msg) msg.textContent = "No te quedan puntos de atributo libres.";
    return;
  }
  yo.atributos[statKey] = (yo.atributos[statKey] || 1) + n;
  yo.puntosStat -= n;
  pintarTodo();
  guardarPartida();
}

const MERCADO_CATEGORIAS = [
  { id: "todas", label: "Todo" },
  { id: "equipo", label: "Equipo" },
  { id: "comerciable", label: "Comerciables" },
  { id: "consumible", label: "Consumibles" },
  { id: "trofeo", label: "Trofeos / Decorativos" }
];

function resolverCategoriaMercado(item, meta) {
  const raw = (item && item.tipo) || (meta && meta.tipo) || "";
  const t = String(raw || "").trim().toLowerCase();
  if (["equipo", "comerciable", "consumible", "trofeo"].includes(t)) return t;
  if (t === "comercio") return "comerciable";
  if (t === "misc" || t === "decorativo") return "trofeo";
  const slot = String((item && item.slot) || (meta && meta.slot) || "").trim().toLowerCase();
  if (slot === "consumible") return "consumible";
  if (slot === "comercio") return "comerciable";
  if (slot === "misc" || slot === "trofeo" || slot === "ninguno") return "trofeo";
  return "equipo";
}

export function seleccionarCategoriaMercado(catId) {
  const valid = new Set(MERCADO_CATEGORIAS.map((c) => c.id));
  state.categoriaMercadoActiva = valid.has(catId) ? catId : "todas";
  pintarTienda();
}

export function seleccionarTabTienda(tab) {
  state.tabTiendaActiva = tab;
  ["comprar", "vender", "apuesta"].forEach((t) => {
    const b = document.getElementById("btnShopTab-" + t);
    const p = document.getElementById("shopPanel-" + t);
    if (b) b.classList.toggle("active", t === tab);
    if (p) p.classList.toggle("hidden", t !== tab);
  });
  pintarTienda();
}

export function pintarTienda() {
  const yo = state.yo;
  const lc = document.getElementById("listaTiendaComprar");
  const lv = document.getElementById("listaTiendaVender");
  const catEf = obtenerCatalogoEfectivo();
  const stockZona = obtenerStockMercadoZona(yo.zona || "villa");
  const catActiva = state.categoriaMercadoActiva || "todas";

  if (lc) {
    const pesoAct = calcularPesoActualMochila(yo);
    const pesoMax = calcularPesoMaxMochila(yo);
    const entradasConIdx = stockZona.map((item, idx) => {
      const meta = catEf[item.nombre] || CATALOGO_OBJETOS[item.nombre] || {};
      const categoria = resolverCategoriaMercado(item, meta);
      return { item, idx, meta, categoria };
    });

    const conteos = { todas: entradasConIdx.length, equipo: 0, comerciable: 0, consumible: 0, trofeo: 0 };
    entradasConIdx.forEach((e) => {
      conteos[e.categoria] = (conteos[e.categoria] || 0) + 1;
    });

    const tabsHtml =
      '<div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:8px;">' +
        MERCADO_CATEGORIAS.map((c) => {
          const act = c.id === catActiva ? " active main" : "";
          const cnt = conteos[c.id] || 0;
          return '<button type="button" class="mini-btn' + act + '" onclick="seleccionarCategoriaMercado(\'' + c.id + '\')">' +
            escapeHtml(c.label) + ' (' + cnt + ')' +
          '</button>';
        }).join("") +
      '</div>';

    const filtradas = catActiva === "todas"
      ? entradasConIdx
      : entradasConIdx.filter((e) => e.categoria === catActiva);

    const cabeceraPeso = '<div class="muted" style="font-size:11px;margin-bottom:6px;">Mercado de ' + escapeHtml(yo.zona || "villa") + ' · Carga: ' + pesoAct + ' / ' + pesoMax + ' kg</div>';
    const listaHtml = filtradas.length === 0
      ? '<div class="muted" style="padding:8px 0;">No hay objetos de esta categoría en el mercado de esta zona.</div>'
      : filtradas.map(({ item, idx, meta, categoria }) => {
          const pesoVal = typeof item.peso === "number" ? item.peso : (meta.peso ?? 1);
          const tipoLabel = TIPO_LABEL_ES[categoria] || categoria;
          return (
            '<div class="shop-item">' +
              '<div>' +
                '<strong>' + escapeHtml(item.nombre) + '</strong> ' +
                '<span class="pill" style="font-size:10px;padding:1px 6px;">' + escapeHtml(tipoLabel) + '</span>' +
                '<div class="muted" style="font-size:11px;">' + escapeHtml((pesoVal + " kg · ") + (meta.desc || "")) + '</div>' +
              '</div>' +
              '<div class="row"><span class="price-tag">' + item.precio + ' oro</span><button class="mini-btn main" type="button" onclick="comprarObjetoTienda(' + idx + ')">Comprar</button></div>' +
            '</div>'
          );
        }).join("");

    lc.innerHTML = cabeceraPeso + tabsHtml + listaHtml;
  }
  if (lv) {
    if (!yo.mochila || yo.mochila.length === 0) {
      lv.innerHTML = '<div class="muted">No tienes objetos en la mochila para vender.</div>';
    } else {
      lv.innerHTML = yo.mochila.map((entry, idx) => {
        const nombre = nombreEntradaMochila(entry);
        const cant = cantidadEntradaMochila(entry);
        const meta = catEf[nombre] || CATALOGO_OBJETOS[nombre] || {};
        const pvUnit = meta.precioVenta || 3;
        const pesoUnit = (entry && typeof entry === "object" && typeof entry.pesoUnit === "number")
          ? entry.pesoUnit
          : (typeof meta.peso === "number" ? meta.peso : 1);
        const pesoTotal = Math.round(pesoUnit * cant * 100) / 100;
        const esStack = esEntradaStackable(entry, meta);
        const pv1 = pvUnit + calcularBonosEquipo().extraOroTrato;
        const btnStack = esStack && cant > 1
          ? '<button class="mini-btn main" type="button" onclick="venderStackCompletoMochila(' + idx + ')">Vender todo (+' + (pv1 * cant) + ')</button>'
          : '';
        return (
          '<div class="shop-item">' +
            '<span><strong>' + escapeHtml(nombre) + '</strong> <span class="muted" style="font-size:11px;">(' + pesoTotal + ' kg' + (cant > 1 ? (' · x' + cant) : '') + ')</span></span>' +
            '<div class="row"><span class="price-tag">+' + pv1 + ' oro</span><button class="mini-btn" type="button" onclick="venderObjetoMochila(' + idx + ')">Vender</button>' + btnStack + '</div>' +
          '</div>'
        );
      }).join("");
    }
  }
}

export function comprarObjetoTienda(idx) {
  const stockZona = obtenerStockMercadoZona(state.yo.zona || "villa");
  const item = (typeof idx === "number" && idx >= 0 && stockZona[idx]) ? stockZona[idx] : TIENDA_STOCK[idx];
  const msg = document.getElementById("msgMercadoModal");
  if (!item) return;
  if ((state.yo.oro || 0) < item.precio) {
    if (msg) msg.textContent = "No tienes suficiente oro para comprar " + item.nombre + ".";
    return;
  }
  const chkPeso = puedeAnadirPeso(item.nombre, 1, state.yo);
  if (!chkPeso.ok) {
    if (msg) msg.textContent = "No cabe en tu mochila (" + chkPeso.futuro + " / " + chkPeso.max + " kg).";
    return;
  }
  state.yo.oro -= item.precio;
  anadirEntradaMochilaApilable(state.yo, item.nombre, 1, { peso: item.peso });
  registrarEventoMision("compra_mercado", {
    cantidad: 1,
    item: item.nombre,
    enMercadoLocal: esCasillaMercado(state.yo.zona, state.yo.x, state.yo.y)
  });
  if (msg) msg.textContent = "Compraste «" + item.nombre + "» por " + item.precio + " oro.";
  pintarTodo();
  pintarTienda();
  guardarPartida();
}

export function venderObjetoMochila(idx) {
  const yo = state.yo;
  const msg = document.getElementById("msgMercadoModal");
  if (!yo.mochila || idx < 0 || idx >= yo.mochila.length) return;
  const entry = yo.mochila[idx];
  const obj = nombreEntradaMochila(entry);
  const cant = cantidadEntradaMochila(entry);
  const catEf = obtenerCatalogoEfectivo();
  const meta = catEf[obj] || CATALOGO_OBJETOS[obj] || {};
  const pv = (meta.precioVenta || 3) + calcularBonosEquipo().extraOroTrato;
  if (cant > 1) entry.cantidad = cant - 1;
  else yo.mochila.splice(idx, 1);
  yo.oro = (yo.oro || 0) + pv;
  if (msg) msg.textContent = "Vendiste 1 «" + obj + "» por " + pv + " oro.";
  pintarTodo();
  pintarTienda();
  guardarPartida();
}

export function venderStackCompletoMochila(idx) {
  const yo = state.yo;
  const msg = document.getElementById("msgMercadoModal");
  if (!yo.mochila || idx < 0 || idx >= yo.mochila.length) return;
  const entry = yo.mochila[idx];
  const obj = nombreEntradaMochila(entry);
  const cant = cantidadEntradaMochila(entry);
  const catEf = obtenerCatalogoEfectivo();
  const meta = catEf[obj] || CATALOGO_OBJETOS[obj] || {};
  const pvUnit = (meta.precioVenta || 3) + calcularBonosEquipo().extraOroTrato;
  const totalOro = pvUnit * cant;
  yo.mochila.splice(idx, 1);
  yo.oro = (yo.oro || 0) + totalOro;
  if (msg) msg.textContent = "Vendiste x" + cant + " «" + obj + "» por " + totalOro + " oro.";
  pintarTodo();
  pintarTienda();
  guardarPartida();
}

export function regatearObjeto() {
  const yo = state.yo;
  const msg = document.getElementById("msgMercadoModal");
  if ((yo.oro || 0) < 10) {
    if (msg) msg.textContent = "Necesitas al menos 10 oro para regatear.";
    return;
  }
  yo.oro -= 10;
  yo.mochila.push("Ticket de regateo ganador");
  if (msg) msg.textContent = "¡Regateo exitoso! Conseguiste «Ticket de regateo ganador».";
  pintarTodo();
  pintarTienda();
  guardarPartida();
}

export function comerciarOro() {
  const inp = document.getElementById("inpOroComercio");
  const msg = document.getElementById("msgMercadoModal");
  const cant = Math.max(1, parseInt(inp && inp.value, 10) || 5);
  if ((state.yo.oro || 0) < cant) {
    if (msg) msg.textContent = "No tienes suficiente oro para apostar.";
    return;
  }
  const gana = Math.random() < 0.5;
  if (gana) {
    const ganancia = cant + calcularBonosEquipo().extraOroTrato;
    state.yo.oro += ganancia;
    if (msg) msg.textContent = "¡Ganaste el trato! +" + ganancia + " oro.";
  } else {
    state.yo.oro -= cant;
    if (msg) msg.textContent = "Perdiste el regateo: -" + cant + " oro.";
  }
  pintarTodo();
  guardarPartida();
}

export function seleccionarCanalChat(canal) {
  state.canalChatActivo = canal;
  ["casilla", "zona", "global", "todo"].forEach((c) => {
    const b = document.getElementById("btnCanal-" + c);
    if (b) b.classList.toggle("active", c === canal);
  });
  const info = document.getElementById("chatCanalInfo");
  const inp = document.getElementById("chatInp");
  const labels = {
    casilla: "Casilla (" + state.yo.x + ", " + state.yo.y + ")",
    zona: "Zona (Nivel 2)",
    global: "Global",
    todo: "Todo + Crónica"
  };
  if (info) info.textContent = "Canal: " + (labels[canal] || canal);
  if (inp) inp.placeholder = "Escribe en " + (labels[canal] || canal) + "...";
  renderizarChat();
}

export function logMensaje(etiqueta, textoHtml) {
  state.mensajesCronicaLocal.push({
    tipo: "sistema",
    autor: etiqueta,
    texto: textoHtml,
    ts: Date.now()
  });
  if (state.mensajesCronicaLocal.length > 80) state.mensajesCronicaLocal.shift();
  renderizarChat();
}

export function renderizarChat() {
  const el = document.getElementById("chatLog");
  if (!el) return;
  const canal = state.canalChatActivo;
  const yo = state.yo;
  const todos = [];

  state.mensajesChatNube.forEach((m) => {
    const pasa =
      canal === "todo" ||
      canal === "global" ||
      (canal === "zona" && m.zona === yo.zona) ||
      (canal === "casilla" && m.zona === yo.zona && Number(m.x) === Number(yo.x) && Number(m.y) === Number(yo.y));
    if (pasa) todos.push(m);
  });

  if (canal === "todo" || state.mensajesChatNube.length === 0) {
    state.mensajesCronicaLocal.forEach((c) => todos.push(c));
  }

  todos.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const ult = todos.slice(-60);
  el.innerHTML = ult.map((m) => {
    const cls = m.tipo === "sistema" ? "sistema" : (m.canal || "zona");
    return (
      '<div class="log-entry">' +
        '<span class="chat-badge ' + escapeHtml(cls) + '">' + escapeHtml(cls) + '</span>' +
        '<strong>' + escapeHtml(m.autor) + ':</strong> ' +
        (m.tipo === "sistema" ? m.texto : escapeHtml(m.texto)) +
      '</div>'
    );
  }).join("");
  el.scrollTop = el.scrollHeight;
}

export function enviarChat() {
  const inp = document.getElementById("chatInp");
  const txt = inp ? inp.value.trim() : "";
  if (!txt) return;
  inp.value = "";
  const yo = state.yo;
  const msgObj = {
    id: Date.now() + "_" + Math.random().toString(36).slice(2, 7),
    autor: yo.nombre,
    texto: txt,
    canal: state.canalChatActivo === "todo" ? "global" : state.canalChatActivo,
    zona: yo.zona,
    x: yo.x,
    y: yo.y,
    ts: Date.now()
  };
  const url = rutaChatGlobalDb();
  if (url) {
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(msgObj)
    }).then(() => sincronizarChatDesdeDb()).catch(() => {});
  } else {
    state.mensajesChatNube.push(msgObj);
    renderizarChat();
  }
}

export function mostrarNivel(n) {
  [1, 3, 4].forEach((i) => {
    const p = document.getElementById("panelN" + i);
    if (p) p.classList.toggle("hidden", i !== n);
  });
}

export function pintarTodo() {
  normalizarFichaJugador();
  const yo = state.yo;
  const z = ZONAS[yo.zona] || ZONAS.villa;
  const maxHp = calcularVidaMaxima();

  document.getElementById("lblJugador").textContent = yo.nombre + " (" + yo.estilo + ")";
  const lblZ = document.getElementById("lblZona");
  lblZ.textContent = z.nombre;
  lblZ.className = "pill " + (z.segura ? "safe" : "hostile");
  document.getElementById("lblCoords").textContent = "(" + yo.x + ", " + yo.y + ")";
  const escudo = Math.max(0, Number(yo.escudoPosada) || 0);
  document.getElementById("lblHp").textContent = "HP " + yo.hp + "/" + maxHp + (escudo > 0 ? " (+" + escudo + " esc.)" : "");
  document.getElementById("lblOro").textContent = "Oro " + yo.oro;

  const tActual = tipoCasilla(yo.zona, yo.x, yo.y);
  const arte = obtenerArteCasilla(yo.zona, yo.x, yo.y, tActual);
  document.getElementById("n1Codigo").textContent = arte.titulo;
  document.getElementById("n1Detalle").textContent = z.nombre + " · (" + yo.x + ", " + yo.y + ")";
  document.getElementById("n2Resumen").textContent = z.nombre + " (" + yo.x + ", " + yo.y + ")";

  const btnAcc = document.getElementById("btnAccionN1");
  if (btnAcc) {
    const esForjaAqui = esCasillaForja(yo.zona, yo.x, yo.y);
    const esCantinaElfito = !esForjaAqui && esCasillaCantinaExacta(yo.zona, yo.x, yo.y);
    const esMercadoAqui = !esForjaAqui && !esCantinaElfito && esCasillaMercado(yo.zona, yo.x, yo.y);
    const tieneTablon = !esForjaAqui && !esCantinaElfito && !esMercadoAqui && esCasillaTablonExacta(yo.zona, yo.x, yo.y);
    btnAcc.onclick = null;
    if (tActual === "portal") {
      btnAcc.textContent = "Atravesar portal";
    } else if (esForjaAqui) {
      btnAcc.textContent = "Forjar";
      btnAcc.onclick = () => {
        if (typeof window.abrirForjaModal === "function") {
          window.abrirForjaModal();
        }
      };
    } else if (esCantinaElfito) {
      btnAcc.textContent = "Beber y Descansar";
    } else if (esMercadoAqui) {
      btnAcc.textContent = "Entrar al Mercado";
    } else if (tieneTablon) {
      btnAcc.textContent = "Mirar tablón de misiones";
    } else if (tActual === "path") {
      btnAcc.textContent = "Actuar en este punto";
      btnAcc.onclick = () => {
        if (typeof window.accionCasilla === "function") {
          window.accionCasilla();
        }
      };
    } else {
      btnAcc.textContent = z.accionTxt || "Actuar en este punto";
      btnAcc.onclick = () => {
        if (typeof window.accionCasilla === "function") {
          window.accionCasilla();
        }
      };
    }
  }

  // Cuadrícula 20x20
  const grid = document.getElementById("grid20");
  if (grid) {
    const otros = obtenerOtrosEnZona(yo.zona);
    let html = "";
    for (let y = 0; y < 20; y++) {
      for (let x = 0; x < 20; x++) {
        const tc = tipoCasilla(yo.zona, x, y);
        const tcVisual = (tc === "stone_coal" || tc === "stone_iron") ? "stone" : tc;
        const esYo = (x === yo.x && y === yo.y);
        const otroAqui = !esYo ? otros.find((o) => Number(o.x) === x && Number(o.y) === y) : null;
        let cls = "cell " + tcVisual;
        let sym = "·";
        let styleAttr = "";
        if (tcVisual === "cantina") sym = esCasillaMercado(yo.zona, x, y) ? "M" : "C";
        else if (tcVisual === "portal") sym = "P";
        else if (tcVisual === "tree") sym = "T";
        else if (tcVisual === "stone") sym = "R";
        else if (tcVisual === "wall") sym = "#";
        else if (tcVisual === "path") sym = "+";
        else if (tcVisual === "river") {
          sym = "~";
          styleAttr = ' style="background:#0e5a8a;color:#bae6fd;border-color:#38bdf8;"';
        }
        if (esYo) { cls += " me"; sym = "@"; }
        else if (otroAqui) { cls += " other-player"; sym = "J"; }
        html += '<div class="' + cls + '"' + styleAttr + ' title="(' + x + ',' + y + ') ' + nombreTipoCasilla(tcVisual) + '" onclick="irCasilla(' + x + ',' + y + ')">' + sym + '</div>';
      }
    }
    grid.innerHTML = html;
  }

  const jugZona = obtenerOtrosEnZona(yo.zona);
  const elJugZ = document.getElementById("n2JugadoresZona");
  if (elJugZ) {
    elJugZ.textContent = jugZona.length > 0
      ? ("Jugadores en esta zona: tú, " + jugZona.map((j) => j.nombre + " (" + j.x + "," + j.y + ")").join(", "))
      : "Jugadores en esta zona: solo tú por ahora";
  }

  actualizarBarraHpTop(yo);
  actualizarBarraXpSuperior();
  pintarFichaStats();
  pintarMochilaYEquipo();
  pintarTablaEnemigosDrops();
  actualizarResumenBotonesDrawer();
  actualizarUiMaster();
  if (state.esMasterActivo) montarPanelCriaturasAdmin();
  if (typeof window.renderizarGestorItemsAdmin === "function") window.renderizarGestorItemsAdmin();

  const topRow = document.querySelector("#screenJuego > .row");
  if (topRow) {
    topRow.querySelectorAll("button").forEach((btn) => {
      const txt = (btn.textContent || "").trim().toLowerCase();
      const onclickAttr = (btn.getAttribute("onclick") || "").toLowerCase();
      if (btn.id === "btnExtraMenuTop" || txt === "intro" || onclickAttr.includes("abririntro")) {
        btn.remove();
      }
    });

    let btnMaestrias = document.getElementById("btnMaestriasTop");
    if (!btnMaestrias) {
      const rightBtns = topRow.querySelectorAll("button");
      const lastBtn = rightBtns.length ? rightBtns[rightBtns.length - 1] : null;
      btnMaestrias = document.createElement("button");
      btnMaestrias.type = "button";
      btnMaestrias.id = "btnMaestriasTop";
      btnMaestrias.className = "mini-btn";
      btnMaestrias.title = "Abre el panel de maestrías";
      btnMaestrias.onclick = () => {
        if (typeof window.abrirMaestriasModal === "function") {
          window.abrirMaestriasModal();
        }
      };
      if (lastBtn && lastBtn.parentNode === topRow) {
        topRow.insertBefore(btnMaestrias, lastBtn);
      } else {
        topRow.appendChild(btnMaestrias);
      }
    }
    btnMaestrias.textContent = "Maestrías";
  }

  if (typeof window.actualizarEscena3D === "function") {
    window.actualizarEscena3D();
  }
}

if (typeof window !== "undefined") {
  window.pintarTodo = pintarTodo;
  window.logMensaje = logMensaje;
  window.mostrarAvisoSuceso = mostrarAvisoSuceso;
  window.usarConsumibleMochila = usarConsumibleMochila;
  window.seleccionarCategoriaMercado = seleccionarCategoriaMercado;
  window.venderStackCompletoMochila = venderStackCompletoMochila;
  window.anadirEntradaMochilaApilable = anadirEntradaMochilaApilable;
  window.agruparItemsMochila = agruparItemsMochila;
  window.agruparTodoMochila = agruparTodoMochila;
}

// === EDITOR DE ITEMS (CONSOLIDADO EN admin_catalogo.js) ===
(function () {
  function construirCatalogoCombinado() {
    if (typeof obtenerCatalogoEfectivo === "function") {
      return obtenerCatalogoEfectivo() || {};
    }
    return Object.assign({}, CATALOGO_OBJETOS || {});
  }

  function asegurarModalEditorItem() {
    if (document.getElementById("modalEditarItemAdmin")) return;
    const wrap = document.createElement("div");
    wrap.id = "modalEditarItemAdmin";
    wrap.className = "mercado-backdrop hidden";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.innerHTML =
      '<div class="modal-card" style="max-width:540px;">' +
        '<div class="modal-header-bar">' +
          '<div>' +
            '<h3 id="editItemModalTitulo" class="accent" style="margin:0;">Editar ítem</h3>' +
            '<div id="editItemModalSub" class="muted" style="font-size:12px;"></div>' +
          '</div>' +
          '<button type="button" class="close-x-btn" id="btnCerrarModalEditorItem">&times;</button>' +
        '</div>' +
        '<form id="formEditarItemAdmin" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
          '<input type="hidden" id="editItemOriginalNombre" />' +
          '<input type="hidden" id="editItemOrigen" />' +
          '<div style="grid-column:1/-1;">' +
            '<label class="muted" style="font-size:12px;">Nombre del ítem</label>' +
            '<input id="editItemNombre" type="text" required style="width:100%;" />' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Tipo</label>' +
            '<select id="editItemTipo" style="width:100%;">' +
              '<option value="equipo">Equipo</option>' +
              '<option value="consumible">Consumible</option>' +
              '<option value="comerciable">Comerciable</option>' +
              '<option value="material">Material apilable</option>' +
              '<option value="trofeo">Trofeo / Decorativo</option>' +
            '</select>' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Slot</label>' +
            '<select id="editItemSlot" style="width:100%;">' +
              '<option value="ninguno">Ninguno</option>' +
              '<option value="casco">Casco</option>' +
              '<option value="collar">Collar</option>' +
              '<option value="hombreras">Hombreras</option>' +
              '<option value="pecho">Pechera / Chaqueta</option>' +
              '<option value="mano_derecha">Mano derecha</option>' +
              '<option value="mano_izquierda">Mano izquierda</option>' +
              '<option value="cinturon">Cinturón</option>' +
              '<option value="pantalones">Pantalones</option>' +
              '<option value="rodilleras">Rodilleras</option>' +
              '<option value="botas">Botas</option>' +
            '</select>' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Peso (kg)</label>' +
            '<input id="editItemPeso" type="number" step="0.1" min="0" style="width:100%;" />' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Precio venta (oro)</label>' +
            '<input id="editItemPrecioVenta" type="number" min="0" style="width:100%;" />' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Zona(s) de aparición / mercado</label>' +
            '<select id="editItemZona" style="width:100%;">' +
              '<option value="todas">Todas las zonas</option>' +
              '<option value="villa">Villa</option>' +
              '<option value="bosque">Bosque</option>' +
              '<option value="dunas">Dunas</option>' +
            '</select>' +
          '</div>' +
          '<div>' +
            '<label class="muted" style="font-size:12px;">Curación HP (consumible)</label>' +
            '<input id="editItemCuracion" type="number" min="0" style="width:100%;" />' +
          '</div>' +
          '<div style="display:flex;align-items:flex-end;gap:8px;">' +
            '<label class="muted" style="display:flex;align-items:center;gap:6px;cursor:pointer;">' +
              '<input id="editItemStackable" type="checkbox" /> Apilable' +
            '</label>' +
          '</div>' +
          '<div style="grid-column:1/-1;">' +
            '<label class="muted" style="font-size:12px;">Descripción</label>' +
            '<input id="editItemDesc" type="text" style="width:100%;" />' +
          '</div>' +
          '<div style="grid-column:1/-1;border-top:1px solid #2c3e5e;padding-top:8px;margin-top:2px;">' +
            '<div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px;">Bonos de atributos al equipar</div>' +
            '<div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;">' +
              '<label class="muted" style="font-size:11px;">FUE<input id="editAttrFuerza" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">AGI<input id="editAttrAgilidad" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">SAB<input id="editAttrSabiduria" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">CON<input id="editAttrConcentracion" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">SUE<input id="editAttrSuerte" type="number" style="width:100%;" /></label>' +
            '</div>' +
          '</div>' +
          '<div style="grid-column:1/-1;border-top:1px solid #2c3e5e;padding-top:8px;margin-top:2px;">' +
            '<div class="muted" style="font-size:12px;font-weight:700;margin-bottom:6px;">Bonos de resistencias / poder elemental</div>' +
            '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">' +
              '<label class="muted" style="font-size:11px;">Fuego<input id="editResFuego" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">Frío<input id="editResFrio" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">Viento<input id="editResViento" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">Agua<input id="editResAgua" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">Luz<input id="editResLuz" type="number" style="width:100%;" /></label>' +
              '<label class="muted" style="font-size:11px;">Eléctrico<input id="editResElectrico" type="number" style="width:100%;" /></label>' +
            '</div>' +
          '</div>' +
          '<div style="grid-column:1/-1;display:flex;justify-content:flex-end;gap:8px;margin-top:6px;flex-wrap:wrap;">' +
            '<button type="button" id="btnCancelarEditorItem" class="mini-btn">Cancelar</button>' +
            '<button type="submit" class="mini-btn main">Guardar cambios</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(wrap);

    document.getElementById("btnCerrarModalEditorItem").addEventListener("click", cerrarEditorItemAdmin);
    document.getElementById("btnCancelarEditorItem").addEventListener("click", cerrarEditorItemAdmin);
    document.getElementById("formEditarItemAdmin").addEventListener("submit", function (e) {
      e.preventDefault();
      guardarEdicionItemAdmin();
    });
  }

  function abrirEditorItemAdmin(nombreItem) {
    asegurarModalEditorItem();
    const catalogo = construirCatalogoCombinado();
    const item = catalogo[nombreItem] || {
      nombre: nombreItem,
      tipo: "equipo",
      slot: "ninguno",
      peso: 1,
      precioVenta: 3,
      curacionHp: 0,
      stackable: false,
      desc: "",
      esCustom: false
    };

    document.getElementById("editItemOriginalNombre").value = item.nombre;
    document.getElementById("editItemOrigen").value = item.esCustom ? "custom" : "base";
    document.getElementById("editItemNombre").value = item.nombre;
    document.getElementById("editItemTipo").value = item.tipo || "equipo";
    document.getElementById("editItemSlot").value = item.slot || "ninguno";
    document.getElementById("editItemPeso").value = item.peso != null ? item.peso : 1;
    document.getElementById("editItemPrecioVenta").value = item.precioVenta != null ? item.precioVenta : 3;
    var zonasArr = Array.isArray(item.zonas) && item.zonas.length ? item.zonas : ["todas"];
    var zonaSel = document.getElementById("editItemZona");
    if (zonaSel) {
      var primera = String(zonasArr[0] || "todas").toLowerCase();
      if (!Array.prototype.some.call(zonaSel.options, function (o) { return o.value === primera; })) {
        var opt = document.createElement("option");
        opt.value = primera;
        opt.textContent = primera;
        zonaSel.appendChild(opt);
      }
      zonaSel.value = primera;
    }
    document.getElementById("editItemCuracion").value = item.curacionHp != null ? item.curacionHp : 0;
    document.getElementById("editItemStackable").checked = Boolean(item.stackable);
    document.getElementById("editItemDesc").value = item.desc || "";
    var a = item.atributos || {};
    document.getElementById("editAttrFuerza").value = a.fuerza != null ? a.fuerza : 0;
    document.getElementById("editAttrAgilidad").value = a.agilidad != null ? a.agilidad : 0;
    document.getElementById("editAttrSabiduria").value = a.sabiduria != null ? a.sabiduria : 0;
    document.getElementById("editAttrConcentracion").value = a.concentracion != null ? a.concentracion : 0;
    document.getElementById("editAttrSuerte").value = a.suerte != null ? a.suerte : 0;
    var r = item.resistencias || {};
    document.getElementById("editResFuego").value = r.fuego != null ? r.fuego : 0;
    document.getElementById("editResFrio").value = r.frio != null ? r.frio : 0;
    document.getElementById("editResViento").value = r.viento != null ? r.viento : 0;
    document.getElementById("editResAgua").value = r.agua != null ? r.agua : 0;
    document.getElementById("editResLuz").value = r.luz != null ? r.luz : 0;
    document.getElementById("editResElectrico").value = r.electrico != null ? r.electrico : 0;

    document.getElementById("editItemModalTitulo").textContent = "Editar ítem: " + item.nombre;
    document.getElementById("editItemModalSub").textContent =
      item.esCustom ? "Ítem personalizado (catálogo consolidado)" : "Ítem base (catálogo consolidado)";

    document.getElementById("modalEditarItemAdmin").classList.remove("hidden");
  }

  function cerrarEditorItemAdmin() {
    const el = document.getElementById("modalEditarItemAdmin");
    if (el) el.classList.add("hidden");
  }

  function guardarEdicionItemAdmin() {
    const original = document.getElementById("editItemOriginalNombre").value;
    const nuevoNombre = String(document.getElementById("editItemNombre").value || "").trim();
    if (!nuevoNombre) return;

    const zonaElegida = (document.getElementById("editItemZona") && document.getElementById("editItemZona").value) || "todas";
    const datos = {
      nombre: nuevoNombre,
      tipo: document.getElementById("editItemTipo").value,
      slot: document.getElementById("editItemSlot").value,
      peso: Math.max(0, Number(document.getElementById("editItemPeso").value) || 0),
      precioVenta: Math.max(0, Number(document.getElementById("editItemPrecioVenta").value) || 0),
      zonas: [zonaElegida],
      curacionHp: Math.max(0, Number(document.getElementById("editItemCuracion").value) || 0),
      stackable: Boolean(document.getElementById("editItemStackable").checked),
      desc: String(document.getElementById("editItemDesc").value || "").trim(),
      atributos: {
        fuerza: Number(document.getElementById("editAttrFuerza").value) || 0,
        agilidad: Number(document.getElementById("editAttrAgilidad").value) || 0,
        sabiduria: Number(document.getElementById("editAttrSabiduria").value) || 0,
        concentracion: Number(document.getElementById("editAttrConcentracion").value) || 0,
        suerte: Number(document.getElementById("editAttrSuerte").value) || 0
      },
      resistencias: {
        fuego: Number(document.getElementById("editResFuego").value) || 0,
        frio: Number(document.getElementById("editResFrio").value) || 0,
        viento: Number(document.getElementById("editResViento").value) || 0,
        agua: Number(document.getElementById("editResAgua").value) || 0,
        luz: Number(document.getElementById("editResLuz").value) || 0,
        electrico: Number(document.getElementById("editResElectrico").value) || 0
      }
    };

    if (typeof window.editarItemCatalogoAdmin === "function") {
      window.editarItemCatalogoAdmin(original, datos);
    }

    cerrarEditorItemAdmin();
    if (typeof window.refrescarListaCatalogoAdmin === "function") {
      window.refrescarListaCatalogoAdmin();
    }
    pintarTodo();
    logMensaje("Admin", "Ítem <strong>" + escapeHtml(nuevoNombre) + "</strong> actualizado en el catálogo.");
  }

  function eliminarItemCustomAdmin(nombreItem) {
    if (typeof window.adminBorrarCatalogoCustom === "function") {
      window.adminBorrarCatalogoCustom(nombreItem);
      return;
    }
    pintarTodo();
  }

  window.abrirEditorItemAdmin = abrirEditorItemAdmin;
  window.cerrarEditorItemAdmin = cerrarEditorItemAdmin;
  window.guardarEdicionItemAdmin = guardarEdicionItemAdmin;
  window.eliminarItemCustomAdmin = eliminarItemCustomAdmin;
})();
